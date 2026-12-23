"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { aqiCategory, fetchAirQuality, forecastOffset, formatValue, searchPlaces, trendDirection } from "../lib/openMeteoAir";

const AQIMap = dynamic(() => import("./AQIMap"), { ssr: false, loading: () => <div className="surface map-empty">Loading the OpenStreetMap view…</div> });
const pollutants = [["PM2.5", "pm2_5"], ["PM10", "pm10"]];

function ForecastChart({ data }) {
  const times = data?.hourly?.time || [];
  const values = data?.hourly?.us_aqi || [];
  const numeric = values.map(value => value === null ? null : Number(value)).filter(Number.isFinite);
  if (!numeric.length) return <div className="forecast-empty">Hourly US AQI forecast is unavailable from the provider.</div>;
  const min = Math.min(...numeric);
  const max = Math.max(...numeric);
  const span = Math.max(1, max - min);
  const segments = [];
  let segment = [];
  values.forEach((raw, index) => {
    const value = raw === null ? null : Number(raw);
    if (!Number.isFinite(value)) {
      if (segment.length) segments.push(segment.join(" "));
      segment = [];
      return;
    }
    segment.push(`${index * (600 / Math.max(values.length - 1, 1))},${122 - ((value - min) / span) * 94}`);
  });
  if (segment.length) segments.push(segment.join(" "));
  return <div className="forecast-chart-wrap"><svg viewBox="0 0 600 140" className="forecast-chart" role="img" aria-label={`Open-Meteo US AQI forecast over ${times.length} hourly points.`}><line x1="0" x2="600" y1="28" y2="28" /><line x1="0" x2="600" y1="75" y2="75" /><line x1="0" x2="600" y1="122" y2="122" />{segments.map((points, index) => <polyline key={index} points={points} />)}</svg><div><span>{times[0] || "Start unavailable"}</span><span>{times.at(-1) || "End unavailable"}</span></div></div>;
}

function placeKey(place) { return `${Number(place.latitude).toFixed(5)},${Number(place.longitude).toFixed(5)}`; }

