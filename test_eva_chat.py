from unittest.mock import patch

from app import ChatQuestion, chat
from omni_chat import CITIES, answer_chat, chat_for_city


def reading():
    return {
        "current": {"time": "2026-01-01T12:00", "pm2_5": 24, "pm10": 40},
        "current_units": {"pm2_5": "µg/m³", "pm10": "µg/m³"},
        "india_aqi_estimate": {"value": 65, "category": "Satisfactory"},
        "timezone": "Asia/Kolkata",
    }


def test_named_city_uses_its_own_reading():
    with patch("omni_chat.fetch_air_quality", return_value=reading()) as fetch:
        result = chat(ChatQuestion(question="What is the AQI in Bengaluru?", city="Mysuru"))
    fetch.assert_called_once_with(*CITIES["Bengaluru"])
    assert result["source"] == "open-meteo-model"
    assert "Bengaluru" in result["answer"] and "65" in result["answer"]


def test_pollutant_reading_and_missing_data():
    with patch("omni_chat.fetch_air_quality", return_value=reading()):
        result = chat_for_city("What is the PM2.5 reading?", "Mysuru")
        assert "24 µg/m³" in result["answer"]
        missing = chat_for_city("What is the ozone reading?", "Mysuru")
        assert missing["source"] == "reading-unavailable"


def test_unknown_and_multiple_cities_do_not_use_selected_city():
    with patch("omni_chat.fetch_air_quality") as fetch:
        assert chat_for_city("What is AQI in Chennai?", "Mysuru")["source"] == "assistant-guide"
        assert chat_for_city("Chennai AQI", "Mysuru")["source"] == "assistant-guide"
        assert chat_for_city("Compare AQI in Delhi and Mumbai", "Mysuru")["source"] == "assistant-guide"
    fetch.assert_not_called()


def test_feed_failure_and_future_are_explicit():
    from live_aqi import AirQualityServiceError
    with patch("omni_chat.fetch_air_quality", side_effect=AirQualityServiceError("unavailable")):
        assert chat_for_city("What is the AQI?", "Mysuru")["source"] == "reading-unavailable"
    with patch("omni_chat.fetch_air_quality", return_value=reading()):
        assert chat_for_city("What is the AQI tomorrow?", "Mysuru")["source"] == "forecast-unavailable"


def test_provider_explanation_and_fallback():
    settings = lambda name, default="": "test-placeholder" if name == "GEMINI_API_KEY" else default
    with patch("omni_chat._setting", side_effect=settings), patch("omni_chat._post", return_value={
        "candidates": [{"content": {"parts": [{"text": "Pollution can affect breathing."}]}}]
    }):
        assert answer_chat("Is it safe outdoors?", {"city": "Mysuru"})["source"] == "gemini/gemini-2.5-flash"
    with patch("omni_chat._setting", side_effect=settings), patch("omni_chat._post", return_value={
        "candidates": [{"content": {"parts": [{"text": "AQI is 999."}]}}]
    }):
        assert answer_chat("Is it safe outdoors?", {"city": "Mysuru"})["source"] == "offline-fallback"


def test_omniroute_failure_uses_gemini():
    settings = lambda name, default="": "test-placeholder" if name.endswith("API_KEY") else default
    with patch("omni_chat._setting", side_effect=settings), patch("omni_chat._post", side_effect=[
        OSError("unavailable"), {"candidates": [{"content": {"parts": [{"text": "Check local guidance."}]}}]}
    ]):
        assert answer_chat("Is it safe outdoors?", {"city": "Mysuru"})["source"] == "gemini/gemini-2.5-flash"


def test_medical_and_scope_guidance():
    assert "emergency" in answer_chat("I cannot breathe", {})["answer"]
    assert answer_chat("Who won the football match?", {})["source"] == "assistant-guide"
    assert answer_chat("Hello", {})["source"] == "assistant-guide"
