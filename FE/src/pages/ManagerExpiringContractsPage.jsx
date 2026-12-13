import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { Search, RefreshCw, Filter, CheckCircle2, AlertCircle, Clock, CreditCard, ShieldAlert } from "lucide-react";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import managerExpiringContractsService from "../api/managerExpiringContractsService";
import AssignInspectionModal from "../components/AssignInspectionModal";
import { formatVnd } from "../lib/utils";

function formatDate(dateStr, isVi = true) {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  return Number.isNaN(date.getTime()) ? dateStr : date.toLocaleDateString(isVi ? "vi-VN" : "en-US");
}

export default function ManagerExpiringContractsPage() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { facilityId, loading: facilityLoading } = useManagerFacility();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedAgreement, setSelectedAgreement] = useState(null);

  const loadData = async () => {
    if (!facilityId) return;
    setLoading(true);
    setError("");

    try {
      const data = await managerExpiringContractsService.getExpiringCases({
        facilityId: Number(facilityId),
        search: search.trim() || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
      });
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách hợp đồng hết hạn & trả kho.", "Unable to load expiring & move-out contracts."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, statusFilter]);

  // Client-side quick filter
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter !== "all") {
        if (statusFilter === "unassigned" && item.inspectionStatus !== "unassigned") return false;
        if (statusFilter === "inspecting" && item.postInspectionStatus !== "inspecting") return false;
        if (statusFilter === "waiting_bank_info" && item.postInspectionStatus !== "waiting_bank_info") return false;
        if (statusFilter === "waiting_manager_payout" && item.postInspectionStatus !== "waiting_manager_payout") return false;
        if (statusFilter === "waiting_penalty_payment" && item.postInspectionStatus !== "waiting_penalty_payment") return false;
        if (statusFilter === "refunded" && item.postInspectionStatus !== "refunded") return false;
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        item.agreementNo?.toLowerCase().includes(q) ||
        item.customerName?.toLowerCase().includes(q) ||
        item.customerPhone?.toLowerCase().includes(q) ||
        item.unitCode?.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  // Counters
  const counts = useMemo(() => {
    return {
      all: items.length,
      unassigned: items.filter((i) => i.inspectionStatus === "unassigned").length,
      waiting_bank_info: items.filter((i) => i.postInspectionStatus === "waiting_bank_info").length,
      waiting_manager_payout: items.filter((i) => i.postInspectionStatus === "waiting_manager_payout").length,
      waiting_penalty_payment: items.filter((i) => i.postInspectionStatus === "waiting_penalty_payment").length,
      refunded: items.filter((i) => i.postInspectionStatus === "refunded").length,
    };
  }, [items]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[26px] text-zinc-900 dark:text-zinc-100">
              assignment_returned
            </span>
            <h1 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-100">
              {t("nav.expiring_moveout", "Hết hạn & Trả kho")}
            </h1>
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin text-[#2563EB] dark:text-[#3B82F6]" : ""} />
          <span>{t("common.refresh", tr("Làm mới", "Refresh"))}</span>
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div
          onClick={() => setStatusFilter("all")}
          className={`cursor-pointer rounded-lg border p-4 transition ${
            statusFilter === "all"
              ? "border-zinc-800 bg-[#18181B] text-white"
              : "border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] hover:border-zinc-400 dark:hover:border-zinc-700"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${statusFilter === "all" ? "text-zinc-400" : "text-zinc-500 dark:text-zinc-400"}`}>{t("common.all", "Tất cả")}</span>
            <span className={`material-symbols-outlined text-[18px] ${statusFilter === "all" ? "text-[#3B82F6]" : "text-zinc-400"}`}>inventory_2</span>
          </div>
          <div className={`mt-2 font-display font-mono tabular-nums text-2xl font-black ${statusFilter === "all" ? "text-white" : "text-zinc-950 dark:text-zinc-100"}`}>{counts.all}</div>
        </div>

        <div
          onClick={() => setStatusFilter("waiting_bank_info")}
          className={`cursor-pointer rounded-lg border p-4 transition ${
            statusFilter === "waiting_bank_info"
              ? "border-amber-500 bg-amber-50 dark:bg-amber-950/40"
              : "border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] hover:border-amber-400 dark:hover:border-amber-700"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">{t("moveout.waiting_bank", "Chờ khách nhập STK")}</span>
            <Clock size={16} className="text-amber-500" />
          </div>
          <div className="mt-2 font-display font-mono tabular-nums text-2xl font-black text-amber-900 dark:text-amber-300">{counts.waiting_bank_info}</div>
        </div>

        <div
          onClick={() => setStatusFilter("waiting_manager_payout")}
          className={`cursor-pointer rounded-lg border p-4 transition ${
            statusFilter === "waiting_manager_payout"
              ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40"
              : "border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] hover:border-indigo-400 dark:hover:border-indigo-700"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">{t("moveout.waiting_payout", "Chờ chuyển khoản")}</span>
            <CreditCard size={16} className="text-indigo-500" />
          </div>
          <div className="mt-2 font-display font-mono tabular-nums text-2xl font-black text-indigo-900 dark:text-indigo-300">{counts.waiting_manager_payout}</div>
        </div>

        <div
          onClick={() => setStatusFilter("waiting_penalty_payment")}
          className={`cursor-pointer rounded-lg border p-4 transition ${
            statusFilter === "waiting_penalty_payment"
              ? "border-rose-500 bg-rose-50 dark:bg-rose-950/40"
              : "border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] hover:border-rose-400 dark:hover:border-rose-700"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">{t("moveout.waiting_penalty", "Chờ đóng phạt")}</span>
            <ShieldAlert size={16} className="text-rose-500" />
          </div>
          <div className="mt-2 font-display font-mono tabular-nums text-2xl font-black text-rose-900 dark:text-rose-300">{counts.waiting_penalty_payment}</div>
        </div>

        <div
          onClick={() => setStatusFilter("refunded")}
          className={`cursor-pointer rounded-lg border p-4 transition ${
            statusFilter === "refunded"
              ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40"
              : "border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] hover:border-emerald-400 dark:hover:border-emerald-700"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">{t("moveout.refunded", "Đã hoàn cọc")}</span>
            <CheckCircle2 size={16} className="text-emerald-500" />
          </div>
          <div className="mt-2 font-display font-mono tabular-nums text-2xl font-black text-emerald-900 dark:text-emerald-300">{counts.refunded}</div>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Main Table Card */}
      <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] overflow-hidden">
        {/* Search & Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-4">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" size={16} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tr("Tìm theo mã hợp đồng, khách hàng, số điện thoại, kho...", "Search by agreement, customer, phone, unit...")}
              className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] pl-9 pr-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] transition"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {[
              ["all", `${tr("Tất cả", "All")} (${counts.all})`],
              ["unassigned", `${tr("Chờ phân công", "Unassigned")} (${counts.unassigned})`],
              ["waiting_bank_info", `${t("moveout.waiting_bank", tr("Chờ khách nhập STK", "Awaiting Bank Info"))} (${counts.waiting_bank_info})`],
              ["waiting_manager_payout", `${t("moveout.waiting_payout", tr("Chờ chuyển khoản", "Awaiting Payout"))} (${counts.waiting_manager_payout})`],
              ["waiting_penalty_payment", `${t("moveout.waiting_penalty", tr("Chờ đóng phạt", "Awaiting Penalty"))} (${counts.waiting_penalty_payment})`],
              ["refunded", `${t("moveout.refunded", tr("Đã hoàn cọc", "Deposit Refunded"))} (${counts.refunded})`],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`whitespace-nowrap rounded-md border px-3 py-1.5 font-semibold transition cursor-pointer ${
                  statusFilter === key
                    ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                    : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] text-zinc-600 dark:text-zinc-300 hover:bg-[#ECEEF2] dark:hover:bg-zinc-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th className="px-4 py-3.5">{t("manager.contract_and_customer", tr("Hợp đồng & Khách hàng", "Contract & Customer"))}</th>
                <th className="px-4 py-3.5">{t("manager.storage_unit", tr("Ô kho", "Storage Unit"))}</th>
                <th className="px-4 py-3.5">{t("manager.expire_or_moveout_date", tr("Hạn / Yêu cầu trả", "Expiry / Move-out"))}</th>
                <th className="px-4 py-3.5 text-right">{tr("Tiền cọc", "Deposit")}</th>
                <th className="px-4 py-3.5">{t("manager.inspection_staff", tr("Nhân viên nghiệm thu", "Inspection Staff"))}</th>
                <th className="px-4 py-3.5 text-center">{tr("Tiến trình sau nghiệm thu", "Post-Inspection Status")}</th>
                <th className="px-4 py-3.5 text-right">{t("manager.actions", tr("Thao tác", "Actions"))}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800 text-zinc-700 dark:text-zinc-300">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-xs text-zinc-400 dark:text-zinc-500">
                    <span className="material-symbols-outlined animate-spin text-[28px] text-[#2563EB] dark:text-[#3B82F6] block mb-2">
                      progress_activity
                    </span>
                    {t("manager.expiring_loading", "Đang tải danh sách hợp đồng hết hạn...")}
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-xs text-zinc-400 dark:text-zinc-500">
                    <span className="material-symbols-outlined text-[36px] text-zinc-300 dark:text-zinc-700 block mb-1">
                      inbox
                    </span>
                    {t("manager.expiring_empty", "Không tìm thấy hợp đồng nào phù hợp.")}
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id} className="transition hover:bg-[#F4F5F8]/70 dark:hover:bg-zinc-900/60">
                    {/* Hợp đồng & Khách hàng */}
                    <td className="px-4 py-3">
                      <div className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{item.agreementNo}</div>
                      <div className="font-semibold text-zinc-700 dark:text-zinc-300 mt-0.5">{item.customerName}</div>
                      <div className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400">{item.customerPhone || "—"}</div>
                    </td>

                    {/* Ô kho */}
                    <td className="px-4 py-3">
                      <span className="inline-block whitespace-nowrap font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 bg-[#F4F5F8] dark:bg-[#18181B] px-2 py-0.5 rounded-sm border border-[#D4D7DF] dark:border-zinc-700">
                        {tr("Kho", "Unit")} {item.unitCode}
                      </span>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">{item.unitTypeName || tr("Tiêu chuẩn", "Standard")}</div>
                    </td>

                    {/* Hạn hợp đồng / Ngày trả */}
                    <td className="px-4 py-3">
                      <div className="font-mono tabular-nums font-medium text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                        {tr("Hạn:", "Ends:")} {formatDate(item.endDate, isVi)}
                      </div>
                      {item.isMoveOutRequested ? (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap font-mono tabular-nums text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 px-1.5 py-0.5 rounded-sm border border-amber-200 dark:border-amber-800 mt-1">
                          <span className="material-symbols-outlined text-[12px]">schedule</span>
                          {tr("Khách xin trả:", "Move-out requested:")} {formatDate(item.requestedMoveOutDate, isVi)}
                        </span>
                      ) : (
                        <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block mt-0.5">{tr("Đến kỳ hết hạn", "Scheduled expiry")}</span>
                      )}
                    </td>

                    {/* Tiền cọc */}
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{formatVnd(item.depositAmount || 0)}</span>
                    </td>

                    {/* Nhân viên nghiệm thu */}
                    <td className="px-4 py-3">
                      {item.assignedStaffName ? (
                        <div className="flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[16px] text-emerald-600 dark:text-emerald-400">
                            assignment_ind
                          </span>
                          <span className="font-medium text-zinc-900 dark:text-zinc-100">{item.assignedStaffName}</span>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded-sm border border-rose-200 dark:border-rose-800">
                          <span className="material-symbols-outlined text-[12px]">person_off</span>
                          {tr("Chưa phân công", "Unassigned")}
                        </span>
                      )}
                    </td>

                    {/* Tiến trình sau nghiệm thu */}
                    <td className="px-4 py-3 text-center">
                      {item.postInspectionStatus === "refunded" ? (
                        <div className="inline-flex flex-col items-center">
                          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <span className="material-symbols-outlined text-[15px] text-emerald-600 dark:text-emerald-400">task_alt</span>
                            {t("moveout.refunded", tr("Đã hoàn cọc", "Deposit Refunded"))}
                          </span>
                          {item.refundAmount > 0 && (
                            <span className="font-mono tabular-nums text-[11px] font-bold text-emerald-800 dark:text-emerald-300 mt-0.5">
                              {formatVnd(item.refundAmount)}
                            </span>
                          )}
                        </div>
                      ) : item.postInspectionStatus === "waiting_manager_payout" ? (
                        <div className="inline-flex flex-col items-center">
                          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-0.5 text-xs font-bold text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            <span className="material-symbols-outlined text-[15px] text-indigo-600 dark:text-indigo-400">payments</span>
                            {tr("Chờ quản lý chuyển khoản", "Awaiting Manager Payout")}
                          </span>
                          <span className="font-mono tabular-nums text-[10px] text-indigo-700 dark:text-indigo-300 mt-0.5 whitespace-nowrap">
                            {tr("Cần hoàn cọc:", "Refund due:")} {formatVnd(item.refundAmount || item.depositAmount)}
                          </span>
                        </div>
                      ) : item.postInspectionStatus === "waiting_bank_info" ? (
                        <div className="inline-flex flex-col items-center">
                          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm bg-amber-50 dark:bg-amber-950/50 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            <span className="material-symbols-outlined text-[15px] text-amber-600 dark:text-amber-400">account_balance</span>
                            {tr("Đang chờ khách nhập STK", "Awaiting Customer Bank Info")}
                          </span>
                          <span className="font-mono tabular-nums text-[10px] text-amber-700 dark:text-amber-400 mt-0.5 whitespace-nowrap">
                            {tr("Cần hoàn cọc:", "Refund due:")} {formatVnd(item.refundAmount || item.depositAmount)}
                          </span>
                        </div>
                      ) : item.postInspectionStatus === "waiting_penalty_payment" ? (
                        <div className="inline-flex flex-col items-center">
                          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm bg-rose-50 dark:bg-rose-950/50 px-2.5 py-0.5 text-xs font-bold text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                            <span className="material-symbols-outlined text-[15px] text-rose-600 dark:text-rose-400">gavel</span>
                            {tr("Đang chờ khách đóng phạt", "Awaiting Penalty Payment")}
                          </span>
                          {item.penaltyAmount > 0 && (
                            <span className="font-mono tabular-nums text-[11px] font-bold text-rose-800 dark:text-rose-300 mt-0.5 whitespace-nowrap">
                              {tr("Thu thêm:", "Additional due:")} {formatVnd(item.penaltyAmount)}
                            </span>
                          )}
                        </div>
                      ) : item.postInspectionStatus === "inspecting" ? (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                          <span className="material-symbols-outlined text-[14px]">pending_actions</span>
                          {tr("Đang kiểm tra kho", "Inspecting Unit")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                          <span className="material-symbols-outlined text-[14px]">hourglass_empty</span>
                          {tr("Chờ nghiệm thu", "Pending Inspection")}
                        </span>
                      )}
                    </td>

                    {/* Hành động */}
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {item.postInspectionStatus === "refunded" || item.status === "completed" ? (
                          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm bg-emerald-50 dark:bg-emerald-950/50 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <span className="material-symbols-outlined text-[15px]">check_circle</span>
                            <span>{tr("Đã hoàn tất", "Completed")}</span>
                          </span>
                        ) : item.postInspectionStatus === "waiting_manager_payout" ? (
                          <Link
                            to="/manager-refunds"
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#18181B] hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] text-white px-3 py-1.5 text-xs font-bold transition cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">send_money</span>
                            <span>{tr("Duyệt chuyển tiền", "Process Payout")}</span>
                          </Link>
                        ) : item.inspectionStatus === "completed" || item.inspectionStatus === "inspected" ? (
                          <button
                            type="button"
                            disabled
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 px-3 py-1.5 text-xs font-bold border border-[#D4D7DF] dark:border-zinc-700 cursor-not-allowed"
                          >
                            <span className="material-symbols-outlined text-[15px]">verified</span>
                            <span>{tr("Đã nghiệm thu", "Inspected")}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedAgreement(item)}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3 py-1.5 text-xs font-bold transition cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[15px]">fact_check</span>
                            <span>{item.assignedStaffId ? tr("Phân công lại", "Reassign Staff") : tr("Phân công kiểm tra kho", "Assign Inspection")}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Phân công kiểm tra kho */}
      {selectedAgreement && (
        <AssignInspectionModal
          isOpen={Boolean(selectedAgreement)}
          agreement={selectedAgreement}
          facilityId={facilityId || selectedAgreement?.facilityId}
          onClose={() => setSelectedAgreement(null)}
          onSuccess={() => {
            setSelectedAgreement(null);
            loadData();
          }}
        />
      )}
    </div>
  );
}
