import Link from "next/link";
import { formatMetric, metrics } from "../../lib/metrics";

function AirChart({ rows }) {
  const values = rows.flatMap(row => [row["CO(GT)"], row.predicted_CO]).filter(Number.isFinite);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 0.1);
  const points = key => rows.map((row, index) => {
    const x = 32 + index * (696 / Math.max(rows.length - 1, 1));
    const y = 146 - ((row[key] - min) / span) * 112;
    return `${x},${y}`;
  }).join(" ");
  return <div className="chart-wrap">
    <svg className="chart" viewBox="0 0 760 176" role="img" aria-label={`Actual and predicted carbon monoxide across ${rows.length} historical hourly observations. Values range from ${formatMetric(min)} to ${formatMetric(max)} milligrams per cubic metre.`}>
      {[34, 90, 146].map(y => <line key={y} x1="32" x2="728" y1={y} y2={y} className="chart-grid" />)}
      <polyline points={points("CO(GT)")} className="chart-actual" />
      <polyline points={points("predicted_CO")} className="chart-predicted" />
    </svg>
    <div className="chart-legend"><span><i className="legend-line actual-line" />Measured CO</span><span><i className="legend-line predicted-line" />Model prediction</span></div>
    <p className="chart-note">UCI Air Quality dataset · recent 48 hourly observations · mg/m³</p>
  </div>;
}

export default function ModelsPage() {
  const forest = metrics.regression.RandomForest;
  const classification = metrics.classification;
  return <>
    <section className="page-heading"><p className="eyebrow">HISTORICAL STUDY · UCI 2004–2005</p><h1>Model details</h1><p className="intro-copy">Results from the historical dataset, with each metric kept tied to its saved source.</p></section>
    <div className="content-grid model-route-grid">
      <article className="surface chart-card">
        <div className="card-heading"><div><p className="eyebrow">PREDICTION TRACE</p><h2>Measured vs predicted CO</h2></div><span className="card-index">01</span></div>
        <AirChart rows={metrics.recent_48h} />
      </article>
      <article className="surface drivers-card">
        <div className="card-heading"><div><p className="eyebrow">RANDOM FOREST</p><h2>Top model drivers</h2></div><span className="card-index">02</span></div>
        <p className="card-description">Feature importance values from the trained CO prediction model.</p>
        <ol className="driver-list">{metrics.feature_importance.slice(0, 5).map(([name, value]) => <li key={name}><span>{name}</span><strong>{formatMetric(value * 100, 1)}%</strong><div className="driver-track"><i style={{ width: `${Math.max(0, Math.min(100, value * 100))}%` }} /></div></li>)}</ol>
        <div className="model-score"><span>Test-set R²</span><strong>{formatMetric(forest.R2, 4)}</strong><span>MAE</span><strong>{formatMetric(forest.MAE, 4)} mg/m³</strong></div>
      </article>
      <article className="surface model-card">
        <div className="card-heading"><div><p className="eyebrow">CLASSIFICATION</p><h2>Air-quality bands</h2></div><span className="card-index">03</span></div>
        <p className="card-description">Historical category distribution. “Severe” has limited observations.</p>
        <div className="classification-summary"><strong>{formatMetric(classification.accuracy * 100, 1)}%</strong><span>accuracy</span><strong>{formatMetric(classification.macro_F1, 2)}</strong><span>macro F1</span></div>
        <ul className="class-list">{Object.entries(classification.class_counts).map(([label, count]) => <li key={label}><span>{label}</span><strong>{count.toLocaleString()}</strong></li>)}</ul>
      </article>
      <article className="surface model-card">
        <div className="card-heading"><div><p className="eyebrow">ANOMALY DETECTION</p><h2>Unusual episodes</h2></div><span className="card-index">04</span></div>
        <div className="anomaly-number">{metrics.anomaly.count.toLocaleString()} <span>flagged</span></div>
        <p className="card-description">Isolation Forest flagged {formatMetric(metrics.anomaly.pct, 2)}% of the historical observations.</p>
        <div className="comparison-row"><div><span>Mean CO · flagged</span><strong>{formatMetric(metrics.anomaly.mean_CO_anomaly)} mg/m³</strong></div><div><span>Mean CO · unflagged</span><strong>{formatMetric(metrics.anomaly.mean_CO_normal)} mg/m³</strong></div></div>
      </article>
    </div>
    <div className="model-disclaimer"><strong>Historical data note</strong><span>These results are based on an Italian sensor dataset from 2004–2005; they do not describe current conditions in the selected live city.</span></div>
    <footer className="page-footer"><span>MODEL RESULTS · REPOSITORY METRICS</span><Link href="/">Back to live readings</Link></footer>
  </>;
}
