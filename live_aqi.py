"""Keyless Open-Meteo air-quality and geocoding client with a short cache."""
from __future__ import annotations

import json
import threading
import time
import urllib.parse
import urllib.request
from copy import deepcopy

from india_aqi import estimate_india_aqi
from pollutant_forecast import build_pollutant_forecast

GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
CURRENT_FIELDS = "us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone"
HOURLY_FIELDS = "us_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,ozone"
CACHE_SECONDS = 600

_cache: dict[tuple, tuple[float, object]] = {}
_cache_lock = threading.Lock()


class AirQualityServiceError(RuntimeError):
    """Raised when Open-Meteo is unavailable or returns invalid data."""


def _request_json(base_url: str, params: dict[str, str], *, allow_list: bool = False):
    url = f"{base_url}?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "VayuMitra/1.0"})
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            data = json.load(response)
    except Exception as exc:
        raise AirQualityServiceError("Open-Meteo could not be reached. Please retry shortly.") from exc
    if allow_list and isinstance(data, list):
        return data
    if not isinstance(data, dict) or data.get("error"):
        raise AirQualityServiceError("Open-Meteo returned an invalid or unavailable response.")
    return data


def _cached(key: tuple, loader):
    now = time.monotonic()
    with _cache_lock:
        stored = _cache.get(key)
        if stored and stored[0] > now:
            return deepcopy(stored[1])
        if stored:
            _cache.pop(key, None)
    result = loader()
    with _cache_lock:
        _cache[key] = (time.monotonic() + CACHE_SECONDS, deepcopy(result))
    return result


def search_places(name: str) -> list[dict]:
    query = name.strip()
    if not query:
        raise ValueError("Enter a place name to search.")
    key = ("geocode", query.casefold())

    def load():
        data = _request_json(GEOCODING_URL, {"name": query, "count": "5", "language": "en", "format": "json"})
        results = data.get("results") or []
        places = []
        for item in results:
            try:
                latitude, longitude = float(item["latitude"]), float(item["longitude"])
            except (KeyError, TypeError, ValueError):
                continue
            if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
                continue
            places.append({
                "name": str(item.get("name") or "Unknown place"),
                "admin1": item.get("admin1"),
                "country": item.get("country"),
                "latitude": latitude,
                "longitude": longitude,
            })
        return places

    return _cached(key, load)


def fetch_air_quality(latitude: float, longitude: float) -> dict:
    lat, lon = round(float(latitude), 5), round(float(longitude), 5)
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise ValueError("Coordinates are outside the valid latitude/longitude range.")
    key = ("air-quality", lat, lon)

    def load():
        data = _request_json(AIR_QUALITY_URL, {
            "latitude": str(lat),
            "longitude": str(lon),
            "current": CURRENT_FIELDS,
            "hourly": HOURLY_FIELDS,
            "past_hours": "24",
            # Include the current hour through +48h for time-specific E.V.A forecasts.
            "forecast_hours": "49",
            "timezone": "auto",
        })
        current = data.get("current")
        hourly = data.get("hourly")
        if not isinstance(current, dict) or not isinstance(current.get("time"), str):
            raise AirQualityServiceError("Current air-quality readings are missing from the Open-Meteo response.")
        if not isinstance(hourly, dict) or not isinstance(hourly.get("time"), list):
            hourly = {"time": [], "us_aqi": [], "pm2_5": [], "pm10": []}
        units = data.get("hourly_units", {})
        india_aqi = estimate_india_aqi({**hourly, "_units": units}, current["time"])
        # Keep the map's current-hour through +24h forecast contract.
        current_hour = current["time"][:13] + ":00"
        start = next((i for i, stamp in enumerate(hourly["time"]) if stamp >= current_hour), len(hourly["time"]))
        forecast = {key: values[start:start + 25] for key, values in hourly.items() if isinstance(values, list)}
        return {
            "coordinates": {"latitude": data.get("latitude"), "longitude": data.get("longitude")},
            "timezone": data.get("timezone"),
            "current": current,
            "current_units": data.get("current_units", {}),
            "hourly": forecast,
            "hourly_units": units,
            "india_aqi_estimate": india_aqi,
            "pollutant_forecast": build_pollutant_forecast(hourly, units, current["time"]),
            "source": "Open-Meteo Air Quality API · CAMS forecasts",
        }

    return _cached(key, load)


def aqi_category(value: float | int | None) -> str:
    if value is None:
        return "Unavailable"
    try:
        aqi = float(value)
    except (TypeError, ValueError):
        return "Unavailable"
    if not (aqi >= 0 and aqi < float("inf")):
        return "Unavailable"
    if aqi <= 50:
        return "Good"
    if aqi <= 100:
        return "Moderate"
    if aqi <= 150:
        return "Unhealthy for sensitive groups"
    if aqi <= 200:
        return "Unhealthy"
    if aqi <= 300:
        return "Very unhealthy"
    if aqi <= 500:
        return "Hazardous"
    return "Beyond displayed US AQI scale"


def trend_direction(values: list[float | int | None], buffer: float = 5) -> str:
    """Compare +24h against current using the requested AQI noise buffer."""
    if len(values) < 2 or values[0] is None or values[-1] is None:
        return "Unavailable: the forecast does not contain both endpoints."
    try:
        delta = float(values[-1]) - float(values[0])
    except (TypeError, ValueError):
        return "Unavailable: the forecast does not contain numeric endpoints."
    if not (float("-inf") < delta < float("inf")):
        return "Unavailable: the forecast does not contain numeric endpoints."
    if delta > buffer:
        return "Likely to INCREASE"
    if delta < -buffer:
        return "Likely to REDUCE"
    return "Expected to STAY STABLE"
