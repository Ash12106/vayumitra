"use client";

import { useEffect, useRef } from "react";
import { CircleMarker, GeoJSON, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";

const COLORS = {
  Good: "#32a05e", Satisfactory: "#91b63c", Moderate: "#e4ae31",
  Poor: "#e66b32", "Very Poor": "#bd3343", Severe: "#743365",
};
const INDIA_BOUNDS = [[6, 67.5], [37.8, 98]];

function districtTooltip(properties, reading) {
  const node = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = `${properties.district} · ${properties.state}`;
  node.append(title);
  const value = document.createElement("div");
  const estimate = reading?.estimate;
  value.textContent = estimate?.value != null || estimate?.lower_bound
    ? `India AQI ${estimate.lower_bound ? `≥${estimate.lower_bound}` : estimate.value} · ${estimate.category}`
    : "India AQI unavailable";
  node.append(value);
  if (reading?.time) {
    const time = document.createElement("div");
    time.textContent = `${reading.time.replace("T", " ")} UTC · model estimate`;
    node.append(time);
  }
  return node;
}

function districtStyle(feature, readings) {
  const category = readings[feature.properties.id]?.estimate?.category;
  return { color: "#fff", weight: 0.7, fillColor: COLORS[category] || "#a5a9a3", fillOpacity: COLORS[category] ? 0.66 : 0.22 };
}

function FocusLocation({ place, reset, district, layers }) {
  const map = useMap();
  useEffect(() => {
    if (place) map.setView([place.latitude, place.longitude], 7);
  }, [map, place]);
  useEffect(() => {
    const layer = layers.current[district];
    if (district && layer) map.fitBounds(layer.getBounds(), { padding: [24, 24], maxZoom: 9 });
  }, [map, district, layers]);
  useEffect(() => {
    if (reset) map.fitBounds(INDIA_BOUNDS, { padding: [12, 12] });
  }, [map, reset]);
  return null;
}

export default function AQIMap({ districts, readings, locations, activeKey, focusedPlace, focusedDistrict, reset, onSelect, onSelectCell }) {
  const latest = useRef(readings);
  const layers = useRef({});
  latest.current = readings;
  function onEachFeature(feature, layer) {
    const { id, district, state } = feature.properties;
    layers.current[id] = layer;
    layer.bindTooltip(() => districtTooltip(feature.properties, latest.current[id]), { sticky: true, direction: "top" });
    layer.on({
      mouseover: () => layer.setStyle({ weight: 2, color: "#202522" }),
      mouseout: () => layer.setStyle(districtStyle(feature, latest.current)),
      click: () => onSelectCell(id),
      add: () => {
        const element = layer.getElement?.();
        if (!element) return;
        element.setAttribute("tabindex", "0");
        element.setAttribute("role", "button");
        element.setAttribute("aria-label", `${district}, ${state}`);
        element.addEventListener("focus", () => layer.openTooltip());
        element.addEventListener("blur", () => layer.closeTooltip());
        element.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelectCell(id);
          }
        });
      },
    });
  }
  return <MapContainer bounds={INDIA_BOUNDS} boundsOptions={{ padding: [12, 12] }} scrollWheelZoom className="aqi-map india-map" aria-label="India district air quality model heatmap">
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    {districts && <GeoJSON data={districts} style={feature => districtStyle(feature, readings)} onEachFeature={onEachFeature} />}
    <FocusLocation place={focusedPlace} reset={reset} district={focusedDistrict} layers={layers} />
    {locations.map(({ key, place, data, status }) => <CircleMarker key={key} center={[place.latitude, place.longitude]} pathOptions={{ color: "#202522", fillColor: key === activeKey ? "#d6453d" : "#fff", fillOpacity: 1, weight: 2 }} radius={7} eventHandlers={{ click: () => onSelect(key) }}>
      <Popup><strong>{place.name}</strong><br />{status === "ready" ? `India AQI estimate: ${data?.india_aqi_estimate?.value ?? (data?.india_aqi_estimate?.lower_bound ? "≥401" : "Unavailable")} · ${data?.india_aqi_estimate?.category || "Unavailable"}` : "Reading unavailable"}</Popup>
    </CircleMarker>)}
  </MapContainer>;
}
