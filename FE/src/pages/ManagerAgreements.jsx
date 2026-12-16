import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState } from "react";
import { TableSkeleton } from "../components/SkeletonLoader";
import EmptyState from "../components/EmptyState";
import { Link } from "react-router-dom";
import { X, ExternalLink, Clock, FileText, ShieldAlert, Download } from "lucide-react";
import managerService from "../api/managerCoreService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { formatStatusToEnglish, formatVnd } from "../lib/utils";
import PAGINATION from "../constants/pagination";
import { downloadCsvFile } from "../utils/csvExport";
import RentalTimelineCard from "../components/RentalTimelineCard";
import {
  formatCalendarDuration,
  formatPlainDate,
  formatTermBadgeText,
  formatTimestamp,
  getRentalTermStatus,
} from "../utils/rentalTimelineUtils";

function formatDate(value, isVi = true) {
  return formatPlainDate(value, isVi);
}

function formatDateTime(value, isVi = true) {
  return formatTimestamp(value, isVi);
}

function getAgreementStatusLabel(status, isVi = true) {
  const s = String(status || "").toLowerCase();
  const map = {
    active: isVi ? "Hiệu lực" : "Active",
    overdue: isVi ? "Quá hạn" : "Overdue",
    delinquent: isVi ? "Nợ quá hạn" : "Delinquent",
    terminated: isVi ? "Đã thanh lý" : "Terminated",
    cancelled: isVi ? "Đã hủy" : "Cancelled",
    pending: isVi ? "Chờ xử lý" : "Pending",
    pending_payment: isVi ? "Chờ thanh toán" : "Pending Payment",
    paid: isVi ? "Đã thanh toán" : "Paid",
    unpaid: isVi ? "Chưa thanh toán" : "Unpaid",
    completed: isVi ? "Hoàn tất" : "Completed",
    expired: isVi ? "Hết hạn" : "Expired",
  };
  return map[s] || formatStatusToEnglish(status);
}

function getStatusBadgeClass(status) {
  const s = String(status || "").toLowerCase();
  if (s === "active") return "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800";
  if (s === "overdue" || s === "delinquent") return "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800";
  if (s === "terminated" || s === "cancelled") return "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-[#D4D7DF] dark:border-zinc-700";
  if (s === "pending") return "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800";
  return "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-[#D4D7DF] dark:border-zinc-700";
}

