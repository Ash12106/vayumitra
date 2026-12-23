import { backendRequest } from "./backendApi";

const CACHE_MS = 10 * 60 * 1000;
const readingCache = new Map();

export async function searchPlaces(name, signal) {
  const params = new URLSearchParams({ name });
  const result = await backendRequest(`/places/search?${params}`, { signal });
  return Array.isArray(result.places) ? result.places : [];
}

export async function fetchAirQuality(place, signal) {
  const latitude = Number(place?.latitude);
  const longitude = Number(place?.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw new Error("This location has no valid coordinates.");
  const key = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  const cached = readingCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.data;
  const params = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude) });
  const data = await backendRequest(`/air-quality?${params}`, { signal });
  readingCache.set(key, { expiresAt: Date.now() + CACHE_MS, data });
  return data;
}

export function aqiCategory(value) {
  const aqi = Number(value);
  if (value === null || value === undefined || !Number.isFinite(aqi) || aqi < 0) return "Unavailable";
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Unhealthy for sensitive groups";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Very unhealthy";
  if (aqi <= 500) return "Hazardous";
  return "Beyond displayed US AQI scale";
}

export function numericValue(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function trendDirection(values, buffer = 5) {
  if (!Array.isArray(values) || values.length < 2) return "Unavailable: forecast endpoints are missing.";
  const first = numericValue(values[0]);
  const last = numericValue(values[values.length - 1]);
  if (first === null || last === null) return "Unavailable: forecast endpoints are missing.";
  const difference = last - first;
  if (difference > buffer) return "Likely to INCREASE";
  if (difference < -buffer) return "Likely to REDUCE";
  return "Expected to STAY STABLE";
}

export function forecastOffset(data, offsetHours) {
  const times = data?.hourly?.time;
  const values = data?.hourly?.us_aqi;
  if (!Array.isArray(times) || !Array.isArray(values)) return null;
  const index = offsetHours === 0 ? 0 : offsetHours;
  if (index >= times.length) return null;
  const value = numericValue(values[index]);
  return value === null ? null : { time: times[index], value };
}

export function formatValue(value, digits = 1) {
  const number = numericValue(value);
  return number === null ? "Unavailable" : number.toLocaleString(undefined, { maximumFractionDigits: digits });
}

export function aqiForecastPoints(data) {
  const times = data?.hourly?.time || [];
  const values = data?.hourly?.us_aqi || [];
  return times.map((time, index) => ({ time, value: numericValue(values[index]) })).filter(point => point.value !== null);
}