export default function HeatmapDashboard() {
  const [locations, setLocations] = useState([]);
  const [activeKey, setActiveKey] = useState(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searchState, setSearchState] = useState("idle");
  const [searchError, setSearchError] = useState("");

  const active = useMemo(() => locations.find(item => item.key === activeKey) || locations[0] || null, [locations, activeKey]);
  const queuedKeys = locations.filter(item => item.status === "queued").map(item => item.key).join("|");

  useEffect(() => {
    if (!queuedKeys) return;
    const keys = new Set(queuedKeys.split("|"));
    setLocations(current => current.map(item => keys.has(item.key) && item.status === "queued" ? { ...item, status: "loading" } : item));
    for (const item of locations.filter(value => keys.has(value.key) && value.status === "queued")) {
      fetchAirQuality(item.place)
        .then(data => setLocations(current => current.map(value => value.key === item.key ? { ...value, status: "ready", data, error: "" } : value)))
        .catch(error => setLocations(current => current.map(value => value.key === item.key ? { ...value, status: "unavailable", data: null, error: error.message } : value)));
    }
  }, [queuedKeys]);

  async function search(event) {
    event.preventDefault();
    if (!query.trim()) return;
    setSearchState("loading");
    setSearchError("");
    try {
      const found = await searchPlaces(query.trim());
      setResults(found);
      setSearchState(found.length ? "ready" : "empty");
    } catch (error) {
      setSearchError(error.message);
      setSearchState("unavailable");
    }
  }

  function addPlace(place) {
    const key = placeKey(place);
    setLocations(current => current.some(item => item.key === key) ? current : [...current, { key, place, status: "queued", data: null, error: "" }]);
    setActiveKey(key);
    setResults([]);
    setSearchState("idle");
  }

  function detectLocation() {
    setSearchError("");
    if (!navigator.geolocation) { setSearchError("This browser has no geolocation support. Search for a place instead."); return; }
    setSearchState("loading");
    navigator.geolocation.getCurrentPosition(result => {
      addPlace({ name: "Device location", latitude: result.coords.latitude, longitude: result.coords.longitude });
    }, error => {
      setSearchState("unavailable");
      setSearchError(error.code === error.PERMISSION_DENIED ? "Location permission was declined. Search for a place instead." : "Device location is unavailable. Search for a place instead.");
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }

  function refreshAll() {
    setLocations(current => current.map(item => ({ ...item, status: "queued", data: null, error: "" })));
  }

  const current = active?.data?.current;
  const plusSix = active?.data ? forecastOffset(active.data, 6) : null;
  const plus24 = active?.data ? forecastOffset(active.data, 24) : null;
  const hourlyAqi = active?.data?.hourly?.us_aqi || [];
  const trend = active?.data ? trendDirection(hourlyAqi) : "Unavailable: forecast is not loaded.";
  return <div className="heatmap-dashboard">
    <section className="surface heatmap-tools" aria-label="Add map locations">
      <form className="aqi-search-form" onSubmit={search}><label className="visually-hidden" htmlFor="map-place-search">Add a map location</label><input id="map-place-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search and add a city or place" maxLength={120} /><button type="submit" disabled={!query.trim() || searchState === "loading"}>{searchState === "loading" ? "Working…" : "Add location"}</button></form>
      <button type="button" className="quiet-button light-button" onClick={detectLocation}>Add my location</button>
      <button type="button" className="quiet-button light-button" onClick={refreshAll} disabled={!locations.length}>Refresh all</button>
      {searchError && <p role="status" className="aqi-error">{searchError}</p>}
      {searchState === "empty" && <p role="status" className="aqi-error">No matching place was returned by Open-Meteo Geocoding.</p>}
      {results.length > 0 && <div className="place-results map-place-results">{results.map(place => <button type="button" key={placeKey(place)} onClick={() => addPlace(place)}>{[place.name, place.admin1, place.country].filter(Boolean).join(", ")}<small>{place.latitude.toFixed(4)}, {place.longitude.toFixed(4)}</small></button>)}</div>}
    </section>

    <div className="heatmap-grid">
      <section className="map-panel"><div className="section-heading"><div><p className="eyebrow">LIVE API FEED</p><h2>Current US AQI map</h2></div><span className="section-aside">Only locations you add are shown</span></div><AQIMap locations={locations.filter(item => item.status !== "queued")} activeKey={activeKey} onSelect={setActiveKey} /><p className="aqi-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · Data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> · CAMS forecast data</p></section>

      <aside className="surface map-locations"><p className="eyebrow">MONITORING LIST</p><h2>Your locations</h2>{!locations.length && <p className="history-empty">Search for or detect a place to add it to this map. No locations or AQI values are preloaded.</p>}
        <div className="map-location-list">{locations.map(item => <div className={`map-location-item ${activeKey === item.key ? "selected" : ""}`} key={item.key}><button type="button" onClick={() => setActiveKey(item.key)}><strong>{item.place.name}</strong><span>{item.status === "ready" ? `US AQI ${formatValue(item.data.current.us_aqi, 0)} · ${aqiCategory(item.data.current.us_aqi)}` : item.status === "loading" || item.status === "queued" ? "Fetching current conditions…" : `Unavailable · ${item.error}`}</span></button><button type="button" className="remove-location" aria-label={`Remove ${item.place.name}`} onClick={() => setLocations(currentList => currentList.filter(value => value.key !== item.key))}>×</button></div>)}</div>
      </aside>
    </div>

    {active && <section className="surface trend-panel" aria-labelledby="trend-title"><div className="section-heading"><div><p className="eyebrow">CAMS AIR-QUALITY FORECAST</p><h2 id="trend-title">24-hour forecast · {active.place.name}</h2></div><span className="section-aside">Open-Meteo hourly series · model guidance</span></div>
      {active.status === "loading" || active.status === "queued" ? <p role="status">Fetching the current reading and hourly forecast…</p> : active.status === "unavailable" ? <p role="alert" className="aqi-error">The forecast is unavailable: {active.error}</p> : <>
        <div className="trend-summary"><div><span>Current US AQI</span><strong>{formatValue(current?.us_aqi, 0)}</strong></div><div><span>+6h US AQI</span><strong>{plusSix ? formatValue(plusSix.value, 0) : "Unavailable"}</strong>{plusSix && <small>{plusSix.time}</small>}</div><div><span>+24h US AQI</span><strong>{plus24 ? formatValue(plus24.value, 0) : "Unavailable"}</strong>{plus24 && <small>{plus24.time}</small>}</div><div><span>24-hour direction · ±5 AQI buffer</span><strong>{trend}</strong></div></div>
        <ForecastChart data={active.data} />
        <div className="trend-pollutants">{pollutants.map(([name, key]) => <span key={key}>{name} current <strong>{formatValue(current?.[key])} {active.data.current_units?.[key] || ""}</strong></span>)}</div>
        <p className="aqi-disclaimer">Forecast values are directly from the API hourly response. The model grid may be several kilometres from the searched coordinates; these are area guidance, not rooftop sensor observations or regulatory alerts.</p>
      </>}
    </section>}
  </div>;
}
