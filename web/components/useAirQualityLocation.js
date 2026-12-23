"use client";

import { useEffect, useState } from "react";
import { fetchAirQuality } from "../lib/openMeteoAir";

export function useAirQualityLocation() {
  const [place, setPlace] = useState(null);
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!place) return undefined;
    const timer = window.setInterval(() => setRefresh(value => value + 1), 10 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [place]);

  useEffect(() => {
    if (!place) return undefined;
    const controller = new AbortController();
    setStatus("loading");
    setError("");
    fetchAirQuality(place, controller.signal)
      .then(result => { if (!controller.signal.aborted) { setData(result); setStatus("ready"); } })
      .catch(reason => { if (!controller.signal.aborted) { setData(null); setError(reason.message); setStatus("unavailable"); } });
    return () => controller.abort();
  }, [place, refresh]);

  return { place, setPlace, data, status, error, refreshNow: () => setRefresh(value => value + 1) };
}
