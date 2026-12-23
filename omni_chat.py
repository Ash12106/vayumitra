"""E.V.A air-quality answers grounded in current Open-Meteo model data."""
import json
import logging
import os
import re
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from live_aqi import AirQualityServiceError, fetch_air_quality
from forecast_chat import forecast_answer, history_answer, wants_forecast

log = logging.getLogger("vayumitra.eva")
CITIES = {
    "Mysuru": (12.2958, 76.6394), "Bengaluru": (12.9716, 77.5946),
    "Delhi": (28.6139, 77.2090), "Mumbai": (19.0760, 72.8777),
}
ALIASES = {"bangalore": "Bengaluru", "mysore": "Mysuru", **{name.lower(): name for name in CITIES}}
POLLUTANTS = {
    "pm2_5": ("PM2.5", r"\bpm\s*2[._]?5\b|\bfine particulate(?: matter)?\b"),
    "pm10": ("PM10", r"\bpm\s*10\b"),
    "nitrogen_dioxide": ("Nitrogen dioxide", r"\bno2\b|\bnitrogen dioxide\b"),
    "sulphur_dioxide": ("Sulphur dioxide", r"\bso2\b|\bsul(?:ph|f)ur dioxide\b"),
    "carbon_monoxide": ("Carbon monoxide", r"\bco\b|\bcarbon monoxide\b"),
    "ozone": ("Ozone", r"\bo3\b|\bozone\b"),
}
AIR_TERMS = r"\b(air|aqi|pollution|pollutants?|particles?|particulates?|pm\s*2[._]?5|pm\s*10|ozone|o3|co|no2|so2|carbon monoxide|nitrogen dioxide|sul(?:ph|f)ur dioxide|outdoors?|outside|masks?|asthma|health|exposure|windows?|exercise|safe|safety|breath\w*|smog|haze)\b"
FUTURE_OR_PAST = r"\b(tomorrow|yesterday|forecast|next (?:day|week|hour)|last (?:day|week|hour)|historical|prediction)\b"
URGENT_SYMPTOMS = r"\b(chest pain|cannot breathe|can.t breathe|severe shortness of breath|difficulty breathing)\b"


def _setting(name, default=""):
    value = os.environ.get(name)
    if value is not None:
        return value.strip()
    path = Path(__file__).resolve().parent / ".env"
    if path.is_file():
        for line in path.read_text(encoding="utf-8-sig").splitlines():
            key, separator, value = line.partition("=")
            if separator and key.strip() == name:
                return value.strip().strip('"').strip("'")
    return default


def _post(url, payload, headers, timeout):
    request = Request(url, data=json.dumps(payload).encode("utf-8"),
                      headers={"Content-Type": "application/json", **headers}, method="POST")
    with urlopen(request, timeout=timeout) as response:
        return json.load(response)


def _air_question(question):
    return bool(re.search(AIR_TERMS, question, re.I))


def _valid_explanation(content):
    """Numeric readings are supplied by the deterministic reading response."""
    if not isinstance(content, str) or not content.strip() or len(content) > 1600:
        return False
    text = re.sub(r"\b(?:pm\s*2[._]?5|pm\s*10|no2|so2|o3)\b", "", content, flags=re.I)
    return not re.search(r"\d", text)


def _provider_failure(provider, error):
    detail = f"HTTP {error.code}" if isinstance(error, HTTPError) else type(error).__name__
    log.warning("E.V.A %s explanation unavailable (%s)", provider, detail)


def _cities_in_question(question):
    return {city for alias, city in ALIASES.items()
            if re.search(r"\b" + re.escape(alias) + r"\b", question, re.I)}


def _context_for_city(city):
    return _context_for_coordinates(city, *CITIES[city])


def _context_for_coordinates(city, lat, lon):
    try:
        data = fetch_air_quality(lat, lon)
    except (AirQualityServiceError, ValueError):
        return {"city": city}
    current = data.get("current") or {}
    estimate = data.get("india_aqi_estimate") or {}
    return {"city": city, "aqi": estimate.get("value"), "lower_bound": estimate.get("lower_bound"),
            "category": estimate.get("category"), "timestamp": current.get("time"),
            "timezone": data.get("timezone"), "units": data.get("current_units") or {},
            "pollutants": {key: current.get(key) for key in POLLUTANTS},
            "dominant_pollutants": [key for key, value in (estimate.get("subindices") or {}).items()
                                    if value == max((estimate.get("subindices") or {}).values(), default=None)],
            "forecast": data.get("pollutant_forecast") or {},
            "source": "Open-Meteo CAMS model estimate, CPCB breakpoints"}


def _unavailable(city):
    return {"answer": f"Current model readings for {city} are unavailable. Please refresh and try again.",
            "source": "reading-unavailable"}


def _timestamp(context):
    stamp = context.get("timestamp") or "unavailable"
    zone = context.get("timezone")
    return f"{stamp} ({zone})" if zone and stamp != "unavailable" else stamp


