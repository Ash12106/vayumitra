import Link from "next/link";
import { formatMetric, metrics } from "../../lib/metrics";
import LiveModelGraph from "../../components/LiveModelGraph";
import { ModelFlow, PredictionChart, MetricTable, MetricBars, ClusterPlot } from "../../components/ModelVisuals";

const rf = metrics.regression.RandomForest;
const cls = metrics.classification;
const split = metrics.time_split_regression;
const anomaly = metrics.anomaly;

function Section({ id, eyebrow, title, description, children }) {
  return <section id={id} className="surface model-section">
    <header className="model-section-heading">
      <p className="eyebrow">{eyebrow}</p><h2>{title}</h2>
      <p>{description}</p>
    </header>
    {children}
  </section>;
}

function Stat({ label, value, note }) {
  return <div className="model-stat"><span>{label}</span><strong>{value}</strong><small>{note}</small></div>;
}

export default function ModelsPage() {
  const stats = [
    ["Clean observations", metrics.rows_clean.toLocaleString(), "Historical UCI rows"],
    ["Random Forest R²", formatMetric(rf.R2, 4), "Repository regression result"],
    ["Classification accuracy", `${formatMetric(cls.accuracy * 100, 1)}%`, "CO band classifier"],
    ["Time split R²", formatMetric(split.R2, 4), "Later observations held out"],
  ];
  const cmMax = Math.max(...cls.confusion_matrix.flat(), 1);
  return <div className="models-page">
    <section className="page-heading">
      <p className="eyebrow">MACHINE LEARNING · HISTORICAL STUDY</p>
      <h1>Model details</h1>
      <p className="intro-copy">Explore how VayuMitra models carbon monoxide, groups pollution patterns and identifies unusual observations.</p>
    </section>
    <div className="model-stats">{stats.map(([label, value, note]) => <Stat key={label} label={label} value={value} note={note} />)}</div>
    <nav className="model-index" aria-label="Model details sections">
      <span>Explore results</span>
      {[["method", "Method"], ["regression", "Regression"], ["classification", "Classification"], ["anomalies", "Anomalies"], ["clusters", "Clusters"], ["drivers", "Features"], ["live", "Live data"]].map(([id, label]) =>
        <a key={id} href={`#${id}`}>{label}</a>)}
    </nav>
    <div className="model-sections">
      <Section id="method" eyebrow="01 · DATA & METHOD" title="From observations to results"
        description={`${metrics.dataset}. The target is ${metrics.target}, using ${metrics.features.length} recorded features.`}>
        <ModelFlow />
        <details className="model-details"><summary>Dataset and architecture</summary>
          <div className="model-details-body">
            <p>Missing values coded as −200 were removed during preparation. The historical data supports regression, classification, anomaly detection and clustering.</p>
            <div className="model-architecture">
              <div><strong>Historical path</strong><span>UCI data → preparation → trained models → metrics.json</span></div>
              <div><strong>Live path</strong><span>Open-Meteo → current area estimates → dashboard</span></div>
            </div>
            <p>The dashboard displays both sources with separate labels. Live estimates are not used to validate the historical models.</p>
          </div>
        </details>
      </Section>
      <Section id="regression" eyebrow="02 · REGRESSION" title="Measured and predicted CO"
        description="Compare the historical prediction trace and the recorded regression results. Lower MAE and RMSE indicate smaller errors.">
        <PredictionChart rows={metrics.recent_48h} />
        <MetricTable caption="Regression model results" headers={["Model", "MAE", "RMSE", "R²"]}>
          {Object.entries(metrics.regression).map(([name, m]) => <tr key={name}><th scope="row">{name === "RandomForest" ? "Random Forest" : name === "LinearRegression" ? "Linear Regression" : name}</th>
            <td>{formatMetric(m.MAE, 4)}</td><td>{formatMetric(m.RMSE, 4)}</td><td>{formatMetric(m.R2, 4)}</td></tr>)}
        </MetricTable>
        <div className="model-callout"><strong>Time split evaluation</strong>
          <p>{split.train_rows.toLocaleString()} earlier rows for training and {split.test_rows.toLocaleString()} later rows for testing. R² {formatMetric(split.R2, 4)} · MAE {formatMetric(split.MAE, 4)} mg/m³.</p>
        </div>
        <details className="model-details"><summary>Random Forest tuning</summary><div className="model-details-body">
          <p>GridSearchCV recorded a cross validation R² of {formatMetric(metrics.tuning.cv_R2, 4)}.</p>
          <ul>{Object.entries(metrics.tuning.best_params).map(([key, value]) => <li key={key}>{key} · {String(value)}</li>)}</ul>
        </div></details>
      </Section>
      <Section id="classification" eyebrow="03 · CLASSIFICATION" title="CO bands and confusion matrix"
        description="These historical labels use CO thresholds. They are distinct from the live AQI categories.">
        <div className="model-inline-stats"><Stat label="Accuracy" value={`${formatMetric(cls.accuracy * 100, 1)}%`} note="Correct classifications" />
          <Stat label="Macro F1" value={formatMetric(cls.macro_F1, 2)} note="Equal weight per class" /></div>
        <MetricTable caption="Classification bands and counts" headers={["Band", "CO threshold (mg/m³)", "Rows"]}>
          {cls.labels.map(label => <tr key={label}><th scope="row">{label}</th><td>{cls.thresholds_mg_m3[label]}</td><td>{cls.class_counts[label].toLocaleString()}</td></tr>)}
        </MetricTable>
        <h3>Confusion matrix</h3>
        <p className="model-muted">Rows show actual bands and columns show predictions. Shading indicates correct predictions.</p>
        <MetricTable caption="Confusion matrix, actual rows and predicted columns" headers={["Actual / predicted", ...cls.labels]}>
          {cls.confusion_matrix.map((row, i) => <tr key={cls.labels[i]}><th scope="row">{cls.labels[i]}</th>
            {row.map((v, j) => <td key={j} className={i === j ? "matrix-diagonal" : undefined} style={i === j ? { backgroundColor: `rgba(0,118,168,${0.08 + v / cmMax * 0.22})` } : undefined}>{v.toLocaleString()}</td>)}</tr>)}
        </MetricTable>
      </Section>
      <Section id="anomalies" eyebrow="04 · ANOMALY DETECTION" title="Unusual observations"
        description="Isolation Forest flags observations that differ from the patterns in the historical dataset.">
        <div className="model-inline-stats"><Stat label="Flagged rows" value={anomaly.count.toLocaleString()} note={`${formatMetric(anomaly.pct, 2)}% of clean rows`} /></div>
        <MetricBars items={[{ label: "Flagged mean CO", value: anomaly.mean_CO_anomaly }, { label: "Normal mean CO", value: anomaly.mean_CO_normal }]}
          format={v => `${formatMetric(v, 3)} mg/m³`} />
      </Section>
      <Section id="clusters" eyebrow="05 · CLUSTERING" title="Pollution profiles"
        description="KMeans groups similar historical hours into profiles. Compare their size and mean CO below.">
        <ClusterPlot clusters={metrics.clusters} />
        <MetricBars items={metrics.clusters.map(c => ({ label: c.name, value: c.mean_CO }))} format={v => `${formatMetric(v, 3)} mg/m³`} />
        <details className="model-details"><summary>View cluster measurements</summary>
          <MetricTable caption="Cluster measurements" headers={["Profile", "Hours", "CO", "NO₂", "Temp °C", "Humidity %"]}>
            {metrics.clusters.map(c => <tr key={c.name}><th scope="row">{c.name}</th><td>{c.n.toLocaleString()}</td><td>{formatMetric(c.mean_CO, 3)}</td><td>{formatMetric(c.mean_NO2, 1)}</td><td>{formatMetric(c.mean_T, 1)}</td><td>{formatMetric(c.mean_RH, 1)}</td></tr>)}
          </MetricTable>
        </details>
      </Section>
      <Section id="drivers" eyebrow="06 · FEATURE IMPORTANCE" title="What drives the prediction"
        description="Compare the model's recorded feature importance with the change in score when a feature is shuffled.">
        <h3>Feature importance</h3>
        <MetricBars items={metrics.feature_importance.map(([label, value]) => ({ label, value }))} format={v => `${formatMetric(v * 100, 1)}%`} />
        <details className="model-details"><summary>Permutation importance</summary>
          <div className="model-details-body"><p>Values show the recorded R² change when each feature is shuffled.</p>
            <MetricBars items={metrics.permutation_importance.map(([label, value]) => ({ label, value }))} format={v => formatMetric(v, 4)} />
          </div>
        </details>
      </Section>
      <Section id="live" eyebrow="07 · OPEN-METEO" title="Current area estimates"
        description="Explore the hourly PM2.5 model series for a selected city. This data comes from Open-Meteo and is separate from the UCI study.">
        <LiveModelGraph />
      </Section>
    </div>
    <footer className="page-footer"><span>MODEL RESULTS · REPOSITORY METRICS</span><Link href="/">Back to live readings</Link></footer>
  </div>;
}
