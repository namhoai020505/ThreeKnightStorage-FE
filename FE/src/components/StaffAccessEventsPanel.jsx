import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Download,
  Maximize2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Warehouse,
  X,
  XCircle,
} from "lucide-react";
import SelectDropdown from "@/components/ui/select-dropdown";
import staffRentalApi from "../services/api/staffRentalApi";
import staffFacilityService from "../api/staffFacilityService";
import { useLanguage } from "../context/LanguageContext";
import { downloadCsvFile } from "../utils/csvExport";
import {
  ACCESS_RESULT_OPTIONS,
  DEFAULT_ACCESS_PAGE_SIZE,
  buildAccessEventsCsvData,
  buildAccessEventsQueryParams,
  filterAccessEventsLocally,
  normalizeAccessResultKey,
  normalizeFacilityUnits,
  resolveUnitSearch,
  summarizeAccessEvents,
  toLocalDateInputValue,
} from "../utils/accessEventUtils";

const RESULT_META = {
  granted: {
    badge:
      "border border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
    Icon: CheckCircle2,
  },
  denied: {
    badge:
      "border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300",
    Icon: ShieldAlert,
  },
  error: {
    badge:
      "border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300",
    Icon: XCircle,
  },
};

const EMPTY_FILTERS = Object.freeze({
  unitQuery: "",
  selectedUnitId: "",
  result: "",
  dateFrom: "",
  dateTo: "",
});

