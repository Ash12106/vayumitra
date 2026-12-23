"""CPCB breakpoint estimate from Open-Meteo model hours, not station observations."""
from datetime import datetime, timedelta
from math import isfinite

# CPCB About National AQI: upper concentration breakpoints for AQI 50/100/200/300/400.
# CO is in mg/m³. Other concentrations are in µg/m³.
BREAKPOINTS = {
    "pm2_5": (30, 60, 90, 120, 250),
    "pm10": (50, 100, 250, 350, 430),
    "nitrogen_dioxide": (40, 80, 180, 280, 400),
    "sulphur_dioxide": (40, 80, 380, 800, 1600),
    "carbon_monoxide": (1, 2, 10, 17, 34),
    "ozone": (50, 100, 168, 208, 748),
}
INDEX_BOUNDS = (0, 50, 100, 200, 300, 400)
CATEGORIES = ("Good", "Satisfactory", "Moderate", "Poor", "Very Poor", "Severe")


def _number(value):
    if value is None or isinstance(value, bool):
        return None
    try:
        value = float(value)
    except (ValueError, TypeError):
        return None
    return value if isfinite(value) and value >= 0 else None


def _subindex(pollutant, concentration):
    bounds = BREAKPOINTS[pollutant]
    if concentration > bounds[-1]:
        return 401  # Lower bound only; the severe band has no upper concentration bound.
    low = 0
    for i, high in enumerate(bounds):
        if concentration <= high:
            return round(INDEX_BOUNDS[i] + (concentration - low) * (INDEX_BOUNDS[i + 1] - INDEX_BOUNDS[i]) / (high - low))
        low = high
    return None


def estimate_india_aqi(hourly: dict, current_time: str) -> dict:
    """Use completed hourly model values; require 16/24 hours and full 8h gas windows."""
    unavailable = {"value": None, "category": "Unavailable", "subindices": {}, "reason": "Insufficient hourly pollutant data."}
    try:
        end = datetime.fromisoformat(current_time).replace(minute=0, second=0, microsecond=0)
    except (TypeError, ValueError):
        return unavailable
    times = hourly.get("time")
    if not isinstance(times, list):
        return unavailable
    rows = {}
    for i, time in enumerate(times):
        try:
            stamp = datetime.fromisoformat(time)
        except (TypeError, ValueError):
            continue
        if end - timedelta(hours=23) <= stamp <= end:
            rows[stamp] = i

    subindices = {}
    severe = False
    for pollutant in BREAKPOINTS:
        hours = 8 if pollutant in {"carbon_monoxide", "ozone"} else 24
        minimum = 8 if hours == 8 else 16
        series = hourly.get(pollutant)
        units = hourly.get("_units", {}).get(pollutant, "").replace("μ", "µ")
        if not isinstance(series, list) or units != "µg/m³":
            continue
        values = []
        for offset in range(hours):
            index = rows.get(end - timedelta(hours=offset))
            value = _number(series[index]) if index is not None and index < len(series) else None
            if value is not None:
                values.append(value)
        if len(values) < minimum:
            continue
        concentration = sum(values) / len(values)
        if pollutant == "carbon_monoxide":
            concentration /= 1000  # Open-Meteo µg/m³ to CPCB mg/m³.
        # CPCB uses a 1-hour ozone concentration above the 8-hour ozone bands.
        if pollutant == "ozone" and concentration > 208:
            if end not in rows or rows[end] >= len(series):
                continue
            concentration = _number(series[rows[end]])
            if concentration is None or concentration <= 208:
                continue
        index = _subindex(pollutant, concentration)
        if index is not None:
            subindices[pollutant] = index
            severe |= concentration > BREAKPOINTS[pollutant][-1]

    if len(subindices) < 3 or not {"pm2_5", "pm10"}.intersection(subindices):
        return unavailable
    highest = max(subindices.values())
    category = CATEGORIES[next((i for i, upper in enumerate((50, 100, 200, 300, 400)) if highest <= upper), 5)]
    return {"value": None if severe else highest, "category": category, "subindices": subindices,
            "lower_bound": 401 if severe else None, "reason": None}
