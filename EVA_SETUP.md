# E.V.A deployment

The E.V.A page calls the FastAPI `/chat` endpoint. The API fetches the selected
or explicitly named city's Open-Meteo model reading. Direct AQI and pollutant
questions use that reading without requiring an AI provider. These readings
are model estimates, not official station measurements.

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
