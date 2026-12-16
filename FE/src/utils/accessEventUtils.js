export const ACCESS_RESULT_OPTIONS = ["", "granted", "denied", "error"];

export const DEFAULT_ACCESS_PAGE_SIZE = 20;
export const CLIENT_SEARCH_PAGE_SIZE = 100;

/**
 * Normalize backend AccessEvent.Result values into canonical UI buckets.
 * Backend stores: "granted" | "denied" | "error" (legacy data may include "success" | "failed").
 */
export function normalizeAccessResultKey(raw) {
  const key = String(raw || "").trim().toLowerCase();
  if (key === "granted" || key === "success") return "granted";
  if (key === "denied") return "denied";
  if (key === "error" || key === "failed") return "error";
  return key;
}

/**
 * Normalize a storage unit code for resilient lookup ("a 103", "a103", "A-103" -> "A103").
 */
export function normalizeUnitCodeForMatch(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[\s_-]+/g, "");
}

/**
 * Extract numeric storage unit ID across StaffUnitGridDto / generic unit objects.
 */
export function extractUnitId(unit) {
  const raw = unit?.unitId ?? unit?.storageUnitId ?? unit?.id;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

/**
 * Normalize and sort facility units so occupied units and alphabetical unit codes are easy to scan.
 */
export function normalizeFacilityUnits(units = []) {
  if (!Array.isArray(units)) return [];
  const seen = new Set();
  const normalized = [];

  for (const unit of units) {
    const id = extractUnitId(unit);
    const code = String(unit?.unitCode || unit?.code || "").trim();
    if (!id || !code || seen.has(id)) continue;
    seen.add(id);
    normalized.push({
      id,
      unitCode: code,
      normalizedCode: normalizeUnitCodeForMatch(code),
      status: String(unit?.physicalStatus || unit?.status || "").trim().toLowerCase(),
      customerName: String(unit?.customerName || "").trim(),
      agreementNo: String(unit?.currentAgreementNo || unit?.agreementNo || "").trim(),
      floorLabel: String(unit?.floorLabel || "").trim(),
      zoneLabel: String(unit?.zoneLabel || "").trim(),
    });
  }

  return normalized.sort((a, b) =>
    a.unitCode.localeCompare(b.unitCode, undefined, { numeric: true, sensitivity: "base" })
  );
}

/**
 * Match a search string against facility units so exact unit-code lookups can hit BE `unitId`
 * directly across all pages while partial searches suggest quick-pick unit chips.
 */
export function resolveUnitSearch(rawQuery, units = []) {
  const trimmed = String(rawQuery || "").trim();
  const normalizedUnits = normalizeFacilityUnits(units);

  if (!trimmed) {
    return {
      query: "",
      exactUnit: null,
      matchedUnits: normalizedUnits,
    };
  }

  const lower = trimmed.toLowerCase();
  const compact = normalizeUnitCodeForMatch(trimmed);

  // 1. Exact unit code match (case/hyphen-insensitive, e.g. "a103" -> "A-103")
  const exactByCode = normalizedUnits.find(
    (u) => u.unitCode.toLowerCase() === lower || (compact.length >= 2 && u.normalizedCode === compact)
  );
  if (exactByCode) {
    return {
      query: trimmed,
      exactUnit: exactByCode,
      matchedUnits: [exactByCode],
    };
  }

  // 2. Partial matches across unitCode, agreementNo, and customerName
  const matchedUnits = normalizedUnits.filter(
    (u) =>
      u.unitCode.toLowerCase().includes(lower) ||
      (compact.length >= 2 && u.normalizedCode.includes(compact)) ||
      (u.agreementNo && u.agreementNo.toLowerCase().includes(lower)) ||
      (u.customerName && u.customerName.toLowerCase().includes(lower))
  );

  // If the query specifically matches a single unit's code and has digits (e.g. "103" -> only A-103),
  // resolve it as exactUnit so server-side pagination covers full history.
  const codeMatches = matchedUnits.filter(
    (u) =>
      u.unitCode.toLowerCase().includes(lower) ||
      (compact.length >= 2 && u.normalizedCode.includes(compact))
  );
  const singleCodeMatch =
    /\d/.test(trimmed) && codeMatches.length === 1 ? codeMatches[0] : null;

  return {
    query: trimmed,
    exactUnit: singleCodeMatch,
    matchedUnits,
  };
}

/**
 * Convert a local YYYY-MM-DD input date to an ISO timestamp boundary for BE `from`/`to` params.
 */
export function buildDateBoundaryIso(dateStr, boundary = "start") {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || "").trim());
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d =
    boundary === "end"
      ? new Date(year, month, day, 23, 59, 59, 999)
      : new Date(year, month, day, 0, 0, 0, 0);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString();
}

