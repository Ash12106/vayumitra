"""Hourly CAMS forecasts and a validated short-term historical trend baseline.

Open-Meteo hourly variables and past_hours are documented at
https://open-meteo.com/en/docs/air-quality-api#api-documentation
"""
from datetime import datetime, timedelta
from math import isfinite

from india_aqi import estimate_india_aqi

POLLUTANT_KEYS = ("pm2_5", "pm10", "nitrogen_dioxide", "sulphur_dioxide", "carbon_monoxide", "ozone")
PARTICLES = ("pm2_5", "pm10")


def _numeric(value):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not isfinite(value) or value < 0:
        return None
    return value


def _fit(values):
    center = (len(values) - 1) / 2
    mean = sum(values) / len(values)
    slope = sum((i - center) * (v - mean) for i, v in enumerate(values)) / sum(
        (i - center) ** 2 for i in range(len(values)))
    return lambda i: max(0, mean + slope * (i - center))


def _historical_baseline(values):
    """Fit 18 hours, validate on the next six, then refit 24 hours if useful."""
    if len(values) != 24 or any(v is None for v in values):
        return None
    train, holdout = values[:18], values[18:]
    predict = _fit(train)
    trend_error = sum(abs(predict(18 + i) - v) for i, v in enumerate(holdout)) / 6
    persistence_error = sum(abs(train[-1] - v) for v in holdout) / 6
    if trend_error >= persistence_error:
        return None
    return _fit(values)


def build_pollutant_forecast(hourly, units, current_time):
    """Return provider forecasts, recent model history, and optional 1–6h baselines."""
    empty = {"hours": [], "history": {}, "units": units or {}}
    try:
        now = datetime.fromisoformat(current_time).replace(minute=0, second=0, microsecond=0)
    except (TypeError, ValueError):
        return empty
    if not isinstance(hourly, dict) or not isinstance(hourly.get("time"), list):
        return empty
    indexes = {}
    for i, stamp in enumerate(hourly["time"]):
        try:
            dt = datetime.fromisoformat(stamp)
            if dt.tzinfo is None:
                indexes[dt] = i
        except (TypeError, ValueError):
            continue

    def value_at(key, stamp):
        series = hourly.get(key)
        index = indexes.get(stamp)
        if not isinstance(series, list) or index is None or index >= len(series):
            return None
        return _numeric(series[index])

    history, predictors = {}, {}
    for key in POLLUTANT_KEYS:
        values = [value_at(key, now - timedelta(hours=offset)) for offset in range(24, 0, -1)]
        if key in PARTICLES:
            earlier, recent = values[:12], values[12:]
            a, b = [v for v in earlier if v is not None], [v for v in recent if v is not None]
            if len(a) >= 9 and len(b) >= 9:
                history[key] = {"previous_mean": round(sum(a) / len(a), 2),
                                "recent_mean": round(sum(b) / len(b), 2),
                                "previous_hours": len(a), "recent_hours": len(b)}
            predictors[key] = _historical_baseline(values)

    hours = []
    for offset in range(49):
        stamp = now + timedelta(hours=offset)
        if stamp not in indexes:
            continue
        time = stamp.isoformat(timespec="minutes")
        pollutants = {key: value_at(key, stamp) for key in POLLUTANT_KEYS}
        estimate = estimate_india_aqi({**hourly, "_units": units or {}}, time)
        subindices = estimate.get("subindices") or {}
        highest = max(subindices.values(), default=None)
        dominant = [key for key, value in subindices.items() if value == highest]
        baseline = {key: round(predict(24 + offset), 1) for key, predict in predictors.items()
                    if predict and 1 <= offset <= 6}
        hours.append({"time": time, "offset": offset, "pollutants": pollutants,
                      "india_aqi": estimate, "dominant_pollutants": dominant,
                      "historical_baseline": baseline})
    return {"hours": hours, "history": history, "units": units or {}}
