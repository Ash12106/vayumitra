"use client";

import { useEffect } from "react";
import { CircleMarker, GeoJSON, MapContainer, Popup, TileLayer, useMap } from "react-leaflet";
import grid from "../../india_grid.json";

const COLORS = {
  Good: "#32a05e", Satisfactory: "#91b63c", Moderate: "#e4ae31",
  Poor: "#e66b32", "Very Poor": "#bd3343", Severe: "#743365",
};
const INDIA_BOUNDS = [[6, 67.5], [37.8, 98]];

export const aqiColors = COLORS;

function cellTooltip(properties) {
  const node = document.createElement("div");
  const title = document.createElement("strong");
  const estimate = properties.estimate;
  title.textContent = estimate?.value != null || estimate?.lower_bound
    ? `India AQI ${estimate.lower_bound ? `≥${estimate.lower_bound}` : estimate.value} · ${estimate.category}`
    : "India AQI unavailable";
  node.append(title);
  const detail = document.createElement("div");
  detail.textContent = `Model sample ${properties.latitude.toFixed(2)}°, ${properties.longitude.toFixed(2)}°`;
  node.append(detail);
  if (properties.time) {
    const time = document.createElement("div");
    time.textContent = `${properties.time.replace("T", " ")} UTC`;
    node.append(time);
  }
  return node;
}

function FocusLocation({ place, reset }) {
  const map = useMap();
  useEffect(() => {
    if (place) map.setView([place.latitude, place.longitude], 7);
  }, [map, place]);
  useEffect(() => {
    if (reset) map.fitBounds(INDIA_BOUNDS, { padding: [12, 12] });
  }, [map, reset]);
  return null;
}

export default function AQIMap({ mapData, locations, activeKey, focusedPlace, reset, onSelect, onSelectCell }) {
  const collection = mapData || grid;
  function style(feature) {
    const category = feature.properties.estimate?.category;
    return { color: "#fff", weight: 0.7, fillColor: COLORS[category] || "#a5a9a3", fillOpacity: category && COLORS[category] ? 0.66 : 0.22 };
  }
  function onEachFeature(feature, layer) {
    layer.bindTooltip(cellTooltip(feature.properties), { sticky: true, direction: "top" });
    layer.on({
      mouseover: () => layer.setStyle({ weight: 2, color: "#202522" }),
      mouseout: () => layer.setStyle(style(feature)),
      click: () => onSelectCell(feature.properties.id),
      add: () => {
        const element = layer.getElement?.();
        if (!element) return;
        element.setAttribute("tabindex", "0");
        element.setAttribute("role", "button");
        element.setAttribute("aria-label", `AQI model cell ${feature.properties.id}, ${feature.properties.estimate?.category || "unavailable"}`);
        element.addEventListener("focus", () => layer.openTooltip());
        element.addEventListener("blur", () => layer.closeTooltip());
        element.addEventListener("keydown", event => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelectCell(feature.properties.id);
          }
        });
      },
    });
  }
  return <MapContainer bounds={INDIA_BOUNDS} boundsOptions={{ padding: [12, 12] }} scrollWheelZoom className="aqi-map india-map" aria-label="India air quality model heatmap">
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <GeoJSON key={mapData?.generated_at || "base"} data={collection} style={style} onEachFeature={onEachFeature} />
    <FocusLocation place={focusedPlace} reset={reset} />
    {locations.map(({ key, place, data, status }) => <CircleMarker key={key} center={[place.latitude, place.longitude]} pathOptions={{ color: "#202522", fillColor: key === activeKey ? "#d6453d" : "#fff", fillOpacity: 1, weight: 2 }} radius={7} eventHandlers={{ click: () => onSelect(key) }}>
      <Popup><strong>{place.name}</strong><br />{status === "ready" ? `India AQI estimate: ${data?.india_aqi_estimate?.value ?? (data?.india_aqi_estimate?.lower_bound ? "≥401" : "Unavailable")} · ${data?.india_aqi_estimate?.category || "Unavailable"}` : "Reading unavailable"}</Popup>
    </CircleMarker>)}
  </MapContainer>;
}