def _reading_answer(question, context):
    """Return deterministic answers for direct reading requests when data exists."""
    city = context.get("city", "the selected city")
    if re.search(FUTURE_OR_PAST, question, re.I):
        return {"answer": "I can report current readings here. Use AQI map & trend for the available 24-hour forecast.",
                "source": "reading-guidance"}
    if re.search(r"\b(why|cause|causes|explain|how does|calculated|difference|should|safe|safety|health|asthma|outside|outdoors?|mask|exercise|breath\w*|windows?|exposure)\b", question, re.I):
        return None
    if re.search(r"\b(particles?|particulates?|dominant)\b", question, re.I):
        from forecast_chat import LABELS
        values = context.get("pollutants") or {}
        parts = [f"{LABELS[key]} {values[key]} {(context.get('units') or {}).get(key) or '(unit unavailable)'}"
                 for key in ("pm2_5", "pm10") if isinstance(values.get(key), (int, float))]
        if not parts:
            return _unavailable(city)
        dominant = [LABELS[key] for key in context.get("dominant_pollutants", []) if key in LABELS]
        detail = " Highest available AQI subindex · " + ", ".join(dominant) + "." if dominant else ""
        return {"answer": f"Current Open-Meteo model estimates for {city} · {', '.join(parts)}. "
                          f"PM10 includes finer particles such as PM2.5.{detail} Provider timestamp {_timestamp(context)}.",
                "source": "open-meteo-model"}
    matched = [(key, label) for key, (label, pattern) in POLLUTANTS.items() if re.search(pattern, question, re.I)]
    if matched:
        values = context.get("pollutants") or {}
        units = context.get("units") or {}
        parts = [f"{label}: {values[key]} {units.get(key, '')}".strip() for key, label in matched
                 if isinstance(values.get(key), (int, float)) and not isinstance(values[key], bool)]
        if not parts:
            return _unavailable(city)
        return {"answer": f"Open-Meteo model estimates for {city}: {', '.join(parts)}. "
                          f"Provider timestamp {_timestamp(context)}.",
                "source": "open-meteo-model"}
    if re.search(r"\b(aqi|air quality|pollution level)\b", question, re.I):
        value = context.get("aqi")
        lower = context.get("lower_bound")
        if value is None and not lower:
            return _unavailable(city)
        display = f"≥{lower}" if lower else str(value)
        return {"answer": f"The India AQI estimate for {city} is {display} ({context.get('category') or 'category unavailable'}). "
                          f"It uses Open-Meteo model data and CPCB breakpoints. "
                          f"Provider timestamp {_timestamp(context)}.",
                "source": "open-meteo-model"}
    return None


def _fallback(question, context):
    if not _air_question(question):
        return "I can help with air quality. Ask me about AQI, pollutants or outdoor exposure."
    if not isinstance(context, dict) or not context.get("city"):
        return "Choose a reading location to check its current air quality."
    direct = _reading_answer(question, context)
    if direct:
        return direct["answer"]
    if re.search(r"\b(asthma|health|breath\w*|safe|safety|mask|outdoors?|outside|exercise|exposure)\b", question, re.I):
        return ("Air pollution can affect breathing. Check local air-quality guidance and reduce strenuous outdoor "
                "activity when pollution is high. For personal medical advice, consult a qualified clinician.")
    return "I can explain AQI and report the selected city's current model estimates. What would you like to know?"


