from datetime import datetime, timedelta
from unittest.mock import patch

from forecast_chat import forecast_answer, history_answer, wants_forecast
from omni_chat import chat_for_city
from pollutant_forecast import build_pollutant_forecast


def hourly_data():
    now = datetime(2026, 1, 2, 12)
    times = [(now + timedelta(hours=i)).isoformat(timespec="minutes") for i in range(-24, 25)]
    keys = ("pm2_5", "pm10", "nitrogen_dioxide", "sulphur_dioxide", "carbon_monoxide", "ozone")
    hourly = {"time": times, **{key: [float((i + 1) * (2 if key == "pm10" else 1)) for i in range(49)]
                                for key in keys}}
    return hourly, {key: "μg/m³" for key in keys}


def test_forecast_uses_history_and_provider_hours():
    hourly, units = hourly_data()
    result = build_pollutant_forecast(hourly, units, "2026-01-02T12:30")
    assert len(result["hours"]) == 25
    assert result["history"]["pm2_5"]["previous_mean"] == 6.5
    assert result["history"]["pm2_5"]["recent_mean"] == 18.5
    point = result["hours"][3]
    assert point["time"] == "2026-01-02T15:00"
    assert point["pollutants"]["pm2_5"] == 28
    assert point["historical_baseline"]["pm2_5"] == 28
    assert point["india_aqi"]["category"] != "Unavailable"


def test_missing_or_unhelpful_history_has_no_baseline():
    hourly, units = hourly_data()
    hourly["pm2_5"] = [10] * 49
    hourly["pm10"][0] = None
    result = build_pollutant_forecast(hourly, units, "2026-01-02T12:00")
    assert not result["hours"][3]["historical_baseline"]
    assert build_pollutant_forecast({}, {}, "bad")["hours"] == []


def test_forecast_time_resolution_and_limits():
    hourly, units = hourly_data()
    context = {"city": "Mysuru", "timezone": "Asia/Kolkata",
               "forecast": build_pollutant_forecast(hourly, units, "2026-01-02T12:30")}
    assert wants_forecast("What will the particles be in 3 hours?")
    result = forecast_answer("What will the particles be in 3 hours?", context)
    assert result["source"] == "open-meteo-forecast"
    assert "2026-01-02T15:00" in result["answer"] and "PM2.5 28" in result["answer"]
    assert "2026-01-02T18:00" in forecast_answer("What is AQI at 6pm?", context)["answer"]
    assert forecast_answer("What is AQI tomorrow at 6pm?", context)["source"] == "forecast-unavailable"
    assert forecast_answer("forecast", context, "2026-01-03T10:00")["source"] == "open-meteo-forecast"


def test_device_location_fetches_selected_coordinates():
    with patch("omni_chat.fetch_air_quality", return_value={"current": {"time": "2026-01-02T12:00"}}) as fetch:
        chat_for_city("What is the AQI?", "Device location", latitude=12.5, longitude=77.5)
        fetch.assert_called_once_with(12.5, 77.5)


def test_two_day_forecast_and_history():
    hourly, units = hourly_data()
    now = datetime(2026, 1, 2, 12)
    for i in range(25, 49):
        hourly["time"].append((now + timedelta(hours=i)).isoformat(timespec="minutes"))
        for key in units:
            hourly[key].append(10)
    forecast = build_pollutant_forecast(hourly, units, "2026-01-02T12:30")
    context = {"city": "Mysuru", "forecast": forecast}
    assert len(forecast["hours"]) == 49
    assert "2026-01-03T18:00" in forecast_answer("What is AQI tomorrow at 6pm?", context)["answer"]
    assert history_answer(context)["source"] == "open-meteo-history"
