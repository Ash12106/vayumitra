"use client";
import { useEffect, useState } from "react";
export default function CountUp({ value, suffix = "" }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const tick = t => { const p = Math.min(1, (t - start) / 900); setN(value * p); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, [value]);
  return <>{Number.isInteger(value) ? Math.round(n).toLocaleString() : n.toFixed(4)}{suffix}</>;
}
