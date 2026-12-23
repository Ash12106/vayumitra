"""District-level samples from Open-Meteo's CAMS model, cached across map viewers."""
from collections import deque
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import json
from pathlib import Path
from threading import Lock, Thread
import time

from india_aqi import estimate_india_aqi
from live_aqi import AIR_QUALITY_URL, AirQualityServiceError, _request_json

DISTRICTS = json.loads(Path(__file__).with_name("india_district_samples.json").read_text())
FIELDS = "pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone"
CACHE_SECONDS = 6 * 60 * 60
_lock = Lock()
_rate_lock = Lock()
_requests = deque()
_state = {"status": "idle", "readings": {}, "completed": 0, "total": len(DISTRICTS), "updated_at": None}
_expires = 0


def _reserve_locations(count):
    """Budget multi-location requests conservatively against the free API's minute limit."""
    while True:
        with _rate_lock:
            now = time.monotonic()
            while _requests and now - _requests[0][0] >= 60:
                _requests.popleft()
            if sum(n for _, n in _requests) + count <= 480:
                _requests.append((now, count))
                return
            delay = 60 - (now - _requests[0][0])
        time.sleep(max(delay, 0.1))


def _fetch_batch(points):
    _reserve_locations(len(points))
    response = _request_json(AIR_QUALITY_URL, {
        "latitude": ",".join(str(p["latitude"]) for p in points),
        "longitude": ",".join(str(p["longitude"]) for p in points),
        "current": "us_aqi", "hourly": FIELDS, "past_hours": "23",
        "forecast_hours": "1", "timezone": "GMT", "domains": "cams_global",
    }, allow_list=True)
    if not isinstance(response, list) or len(response) != len(points):
        raise AirQualityServiceError("Open-Meteo returned an incomplete district batch.")
    results = {}
    for point, item in zip(points, response):
        if not isinstance(item, dict):
            continue
        try:
            if abs(float(item["latitude"]) - point["latitude"]) > 0.6 or abs(float(item["longitude"]) - point["longitude"]) > 0.6:
                continue
        except (KeyError, TypeError, ValueError):
            continue
        current = item.get("current") or {}
        estimate = estimate_india_aqi({**(item.get("hourly") or {}), "_units": item.get("hourly_units") or {}}, current.get("time"))
        results[point["id"]] = {
            "estimate": estimate, "time": current.get("time"),
            "latitude": point["latitude"], "longitude": point["longitude"],
            "model_latitude": item["latitude"], "model_longitude": item["longitude"],
        }
    return results


def _populate():
    global _expires
    readings = {}
    batches = [DISTRICTS[i:i + 24] for i in range(0, len(DISTRICTS), 24)]
    with ThreadPoolExecutor(max_workers=3) as pool:
        futures = {pool.submit(_fetch_batch, batch): batch for batch in batches}
        for future in as_completed(futures):
            try:
                batch_readings = future.result()
            except Exception:
                batch_readings = {}
            readings.update(batch_readings)
            with _lock:
                _state["readings"].update(batch_readings)
                _state["completed"] += len(futures[future])
    usable = sum(r["estimate"].get("value") is not None or bool(r["estimate"].get("lower_bound")) for r in readings.values())
    with _lock:
        _state["readings"] = readings
        _state["status"] = "ready" if usable == len(DISTRICTS) else "partial" if usable else "unavailable"
        _state["updated_at"] = datetime.now(timezone.utc).isoformat()
        _expires = time.monotonic() + (CACHE_SECONDS if usable == len(DISTRICTS) else 15 * 60)


def fetch_india_map():
    """Start a shared background refresh and return its current progress immediately."""
    global _expires
    with _lock:
        if _state["status"] != "loading" and time.monotonic() >= _expires:
            _state.update(status="loading", completed=0)
            Thread(target=_populate, daemon=True).start()
        return {**_state, "readings": dict(_state["readings"]), "source": "Open-Meteo / CAMS global model"}
