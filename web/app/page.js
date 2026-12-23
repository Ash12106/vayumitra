import Link from "next/link";
import LiveReadingsPanel from "../components/LiveReadingsPanel";
import { formatMetric, metrics } from "../lib/metrics";

export default function Home() {
  const forest = metrics.regression.RandomForest;
  return <>
    <section className="intro-row" aria-labelledby="page-title">
      <div>
        <p className="eyebrow">AIR QUALITY, WITH CONTEXT</p>
        <h1 id="page-title">Know what the air is telling you.</h1>
        <p className="intro-copy">Current pollutant measurements and a clearly labelled historical prediction study, each shown with its source.</p>
      </div>
      <div className="dataset-stamp"><span className="stamp-mark">DATA NOTE</span><p>Prediction metrics use UCI Air Quality measurements collected in Italy during 2004–2005. They are not local live readings.</p></div>
    </section>

    <LiveReadingsPanel />

    <section className="section-block" aria-labelledby="overview-title">
      <div className="section-heading"><div><p className="eyebrow">HISTORICAL STUDY · UCI 2004–2005</p><h2 id="overview-title">Model performance</h2></div><span className="section-aside">Source: repository metrics.json</span></div>
      <div className="metric-grid">
        <article className="metric-card"><span>Clean observations</span><strong>{metrics.rows_clean.toLocaleString()}</strong><small>Hourly rows in historical dataset</small></article>
        <article className="metric-card metric-featured"><span>Random Forest R²</span><strong>{formatMetric(forest.R2, 4)}</strong><small>CO prediction · held-out test split</small></article>
        <article className="metric-card"><span>Mean absolute error</span><strong>{formatMetric(forest.MAE, 4)} <em>mg/m³</em></strong><small>Random Forest CO prediction</small></article>
        <article className="metric-card"><span>Classification accuracy</span><strong>{formatMetric(metrics.classification.accuracy * 100, 1)}<em>%</em></strong><small>Historical category model</small></article>
      </div>
    </section>

    <section className="route-grid" aria-label="Explore VayuMitra">
      <Link className="route-card" href="/models"><span className="route-number">01</span><div><h2>Explore the models</h2><p>Prediction trace, feature importance, classification, and anomaly results.</p></div><span className="route-arrow" aria-hidden="true">↗</span></Link>
      <Link className="route-card" href="/explorer"><span className="route-number">02</span><div><h2>CO category explorer</h2><p>Inspect the historical model’s stored category bands.</p></div><span className="route-arrow" aria-hidden="true">↗</span></Link>
      <Link className="route-card route-card-eva" href="/eva"><span className="route-number">03</span><div><h2>E.V.A</h2><p>Ask about a verified live pollutant measurement.</p></div><span className="route-arrow" aria-hidden="true">↗</span></Link>
    </section>

    <footer className="page-footer"><span>VAYUMITRA · AIR QUALITY INTELLIGENCE</span><span>Live provider readings and historical model results remain separate.</span></footer>
  </>;
}
