"use client";

import { useEffect, useState } from "react";

export const cities = ["Mysuru", "Bengaluru", "Delhi", "Mumbai"];
export const pollutants = [
  ["PM2.5", "pm2_5", "µg/m³"],
  ["PM10", "pm10", "µg/m³"],
  ["Carbon monoxide", "carbon_monoxide", "µg/m³"],
  ["Nitrogen dioxide", "nitrogen_dioxide", "µg/m³"],
  ["Ozone", "ozone", "µg/m³"],
];

export function useLiveAir(initialCity = cities[0]) {
  const [city, setCity] = useState(initialCity);
  const [reading, setReading] = useState(null);
  const [status, setStatus] = useState("loading");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setStatus("loading");
      setReading(null);
      try {
        const geocodeUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
        geocodeUrl.search = new URLSearchParams({ name: city, count: "1", language: "en", format: "json", countryCode: "IN" });
        const geocodeResponse = await fetch(geocodeUrl);
        if (!geocodeResponse.ok) throw new Error("Location lookup failed");
        const location = (await geocodeResponse.json()).results?.[0];
        if (!location) throw new Error("Location not found");

        const airUrl = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
        airUrl.search = new URLSearchParams({
          latitude: String(location.latitude),
          longitude: String(location.longitude),
          current: pollutants.map(([, key]) => key).join(","),
          timezone: "auto",
        });
        const airResponse = await fetch(airUrl);
        if (!airResponse.ok) throw new Error("Air quality request failed");
        const data = await airResponse.json();
        if (!data.current?.time) throw new Error("Current readings unavailable");
        if (!cancelled) {
          setReading({ ...data.current, location: location.name, country: location.country });
          setStatus("ready");
        }
      } catch {
        if (!cancelled) setStatus("unavailable");
      }
    }
    load();
    return () => { cancelled = true; };
  }, [city, refresh]);

  return { city, setCity, reading, status, refreshNow: () => setRefresh(value => value + 1) };
}

export function formatReading(value, digits = 2) {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString(undefined, { maximumFractionDigits: digits }) : "—";
}

export function answerFromVerifiedReadings(question, reading, status) {
  if (!reading || status !== "ready") return "I can’t answer from live measurements because the latest Open-Meteo fetch is unavailable.";
  const text = question.trim().toLowerCase();
  const match = pollutants.find(([label, key]) => text.includes(label.toLowerCase()) || text.includes(key.replaceAll("_", " ")) || (label === "Carbon monoxide" && /\bco\b/.test(text)) || (label === "Nitrogen dioxide" && /\bno2\b/.test(text)));
  if (!match) return "I can report the live PM2.5, PM10, carbon monoxide, nitrogen dioxide, and ozone values. I don’t have verified data to answer that question.";
  const [label, key, unit] = match;
  const value = reading[key];
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return `${label} is not present in the latest Open-Meteo response.`;
  return `${label}: ${formatReading(value)} ${unit} in the Open-Meteo reading for ${reading.location}, ${reading.country}, timestamped ${reading.time.replace("T", " ")}.`;
}
