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
    if (!/air|pollution|mask|run|window|kid|outside|model|accuracy|co|pm|health|exercise|play/i.test(q)) {
      setBot("I only answer air quality questions for VayuMitra."); return;
    }
    try {
      const r = await fetch("https://vayumitra-api.onrender.com/chat", {method:"POST",headers:{"Content-Type":"application/json"},
        body: JSON.stringify({question:q, live_context: JSON.stringify(live)})});
      const d = await r.json(); setBot(d.answer || verdict);
    } catch { setBot(verdict); }
  };
  const card = {background:"#fff",border:"1px solid #dadada",borderRadius:16,padding:24};
  const pts = metrics.recent_48h.map((d,i)=>`${i*18},${160-d.actual*18}`).join(" ");
  const pred = metrics.recent_48h.map((d,i)=>`${i*18},${160-d.predicted*18}`).join(" ");
  return <div style={{display:"flex",background:"#f5f5f3"}}>
    <nav aria-label="SideNav" style={{position:"sticky",top:0,height:"100vh",width:210,flexShrink:0,padding:"28px 18px",borderRight:"1px solid #dadada",background:"#fff"}}>
      <b style={{fontSize:20}}>● VayuMitra</b>
      {[["Live","live"],["Overview","overview"],["Chart","chart"],["Models","models"],["Checker","checker"],["Chatbot","chatbot"],["Integration","integration"]].map(([k,id])=>
        <a key={id} href={"#"+id} style={{display:"block",padding:"12px 10px",color:"#080808",textDecoration:"none",borderRadius:10}}>{k}</a>)}
    </nav>
    <main style={{maxWidth:1100,margin:"0 auto",padding:"28px 20px 64px",flex:1,minWidth:0}}>
    <header style={{display:"flex",justifyContent:"space-between",borderBottom:"1px solid #dadada",paddingBottom:16}}>
      <b style={{fontSize:22,letterSpacing:-1}}>● VayuMitra</b><span style={{fontSize:11,letterSpacing:2}}>AIR QUALITY INTELLIGENCE</span>
    </header>
    <section style={{textAlign:"center",padding:"54px 10px"}}>
      <div style={{fontSize:11,letterSpacing:2}}>● PROJECT VAYUMITRA · ML HACKATHON</div>
      <h1 style={{fontSize:"clamp(42px,7vw,84px)",lineHeight:.98,letterSpacing:-3,margin:"16px 0"}}>Smart air pollution<br/>prediction, <GradientText>explained.</GradientText></h1>
      <p style={{color:"#666",maxWidth:640,margin:"auto"}}>Historical UCI Air Quality data (2004–2005), not live local readings. Regression predicts CO, classification bands air quality, anomaly detection flags unusual episodes, clustering groups pollution profiles.</p>
    </section>
    <AnimatedCard style={card}>
      <div style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:12}}>
        <h2 id="live">Live {city[0]} air quality {live ? "LIVE "+live.time.replace("T"," ") : ""}</h2>
        <select value={city[0]} onChange={e=>setCity(cities.find(c=>c[0]===e.target.value))} style={{padding:"10px 14px",borderRadius:999}}>
          {cities.map(c=><option key={c[0]}>{c[0]}</option>)}
        </select>
      </div>
      <h3 style={{fontSize:28}}>{verdict}</h3>
      {live && <p>PM2.5 <b>{live.pm2_5}</b> · PM10 <b>{live.pm10}</b> · CO <b>{live.carbon_monoxide}</b> µg/m³ · NO₂ <b>{live.nitrogen_dioxide}</b> · Ozone <b>{live.ozone}</b></p>}
      <p style={{color:"#666"}}>Source Open-Meteo, fetched at page load. Model metrics below are historical UCI, kept separate.</p>
    </AnimatedCard>
    <section id="overview" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:14,margin:"16px 0"}}>
      {[["Clean rows",metrics.rows_clean],["Random Forest R²",metrics.regression.RandomForest.R2],
        ["MAE mg/m³",metrics.regression.RandomForest.MAE],["Accuracy",(metrics.classification.accuracy*100).toFixed(1)+"%"],
        ["Anomalies",metrics.anomaly.n_anomaly],["Latest category",metrics.latest.category]]
        .map(([k,v])=><AnimatedCard key={k} style={card}><div style={{fontSize:30,fontWeight:800}}>{typeof v==="number"?<CountUp value={v}/>:v}</div><div style={{color:"#666",fontSize:13}}>{k}</div></AnimatedCard>)}
    </section>
    <AnimatedCard style={card}><h2 id="chart">Last 48 hours in dataset: actual vs predicted CO (mg/m³)</h2>
      <svg viewBox="0 0 860 180" style={{width:"100%"}}><polyline points={pts} fill="none" stroke="#080808" strokeWidth="2"/><polyline points={pred} fill="none" stroke="#e53935" strokeWidth="2"/></svg>
      <p><span>actual</span> · <span style={{color:"#e53935"}}>predicted</span></p>
    </AnimatedCard>
    <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:16,margin:"16px 0"}}>
      <AnimatedCard style={card}><h2 id="models">Ash · Pollutant Prediction</h2>
        <p>Linear R² {metrics.regression.LinearRegression.R2} · Random Forest R² {metrics.regression.RandomForest.R2}, MAE {metrics.regression.RandomForest.MAE}</p>
        <h3>Top drivers</h3>{Object.entries(metrics.feature_importance).slice(0,5).map(([k,v])=><p key={k}>{k} {(v*100).toFixed(1)}%</p>)}
      </AnimatedCard>
      <AnimatedCard style={card}><h2>Afnan · Air-Quality Classification</h2>
        <p>Accuracy {(metrics.classification.accuracy*100).toFixed(1)}%, macro F1 {metrics.classification.macro_f1}</p>
        {Object.entries(metrics.classification.class_counts).map(([k,v])=><p key={k}>{k}: {v}</p>)}
      </AnimatedCard>
      <AnimatedCard style={card}><h2>Chiranjeevi · Anomaly Detection</h2>
        <p>Isolation Forest flagged {metrics.anomaly.n_anomaly}. Anomaly mean CO {metrics.anomaly.mean_co_anomaly} vs normal {metrics.anomaly.mean_co_normal} mg/m³.</p>
      </AnimatedCard>
      <AnimatedCard style={card}><h2>Dheeraj · Pollution-Pattern Clustering</h2>
        {metrics.clusters.map(c=><p key={c.name}>{c.name}: {c.rows} rows, mean CO {c.mean_CO}</p>)}
      </AnimatedCard>
    </section>
    <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:16}}>
      <AnimatedCard style={card}><h2 id="checker">Try it: CO category checker</h2>
        <input type="range" min="0" max="12" step="0.1" value={co} onChange={e=>setCo(+e.target.value)} style={{width:"100%",accentColor:"#e53935"}}/>
        <p>{co.toFixed(1)} mg/m³ · <b style={{color:"#e53935"}}>{cat}</b> · Health Risk {Math.min(10,Math.round(co/1.2))}/10</p>
        <p>Time-split validation R² {metrics.time_split_regression.R2}, MAE {metrics.time_split_regression.MAE}</p>
      </AnimatedCard>
      <AnimatedCard style={card}><h2 id="chatbot">Ask VayuMitra</h2>
        <p>Run, mask, windows, kids outside, model accuracy?</p>
        <div style={{display:"flex",gap:8}}><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Ask about today's air" style={{flex:1,padding:12,borderRadius:12,border:"1px solid #dadada"}}/>
        <button onClick={ask} style={{padding:"12px 18px",borderRadius:12,border:0,background:"#080808",color:"#fff"}}>Ask</button></div>
        {bot && <p><b>VayuMitra:</b> {bot}</p>}
      </AnimatedCard>
    </section>
    <AnimatedCard style={{...card,marginTop:16}}><h2>What should I do now?</h2><p>{verdict}</p>
      <p>No ML knowledge needed. Morning run, kids playing outside, opening windows, travelling, check verdict first.</p></AnimatedCard>
    <AnimatedCard style={{...card,marginTop:16}}><h2 id="integration">All Members · Dashboard Integration</h2>
      <p>Ash prediction · Afnan classification · Chiranjeevi anomaly · Dheeraj clustering. Four models integrated, one plain answer.</p>
      <p>Health advisory: {cat==="Good"?"Enjoy outdoor activity.":cat==="Moderate"?"Sensitive groups reduce prolonged exertion.":cat==="Poor"?"Wear mask, limit outdoor exercise.":"Avoid outdoor activity."}</p>
    </AnimatedCard>
    <AnimatedCard style={{...card,marginTop:16}}><h2>Confusion matrix + EDA</h2>
      <pre style={{overflowX:"auto"}}>{JSON.stringify(metrics.classification.confusion_matrix)}</pre>
      <p>Clean rows from raw after removing -200 markers. Severe category rare, honest limit.</p>
    </AnimatedCard>
  </main></div>;
}
