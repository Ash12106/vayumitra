"use client";

import { useEffect, useMemo, useState } from "react";
import { answerFromVerifiedReadings, cities, useLiveAir } from "../../components/useLiveAir";

const STORAGE_KEY = "vayumitra-eva-conversations-v1";

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function EvaPage() {
  const { city, setCity, reading, status, refreshNow } = useLiveAir();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [draft, setDraft] = useState("");
  const [historyReady, setHistoryReady] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const activeConversation = useMemo(() => conversations.find(item => item.id === activeId) || null, [conversations, activeId]);

  useEffect(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]");
      if (Array.isArray(stored)) {
        const valid = stored.filter(item => item && typeof item.id === "string" && Array.isArray(item.messages) && typeof item.title === "string");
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

  function sendMessage(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const now = new Date().toISOString();
    const userMessage = { id: makeId(), role: "user", text, createdAt: now };
    const assistantMessage = { id: makeId(), role: "assistant", text: answerFromVerifiedReadings(text, reading, status), createdAt: now };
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
    setDraft("");
    setHistoryOpen(false);
  }

  return <section className="eva-page" aria-labelledby="eva-title">
    <div className="eva-heading">
      <div><p className="eyebrow">VERIFIED AIR QUALITY ASSISTANT</p><h1 id="eva-title">E.V.A</h1><p className="intro-copy">Ask about current pollutant measurements. Every answer stays tied to the selected Open-Meteo reading.</p></div>
      <div className="eva-live-control">
        <label htmlFor="eva-city">Reading location</label>
        <select id="eva-city" value={city} onChange={event => setCity(event.target.value)}>{cities.map(name => <option key={name} value={name}>{name}</option>)}</select>
        <button type="button" className="quiet-button light-button" onClick={refreshNow} disabled={status === "loading"}>Refresh</button>
      </div>
    </div>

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
          <div className="chat-agent-title"><strong>E.V.A</strong><span>{status === "ready" ? `Open-Meteo · ${reading.location}` : status === "loading" ? "Fetching verified readings…" : "Live readings unavailable"}</span></div>
          <span className={`connection-dot ${status}`} aria-label={`Live data ${status}`} />
        </header>

        <div className="chat-messages" aria-live="polite">
          {activeConversation?.messages?.length ? activeConversation.messages.map(message => <article className={`chat-message ${message.role === "user" ? "chat-message-user" : "chat-message-eva"}`} key={message.id}>
            {message.role === "assistant" && <span className="message-avatar" aria-hidden="true">E</span>}
            <div className="message-content"><span className="message-author">{message.role === "assistant" ? "E.V.A" : "You"}</span><p>{message.text}</p></div>
          </article>) : <div className="chat-welcome"><span className="welcome-mark">E</span><p className="eyebrow">ENVIRONMENTAL VERIFIED ASSISTANT</p><h2>Ask about a live reading.</h2><p>E.V.A can report PM2.5, PM10, carbon monoxide, nitrogen dioxide, and ozone from the current Open-Meteo response. It won’t infer health advice or answer from missing data.</p><div className="welcome-example">Try: “What is the PM2.5 reading?”</div></div>}
        </div>

        <form className="chat-composer" onSubmit={sendMessage}>
          <label className="visually-hidden" htmlFor="eva-message">Message E.V.A</label>
          <input id="eva-message" value={draft} onChange={event => setDraft(event.target.value)} placeholder="Ask E.V.A about a pollutant reading…" autoComplete="off" />
          <button type="submit" disabled={!draft.trim()} aria-label="Send message">Send</button>
          <p>Answers use only the latest verified reading. Conversation history stays in this browser.</p>
        </form>
      </div>
    </div>
  </section>;
}
