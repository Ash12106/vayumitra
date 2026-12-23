export default function GradientText({ children }) {
  return <span style={{background:"linear-gradient(90deg,#0f766e,#22c55e,#0ea5e9)",WebkitBackgroundClip:"text",color:"transparent"}}>{children}</span>;
}