function formatDateTime(value, isVi) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(isVi ? "vi-VN" : "en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

function getDateRangePreset(days) {
  const today = new Date();
  const to = toLocalDateInputValue(today);
  if (days === 0) return { dateFrom: to, dateTo: to };
  const start = new Date(today);
  start.setDate(today.getDate() - (days - 1));
  return { dateFrom: toLocalDateInputValue(start), dateTo: to };
}

export default function StaffAccessEventsPanel({
  facilityId = "",
  facilityName = "",
  units: externalUnits = [],
}) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = useCallback((vi, en) => (isVi ? vi : en), [isVi]);

  const baseId = useId();
  const searchInputId = `${baseId}-unit-search`;
  const unitDatalistId = `${baseId}-unit-options`;
  const unitSelectId = `${baseId}-unit-select`;
  const resultSelectId = `${baseId}-result-select`;
  const dateFromId = `${baseId}-date-from`;
  const dateToId = `${baseId}-date-to`;
  const headingId = `${baseId}-heading`;
  const expandedHeadingId = `${baseId}-expanded-heading`;

  const formatResultLabel = useCallback(
    (value) => {
      const normalized = normalizeAccessResultKey(value);
      switch (normalized) {
        case "granted":
          return t("staff.access_result_granted", tr("Cho phép", "Granted"));
        case "denied":
          return t("staff.access_result_denied", tr("Từ chối", "Denied"));
        case "error":
          return t("staff.access_result_error", tr("Lỗi hệ thống", "System Error"));
        default:
          return value || "—";
      }
    },
    [t, tr]
  );

  // Fallback unit loader when component is rendered standalone without units prop
  const [fetchedUnits, setFetchedUnits] = useState([]);
  useEffect(() => {
    if (Array.isArray(externalUnits) && externalUnits.length > 0) return undefined;
    const facNum = Number(facilityId);
    if (!Number.isSafeInteger(facNum) || facNum <= 0) return undefined;
    let active = true;
    staffFacilityService
      .getUnits(facNum)
      .then((list) => {
        if (active && Array.isArray(list)) setFetchedUnits(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [facilityId, externalUnits]);

  const normalizedUnits = useMemo(
    () => normalizeFacilityUnits(externalUnits?.length ? externalUnits : fetchedUnits),
    [externalUnits, fetchedUnits]
  );

  // Draft form controls vs. applied search criteria
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [applied, setApplied] = useState(EMPTY_FILTERS);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const [rawEvents, setRawEvents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const requestId = useRef(0);
  const expandedDialogRef = useRef(null);

  // Reset filters cleanly if staff switches facility
  useEffect(() => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  }, [facilityId]);

  // Manage native <dialog> showModal / close lifecycle
  useEffect(() => {
    const dialog = expandedDialogRef.current;
    if (!dialog) return;
    if (isExpanded && !dialog.open) {
      dialog.showModal();
    } else if (!isExpanded && dialog.open) {
      dialog.close();
    }
  }, [isExpanded]);

  const draftUnitResolution = useMemo(
    () => resolveUnitSearch(draft.unitQuery, normalizedUnits),
    [draft.unitQuery, normalizedUnits]
  );

  const appliedUnitResolution = useMemo(
    () => resolveUnitSearch(applied.unitQuery, normalizedUnits),
    [applied.unitQuery, normalizedUnits]
  );

  const activeUnitRecord = useMemo(() => {
    const targetId = Number(applied.selectedUnitId || appliedUnitResolution.exactUnit?.id || 0);
    if (!targetId) return null;
    return normalizedUnits.find((u) => u.id === targetId) || null;
  }, [applied.selectedUnitId, appliedUnitResolution.exactUnit, normalizedUnits]);

  const serverFilteredByUnit = Boolean(
    applied.selectedUnitId || appliedUnitResolution.exactUnit?.id
  );
  const hasUnresolvedTextFilter = Boolean(applied.unitQuery.trim()) && !serverFilteredByUnit;

  const hasPendingChanges =
    draft.unitQuery.trim() !== applied.unitQuery.trim() ||
    String(draft.selectedUnitId) !== String(applied.selectedUnitId) ||
    draft.result !== applied.result ||
    draft.dateFrom !== applied.dateFrom ||
    draft.dateTo !== applied.dateTo;

  const hasActiveFilters = Boolean(
    applied.unitQuery.trim() ||
      applied.selectedUnitId ||
      applied.result ||
      applied.dateFrom ||
      applied.dateTo
  );

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const params = buildAccessEventsQueryParams({
        facilityId,
        selectedUnitId: applied.selectedUnitId,
        resolvedUnitId: appliedUnitResolution.exactUnit?.id,
        result: applied.result,
        dateFrom: applied.dateFrom,
        dateTo: applied.dateTo,
        page,
        pageSize: DEFAULT_ACCESS_PAGE_SIZE,
        hasUnresolvedTextFilter,
      });

      const data = await staffRentalApi.getAccessEvents(params);
      if (currentRequest !== requestId.current) return;

      const items = Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data)
        ? data
        : [];
      setRawEvents(items);
      setTotalPages(Number(data?.totalPages) || 0);
      setTotalCount(Number(data?.totalCount) || items.length);
    } catch (err) {
      if (currentRequest !== requestId.current) return;
      setRawEvents([]);
      setTotalPages(0);
      setTotalCount(0);
      setError(
        err?.message ||
          t("staff.access_load_error", tr("Không thể tải nhật ký ra vào.", "Unable to load access events."))
      );
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [
    facilityId,
    applied.selectedUnitId,
    appliedUnitResolution.exactUnit?.id,
    applied.result,
    applied.dateFrom,
    applied.dateTo,
    page,
    hasUnresolvedTextFilter,
    t,
    tr,
  ]);

  useEffect(() => {
    load();
    return () => {
      requestId.current++;
    };
  }, [load]);

  const visibleEvents = useMemo(
    () =>
      filterAccessEventsLocally(rawEvents, {
        query: applied.unitQuery,
        serverFilteredByUnit,
      }),
    [rawEvents, applied.unitQuery, serverFilteredByUnit]
  );

  const metrics = useMemo(() => summarizeAccessEvents(visibleEvents), [visibleEvents]);

  // Quick unit chips: prioritize matched units while typing, else units seen in logs / occupied units
  const quickPickUnits = useMemo(() => {
    if (draft.unitQuery.trim() && draftUnitResolution.matchedUnits.length > 0) {
      return draftUnitResolution.matchedUnits.slice(0, 8);
    }
    const occupied = normalizedUnits.filter(
      (u) => u.status === "occupied" || u.status === "rented" || Boolean(u.customerName)
    );
    const pool = occupied.length > 0 ? occupied : normalizedUnits;
    return pool.slice(0, 8);
  }, [draft.unitQuery, draftUnitResolution.matchedUnits, normalizedUnits]);

  const applyFilters = (nextFilters, announcement = "") => {
    setDraft(nextFilters);
    setApplied(nextFilters);
    setPage(1);
    if (announcement) {
      setStatusMessage(announcement);
    }
  };

  const handleFormSubmit = (event) => {
    event.preventDefault();
    const trimmedQuery = draft.unitQuery.trim();
    const matched = resolveUnitSearch(trimmedQuery, normalizedUnits);
    const nextFilters = {
      ...draft,
      unitQuery: trimmedQuery,
      selectedUnitId: draft.selectedUnitId || (matched.exactUnit ? String(matched.exactUnit.id) : ""),
    };
    applyFilters(
      nextFilters,
      nextFilters.selectedUnitId && matched.exactUnit
        ? tr(
            `Đang tra cứu lịch sử ra vào của ô kho ${matched.exactUnit.unitCode}.`,
            `Filtering access history for unit ${matched.exactUnit.unitCode}.`
          )
        : trimmedQuery
        ? tr(
            `Đang lọc nhật ký theo từ khóa "${trimmedQuery}".`,
            `Filtering access logs by "${trimmedQuery}".`
          )
        : tr("Đã cập nhật bộ lọc nhật ký ra vào.", "Access log filters updated.")
    );
  };

  const handleQuickSelectUnit = (unit) => {
    if (!unit) return;
    const isSame = String(applied.selectedUnitId) === String(unit.id);
    if (isSame) {
      const cleared = { ...draft, unitQuery: "", selectedUnitId: "" };
      applyFilters(cleared, tr("Đã bỏ lọc theo ô kho.", "Cleared storage unit filter."));
      return;
    }
    const nextFilters = {
      ...draft,
      unitQuery: unit.unitCode,
      selectedUnitId: String(unit.id),
    };
    applyFilters(
      nextFilters,
      tr(
        `Đang xem lịch sử ra vào của ô kho ${unit.unitCode}.`,
        `Viewing access history for unit ${unit.unitCode}.`
      )
    );
  };

  const handleClickEventUnit = (ev) => {
    const unitCode = String(ev?.unitCode || "").trim();
    const unitId = Number(ev?.storageUnitId || 0);
    if (!unitCode && !unitId) return;
    const nextFilters = {
      ...applied,
      unitQuery: unitCode || applied.unitQuery,
      selectedUnitId: unitId > 0 ? String(unitId) : "",
    };
    applyFilters(
      nextFilters,
      tr(
        `Đã lọc nhanh lịch sử của ô kho ${unitCode || `#${unitId}`}.`,
        `Filtered access history for unit ${unitCode || `#${unitId}`}.`
      )
    );
  };

  const handleDatePreset = (days) => {
    if (days === null) {
      const next = { ...draft, dateFrom: "", dateTo: "" };
      applyFilters(next, tr("Đã chọn tất cả thời gian.", "Showing all dates."));
      return;
    }
    const range = getDateRangePreset(days);
    const next = { ...draft, ...range };
    applyFilters(
      next,
      days === 0
        ? tr("Đang xem nhật ký hôm nay.", "Showing today's access logs.")
        : tr(`Đang xem nhật ký ${days} ngày gần nhất.`, `Showing access logs for the last ${days} days.`)
    );
  };

  const handleResetAll = () => {
    applyFilters(EMPTY_FILTERS, tr("Đã đặt lại toàn bộ bộ lọc nhật ký.", "All access log filters reset."));
  };

  const handleExportCsv = () => {
    if (visibleEvents.length === 0) return;
    const { headers, rows } = buildAccessEventsCsvData(visibleEvents, {
      isVi,
      formatDateTime,
      formatResultLabel,
    });
    const unitSuffix = activeUnitRecord?.unitCode
      ? `-${activeUnitRecord.unitCode}`
      : applied.unitQuery.trim()
      ? `-${applied.unitQuery.trim().replace(/[^a-zA-Z0-9_-]+/g, "_")}`
      : "";
    const todayTag = toLocalDateInputValue(new Date());
    downloadCsvFile(`access-log${unitSuffix}-${todayTag}.csv`, headers, rows);
    setStatusMessage(
      tr(
        `Đã xuất ${visibleEvents.length} bản ghi nhật ký ra vào ra tệp CSV.`,
        `Exported ${visibleEvents.length} access log records to CSV.`
      )
    );
  };

  const todayStr = toLocalDateInputValue(new Date());
  const sevenDayRange = getDateRangePreset(7);
  const thirtyDayRange = getDateRangePreset(30);
  const isTodayActive = applied.dateFrom === todayStr && applied.dateTo === todayStr;
  const is7dActive =
    applied.dateFrom === sevenDayRange.dateFrom && applied.dateTo === sevenDayRange.dateTo;
  const is30dActive =
    applied.dateFrom === thirtyDayRange.dateFrom && applied.dateTo === thirtyDayRange.dateTo;
  const isAllDatesActive = !applied.dateFrom && !applied.dateTo;

  const tableColumnVars = useMemo(
    () => ({
      "--col-time": `"${t("table.time", tr("Thời gian", "Time"))}"`,
      "--col-access-point": `"${t("table.access_point", tr("Điểm truy cập", "Access Point"))}"`,
      "--col-actor": `"${t("table.actor", tr("Người thực hiện", "Actor"))}"`,
      "--col-result": `"${t("table.result", tr("Kết quả", "Result"))}"`,
      "--col-reason": `"${t("table.reason", tr("Lý do", "Reason"))}"`,
    }),
    [t, tr]
  );

  const renderEventsTable = (captionId, compactMode = true) => (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className={`tk-access-table-region overflow-auto rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
        compactMode ? "max-h-[min(540px,72vh)]" : "max-h-[min(64vh,640px)]"
      }`}
    >
      <table className="tk-access-table w-full text-left text-xs" style={tableColumnVars}>
        <caption className="sr-only">
          {t("staff.access_events", tr("Nhật ký ra vào", "Access Logs"))}
          {activeUnitRecord ? ` — ${activeUnitRecord.unitCode}` : ""}
        </caption>
        <thead>
          <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
            <th scope="col" className="py-2.5 pl-3.5 pr-3 whitespace-nowrap">
              {t("table.unit", tr("Ô kho", "Unit"))}
            </th>
            <th scope="col" className="py-2.5 pr-3 whitespace-nowrap">
              {t("table.time", tr("Thời gian", "Time"))}
            </th>
            <th scope="col" className="py-2.5 pr-3 whitespace-nowrap">
              {t("table.access_point", tr("Điểm truy cập", "Access Point"))}
            </th>
            <th scope="col" className="py-2.5 pr-3 whitespace-nowrap">
              {t("table.actor", tr("Người thực hiện", "Actor"))}
            </th>
            <th scope="col" className="py-2.5 pr-3 whitespace-nowrap">
              {t("table.result", tr("Kết quả", "Result"))}
            </th>
            <th scope="col" className="py-2.5 pr-3.5 whitespace-nowrap">
              {t("table.reason", tr("Lý do", "Reason"))}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800/80">
          {visibleEvents.map((ev) => {
            const resultKey = normalizeAccessResultKey(ev.result);
            const meta = RESULT_META[resultKey] || {
              badge:
                "border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-700 dark:text-zinc-300",
              Icon: ShieldAlert,
            };
            const StatusIcon = meta.Icon;

            return (
              <tr
                key={ev.id}
                className="align-top transition-colors hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70"
              >
                <th scope="row" className="py-3 pl-3.5 pr-3 font-normal text-left">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      {ev.unitCode ? (
                        <button
                          type="button"
                          onClick={() => handleClickEventUnit(ev)}
                          title={tr(
                            `Lọc toàn bộ nhật ký của ô kho ${ev.unitCode}`,
                            `Filter all logs for unit ${ev.unitCode}`
                          )}
                          className="inline-flex items-center gap-1 rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-1.5 py-0.5 font-mono tabular-nums text-xs font-bold text-zinc-950 dark:text-zinc-100 hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:border-[#3B82F6] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
                        >
                          <Warehouse className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{ev.unitCode}</span>
                        </button>
                      ) : (
                        <span className="font-mono tabular-nums font-semibold text-zinc-500 dark:text-zinc-400">
                          —
                        </span>
                      )}
                      {ev.agreementNo && (
                        <span className="mt-1 block font-mono tabular-nums text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                          {ev.agreementNo}
                        </span>
                      )}
                    </div>

                    {/* Stacked-card status pill mirrors result next to the sticky unit header on narrow containers */}
                    <span
                      className={`tk-card-header-badge inline-flex items-center gap-1 whitespace-nowrap rounded-sm px-2 py-0.5 text-[11px] font-bold ${meta.badge}`}
                    >
                      <StatusIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{formatResultLabel(ev.result)}</span>
                    </span>
                  </div>
                </th>

                <td className="py-3 pr-3 whitespace-nowrap font-mono tabular-nums text-[11px] text-zinc-700 dark:text-zinc-300">
                  {formatDateTime(ev.occurredAt, isVi)}
                </td>

                <td className="py-3 pr-3 text-zinc-800 dark:text-zinc-200 font-medium">
                  {ev.accessPointName || "—"}
                </td>

                <td className="py-3 pr-3 text-zinc-800 dark:text-zinc-200 font-semibold">
                  {ev.actorName || "—"}
                </td>

                <td className="py-3 pr-3 tk-table-result-cell">
                  <span
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-sm px-2 py-0.5 text-[11px] font-bold ${meta.badge}`}
                  >
                    <StatusIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{formatResultLabel(ev.result)}</span>
                  </span>
                </td>

                <td className="py-3 pr-3.5 text-zinc-600 dark:text-zinc-400 break-words leading-relaxed">
                  {ev.reason || "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderPagination = () =>
    !hasUnresolvedTextFilter && totalPages > 1 ? (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400">
          {tr(
            `Trang ${page} / ${totalPages} · Tổng ${totalCount} lượt`,
            `Page ${page} / ${totalPages} · ${totalCount} total`
          )}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={loading || page <= 1}
            aria-label={tr("Trang trước", "Previous page")}
            className="h-9 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-3 font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
          >
            ‹ {tr("Trước", "Prev")}
          </button>
          <span className="font-mono tabular-nums px-2 text-zinc-600 dark:text-zinc-400">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            disabled={loading || page >= totalPages}
            aria-label={tr("Trang sau", "Next page")}
            className="h-9 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-3 font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
          >
            {tr("Sau", "Next")} ›
          </button>
        </div>
      </div>
    ) : null;

  return (
    <section className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4 space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
        <div className="min-w-0">
          <h2
            id={headingId}
            className="font-display text-sm font-bold uppercase tracking-wider text-zinc-950 dark:text-zinc-100"
          >
            {t("staff.access_events", tr("Nhật ký ra vào", "Access Logs"))}
          </h2>
          <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
            {t(
              "staff.access_events_subtitle",
              tr(
                "Tra cứu nhanh theo mã ô kho, mã hợp đồng hoặc tên khách khi khách cần kiểm tra lịch sử ra vào.",
                "Search by unit code, agreement number, or customer name to verify customer access history."
              )
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || visibleEvents.length === 0}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-[#18181B] dark:hover:border-zinc-500 transition-colors disabled:opacity-45 cursor-pointer"
            title={tr("Xuất bảng lịch sử ra vào (CSV)", "Export access log (CSV)")}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tr("Xuất CSV", "Export CSV")}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            disabled={loading && visibleEvents.length === 0}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:border-[#3B82F6] dark:hover:text-[#60A5FA] transition-colors disabled:opacity-45 cursor-pointer"
            title={tr("Mở rộng bảng toàn màn hình để đối soát với khách", "Expand full-width table")}
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tr("Mở rộng", "Expand")}</span>
          </button>

          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            <span>{loading ? tr("Đang tải...", "Loading...") : tr("Làm mới", "Refresh")}</span>
          </button>
        </div>
      </div>

      {/* Semantic Search & Filter Form */}
      <search aria-label={tr("Tra cứu nhật ký ra vào theo ô kho", "Search access logs by storage unit")}>
        <form
          method="GET"
          action="/staff-dashboard"
          onSubmit={handleFormSubmit}
          aria-labelledby={headingId}
          className="rounded-lg border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-3 space-y-3"
        >
          {/* Primary Row: Unit Code Search Input + Submit CTA */}
          <div className="space-y-1.5">
            <label
              htmlFor={searchInputId}
              className="block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400"
            >
              {t(
                "staff.access_search_unit_label",
                tr("Tìm theo mã ô kho, mã hợp đồng hoặc tên khách", "Search by unit code, agreement, or customer")
              )}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
                  aria-hidden="true"
                />
                <input
                  id={searchInputId}
                  name="unitQuery"
                  type="search"
                  list={unitDatalistId}
                  value={draft.unitQuery}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    const resolved = resolveUnitSearch(nextVal, normalizedUnits);
                    setDraft((prev) => ({
                      ...prev,
                      unitQuery: nextVal,
                      selectedUnitId:
                        resolved.exactUnit && nextVal.trim() ? String(resolved.exactUnit.id) : "",
                    }));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.nativeEvent?.isComposing) {
                      e.preventDefault();
                    }
                  }}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                  placeholder={t(
                    "staff.access_search_unit_placeholder",
                    tr("VD: A-103, B-101, AGR-HCM-... hoặc tên khách...", "e.g., A-103, B-101, AGR-HCM-... or customer name")
                  )}
                  className="h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] pl-9 pr-8 font-mono text-xs text-zinc-950 dark:text-zinc-100 placeholder:font-sans placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                />
                {draft.unitQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...draft, unitQuery: "", selectedUnitId: "" };
                      setDraft(next);
                      if (applied.unitQuery || applied.selectedUnitId) {
                        applyFilters(next, tr("Đã xóa từ khóa tìm kiếm ô kho.", "Cleared unit search."));
                      }
                    }}
                    aria-label={tr("Xóa từ khóa tìm kiếm", "Clear search query")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                <datalist id={unitDatalistId}>
                  {normalizedUnits.map((u) => (
                    <option
                      key={u.id}
                      value={u.unitCode}
                      label={u.customerName ? `${u.unitCode} — ${u.customerName}` : u.unitCode}
                    />
                  ))}
                </datalist>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="submit"
                  className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 text-xs font-bold text-white transition-colors cursor-pointer"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("staff.access_search_btn", tr("Tra cứu", "Search"))}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  aria-expanded={showAdvanced}
                  className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    showAdvanced || applied.result || applied.dateFrom || applied.dateTo
                      ? "border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6] dark:bg-[#2563EB]/20 dark:text-[#93C5FD]"
                      : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tr("Bộ lọc", "Filters")}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Quick-Pick Storage Unit Chips */}
          {quickPickUnits.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mr-0.5">
                {draft.unitQuery.trim()
                  ? tr("Ô kho khớp:", "Matching units:")
                  : tr("Chọn nhanh ô kho:", "Quick units:")}
              </span>
              {quickPickUnits.map((unit) => {
                const isSelected = String(applied.selectedUnitId) === String(unit.id);
                return (
                  <button
                    key={unit.id}
                    type="button"
                    onClick={() => handleQuickSelectUnit(unit)}
                    aria-pressed={isSelected}
                    title={
                      unit.customerName
                        ? `${unit.unitCode} — ${unit.customerName}`
                        : unit.unitCode
                    }
                    className={`inline-flex items-center gap-1 rounded-sm border px-2 py-1 font-mono tabular-nums text-[11px] font-bold transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#2563EB] bg-[#2563EB] text-white"
                        : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-800 dark:text-zinc-200 hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:border-[#3B82F6] dark:hover:text-[#60A5FA]"
                    }`}
                  >
                    <span>{unit.unitCode}</span>
                    {unit.customerName && (
                      <span
                        className={`font-sans text-[10px] font-medium max-w-[96px] truncate ${
                          isSelected ? "text-blue-100" : "text-zinc-500 dark:text-zinc-400"
                        }`}
                      >
                        · {unit.customerName}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Secondary / Advanced Filters (Unit Dropdown, Result, Date Range) */}
          {showAdvanced && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t border-[#E4E6EC] dark:border-zinc-800">
              <div>
                <label
                  htmlFor={unitSelectId}
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400"
                >
                  {tr("Chọn ô kho trong cơ sở", "Select facility unit")}
                </label>
                <SelectDropdown
                  id={unitSelectId}
                  name="selectedUnitId"
                  value={draft.selectedUnitId}
                  onChange={(e) => {
                    const nextId = String(e.target.value || "");
                    const matched = normalizedUnits.find((u) => String(u.id) === nextId);
                    setDraft((prev) => ({
                      ...prev,
                      selectedUnitId: nextId,
                      unitQuery: matched ? matched.unitCode : "",
                    }));
                  }}
                  triggerClassName="!h-10 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-xs !text-zinc-950 dark:!text-zinc-100"
                >
                  <option value="">{tr("Tất cả ô kho", "All storage units")}</option>
                  {normalizedUnits.map((u) => (
                    <option key={u.id} value={String(u.id)}>
                      {u.customerName ? `${u.unitCode} — ${u.customerName}` : u.unitCode}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              <div>
                <label
                  htmlFor={resultSelectId}
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400"
                >
                  {t("staff.access_result", tr("Kết quả", "Result"))}
                </label>
                <SelectDropdown
                  id={resultSelectId}
                  name="result"
                  value={draft.result}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, result: String(e.target.value || "") }))
                  }
                  triggerClassName="!h-10 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-xs !text-zinc-950 dark:!text-zinc-100"
                >
                  {ACCESS_RESULT_OPTIONS.map((option) => (
                    <option key={option || "all"} value={option}>
                      {option ? formatResultLabel(option) : t("common.all", tr("Tất cả", "All"))}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              <div>
                <label
                  htmlFor={dateFromId}
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400"
                >
                  {tr("Từ ngày", "From date")}
                </label>
                <input
                  id={dateFromId}
                  name="dateFrom"
                  type="date"
                  value={draft.dateFrom}
                  max={draft.dateTo || undefined}
                  onChange={(e) => setDraft((prev) => ({ ...prev, dateFrom: e.target.value }))}
                  className="h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 font-mono tabular-nums text-xs text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                />
              </div>

              <div>
                <label
                  htmlFor={dateToId}
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400"
                >
                  {tr("Đến ngày", "To date")}
                </label>
                <input
                  id={dateToId}
                  name="dateTo"
                  type="date"
                  value={draft.dateTo}
                  min={draft.dateFrom || undefined}
                  onChange={(e) => setDraft((prev) => ({ ...prev, dateTo: e.target.value }))}
                  className="h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 font-mono tabular-nums text-xs text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
                />
              </div>

              {/* Quick Date Range Presets */}
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                  {[
                    { key: "today", days: 0, active: isTodayActive, label: tr("Hôm nay", "Today") },
                    { key: "7d", days: 7, active: is7dActive, label: tr("7 ngày", "7 days") },
                    { key: "30d", days: 30, active: is30dActive, label: tr("30 ngày", "30 days") },
                    { key: "all", days: null, active: isAllDatesActive, label: tr("Tất cả", "All time") },
                  ].map((preset) => (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => handleDatePreset(preset.days)}
                      className={`rounded-sm border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        preset.active
                          ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                          : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {(hasActiveFilters || hasPendingChanges) && (
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>{tr("Đặt lại bộ lọc", "Reset filters")}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {hasPendingChanges && (
            <div className="flex items-center justify-between gap-2 rounded-md border border-[#BFDBFE] dark:border-[#3B82F6]/40 bg-[#EFF6FF] dark:bg-[#2563EB]/15 px-3 py-1.5 text-[11px] text-[#1D4ED8] dark:text-[#93C5FD]">
              <span>
                {tr(
                  "Bộ lọc vừa thay đổi — bấm \"Tra cứu\" (hoặc Enter) để áp dụng.",
                  "Filter selections changed — press \"Search\" (or Enter) to apply."
                )}
              </span>
            </div>
          )}
        </form>
      </search>

      {/* Active Customer Unit Lookup Context Strip */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#BFDBFE] dark:border-[#3B82F6]/35 bg-[#EFF6FF]/75 dark:bg-[#2563EB]/10 px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 text-zinc-800 dark:text-zinc-200">
            <Warehouse className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
            {activeUnitRecord ? (
              <span>
                {tr("Lịch sử ra vào ô kho", "Unit access history")}{" "}
                <strong className="font-mono tabular-nums text-zinc-950 dark:text-white">
                  {activeUnitRecord.unitCode}
                </strong>
                {activeUnitRecord.customerName && (
                  <>
                    {" · "}
                    <span className="font-semibold">{activeUnitRecord.customerName}</span>
                  </>
                )}
                {activeUnitRecord.agreementNo && (
                  <>
                    {" · "}
                    <span className="font-mono tabular-nums text-[11px] text-zinc-600 dark:text-zinc-400">
                      {activeUnitRecord.agreementNo}
                    </span>
                  </>
                )}
              </span>
            ) : (
              <span>
                {tr("Đang áp dụng bộ lọc tra cứu", "Active lookup filter")}
                {applied.unitQuery.trim() && (
                  <>
                    {": "}
                    <strong className="font-mono text-zinc-950 dark:text-white">
                      {applied.unitQuery.trim()}
                    </strong>
                  </>
                )}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex items-center gap-1 rounded-sm border border-[#BFDBFE] dark:border-[#3B82F6]/40 bg-white dark:bg-[#121216] px-2 py-0.5 text-[11px] font-bold text-[#1D4ED8] dark:text-[#93C5FD] hover:bg-[#EFF6FF] dark:hover:bg-[#18181B] cursor-pointer"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            <span>{tr("Xóa lọc", "Clear")}</span>
          </button>
        </div>
      )}

      {/* Compact Telemetry Summary Strip */}
      {!error && (
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] px-2.5 py-2">
            <span className="block font-mono tabular-nums text-sm font-extrabold text-zinc-950 dark:text-zinc-100">
              {loading ? "..." : hasUnresolvedTextFilter ? metrics.total : totalCount}
            </span>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {tr("Tổng lượt", "Total")}
            </span>
          </div>
          <div className="rounded-md border border-[#A7F3D0] dark:border-emerald-900/70 bg-[#ECFDF5] dark:bg-emerald-950/35 px-2.5 py-2">
            <span className="block font-mono tabular-nums text-sm font-extrabold text-[#047857] dark:text-emerald-300">
              {loading ? "..." : metrics.granted}
            </span>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#047857] dark:text-emerald-400">
              {tr("Cho phép", "Granted")}
            </span>
          </div>
          <div className="rounded-md border border-[#FDE68A] dark:border-amber-900/70 bg-[#FFFBEB] dark:bg-amber-950/35 px-2.5 py-2">
            <span className="block font-mono tabular-nums text-sm font-extrabold text-[#B45309] dark:text-amber-300">
              {loading ? "..." : metrics.denied + metrics.error}
            </span>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#B45309] dark:text-amber-400">
              {tr("Từ chối / Lỗi", "Denied / Error")}
            </span>
          </div>
        </div>
      )}

      {/* Accessible status announcements */}
      <div role="status" aria-live="polite" className="sr-only">
        {statusMessage}
      </div>

      {loading && (
        <p role="status" className="py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
          {t("common.loading", tr("Đang tải nhật ký ra vào...", "Loading access events..."))}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-md border border-[#FECACA] dark:border-rose-900/60 bg-[#FEF2F2] dark:bg-rose-950/30 p-3 text-xs font-medium text-[#DC2626] dark:text-rose-300"
        >
          {error}
        </p>
      )}

      {!loading && !error && visibleEvents.length === 0 && (
        <div className="rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-6 text-center space-y-2">
          <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            {hasActiveFilters
              ? tr(
                  "Không tìm thấy lượt ra vào nào khớp với ô kho hoặc bộ lọc đã chọn.",
                  "No access events found matching the selected storage unit or filters."
                )
              : t("common.no_data", tr("Chưa có dữ liệu nhật ký ra vào.", "No access logs recorded yet."))}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetAll}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-[#2563EB] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tr("Xem lại tất cả nhật ký", "Show all access logs")}</span>
            </button>
          )}
        </div>
      )}

      {!loading && !error && visibleEvents.length > 0 && (
        <>
          {renderEventsTable(headingId, true)}
          {renderPagination()}
        </>
      )}

      {/* Full-Width Expanded Table Dialog for Counter Verification with Customers */}
      <dialog
        ref={expandedDialogRef}
        aria-labelledby={expandedHeadingId}
        onClose={() => setIsExpanded(false)}
        onClick={(e) => {
          if (e.target === expandedDialogRef.current) {
            setIsExpanded(false);
          }
        }}
        className="tk-access-dialog m-auto w-[min(1120px,96vw)] max-h-[90vh] rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-0 text-zinc-950 dark:text-zinc-100 shadow-2xl"
      >
        <div className="flex flex-col max-h-[90vh]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 px-5 py-3.5">
            <div className="min-w-0">
              <h3
                id={expandedHeadingId}
                className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100"
              >
                {t("staff.access_events", tr("Nhật ký ra vào", "Access Logs"))}
                {activeUnitRecord ? ` — ${tr("Ô kho", "Unit")} ${activeUnitRecord.unitCode}` : ""}
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {facilityName ? `${facilityName} · ` : ""}
                {tr(
                  `Hiển thị ${visibleEvents.length} bản ghi`,
                  `Showing ${visibleEvents.length} records`
                )}
                {activeUnitRecord?.customerName ? ` · ${activeUnitRecord.customerName}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={visibleEvents.length === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-3 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-[#18181B] dark:hover:border-zinc-500 disabled:opacity-45 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tr("Xuất CSV", "Export CSV")}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded(false)}
                aria-label={tr("Đóng bảng mở rộng", "Close expanded view")}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="p-5 overflow-y-auto flex-1">
            {visibleEvents.length > 0 ? (
              <>
                {renderEventsTable(expandedHeadingId, false)}
                {renderPagination()}
              </>
            ) : (
              <p className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {tr("Không có dữ liệu phù hợp.", "No matching access records.")}
              </p>
            )}
          </div>
        </div>
      </dialog>
    </section>
  );
}
