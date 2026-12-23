import LiveAirQuality from "../../components/LiveAirQuality";

export default function AirQualityPage() {
  return <>
    <section className="page-heading"><p className="eyebrow">LIVE · OPEN-METEO</p><h1>Local air quality</h1><p className="intro-copy">Search a place or use browser geolocation to request current US and European AQI plus pollutant measurements. Nothing is preloaded.</p></section>
    <LiveAirQuality />
    <footer className="page-footer"><span>LIVE MODEL DATA · OPEN-METEO / CAMS</span><span>Awareness information only; not a regulatory warning system or physical rooftop sensor.</span></footer>
  </>;
}
