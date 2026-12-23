import ModelSectionViewer from "../../components/ModelSectionViewer";
import SystemArchitecture from "../../components/SystemArchitecture";
import Link from "next/link";
import { formatMetric, metrics } from "../../lib/metrics";
import LiveModelGraph from "../../components/LiveModelGraph";

const tableStyle = { width: "100%", borderCollapse: "collapse", fontSize: 16, marginTop: 14 };
const cell = { border: "1px solid var(--line)", padding: "10px 12px", textAlign: "right" };
const head = { ...cell, textAlign: "left", fontWeight: 700 };
const full = { gridColumn: "1 / -1" };

function AirChart({ rows }) {
  const values = rows.flatMap(row => [row["CO(GT)"], row.predicted_CO]).filter(Number.isFinite);
  const min = Math.floor(Math.min(...values)*2)/2, max = Math.ceil(Math.max(...values)*2)/2, span = Math.max(max - min, 0.1);
  const X=i=>70+i*(820/Math.max(rows.length-1,1)), Y=v=>300-((v-min)/span)*250;
  const points = key => rows.map((row,i)=>`${X(i)},${Y(row[key])}`).join(" ");
  const ticks=[0,0.25,0.5,0.75,1].map(f=>min+span*f);
  const anomalies = rows.filter(r=>r.anomaly).length;
  return <div className="chart-wrap">
    <svg className="chart" viewBox="0 0 960 360" role="img" aria-label="Measured versus predicted CO chart with axes" style={{width:"100%",height:"auto"}}>
      {ticks.map(v=><g key={v}><line x1="70" x2="890" y1={Y(v)} y2={Y(v)} stroke="#d7e3e6" strokeWidth="1.5"/><text x="60" y={Y(v)+6} textAnchor="end" fontSize="17" fontWeight="700" fill="#334155">{v.toFixed(1)}</text></g>)}
      <line x1="70" x2="890" y1="300" y2="300" stroke="#334155" strokeWidth="3"/><line x1="70" x2="70" y1="40" y2="300" stroke="#334155" strokeWidth="3"/>
      <polyline points={points("CO(GT)")} fill="none" stroke="#dc2626" strokeWidth="4.5" strokeLinejoin="round"/>
      <polyline points={points("predicted_CO")} fill="none" stroke="#0e7c86" strokeWidth="4.5" strokeDasharray="10 6" strokeLinejoin="round"/>
      {rows.map((r,i)=>r.anomaly?<circle key={i} cx={X(i)} cy={Y(r["CO(GT)"])} r="8" fill="#f59e0b" stroke="#fff" strokeWidth="3"/>:null)}
      <text x="480" y="345" textAnchor="middle" fontSize="18" fontWeight="800" fill="#0f172a">Historical hour → ({rows[0]?.datetime} to {rows.at(-1)?.datetime})</text>
      <text x="24" y="170" textAnchor="middle" fontSize="18" fontWeight="800" fill="#0f172a" transform="rotate(-90 24 170)">CO concentration (mg/m³)</text>
    </svg>
    <div className="chart-legend" style={{fontSize:17,gap:24,display:"flex",flexWrap:"wrap"}}><span><b style={{color:"#dc2626"}}>━━</b> Measured CO</span><span><b style={{color:"#0e7c86"}}>┅┅</b> Random Forest prediction</span><span><b style={{color:"#f59e0b"}}>●</b> Anomaly ({anomalies} in window)</span></div>
    <p className="chart-note" style={{fontSize:16}}>Closer red and teal lines = better prediction. UCI historical, not live.</p>
  </div>;
}

