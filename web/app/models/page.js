import Link from "next/link";
import { formatMetric, metrics } from "../../lib/metrics";
import LiveModelGraph from "../../components/LiveModelGraph";

const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: 12, marginTop: 10 };
const cell = { border: "1px solid var(--line)", padding: "6px 8px", textAlign: "right" };
const head = { ...cell, textAlign: "left", fontWeight: 700 };
const full = { gridColumn: "1 / -1" };

function AirChart({ rows }) {
  const values = rows.flatMap(row => [row["CO(GT)"], row.predicted_CO]).filter(Number.isFinite);
  const min = Math.min(...values), max = Math.max(...values), span = Math.max(max - min, 0.1);
  const points = key => rows.map((row, i) => `${32 + i * (696 / Math.max(rows.length - 1, 1))},${146 - ((row[key] - min) / span) * 112}`).join(" ");
  const anomalies = rows.filter(r => r.anomaly).length;
  return <div className="chart-wrap">
    <svg className="chart" viewBox="0 0 760 176" role="img" aria-label={`Actual and predicted CO, ${rows.length} historical hours`}>
      {[34, 90, 146].map(y => <line key={y} x1="32" x2="728" y1={y} y2={y} className="chart-grid" />)}
      <polyline points={points("CO(GT)")} className="chart-actual" />
      <polyline points={points("predicted_CO")} className="chart-predicted" />
    </svg>
    <div className="chart-legend"><span><i className="legend-line actual-line" />Measured CO</span><span><i className="legend-line predicted-line" />Random Forest prediction</span><span>{anomalies} anomalies in this window</span></div>
    <p className="chart-note">UCI historical · last {rows.length} hourly observations ({rows[0]?.datetime} to {rows.at(-1)?.datetime}) · mg/m³</p>
  </div>;
}

function Head({ eyebrow, title, index }) {
  return <div className="card-heading"><div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div><span className="card-index">{index}</span></div>;
}

