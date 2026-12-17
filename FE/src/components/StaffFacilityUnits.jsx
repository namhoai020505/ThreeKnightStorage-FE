import { useLanguage } from "../context/LanguageContext";
import { useEffect, useMemo, useRef, useState } from "react";
import staffFacilityService from "../api/staffFacilityService";
import StaffUnitStatus from "./StaffUnitStatus";
import {
  STAFF_UNIT_STATUS_META,
  filterStaffUnits,
  getStaffUnitStatusMeta,
  normalizeStaffUnitRecord,
  normalizeStaffUnitStatus,
  summarizeStaffUnitStatuses,
} from "../utils/staffUnitStatusUtils";

function compactUnitType(unitTypeName) {
  const name = String(unitTypeName || "").toLowerCase();
  const area = String(unitTypeName || "").match(/\d+(?:[.,]\d+)?\s*m[²2]?/i)?.[0]?.replace("m2", "m²") || "";
  const size = name.includes("extra large") ? "XL" : name.includes("large") ? "L" : name.includes("medium") ? "M" : name.includes("small") ? "S" : name.includes("mini") ? "MN" : "ST";
  const condition = name.includes("seafood") || name.includes("freeze") || name.includes("cold") ? "C" : name.includes("warm") || name.includes("heat") ? "W" : name.includes("climate") ? "CL" : "D";
  return [size, condition, area].filter(Boolean).join(" · ");
}

const CORE_FILTER_KEYS = [
  "available",
  "occupied",
  "reserved",
  "pending_inspection",
  "cleaning",
  "maintenance",
];

