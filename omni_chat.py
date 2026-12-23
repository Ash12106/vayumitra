"""E.V.A provider calls and a reading-based fallback."""
import json
import os
import re
from pathlib import Path
from urllib.request import Request, urlopen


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
    return bool(re.search(r"\b(air|aqi|pollution|pollutants?|pm2\.?5|pm10|ozone|o3|co|no2|so2|"
                          r"carbon monoxide|nitrogen dioxide|outdoors?|mask|asthma|health|"
                          r"exposure|windows?|exercise|safe|safety|breath\w*)\b", question, re.I))


def _fallback(question, context):
    if not _air_question(question):
        return "I can help with air quality. Please ask about an air-quality reading."
    if not isinstance(context, dict) or context.get("aqi") is None:
        return "Live AQI is unavailable. Please refresh the reading or check the local CPCB portal."
    city = context.get("city", "the selected location")
    category = context.get("category", "unavailable")
    return (f"The estimated AQI for {city} is {context['aqi']} ({category}). "
            "If pollution is elevated, reduce prolonged strenuous outdoor activity and check official local guidance.")


def answer_chat(question, context):
    if not _air_question(question):
        return {"answer": _fallback(question, context), "source": "offline-fallback"}
    context_text = json.dumps(context, ensure_ascii=False) if isinstance(context, dict) else (context or "no live data")
    prompt = ("You are E.V.A, the VayuMitra air-quality analyst. Answer in 2-4 short sentences. "
              "Use only the supplied live context for numerical readings. Never invent numbers. "
              "If readings are missing, say so. Give cautious general outdoor guidance when relevant. "
              "Decline unrelated questions politely. These are model estimates, not official station readings.")
    key = _setting("OMNIROUTE_API_KEY")
    if key:
        url = _setting("OMNIROUTE_CHAT_URL", "http://127.0.0.1:20128/v1/chat/completions")
        try:
            data = _post(url, {"model": "ultron-free", "max_tokens": 2000, "reasoning_effort": "low",
                               "messages": [{"role": "system", "content": prompt},
                                            {"role": "user", "content": f"Context: {context_text}\nQuestion: {question}"}]},
                         {"Authorization": f"Bearer {key}"}, 90)
            content = data["choices"][0]["message"].get("content")
            if isinstance(content, str) and content.strip():
                return {"answer": content.strip(), "source": "omniroute/ultron-free"}
        except (OSError, ValueError, KeyError, IndexError, TypeError):
            pass
    # Keep the existing hosted Gemini integration available when configured.
    key = _setting("GEMINI_API_KEY")
    if key:
        try:
            data = _post("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
                         {"contents": [{"parts": [{"text": f"{prompt}\nContext: {context_text}\nQuestion: {question}"}]}]},
                         {"x-goog-api-key": key}, 30)
            content = data["candidates"][0]["content"]["parts"][0]["text"]
            if isinstance(content, str) and content.strip():
                return {"answer": content.strip(), "source": "gemini/gemini-2.5-flash"}
        except (OSError, ValueError, KeyError, IndexError, TypeError):
            pass
    return {"answer": _fallback(question, context), "source": "offline-fallback"}
