import uuid

import pytest

import credits_engine
import live_aqi


def test_aqi_categories_and_trend_buffer():
    assert live_aqi.aqi_category(50) == "Good"
    assert live_aqi.aqi_category(101) == "Unhealthy for sensitive groups"
    assert live_aqi.trend_direction([80, 82, 84]) == "Expected to STAY STABLE"
    assert live_aqi.trend_direction([80, 86]) == "Likely to INCREASE"
    assert live_aqi.trend_direction([80, 74]) == "Likely to REDUCE"
    assert live_aqi.trend_direction([80, None]).startswith("Unavailable:")


def test_open_meteo_fetch_uses_verified_parameters_and_short_cache(monkeypatch):
    live_aqi._cache.clear()
    requests = []

    def fake_request(url, params):
        requests.append((url, params))
        if url == live_aqi.GEOCODING_URL:
            return {"results": [{"name": "A place", "latitude": 12.3, "longitude": 76.6, "country": "India"}]}
        return {
            "latitude": 12.3,
            "longitude": 76.6,
            "timezone": "Asia/Kolkata",
            "current": {"time": "2026-12-23T12:00", "us_aqi": 70, "pm2_5": None},
            "current_units": {"pm2_5": "μg/m³"},
            "hourly": {"time": [f"t{i}" for i in range(25)], "us_aqi": list(range(25)), "pm2_5": [None] * 25, "pm10": [None] * 25},
            "hourly_units": {"us_aqi": "USAQI"},
        }

    monkeypatch.setattr(live_aqi, "_request_json", fake_request)
    first = live_aqi.search_places("A place")
    second = live_aqi.fetch_air_quality(first[0]["latitude"], first[0]["longitude"])
    third = live_aqi.fetch_air_quality(first[0]["latitude"], first[0]["longitude"])

    assert second == third
    assert len(requests) == 2
    params = requests[-1][1]
    assert params["current"] == live_aqi.CURRENT_FIELDS
    assert params["hourly"] == live_aqi.HOURLY_FIELDS
    assert params["past_hours"] == "24"
    assert params["forecast_hours"] == "25"  # Current-hour point through the +24h point.
    assert params["timezone"] == "auto"


def test_credit_multiplier_daily_cap_and_atomic_redemption(tmp_path):
    path = tmp_path / "wallet_store.json"
    wallet_id = str(uuid.uuid4())
    assert credits_engine.get_wallet(wallet_id, path)["balance"] == 0

    first = credits_engine.complete_task(wallet_id, "transit", "Good", False, path)
    second = credits_engine.complete_task(wallet_id, "active-travel", "Unhealthy", True, path)
    assert first["earned"] == 10 and first["multiplier"] == 1.0
    assert second["earned"] == 25 and second["multiplier"] == 2.5
    credits_engine.complete_task(wallet_id, "engine-off", "Moderate", False, path)
    credits_engine.complete_task(wallet_id, "smoke-report", "Good", False, path)
    credits_engine.complete_task(wallet_id, "combine-trips", "Good", False, path)
    with pytest.raises(credits_engine.WalletError, match="Daily task cap"):
        credits_engine.complete_task(wallet_id, "transit", "Good", False, path)

    redeemed = credits_engine.redeem_reward(wallet_id, "bus-day-pass", path)
    assert redeemed["balance"] == 15
    assert redeemed["voucher"]["code"].startswith("VAYU-")
    assert credits_engine.get_wallet(wallet_id, path)["vouchers"][0] == redeemed["voucher"]
    with pytest.raises(credits_engine.WalletError, match="Not enough"):
        credits_engine.redeem_reward(wallet_id, "bus-day-pass", path)


def test_credit_rejects_unknown_category_and_duplicate_task(tmp_path):
    path = tmp_path / "wallet_store.json"
    wallet_id = str(uuid.uuid4())
    with pytest.raises(credits_engine.WalletError, match="current Open-Meteo"):
        credits_engine.complete_task(wallet_id, "transit", "Unknown", False, path)
    credits_engine.complete_task(wallet_id, "transit", "Good", False, path)
    with pytest.raises(credits_engine.WalletError, match="already been claimed"):
        credits_engine.complete_task(wallet_id, "transit", "Good", False, path)
