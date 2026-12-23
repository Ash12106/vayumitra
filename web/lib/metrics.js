import metrics from "../app/metrics.json";

export { metrics };

export const categoryBands = Object.entries(metrics.classification.thresholds_mg_m3).map(([name, expression]) => {
  const limits = (String(expression).match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(Number.isFinite);
  return { name, expression, limit: String(expression).trim().startsWith(">") ? Infinity : Math.max(...limits) };
});

export function categoryFor(value) {
  if (!Number.isFinite(value) || value < 0) return "Unavailable";
  return categoryBands.find(band => value <= band.limit)?.name || categoryBands.at(-1)?.name || "Unavailable";
}

export function formatMetric(value, digits = 2) {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString(undefined, { maximumFractionDigits: digits }) : "—";
}