def answer_chat(question, context, history=None, forecast_time=None):
    question = question.strip()
    if re.search(r"\b(hello|hi|hey|good morning|thanks|thank you)\b", question, re.I) and not _air_question(question):
        return {"answer": "Hello! I’m E.V.A. Ask me about the selected city's AQI, pollutants or outdoor exposure.",
                "source": "assistant-guide"}
    if re.search(URGENT_SYMPTOMS, question, re.I):
        return {"answer": "If you are having severe breathing difficulty or chest pain, seek emergency medical help now. "
                          "I can provide general air-quality information and cannot diagnose symptoms.",
                "source": "assistant-guide"}
    follow_up = bool(history and any(isinstance(t, dict) and t.get("role") == "user" and _air_question(t.get("text", "")) for t in history)
                     and re.search(r"\b(why|how so|what about|and then|tell me more)\b", question, re.I))
    if not _air_question(question) and not follow_up:
        return {"answer": _fallback(question, context), "source": "assistant-guide"}
    if not isinstance(context, dict):
        context = {}
    if wants_forecast(question, forecast_time):
        return forecast_answer(question, context, forecast_time)
    if re.search(r"\b(history|historical|previous|past)\b", question, re.I) and re.search(
        r"\b(particles?|particulates?|pm\s*2[._]?5|pm\s*10)\b", question, re.I
    ):
        return history_answer(context)
    direct = _reading_answer(question, context)
    if direct:
        return direct
    context_text = json.dumps({key: value for key, value in context.items() if key != "forecast"}, ensure_ascii=False)
    prompt = ("You are E.V.A, VayuMitra's air-quality assistant. Answer in 2-4 short sentences. "
              "Use only the supplied current context for numerical readings. Describe values as model estimates, "
              "and state when data is missing. For explanations, avoid numerical claims. "
              "Do not infer local pollution causes from a reading. "
              "Give general exposure guidance without diagnoses or personalized medical advice. "
              "For medical concerns suggest a qualified clinician. Previous conversation is for continuity only "
              "and is not a source of readings. Stay with air-quality questions.")
    turns = [{"role": turn["role"], "content": turn["text"][:1000]} for turn in (history or [])[-6:]
             if isinstance(turn, dict) and turn.get("role") in {"user", "assistant"} and isinstance(turn.get("text"), str)]
    user_prompt = f"Current model context: {context_text}\nQuestion: {question}"
    key = _setting("OMNIROUTE_API_KEY")
    if key:
        url = _setting("OMNIROUTE_CHAT_URL", "http://127.0.0.1:20128/v1/chat/completions")
        try:
            data = _post(url, {"model": "ultron-free", "max_tokens": 700, "reasoning_effort": "low",
                               "messages": [{"role": "system", "content": prompt}, *turns,
                                            {"role": "user", "content": user_prompt}]},
                         {"Authorization": f"Bearer {key}"}, 10)
            content = data["choices"][0]["message"].get("content")
            if _valid_explanation(content):
                return {"answer": content.strip(), "source": "omniroute/ultron-free"}
            log.warning("E.V.A OmniRoute returned no usable explanation")
        except (OSError, ValueError, KeyError, IndexError, TypeError, AttributeError) as exc:
            _provider_failure("OmniRoute", exc)
    key = _setting("GEMINI_API_KEY")
    if key:
        try:
            contents = [{"role": "model" if t["role"] == "assistant" else "user",
                         "parts": [{"text": t["content"]}]} for t in turns]
            contents.append({"role": "user", "parts": [{"text": user_prompt}]})
            data = _post("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
                         {"systemInstruction": {"parts": [{"text": prompt}]}, "contents": contents},
                         {"x-goog-api-key": key}, 10)
            content = data["candidates"][0]["content"]["parts"][0]["text"]
            if _valid_explanation(content):
                return {"answer": content.strip(), "source": "gemini/gemini-2.5-flash"}
            log.warning("E.V.A Gemini returned no usable explanation")
        except (OSError, ValueError, KeyError, IndexError, TypeError, AttributeError) as exc:
            _provider_failure("Gemini", exc)
    return {"answer": _fallback(question, context), "source": "offline-fallback"}


def chat_for_city(question, selected_city, history=None, forecast_time=None, latitude=None, longitude=None):
    if re.search(URGENT_SYMPTOMS, question, re.I) or (not _air_question(question) and not history):
        return answer_chat(question, {}, history)
    requested = _cities_in_question(question)
    if len(requested) > 1:
        return {"answer": "Please ask about one city at a time.", "source": "assistant-guide"}
    if not requested and selected_city != "Device location" and re.search(
        r"\bmy (?:live |current )?(?:location|area|city)\b", question, re.I
    ):
        return {"answer": "Select Use my location to check your device location, or name a supported city.",
                "source": "assistant-guide"}
    city = next(iter(requested), selected_city)
    device = city == "Device location" and not requested and latitude is not None and longitude is not None
    if not device and (not isinstance(city, str) or city not in CITIES):
        return {"answer": "Please select Mysuru, Bengaluru, Delhi or Mumbai to check a reading.", "source": "assistant-guide"}
    # An explicit unrecognized location should never be answered with the selected city's reading.
    location = re.search(r"\b(?:in|for|at)\s+([A-Za-z][A-Za-z .'-]{1,45})", question, re.I)
    prefix = re.search(r"\b([A-Za-z]+)\s+(?:aqi|air quality|pollution level)\b", question, re.I)
    if not requested and prefix and prefix.group(1).lower() not in {
        "the", "current", "today", "local", "is", "what", "india", "indian", "estimated", "forecast",
        "predicted", "future", "tomorrow", "and", "or", "will", "be", "would", "my", "hourly", "average"
    }:
        return {"answer": "I can currently check Mysuru, Bengaluru, Delhi or Mumbai. Please select a city.", "source": "assistant-guide"}
    if not requested and location and _air_question(question):
        candidate = re.split(r"\b(?:at|in|for|right now|now|today|tomorrow)\b", location.group(1), maxsplit=1, flags=re.I)[0].strip(" .?!").lower()
        if candidate not in {"general", "the morning", "the evening", "children", "kids", "the city",
                             "my location", "my live location", "my current location", "my area", "my city",
                             "this location", "the current location", "current location", "this time", "tomorrow"} and not candidate.startswith(("the next", "next ")):
            return {"answer": "I can currently check Mysuru, Bengaluru, Delhi or Mumbai. Select one of these locations for a reading.",
                    "source": "assistant-guide"}
    context = _context_for_coordinates(city, latitude, longitude) if device else _context_for_city(city)
    return answer_chat(question, context, history, forecast_time)