export default function StaffFacilityUnits({
  initialFacilityId = "1",
  initialFilter = "all",
  onUnitStatusChanged,
}) {
  const { t, translateStatus, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [facilityId, setFacilityId] = useState(String(initialFacilityId || "1"));
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [activeFilter, setActiveFilter] = useState(initialFilter || "all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedUnitId, setExpandedUnitId] = useState(null);

  const requestId = useRef(0);

  useEffect(() => {
    if (initialFilter) {
      setActiveFilter(initialFilter);
    }
  }, [initialFilter]);

  const counts = useMemo(() => summarizeStaffUnitStatuses(units), [units]);

  const filterKeys = useMemo(() => {
    const keys = [...CORE_FILTER_KEYS];
    if (counts.out_of_service > 0 || activeFilter === "out_of_service") {
      keys.push("out_of_service");
    }
    return keys;
  }, [counts.out_of_service, activeFilter]);

  const loadUnits = async (id = Number(facilityId), clear = true) => {
    if (!Number.isInteger(id) || id <= 0) {
      setError(tr("Mã cơ sở không hợp lệ.", "Invalid facility ID."));
      return;
    }

    const currentRequest = ++requestId.current;
    setLoading(true);
    setSearched(true);
    setError("");
    if (clear) setUnits([]);

    try {
      const data = await staffFacilityService.getUnits(id);
      if (currentRequest === requestId.current) {
        setUnits((Array.isArray(data) ? data : []).map(normalizeStaffUnitRecord));
      }
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err.message || tr("Không thể tải danh sách ô kho của cơ sở.", "Unable to load facility units."));
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (initialFacilityId) {
      setFacilityId(String(initialFacilityId));
      loadUnits(Number(initialFacilityId));
    }
  }, [initialFacilityId]);

  const filteredUnits = useMemo(
    () => filterStaffUnits(units, activeFilter, searchQuery),
    [units, activeFilter, searchQuery]
  );

  return (
    <section className="mt-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4">
      {/* Thanh công cụ lọc và tìm kiếm */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E6EC] dark:border-zinc-800">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setActiveFilter("all")}
            className={`h-8 px-2.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
              activeFilter === "all"
                ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                : "bg-[#F4F5F8] dark:bg-[#121216] text-zinc-600 dark:text-zinc-400 border border-[#E4E6EC] dark:border-zinc-800 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
            }`}
          >
            {t("common.all", "Tất cả")} (<span className="font-mono tabular-nums">{counts.total}</span>)
          </button>

          {filterKeys.map((statusKey) => {
            const meta = STAFF_UNIT_STATUS_META[statusKey];
            if (!meta) return null;
            const isActive = activeFilter === statusKey;
            const labelText = t(meta.i18nKey, isVi ? meta.vi : meta.en);
            return (
              <button
                key={statusKey}
                type="button"
                onClick={() => setActiveFilter(statusKey)}
                className={`h-8 px-2.5 rounded-md text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isActive ? meta.filterActive : meta.filterIdle
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isActive ? "bg-current" : meta.dot}`} />
                <span>{labelText}</span>
                <span>
                  (<span className="font-mono tabular-nums">{counts[statusKey] || 0}</span>)
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-2.5 top-2 text-[15px] text-zinc-400">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("staff.search_unit_placeholder", "Tìm mã kho, tên khách...")}
              className="h-9 w-40 sm:w-52 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] pl-8 pr-2.5 text-xs text-zinc-950 dark:text-zinc-100 placeholder-zinc-400 outline-none focus:border-[#2563EB] focus:bg-white dark:focus:bg-[#18181B]"
            />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => loadUnits(Number(facilityId), false)}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
            title={t("common.refresh", "Làm mới danh sách")}
          >
            <span className={`material-symbols-outlined text-[16px] ${loading ? "animate-spin" : ""}`}>
              sync
            </span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="my-3 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {loading && units.length === 0 && (
        <div className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">{t("common.loading", "Đang tải...")}</div>
      )}

      {!loading && !error && searched && filteredUnits.length === 0 && (
        <div className="my-4 rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
          {t("common.no_data", "Không tìm thấy ô kho nào phù hợp.")}
        </div>
      )}

      {filteredUnits.length > 0 && (
        <div className="mt-3 space-y-3">
          <div className="overflow-hidden rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216]">
            <div className="grid grid-cols-[68px_minmax(0,1fr)_110px_68px] gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] px-3 py-2 text-[10px] font-extrabold uppercase tracking-wide text-zinc-500 dark:text-zinc-400 sm:grid-cols-[76px_minmax(0,1.1fr)_118px_minmax(0,1fr)_84px]">
              <span>{t("common.unit", "Ô kho")}</span>
              <span>{t("table.type", "Loại kho")}</span>
              <span>{t("common.status", "Trạng thái")}</span>
              <span className="hidden sm:block">{t("common.customer_upper", "KHÁCH HÀNG")}</span>
              <span className="text-right">{t("common.manage_upper", "THAO TÁC")}</span>
            </div>

            <div className="max-h-[440px] divide-y divide-[#E4E6EC] dark:divide-zinc-800 overflow-y-auto">
              {filteredUnits.map((unit) => {
                const canonicalStatus = normalizeStaffUnitStatus(unit);
                const statusMeta = getStaffUnitStatusMeta(canonicalStatus);
                const statusLabel =
                  (translateStatus && canonicalStatus !== "unknown" && translateStatus(canonicalStatus)) ||
                  (isVi ? statusMeta.vi : statusMeta.en);
                const expanded = expandedUnitId === unit.unitId;
                return (
                  <div key={unit.unitId} className="grid grid-cols-[68px_minmax(0,1fr)_110px_68px] items-center gap-2 px-3 py-2.5 text-xs transition-colors hover:bg-[#F4F5F8] dark:hover:bg-[#18181B] sm:grid-cols-[76px_minmax(0,1.1fr)_118px_minmax(0,1fr)_84px]">
                    <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{unit.unitCode || `#${unit.unitId}`}</span>
                    <span className="truncate text-zinc-600 dark:text-zinc-400" title={unit.unitTypeName}>{compactUnitType(unit.unitTypeName)}</span>
                    <span className={`inline-flex w-fit max-w-full items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-bold ${statusMeta.badge}`}>
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusMeta.dot}`} />
                      <span className="truncate">{statusLabel}</span>
                    </span>
                    <span className="hidden truncate text-zinc-600 dark:text-zinc-400 sm:block" title={unit.customerName || ""}>{unit.customerName || "—"}</span>
                    <button
                      type="button"
                      onClick={() => setExpandedUnitId(expanded ? null : unit.unitId)}
                      className={`h-8 justify-self-end whitespace-nowrap rounded-md border px-2.5 text-[11px] font-bold transition-colors cursor-pointer ${
                        expanded
                          ? "border-[#2563EB] bg-[#2563EB] text-white"
                          : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                      }`}
                    >
                      {expanded ? t("common.close", "Đóng") : t("common.detail", "Chi tiết")}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Module mở rộng điều phối trạng thái ô kho khi được chọn */}
          {expandedUnitId && (() => {
            const unit = units.find((u) => u.unitId === expandedUnitId);
            if (!unit) return null;
            return (
              <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4 animate-in fade-in">
                <div className="flex items-center justify-between pb-3 border-b border-[#E4E6EC] dark:border-zinc-800 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-sm text-zinc-950 dark:text-zinc-100">
                      {lang === "vi" ? "Quản lý ô kho" : "Manage Unit"} <span className="font-mono tabular-nums">{unit.unitCode || `#${unit.unitId}`}</span>
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      ({unit.unitTypeName || (lang === "vi" ? "Ô kho tiêu chuẩn" : "Standard Unit")})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedUnitId(null)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]">close</span>
                    <span>{lang === "vi" ? "Đóng" : "Close"}</span>
                  </button>
                </div>
                <div>
                  <div className="bg-[#F4F5F8] dark:bg-[#18181B] p-4 rounded-md border border-[#E4E6EC] dark:border-zinc-800">
                    <h4 className="font-display text-xs font-bold text-zinc-950 dark:text-zinc-100 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-zinc-950 dark:text-zinc-100">
                        tune
                      </span>
                      <span>{lang === "vi" ? "Điều phối trạng thái kho" : "Manage Unit Physical Status"}</span>
                    </h4>
                    <StaffUnitStatus
                      unit={{ ...unit, facilityId: unit.facilityId || facilityId }}
                      onUpdated={(updated) => {
                        const normalized = normalizeStaffUnitRecord(updated);
                        setUnits((current) =>
                          current.map((entry) =>
                            entry.unitId === normalized.unitId ? normalized : entry
                          )
                        );
                        onUnitStatusChanged?.(normalized);
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </section>
  );
}
