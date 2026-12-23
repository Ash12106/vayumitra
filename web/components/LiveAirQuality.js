"use client";

import { useEffect, useState } from "react";
import { aqiCategory, formatValue, searchPlaces } from "../lib/openMeteoAir";
import { useAirQualityLocation } from "./useAirQualityLocation";

const pollutants = [
  ["PM2.5", "pm2_5"],
  ["PM10", "pm10"],
  ["Carbon monoxide", "carbon_monoxide"],
  ["Nitrogen dioxide", "nitrogen_dioxide"],
  ["Sulphur dioxide", "sulphur_dioxide"],
  ["Ozone", "ozone"],
];

function placeTitle(place) {
  return [place?.name, place?.admin1, place?.country].filter(Boolean).join(", ");
}

export default function LiveAirQuality({ onReadingChange }) {
  const { place, setPlace, data, status, error, refreshNow } = useAirQualityLocation();
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState([]);
  const [searchStatus, setSearchStatus] = useState("idle");
  const [searchError, setSearchError] = useState("");

  async function search(event) {
    event.preventDefault();
    if (!query.trim()) return;
    setSearchStatus("loading");
    setSearchError("");
    try {
      const results = await searchPlaces(query.trim());
      setPlaces(results);
      setSearchStatus(results.length ? "ready" : "empty");
    } catch (reason) {
      setSearchStatus("unavailable");
      setSearchError(reason.message);
    }
  }

  function detectLocation() {
    setSearchError("");
    if (!navigator.geolocation) {
      setSearchError("This browser does not provide geolocation. Search for a city instead.");
      return;
    }
    setSearchStatus("loading");
    navigator.geolocation.getCurrentPosition(
      result => {
        setPlace({ name: "Device location", latitude: result.coords.latitude, longitude: result.coords.longitude });
        setSearchStatus("idle");
        setPlaces([]);
      },
      reason => {
        setSearchStatus("unavailable");
        setSearchError(reason.code === reason.PERMISSION_DENIED ? "Location permission was declined. Search for a city instead." : "Device location is unavailable. Search for a city instead.");
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
    );
  }

  const current = data?.current;
  useEffect(() => {
    onReadingChange?.({ place, data, status, error });
  }, [data, error, onReadingChange, place, status]);
  return <div className="aqi-feature">
    <div className="aqi-location-bar surface">
      <div><p className="eyebrow">LOCATION</p><h2>Find a place</h2></div>
      <form className="aqi-search-form" onSubmit={search}>
        <label className="visually-hidden" htmlFor="aqi-place-search">Search for a city or place</label>
        <input id="aqi-place-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search any city or place" maxLength={120} />
        <button type="submit" disabled={!query.trim() || searchStatus === "loading"}>{searchStatus === "loading" ? "Searching…" : "Search"}</button>
      </form>
      <button className="quiet-button light-button" type="button" onClick={detectLocation}>Use my location</button>
      {searchError && <p className="aqi-error" role="status">{searchError}</p>}
      {searchStatus === "empty" && <p className="aqi-error" role="status">No matching place was returned by Open-Meteo Geocoding.</p>}
      {places.length > 0 && <div className="place-results" aria-label="Search results">{places.map((result, index) => <button key={`${result.latitude}-${result.longitude}`} type="button" onClick={() => { setPlace(result); setPlaces([]); setSearchStatus("idle"); }}>{placeTitle(result)} <small>{result.latitude.toFixed(4)}, {result.longitude.toFixed(4)}</small>{index === 0 && <span>Best match</span>}</button>)}</div>}
    </div>

    {status === "idle" && <div className="surface aqi-empty"><strong>Choose a location to load live air-quality data.</strong><p>Allow browser geolocation or search for a place. No sample readings are displayed.</p></div>}
    {status === "loading" && <div className="surface aqi-empty" role="status" aria-busy="true"><strong>Fetching current conditions…</strong><p>Requesting a live Open-Meteo Air Quality response for {placeTitle(place)}.</p></div>}
    {status === "unavailable" && <div className="surface aqi-empty aqi-error-panel" role="alert"><strong>Live air-quality data unavailable</strong><p>{error}</p><button type="button" className="quiet-button light-button" onClick={refreshNow}>Try again</button></div>}

    {status === "ready" && current && <section className="surface live-aqi-card" aria-labelledby="live-aqi-title">
      <div className="live-aqi-heading"><div><p className="eyebrow"><span className="api-live-dot" /> OPEN-METEO MODEL FEED</p><h2 id="live-aqi-title">Live Local Air Quality</h2><p className="aqi-location-name">{placeTitle(place)}</p></div><button type="button" className="quiet-button light-button" onClick={refreshNow}>Refresh readings</button></div>
      <div className="aqi-primary">
        <div className="aqi-number"><span>India AQI estimate</span><strong>{data.india_aqi_estimate?.lower_bound ? `≥${data.india_aqi_estimate.lower_bound}` : formatValue(data.india_aqi_estimate?.value, 0)}</strong></div>
        <div className="aqi-category"><span>CPCB method · estimated category</span><strong>{data.india_aqi_estimate?.category || "Unavailable"}</strong></div>
        <div className="aqi-coordinate"><span>Selected coordinates</span><strong>{formatValue(place.latitude, 4)}, {formatValue(place.longitude, 4)}</strong></div>
      </div>
      <p className="aqi-timestamp">Calculated from Open-Meteo hourly model data using CPCB breakpoints and available pollutant averages. {data.india_aqi_estimate?.reason || "The estimate uses available PM, NO₂, SO₂, CO and ozone data; ammonia and lead are excluded."}</p>
      <div className="aqi-readings-grid">
        <article><span>US AQI</span><strong>{formatValue(current.us_aqi, 0)}</strong><small>{aqiCategory(current.us_aqi)}</small></article>
        <article><span>European AQI</span><strong>{formatValue(current.european_aqi, 0)}</strong><small>Index</small></article>
        {pollutants.map(([label, key]) => <article key={key}><span>{label}</span><strong>{formatValue(current[key])}</strong><small>{data.current_units?.[key] || "Unit unavailable"}</small></article>)}
      </div>
      <p className="aqi-timestamp">Provider timestamp: {current.time} · timezone {data.timezone || "not supplied"} · Model grid {formatValue(data.coordinates?.latitude, 4)}, {formatValue(data.coordinates?.longitude, 4)}</p>
      <p className="aqi-disclaimer">Open-Meteo provides model estimates. For official station measurements, visit the <a href="https://app.cpcbccr.com/" target="_blank" rel="noreferrer">CPCB air-quality portal</a>. The India estimate can differ from a station AQI and is unavailable when hourly data are insufficient.</p>
      <p className="aqi-attribution"><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Data by Open-Meteo.com</a> · Forecast inputs from CAMS. Forecasts are area guidance, not precise local measurements.</p>
    </section>}
  </div>;
}
