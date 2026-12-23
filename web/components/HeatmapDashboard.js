"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { fetchAirQuality, forecastOffset, formatValue, searchPlaces, trendDirection } from "../lib/openMeteoAir";
import { backendRequest } from "../lib/backendApi";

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
const LOCATION_STORAGE = "vayumitra.map.location.v1";
const LEGEND = [["Good", "#32a05e"], ["Satisfactory", "#91b63c"], ["Moderate", "#e4ae31"], ["Poor", "#e66b32"], ["Very Poor", "#bd3343"], ["Severe", "#743365"], ["Unavailable", "#a5a9a3"]];

function savedLocation() {
  try {
    const place = JSON.parse(localStorage.getItem(LOCATION_STORAGE));
    return place && Number.isFinite(place.latitude) && Number.isFinite(place.longitude) && Math.abs(place.latitude) <= 90 && Math.abs(place.longitude) <= 180 ? place : null;
  } catch { return null; }
}

export default function HeatmapDashboard() {
  const [locations, setLocations] = useState([]);
  const [activeKey, setActiveKey] = useState(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searchState, setSearchState] = useState("idle");
  const [searchError, setSearchError] = useState("");
  const [mapData, setMapData] = useState(null);
  const [districts, setDistricts] = useState(null);
  const [boundaryError, setBoundaryError] = useState("");
  const [districtQuery, setDistrictQuery] = useState("");
  const [focusedDistrict, setFocusedDistrict] = useState(null);
  const [mapError, setMapError] = useState("");
  const [mapLoading, setMapLoading] = useState(true);
  const [mapRefresh, setMapRefresh] = useState(0);
  const [selectedCell, setSelectedCell] = useState(null);
  const [focusedPlace, setFocusedPlace] = useState(null);
  const [mapReset, setMapReset] = useState(0);
  const [remembered, setRemembered] = useState(false);

  useEffect(() => {
    const place = savedLocation();
    if (!place) return;
    const key = placeKey(place);
    setRemembered(true);
    setLocations([{ key, place, status: "queued", data: null, error: "" }]);
    setActiveKey(key);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/india-districts.geojson", { signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error("District boundaries could not be loaded."); return response.json(); })
      .then(data => { if (!Array.isArray(data?.features)) throw new Error("Invalid district boundaries."); setDistricts(data); })
      .catch(error => { if (!controller.signal.aborted) setBoundaryError(error.message); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    setMapLoading(true);
    setMapError("");
    async function load() {
      try {
        const data = await backendRequest("/air-quality/india-map", { signal: controller.signal });
        if (!data?.readings || !Number.isFinite(data.total)) throw new Error("The district feed is unavailable.");
        if (controller.signal.aborted) return;
        setMapData(data);
        if (data.status === "loading") timer = window.setTimeout(load, 4000);
        else setMapLoading(false);
      } catch (error) {
        if (!controller.signal.aborted) { setMapError(error.message); setMapLoading(false); }
      }
    }
    load();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [mapRefresh]);

  useEffect(() => {
    const timer = window.setInterval(() => setMapRefresh(value => value + 1), 30 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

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
    setFocusedPlace(place);
    setResults([]);
    setSearchState("idle");
  }

  function selectLocation(key) {
    setActiveKey(key);
    const place = locations.find(item => item.key === key)?.place;
    if (place) setFocusedPlace({ ...place });
  }

  function detectLocation() {
    setSearchError("");
    const saved = savedLocation();
    if (saved) { addPlace(saved); return; }
    if (!navigator.geolocation) { setSearchError("This browser has no geolocation support. Search for a place instead."); return; }
    setSearchState("loading");
    navigator.geolocation.getCurrentPosition(result => {
      const place = { name: "Device location", latitude: result.coords.latitude, longitude: result.coords.longitude };
      try { localStorage.setItem(LOCATION_STORAGE, JSON.stringify(place)); setRemembered(true); } catch { setSearchError("Location could not be saved in this browser."); }
      addPlace(place);
    }, error => {
      setSearchState("unavailable");
      setSearchError(error.code === error.PERMISSION_DENIED ? "Location permission was declined. Search for a place instead." : "Device location is unavailable. Search for a place instead.");
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }

  function forgetLocation() {
    try { localStorage.removeItem(LOCATION_STORAGE); } catch { /* Storage may be disabled. */ }
    setRemembered(false);
    setLocations(current => current.filter(item => item.place.name !== "Device location"));
    setFocusedPlace(null);
  }

  function refreshAll() {
    setLocations(current => current.map(item => ({ ...item, status: "queued", data: null, error: "" })));
  }

  const current = active?.data?.current;
  const cell = districts?.features.find(feature => feature.properties.id === selectedCell)?.properties;
  const cellReading = mapData?.readings?.[selectedCell];
  const districtMatches = districtQuery.trim() && districts ? districts.features.filter(({ properties }) =>
    `${properties.district} ${properties.state}`.toLowerCase().includes(districtQuery.trim().toLowerCase())
  ).slice(0, 8) : [];
  const plusSix = active?.data ? forecastOffset(active.data, 6) : null;
  const plus24 = active?.data ? forecastOffset(active.data, 24) : null;
  const hourlyAqi = active?.data?.hourly?.us_aqi || [];
  const trend = active?.data ? trendDirection(hourlyAqi) : "Unavailable: forecast is not loaded.";
  return <div className="heatmap-dashboard">
    <section className="surface heatmap-tools" aria-label="Add map locations">
      <form className="aqi-search-form" onSubmit={search}><label className="visually-hidden" htmlFor="map-place-search">Add a map location</label><input id="map-place-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search and add a city or place" maxLength={120} /><button type="submit" disabled={!query.trim() || searchState === "loading"}>{searchState === "loading" ? "Working…" : "Add location"}</button></form>
      <button type="button" className="quiet-button light-button" onClick={detectLocation}>{remembered ? "Use saved location" : "Add my location"}</button>
      {remembered && <button type="button" className="quiet-button light-button" onClick={forgetLocation}>Forget saved location</button>}
      <button type="button" className="quiet-button light-button" onClick={() => { refreshAll(); setMapRefresh(value => value + 1); }} disabled={mapLoading}>Refresh map</button>
      <p className="map-location-note">{remembered ? "Your device location is saved in this browser." : "Add my location saves your coordinates in this browser after permission."}</p>
      {searchError && <p role="status" className="aqi-error">{searchError}</p>}
      {searchState === "empty" && <p role="status" className="aqi-error">No matching place was returned by Open-Meteo Geocoding.</p>}
      {results.length > 0 && <div className="place-results map-place-results">{results.map(place => <button type="button" key={placeKey(place)} onClick={() => addPlace(place)}>{[place.name, place.admin1, place.country].filter(Boolean).join(", ")}<small>{place.latitude.toFixed(4)}, {place.longitude.toFixed(4)}</small></button>)}</div>}
    </section>

    <div className="heatmap-grid">
      <section className="map-panel"><div className="section-heading"><div><p className="eyebrow">INDIA · DISTRICT MODEL FEED</p><h2>District AQI heatmap</h2></div><span className="section-aside">Hover or focus a district for its estimate</span></div>
        <div className="map-actions"><div className="district-search"><label className="visually-hidden" htmlFor="district-search">Find a district or state</label><input id="district-search" value={districtQuery} onChange={event => setDistrictQuery(event.target.value)} placeholder="Find a district or state" autoComplete="off" />
          {districtMatches.length > 0 && <div className="place-results">{districtMatches.map(({ properties }) => <button type="button" key={properties.id} onClick={() => { setFocusedPlace(null); setFocusedDistrict(properties.id); setSelectedCell(properties.id); setDistrictQuery(""); }}>{properties.district} · {properties.state}</button>)}</div>}
          {districtQuery.trim() && districts && !districtMatches.length && <p role="status">No matching district in this boundary dataset.</p>}
        </div><button type="button" className="quiet-button light-button" onClick={() => { setFocusedPlace(null); setFocusedDistrict(null); setMapReset(value => value + 1); }}>Full India view</button></div>
        <AQIMap districts={districts} readings={mapData?.readings || {}} locations={locations.filter(item => item.status !== "queued")} activeKey={activeKey} focusedPlace={focusedPlace} focusedDistrict={focusedDistrict} reset={mapReset} onSelect={selectLocation} onSelectCell={setSelectedCell} />
        <div className="map-legend" aria-label="India AQI categories">{LEGEND.map(([label, color]) => <span key={label}><i style={{ backgroundColor: color }} />{label}</span>)}</div>
        {boundaryError && <p role="alert" className="aqi-error">{boundaryError}</p>}
        {!districts && !boundaryError && <p role="status" className="aqi-timestamp">Loading district boundaries…</p>}
        {mapLoading && <p role="status" className="aqi-timestamp">Loading district model samples · {mapData?.completed || 0} / {mapData?.total || "…"} checked. This can take a few minutes.</p>}
        {mapError && <p role="alert" className="aqi-error">{mapError} {mapData ? "Previously loaded estimates remain visible." : "No estimates are shown."}</p>}
        {(mapData?.status === "partial" || mapData?.status === "unavailable") && <p className="aqi-error">Some or all district estimates are unavailable and shown in grey.</p>}
        {cell && <div className="surface map-cell-detail" role="status"><strong>{cell.district} · {cell.state}</strong><span>{cellReading?.estimate?.value != null || cellReading?.estimate?.lower_bound ? `India AQI ${cellReading.estimate.lower_bound ? `≥${cellReading.estimate.lower_bound}` : cellReading.estimate.value} · ${cellReading.estimate.category}` : "India AQI unavailable"}</span>{cellReading?.time && <span>{cellReading.time} UTC · model estimate</span>}<button type="button" className="quiet-button light-button" onClick={() => setSelectedCell(null)}>Clear selection</button></div>}
        <p className="aqi-attribution">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> · Data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> · District boundaries from <a href="https://github.com/yashveeeeeeer/india-geodata/releases/tag/admin%2Fdistricts" target="_blank" rel="noreferrer">LGD via India Geodata</a>. Each district uses one CAMS model sample and CPCB breakpoints. Boundaries may differ from current administrative changes.</p></section>

      {locations.length > 0 && <aside className="surface map-locations"><p className="eyebrow">MONITORING LIST</p><h2>Your locations</h2>
        <div className="map-location-list">{locations.map(item => <div className={`map-location-item ${activeKey === item.key ? "selected" : ""}`} key={item.key}><button type="button" onClick={() => selectLocation(item.key)}><strong>{item.place.name}</strong><span>{item.status === "ready" ? `India AQI ${item.data.india_aqi_estimate?.value ?? (item.data.india_aqi_estimate?.lower_bound ? "≥401" : "Unavailable")} · ${item.data.india_aqi_estimate?.category || "Unavailable"}` : item.status === "loading" || item.status === "queued" ? "Fetching current conditions…" : `Unavailable · ${item.error}`}</span></button><button type="button" className="remove-location" aria-label={`Remove ${item.place.name}`} onClick={() => setLocations(currentList => currentList.filter(value => value.key !== item.key))}>×</button></div>)}</div>
      </aside>}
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
