import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Clock,
  Globe,
  RefreshCw,
  Users,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { useLanguage } from "../context/LanguageContext";

function getResultFilters(isVi) {
  return [
    {
      value: "granted_and_denied",
      label: isVi ? "Mặc định (Được cấp + Từ chối)" : "Default (Granted + Denied)",
    },
    { value: "granted", label: isVi ? "Chỉ được cấp (Granted)" : "Granted only" },
    { value: "denied", label: isVi ? "Chỉ bị từ chối (Denied)" : "Denied only" },
    { value: "error", label: isVi ? "Chỉ lỗi (Error)" : "Error only" },
  ];
}

function getRangePresets(isVi) {
  return [
    { days: 7, label: isVi ? "7 ngày" : "7 days" },
    { days: 30, label: isVi ? "30 ngày" : "30 days" },
    { days: 90, label: isVi ? "90 ngày" : "90 days" },
  ];
}

function toDateInputValue(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildPresetRange(days) {
  const to = new Date();
  const from = new Date(to.getTime() - days * 86400000);
  return {
    fromDate: toDateInputValue(from),
    toDate: toDateInputValue(to),
  };
}

export default function PeakAccessHoursPanel({
  mode = "manager", // "operations" | "manager"
  defaultFacilityId,
  collapsible = false,
  defaultExpanded = true,
  showShiftCta = true,
  title,
}) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = useCallback((vi, en) => (isVi ? vi : en), [isVi]);

  const navigate = useNavigate();
  const { facilities, facilityId: contextFacilityId, setFacilityId } = useManagerFacility();

  const resolvedTitle =
    title ||
    tr(
      "Thống kê giờ cao điểm & Đối chiếu nhân sự trực",
      "Peak Access Hours & Staffing Coverage"
    );

  const resultFilters = useMemo(() => getResultFilters(isVi), [isVi]);
  const rangePresets = useMemo(() => getRangePresets(isVi), [isVi]);

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [chartMode, setChartMode] = useState("access"); // "access" | "counter"

  const initialPreset = useMemo(() => buildPresetRange(30), []);
  const [selectedPresetDays, setSelectedPresetDays] = useState(30);
  const [fromDate, setFromDate] = useState(initialPreset.fromDate);
  const [toDate, setToDate] = useState(initialPreset.toDate);
  const [resultFilter, setResultFilter] = useState("granted_and_denied");

  // Facility selection: Operations defaults to "" (system-wide); Manager defaults to active facility
  const [selectedFacilityId, setSelectedFacilityId] = useState(() => {
    if (defaultFacilityId !== undefined) return defaultFacilityId ? String(defaultFacilityId) : "";
    return mode === "operations" ? "" : contextFacilityId ? String(contextFacilityId) : "";
  });

  // Sync manager defaultFacilityId when switching facility via FacilitySwitcher
  useEffect(() => {
    if (mode === "manager" && defaultFacilityId !== undefined) {
      setSelectedFacilityId(defaultFacilityId ? String(defaultFacilityId) : "");
    }
  }, [mode, defaultFacilityId]);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ctaWarning, setCtaWarning] = useState("");

  const loadAnalytics = useCallback(async () => {
    if (!expanded) return;
    if (fromDate && toDate && fromDate >= toDate) {
      setError(
        tr(
          "Thời gian kết thúc (Đến ngày) phải lớn hơn thời gian bắt đầu (Từ ngày).",
          "End date must be later than start date."
        )
      );
      return;
    }

    setLoading(true);
    setError("");
    setCtaWarning("");
    try {
      const params = {
        result: resultFilter,
      };
      if (selectedFacilityId) {
        params.facilityId = Number(selectedFacilityId);
      }
      if (fromDate) {
        params.from = `${fromDate}T00:00:00Z`;
      }
      if (toDate) {
        params.to = `${toDate}T23:59:59Z`;
      }
      const res = await operationsApi.getPeakAccessHours(params);
      setData(res);
    } catch (err) {
      setError(
        err?.message ||
          tr("Không thể tải thống kê giờ cao điểm.", "Failed to load peak access hours analytics.")
      );
    } finally {
      setLoading(false);
    }
  }, [expanded, fromDate, toDate, resultFilter, selectedFacilityId, tr]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleSelectPreset = (days) => {
    const next = buildPresetRange(days);
    setSelectedPresetDays(days);
    setFromDate(next.fromDate);
    setToDate(next.toDate);
  };

  const handleOpenShiftScheduling = () => {
    if (!selectedFacilityId) {
      if (mode === "operations") {
        setCtaWarning(
          tr(
            "Vui lòng chọn 1 cơ sở cụ thể ở bộ lọc trên trước khi chuyển sang bảng phân ca.",
            "Please select a specific facility in the filter above before opening shift scheduling."
          )
        );
        return;
      }
    }
    if (selectedFacilityId) {
      setFacilityId?.(Number(selectedFacilityId));
      navigate(`/manager-shifts?facilityId=${encodeURIComponent(selectedFacilityId)}`);
      return;
    }
    navigate("/manager-shifts");
  };

  const slots = data?.slots || [];
  const showErrorCol = resultFilter === "error";

  const maxBarValue = useMemo(() => {
    if (!slots.length) return 1;
    const vals = slots.map((s) =>
      chartMode === "access"
        ? Number(s.totalEvents || 0)
        : Number(s.checkInCount || 0) + Number(s.checkOutCount || 0)
    );
    return Math.max(...vals, 1);
  }, [slots, chartMode]);

  const timezoneLabel =
    data?.effectiveTimezone === "per_facility"
      ? tr("Theo giờ từng cơ sở (per_facility)", "Per-facility local time (per_facility)")
      : data?.effectiveTimezone || "Asia/Ho_Chi_Minh";

  const understaffedSlots = useMemo(
    () =>
      slots.filter(
        (s) =>
          (Number(s.totalEvents || 0) > 0 ||
            Number(s.checkInCount || 0) > 0 ||
            Number(s.checkOutCount || 0) > 0) &&
          Number(s.shiftAssignmentCount || 0) === 0
      ),
    [slots]
  );

  return (
    <section className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 px-5 py-3.5 bg-[#F4F5F8] dark:bg-[#18181B]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white dark:bg-[#121216] text-zinc-900 dark:text-zinc-100 border border-[#D4D7DF] dark:border-zinc-700">
            <BarChart3 size={18} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100 truncate">
                {resolvedTitle}
              </h2>
              {data?.effectiveTimezone && (
                <span
                  title={
                    data.effectiveTimezone === "per_facility"
                      ? tr(
                          "Mỗi cơ sở được quy đổi theo múi giờ riêng trước khi cộng vào 6 khung 4 giờ.",
                          "Each facility is converted using its own local timezone before aggregating into 6 four-hour windows."
                        )
                      : tr(
                          `Khung giờ được tính theo múi giờ ${data.effectiveTimezone} (không dịch theo múi giờ trình duyệt).`,
                          `Time windows are computed in ${data.effectiveTimezone} (not converted to browser timezone).`
                        )
                  }
                  className="inline-flex items-center gap-1 rounded-sm bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 font-mono tabular-nums text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 whitespace-nowrap"
                >
                  <Globe size={11} />
                  {timezoneLabel}
                </span>
              )}
              {understaffedSlots.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-sm bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 whitespace-nowrap">
                  <AlertTriangle size={11} />
                  {tr(
                    `${understaffedSlots.length} khung giờ thiếu nhân sự`,
                    `${understaffedSlots.length} understaffed ${understaffedSlots.length === 1 ? "window" : "windows"}`
                  )}
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {tr(
                "6 khung 4 giờ chuẩn (00:00–24:00): lưu lượng ra/vào cửa (access_events) & tải bàn giao tại quầy (Check-in / Check-out) so với ca trực thực tế.",
                "6 standard 4-hour windows (00:00–24:00): gate access volume (access_events) & counter handovers (Check-in / Check-out) vs. actual shift coverage."
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {showShiftCta && (
            <button
              type="button"
              onClick={handleOpenShiftScheduling}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3 py-1.5 text-xs font-bold text-white transition cursor-pointer whitespace-nowrap"
            >
              <CalendarClock size={14} />
              <span>{tr("Điều chỉnh phân ca", "Adjust Shifts")}</span>
            </button>
          )}
          {expanded && (
            <button
              type="button"
              onClick={loadAnalytics}
              disabled={loading}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] text-zinc-600 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
              title={tr("Làm mới thống kê", "Refresh analytics")}
              aria-label={tr("Làm mới thống kê", "Refresh analytics")}
            >
              <RefreshCw size={14} className={loading ? "animate-spin text-[#2563EB] dark:text-[#3B82F6]" : ""} />
            </button>
          )}
          {collapsible && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer whitespace-nowrap"
            >
              <span>{expanded ? tr("Thu gọn", "Collapse") : tr("Mở rộng", "Expand")}</span>
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="p-5 space-y-5">
          {/* Filters Bar */}
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5">
            <div className="flex flex-wrap items-end gap-3">
              {/* Facility selector */}
              {(mode === "operations" || facilities.length > 1) && (
                <label className="block">
                  <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                    {tr("Cơ sở", "Facility")}
                  </span>
                  <select
                    value={selectedFacilityId}
                    onChange={(e) => {
                      setCtaWarning("");
                      setSelectedFacilityId(e.target.value);
                    }}
                    className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-2.5 py-1.5 text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                  >
                    <option value="">
                      {mode === "operations"
                        ? tr("Toàn hệ thống (Tất cả cơ sở)", "System-wide (All facilities)")
                        : tr("Tất cả cơ sở của tôi", "All my facilities")}
                    </option>
                    {facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {/* Quick range presets */}
              <div>
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  {tr("Khoảng thời gian", "Date Range")}
                </span>
                <div className="inline-flex rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] p-0.5">
                  {rangePresets.map((p) => (
                    <button
                      key={p.days}
                      type="button"
                      onClick={() => handleSelectPreset(p.days)}
                      className={`rounded-sm px-2.5 py-1 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                        selectedPresetDays === p.days
                          ? "bg-[#18181B] dark:bg-[#2563EB] text-white"
                          : "text-zinc-600 dark:text-zinc-400 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-zinc-100"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom dates */}
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  {tr("Từ ngày", "From Date")}
                </span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setSelectedPresetDays(null);
                    setFromDate(e.target.value);
                  }}
                  className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-2.5 py-1 font-mono tabular-nums text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  {tr("Đến ngày", "To Date")}
                </span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setSelectedPresetDays(null);
                    setToDate(e.target.value);
                  }}
                  className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-2.5 py-1 font-mono tabular-nums text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                />
              </label>
            </div>

            {/* Result filter (only applies to access_events) */}
            <label className="block">
              <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                {tr("Lọc kết quả truy cập (access_events)", "Access Result Filter (access_events)")}
              </span>
              <select
                value={resultFilter}
                onChange={(e) => setResultFilter(e.target.value)}
                className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-2.5 py-1.5 text-xs font-medium text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
              >
                {resultFilters.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {ctaWarning && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200"
            >
              <AlertTriangle size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
              <span>{ctaWarning}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200"
            >
              <AlertTriangle size={15} className="shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {loading && !data ? (
            <div className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
              <RefreshCw size={20} className="mx-auto mb-2 animate-spin text-[#2563EB] dark:text-[#3B82F6]" />
              {tr("Đang tổng hợp thống kê giờ cao điểm...", "Aggregating peak access hours analytics...")}
            </div>
          ) : data ? (
            <>
              {/* KPI Summary Strip */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-zinc-800 bg-[#18181B] p-3.5 text-white">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    {tr("Tổng lượt ra/vào cửa", "Total Gate Accesses")}
                  </span>
                  <strong className="mt-1 block font-display font-mono tabular-nums text-2xl font-extrabold text-white">
                    {data.totalEvents ?? 0}
                  </strong>
                  <div className="mt-1 flex flex-wrap gap-2 text-[11px] font-mono tabular-nums">
                    <span className="font-semibold text-blue-400">
                      {tr("Được cấp", "Granted")}: {data.totalGrantedCount ?? 0}
                    </span>
                    <span className="font-semibold text-amber-400">
                      {tr("Từ chối", "Denied")}: {data.totalDeniedCount ?? 0}
                    </span>
                    {showErrorCol && (
                      <span className="font-semibold text-rose-400">
                        {tr("Lỗi", "Error")}: {data.totalErrorCount ?? 0}
                      </span>
                    )}
                  </div>
                </div>

                <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-3.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                    <Clock size={12} className="text-[#2563EB] dark:text-[#3B82F6]" /> {tr("Cao điểm ra/vào kho", "Peak Access Window")}
                  </span>
                  {data.peakSlot ? (
                    <>
                      <strong className="mt-1 block font-display font-mono tabular-nums text-xl font-extrabold text-zinc-950 dark:text-zinc-100">
                        {data.peakSlot.label}
                      </strong>
                      <span className="text-[11px] font-semibold font-mono tabular-nums text-[#2563EB] dark:text-[#3B82F6]">
                        {tr(
                          `${data.peakSlot.totalEvents} lượt truy cập`,
                          `${data.peakSlot.totalEvents} access events`
                        )}
                      </span>
                    </>
                  ) : (
                    <span className="mt-2 block text-xs text-zinc-500 dark:text-zinc-400">
                      {tr("Chưa có dữ liệu truy cập", "No access data yet")}
                    </span>
                  )}
                </div>

                <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-3.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {tr("Check-in tại quầy (Cần nhân sự)", "Counter Check-ins (Staff Required)")}
                  </span>
                  <strong className="mt-1 block font-display font-mono tabular-nums text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
                    {data.totalCheckInCount ?? 0}
                  </strong>
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    {tr("Cao điểm", "Peak")}:{" "}
                    <strong className="font-mono tabular-nums text-zinc-950 dark:text-zinc-100">
                      {data.peakCheckInSlot?.label || tr("Chưa có", "None")}
                    </strong>
                  </span>
                </div>

                <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-3.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {tr("Check-out / Trả kho (Cần nhân sự)", "Counter Check-outs (Staff Required)")}
                  </span>
                  <strong className="mt-1 block font-display font-mono tabular-nums text-2xl font-extrabold text-indigo-700 dark:text-indigo-400">
                    {data.totalCheckOutCount ?? 0}
                  </strong>
                  <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    {tr("Cao điểm", "Peak")}:{" "}
                    <strong className="font-mono tabular-nums text-zinc-950 dark:text-zinc-100">
                      {data.peakCheckOutSlot?.label || tr("Chưa có", "None")}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Stacked Bar Chart (Pure CSS/SVG + Tailwind — zero chart lib) */}
              <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200">
                      {tr("Biểu đồ phân bổ theo 6 khung 4 giờ", "Distribution Across 6 Four-Hour Windows")}
                    </h3>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {chartMode === "access"
                        ? tr(
                            "Số lượt quẹt mã PIN / cửa từ (Được cấp vs Từ chối).",
                            "PIN / smart-lock gate entries (Granted vs. Denied)."
                          )
                        : tr(
                            "Số lượt bàn giao nhận kho & nghiệm thu trả kho cần nhân sự trực tại quầy (không phụ thuộc lọc kết quả).",
                            "Unit move-in handovers & move-out inspections requiring on-duty counter staff (independent of result filter)."
                          )}
                    </p>
                  </div>

                  <div className="inline-flex rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] p-0.5">
                    <button
                      type="button"
                      onClick={() => setChartMode("access")}
                      className={`rounded-sm px-3 py-1 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                        chartMode === "access"
                          ? "bg-[#18181B] dark:bg-[#2563EB] text-white"
                          : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                      }`}
                    >
                      {tr("Ra/vào kho", "Gate Access")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartMode("counter")}
                      className={`rounded-sm px-3 py-1 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                        chartMode === "counter"
                          ? "bg-[#18181B] dark:bg-[#2563EB] text-white"
                          : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                      }`}
                    >
                      {tr("Tại quầy (Check-in / Out)", "Counter (Check-in / Out)")}
                    </button>
                  </div>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  {chartMode === "access" ? (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-xs bg-[#2563EB] inline-block" />
                        {tr("Được cấp (Granted)", "Granted")}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-xs bg-amber-500 inline-block" />
                        {tr("Từ chối (Denied)", "Denied")}
                      </span>
                      {showErrorCol && (
                        <span className="inline-flex items-center gap-1.5">
                          <i className="h-2.5 w-2.5 rounded-xs bg-rose-500 inline-block" />
                          {tr("Lỗi (Error)", "Error")}
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-xs bg-emerald-600 inline-block" />
                        {tr("Check-in (Nhận kho)", "Check-in (Move-in)")}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-xs bg-indigo-600 inline-block" />
                        {tr("Check-out (Trả kho)", "Check-out (Move-out)")}
                      </span>
                    </>
                  )}
                </div>

                {/* 6 Vertical Stacked Columns */}
                <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-48 pt-6 px-2 border-b border-[#E4E6EC] dark:border-zinc-800">
                  {slots.map((slot) => {
                    const isPeakAccess =
                      chartMode === "access" && data.peakSlot?.slotIndex === slot.slotIndex;
                    const isPeakCounter =
                      chartMode === "counter" &&
                      (data.peakCheckInSlot?.slotIndex === slot.slotIndex ||
                        data.peakCheckOutSlot?.slotIndex === slot.slotIndex);
                    const isPeak = isPeakAccess || isPeakCounter;

                    const valA =
                      chartMode === "access"
                        ? Number(slot.grantedCount || 0)
                        : Number(slot.checkInCount || 0);
                    const valB =
                      chartMode === "access"
                        ? Number(slot.deniedCount || 0)
                        : Number(slot.checkOutCount || 0);
                    const valC =
                      chartMode === "access" && showErrorCol ? Number(slot.errorCount || 0) : 0;
                    const totalVal = valA + valB + valC;

                    const pctTotal = totalVal > 0 ? Math.max(6, (totalVal / maxBarValue) * 100) : 0;
                    const pctA = totalVal > 0 ? (valA / totalVal) * 100 : 0;
                    const pctB = totalVal > 0 ? (valB / totalVal) * 100 : 0;
                    const pctC = totalVal > 0 ? (valC / totalVal) * 100 : 0;

                    return (
                      <div key={slot.slotIndex} className="flex flex-col items-center h-full justify-end">
                        <span
                          className={`mb-1 font-mono tabular-nums text-[11px] font-bold ${
                            isPeak ? "text-[#2563EB] dark:text-[#3B82F6]" : "text-zinc-600 dark:text-zinc-300"
                          }`}
                        >
                          {totalVal}
                        </span>
                        <div className="w-full max-w-[54px] flex-1 flex items-end justify-center">
                          <div
                            style={{ height: `${pctTotal}%` }}
                            title={tr(
                              `${slot.label}: Tổng ${totalVal} | Lượt phân ca: ${slot.shiftAssignmentCount}`,
                              `${slot.label}: Total ${totalVal} | Shift assignments: ${slot.shiftAssignmentCount}`
                            )}
                            className={`w-full rounded-t-md overflow-hidden flex flex-col-reverse transition-all duration-300 ${
                              isPeak ? "ring-2 ring-[#2563EB] ring-offset-1 dark:ring-offset-[#121216]" : ""
                            } ${totalVal === 0 ? "bg-[#E4E6EC] dark:bg-zinc-800 !h-1" : ""}`}
                          >
                            {valA > 0 && (
                              <div
                                style={{ height: `${pctA}%` }}
                                className={chartMode === "access" ? "bg-[#2563EB]" : "bg-emerald-600"}
                              />
                            )}
                            {valB > 0 && (
                              <div
                                style={{ height: `${pctB}%` }}
                                className={chartMode === "access" ? "bg-amber-500" : "bg-indigo-600"}
                              />
                            )}
                            {valC > 0 && (
                              <div style={{ height: `${pctC}%` }} className="bg-rose-500" />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Slot X-Axis Labels */}
                <div className="grid grid-cols-6 gap-2 sm:gap-4 text-center px-2">
                  {slots.map((slot) => {
                    const isPeak =
                      (chartMode === "access" && data.peakSlot?.slotIndex === slot.slotIndex) ||
                      (chartMode === "counter" &&
                        (data.peakCheckInSlot?.slotIndex === slot.slotIndex ||
                          data.peakCheckOutSlot?.slotIndex === slot.slotIndex));
                    return (
                      <div key={slot.slotIndex} className="space-y-0.5">
                        <div
                          className={`font-mono tabular-nums text-[11px] font-bold ${
                            isPeak ? "text-[#2563EB] dark:text-[#3B82F6]" : "text-zinc-700 dark:text-zinc-300"
                          }`}
                        >
                          {slot.label}
                        </div>
                        {isPeak && (
                          <span className="inline-block rounded-sm border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 text-[9px] font-extrabold text-[#2563EB] dark:text-blue-300 whitespace-nowrap">
                            {tr("CAO ĐIỂM", "PEAK")}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 6-Slot Staffing Coverage Comparison Table */}
              <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 overflow-hidden bg-white dark:bg-[#121216]">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F4F5F8] dark:bg-[#18181B] px-4 py-2.5 border-b border-[#E4E6EC] dark:border-zinc-800">
                  <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    <Users size={14} className="text-[#2563EB] dark:text-[#3B82F6]" />
                    {tr(
                      "Bảng đối chiếu Tải truy cập / Quầy vs Nhân sự trực thực tế",
                      "Access & Counter Load vs. Actual Shift Coverage"
                    )}
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {tr(
                      "Số liệu ca trực tính từ staff_shifts (trừ cancelled) & shift_assignments (trừ absent)",
                      "Shift counts from staff_shifts (excl. cancelled) & shift_assignments (excl. absent)"
                    )}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                        <th className="px-3 py-2.5 whitespace-nowrap">{tr("Khung giờ", "Time Window")}</th>
                        <th className="px-2.5 py-2.5 text-right whitespace-nowrap">{tr("Được cấp", "Granted")}</th>
                        <th className="px-2.5 py-2.5 text-right whitespace-nowrap">{tr("Từ chối", "Denied")}</th>
                        {showErrorCol && (
                          <th className="px-2.5 py-2.5 text-right whitespace-nowrap">{tr("Lỗi", "Error")}</th>
                        )}
                        <th className="px-2.5 py-2.5 text-right whitespace-nowrap">{tr("Tổng ra/vào", "Total Access")}</th>
                        <th className="px-2.5 py-2.5 text-right whitespace-nowrap">Check-in</th>
                        <th className="px-2.5 py-2.5 text-right whitespace-nowrap">Check-out</th>
                        <th
                          className="px-2.5 py-2.5 text-right whitespace-nowrap"
                          title={tr("Số ca trực giao với khung giờ", "Shifts overlapping this time window")}
                        >
                          {tr("Số ca", "Shifts")}
                        </th>
                        <th
                          className="px-2.5 py-2.5 text-right whitespace-nowrap"
                          title={tr("Số nhân viên khác nhau (distinct employeeId)", "Distinct staff members (unique employeeId)")}
                        >
                          {tr("NV riêng biệt", "Distinct Staff")}
                        </th>
                        <th
                          className="px-2.5 py-2.5 text-right whitespace-nowrap"
                          title={tr("Tổng số lượt phân công (shiftId, employeeId)", "Total shift assignments (shiftId, employeeId)")}
                        >
                          {tr("Lượt phân ca", "Assignments")}
                        </th>
                        <th
                          className="px-2.5 py-2.5 text-right whitespace-nowrap"
                          title={tr("Số lượt phân công đã check-in ca thực tế", "Shift assignments checked in on duty")}
                        >
                          {tr("Đã check-in ca", "Attended")}
                        </th>
                        <th className="px-3 py-2.5 whitespace-nowrap">{tr("Cảnh báo độ phủ", "Coverage Status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                      {slots.map((slot) => {
                        const counterLoad = Number(slot.checkInCount || 0) + Number(slot.checkOutCount || 0);
                        const hasDemand = Number(slot.totalEvents || 0) > 0 || counterLoad > 0;
                        const noStaff = hasDemand && Number(slot.shiftAssignmentCount || 0) === 0;
                        const highLoad =
                          !noStaff &&
                          Number(slot.shiftAssignmentCount || 0) > 0 &&
                          (Number(slot.totalEvents || 0) + counterLoad) / Number(slot.shiftAssignmentCount) >= 15;
                        const isPeakSlot = data.peakSlot?.slotIndex === slot.slotIndex;

                        return (
                          <tr
                            key={slot.slotIndex}
                            className={
                              noStaff
                                ? "bg-rose-50/50 dark:bg-rose-950/20"
                                : isPeakSlot
                                ? "bg-blue-50/40 dark:bg-blue-950/20"
                                : "hover:bg-[#F4F5F8]/70 dark:hover:bg-zinc-900/60"
                            }
                          >
                            <td className="px-3 py-2 font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                              {slot.label}
                              {isPeakSlot && (
                                <span className="ml-1.5 rounded-sm border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 text-[9px] font-extrabold text-[#2563EB] dark:text-blue-300 whitespace-nowrap">
                                  {tr("CAO ĐIỂM", "PEAK")}
                                </span>
                              )}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums font-semibold text-[#2563EB] dark:text-blue-400">
                              {slot.grantedCount}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                              {slot.deniedCount}
                            </td>
                            {showErrorCol && (
                              <td className="px-2.5 py-2 text-right font-mono tabular-nums font-semibold text-rose-700 dark:text-rose-400">
                                {slot.errorCount}
                              </td>
                            )}
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums font-extrabold text-zinc-950 dark:text-zinc-100">
                              {slot.totalEvents}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                              {slot.checkInCount}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums font-bold text-indigo-700 dark:text-indigo-400">
                              {slot.checkOutCount}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                              {slot.shiftCount}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                              {slot.assignedStaffCount}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">
                              {slot.shiftAssignmentCount}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                              {slot.attendedAssignmentCount}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              {noStaff ? (
                                <span className="inline-flex items-center gap-1 rounded-sm border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 text-[10px] font-bold text-rose-800 dark:text-rose-300 whitespace-nowrap">
                                  <AlertTriangle size={11} />
                                  {tr("Chưa có nhân sự trực", "No staff scheduled")}
                                </span>
                              ) : highLoad ? (
                                <span className="inline-flex items-center gap-1 rounded-sm border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap">
                                  {tr("Tải cao / ca", "High load / shift")}
                                </span>
                              ) : hasDemand ? (
                                <span className="inline-flex rounded-sm border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                                  {tr("Đủ độ phủ", "Adequate coverage")}
                                </span>
                              ) : (
                                <span className="text-[10px] text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
                                  {tr("Thấp / Không phát sinh", "Low / No activity")}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}
