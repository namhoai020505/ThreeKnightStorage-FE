/**
 * Canonical storage-unit physical status helpers for Staff operations.
 * Mirrors Backend StorageUnitStatusConstants (`available`, `occupied`, `reserved`,
 * `pending_inspection`, `cleaning`, `maintenance`, `out_of_service`) and normalizes
 * `physicalStatus` (v1 StaffUnitGridDto) alongside legacy `status` aliases.
 */

const STATUS_ALIASES = {
  available: "available",
  vacant: "available",
  occupied: "occupied",
  rented: "occupied",
  in_use: "occupied",
  reserved: "reserved",
  pending: "reserved",
  pending_inspection: "pending_inspection",
  under_inspection: "pending_inspection",
  cleaning: "cleaning",
  maintenance: "maintenance",
  under_maintenance: "maintenance",
  damaged: "maintenance",
  out_of_service: "out_of_service",
};

export const STAFF_UNIT_STATUS_ORDER = [
  "available",
  "occupied",
  "reserved",
  "pending_inspection",
  "cleaning",
  "maintenance",
  "out_of_service",
];

export const STAFF_UNIT_STATUS_META = {
  available: {
    key: "available",
    i18nKey: "status.available",
    vi: "Sẵn sàng",
    en: "Available",
    badge:
      "border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300",
    dot: "bg-emerald-500",
    filterActive: "bg-[#047857] text-white border-[#047857]",
    filterIdle:
      "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-900",
  },
  occupied: {
    key: "occupied",
    i18nKey: "status.occupied",
    vi: "Đang thuê",
    en: "Occupied",
    badge:
      "border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300",
    dot: "bg-indigo-500",
    filterActive: "bg-indigo-600 text-white border-indigo-600",
    filterIdle:
      "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-900",
  },
  reserved: {
    key: "reserved",
    i18nKey: "status.reserved",
    vi: "Đã giữ chỗ",
    en: "Reserved",
    badge:
      "border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300",
    dot: "bg-amber-500",
    filterActive: "bg-amber-600 text-white border-amber-600",
    filterIdle:
      "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 border border-amber-200 dark:border-amber-900",
  },
  pending_inspection: {
    key: "pending_inspection",
    i18nKey: "status.pending_inspection",
    vi: "Chờ kiểm tra",
    en: "Pending Inspection",
    badge:
      "border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300",
    dot: "bg-sky-500",
    filterActive: "bg-sky-600 text-white border-sky-600",
    filterIdle:
      "bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-950/70 border border-sky-200 dark:border-sky-900",
  },
  cleaning: {
    key: "cleaning",
    i18nKey: "status.cleaning",
    vi: "Vệ sinh",
    en: "Cleaning",
    badge:
      "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-700 dark:text-zinc-300",
    dot: "bg-zinc-500",
    filterActive: "bg-zinc-800 text-white border-zinc-800 dark:bg-zinc-200 dark:text-zinc-950 dark:border-zinc-200",
    filterIdle:
      "bg-[#F4F5F8] dark:bg-[#121216] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 border border-[#D4D7DF] dark:border-zinc-700",
  },
  maintenance: {
    key: "maintenance",
    i18nKey: "status.maintenance",
    vi: "Bảo trì",
    en: "Maintenance",
    badge:
      "border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300",
    dot: "bg-rose-500",
    filterActive: "bg-rose-600 text-white border-rose-600",
    filterIdle:
      "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-rose-200 dark:border-rose-900",
  },
  out_of_service: {
    key: "out_of_service",
    i18nKey: "status.out_of_service",
    vi: "Ngừng hoạt động",
    en: "Out of Service",
    badge:
      "border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300",
    dot: "bg-zinc-600",
    filterActive: "bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-950",
    filterIdle:
      "bg-zinc-100 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-300 dark:border-zinc-700",
  },
};

export function normalizeStaffUnitStatus(unitOrStatus) {
  const raw =
    unitOrStatus && typeof unitOrStatus === "object"
      ? unitOrStatus.physicalStatus ?? unitOrStatus.PhysicalStatus ?? unitOrStatus.status ?? unitOrStatus.Status
      : unitOrStatus;

  const cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, "_");

  if (!cleaned) return "unknown";
  return STATUS_ALIASES[cleaned] || cleaned;
}

export function normalizeStaffUnitRecord(unit) {
  if (!unit || typeof unit !== "object") return unit;
  const canonical = normalizeStaffUnitStatus(unit);
  return {
    ...unit,
    physicalStatus: unit.physicalStatus || unit.PhysicalStatus || (canonical !== "unknown" ? canonical : ""),
    status: canonical !== "unknown" ? canonical : unit.status || "",
  };
}

export function getStaffUnitStatusMeta(unitOrStatus) {
  const canonical = normalizeStaffUnitStatus(unitOrStatus);
  return (
    STAFF_UNIT_STATUS_META[canonical] || {
      key: canonical,
      i18nKey: `status.${canonical}`,
      vi: canonical === "unknown" ? "Chưa xác định" : canonical.replace(/_/g, " "),
      en: canonical === "unknown" ? "Unknown" : canonical.replace(/_/g, " "),
      badge:
        "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-700 dark:text-zinc-300",
      dot: "bg-zinc-400",
      filterActive: "bg-zinc-800 text-white",
      filterIdle:
        "bg-[#F4F5F8] dark:bg-[#121216] text-zinc-700 dark:text-zinc-300 border border-[#D4D7DF] dark:border-zinc-700",
    }
  );
}

export function summarizeStaffUnitStatuses(units = []) {
  const counts = {
    total: 0,
    available: 0,
    occupied: 0,
    reserved: 0,
    pending_inspection: 0,
    cleaning: 0,
    maintenance: 0,
    out_of_service: 0,
    other: 0,
  };

  for (const unit of Array.isArray(units) ? units : []) {
    counts.total += 1;
    const status = normalizeStaffUnitStatus(unit);
    if (Object.prototype.hasOwnProperty.call(counts, status)) {
      counts[status] += 1;
    } else {
      counts.other += 1;
    }
  }

  counts.occupancyRate = counts.total > 0 ? Math.round((counts.occupied / counts.total) * 100) : 0;
  return counts;
}

export function filterStaffUnits(units = [], activeFilter = "all", searchQuery = "") {
  const normalizedFilter = activeFilter === "all" ? "all" : normalizeStaffUnitStatus(activeFilter);
  const query = String(searchQuery || "").trim().toLowerCase();

  return (Array.isArray(units) ? units : []).filter((unit) => {
    const status = normalizeStaffUnitStatus(unit);
    if (normalizedFilter !== "all" && status !== normalizedFilter) {
      return false;
    }
    if (!query) return true;
    return (
      String(unit.unitCode || "").toLowerCase().includes(query) ||
      String(unit.unitTypeName || "").toLowerCase().includes(query) ||
      String(unit.customerName || "").toLowerCase().includes(query) ||
      String(unit.currentAgreementNo || "").toLowerCase().includes(query) ||
      String(unit.floorLabel || "").toLowerCase().includes(query) ||
      String(unit.zoneLabel || "").toLowerCase().includes(query)
    );
  });
}
