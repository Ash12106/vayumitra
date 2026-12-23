"""Local JSON prototype wallet with locked, atomic task awards and redemptions."""
from __future__ import annotations

import fcntl
import json
import os
import secrets
import tempfile
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).parent
WALLET_PATH = Path(os.environ.get("VAYUMITRA_WALLET_PATH", ROOT / "wallet_store.json"))
DAILY_TASK_CAP = 5
BASE_CREDITS_PER_TASK = 10
AQI_CATEGORIES = {
    "Good", "Moderate", "Unhealthy for sensitive groups", "Unhealthy", "Very unhealthy", "Hazardous",
}
TASKS = {
    "transit": "Use public transit or share a ride",
    "active-travel": "Walk or cycle for a local trip",
    "engine-off": "Switch off the engine during a long stop",
    "smoke-report": "Submit a local smoke or dust observation",
    "combine-trips": "Combine errands into fewer vehicle trips",
}
REWARDS = {
    "n95-mask-pack": {"title": "Pack of 5 N95 masks · 30% off", "cost": 100, "type": "Air quality products"},
    "air-purifying-plant": {"title": "Indoor air-purifying plant", "cost": 150, "type": "Air quality products"},
    "filter-discount": {"title": "₹250 off an air purifier filter", "cost": 200, "type": "Air quality products"},
    "pm25-monitor": {"title": "₹500 off a portable PM2.5 monitor", "cost": 250, "type": "Air quality products"},
    "bus-day-pass": {"title": "₹20 off a city bus day pass", "cost": 50, "type": "Local transport coupons"},
    "cycle-rides": {"title": "2 public cycle / e-bike rides", "cost": 75, "type": "Local transport coupons"},
    "transit-recharge": {"title": "₹50 off a metro / transit recharge", "cost": 150, "type": "Local transport coupons"},
    "ev-coupon": {"title": "₹75 off EV charging / shared e-auto", "cost": 125, "type": "Local transport coupons"},
}

_thread_lock = threading.RLock()


class WalletError(ValueError):
    pass


def _wallet_id(value: str) -> str:
    try:
        return str(uuid.UUID(value))
    except (ValueError, TypeError, AttributeError) as exc:
        raise WalletError("Wallet identifier is invalid. Start a new wallet in this browser.") from exc


def _empty_store() -> dict:
    return {"wallets": {}}


def _read(path: Path) -> dict:
    if not path.exists():
        return _empty_store()
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise WalletError("Wallet storage is unavailable or unreadable.") from exc
    if not isinstance(data, dict) or not isinstance(data.get("wallets"), dict):
        raise WalletError("Wallet storage has an invalid format.")
    return data


def _atomic_write(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp_name = tempfile.mkstemp(prefix=".wallet-", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as temp:
            json.dump(data, temp, ensure_ascii=False, separators=(",", ":"))
            temp.flush()
            os.fsync(temp.fileno())
        os.replace(temp_name, path)
    finally:
        try:
            os.unlink(temp_name)
        except FileNotFoundError:
            pass


def _with_store(path: Path, mutate):
    """Lock across processes before the read/modify/replace transaction."""
    path.parent.mkdir(parents=True, exist_ok=True)
    lock_path = path.with_suffix(path.suffix + ".lock")
    with _thread_lock, lock_path.open("a+b") as lock_file:
        fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX)
        try:
            store = _read(path)
            result = mutate(store)
            _atomic_write(path, store)
            return result
        finally:
            fcntl.flock(lock_file.fileno(), fcntl.LOCK_UN)


def _entry(wallets: dict, wallet_id: str) -> dict:
    return wallets.setdefault(wallet_id, {"balance": 0, "claims": {}, "ledger": [], "vouchers": []})


def get_wallet(wallet_id: str, path: Path | None = None) -> dict:
    key = _wallet_id(wallet_id)
    target = path or WALLET_PATH

    def load(store):
        wallet = _entry(store["wallets"], key)
        today = datetime.now(timezone.utc).date().isoformat()
        return {
            "wallet_id": key,
            "balance": int(wallet.get("balance", 0)),
            "claimed_today": len(wallet.get("claims", {}).get(today, [])),
            "claimed_task_ids": wallet.get("claims", {}).get(today, []),
            "claimed_task_ids": wallet.get("claims", {}).get(today, []),
            "daily_task_cap": DAILY_TASK_CAP,
            "ledger": wallet.get("ledger", [])[-30:][::-1],
            "vouchers": wallet.get("vouchers", [])[::-1],
        }

    return _with_store(target, load)


def complete_task(wallet_id: str, task_id: str, aqi_category: str, anomaly_detected: bool, path: Path | None = None) -> dict:
    key = _wallet_id(wallet_id)
    if task_id not in TASKS:
        raise WalletError("Choose a task from the prototype task list.")
    if aqi_category not in AQI_CATEGORIES:
        raise WalletError("A current Open-Meteo US AQI category is required to award credits.")
    if not isinstance(anomaly_detected, bool):
        raise WalletError("Anomaly status must be a verified boolean value.")
    target = path or WALLET_PATH
    today = datetime.now(timezone.utc).date().isoformat()
    multiplier = (2.0 if aqi_category not in {"Good", "Moderate"} else 1.0) + (0.5 if anomaly_detected else 0.0)
    earned = int(BASE_CREDITS_PER_TASK * multiplier)

    def award(store):
        wallet = _entry(store["wallets"], key)
        claims = wallet.setdefault("claims", {}).setdefault(today, [])
        if len(claims) >= DAILY_TASK_CAP:
            raise WalletError("Daily task cap reached. Try again tomorrow.")
        if task_id in claims:
            raise WalletError("This task has already been claimed today.")
        claims.append(task_id)
        wallet["balance"] = int(wallet.get("balance", 0)) + earned
        record = {
            "type": "task", "task_id": task_id, "task": TASKS[task_id], "date": today,
            "aqi_category": aqi_category, "anomaly_bonus_applied": anomaly_detected,
            "multiplier": multiplier, "credits": earned,
        }
        wallet.setdefault("ledger", []).append(record)
        return {"balance": wallet["balance"], "earned": earned, "multiplier": multiplier, "claim": record}

    return _with_store(target, award)


def redeem_reward(wallet_id: str, reward_id: str, path: Path | None = None) -> dict:
    key = _wallet_id(wallet_id)
    reward = REWARDS.get(reward_id)
    if not reward:
        raise WalletError("Choose a reward from the prototype catalog.")
    target = path or WALLET_PATH

    def redeem(store):
        wallet = _entry(store["wallets"], key)
        balance = int(wallet.get("balance", 0))
        if balance < reward["cost"]:
            raise WalletError("Not enough VayuCredits for this prototype reward.")
        code = f"VAYU-{secrets.token_hex(4).upper()}"
        wallet["balance"] = balance - reward["cost"]
        voucher = {
            "code": code, "reward_id": reward_id, "title": reward["title"],
            "credits_spent": reward["cost"], "issued_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "prototype_only": True,
        }
        wallet.setdefault("vouchers", []).append(voucher)
        wallet.setdefault("ledger", []).append({"type": "redemption", **voucher})
        return {"balance": wallet["balance"], "voucher": voucher}

    return _with_store(target, redeem)


def catalog() -> dict:
    return {"daily_task_cap": DAILY_TASK_CAP, "base_credits_per_task": BASE_CREDITS_PER_TASK,
            "tasks": [{"id": key, "title": title} for key, title in TASKS.items()],
            "rewards": [{"id": key, **value} for key, value in REWARDS.items()]}
