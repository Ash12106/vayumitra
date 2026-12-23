# E.V.A deployment

The E.V.A page calls the FastAPI `/chat` endpoint. The API fetches the selected
or explicitly named city's Open-Meteo model reading. Direct AQI and pollutant
questions use that reading without requiring an AI provider. These readings
are model estimates, not official station measurements.

E.V.A also shows hourly pollutant and India AQI forecasts through 48 hours.
Choose a forecast hour or ask, for example, “What will the particles be in 3 hours?”
Use **Use my location** to reuse the location saved by the map or grant browser
location permission. Coordinates are stored in the browser and sent to the API
and Open-Meteo to retrieve forecasts. **Forget saved location** removes the shared
browser entry.

The main outlook uses [Open-Meteo CAMS forecasts](https://open-meteo.com/en/docs/air-quality-api).
The panel compares the preceding and recent twelve-hour model averages for PM2.5
and PM10. A separate linear trend baseline is shown for the next six hours only
when it outperforms persistence on a six-hour holdout from the preceding day.
This is a limited check against model history, not validation against station
measurements. Missing data or an unsuccessful holdout suppresses the baseline.

## Render

In the Render dashboard, open the **vayumitra-api** web service, then
**Environment**. Configure one provider there and save the changes.

- For OmniRoute, set `OMNIROUTE_API_KEY` and `OMNIROUTE_CHAT_URL`.
  The URL must be the chat-completions endpoint reachable from the Render
  service. The default loopback URL works only on the same machine as OmniRoute.
- For the existing hosted Gemini integration, set `GEMINI_API_KEY` instead.
  Gemini is also used if the configured OmniRoute provider fails.

Keep the frontend's `NEXT_PUBLIC_VAYUMITRA_API_URL` pointed at the API service
URL. Provider keys belong only in the API service environment. After the API
redeploys, open `/eva` and ask about the selected city's AQI. The reply shows
its provider source. `open-meteo-model` identifies a direct reading.
`offline-fallback` identifies local guidance when an AI explanation was unavailable.
To verify the AI provider, ask “Why can air pollution affect breathing?” and
check for the Gemini or OmniRoute source. An unavailable provider can reflect
configuration, connectivity, quota or model availability issues.

## Local preview

Run the API with `python -m uvicorn app:app --host 127.0.0.1 --port 8000`.
Set `NEXT_PUBLIC_VAYUMITRA_API_URL` to `http://127.0.0.1:8000` before running
the web app with `npm run dev` from `web`. Set the provider variables in the
API process environment or a local, untracked `.env` file.
