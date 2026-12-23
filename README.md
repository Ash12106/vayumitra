# VayuMitra

Live dashboard: https://vayumitra-4hgh.onrender.com/
Smart Air Pollution Prediction and Environmental Risk Analysis.


## Results
- 6,941 clean hourly observations, UCI Air Quality historical dataset
- CO prediction Random Forest: R2 0.9257, MAE 0.2328 mg/m3
- Time-split validation: R2 0.8323, no future leakage
- Classification accuracy 88.9%, macro F1 0.65
- 209 anomalies flagged, mean CO 5.195 vs normal 2.089
- 4 KMeans pollution profiles, Clean to Severe
- Hyperparameter tuning CV R2 0.9201, permutation importance included

## Models, one per member
Ash Random Forest Regressor, Afnan Random Forest Classifier,
Chiranjeevi Isolation Forest, Dheeraj KMeans. See CONTRIBUTORS.md.

## MLOps
Model registry, PSI drift report, model card, smoke tests.
Run: pip install -r requirements.txt, python train.py, python mlops.py,
open dashboard.html. Demo and viva: DEMO_AND_VIVA.md.

## Honest limits
Historical Italy sensor data 2004-2005, not live local readings.
The Open-Meteo routes described below are current/forecast model data. Severe historical category has only 5 rows.

## Live AQI, forecast map, and VayuCredits prototype

The dashboard adds three routes without changing the existing model routes:

- **Live AQI** resolves searched places through Open-Meteo Geocoding or uses browser geolocation. It displays an India AQI estimate using CPCB breakpoints, alongside Open-Meteo's US/EU indices and pollutants.
- **AQI map & trend** loads district boundaries on Leaflet/OpenStreetMap and shows Open-Meteo model estimates using CPCB breakpoints. Search, hover, focus, or select a district for its estimate and timestamp. Search or add a saved device location to see the hourly forecast, +6h/+24h points, and a ±5 US AQI direction summary. Device coordinates are saved in browser storage only after permission and can be forgotten from the map.

The map uses 785 features from the [LGD district dataset via India Geodata](https://github.com/yashveeeeeeer/india-geodata/releases/tag/admin%2Fdistricts). Boundaries are simplified for display and may omit recent administrative changes. Two features lack an LGD code and use local identifiers. A representative point inside each district is sampled from Open-Meteo's global CAMS model. These are estimates at those points, and nearby districts can share a model grid cell. They are not district-wide averages or station measurements. Grey districts have no usable estimate. The shared backend refreshes every six hours on demand, with rate-limited batches and progress displayed while loading. The page checks for updates every 30 minutes.
- **VayuCredits** awards prototype credits from the current US AQI category and supports a daily task cap and local JSON ledger. The separate **Redeem store** page lists simulated rewards and issued voucher codes. No compatible live anomaly flag is available, so the anomaly bonus is not currently applied.

The FastAPI service exposes `GET /places/search?name=...`, `GET /air-quality?latitude=...&longitude=...`, `GET /credits/catalog`, `GET /credits/{wallet_id}`, `POST /credits/tasks`, and `POST /credits/redeem`. Air-quality API responses are cached for 10 minutes and the local reading refreshes every 10 minutes. Requests use Open-Meteo's keyless Geocoding API and Air Quality API. The forecast includes the current-hour point through +24h, with 24 hours of history requested for the India estimate. See the [Air Quality API docs](https://open-meteo.com/en/docs/air-quality-api) and [Geocoding API docs](https://open-meteo.com/en/docs/geocoding-api).

The India estimate uses CPCB concentration breakpoints and available Open-Meteo hourly model values for PM2.5, PM10, NO₂, SO₂, CO and ozone. It requires at least three pollutants including a particulate measure, and omits ammonia and lead. Severe values are shown as a lower bound. See [CPCB methodology](https://cpcb.gov.in/displaypdf.php?id=bmF0aW9uYWwtYWlyLXF1YWxpdHktaW5kZXgvQWJvdXRfQVFJLnBkZg%3D%3D) and the [CPCB station portal](https://app.cpcbccr.com/). Official station data is available through the [government data API](https://data.gov.in/catalog/real-time-air-quality-index), which requires an API key.

Open-Meteo attribution is shown in the UI. Forecast data is supplied by CAMS and is model-based area guidance, not a physical rooftop reading, a precise neighbourhood estimate, or an official regulatory warning. Historical ML outputs remain separate from live/forecast API values, and no live pollutant values are passed into the existing ML models because their input schemas do not match.

VayuCredits is a non-commercial prototype. Credit costs and tasks are demo rules; voucher codes do not represent real discounts or carbon offsets. Wallet state is written to ignored `wallet_store.json` on the API host, is shared only by the client-side wallet ID, and may be lost on Render redeploy/restart because the service has no configured persistent disk. Do not use this prototype for real reward value.

For local development, run the API in one terminal with `uvicorn app:app --reload --port 8000`, then run the dashboard in `web/` with `npm ci && npm run dev`. The web client defaults to the local API URL; set `NEXT_PUBLIC_VAYUMITRA_API_URL` at build time when using another API host.
