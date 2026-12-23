"use client";
import { useRef, useState } from "react";
export default function AnimatedCard({ children, style }) {
  const ref = useRef(null);
  const [pos, setPos] = useState({ x: 50, y: 50 });
  return <div ref={ref} onMouseMove={e => {
      const r = ref.current.getBoundingClientRect();
      setPos({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
    }} style={{ position:"relative", overflow:"hidden", transition:"transform .25s ease, box-shadow .25s ease", ...style }}
    onMouseEnter={e=>e.currentTarget.style.transform="translateY(-4px)"}
    onMouseLeave={e=>e.currentTarget.style.transform="none"}>
    <div style={{position:"absolute",inset:0,pointerEvents:"none",
      background:`radial-gradient(circle at ${pos.x}% ${pos.y}%, rgba(15,118,110,.18), transparent 55%)`}}/>
    <div style={{position:"relative"}}>{children}</div>
  </div>;
}
