import HeatmapDashboard from "../../components/HeatmapDashboard";

export default function HeatmapPage() {
  return <>
    <section className="page-heading"><p className="eyebrow">INDIA · AIR QUALITY MAP</p><h1>AQI heatmap &amp; trend</h1><p className="intro-copy">Explore India’s latest available model estimates. Hover over a region for its AQI sample, or add a location to inspect its 24-hour forecast.</p></section>
    <HeatmapDashboard />
    <footer className="page-footer"><span>FORECAST MODEL DATA · OPEN-METEO / CAMS</span><span>Forecasts are area guidance, not precise local measurements or regulatory alerts.</span></footer>
  </>;
}
