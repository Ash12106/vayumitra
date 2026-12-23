"use client";
import { useEffect, useState } from "react";
import { cities } from "./useLiveAir";

export default function LiveModelGraph() {
  const [city, setCity] = useState(cities[0]);
  const [series, setSeries] = useState(null);
  const [status, setStatus] = useState("loading");
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setStatus("loading");
      try {
        const g = new URL("https://geocoding-api.open-meteo.com/v1/search");
        g.search = new URLSearchParams({ name: city, count: "1", language: "en", format: "json", countryCode: "IN" });
        const gr = await fetch(g); if (!gr.ok) throw new Error("geo");
        const loc = (await gr.json()).results?.[0]; if (!loc) throw new Error("loc");
        const a = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
        a.search = new URLSearchParams({ latitude: String(loc.latitude), longitude: String(loc.longitude), current: "pm2_5", hourly: "pm2_5", past_days: "2", forecast_days: "1", timezone: "auto" });
        const ar = await fetch(a); if (!ar.ok) throw new Error("air");
        const d = await ar.json();
        const rows = (d.hourly?.time || []).map((t, i) => ({ t, pm: d.hourly.pm2_5?.[i] })).filter(r => Number.isFinite(r.pm));
        if (!rows.length) throw new Error("empty");
        if (!cancelled) { setSeries({ rows, name: loc.name, current: d.current }); setStatus("ready"); }
      } catch { if (!cancelled) setStatus("unavailable"); }
    })();
    return () => { cancelled = true; };
  }, [city]);
  const rows = series?.rows || [];
  const max = Math.max(...rows.map(r => r.pm), 1);
  const pts = rows.map((r, i) => `${32 + i * (696 / Math.max(rows.length - 1, 1))},${146 - (r.pm / max) * 112}`).join(" ");
  const current = series?.current;
  return <div className="chart-wrap">
    <label>City <select value={city} onChange={e => setCity(e.target.value)}>{cities.map(c => <option key={c}>{c}</option>)}</select></label>
    {status === "loading" && <p role="status">Fetching live Open-Meteo hourly series…</p>}
    {status === "unavailable" && <p role="alert">Live graph unavailable right now. Historical model results below still stand.</p>}
    {status === "ready" && <>
      <svg className="chart" viewBox="0 0 760 176" role="img" aria-label={`Live PM2.5 hourly graph for ${series.name}, ${rows.length} points`}>
        {[34, 90, 146].map(y => <line key={y} x1="32" x2="728" y1={y} y2={y} className="chart-grid" />)}
        <polyline points={pts} className="chart-predicted" />
      </svg>
      <div className="chart-legend"><span><i className="legend-line predicted-line" />PM2.5 µg/m³ · {series.name}</span><span>Current {Number.isFinite(current?.pm2_5) ? `${current.pm2_5} µg/m³` : "unavailable"}{current?.time ? ` at ${current.time}` : ""}</span></div>
      <p className="chart-note">Live Open-Meteo CAMS hourly model data, past 2 days and today’s forecast · area estimate, not a station sensor · separate from historical UCI training data</p>
    </>}
  </div>;
}
