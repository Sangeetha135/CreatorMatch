/**
 * Build absolute URL for backend static files (e.g. /uploads/contracts/*.pdf).
 * Matches axios default baseURL in axiosConfig (same host/port as API).
 */
export function apiAssetUrl(path) {
  if (!path || typeof path !== "string") return "";
  if (path.startsWith("http") || path.startsWith("blob:")) return path;
  const base = (process.env.REACT_APP_API_URL || "http://localhost:5000").replace(
    /\/$/,
    ""
  );
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
