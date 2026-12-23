import { formatMetric } from "../lib/metrics";

export function ModelFlow() {
  return <div className="model-flow" aria-label="Model training process">
    {[
      ["01", "Prepare", "Clean UCI sensor records"],
      ["02", "Train", "Fit four model types"],
      ["03", "Evaluate", "Compare results and time split"],
      ["04", "Present", "Publish metrics to the dashboard"],
    ].map(([n, title, text]) => <div className="model-flow-step" key={n}>
      <span>{n}</span><strong>{title}</strong><small>{text}</small>
    </div>)}
  </div>;
}

export function PredictionChart({ rows }) {
  const valid = rows.filter(r => Number.isFinite(r["CO(GT)"]) && Number.isFinite(r.predicted_CO));
  if (!valid.length) return <p className="model-muted">No historical prediction rows are available.</p>;
  const values = valid.flatMap(r => [r["CO(GT)"], r.predicted_CO]);
  const low = Math.min(0, ...values), high = Math.max(...values, low + 0.1);
  const x = i => 55 + i * 650 / Math.max(valid.length - 1, 1);
  const y = value => 170 - (value - low) / (high - low) * 140;
  const points = key => valid.map((r, i) => `${x(i)},${y(r[key])}`).join(" ");
  return <figure className="model-figure">
    <svg viewBox="0 0 740 208" role="img" aria-label={`Measured and predicted carbon monoxide across ${valid.length} historical observations`}>
      {[0, .5, 1].map(f => {
        const value = low + f * (high - low);
        return <g key={f}><line x1="55" x2="705" y1={y(value)} y2={y(value)} className="chart-grid" />
          <text x="45" y={y(value) + 4} textAnchor="end">{formatMetric(value, 1)}</text></g>;
      })}
      <polyline points={points("CO(GT)")} className="chart-actual" />
      <polyline points={points("predicted_CO")} className="chart-predicted" />
      <text x="55" y="195">{valid[0].datetime?.slice(0, 10)}</text>
      <text x="705" y="195" textAnchor="end">{valid.at(-1).datetime?.slice(0, 10)}</text>
    </svg>
    <figcaption><div className="chart-legend"><span><i className="legend-line actual-line" />Measured CO</span><span><i className="legend-line predicted-line" />Predicted CO</span></div>
      <p>Historical hourly observations · CO in mg/m³</p></figcaption>
  </figure>;
}

export function MetricTable({ headers, children, caption }) {
  return <div className="model-table-wrap"><table className="model-table">
    <caption className="visually-hidden">{caption}</caption>
    <thead><tr>{headers.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
    <tbody>{children}</tbody>
  </table></div>;
}

export function MetricBars({ items, format = value => formatMetric(value, 3) }) {
  const max = Math.max(...items.map(item => Math.abs(item.value)), 0.0001);
  return <ul className="model-bars">{items.map(({ label, value }) => <li key={label}>
    <span>{label}</span><strong>{format(value)}</strong>
    <div className="driver-track" aria-hidden="true"><i style={{ width: `${Math.abs(value) / max * 100}%` }} /></div>
  </li>)}</ul>;
}

export function ClusterPlot({ clusters }) {
  const maxX = Math.max(...clusters.map(c => c.mean_NO2), 1);
  const maxY = Math.max(...clusters.map(c => c.mean_CO), 1);
  return <figure className="model-figure cluster-figure">
    <svg viewBox="0 0 740 230" role="img" aria-label="Cluster profiles plotted by mean nitrogen dioxide and mean carbon monoxide">
      {[0, .5, 1].map(f => <g key={f}>
        <line x1="65" x2="710" y1={184 - 150 * f} y2={184 - 150 * f} className="chart-grid" />
        <text x="55" y={188 - 150 * f} textAnchor="end">{formatMetric(maxY * f, 1)}</text>
        <text x={65 + 645 * f} y="202" textAnchor="middle">{formatMetric(maxX * f, 0)}</text>
      </g>)}
      {clusters.map((c, i) => <g key={c.name}>
        <circle cx={65 + c.mean_NO2 / maxX * 645} cy={184 - c.mean_CO / maxY * 150} r="12" fill="#0076a8" />
        <text x={65 + c.mean_NO2 / maxX * 645} y={188 - c.mean_CO / maxY * 150} textAnchor="middle" className="cluster-number">{i + 1}</text>
      </g>)}
      <text x="385" y="225" textAnchor="middle">Mean NO₂ (µg/m³)</text>
      <text x="15" y="110" transform="rotate(-90 15 110)" textAnchor="middle">Mean CO (mg/m³)</text>
    </svg>
    <figcaption><ul className="cluster-key">{clusters.map((c, i) => <li key={c.name}><strong>{i + 1}</strong> {c.name}</li>)}</ul></figcaption>
  </figure>;
}
