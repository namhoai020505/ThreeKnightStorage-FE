import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  RefreshCw,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";
import catalogApi from "../services/api/catalogApi";
import { useLanguage } from "../context/LanguageContext";

function formatMoney(val, isVi) {
  const num = Number(val) || 0;
  return isVi ? `${num.toLocaleString("vi-VN")} đ` : `${num.toLocaleString("en-US")} VND`;
}

function formatNum(val, isVi) {
  return new Intl.NumberFormat(isVi ? "vi-VN" : "en-US", { maximumFractionDigits: 2 }).format(
    Number(val) || 0
  );
}

function getRentalStatuses(isVi) {
  return [
    { value: "", label: isVi ? "Tất cả trạng thái hợp đồng" : "All agreement statuses" },
    { value: "active", label: isVi ? "Đang thuê (active)" : "Active (active)" },
    { value: "pending_check_in", label: isVi ? "Chờ nhận kho (pending_check_in)" : "Pending Check-in (pending_check_in)" },
    { value: "overdue", label: isVi ? "Quá hạn (overdue)" : "Overdue (overdue)" },
    { value: "delinquent", label: isVi ? "Nợ xấu (delinquent)" : "Delinquent (delinquent)" },
    { value: "defaulted", label: isVi ? "Vỡ nợ / Quá hạn nặng (defaulted)" : "Defaulted (defaulted)" },
    { value: "terminated", label: isVi ? "Đã chấm dứt (terminated)" : "Terminated (terminated)" },
    { value: "ended", label: isVi ? "Đã kết thúc (ended)" : "Ended (ended)" },
    { value: "cancelled", label: isVi ? "Đã hủy (cancelled)" : "Cancelled (cancelled)" },
  ];
}

function getFacilityStatusLabel(status, isVi) {
  const key = String(status || "").toLowerCase();
  const map = isVi
    ? {
        active: "Hoạt động",
        inactive: "Ngừng hoạt động",
        maintenance: "Bảo trì",
        suspended_new_bookings: "Ngưng nhận đặt mới",
      }
    : {
        active: "Active",
        inactive: "Inactive",
        maintenance: "Maintenance",
        suspended_new_bookings: "Bookings Suspended",
      };
  return map[key] || status || "—";
}

function getRentalStatusLabel(status, isVi) {
  const key = String(status || "").toLowerCase();
  const map = isVi
    ? {
        active: "Đang thuê",
        pending_check_in: "Chờ nhận kho",
        overdue: "Quá hạn",
        delinquent: "Nợ xấu",
        defaulted: "Vỡ nợ / Quá hạn nặng",
        terminated: "Đã chấm dứt",
        ended: "Đã kết thúc",
        cancelled: "Đã hủy",
        draft: "Bản nháp",
      }
    : {
        active: "Active",
        pending_check_in: "Pending Check-in",
        overdue: "Overdue",
        delinquent: "Delinquent",
        defaulted: "Defaulted",
        terminated: "Terminated",
        ended: "Ended",
        cancelled: "Cancelled",
        draft: "Draft",
      };
  return map[key] || status || "—";
}

