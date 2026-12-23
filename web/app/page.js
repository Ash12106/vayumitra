"use client";

import { useEffect, useMemo, useState } from "react";
import metrics from "./metrics.json";

const cities = ["Mysuru", "Bengaluru", "Delhi", "Mumbai"];
const pollutants = [
  ["PM2.5", "pm2_5", "µg/m³"],
  ["PM10", "pm10", "µg/m³"],
  ["Carbon monoxide", "carbon_monoxide", "µg/m³"],
  ["Nitrogen dioxide", "nitrogen_dioxide", "µg/m³"],
  ["Ozone", "ozone", "µg/m³"],
];
const categoryBands = Object.entries(metrics.classification.thresholds_mg_m3).map(([name, expression]) => {
  const limits = (String(expression).match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(Number.isFinite);
  return { name, limit: String(expression).trim().startsWith(">") ? Infinity : Math.max(...limits) };
});
function categoryFor(value) {
  return categoryBands.find(band => value <= band.limit)?.name || categoryBands.at(-1)?.name || "Unavailable";
}

function format(value, digits = 2) {
  if (value === null || value === undefined || value === "") return "—";
  return Number.isFinite(Number(value)) ? Number(value).toLocaleString(undefined, { maximumFractionDigits: digits }) : "—";
}

function AirChart({ rows }) {
  const { actual, predicted, min, max } = useMemo(() => {
    const values = rows.flatMap(row => [row["CO(GT)"], row.predicted_CO]).filter(Number.isFinite);
    const low = Math.min(...values);
    const high = Math.max(...values);
    const span = Math.max(high - low, 0.1);
    const point = (value, index) => `${32 + index * (696 / Math.max(rows.length - 1, 1))},${146 - ((value - low) / span) * 112}`;
    return {
      actual: rows.map((row, index) => point(row["CO(GT)"], index)).join(" "),
      predicted: rows.map((row, index) => point(row.predicted_CO, index)).join(" "),
      min: low,
      max: high,
    };
  }, [rows]);

  return (
    <div className="chart-wrap">
      <svg className="chart" viewBox="0 0 760 176" role="img" aria-label={`Actual and predicted carbon monoxide across 48 historical hourly observations. Values range from ${format(min)} to ${format(max)} milligrams per cubic metre.`}>
        {[34, 90, 146].map(y => <line key={y} x1="32" x2="728" y1={y} y2={y} className="chart-grid" />)}
        <polyline points={actual} className="chart-actual" />
        <polyline points={predicted} className="chart-predicted" />
      </svg>
      <div className="chart-legend"><span><i className="legend-line actual-line" />Measured CO</span><span><i className="legend-line predicted-line" />Model prediction</span></div>
      <p className="chart-note">UCI Air Quality dataset · 48 consecutive historical hours · mg/m³</p>
    </div>
  );
}

export default function Home() {
  const [city, setCity] = useState(cities[0]);
  const [live, setLive] = useState(null);
  const [liveState, setLiveState] = useState("loading");
  const [refresh, setRefresh] = useState(0);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [co, setCo] = useState(String(metrics.latest["CO(GT)"]));

  useEffect(() => {
    let cancelled = false;
    async function loadAir() {
      setLiveState("loading");
      setLive(null);
      try {
        const geoUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
        geoUrl.search = new URLSearchParams({ name: city, count: "1", language: "en", format: "json", countryCode: "IN" });
        const geoResponse = await fetch(geoUrl);
        if (!geoResponse.ok) throw new Error("Location lookup failed");
        const locations = (await geoResponse.json()).results;
        if (!locations?.length) throw new Error("Location not found");
        const location = locations[0];

        const airUrl = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
        airUrl.search = new URLSearchParams({
          latitude: String(location.latitude),
          longitude: String(location.longitude),
          current: pollutants.map(([, key]) => key).join(","),
          timezone: "auto",
        });
        const airResponse = await fetch(airUrl);
        if (!airResponse.ok) throw new Error("Air quality request failed");
        const payload = await airResponse.json();
        if (!payload.current || !payload.current.time) throw new Error("Current readings unavailable");
        if (!cancelled) {
          setLive({ ...payload.current, location: location.name, country: location.country });
          setLiveState("ready");
        }
      } catch {
        if (!cancelled) setLiveState("unavailable");
      }
    }
    loadAir();
    return () => { cancelled = true; };
  }, [city, refresh]);

  function answerFromReadings(event) {
    event.preventDefault();
    const text = question.trim().toLowerCase();
    if (!text) {
      setAnswer("Enter a question to see whether it matches one of the available live readings.");
      return;
    }
    if (!live) {
      setAnswer("I can’t answer from live measurements because the latest Open-Meteo fetch is unavailable.");
      return;
    }
    const selected = pollutants.find(([label, key]) => text.includes(label.toLowerCase()) || text.includes(key.replaceAll("_", " ")) || (label === "Carbon monoxide" && /\bco\b/.test(text)) || (label === "Nitrogen dioxide" && /\bno2\b/.test(text)));
    if (!selected) {
      setAnswer("I can only report the live PM2.5, PM10, carbon monoxide, nitrogen dioxide, and ozone readings shown above. I don’t have enough verified data to answer that question.");
      return;
    }
    const [label, key, unit] = selected;
    const value = live[key];
    setAnswer(Number.isFinite(Number(value))
      ? `${label}: ${format(value)} ${unit} in the Open-Meteo reading for ${live.location}, ${live.country}, timestamped ${live.time.replace("T", " ")}.`
      : `${label} is not present in the latest Open-Meteo response.`);
  }

  const category = co !== "" && Number.isFinite(Number(co)) && Number(co) >= 0 ? categoryFor(Number(co)) : "Unavailable";
  const forest = metrics.regression.RandomForest;
  const classification = metrics.classification;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#top" aria-label="VayuMitra home"><span className="brand-mark" aria-hidden="true">V</span><span>VayuMitra</span></a>
        <p className="sidebar-kicker">AIR QUALITY WORKSPACE</p>
        <nav className="side-nav" aria-label="Dashboard sections">
          <a href="#live" className="nav-active"><span>01</span> Live readings</a>
          <a href="#history"><span>02</span> Model overview</a>
          <a href="#models"><span>03</span> Model details</a>
          <a href="#tools"><span>04</span> CO explorer</a>
        </nav>
        <div className="sidebar-note"><span className="note-rule" /><p>Live measurements and historical model results are shown as separate sources.</p></div>
        <div className="sidebar-foot">VAYUMITRA<br />ENVIRONMENTAL ANALYSIS</div>
      </aside>

      <main className="main-content" id="top">
        <header className="topbar">
          <div className="breadcrumb">Dashboard <span>/</span> Air quality</div>
          <div className="topbar-meta"><span className={`connection-dot ${liveState}`} />{liveState === "ready" ? "Open-Meteo connected" : liveState === "loading" ? "Fetching current data" : "Live data unavailable"}</div>
        </header>

        <section className="intro-row" aria-labelledby="page-title">
          <div>
            <p className="eyebrow">AIR QUALITY, WITH CONTEXT</p>
            <h1 id="page-title">Know what the<br className="desktop-break" /> air is telling you.</h1>
            <p className="intro-copy">Explore current pollutant measurements alongside a clearly labelled historical prediction study.</p>
          </div>
          <div className="dataset-stamp"><span className="stamp-mark">DATA NOTE</span><p>Prediction metrics use the UCI Air Quality dataset, collected in Italy during 2004–2005. They are not local live readings.</p></div>
        </section>

        <section className="live-panel" id="live" aria-labelledby="live-title">
          <div className="live-heading">
            <div><p className="eyebrow">CURRENT CONDITIONS</p><h2 id="live-title">Live air measurements</h2></div>
            <div className="live-controls">
              <label className="field-label" htmlFor="city">Location</label>
              <select id="city" value={city} onChange={event => { setCity(event.target.value); setAnswer(""); }}>
                {cities.map(name => <option key={name} value={name}>{name}</option>)}
              </select>
              <button className="quiet-button" type="button" onClick={() => setRefresh(value => value + 1)} disabled={liveState === "loading"}>Refresh</button>
            </div>
          </div>
          {liveState === "ready" && live ? <>
            <div className="live-meta"><span className="live-pill"><i />LIVE</span><span>{live.location}, {live.country}</span><span>Updated {live.time.replace("T", " ")}</span></div>
            <div className="reading-grid">
              {pollutants.map(([label, key, unit]) => <div className="reading" key={key}>
                <span className="reading-label">{label}</span><strong>{format(live[key])}</strong><span className="reading-unit">{unit}</span>
              </div>)}
            </div>
            <p className="source-note">Source: Open-Meteo Air Quality API · Values are reported as returned by the provider. No health category is inferred.</p>
          </> : <div className={`live-message ${liveState}`} role="status" aria-live="polite">
            <strong>{liveState === "loading" ? "Fetching current readings…" : "Current readings are unavailable."}</strong>
            <p>{liveState === "loading" ? "Location and pollutant data are being requested from Open-Meteo." : "No sample values are shown. Check your connection or refresh to try again."}</p>
          </div>}
        </section>

        <section className="section-block" id="history" aria-labelledby="history-title">
          <div className="section-heading"><div><p className="eyebrow">HISTORICAL STUDY · UCI 2004–2005</p><h2 id="history-title">Model performance, at a glance</h2></div><span className="section-aside">Source: repository metrics.json</span></div>
          <div className="metric-grid">
            <article className="metric-card"><span>Clean observations</span><strong>{metrics.rows_clean.toLocaleString()}</strong><small>Hourly rows in historical dataset</small></article>
            <article className="metric-card metric-featured"><span>Random Forest R²</span><strong>{format(forest.R2, 4)}</strong><small>CO prediction · held-out test split</small></article>
            <article className="metric-card"><span>Mean absolute error</span><strong>{format(forest.MAE, 4)} <em>mg/m³</em></strong><small>Random Forest CO prediction</small></article>
            <article className="metric-card"><span>Classification accuracy</span><strong>{format(classification.accuracy * 100, 1)}<em>%</em></strong><small>Air-quality category model</small></article>
          </div>
        </section>

        <section className="content-grid" id="models">
          <article className="surface chart-card">
            <div className="card-heading"><div><p className="eyebrow">PREDICTION TRACE</p><h2>Measured vs predicted CO</h2></div><span className="card-index">01 / 04</span></div>
            <AirChart rows={metrics.recent_48h} />
          </article>
          <article className="surface drivers-card">
            <div className="card-heading"><div><p className="eyebrow">RANDOM FOREST</p><h2>Top model drivers</h2></div><span className="card-index">02 / 04</span></div>
            <p className="card-description">Feature importance values from the trained CO prediction model.</p>
            <ol className="driver-list">{metrics.feature_importance.slice(0, 5).map(([name, value]) => <li key={name}><span>{name}</span><strong>{format(value * 100, 1)}%</strong><div className="driver-track"><i style={{ width: `${Math.max(0, Math.min(100, value * 100))}%` }} /></div></li>)}</ol>
          </article>
          <article className="surface model-card">
            <div className="card-heading"><div><p className="eyebrow">CLASSIFICATION</p><h2>Air-quality bands</h2></div><span className="card-index">03 / 04</span></div>
            <p className="card-description">Historical training set distribution. “Severe” has limited observations.</p>
            <div className="classification-summary"><strong>{format(classification.accuracy * 100, 1)}%</strong><span>accuracy</span><strong>{format(classification.macro_F1, 2)}</strong><span>macro F1</span></div>
            <ul className="class-list">{Object.entries(classification.class_counts).map(([label, count]) => <li key={label}><span>{label}</span><strong>{count.toLocaleString()}</strong></li>)}</ul>
          </article>
          <article className="surface model-card">
            <div className="card-heading"><div><p className="eyebrow">ANOMALY DETECTION</p><h2>Unusual episodes</h2></div><span className="card-index">04 / 04</span></div>
            <div className="anomaly-number">{metrics.anomaly.count.toLocaleString()} <span>flagged</span></div>
            <p className="card-description">Isolation Forest flagged {format(metrics.anomaly.pct, 2)}% of the historical observations.</p>
            <div className="comparison-row"><div><span>Mean CO · flagged</span><strong>{format(metrics.anomaly.mean_CO_anomaly)} mg/m³</strong></div><div><span>Mean CO · unflagged</span><strong>{format(metrics.anomaly.mean_CO_normal)} mg/m³</strong></div></div>
          </article>
        </section>

        <section className="tools-grid" id="tools">
          <article className="surface explorer-card">
            <p className="eyebrow">HISTORICAL CO EXPLORER</p><h2>Explore the model’s category bands</h2>
            <p className="card-description">Move the control to inspect the repository’s CO category thresholds. This is a model exploration, not a live reading or health recommendation.</p>
            <label className="range-label" htmlFor="co-range"><span>CO concentration</span><strong>{Number(co).toFixed(1)} mg/m³</strong></label>
            <input id="co-range" type="number" min="0" step="0.1" value={co} onChange={event => setCo(event.target.value)} />
            <div className="category-result"><span>Model band</span><strong>{category}</strong></div>
            <p className="source-note">Bands: {categoryBands.map(band => `${band.name} ${metrics.classification.thresholds_mg_m3[band.name]}`).join(" · ")} mg/m³. Source: repository classification thresholds.</p>
          </article>
          <article className="surface ask-card">
            <p className="eyebrow">VERIFIED READING LOOKUP</p><h2>Ask about a measurement</h2>
            <p className="card-description">This lookup only repeats a pollutant value from the latest successful Open-Meteo response.</p>
            <form onSubmit={answerFromReadings} className="ask-form">
              <label htmlFor="question">Question</label>
              <div className="ask-controls"><input id="question" value={question} onChange={event => setQuestion(event.target.value)} placeholder="What is the PM2.5 reading?" /><button type="submit" disabled={!question.trim()}>Look up</button></div>
            </form>
            <p className="answer" role="status" aria-live="polite">{answer || "Answers include the reported value, source, location, and timestamp. Unsupported questions get no guessed answer."}</p>
          </article>
        </section>

        <footer className="page-footer"><span>VAYUMITRA · AIR QUALITY INTELLIGENCE</span><span>Live provider readings and historical model results remain separate.</span></footer>
      </main>
    </div>
  );
}