function ManagerAgreements() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { facilityId, loading: facilityLoading } = useManagerFacility();
  const [agreements, setAgreements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");

  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  async function load() {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const page = await managerService.getAgreements(facilityId, {
        status: status || undefined,
        search: search || undefined,
        pageSize: PAGINATION.MAX_PAGE_SIZE,
      });
      setAgreements(page?.items ?? []);
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách hợp đồng.", "Failed to load agreements list."));
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!facilityLoading && !facilityId) { setLoading(false); } else if (facilityId) { load(); }
  }, [facilityId, status, facilityLoading]);

  async function openDetail(id) {
    setDetailId(id);
    setDetail(null);
    setLoadingDetail(true);
    try {
      setDetail(await managerService.getAgreementDetail(id));
    } catch (err) {
      setError(err?.message || tr("Không thể tải chi tiết hợp đồng.", "Failed to load agreement details."));
    } finally {
      setLoadingDetail(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-100">{t("manager.agreements", tr("Quản lý hợp đồng thuê", "Rental Agreements"))}</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {tr("Giám sát thông tin hợp đồng, thời hạn thuê, bảng giá và nội quy kho", "Monitor rental contracts, lease terms, rates, and facility rules")}
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="min-w-0 overflow-hidden rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216]">
        <div className="flex flex-wrap items-center gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") load(); }}
            onBlur={load}
            placeholder={tr("Tìm theo mã hợp đồng / khách hàng...", "Search agreement # / customer...")}
            className="w-64 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
          />
          <SelectDropdown
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
          >
            <option value="">{t("manager.all_statuses", tr("Tất cả trạng thái", "All Statuses"))}</option>
            <option value="active">{t("status.active", tr("Hiệu lực", "Active"))}</option>
            <option value="overdue">{t("status.overdue", tr("Quá hạn", "Overdue"))}</option>
            <option value="terminated">{t("status.terminated", tr("Đã thanh lý", "Terminated"))}</option>
            <option value="cancelled">{tr("Đã hủy", "Cancelled")}</option>
          </SelectDropdown>
          <button
            type="button"
            disabled={loading || agreements.length === 0}
            onClick={() => {
              const headers = isVi
                ? ["Mã hợp đồng", "Khách hàng", "Ô kho", "Ngày tạo HĐ", "Ngày bắt đầu", "Ngày kết thúc", "Thời hạn", "Giá thuê/tháng", "Công nợ", "Trạng thái"]
                : ["Agreement #", "Customer", "Unit", "Created At", "Start Date", "End Date", "Duration", "Monthly Rent", "Balance", "Status"];
              const rows = agreements.map((ag) => [
                ag.agreementNo,
                ag.customerName,
                ag.unitCode || "",
                formatDateTime(ag.createdAt, isVi),
                formatDate(ag.startDate, isVi),
                formatDate(ag.endDate, isVi),
                formatCalendarDuration(ag.startDate, ag.endDate, isVi),
                ag.monthlyRent ?? 0,
                ag.outstandingBalance ?? 0,
                getAgreementStatusLabel(ag.status, isVi),
              ]);
              downloadCsvFile(`agreements-${new Date().toISOString().slice(0, 10)}`, headers, rows);
            }}
            className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
          >
            <Download size={14} />
            <span>{t("common.export_csv")}</span>
          </button>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[920px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th className="px-4 py-3 whitespace-nowrap">{tr("Mã hợp đồng", "Agreement #")}</th>
                <th className="px-4 py-3 whitespace-nowrap">{t("common.customer", tr("Khách hàng", "Customer"))}</th>
                <th className="px-4 py-3 whitespace-nowrap">{t("common.unit", tr("Ô kho", "Unit"))}</th>
                <th className="px-4 py-3 whitespace-nowrap">{t("timeline.created_at", tr("Ngày tạo HĐ", "Created At"))}</th>
                <th className="px-4 py-3 whitespace-nowrap">{t("timeline.duration", tr("Thời hạn hợp đồng", "Lease Term"))}</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">{tr("Giá thuê / tháng", "Rent / Mo")}</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">{tr("Công nợ", "Balance")}</th>
                <th className="px-4 py-3 text-center whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">{tr("Thao tác", "Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="p-0">
                      <TableSkeleton rows={5} columns={9} />
                    </td>
                  </tr>
                ) : agreements.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-4">
                      <EmptyState
                        icon="description"
                        title={tr("Không có hợp đồng nào", "No agreements found")}
                        description={tr(
                          "Hiện chưa có hợp đồng thuê nào phù hợp với bộ lọc tìm kiếm tại cơ sở này.",
                          "No rental agreements match your current filters at this facility."
                        )}
                      />
                    </td>
                  </tr>
              ) : (
                agreements.map((agreement) => {
                  const durationText = formatCalendarDuration(agreement.startDate, agreement.endDate, isVi, {
                    includeTotalDays: false,
                  });
                  const termStatus = getRentalTermStatus({
                    startDate: agreement.startDate,
                    endDate: agreement.endDate,
                    status: agreement.status,
                  });
                  const termNote = formatTermBadgeText(termStatus, isVi);
                  return (
                  <tr key={agreement.id} className="text-zinc-700 dark:text-zinc-300 transition hover:bg-[#F4F5F8]/70 dark:hover:bg-zinc-900/60">
                    <td className="px-4 py-3 font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">{agreement.agreementNo}</td>
                    <td className="px-4 py-3 font-medium text-zinc-900 dark:text-zinc-100">{agreement.customerName}</td>
                    <td className="px-4 py-3 font-mono tabular-nums font-semibold text-zinc-800 dark:text-zinc-200 whitespace-nowrap">{agreement.unitCode || "—"}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[11px] text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                      {agreement.createdAt ? <time dateTime={agreement.createdAt}>{formatDateTime(agreement.createdAt, isVi)}</time> : "—"}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums whitespace-nowrap">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {formatDate(agreement.startDate, isVi)} → {formatDate(agreement.endDate, isVi)}
                      </div>
                      {(durationText !== "—" || termNote) && (
                        <div className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400">
                          {durationText !== "—" ? durationText : ""}
                          {durationText !== "—" && termNote ? " · " : ""}
                          {termNote}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">{formatVnd(agreement.monthlyRent)}</td>
                    <td className={`px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap ${agreement.outstandingBalance > 0 ? "text-rose-600 dark:text-rose-400 font-bold" : "text-zinc-500 dark:text-zinc-400 font-normal"}`}>
                      {formatVnd(agreement.outstandingBalance)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-sm text-[11px] font-semibold ${getStatusBadgeClass(agreement.status)}`}>
                        {getAgreementStatusLabel(agreement.status, isVi)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetail(agreement.id)}
                          className="whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer"
                        >
                          {tr("Xem nhanh", "Quick View")}
                        </button>
                        <Link
                          to={`/manager-agreements/${agreement.id}`}
                          className="whitespace-nowrap rounded-md bg-[#18181B] hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-2.5 py-1 text-xs font-semibold text-white transition"
                          title={tr("Trang chi tiết hợp đồng", "Open full agreement details")}
                        >
                          {tr("Chi tiết", "Details")}
                        </Link>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick View Modal (NO emergency reassignment button) */}
      {detailId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] shadow-2xl flex flex-col">
            {/* Obsidian Header */}
            <div className="flex items-center justify-between border-b border-zinc-800 bg-[#18181B] px-6 py-4 text-white shrink-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <FileText className="text-[#3B82F6]" size={20} />
                <div>
                  <h2 className="font-display text-base font-bold text-white">
                    {tr("Hợp đồng:", "Agreement:")} <span className="font-mono tabular-nums">{detail?.agreementNo || detailId}</span>
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    {detail?.createdAt
                      ? `${tr("Lập lúc:", "Created:")} ${formatDateTime(detail.createdAt, isVi)}`
                      : tr("Hồ sơ hợp đồng lưu trữ", "Archived agreement record")}
                  </p>
                </div>
                {detail?.status && (
                  <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-sm text-[11px] font-semibold ${getStatusBadgeClass(detail.status)}`}>
                    {getAgreementStatusLabel(detail.status, isVi)}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailId(null);
                  setDetail(null);
                }}
                className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
                aria-label={tr("Đóng hộp thoại", "Close modal")}
              >
                <X size={18} />
              </button>
            </div>

            <div className="overflow-y-auto p-6">
              {loadingDetail ? (
                <div className="py-8 text-center text-xs text-zinc-400 dark:text-zinc-500 flex flex-col items-center gap-2">
                  <span className="material-symbols-outlined animate-spin text-[24px] text-[#2563EB] dark:text-[#3B82F6]">
                    progress_activity
                  </span>
                  <span>{tr("Đang tải thông tin hợp đồng...", "Loading agreement details...")}</span>
                </div>
              ) : detail ? (
                <div className="space-y-4 text-xs">
                  {/* Full Agreement Timeline */}
                  <RentalTimelineCard
                    source={detail}
                    mode="agreement"
                    variant="compact"
                    embedded
                  />

                  {/* Details Grid */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{t("common.customer", tr("Khách hàng", "Customer"))}</div>
                      <div className="mt-0.5 font-bold text-zinc-950 dark:text-zinc-100">{detail.customerName}</div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">{detail.customerEmail || "—"}</div>
                      <div className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400">{detail.customerPhone || "—"}</div>
                    </div>

                    <div className="rounded-lg border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{tr("Ô kho & Cơ sở", "Unit & Facility")}</div>
                      <div className="mt-0.5 font-mono tabular-nums font-black text-zinc-950 dark:text-zinc-100 text-sm">
                        {detail.unitCode ? tr(`Kho ${detail.unitCode}`, `Unit ${detail.unitCode}`) : tr("Chưa gán kho", "Unassigned")}
                      </div>
                      <div className="text-[11px] text-zinc-600 dark:text-zinc-300">{detail.unitTypeName || tr("Tiêu chuẩn", "Standard")}</div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {detail.facilityName || tr(`Cơ sở #${detail.facilityId || ""}`, `Facility #${detail.facilityId || ""}`)}
                      </div>
                    </div>

                    <div className="rounded-lg border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{tr("Tài chính & Tiền cọc", "Rent & Deposit")}</div>
                      <div className="mt-0.5 font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{formatVnd(detail.monthlyRent)}/{tr("tháng", "mo")}</div>
                      <div className="font-mono tabular-nums text-[11px] text-emerald-700 dark:text-emerald-400">{tr("Cọc:", "Deposit:")} {formatVnd(detail.depositAmount)}</div>
                      <div className={`font-mono tabular-nums text-[11px] font-bold ${detail.totalDebt > 0 ? "text-rose-600 dark:text-rose-400" : "text-zinc-500 dark:text-zinc-400 font-normal"}`}>
                        {tr("Nợ:", "Balance:")} {formatVnd(detail.totalDebt || 0)}
                      </div>
                    </div>
                  </div>

                  {/* Invoices List */}
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                      {tr("Lịch sử hóa đơn", "Invoice History")} ({detail.invoices?.length || 0})
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {(detail.invoices ?? []).length === 0 ? (
                        <p className="text-xs text-zinc-400 dark:text-zinc-500 italic">{tr("Không có hóa đơn ghi nhận.", "No invoices recorded.")}</p>
                      ) : (
                        detail.invoices.map((invoice) => (
                          <div key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-2 text-xs">
                            <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                              {invoice.invoiceNo} <span className="font-normal text-zinc-500 dark:text-zinc-400">· {tr("Hạn", "Due")} {formatDate(invoice.dueDate, isVi)}</span>
                            </span>
                            <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">
                              {formatVnd(invoice.paidAmount)} / {formatVnd(invoice.totalAmount)}
                              <span className="ml-2 font-sans font-semibold text-[10px] text-zinc-500 dark:text-zinc-400">({getAgreementStatusLabel(invoice.status, isVi)})</span>
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Handover & Move-Out Visual Evidence Snapshot */}
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                      {tr("Hồ sơ ảnh bàn giao & đối chiếu trả kho", "Handover Baseline & Move-Out Photo Evidence")}
                    </div>
                    <div className="rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3 space-y-1.5 text-[11px] text-zinc-600 dark:text-zinc-300">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>{tr("Ảnh hiện trạng trước bàn giao (Check-in):", "Pre-handover baseline photos (Check-in):")}</span>
                        <strong className="font-mono tabular-nums text-zinc-950 dark:text-zinc-100">
                          {(detail.checkInInspection?.photoUrls?.length || 0)} {tr("ảnh", "photo(s)")}
                        </strong>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>{tr("Ảnh nghiệm thu trả kho (Check-out):", "Move-out inspection photos (Check-out):")}</span>
                        <strong className="font-mono tabular-nums text-zinc-950 dark:text-zinc-100">
                          {(detail.checkOutInspection?.photoUrls?.length || 0)} {tr("ảnh", "photo(s)")}
                        </strong>
                      </div>
                      <p className="pt-1 border-t border-[#E4E6EC] dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 italic">
                        {tr(
                          "Sau khi bàn giao ô kho, hệ thống không quản lý danh mục đồ đạc khách lưu trữ bên trong; mọi đối chiếu hư hại khi trả kho căn cứ trên ảnh hiện trạng bàn giao và ảnh hiện trường.",
                          "After unit handover, the system does not track stored contents; move-out damage verification relies on pre-handover baseline and return evidence photos."
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Quick Rules Snapshot */}
                  <div className="rounded-lg border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/50 dark:bg-indigo-950/25 p-3 text-xs text-indigo-950 dark:text-indigo-200 flex items-start gap-2.5">
                    <ShieldAlert size={18} className="text-[#2563EB] dark:text-[#3B82F6] shrink-0 mt-0.5" />
                    <div className="text-[11px] leading-relaxed">
                      <strong className="block font-bold text-zinc-950 dark:text-zinc-100">{tr("Nội quy lưu trữ cốt lõi:", "Core Storage Rules:")}</strong>
                      {tr(
                        "Nghiêm cấm lưu trữ chất dễ cháy nổ, bình gas, vũ khí, hàng lậu, động vật sống hoặc dùng ô kho làm nơi cư trú. Quá hạn thanh toán sau 01 ngày hệ thống sẽ tạm dừng quyền mở cửa kho.",
                        "Strictly prohibited: flammables, gas cylinders, weapons, contraband, live animals, or using units as living space. Access is suspended automatically after 1 day overdue."
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-xs text-zinc-400 dark:text-zinc-500">{tr("Không có dữ liệu hợp đồng.", "No agreement data available.")}</p>
              )}
            </div>

            {/* Footer Link to Full Detail Page */}
            {detail && (
              <div className="border-t border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] px-6 py-3.5 shrink-0">
                <Link
                  to={`/manager-agreements/${detail.id}`}
                  className="w-full flex items-center justify-center gap-2 rounded-md bg-[#18181B] hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] text-white font-bold py-2.5 px-4 text-xs transition cursor-pointer"
                >
                  <span>{tr("Xem toàn bộ hợp đồng, điều khoản & nội quy chi tiết", "View Full Agreement, Terms & Facility Rules")}</span>
                  <ExternalLink size={15} />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ManagerAgreements;
