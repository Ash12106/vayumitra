"use client";

import { formatValue } from "../lib/openMeteoAir";

const LABELS = {
  pm2_5: "PM2.5", pm10: "PM10", nitrogen_dioxide: "NO₂",
  sulphur_dioxide: "SO₂", carbon_monoxide: "CO", ozone: "O₃",
};

export default function EvaForecastPanel({ forecast, status, hour, setHour, pending, onAsk }) {
  const hours = (forecast?.hours || []).filter(point => point.offset > 0);
  const point = hours.find(item => item.offset === hour) || hours[0];
  const units = forecast?.units || {};
  const estimate = point?.india_aqi;
  const dominant = (point?.dominant_pollutants || []).map(key => LABELS[key]).filter(Boolean);
  const history = forecast?.history || {};
  const baseline = point?.historical_baseline || {};
  return <section className="surface eva-forecast" aria-labelledby="eva-forecast-title">
    <div className="eva-forecast-heading">
      <div><p className="eyebrow">LOCATION FORECAST</p><h2 id="eva-forecast-title">Particles over time</h2></div>
      {point && <div className="eva-forecast-actions">
        <label htmlFor="eva-forecast-hour">Forecast hour</label>
        <select id="eva-forecast-hour" value={point.offset} onChange={event => setHour(Number(event.target.value))}>
          {hours.map(item => <option key={item.time} value={item.offset}>{item.time.replace("T", " ")} · +{item.offset}h</option>)}
        </select>
        <button type="button" className="quiet-button light-button" disabled={pending} onClick={() => onAsk(point)}>Ask E.V.A</button>
      </div>}
    </div>
    {!point ? <p role="status">{status === "loading" ? "Loading forecast data…" : "Hourly forecasts are unavailable for this location."}</p> : <>
      <p className="eva-forecast-time">{point.time.replace("T", " ")} · {forecast.timezone || "local time"} · Open-Meteo model forecast</p>
      <div className="eva-forecast-values">
        <div><span>India AQI estimate</span><strong>{estimate?.lower_bound ? `≥${estimate.lower_bound}` : formatValue(estimate?.value, 0)}</strong><small>{estimate?.category || "Unavailable"}</small></div>
        {["pm2_5", "pm10"].map(key => <div key={key}><span>{LABELS[key]}</span><strong>{formatValue(point.pollutants?.[key])}</strong><small>{units[key] || "Unit unavailable"}</small></div>)}
        <div><span>Highest AQI subindex</span><strong>{dominant.join(", ") || "Unavailable"}</strong></div>
      </div>
      {Object.keys(history).length > 0 && <div className="eva-history-trend">
        <strong>Recent model history</strong>
        {["pm2_5", "pm10"].filter(key => history[key]).map(key => <span key={key}>
          {LABELS[key]} · earlier 12h {formatValue(history[key].previous_mean)} → recent 12h {formatValue(history[key].recent_mean)} {units[key] || ""}
        </span>)}
      </div>}
      {Object.keys(baseline).length > 0 && <p className="eva-forecast-time">Historical trend baseline · {Object.entries(baseline).map(([key, value]) => `${LABELS[key]} ${formatValue(value)} ${units[key] || ""}`).join(" · ")}. Shown when it beat persistence on the recent six-hour model holdout.</p>}
      <p className="eva-forecast-note">PM10 includes finer particles such as PM2.5. Forecasts describe particle size fractions and pollutant concentrations. They do not identify individual particle composition or replace station measurements.</p>
    </>}
  </section>;
}
