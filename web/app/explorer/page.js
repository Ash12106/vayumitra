"use client";

import { useState } from "react";
import { categoryBands, categoryFor, formatMetric, metrics } from "../../lib/metrics";

export default function ExplorerPage() {
  const [value, setValue] = useState(String(metrics.latest["CO(GT)"]));
  const numeric = value.trim() === "" ? NaN : Number(value);
  const category = categoryFor(numeric);
  return <>
    <section className="page-heading"><p className="eyebrow">HISTORICAL MODEL TOOL</p><h1>CO category explorer</h1><p className="intro-copy">Inspect the saved category bands from the historical UCI model. This does not classify current air or provide health advice.</p></section>
    <section className="surface explorer-page-card" aria-labelledby="explorer-title">
      <div className="card-heading"><div><p className="eyebrow">REPOSITORY THRESHOLDS</p><h2 id="explorer-title">Enter a CO concentration</h2></div><span className="card-index">MG/M³</span></div>
      <label className="explorer-input-label" htmlFor="co-value">CO concentration</label>
      <div className="explorer-input-row"><input id="co-value" type="number" min="0" step="0.1" value={value} onChange={event => setValue(event.target.value)} /><span>mg/m³</span></div>
      <div className="category-result large-category"><span>Historical model band</span><strong>{category}</strong></div>
      <div className="threshold-list" aria-label="Category thresholds">{categoryBands.map(band => <div className="threshold-item" key={band.name}><span>{band.name}</span><strong>{band.expression} mg/m³</strong></div>)}</div>
      <p className="source-note light-source-note">Threshold source: <code>web/app/metrics.json</code>. Initial value is the latest saved historical CO observation from that file.</p>
    </section>
    <footer className="page-footer"><span>HISTORICAL EXPLORER</span><span>Values are model inputs for exploration, not live measurements.</span></footer>
  </>;
}