/**
 * Build query params for GET /api/v1/staff/access-events.
 */
export function buildAccessEventsQueryParams({
  facilityId,
  selectedUnitId,
  resolvedUnitId,
  result,
  dateFrom,
  dateTo,
  page = 1,
  pageSize = DEFAULT_ACCESS_PAGE_SIZE,
  hasUnresolvedTextFilter = false,
} = {}) {
  const effectiveUnitId = Number(selectedUnitId || resolvedUnitId || 0);
  const effectivePageSize = hasUnresolvedTextFilter
    ? CLIENT_SEARCH_PAGE_SIZE
    : pageSize;
  const effectivePage = hasUnresolvedTextFilter ? 1 : Math.max(1, Number(page) || 1);

  const params = {
    page: effectivePage,
    pageSize: effectivePageSize,
  };

  const facNum = Number(facilityId);
  if (Number.isSafeInteger(facNum) && facNum > 0) {
    params.facilityId = facNum;
  }
  if (Number.isSafeInteger(effectiveUnitId) && effectiveUnitId > 0) {
    params.unitId = effectiveUnitId;
  }
  if (result) {
    params.result = String(result).trim().toLowerCase();
  }
  const fromIso = buildDateBoundaryIso(dateFrom, "start");
  if (fromIso) params.from = fromIso;

  const toIso = buildDateBoundaryIso(dateTo, "end");
  if (toIso) params.to = toIso;

  return params;
}

/**
 * Client-side secondary filter for partial unit codes, agreement numbers, customer names, or reasons.
 * Skipped when BE already filtered strictly by the matched unitId.
 */
export function filterAccessEventsLocally(events = [], { query = "", serverFilteredByUnit = false } = {}) {
  if (!Array.isArray(events)) return [];
  const trimmed = String(query || "").trim();
  if (!trimmed || serverFilteredByUnit) return events;

  const lower = trimmed.toLowerCase();
  const compact = normalizeUnitCodeForMatch(trimmed);

  return events.filter((ev) => {
    const unitCode = String(ev?.unitCode || "");
    const agreementNo = String(ev?.agreementNo || "");
    const actorName = String(ev?.actorName || "");
    const accessPointName = String(ev?.accessPointName || "");
    const reason = String(ev?.reason || "");

    return (
      unitCode.toLowerCase().includes(lower) ||
      (compact.length >= 2 && normalizeUnitCodeForMatch(unitCode).includes(compact)) ||
      agreementNo.toLowerCase().includes(lower) ||
      actorName.toLowerCase().includes(lower) ||
      accessPointName.toLowerCase().includes(lower) ||
      reason.toLowerCase().includes(lower)
    );
  });
}

/**
 * Compute quick operational summary metrics for the currently displayed access log set.
 */
export function summarizeAccessEvents(events = []) {
  const list = Array.isArray(events) ? events : [];
  let granted = 0;
  let denied = 0;
  let error = 0;
  const units = new Set();

  for (const ev of list) {
    const key = normalizeAccessResultKey(ev?.result);
    if (key === "granted") granted += 1;
    else if (key === "denied") denied += 1;
    else if (key === "error") error += 1;
    if (ev?.unitCode) units.add(ev.unitCode);
  }

  return {
    total: list.length,
    granted,
    denied,
    error,
    uniqueUnits: units.size,
  };
}

/**
 * Format local YYYY-MM-DD date string for date input presets.
 */
export function toLocalDateInputValue(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Build CSV headers & rows for exporting customer access history at the counter.
 */
export function buildAccessEventsCsvData(events = [], { isVi = true, formatDateTime, formatResultLabel } = {}) {
  const headers = isVi
    ? ["Thời gian", "Ô kho", "Mã hợp đồng", "Điểm truy cập", "Người thực hiện", "Kết quả", "Lý do"]
    : ["Time", "Unit", "Agreement No", "Access Point", "Actor", "Result", "Reason"];

  const rows = (Array.isArray(events) ? events : []).map((ev) => [
    formatDateTime ? formatDateTime(ev?.occurredAt, isVi) : ev?.occurredAt || "",
    ev?.unitCode || "—",
    ev?.agreementNo || "—",
    ev?.accessPointName || "—",
    ev?.actorName || "—",
    formatResultLabel ? formatResultLabel(ev?.result) : ev?.result || "—",
    ev?.reason || "—",
  ]);

  return { headers, rows };
}
