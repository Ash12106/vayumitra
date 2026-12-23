"""VayuMitra production API. FastAPI, validated inputs, health, metrics."""
import json
import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

ROOT = Path(__file__).parent
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("vayumitra")
METRICS = json.loads((ROOT / "outputs/metrics.json").read_text())
LINEAR = METRICS["linear_model"]

app = FastAPI(title="VayuMitra API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET", "POST"], allow_headers=["*"])


@app.get("/air-quality/india-map")
def india_air_quality_map():
    """Return the shared India model grid, with unavailable cells marked as such."""
    from india_map import fetch_india_map
    from live_aqi import AirQualityServiceError
    try:
        return fetch_india_map()
    except AirQualityServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/places/search")
def search_places(name: str = Query(min_length=1, max_length=120)):
    """Resolve a user-entered place using Open-Meteo Geocoding."""
    from live_aqi import AirQualityServiceError, search_places as lookup
    try:
        return {"places": lookup(name)}
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except AirQualityServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.get("/air-quality")
def current_air_quality(
    latitude: float = Query(ge=-90, le=90),
    longitude: float = Query(ge=-180, le=180),
):
    """Fetch current and hourly Open-Meteo AQI data for resolved coordinates."""
    from live_aqi import AirQualityServiceError, fetch_air_quality
    try:
        return fetch_air_quality(latitude, longitude)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except AirQualityServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


class TaskClaim(BaseModel):
    wallet_id: str
    task_id: str
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class RewardRedemption(BaseModel):
    wallet_id: str
    reward_id: str


@app.get("/credits/catalog")
def credits_catalog():
    from credits_engine import catalog
    return catalog()


@app.get("/credits/{wallet_id}")
def get_credits(wallet_id: str):
    from credits_engine import WalletError, get_wallet
    try:
        return get_wallet(wallet_id)
    except WalletError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/credits/tasks")
def claim_credit_task(body: TaskClaim):
    from credits_engine import WalletError, complete_task
    from live_aqi import AirQualityServiceError, aqi_category, fetch_air_quality
    try:
        live = fetch_air_quality(body.latitude, body.longitude)
        category = aqi_category(live.get("current", {}).get("us_aqi"))
        if category in {"Unavailable", "Beyond displayed US AQI scale"}:
            raise HTTPException(status_code=409, detail="A usable current Open-Meteo US AQI value is unavailable for this location.")
        # The historical anomaly model has a different sensor schema, so no live bonus is applied.
        return complete_task(body.wallet_id, body.task_id, category, False)
    except WalletError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except AirQualityServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@app.post("/credits/redeem")
def redeem_credits(body: RewardRedemption):
    from credits_engine import WalletError, redeem_reward
    try:
        return redeem_reward(body.wallet_id, body.reward_id)
    except WalletError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc


class SensorReading(BaseModel):
    pt08_s1_co: float = Field(1119.913, ge=0)
    c6h6: float = Field(10.554, ge=0)
    pt08_s2_nmhc: float = Field(958.543, ge=0)
    nox: float = Field(250.672, ge=0)
    pt08_s3_nox: float = Field(816.893, ge=0)
    no2: float = Field(113.874, ge=0)
    pt08_s4_no2: float = Field(1452.649, ge=0)
    pt08_s5_o3: float = Field(1057.757, ge=0)
    temperature: float = Field(17.755, ge=-20, le=60)
    humidity: float = Field(48.882, ge=0, le=100)
    absolute_humidity: float = Field(0.986, ge=0)


def category(co):
    if co <= 2:
        return "Good", "Air quality satisfactory."
    if co <= 4:
        return "Moderate", "Sensitive groups reduce prolonged outdoor exertion."
    if co <= 10:
        return "Poor", "Everyone reduce outdoor exertion, wear a mask."
    return "Severe", "Avoid outdoor activity, health alert."


@app.get("/health")
def health():
    return {"status": "ok", "model_version": "1.0.0", "rows_clean": METRICS["rows_clean"]}


@app.get("/metrics")
def metrics():
    return {"regression": METRICS["regression"], "classification_accuracy": METRICS["classification"]["accuracy"],
            "anomaly": METRICS["anomaly"], "time_split": METRICS.get("time_split_regression")}


@app.post("/predict")
def predict(reading: SensorReading):
    values = {
        "PT08.S1(CO)": reading.pt08_s1_co, "C6H6(GT)": reading.c6h6,
        "PT08.S2(NMHC)": reading.pt08_s2_nmhc, "NOx(GT)": reading.nox,
        "PT08.S3(NOx)": reading.pt08_s3_nox, "NO2(GT)": reading.no2,
        "PT08.S4(NO2)": reading.pt08_s4_no2, "PT08.S5(O3)": reading.pt08_s5_o3,
        "T": reading.temperature, "RH": reading.humidity, "AH": reading.absolute_humidity,
    }
    co = LINEAR["intercept"] + sum(LINEAR["coef"][k] * v for k, v in values.items())
    co = max(0.0, round(float(co), 3))
    cat, advisory = category(co)
    log.info("predict co=%s category=%s", co, cat)
    return {"predicted_co_mg_m3": co, "category": cat, "health_advisory": advisory,
            "model": "LinearRegression serving model, RandomForest metrics in /metrics",
            "data_note": "Historical UCI model, not live local reading"}


class ChatQuestion(BaseModel):
    question: str
    live_context: str = ""


@app.post("/chat")
def chat(body: ChatQuestion):
    """Gemini chatbot grounded in live context and recorded metrics."""
    import os, urllib.request, json as _json
    key = os.environ.get("GEMINI_API_KEY", "")
    if not key:
        return {"answer": "Chatbot key not configured on server yet."}
    prompt = ("You are VayuMitra, plain-language air quality assistant. "
              "Answer only from this live context and metrics, never invent numbers. "
              f"Live: {body.live_context} Metrics: {METRICS}. "
              f"Question: {body.question}")
    req = urllib.request.Request(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        data=_json.dumps({"contents": [{"parts": [{"text": prompt}]}]}).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": key})
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = _json.load(resp)
    except Exception as exc:
        log.exception("gemini chat failed")
        return {"answer": "Chatbot temporarily unavailable. Use live verdict above."}
    return {"answer": data["candidates"][0]["content"]["parts"][0]["text"]}
