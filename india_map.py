"""India map cells populated from Open-Meteo hourly model forecasts."""
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import json
from pathlib import Path
from threading import Lock
import time

from india_aqi import estimate_india_aqi
from live_aqi import AIR_QUALITY_URL, AirQualityServiceError, _request_json

GRID = json.loads(Path(__file__).with_name("india_grid.json").read_text())
FIELDS = "pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone"
_lock = Lock()
_cached = None


def _fetch_batch(features):
    points = [feature["properties"] for feature in features]
    response = _request_json(AIR_QUALITY_URL, {
        "latitude": ",".join(str(point["latitude"]) for point in points),
        "longitude": ",".join(str(point["longitude"]) for point in points),
        "current": "us_aqi", "hourly": FIELDS, "past_hours": "23",
        "forecast_hours": "1", "timezone": "GMT", "domains": "cams_global",
    }, allow_list=True)
    if not isinstance(response, list) or len(response) != len(points):
        raise AirQualityServiceError("Open-Meteo returned an incomplete map batch.")
    results = {}
    for point, item in zip(points, response):
        if not isinstance(item, dict):
            continue
        # Open-Meteo returns the nearest model grid coordinates for each input.
        try:
            if abs(float(item["latitude"]) - point["latitude"]) > 0.6 or abs(float(item["longitude"]) - point["longitude"]) > 0.6:
                continue
        except (KeyError, TypeError, ValueError):
            continue
        current = item.get("current") or {}
        estimate = estimate_india_aqi({**(item.get("hourly") or {}), "_units": item.get("hourly_units") or {}}, current.get("time"))
        results[point["id"]] = {"estimate": estimate, "time": current.get("time"),
                                "model_latitude": item["latitude"], "model_longitude": item["longitude"]}
    return results


def fetch_india_map():
    """Cache the shared map for one hour; leave failed cells explicitly unavailable."""
    global _cached
    with _lock:
        if _cached and _cached[0] > time.monotonic():
            return _cached[1]
        features = GRID["features"]
        readings = {}
        batches = [features[i:i + 24] for i in range(0, len(features), 24)]
        with ThreadPoolExecutor(max_workers=3) as pool:
            futures = [pool.submit(_fetch_batch, batch) for batch in batches]
            for future in as_completed(futures):
                try:
                    readings.update(future.result())
                except AirQualityServiceError:
                    continue
        if not readings:
            raise AirQualityServiceError("The India model feed is unavailable. Please retry shortly.")
        result = {"type": "FeatureCollection", "features": [
            {**feature, "properties": {**feature["properties"], **readings.get(feature["properties"]["id"], {})}}
            for feature in features
        ], "source": "Open-Meteo / CAMS global model", "generated_at": datetime.now(timezone.utc).isoformat(),
            "partial": len(readings) < len(features)}
        _cached = (time.monotonic() + (300 if result["partial"] else 3600), result)
        return result
