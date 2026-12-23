"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cities } from "../../components/useLiveAir";
import { backendRequest } from "../../lib/backendApi";
import { fetchAirQuality } from "../../lib/openMeteoAir";
import EvaForecastPanel from "../../components/EvaForecastPanel";

const STORAGE_KEY = "vayumitra-eva-conversations-v1";
const LOCATION_KEY = "vayumitra.map.location.v1";
const COORDINATES = {
  Mysuru: [12.2958, 76.6394], Bengaluru: [12.9716, 77.5946],
  Delhi: [28.6139, 77.2090], Mumbai: [19.0760, 72.8777],
};

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function EvaPage() {
  const [city, setCity] = useState(cities[0]);
  const [devicePlace, setDevicePlace] = useState(null);
  const [locationError, setLocationError] = useState("");
  const [forecast, setForecast] = useState(null);
  const [forecastHour, setForecastHour] = useState(3);
  const [reading, setReading] = useState(null);
  const [status, setStatus] = useState("loading");
  const [refresh, setRefresh] = useState(0);
  const [pending, setPending] = useState(false);
  const refreshNow = () => setRefresh(value => value + 1);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LOCATION_KEY) || "null");
      if (Number.isFinite(saved?.latitude) && Math.abs(saved.latitude) <= 90 && Number.isFinite(saved?.longitude) && Math.abs(saved.longitude) <= 180) {
        setDevicePlace(saved);
        setCity("Device location");
      }
    } catch { /* Location storage is optional. */ }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const [latitude, longitude] = city === "Device location" ? [devicePlace?.latitude, devicePlace?.longitude] : COORDINATES[city];
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return () => controller.abort();
    setReading(null);
    setForecast(null);
    setStatus("loading");
    fetchAirQuality({ latitude, longitude }, controller.signal)
      .then(data => {
        if (controller.signal.aborted) return;
        const estimate = data.india_aqi_estimate;
        setForecast({ ...data.pollutant_forecast, timezone: data.timezone });
        const indices = Object.entries(estimate?.subindices || {});
        const dominant = indices.sort((a, b) => b[1] - a[1])[0]?.[0] || null;
        setReading({ ...data.current, location: city, country: "India", aqi: estimate?.value ?? null,
          category: estimate?.category || "Unavailable", dominant_pollutant: dominant });
        setStatus("ready");
      }).catch(() => { if (!controller.signal.aborted) setStatus("unavailable"); });
    return () => controller.abort();
  }, [city, devicePlace, refresh]);

  function useLocation() {
    setLocationError("");
    if (devicePlace) { setCity("Device location"); return; }
    if (!navigator.geolocation) { setLocationError("Location is unavailable. Choose a city instead."); return; }
    navigator.geolocation.getCurrentPosition(result => {
      const place = { name: "Device location", latitude: result.coords.latitude, longitude: result.coords.longitude };
      try { localStorage.setItem(LOCATION_KEY, JSON.stringify(place)); } catch { setLocationError("Location could not be saved in this browser."); }
      setDevicePlace(place);
      setCity("Device location");
    }, () => setLocationError("Location permission was declined or unavailable. Choose a city instead."),
    { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }

  function forgetLocation() {
    try { localStorage.removeItem(LOCATION_KEY); } catch { /* Storage may be disabled. */ }
    setDevicePlace(null);
    if (city === "Device location") setCity(cities[0]);
  }
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [draft, setDraft] = useState("");
  const [historyReady, setHistoryReady] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const messagesRef = useRef(null);
  const activeConversation = useMemo(() => conversations.find(item => item.id === activeId) || null, [conversations, activeId]);

  useEffect(() => {
    if (messagesRef.current) messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
  }, [activeConversation]);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(stored)) {
        const valid = stored.filter(item => item && typeof item.id === "string" && Array.isArray(item.messages) && typeof item.title === "string")
          .map(item => ({ ...item, messages: item.messages.map(message => message.text === "Thinking…"
            ? { ...message, text: "The previous response was interrupted. Please ask again.", source: "service-unavailable" } : message) }));
        setConversations(valid);
        if (valid[0]) setActiveId(valid[0].id);
      }
    } catch {
      setConversations([]);
    }
    setHistoryReady(true);
  }, []);

  useEffect(() => {
    if (!historyReady) return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations)); } catch { /* Keep chat usable when browser storage is disabled. */ }
  }, [conversations, historyReady]);

  function startConversation() {
    setActiveId(null);
    setDraft("");
    setHistoryOpen(false);
  }

  async function sendMessage(event, options = {}) {
    event?.preventDefault();
    const text = (options.text || draft).trim();
    if (!text || pending) return;
    const now = new Date().toISOString();
    const userMessage = { id: makeId(), role: "user", text, createdAt: now };
    const assistantMessage = { id: makeId(), role: "assistant", text: "Thinking…", createdAt: now };
    const existing = activeConversation;
    const id = existing?.id || makeId();
    const next = {
      id,
      title: existing?.messages?.length ? existing.title : text.slice(0, 48),
      updatedAt: now,
      messages: [...(existing?.messages || []), userMessage, assistantMessage],
    };
    setConversations(previous => [next, ...previous.filter(item => item.id !== id)]);
    setActiveId(id);
    if (!options.text) setDraft("");
    setHistoryOpen(false);
    setPending(true);
    const history = (existing?.messages || []).filter(message => message.text !== "Thinking…")
      .slice(-6).map(({ role, text }) => ({ role, text: text.slice(0, 1000) }));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    let answer, source;
    try {
      const result = await backendRequest("/chat", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, city, history, forecast_time: options.time || null,
          ...(city === "Device location" && devicePlace ? { latitude: devicePlace.latitude, longitude: devicePlace.longitude } : {}) }), signal: controller.signal });
      if (!result?.answer) throw new Error("Chat unavailable");
      answer = result.answer;
      source = result.source;
    } catch {
      answer = "E.V.A couldn’t reach the chat service. Please try again or refresh the reading.";
      source = "service-unavailable";
    } finally {
      clearTimeout(timer);
      setPending(false);
    }
    setConversations(previous => previous.map(item => item.id !== id ? item : { ...item,
      messages: item.messages.map(message => message.id === assistantMessage.id ? { ...message, text: answer, source } : message) }));
  }

  return <section className="eva-page" aria-labelledby="eva-title">
    <div className="eva-heading">
      <div><p className="eyebrow">VERIFIED AIR QUALITY ASSISTANT</p><h1 id="eva-title">E.V.A</h1><p className="intro-copy">Ask about current pollutant measurements. Every answer stays tied to the selected Open-Meteo reading.</p></div>
      <div className="eva-live-control">
        <label htmlFor="eva-city">Reading location</label>
        <select id="eva-city" value={city} onChange={event => setCity(event.target.value)}>{cities.map(name => <option key={name} value={name}>{name}</option>)}{devicePlace && <option value="Device location">Device location</option>}</select>
        <button type="button" className="quiet-button light-button" onClick={useLocation}>Use my location</button>
        {devicePlace && <button type="button" className="quiet-button light-button" onClick={forgetLocation}>Forget saved location</button>}
        <button type="button" className="quiet-button light-button" onClick={refreshNow} disabled={status === "loading"}>Refresh</button>
      </div>
      <p className="eva-location-note">Device coordinates are saved in this browser and sent to the API for Open-Meteo forecasts when you use your location.</p>
      {locationError && <p role="status" className="aqi-error">{locationError}</p>}
    </div>

    <EvaForecastPanel forecast={forecast} status={status} hour={forecastHour} setHour={setForecastHour} pending={pending}
      onAsk={point => sendMessage(null, { text: `What are the AQI and particle forecasts at ${point.time}?`, time: point.time })} />

    <div className="eva-layout">
      <aside id="eva-history" className={`eva-history ${historyOpen ? "history-open" : ""}`} aria-label="Conversation history">
        <div className="history-header"><div><p className="eyebrow">E.V.A</p><h2>History</h2></div><button type="button" className="new-chat-button" onClick={startConversation}>New chat</button></div>
        <p className="history-storage">Saved on this device</p>
        <div className="history-list">
          {!historyReady ? <p className="history-empty">Loading conversations…</p> : conversations.length === 0 ? <p className="history-empty">Your conversations will appear here.</p> : conversations.map(item => <button key={item.id} type="button" className={`history-item ${item.id === activeId ? "history-item-active" : ""}`} aria-pressed={item.id === activeId} onClick={() => { setActiveId(item.id); setHistoryOpen(false); }}>
            <span>{item.title}</span><small>{new Date(item.updatedAt).toLocaleDateString()}</small>
          </button>)}
        </div>
      </aside>

      <div className="eva-main">
        <header className="chat-header">
          <button type="button" className="history-toggle" onClick={() => setHistoryOpen(open => !open)} aria-expanded={historyOpen} aria-controls="eva-history">History</button>
          <div className="eva-avatar" aria-hidden="true">E</div>
          <div className="chat-agent-title"><strong>E.V.A</strong><span>{status === "ready" && reading ? `Open-Meteo · ${reading.location}${reading.aqi != null ? ` · India AQI estimate ${reading.aqi}` : ""}` : status === "loading" ? "Fetching verified readings…" : "Live readings unavailable"}</span></div>
          <span className={`connection-dot ${status}`} aria-label={`Live data ${status}`} />
        </header>

        <div className="chat-messages" aria-live="polite" ref={messagesRef}>
          {activeConversation?.messages?.length ? activeConversation.messages.map(message => <article className={`chat-message ${message.role === "user" ? "chat-message-user" : "chat-message-eva"}`} key={message.id}>
            {message.role === "assistant" && <span className="message-avatar" aria-hidden="true">E</span>}
            <div className="message-content"><span className="message-author">{message.role === "assistant" ? "E.V.A" : "You"}</span><p>{message.text}</p>{message.source && <small>Source · {message.source}</small>}</div>
          </article>) : <div className="chat-welcome"><span className="welcome-mark">E</span><p className="eyebrow">ENVIRONMENTAL VERIFIED ASSISTANT</p><h2>Ask about a live reading.</h2><p>E.V.A can explain the selected Open-Meteo readings and offer general outdoor guidance. Missing readings are reported as unavailable.</p><div className="welcome-example">Try: “What is the PM2.5 reading?”</div></div>}
        </div>

        <form className="chat-composer" onSubmit={sendMessage}>
          <label className="visually-hidden" htmlFor="eva-message">Message E.V.A</label>
          <input id="eva-message" value={draft} onChange={event => setDraft(event.target.value)} placeholder="Ask E.V.A about a pollutant reading…" autoComplete="off" maxLength={1000} />
          <button type="submit" disabled={!draft.trim() || pending} aria-label="Send message">{pending ? "Thinking…" : "Send"}</button>
          <p>Questions and recent messages may be sent to the configured AI provider. E.V.A fetches readings for the selected or named city.</p>
        </form>
      </div>
    </div>
  </section>;
}
