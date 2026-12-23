"use client";
import { useEffect, useState } from "react";
import metrics from "./metrics.json";
import AnimatedCard from "../components/AnimatedCard";
import GradientText from "../components/GradientText";
import CountUp from "../components/CountUp";

const cities = [["Mysuru",12.2958,76.6394],["Bengaluru",12.9716,77.5946],["Delhi",28.6139,77.209],["Mumbai",19.076,72.8777]];
export default function Home() {
  const [live, setLive] = useState(null);
  const [city, setCity] = useState(cities[0]);
  const [co, setCo] = useState(2.4);
  const [q, setQ] = useState("");
  const [bot, setBot] = useState("");
  useEffect(() => {
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city[1]}&longitude=${city[2]}&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone&timezone=Asia%2FKolkata`)
      .then(r => r.json()).then(d => setLive(d.current)).catch(() => setLive(null));
  }, [city]);
  const verdict = !live ? "Checking live air..." : live.pm2_5 <= 30 ? "Good day to go out. Run, play, open windows."
    : live.pm2_5 <= 60 ? "Okay for most people. Sensitive people, take it easy outdoors."
    : live.pm2_5 <= 90 ? "Wear a mask outside. Skip heavy outdoor exercise." : "Stay indoors if you can. Keep windows closed.";
  const cat = co <= 2 ? "Good" : co <= 4 ? "Moderate" : co <= 10 ? "Poor" : "Severe";
  const ask = async () => {
    const allowed = /air|pollution|mask|run|window|kid|outside|model|accuracy|co|pm|health|exercise|play/i.test(q);
    if (!allowed) { setBot("I only answer air quality questions for VayuMitra."); return; }
    try {
      const r = await fetch("https://vayumitra-api.onrender.com/chat", {method:"POST",headers:{"Content-Type":"application/json"},
        body: JSON.stringify({question:q, live_context: JSON.stringify(live)})});
      const d = await r.json(); setBot(d.answer || verdict);
    } catch { setBot(verdict); }
  };
  const card = {background:"#fff",border:"1px solid #e2e6df",borderRadius:20,padding:24,boxShadow:"0 8px 30px rgba(16,22,19,.06)"};
  return <main style={{maxWidth:1180,margin:"0 auto",padding:"32px 20px 64px"}}>
    <header style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:28}}>
      <div><div style={{fontSize:13,letterSpacing:2,color:"#0f766e",fontWeight:700}}>VAYUMITRA</div>
      <h1 style={{fontSize:44,lineHeight:1.05,margin:"8px 0"}}>What should I <GradientText>do now?</GradientText></h1></div>
      <select value={city[0]} onChange={e=>setCity(cities.find(c=>c[0]===e.target.value))} style={{padding:"12px 16px",borderRadius:999,border:"1px solid #cbd5d1"}}>
        {cities.map(c=><option key={c[0]}>{c[0]}</option>)}
      </select>
    </header>
    <section style={{...card,background:"#080808",color:"#fff",padding:36}}>
      <div style={{opacity:.85,fontSize:14}}>LIVE {city[0].toUpperCase()} {live ? live.time.replace("T"," ") : ""}</div>
      <h2 style={{fontSize:34,margin:"12px 0"}}>{verdict}</h2>
      {live && <div style={{display:"flex",gap:28,flexWrap:"wrap",fontSize:18}}>
        <span>PM2.5 <b>{live.pm2_5}</b></span><span>PM10 <b>{live.pm10}</b></span>
        <span>CO <b>{live.carbon_monoxide}</b> µg/m³</span><span>NO₂ <b>{live.nitrogen_dioxide}</b></span><span>Ozone <b>{live.ozone}</b></span>
      </div>}
      <p style={{opacity:.85}}>Source Open-Meteo, fetched at page load. No hardcoded live values.</p>
    </section>
    <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:16,margin:"20px 0"}}>
      {[["Random Forest R²",metrics.regression.RandomForest.R2],["Classification accuracy",(metrics.classification.accuracy*100).toFixed(1)+"%"],
        ["Anomaly episodes",metrics.anomaly.n_anomaly],["Time-split R²",metrics.time_split_regression.R2],
        ["Clean rows",metrics.rows_clean.toLocaleString()],["Health Risk Score",Math.min(10,Math.round(co/1.2))+"/10"]]
        .map(([k,v])=><AnimatedCard key={k} style={card}><div style={{color:"#64748b",fontSize:14}}>{k}</div><div style={{fontSize:34,fontWeight:800,marginTop:8}}>{typeof v==="number"?<CountUp value={v}/>:v}</div></AnimatedCard>)}
    </section>
    <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:16}}>
      <div style={card}><h2>CO category checker</h2>
        <input type="range" min="0" max="12" step="0.1" value={co} onChange={e=>setCo(+e.target.value)} style={{width:"100%"}}/>
        <p style={{fontSize:22}}>{co.toFixed(1)} mg/m³ · <b>{cat}</b></p>
        <p>{cat==="Good"?"Enjoy outdoor activity.":cat==="Moderate"?"Sensitive groups reduce prolonged exertion.":cat==="Poor"?"Wear mask, limit outdoor exercise.":"Avoid outdoor activity."}</p>
      </div>
      <div style={card}><h2>Ask VayuMitra</h2>
        <p>Run, mask, windows, kids outside, model accuracy?</p>
        <div style={{display:"flex",gap:8}}><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Ask about today's air" style={{flex:1,padding:12,borderRadius:12,border:"1px solid #cbd5d1"}}/>
        <button onClick={ask} style={{padding:"12px 18px",borderRadius:12,border:0,background:"#101613",color:"#fff"}}>Ask</button></div>
        {bot && <p><b>VayuMitra:</b> {bot}</p>}
      </div>
    </section>
    <section style={{...card,marginTop:16}}><h2>Four models, one answer</h2>
      <p>Ash regression · Afnan classification · Chiranjeevi anomaly · Dheeraj clustering. Historical UCI model metrics, live city air kept separate.</p>
      <p>Clusters: {metrics.clusters.map(c=>`${c.name} CO ${c.mean_CO}`).join(" · ")}</p>
    </section>
  </main>;
}