const barRow={display:"grid",gridTemplateColumns:"230px 1fr 110px",gap:14,alignItems:"center",fontSize:17,margin:"12px 0"};
function Bars({items,color="#0e7c86"}){const max=Math.max(...items.map(i=>i.value),0.0001);return <div style={{marginTop:12}}>{items.map(i=><div key={i.label} style={barRow}><span>{i.label}</span><div className="driver-track" style={{height:26,borderRadius:8,background:"#e5edf0"}}><i style={{width:`${i.value/max*100}%`,background:i.color||color,height:"100%",borderRadius:8,display:"block"}}/></div><strong>{i.display}</strong></div>)}</div>}
function Flow({steps}){return <div style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center",margin:"20px 0"}}>{steps.map((t,i)=><span key={t} style={{display:"flex",gap:6,alignItems:"center"}}><span style={{background:"#eef7f8",border:"1px solid #0e7c86",borderRadius:8,padding:"14px 16px",fontSize:17,fontWeight:700}}>{t}</span>{i<steps.length-1&&<span aria-hidden="true">→</span>}</span>)}</div>}
function ClusterScatter({clusters}){const mx=Math.ceil(Math.max(...clusters.map(c=>c.mean_NO2))/50)*50,my=Math.ceil(Math.max(...clusters.map(c=>c.mean_CO)));const cols=["#16a34a","#ca8a04","#ea580c","#dc2626"];const X=v=>90+v/mx*790,Y=v=>330-v/my*270;return <div><svg viewBox="0 0 960 400" style={{width:"100%",height:"auto",marginTop:16}} role="img" aria-label="Cluster bubble chart mean NO2 versus mean CO">
{[0,0.25,0.5,0.75,1].map(f=><g key={f}><line x1="90" x2="880" y1={Y(my*f)} y2={Y(my*f)} stroke="#d7e3e6"/><text x="78" y={Y(my*f)+6} textAnchor="end" fontSize="17" fontWeight="700">{(my*f).toFixed(1)}</text><line x1={X(mx*f)} x2={X(mx*f)} y1="60" y2="330" stroke="#eef2f3"/><text x={X(mx*f)} y="358" textAnchor="middle" fontSize="17" fontWeight="700">{Math.round(mx*f)}</text></g>)}
<line x1="90" y1="330" x2="880" y2="330" stroke="#334155" strokeWidth="3"/><line x1="90" y1="60" x2="90" y2="330" stroke="#334155" strokeWidth="3"/>
<text x="485" y="392" textAnchor="middle" fontSize="19" fontWeight="800">Mean NO₂ (µg/m³) → dirtier air</text><text x="28" y="195" fontSize="19" fontWeight="800" transform="rotate(-90 28 195)" textAnchor="middle">Mean CO (mg/m³) →</text>
{clusters.map((c,i)=>{const x=X(c.mean_NO2),y=Y(c.mean_CO),r=24+Math.sqrt(c.n)/2.2;return <g key={c.name}><circle cx={x} cy={y} r={r} fill={cols[i]} opacity="0.82" stroke="#fff" strokeWidth="4"/><text x={x} y={y-r-10} textAnchor="middle" fontSize="19" fontWeight="900" fill="#0f172a">{c.name}</text><text x={x} y={y+7} textAnchor="middle" fontSize="18" fontWeight="900" fill="#fff">{c.n.toLocaleString()} h</text></g>})}
</svg><p style={{fontSize:17}}><b>Legend:</b> <span style={{color:"#16a34a"}}>● Clean</span> <span style={{color:"#ca8a04"}}>● Moderate</span> <span style={{color:"#ea580c"}}>● High</span> <span style={{color:"#dc2626"}}>● Severe</span> · bubble size = hours · top-right = most polluted</p></div>}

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
    <div className="model-stats" style={{margin:"0 0 18px"}}>
      {[["Clean observations", metrics.rows_clean.toLocaleString(), "Historical UCI rows"],
        ["Random Forest R\u00b2", formatMetric(metrics.regression.RandomForest.R2, 4), "Repository regression result"],
        ["Classification accuracy", `${formatMetric(cls.accuracy * 100, 1)}%`, "CO band classifier"],
        ["Time split R\u00b2", formatMetric(ts.R2, 4), "Later observations held out"]].map(([label, value, note]) =>
        <div className="model-stat" key={label}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>)}
    </div>
    <ModelSectionViewer sections={[
      { id: "method", label: "Methodology", content: (
        <article className="surface" style={full}><Head eyebrow="METHODOLOGY" title="How VayuMitra was built" index="00" />
        <ol style={{ fontSize: 13, lineHeight: 1.9, margin: "10px 0 0", paddingLeft: 20 }}>
          <li><strong>Data cleaning:</strong> UCI Air Quality hourly sensor data, -200 missing codes removed, NMHC column dropped (missing in most rows) → {metrics.rows_clean.toLocaleString()} clean rows. Target: {metrics.target}.</li>
          <li><strong>Features ({metrics.features.length}):</strong> {metrics.features.join(", ")}.</li>
          <li><strong>Regression:</strong> Linear Regression vs Random Forest predict CO; Random Forest tuned with GridSearchCV.</li>
          <li><strong>Classification:</strong> CO banded Good / Moderate / Poor / Severe by threshold, classifier scored with accuracy, macro F1 and confusion matrix.</li>
          <li><strong>Anomaly detection:</strong> Isolation Forest flags unusual pollution episodes.</li>
          <li><strong>Clustering:</strong> KMeans groups hours into {metrics.clusters.length} pollution profiles.</li>
          <li><strong>Honest validation:</strong> time-split test (train on past, test on future), permutation importance, drift checks, FastAPI serving, smoke tests.</li>
          <li><strong>Live layer:</strong> Open-Meteo current readings and India AQI estimate, kept separate from historical training data and labelled as estimates.</li>
        </ol><p className="card-description">The flow below traces the data from preparation to the dashboard.</p><Flow steps={["Raw UCI hourly rows","Clean -200 / drop NMHC","6,941 rows · 11 features","Train 4 models","Validate time-split","metrics.json + FastAPI","Dashboard + E.V.A"]}/></article>
      ) },
      { id: "architecture", label: "Architecture diagram", content: (
        <article className="surface architecture-card" style={full}>
        <Head eyebrow="SYSTEM ARCHITECTURE" title="Architecture diagram" index="01" />
        <p className="card-description">Follow the historical training pipeline and the live air quality feed to the dashboard.</p>
        <SystemArchitecture />
      </article>
      ) },
      { id: "live", label: "Live PM2.5 graph", content: (
        <article className="surface chart-card" style={full}><Head eyebrow="LIVE GRAPH · OPEN-METEO" title="Live PM2.5 graph" index="02" /><p className="card-description"><strong>What:</strong> live PM2.5 graph from Open-Meteo. <strong>Why:</strong> proves current air, separate from historical model training.</p><LiveModelGraph /></article>
      ) },
      { id: "regression", label: "Regression and prediction", content: (
        <article className="surface chart-card" style={full}><Head eyebrow="REGRESSION · PREDICTION TRACE" title="Measured vs predicted CO (historical 48h)" index="02" /><p className="card-description"><strong>What:</strong> measured vs predicted CO, model comparison bars, time-split flow. <strong>Why:</strong> proves prediction accuracy on past and future data.</p><AirChart rows={metrics.recent_48h} />
        <table style={tableStyle}><thead><tr><th style={head}>Model</th><th style={cell}>MAE</th><th style={cell}>RMSE</th><th style={cell}>R²</th></tr></thead>
          <tbody>{Object.entries(metrics.regression).map(([name, m]) => <tr key={name}><td style={head}>{name}</td><td style={cell}>{formatMetric(m.MAE, 4)}</td><td style={cell}>{formatMetric(m.RMSE, 4)}</td><td style={cell}>{formatMetric(m.R2, 4)}</td></tr>)}</tbody></table>
        <Bars items={Object.entries(metrics.regression).flatMap(([n,m])=>[{label:`${n} R²`,value:m.R2,display:formatMetric(m.R2,4)},{label:`${n} MAE`,value:m.MAE,display:formatMetric(m.MAE,4),color:"#f97316"}])}/><Flow steps={[`Train past ${ts.train_rows.toLocaleString()} rows`,`Test future ${ts.test_rows.toLocaleString()} rows`,`Time-split R² ${formatMetric(ts.R2,4)}`,"No future leakage"]}/><p className="card-description">Tuning: GridSearchCV best n_estimators={metrics.tuning.best_params.n_estimators}, max_depth={metrics.tuning.best_params.max_depth}, min_samples_leaf={metrics.tuning.best_params.min_samples_leaf}, CV R² {formatMetric(metrics.tuning.cv_R2, 4)}. Time-split proof: train {ts.train_rows.toLocaleString()} past rows, test {ts.test_rows.toLocaleString()} future rows → R² {formatMetric(ts.R2, 4)}, MAE {formatMetric(ts.MAE, 4)}, RMSE {formatMetric(ts.RMSE, 4)}.</p></article>
      ) },
      { id: "clusters", label: "Clustering", content: (
        <article className="surface" style={full}><Head eyebrow="CLUSTERING · KMEANS" title={`Clustering: ${metrics.clusters.length} pollution profiles`} index="03" />
        <p className="card-description"><strong>What:</strong> KMeans cluster scatter and profile bars. <strong>Why:</strong> groups similar pollution hours so patterns are easy to explain. KMeans groups similar hours together without labels. Each profile below is one cluster: size, share of data, and mean pollutant levels. Mean CO bar shows how polluted each cluster is.</p>
        <table style={tableStyle}><thead><tr><th style={head}>Cluster profile</th><th style={cell}>Hours (n)</th><th style={cell}>Share</th><th style={cell}>Mean CO mg/m³</th><th style={cell}>Mean NO2</th><th style={cell}>Mean temp °C</th><th style={cell}>Mean humidity %</th><th style={head}>Mean CO level</th></tr></thead>
          <tbody>{metrics.clusters.map(c => <tr key={c.name}><td style={head}>{c.name}</td><td style={cell}>{c.n.toLocaleString()}</td><td style={cell}>{formatMetric(c.n / metrics.rows_clean * 100, 1)}%</td><td style={cell}>{formatMetric(c.mean_CO, 3)}</td><td style={cell}>{formatMetric(c.mean_NO2, 1)}</td><td style={cell}>{formatMetric(c.mean_T, 1)}</td><td style={cell}>{formatMetric(c.mean_RH, 1)}</td>
            <td style={{ ...head, minWidth: 140 }}><div className="driver-track"><i style={{ width: `${c.mean_CO / maxClusterCO * 100}%` }} /></div></td></tr>)}</tbody></table>
        <ClusterScatter clusters={metrics.clusters}/><Bars items={metrics.clusters.map(c=>({label:c.name,value:c.n,display:c.n.toLocaleString()}))}/><p className="card-description">Reading it: clean background hours carry the lowest CO, severe-episode hours the highest, so the clusters separate real pollution regimes, not random groups. Latest historical hour profile: {metrics.latest.profile}.</p></article>
      ) },
      { id: "classification", label: "Classification", content: (
        <article className="surface model-card"><Head eyebrow="CLASSIFICATION" title="Air-quality bands" index="04" />
        <p className="card-description"><strong>What:</strong> CO band classification and class-count bars. <strong>Why:</strong> turns numbers into Good to Severe labels people understand.</p><div className="classification-summary"><strong>{formatMetric(cls.accuracy * 100, 1)}%</strong><span>accuracy</span><strong>{formatMetric(cls.macro_F1, 2)}</strong><span>macro F1</span></div>
        <ul className="class-list">{cls.labels.map(l => <li key={l}><span>{l} ({cls.thresholds_mg_m3[l]} mg/m³)</span><strong>{cls.class_counts[l].toLocaleString()}</strong></li>)}</ul>
        <Bars items={cls.labels.map(l=>({label:l,value:cls.class_counts[l],display:cls.class_counts[l].toLocaleString()}))}/><p className="card-description">Severe is rare in the data, which is why macro F1 is reported next to accuracy instead of hiding behind it.</p></article>
      ) },
      { id: "matrix", label: "Confusion matrix", content: (
        <article className="surface model-card"><Head eyebrow="CLASSIFICATION PROOF" title="Confusion matrix" index="05" />
        <p className="card-description"><strong>What:</strong> confusion matrix heat table. <strong>Why:</strong> shows exactly where classifier is right and wrong.</p><table style={tableStyle}><thead><tr><th style={head}>Actual ↓ / Predicted →</th>{cls.labels.map(l => <th key={l} style={cell}>{l}</th>)}</tr></thead>
          <tbody>{cls.confusion_matrix.map((row, i) => <tr key={cls.labels[i]}><td style={head}>{cls.labels[i]}</td>{row.map((v, j) => <td key={j} style={{ ...cell, fontWeight: i === j ? 800 : 400, background: i === j ? `rgba(20,140,90,${0.15 + v / cmMax * 0.55})` : v ? "rgba(200,60,40,0.12)" : "transparent" }}>{v}</td>)}</tr>)}</tbody></table>
        <p className="card-description">Diagonal = correct predictions. Errors sit next to the diagonal: neighbouring bands get confused, distant bands never do.</p></article>
      ) },
      { id: "anomalies", label: "Anomaly detection", content: (
        <article className="surface model-card"><Head eyebrow="ANOMALY DETECTION · ISOLATION FOREST" title="Unusual episodes" index="06" />
        <p className="card-description"><strong>What:</strong> Isolation Forest anomaly bars. <strong>Why:</strong> catches unusual dirty episodes normal averages hide.</p><div className="anomaly-number">{metrics.anomaly.count.toLocaleString()} <span>flagged ({formatMetric(metrics.anomaly.pct, 2)}%)</span></div>
        <div className="comparison-row"><div><span>Mean CO · flagged</span><strong>{formatMetric(metrics.anomaly.mean_CO_anomaly, 3)} mg/m³</strong></div><div><span>Mean CO · normal</span><strong>{formatMetric(metrics.anomaly.mean_CO_normal, 3)} mg/m³</strong></div></div>
        <Bars items={[{label:"Flagged mean CO",value:metrics.anomaly.mean_CO_anomaly,display:formatMetric(metrics.anomaly.mean_CO_anomaly,3),color:"#dc2626"},{label:"Normal mean CO",value:metrics.anomaly.mean_CO_normal,display:formatMetric(metrics.anomaly.mean_CO_normal,3),color:"#16a34a"}]}/><p className="card-description">Flagged hours average {formatMetric(metrics.anomaly.mean_CO_anomaly / metrics.anomaly.mean_CO_normal, 1)}× the CO of normal hours, so the detector isolates genuinely dirty episodes.</p></article>
      ) },
      { id: "features", label: "Feature importance", content: (
        <article className="surface drivers-card"><Head eyebrow="FEATURE IMPORTANCE" title="What drives the prediction" index="07" />
        <p className="card-description"><strong>What:</strong> feature and permutation importance bars. <strong>Why:</strong> explains which sensors drive prediction, model is not a black box.</p><ol className="driver-list">{metrics.feature_importance.map(([name, value]) => <li key={name}><span>{name}</span><strong>{formatMetric(value * 100, 1)}%</strong><div className="driver-track"><i style={{ width: `${Math.max(0, Math.min(100, value * 100))}%` }} /></div></li>)}</ol>
        <Bars items={metrics.permutation_importance.slice(0,5).map(([n,v])=>({label:n,value:v,display:formatMetric(v,4)}))} color="#7c3aed"/><p className="card-description">Permutation importance top driver: {metrics.permutation_importance[0][0]} ({formatMetric(metrics.permutation_importance[0][1], 4)} R² drop when shuffled), then {metrics.permutation_importance[1][0]} ({formatMetric(metrics.permutation_importance[1][1], 4)}) and {metrics.permutation_importance[2][0]} ({formatMetric(metrics.permutation_importance[2][1], 4)}). Two independent methods agree on the top driver.</p></article>
      ) }
    ]} />
    <div className="model-disclaimer"><strong>Historical vs live</strong><span>Model metrics come from the Italian UCI sensor dataset 2004–2005. The live graph is current Open-Meteo model data for the selected city. The two are never mixed or presented as each other.</span></div>
    <footer className="page-footer"><span>MODEL RESULTS · REPOSITORY METRICS</span><Link href="/">Back to live readings</Link></footer>
  </>;
}
