"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import * as L from "leaflet";
import { HeatLayer as LeafletHeatLayer } from "leaflet.heat";
import { numericValue } from "../lib/openMeteoAir";

function HeatLayer({ points }) {
  const map = useMap();
  useEffect(() => {
    const layer = new LeafletHeatLayer(points, { radius: 34, blur: 24, maxZoom: 9, minOpacity: 0.32 });
    layer.addTo(map);
    return () => map.removeLayer(layer);
  }, [map, points]);
  return null;
}

function FitLocations({ locations }) {
  const map = useMap();
  useEffect(() => {
    if (!locations.length) return;
    const bounds = L.latLngBounds(locations.map(({ place }) => [place.latitude, place.longitude]));
    map.fitBounds(bounds, { padding: [28, 28], maxZoom: 8 });
  }, [locations, map]);
  return null;
}

export default function AQIMap({ locations, activeKey, onSelect }) {
  const valid = locations.filter(({ data }) => numericValue(data?.current?.us_aqi) !== null);
  const center = activeKey
    ? locations.find(point => point.key === activeKey)?.place
    : valid[0]?.place;
  const heatPoints = valid.map(({ place, data }) => [place.latitude, place.longitude, Math.min(1, Math.max(0.05, Number(data.current.us_aqi) / 500))]);

  if (!locations.length) return <div className="surface map-empty">Add a searched or detected place to draw live AQI data on the map.</div>;
  return <MapContainer center={center ? [center.latitude, center.longitude] : [0, 0]} zoom={center ? 8 : 2} scrollWheelZoom className="aqi-map" aria-label="OpenStreetMap with live air quality points">
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    {heatPoints.length > 0 && <HeatLayer points={heatPoints} />}
    <FitLocations locations={locations} />
    {locations.map(({ key, place, data, status, error }) => {
      const aqi = data?.current?.us_aqi;
      return <CircleMarker key={key} center={[place.latitude, place.longitude]} pathOptions={{ color: key === activeKey ? "#a8312b" : "#202522", fillColor: "#d6453d", fillOpacity: 0.8, weight: key === activeKey ? 3 : 1 }} radius={key === activeKey ? 9 : 7} eventHandlers={{ click: () => onSelect(key) }}>
        <Popup><strong>{place.name}</strong><br />{status === "ready" ? <>
          US AQI: {numericValue(aqi) ?? "Unavailable"}<br />
          PM2.5: {numericValue(data.current.pm2_5) ?? "Unavailable"} {data.current_units?.pm2_5 || ""}<br />
          PM10: {numericValue(data.current.pm10) ?? "Unavailable"} {data.current_units?.pm10 || ""}<br />
          <small>{data.current.time} · {data.timezone || "timezone unavailable"}</small>
        </> : status === "loading" ? "Fetching live reading…" : error || "Reading unavailable"}<br /><small>{place.latitude.toFixed(4)}, {place.longitude.toFixed(4)}</small></Popup>
      </CircleMarker>;
    })}
  </MapContainer>;
}
