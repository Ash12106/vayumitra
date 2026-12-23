import HeatmapDashboard from "../../components/HeatmapDashboard";

export default function HeatmapPage() {
  return <>
    <section className="page-heading"><p className="eyebrow">LIVE MAP · 24H MODEL FORECAST</p><h1>AQI heatmap &amp; trend</h1><p className="intro-copy">Add searched or detected locations to compare current Open-Meteo US AQI and inspect the hourly 24-hour CAMS forecast. The map starts empty.</p></section>
    <HeatmapDashboard />
    <footer className="page-footer"><span>FORECAST MODEL DATA · OPEN-METEO / CAMS</span><span>Forecasts are area guidance, not precise local measurements or regulatory alerts.</span></footer>
  </>;
}
