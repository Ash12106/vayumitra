import HeatmapDashboard from "../../components/HeatmapDashboard";

export default function HeatmapPage() {
  return <>
    <section className="page-heading"><p className="eyebrow">INDIA · DISTRICT AIR QUALITY</p><h1>AQI heatmap &amp; trend</h1><p className="intro-copy">Explore district-level model estimates across India. Search, hover or select a district to see its AQI, or add a location to inspect its 24-hour forecast.</p></section>
    <HeatmapDashboard />
    <footer className="page-footer"><span>FORECAST MODEL DATA · OPEN-METEO / CAMS</span><span>Forecasts are area guidance, not precise local measurements or regulatory alerts.</span></footer>
  </>;
}
