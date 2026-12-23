const configuredBase = process.env.NEXT_PUBLIC_VAYUMITRA_API_URL;

export const backendApiBase = (configuredBase || "http://127.0.0.1:8000").replace(/\/$/, "");

export async function backendRequest(path, options = {}) {
  const response = await fetch(`${backendApiBase}${path}`, options);
  let payload;
  try { payload = await response.json(); } catch { payload = null; }
  if (!response.ok) {
    const message = typeof payload?.detail === "string" ? payload.detail : `Request failed (${response.status}).`;
    throw new Error(message);
  }
  return payload;
}