export default function OperationsReportsPage() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = useCallback((vi, en) => (isVi ? vi : en), [isVi]);

  const rentalStatuses = useMemo(() => getRentalStatuses(isVi), [isVi]);

  const [facilities, setFacilities] = useState([]);
  const [unitTypes, setUnitTypes] = useState([]);

  const [filters, setFilters] = useState({
    facilityId: "",
    unitTypeId: "",
    rentalStatus: "",
    fromDate: "",
    toDate: "",
  });
  const [applied, setApplied] = useState({
    facilityId: "",
    unitTypeId: "",
    rentalStatus: "",
    fromDate: "",
    toDate: "",
  });

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    Promise.all([
      operationsApi.getFacilities({ PageSize: 100 }).catch(() => ({ items: [] })),
      catalogApi.getUnitTypes().catch(() => []),
    ]).then(([facRes, utList]) => {
      setFacilities(facRes?.items || []);
      setUnitTypes(Array.isArray(utList) ? utList : []);
    });
  }, []);

  const loadReport = useCallback(
    async (params) => {
      setLoading(true);
      setError("");
      try {
        const data = await operationsApi.getSystemReport(params);
        setReport(data);
      } catch (err) {
        setError(
          err?.message || tr("Không thể tải báo cáo toàn hệ thống.", "Failed to load system report.")
        );
      } finally {
        setLoading(false);
      }
    },
    [tr]
  );

  useEffect(() => {
    loadReport(applied);
  }, [applied, loadReport]);

  function handleApply(e) {
    e.preventDefault();
    if (filters.fromDate && filters.toDate && filters.toDate < filters.fromDate) {
      setError(
        tr(
          "Ngày kết thúc (Đến ngày) phải lớn hơn hoặc bằng ngày bắt đầu (Từ ngày).",
          "End date must be on or after start date."
        )
      );
      return;
    }
    setApplied({ ...filters });
  }

  function handleReset() {
    const empty = { facilityId: "", unitTypeId: "", rentalStatus: "", fromDate: "", toDate: "" };
    setFilters(empty);
    setApplied(empty);
  }

  async function handleExportCsv() {
    setExporting(true);
    setError("");
    setNotice("");
    try {
      const res = await operationsApi.exportSystemReportCsv(applied);
      setNotice(
        tr(
          `Đã xuất báo cáo CSV (${res.fileName}) thành công — mở chuẩn tiếng Việt trên Excel.`,
          `CSV report (${res.fileName}) exported successfully (UTF-8 BOM compatible with Excel).`
        )
      );
      setTimeout(() => setNotice(""), 4500);
    } catch (err) {
      setError(err?.message || tr("Không thể xuất file CSV báo cáo.", "Failed to export CSV report."));
    } finally {
      setExporting(false);
    }
  }

  const facilityRows = report?.facilityPerformance || [];
  const unitTypeRows = report?.unitTypeBreakdown || [];
  const statusRows = report?.rentalStatusBreakdown || [];

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Toolbar */}
      <div className="reference-toolbar flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
              {tr("Báo cáo Hệ thống & Xuất dữ liệu", "System Reports & Export")}
            </h1>
            <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-[11px] font-bold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
              SYS-OPS
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {tr(
              "Tổng hợp doanh thu, tỷ lệ lấp đầy, hiệu suất cơ sở, cơ cấu loại kho và xuất file CSV (UTF-8 BOM).",
              "Aggregated revenue, occupancy rates, facility performance, unit type breakdown, and UTF-8 BOM CSV export."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={exporting || loading}
            onClick={handleExportCsv}
            className="bastion-chamfer-sm inline-flex items-center gap-1.5 bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Download size={15} />
            <span>
              {exporting ? tr("Đang xuất CSV...", "Exporting CSV...") : tr("Xuất báo cáo CSV", "Export CSV Report")}
            </span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => loadReport(applied)}
            className="reference-refresh !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-600 dark:!text-zinc-300 hover:!bg-[#F4F5F8] dark:hover:!bg-zinc-800 hover:!text-zinc-950 dark:hover:!text-zinc-100"
            title={tr("Làm mới báo cáo", "Refresh report")}
            aria-label={tr("Làm mới báo cáo", "Refresh report")}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60"
        >
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {/* Filters */}
      <form onSubmit={handleApply} className="reference-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {tr("Cơ sở", "Facility")}
            </span>
            <select
              value={filters.facilityId}
              onChange={(e) => setFilters({ ...filters, facilityId: e.target.value })}
              className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
            >
              <option value="">{tr("Toàn chuỗi", "All facilities")}</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.code} — {f.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {tr("Loại kho", "Unit Type")}
            </span>
            <select
              value={filters.unitTypeId}
              onChange={(e) => setFilters({ ...filters, unitTypeId: e.target.value })}
              className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
            >
              <option value="">{tr("Tất cả loại kho", "All unit types")}</option>
              {unitTypes.map((ut) => (
                <option key={ut.id} value={ut.id}>
                  {ut.code} — {ut.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {tr("Trạng thái HĐ", "Agreement Status")}
            </span>
            <select
              value={filters.rentalStatus}
              onChange={(e) => setFilters({ ...filters, rentalStatus: e.target.value })}
              className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
            >
              {rentalStatuses.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {tr("Từ ngày", "From Date")}
            </span>
            <input
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
              className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {tr("Đến ngày", "To Date")}
            </span>
            <input
              type="date"
              value={filters.toDate}
              onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
              className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
            />
          </label>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center rounded-md bg-[#18181B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
            >
              {tr("Lọc", "Apply")}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {tr("Đặt lại", "Reset")}
            </button>
          </div>
        </div>
      </form>

      {loading ? (
        <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
          <RefreshCw size={22} className="mx-auto mb-2 animate-spin text-[#2563EB] dark:text-[#3B82F6]" />
          {tr("Đang tổng hợp dữ liệu báo cáo...", "Aggregating report data...")}
        </div>
      ) : report ? (
        <>
          {/* Block 1: KPI Overview Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {tr("Tổng doanh thu", "Total Revenue")}
              </span>
              <strong className="mt-1.5 block font-display font-mono tabular-nums text-2xl font-extrabold text-[#2563EB] dark:text-[#60A5FA]">
                {formatMoney(report.totalRevenue || 0, isVi)}
              </strong>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                {report.fromDate || report.toDate
                  ? `${report.fromDate || "..."} → ${report.toDate || "..."}`
                  : tr("Toàn thời gian", "All time")}
              </span>
            </div>

            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {tr("Tỷ lệ lấp đầy chuỗi", "Network Occupancy Rate")}
              </span>
              <strong className="mt-1.5 block font-display font-mono tabular-nums text-2xl font-extrabold text-zinc-950 dark:text-zinc-100">
                {formatNum(report.overallOccupancyRatePercent || 0, isVi)}%
              </strong>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                {tr(
                  `${report.occupiedUnits} đang thuê / ${report.totalUnits} tổng ô kho`,
                  `${report.occupiedUnits} occupied / ${report.totalUnits} total units`
                )}
              </span>
            </div>

            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {tr("Tình trạng ô kho", "Unit Availability")}
              </span>
              <strong className="mt-1.5 block font-display font-mono tabular-nums text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
                {report.availableUnits}{" "}
                <span className="font-sans text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {tr("trống", "available")}
                </span>
              </strong>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                {tr(`Bảo trì: ${report.maintenanceUnits} ô`, `Maintenance: ${report.maintenanceUnits} units`)}
              </span>
            </div>

            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {tr("Hợp đồng & Quá hạn", "Agreements & Overdue")}
              </span>
              <strong className="mt-1.5 block font-display font-mono tabular-nums text-2xl font-extrabold text-zinc-950 dark:text-zinc-100">
                {report.totalAgreements}{" "}
                <span className="font-sans text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  {tr("HĐ", report.totalAgreements === 1 ? "agreement" : "agreements")}
                </span>
              </strong>
              <span
                className={`font-mono text-[11px] tabular-nums font-semibold ${
                  report.overdueAgreements > 0
                    ? "text-red-600 dark:text-red-400"
                    : "text-emerald-700 dark:text-emerald-400"
                }`}
              >
                {tr(
                  `Quá hạn: ${report.overdueAgreements} hợp đồng`,
                  `Overdue: ${report.overdueAgreements} ${report.overdueAgreements === 1 ? "agreement" : "agreements"}`
                )}
              </span>
            </div>
          </div>

          {/* Block 2: Facility Performance Table */}
          <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
            <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Building2 size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                  {tr("Hiệu suất theo Cơ sở", "Facility Performance")}
                </h2>
              </div>
              <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                {tr(`${facilityRows.length} cơ sở`, `${facilityRows.length} facilities`)}
              </span>
            </div>

            <div className="reference-table-scroll overflow-x-auto">
              <table className="reference-table reference-table-compact w-full">
                <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                  <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th>{tr("Cơ sở", "Facility")}</th>
                    <th className="whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                    <th className="text-center whitespace-nowrap">{tr("Tổng ô", "Total")}</th>
                    <th className="text-center whitespace-nowrap">{tr("Đang thuê", "Occupied")}</th>
                    <th className="text-center whitespace-nowrap">{tr("Còn trống", "Avail.")}</th>
                    <th className="text-center whitespace-nowrap">{tr("Bảo trì", "Maint.")}</th>
                    <th className="whitespace-nowrap">{tr("Lấp đầy", "Occupancy")}</th>
                    <th className="whitespace-nowrap" title={tr("Hợp đồng hiệu lực / Quá hạn", "Active / Overdue Agreements")}>
                      {tr("HĐ / Quá hạn", "Active / Overdue")}
                    </th>
                    <th className="text-right whitespace-nowrap">{tr("Doanh thu", "Revenue")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                  {facilityRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr(
                          "Không có dữ liệu cơ sở cho bộ lọc hiện tại.",
                          "No facility data for the selected filters."
                        )}
                      </td>
                    </tr>
                  ) : (
                    facilityRows.map((row) => {
                      const pct = Math.max(0, Math.min(100, Number(row.occupancyRatePercent) || 0));
                      const statusKey = String(row.status || "").toLowerCase();
                      const statusCls =
                        statusKey === "active"
                          ? "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                          : statusKey === "maintenance" || statusKey === "suspended_new_bookings"
                          ? "border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"
                          : "border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300";
                      return (
                        <tr key={row.facilityId} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                          <td className="reference-cell-wrap min-w-[165px] max-w-[205px]">
                            <div className="font-semibold text-zinc-950 dark:text-zinc-100">
                              {row.facilityName}
                            </div>
                            <div className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                              {row.facilityCode}
                            </div>
                          </td>
                          <td>
                            <span
                              className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${statusCls}`}
                            >
                              {getFacilityStatusLabel(row.status, isVi)}
                            </span>
                          </td>
                          <td className="text-center font-mono tabular-nums font-semibold text-zinc-950 dark:text-zinc-100">{row.totalUnits}</td>
                          <td className="text-center font-mono tabular-nums font-semibold text-[#2563EB] dark:text-[#60A5FA]">{row.occupiedUnits}</td>
                          <td className="text-center font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                            {row.availableUnits}
                          </td>
                          <td className="text-center font-mono tabular-nums text-amber-700 dark:text-amber-400 font-semibold">
                            {row.maintenanceUnits}
                          </td>
                          <td>
                            <div className="flex items-center gap-2">
                              <div className="h-2 w-14 shrink-0 rounded-sm bg-[#E4E6EC] dark:bg-zinc-800 overflow-hidden border border-[#D4D7DF] dark:border-zinc-700">
                                <div
                                  className={`h-full ${pct >= 80 ? "bg-amber-500" : "bg-[#2563EB] dark:bg-[#3B82F6]"}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="font-mono tabular-nums text-[11px] font-bold text-zinc-900 dark:text-zinc-200 whitespace-nowrap">
                                {formatNum(pct, isVi)}%
                              </span>
                            </div>
                          </td>
                          <td className="font-mono tabular-nums text-[11px] whitespace-nowrap">
                            <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                              {row.activeAgreements}
                            </span>
                            {" / "}
                            <span
                              className={
                                row.overdueAgreements > 0
                                  ? "font-bold text-red-600 dark:text-red-400"
                                  : "text-zinc-400 dark:text-zinc-500"
                              }
                            >
                              {row.overdueAgreements} {tr("quá hạn", "overdue")}
                            </span>
                          </td>
                          <td className="text-right font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                            {formatMoney(row.revenue || 0, isVi)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Block 3: Unit Type Breakdown & Rental Status Breakdown */}
          <div className="grid gap-5 lg:grid-cols-12">
            <section className="reference-card reference-table-card lg:col-span-8 !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
              <div className="reference-card-heading border-b border-[#E4E6EC] dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <BarChart3 size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
                  <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                    {tr("Cơ cấu theo Loại kho", "Unit Type Breakdown")}
                  </h2>
                </div>
              </div>
              <div className="reference-table-scroll overflow-x-auto">
                <table className="reference-table reference-table-compact w-full">
                  <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                    <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      <th>{tr("Loại kho", "Unit Type")}</th>
                      <th className="text-center whitespace-nowrap">{tr("Tổng ô", "Total")}</th>
                      <th className="text-center whitespace-nowrap">{tr("Đang thuê", "Occupied")}</th>
                      <th className="text-center whitespace-nowrap">{tr("Lấp đầy", "Occupancy")}</th>
                      <th className="text-center whitespace-nowrap">{tr("Số HĐ", "Agreements")}</th>
                      <th className="text-right whitespace-nowrap">{tr("Doanh thu", "Revenue")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                    {unitTypeRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                          {tr("Không có dữ liệu loại kho.", "No unit type data available.")}
                        </td>
                      </tr>
                    ) : (
                      unitTypeRows.map((ut) => (
                        <tr key={ut.unitTypeId} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                          <td className="reference-cell-wrap min-w-[150px] max-w-[210px]">
                            <div className="font-semibold text-zinc-950 dark:text-zinc-100">
                              {ut.unitTypeName}
                            </div>
                            <div className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                              {ut.unitTypeCode}
                            </div>
                          </td>
                          <td className="text-center font-mono tabular-nums text-zinc-900 dark:text-zinc-200">{ut.totalUnits}</td>
                          <td className="text-center font-mono tabular-nums font-semibold text-[#2563EB] dark:text-[#60A5FA]">{ut.occupiedUnits}</td>
                          <td className="text-center font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-200 whitespace-nowrap">
                            {formatNum(ut.occupancyRatePercent || 0, isVi)}%
                          </td>
                          <td className="text-center font-mono tabular-nums text-zinc-900 dark:text-zinc-200">{ut.agreementCount}</td>
                          <td className="text-right font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                            {formatMoney(ut.revenue || 0, isVi)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="reference-card reference-table-card lg:col-span-4 !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
              <div className="reference-card-heading border-b border-[#E4E6EC] dark:border-zinc-800">
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                  {tr("Phân bổ Trạng thái Hợp đồng", "Agreement Status Breakdown")}
                </h2>
              </div>
              <div className="p-4 space-y-3">
                {statusRows.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {tr("Chưa có dữ liệu hợp đồng.", "No agreement data available.")}
                  </p>
                ) : (
                  statusRows.map((st) => {
                    const share =
                      report.totalAgreements > 0
                        ? Math.round((st.count / report.totalAgreements) * 100)
                        : 0;
                    return (
                      <div key={st.status} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                            {getRentalStatusLabel(st.status, isVi)}{" "}
                            <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                              ({st.status})
                            </span>
                          </span>
                          <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                            {st.count}{" "}
                            <span className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
                              ({share}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-sm bg-[#E4E6EC] dark:bg-zinc-800 overflow-hidden">
                          <div className="h-full bg-[#2563EB] dark:bg-[#3B82F6]" style={{ width: `${share}%` }} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
