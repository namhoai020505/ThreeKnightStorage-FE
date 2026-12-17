import appConfig from "../config/appConfig";

function getApiOrigin() {
  const base = String(appConfig.api.baseUrl || "").trim();
  return base.replace(/\/api\/?$/i, "").replace(/\/+$/, "");
}

/**
 * Resolves a media URL returned by BE (e.g. "/uploads/media/...") into a safe browser URL
 * targeting the API origin so images render properly in cross-origin deployments (Vercel -> Render).
 */
export function resolveMediaUrl(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^\/images\//i.test(trimmed)) return trimmed;
  if (/^\/(?!\/)/.test(trimmed)) {
    const origin = getApiOrigin();
    return origin ? `${origin}${trimmed}` : trimmed;
  }
  return null;
}

/**
 * Collects unique, safe media URLs from one or more sources (preserving server-relative values for persistence).
 */
export function collectUniqueMediaUrls(...lists) {
  const seen = new Set();
  const result = [];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const raw of list) {
      const value = typeof raw === "string" ? raw.trim() : "";
      if (!value || !resolveMediaUrl(value)) continue;
      const key = value.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(value);
    }
  }
  return result;
}