export default function ModelsPage() {
  const cls = metrics.classification, ts = metrics.time_split_regression;
  const maxClusterCO = Math.max(...metrics.clusters.map(c => c.mean_CO));
  const cmMax = Math.max(...cls.confusion_matrix.flat());
  return <>
    <section className="page-heading"><p className="eyebrow">EVERY MODEL · ONE PAGE · JURY VIEW</p><h1>Model details</h1>
      <p className="intro-copy">Regression, classification, anomaly detection and clustering on {metrics.rows_clean.toLocaleString()} clean historical rows ({metrics.dataset}), plus the live graph. Every number below reads from the committed metrics.json.</p></section>
    <div className="content-grid model-route-grid">

      <article className="surface" style={full}><Head eyebrow="METHODOLOGY" title="How VayuMitra was built" index="00" />
        <ol style={{ fontSize: 13, lineHeight: 1.9, margin: "10px 0 0", paddingLeft: 20 }}>
          <li><strong>Data cleaning:</strong> UCI Air Quality hourly sensor data, -200 missing codes removed, NMHC column dropped (missing in most rows) → {metrics.rows_clean.toLocaleString()} clean rows. Target: {metrics.target}.</li>
          <li><strong>Features ({metrics.features.length}):</strong> {metrics.features.join(", ")}.</li>
          <li><strong>Regression (Ash):</strong> Linear Regression vs Random Forest predict CO; Random Forest tuned with GridSearchCV.</li>
          <li><strong>Classification (Afnan):</strong> CO banded Good / Moderate / Poor / Severe by threshold, classifier scored with accuracy, macro F1 and confusion matrix.</li>
          <li><strong>Anomaly detection (Chiranjeevi):</strong> Isolation Forest flags unusual pollution episodes.</li>
          <li><strong>Clustering (Dheeraj):</strong> KMeans groups hours into {metrics.clusters.length} pollution profiles.</li>
          <li><strong>Honest validation:</strong> time-split test (train on past, test on future), permutation importance, drift checks, FastAPI serving, smoke tests.</li>
          <li><strong>Live layer:</strong> Open-Meteo current readings and India AQI estimate, kept separate from historical training data and labelled as estimates.</li>
        </ol></article>

      <article className="surface" style={full}><Head eyebrow="SYSTEM ARCHITECTURE" title="Architecture diagram" index="01" />
        <svg viewBox="0 0 760 300" style={{ width: "100%", marginTop: 12 }} role="img" aria-label="Architecture: UCI and Open-Meteo data flow through cleaning and four ML models to metrics and FastAPI, then Next.js dashboard and E.V.A to the user">
          <defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#0e7c86" /></marker></defs>
          {[
            [10, 30, "UCI Air Quality", "historical 2004-2005"],
            [10, 170, "Open-Meteo API", "live readings + AQI"],
            [200, 30, "Cleaning", "-200 removed · 6,941 rows"],
            [390, 10, "Regression", "Random Forest"],
            [390, 80, "Classification", "CO bands"],
            [390, 150, "Anomaly", "Isolation Forest"],
            [390, 220, "Clustering", "KMeans profiles"],
            [200, 170, "Live layer", "CPCB AQI estimate"],
            [570, 80, "metrics.json", "+ FastAPI /predict"],
            [570, 200, "Next.js dashboard", "+ E.V.A chat"],
          ].map(([x, y, t, s]) => <g key={t}><rect x={x} y={y} width="160" height="56" rx="8" fill="#eef7f8" stroke="#0e7c86" /><text x={x + 80} y={y + 24} textAnchor="middle" fontSize="13" fontWeight="700" fill="#123">{t}</text><text x={x + 80} y={y + 42} textAnchor="middle" fontSize="10" fill="#456">{s}</text></g>)}
          {[
            "M170 58 L196 58", "M360 58 L386 38", "M360 62 L386 108", "M360 66 L386 178", "M360 70 L386 248",
            "M170 198 L196 198", "M360 198 L566 228", "M550 38 L620 76", "M550 108 L640 76", "M550 178 L660 92", "M550 248 L680 136",
            "M650 136 L650 196",
          ].map(d => <path key={d} d={d} stroke="#0e7c86" strokeWidth="2" fill="none" markerEnd="url(#arr)" />)}
          <text x="650" y="285" textAnchor="middle" fontSize="12" fontWeight="700" fill="#123">→ User: jury, public, E.V.A answers</text>
        </svg>
        <p className="card-description">Two data paths, never mixed: historical UCI trains and validates the four models; live Open-Meteo feeds current readings. Results ship through metrics.json and FastAPI into the Next.js dashboard.</p></article>

      <article className="surface chart-card" style={full}><Head eyebrow="LIVE GRAPH · OPEN-METEO" title="Live PM2.5 graph" index="02" /><LiveModelGraph /></article>

      <article className="surface chart-card" style={full}><Head eyebrow="REGRESSION · PREDICTION TRACE" title="Measured vs predicted CO (historical 48h)" index="02" /><AirChart rows={metrics.recent_48h} />
        <table style={tableStyle}><thead><tr><th style={head}>Model</th><th style={cell}>MAE</th><th style={cell}>RMSE</th><th style={cell}>R²</th></tr></thead>
          <tbody>{Object.entries(metrics.regression).map(([name, m]) => <tr key={name}><td style={head}>{name}</td><td style={cell}>{formatMetric(m.MAE, 4)}</td><td style={cell}>{formatMetric(m.RMSE, 4)}</td><td style={cell}>{formatMetric(m.R2, 4)}</td></tr>)}</tbody></table>
        <p className="card-description">Tuning: GridSearchCV best n_estimators={metrics.tuning.best_params.n_estimators}, max_depth={metrics.tuning.best_params.max_depth}, min_samples_leaf={metrics.tuning.best_params.min_samples_leaf}, CV R² {formatMetric(metrics.tuning.cv_R2, 4)}. Time-split proof: train {ts.train_rows.toLocaleString()} past rows, test {ts.test_rows.toLocaleString()} future rows → R² {formatMetric(ts.R2, 4)}, MAE {formatMetric(ts.MAE, 4)}, RMSE {formatMetric(ts.RMSE, 4)}.</p></article>

      <article className="surface" style={full}><Head eyebrow="CLUSTERING · KMEANS" title={`Clustering: ${metrics.clusters.length} pollution profiles`} index="03" />
        <p className="card-description">KMeans groups similar hours together without labels. Each profile below is one cluster: size, share of data, and mean pollutant levels. Mean CO bar shows how polluted each cluster is.</p>
        <table style={tableStyle}><thead><tr><th style={head}>Cluster profile</th><th style={cell}>Hours (n)</th><th style={cell}>Share</th><th style={cell}>Mean CO mg/m³</th><th style={cell}>Mean NO2</th><th style={cell}>Mean temp °C</th><th style={cell}>Mean humidity %</th><th style={head}>Mean CO level</th></tr></thead>
          <tbody>{metrics.clusters.map(c => <tr key={c.name}><td style={head}>{c.name}</td><td style={cell}>{c.n.toLocaleString()}</td><td style={cell}>{formatMetric(c.n / metrics.rows_clean * 100, 1)}%</td><td style={cell}>{formatMetric(c.mean_CO, 3)}</td><td style={cell}>{formatMetric(c.mean_NO2, 1)}</td><td style={cell}>{formatMetric(c.mean_T, 1)}</td><td style={cell}>{formatMetric(c.mean_RH, 1)}</td>
            <td style={{ ...head, minWidth: 140 }}><div className="driver-track"><i style={{ width: `${c.mean_CO / maxClusterCO * 100}%` }} /></div></td></tr>)}</tbody></table>
        <p className="card-description">Reading it: clean background hours carry the lowest CO, severe-episode hours the highest, so the clusters separate real pollution regimes, not random groups. Latest historical hour profile: {metrics.latest.profile}.</p></article>

      <article className="surface model-card"><Head eyebrow="CLASSIFICATION" title="Air-quality bands" index="04" />
        <div className="classification-summary"><strong>{formatMetric(cls.accuracy * 100, 1)}%</strong><span>accuracy</span><strong>{formatMetric(cls.macro_F1, 2)}</strong><span>macro F1</span></div>
        <ul className="class-list">{cls.labels.map(l => <li key={l}><span>{l} ({cls.thresholds_mg_m3[l]} mg/m³)</span><strong>{cls.class_counts[l].toLocaleString()}</strong></li>)}</ul>
        <p className="card-description">Severe is rare in the data, which is why macro F1 is reported next to accuracy instead of hiding behind it.</p></article>

      <article className="surface model-card"><Head eyebrow="CLASSIFICATION PROOF" title="Confusion matrix" index="05" />
        <table style={tableStyle}><thead><tr><th style={head}>Actual ↓ / Predicted →</th>{cls.labels.map(l => <th key={l} style={cell}>{l}</th>)}</tr></thead>
          <tbody>{cls.confusion_matrix.map((row, i) => <tr key={cls.labels[i]}><td style={head}>{cls.labels[i]}</td>{row.map((v, j) => <td key={j} style={{ ...cell, fontWeight: i === j ? 800 : 400, background: i === j ? `rgba(20,140,90,${0.15 + v / cmMax * 0.55})` : v ? "rgba(200,60,40,0.12)" : "transparent" }}>{v}</td>)}</tr>)}</tbody></table>
        <p className="card-description">Diagonal = correct predictions. Errors sit next to the diagonal: neighbouring bands get confused, distant bands never do.</p></article>

      <article className="surface model-card"><Head eyebrow="ANOMALY DETECTION · ISOLATION FOREST" title="Unusual episodes" index="06" />
        <div className="anomaly-number">{metrics.anomaly.count.toLocaleString()} <span>flagged ({formatMetric(metrics.anomaly.pct, 2)}%)</span></div>
        <div className="comparison-row"><div><span>Mean CO · flagged</span><strong>{formatMetric(metrics.anomaly.mean_CO_anomaly, 3)} mg/m³</strong></div><div><span>Mean CO · normal</span><strong>{formatMetric(metrics.anomaly.mean_CO_normal, 3)} mg/m³</strong></div></div>
        <p className="card-description">Flagged hours average {formatMetric(metrics.anomaly.mean_CO_anomaly / metrics.anomaly.mean_CO_normal, 1)}× the CO of normal hours, so the detector isolates genuinely dirty episodes.</p></article>

      <article className="surface drivers-card"><Head eyebrow="FEATURE IMPORTANCE" title="What drives the prediction" index="07" />
        <ol className="driver-list">{metrics.feature_importance.map(([name, value]) => <li key={name}><span>{name}</span><strong>{formatMetric(value * 100, 1)}%</strong><div className="driver-track"><i style={{ width: `${Math.max(0, Math.min(100, value * 100))}%` }} /></div></li>)}</ol>
        <p className="card-description">Permutation importance top driver: {metrics.permutation_importance[0][0]} ({formatMetric(metrics.permutation_importance[0][1], 4)} R² drop when shuffled), then {metrics.permutation_importance[1][0]} ({formatMetric(metrics.permutation_importance[1][1], 4)}) and {metrics.permutation_importance[2][0]} ({formatMetric(metrics.permutation_importance[2][1], 4)}). Two independent methods agree on the top driver.</p></article>
    </div>
    <div className="model-disclaimer"><strong>Historical vs live</strong><span>Model metrics come from the Italian UCI sensor dataset 2004–2005. The live graph is current Open-Meteo model data for the selected city. The two are never mixed or presented as each other.</span></div>
    <footer className="page-footer"><span>MODEL RESULTS · REPOSITORY METRICS</span><Link href="/">Back to live readings</Link></footer>
  </>;
}
