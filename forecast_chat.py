"""Resolve hourly forecast requests and format model-backed answers."""
from datetime import datetime, timedelta
import re

LABELS = {"pm2_5": "PM2.5", "pm10": "PM10", "nitrogen_dioxide": "NO₂",
          "sulphur_dioxide": "SO₂", "carbon_monoxide": "CO", "ozone": "O₃"}


def wants_forecast(question, selected_time=None):
    return bool(selected_time or re.search(
        r"\b(forecast|predict(?:ion|ed)?|tomorrow|future|next (?:day|hour|week)|in \d+ hours?|"
        r"at \d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b", question, re.I))


def _target(question, hours, selected_time):
    if selected_time:
        return selected_time if any(h["time"] == selected_time for h in hours) else None
    if not hours:
        return None
    start = datetime.fromisoformat(hours[0]["time"])
    relative = re.search(r"\bin (\d+) hours?\b", question, re.I)
    if relative:
        offset = int(relative.group(1))
        return (start + timedelta(hours=offset)).isoformat(timespec="minutes") if offset <= 48 else None
    clock = re.search(r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b", question, re.I)
    military = re.search(r"\bat\s+(\d{1,2}):(\d{2})\b", question, re.I)
    if clock:
        hour, minute, period = int(clock.group(1)), int(clock.group(2) or 0), clock.group(3).lower()
        if not 1 <= hour <= 12:
            return None
        hour = hour % 12 + (12 if period == "pm" else 0)
    elif military:
        hour, minute = int(military.group(1)), int(military.group(2))
    else:
        return None
    if hour > 23 or minute != 0:
        return None
    target = start.replace(hour=hour, minute=0)
    if re.search(r"\btomorrow\b", question, re.I):
        target += timedelta(days=1)
    elif target < start:
        target += timedelta(days=1)
    return target.isoformat(timespec="minutes")


def forecast_answer(question, context, selected_time=None):
    forecast = context.get("forecast") or {}
    hours = forecast.get("hours") or []
    if not hours:
        return {"answer": "Hourly model forecasts are currently unavailable for this location. Please refresh and try again.",
                "source": "forecast-unavailable"}
    target = _target(question, hours, selected_time)
    point = next((h for h in hours if h["time"] == target), None)
    if not point:
        return {"answer": "Choose an available full hour within the next 48 hours in the forecast panel. "
                          "I can’t provide a forecast for that time from the current feed.",
                "source": "forecast-unavailable"}
    city, zone = context.get("city", "the selected location"), context.get("timezone") or "local time"
    estimate = point.get("india_aqi") or {}
    aqi = f"≥{estimate['lower_bound']}" if estimate.get("lower_bound") else estimate.get("value")
    parts = [f"Open-Meteo forecasts for {city} at {point['time']} ({zone})."]
    parts.append(f"India AQI estimate {aqi} ({estimate.get('category') or 'unavailable'})." if aqi is not None
                 else "India AQI estimate unavailable.")
    units = forecast.get("units") or {}
    values = point.get("pollutants") or {}
    requested = {key for key, pattern in {
        "nitrogen_dioxide": r"\b(no2|nitrogen dioxide)\b", "sulphur_dioxide": r"\b(so2|sul(?:ph|f)ur dioxide)\b",
        "carbon_monoxide": r"\b(co|carbon monoxide)\b", "ozone": r"\b(o3|ozone)\b"
    }.items() if re.search(pattern, question, re.I)}
    for key in ("pm2_5", "pm10", *sorted(requested)):
        if values.get(key) is not None:
            parts.append(f"{LABELS[key]} {values[key]} {units.get(key) or '(unit unavailable)'}.")
        else:
            parts.append(f"{LABELS[key]} forecast unavailable.")
    dominant = point.get("dominant_pollutants") or []
    if dominant:
        parts.append("Highest available AQI subindex · " + ", ".join(LABELS[k] for k in dominant if k in LABELS) + ".")
    baseline = point.get("historical_baseline") or {}
    if baseline:
        parts.append("Recent-history trend baseline · " + ", ".join(
            f"{LABELS[k]} {v} {units.get(k) or '(unit unavailable)'}" for k, v in baseline.items()) + ".")
    if re.search(r"\b(history|historical|previous|past|trend)\b", question, re.I):
        history = forecast.get("history") or {}
        for key in ("pm2_5", "pm10"):
            if key in history:
                item = history[key]
                parts.append(f"{LABELS[key]} model average · earlier 12h {item['previous_mean']}, "
                             f"recent 12h {item['recent_mean']} {units.get(key) or '(unit unavailable)' }.")
    parts.append("These are model estimates, with uncertainty increasing farther ahead.")
    return {"answer": " ".join(parts), "source": "open-meteo-forecast"}


def history_answer(context):
    forecast = context.get("forecast") or {}
    history, units = forecast.get("history") or {}, forecast.get("units") or {}
    parts = []
    for key in ("pm2_5", "pm10"):
        item = history.get(key)
        if item:
            parts.append(f"{LABELS[key]} averaged {item['previous_mean']} in the earlier 12h and "
                         f"{item['recent_mean']} in the recent 12h {units.get(key) or '(unit unavailable)'}")
    if not parts:
        return {"answer": "There is insufficient recent model history to compare particle levels.",
                "source": "history-unavailable"}
    return {"answer": f"Open-Meteo model history for {context.get('city', 'the selected location')} · "
                      + ". ".join(parts) + ".", "source": "open-meteo-history"}
