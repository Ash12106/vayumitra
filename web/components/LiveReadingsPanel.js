"use client";

import { cities, formatReading, pollutants, useLiveAir } from "./useLiveAir";

export default function LiveReadingsPanel() {
  const { city, setCity, reading, status, refreshNow } = useLiveAir();

  return (
    <section className="live-panel" aria-labelledby="live-title">
      <div className="live-heading">
        <div><p className="eyebrow">CURRENT CONDITIONS</p><h2 id="live-title">Live air measurements</h2></div>
        <div className="live-controls">
          <label className="field-label" htmlFor="live-city">Location</label>
          <select id="live-city" value={city} onChange={event => setCity(event.target.value)}>
            {cities.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
          <button className="quiet-button" type="button" onClick={refreshNow} disabled={status === "loading"}>Refresh</button>
        </div>
      </div>
      {status === "ready" && reading ? <>
        <div className="live-meta"><span className="live-pill"><i />LIVE</span><span>{reading.location}, {reading.country}</span><span>Updated {reading.time.replace("T", " ")}</span></div>
        <div className="reading-grid">
          {pollutants.map(([label, key, unit]) => <div className="reading" key={key}>
            <span className="reading-label">{label}</span><strong>{formatReading(reading[key])}</strong><span className="reading-unit">{unit}</span>
          </div>)}
        </div>
        <p className="source-note">Source: Open-Meteo Air Quality API · Values are reported as returned by the provider. No health category is inferred.</p>
      </> : <div className={`live-message ${status}`} role="status" aria-live="polite">
        <strong>{status === "loading" ? "Fetching current readings…" : "Current readings are unavailable."}</strong>
        <p>{status === "loading" ? "Location and pollutant data are being requested from Open-Meteo." : "No sample values are shown. Check your connection or refresh to try again."}</p>
      </div>}
    </section>
  );
}
