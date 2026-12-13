/**
 * Pure shift time & roster UTC helpers.
 * Staff shifts store wall-clock hours in Date.UTC (+00:00) so formatting must
 * extract UTC / ISO wall-clock HH:mm without applying a local +7 offset twice.
 */

export function formatLocalDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function extractWallClockTime(isoString) {
  if (!isoString) return "";
  const match = /T(\d{2}:\d{2})/.exec(String(isoString));
  if (match) return match[1];
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-GB", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatShiftWindow(startsAt, endsAt) {
  if (!startsAt || !endsAt) return "";
  const s = extractWallClockTime(startsAt);
  const e = extractWallClockTime(endsAt);
  return s && e ? `${s} – ${e}` : "";
}

export function formatShiftName(name, isVi = true) {
  if (!name) return isVi ? "Ca trực" : "Shift";
  const lower = String(name).trim().toLowerCase();
  if (isVi) {
    if (lower === "morning shift" || lower === "morning") return "Ca sáng";
    if (lower === "afternoon shift" || lower === "afternoon") return "Ca chiều";
    if (lower === "night shift" || lower === "night" || lower === "evening shift") return "Ca tối / đêm";
    if (lower.includes("full-day") || lower.includes("full day")) return "Ca cả ngày";
  } else {
    if (lower === "ca sáng") return "Morning Shift";
    if (lower === "ca chiều") return "Afternoon Shift";
    if (lower === "ca tối" || lower === "ca đêm" || lower === "ca tối / đêm") return "Night Shift";
  }
  return name;
}

/**
 * Buffered UTC range for weekly getShiftRoster queries so Sunday Afternoon
 * (EndsAt 22:00Z) and overnight Sunday Night / 24h shifts (EndsAt Monday UTC)
 * are never clipped by BE `EndsAt <= toDate`.
 */
export function buildRosterUtcFetchRange(mondayKey, sundayKey) {
  const [my, mm, md] = String(mondayKey).split("-").map(Number);
  const [sy, sm, sd] = String(sundayKey).split("-").map(Number);
  const fromDate = new Date(Date.UTC(my, mm - 1, md - 1, 0, 0, 0)).toISOString();
  const toDate = new Date(Date.UTC(sy, sm - 1, sd + 2, 0, 0, 0)).toISOString();
  return { fromDate, toDate };
}

export function getPresetUtcIntervalMs(dayKey, preset) {
  const [year, month, day] = String(dayKey).split("-").map(Number);
  const startHour = preset?.startHour ?? 6;
  const endHour = preset?.endHour ?? 14;
  const startDate = new Date(Date.UTC(year, month - 1, day, startHour, 0, 0));
  const endDate = new Date(Date.UTC(year, month - 1, day, endHour % 24, 0, 0));
  if (endHour >= 24) {
    endDate.setUTCDate(endDate.getUTCDate() + Math.floor(endHour / 24));
  }
  return {
    startDate,
    endDate,
    startsAtMs: startDate.getTime(),
    endsAtMs: endDate.getTime(),
  };
}

export function intervalsOverlap(aStartMs, aEndMs, bStartMs, bEndMs) {
  if (
    !Number.isFinite(aStartMs) ||
    !Number.isFinite(aEndMs) ||
    !Number.isFinite(bStartMs) ||
    !Number.isFinite(bEndMs)
  ) {
    return false;
  }
  return aStartMs < bEndMs && aEndMs > bStartMs;
}
