const historical = [
  ["UCI dataset", "Historical hourly sensor records"],
  ["Preparation", "Clean missing values and select features"],
  ["Model training", "Regression, classification, anomaly detection, clustering"],
  ["Published results", "metrics.json and the prediction API"],
];

const live = [
  ["Open-Meteo", "Current air quality and hourly estimates"],
  ["FastAPI live layer", "Location queries and AQI estimates"],
  ["Live readings", "Current values and forecasts"],
];

function Lane({ label, description, steps, kind }) {
  return <section className={`architecture-lane architecture-lane-${kind}`}>
    <header><span className="architecture-lane-label">{label}</span><p>{description}</p></header>
    <ol className="architecture-steps">
      {steps.map(([title, detail], i) => <li key={title}>
        <span className="architecture-step-number" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
        <strong>{title}</strong><span>{detail}</span>
      </li>)}
    </ol>
  </section>;
}

export default function SystemArchitecture() {
  return <figure className="architecture-figure">
    <div className="architecture-diagram">
      <div className="architecture-lanes">
        <Lane kind="history" label="Historical study" description="Training and evaluation" steps={historical} />
        <Lane kind="live" label="Live air quality" description="Current location and forecast data" steps={live} />
      </div>
      <div className="architecture-destination">
        <span className="architecture-destination-label">Presentation</span>
        <strong>Next.js dashboard</strong>
        <span>Model results, live views and E.V.A</span>
      </div>
    </div>
    <figcaption>Historical results and live estimates reach the dashboard through separate paths. The live feed does not retrain the historical models.</figcaption>
  </figure>;
}
