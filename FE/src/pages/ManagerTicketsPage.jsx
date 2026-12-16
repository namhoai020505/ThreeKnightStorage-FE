import { useState, useEffect, useMemo, useRef } from "react";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { useLanguage } from "../context/LanguageContext";
import { useSignalR } from "../context/SignalRContext";
import managerTicketService from "../api/managerTicketService";
import AssignStaffModal from "../components/AssignStaffModal";
import EmergencyReassignModal from "../components/EmergencyReassignModal";
import StaffTicketReply from "../components/StaffTicketReply";
import ManagerTicketChargeSection from "../components/ManagerTicketChargeSection";
import ManagerCreateTicketModal from "../components/ManagerCreateTicketModal";
import ManagerPcccInspectionModal from "../components/ManagerPcccInspectionModal";
import { formatPcccDisplaySubject, isPcccInspectionTicket } from "../constants/pcccInspection";

// Helper: Tách mã ô kho và hậu tố trạng thái (vd: "A-901-OCCUPIED" -> "A-901" kèm badge "Đang thuê")
function formatUnitCodeDisplay(rawCode, isVi = true) {
  if (!rawCode) return { code: "—", badge: null };
  const str = String(rawCode).trim();
  const match = str.match(/^(.*?)(?:-(PENDING-INSPECT|OCCUPIED|AVAILABLE|MAINTENANCE|CLEANING))$/i);
  if (match) {
    const code = match[1];
    const suffix = match[2].toUpperCase();
    let badgeLabel = suffix;
    let badgeClass = "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-[#D4D7DF] dark:border-zinc-700";
    if (suffix === "PENDING-INSPECT") {
      badgeLabel = isVi ? "Chờ kiểm tra" : "Pending Inspection";
      badgeClass = "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800";
    } else if (suffix === "OCCUPIED") {
      badgeLabel = isVi ? "Đang thuê" : "Occupied";
      badgeClass = "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800";
    } else if (suffix === "AVAILABLE") {
      badgeLabel = isVi ? "Khả dụng" : "Available";
      badgeClass = "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";
    } else if (suffix === "MAINTENANCE") {
      badgeLabel = isVi ? "Bảo trì" : "Maintenance";
      badgeClass = "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800";
    } else if (suffix === "CLEANING") {
      badgeLabel = isVi ? "Đang dọn dẹp" : "Cleaning";
      badgeClass = "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800";
    }
    return { code, badge: { label: badgeLabel, className: badgeClass } };
  }
  return { code: str, badge: null };
}

// Helper: Phân tích trạng thái duy nhất của Ticket để tránh hiển thị nhiều badge mâu thuẫn
function getTicketStage(ticket) {
  const rawStatus = String(ticket.status || "").toLowerCase();
  const isClosed = rawStatus === "closed" || rawStatus === "cancelled";
  const isResolved =
    !isClosed &&
    (rawStatus === "resolved" ||
      rawStatus === "completed" ||
      ticket.reportResult === "Resolved");
  const isSevere =
    !isClosed &&
    !isResolved &&
    (ticket.reportResult === "Severe_Need_Relocation" ||
      rawStatus.includes("severe") ||
      rawStatus.includes("relocation"));
  const isAssigned =
    !isClosed &&
    !isResolved &&
    !isSevere &&
    (rawStatus === "assigned" ||
      rawStatus === "in_progress" ||
      Boolean(ticket.assignedEmployeeId || ticket.assignedEmployeeName));
  const isPendingReview = !isClosed && !isResolved && !isSevere && !isAssigned;

  return {
    isClosed,
    isResolved,
    isSevere,
    isAssigned,
    isPendingReview,
  };
}

// Helper: Trọng số sắp xếp ưu tiên hiển thị công việc (Khẩn Check-in -> Hư hỏng nặng -> Chờ duyệt -> Đang xử lý -> Xong -> Đóng)
function isUrgentCheckInTicket(ticket) {
  return ticket?.priority === "urgent" || String(ticket?.subject || "").startsWith("[URGENT CHECK-IN]");
}

function getTicketPriorityScore(ticket) {
  const stage = getTicketStage(ticket);
  if (isUrgentCheckInTicket(ticket) && !stage.isResolved && !stage.isClosed) return 0;
  if (stage.isSevere) return 1;
  if (stage.isPendingReview) return 2;
  if (stage.isAssigned) return 3;
  if (stage.isResolved) return 4;
  if (stage.isClosed) return 5;
  return 6;
}

// Helper: Tìm tên nhân viên phụ trách từ thuộc tính hoặc nội dung báo cáo
function resolveAssignedStaffName(ticket) {
  if (ticket.assignedEmployeeName) return ticket.assignedEmployeeName;
  const text = `${ticket.resolution || ""} ${ticket.reportNote || ""} ${ticket.notes || ""} ${ticket.description || ""}`;
  const match = text.match(/\[(?:Staff Inspection Report -|Báo cáo Staff)\s*([^\]]+)\]/i);
  if (match) return match[1].trim();
  return null;
}

export default function ManagerTicketsPage() {
  const { t, formatDate, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { activeFacility, facilityId } = useManagerFacility();
  const { subscribe, joinFacility, recentEvent } = useSignalR();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [error, setError] = useState("");
  const [toastMsg, setToastMsg] = useState("");
  const [closingTicketId, setClosingTicketId] = useState(null);

  // Modals state
  const [assigningTicket, setAssigningTicket] = useState(null);
  const [emergencyTicket, setEmergencyTicket] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPcccModal, setShowPcccModal] = useState(false);

  const requestId = useRef(0);

  const statusFilters = useMemo(
    () => [
      { key: "", label: t("tickets.tab_all", "Tất cả") },
      { key: "pccc", label: tr("PCCC & An ninh định kỳ", "Periodic PCCC & Safety") },
      { key: "pending_manager_review", label: t("tickets.tab_pending", "Chờ Manager duyệt") },
      { key: "in_progress", label: t("tickets.tab_assigned", "Đang xử lý / Đã giao Staff") },
      { key: "severe_need_relocation", label: t("tickets.tab_severe", "Hư hỏng nặng (Đổi kho)") },
      { key: "resolved", label: t("tickets.tab_resolved", "Đã xử lý xong") },
      { key: "closed", label: t("tickets.tab_closed", "Đã đóng") },
    ],
    [t, isVi]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadTickets = async () => {
    if (!facilityId) return;
    const cur = ++requestId.current;
    setLoading(true);
    setError("");

    try {
      const data = await managerTicketService.getTickets({
        facilityId,
        status: statusFilter && statusFilter !== "pccc" ? statusFilter : undefined,
        search: debouncedSearch.trim() || undefined,
      });

      if (cur === requestId.current) {
        setTickets(Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : []));
      }
    } catch (err) {
      if (cur === requestId.current) {
        setError(err.message || t("common.no_data", "Không thể tải danh sách ticket cơ sở."));
      }
    } finally {
      if (cur === requestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, statusFilter, debouncedSearch]);

  // Join facility group and listen to SignalR updates
  useEffect(() => {
    if (facilityId) {
      joinFacility(facilityId);
    }
    const unsub = subscribe("TicketUpdated", () => {
      loadTickets();
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId]);

  useEffect(() => {
    if (!recentEvent) return;
    if (recentEvent.type === "ticket" || recentEvent.type === "task") {
      loadTickets();
    }
  }, [recentEvent]);

  // Client-side filtering & sorting
  const filteredTickets = useMemo(() => {
    let list = [...tickets];

    if (debouncedSearch.trim()) {
      const q = debouncedSearch.trim().toLowerCase();
      list = list.filter(
        (t) =>
          String(t.ticketNo || t.id).toLowerCase().includes(q) ||
          (t.subject || "").toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q) ||
          (t.unitCode || "").toLowerCase().includes(q) ||
          (t.customerName || "").toLowerCase().includes(q) ||
          (t.agreementNo || "").toLowerCase().includes(q)
      );
    }

    if (statusFilter) {
      list = list.filter((t) => {
        if (statusFilter === "pccc") return isPcccInspectionTicket(t);
        const stage = getTicketStage(t);
        if (statusFilter === "pending_manager_review") return stage.isPendingReview;
        if (statusFilter === "in_progress") return stage.isAssigned;
        if (statusFilter === "severe_need_relocation") return stage.isSevere;
        if (statusFilter === "resolved") return stage.isResolved;
        if (statusFilter === "closed") return stage.isClosed;
        return true;
      });
    }

    // Sắp xếp ưu tiên: Vé cần hành động lên đầu, vé Đã xong/Đã đóng đẩy xuống cuối
    list.sort((a, b) => {
      const scoreA = getTicketPriorityScore(a);
      const scoreB = getTicketPriorityScore(b);
      if (scoreA !== scoreB) {
        return scoreA - scoreB;
      }
      const dateA = new Date(a.createdAt || 0).getTime();
      const dateB = new Date(b.createdAt || 0).getTime();
      return dateB - dateA;
    });

    return list;
  }, [tickets, debouncedSearch, statusFilter]);

  // Counters
  const pendingReviewCount = useMemo(() => {
    return tickets.filter((t) => getTicketStage(t).isPendingReview).length;
  }, [tickets]);

  const severeRelocationCount = useMemo(() => {
    return tickets.filter((t) => getTicketStage(t).isSevere).length;
  }, [tickets]);

  const pcccCount = useMemo(() => {
    return tickets.filter((t) => isPcccInspectionTicket(t)).length;
  }, [tickets]);

  function handleAssignSuccess(assignedStaff) {
    setAssigningTicket(null);
    const staffLabel = assignedStaff?.fullName || tr("nhân viên", "staff member");
    setToastMsg(tr(`Giao việc thành công cho ${staffLabel}.`, `Successfully assigned task to ${staffLabel}.`));
    loadTickets();
  }

  function handleEmergencyReassignSuccess(reassignData) {
    const unitLabel = reassignData.newUnitCode || tr("mới", "new unit");
    setToastMsg(
      tr(
        `Đã đổi kho khẩn cấp sang kho ${unitLabel} thành công (Chi phí: 0 VNĐ).`,
        `Emergency unit reassignment to ${unitLabel} succeeded (Fee: 0 VND).`
      )
    );
    loadTickets();
  }

  async function handleCloseTicket(ticketId) {
    if (!ticketId || closingTicketId) return;
    setClosingTicketId(ticketId);
    setError("");
    try {
      await managerTicketService.closeTicket(ticketId);
      setToastMsg(tr(`Đã đóng Ticket #${ticketId} thành công.`, `Ticket #${ticketId} closed successfully.`));
      loadTickets();
    } catch (err) {
      setError(err.message || tr("Không thể đóng ticket.", "Unable to close ticket."));
    } finally {
      setClosingTicketId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-100">
              {t("tickets.title", "Điều phối Ticket sự cố & Đổi kho khẩn cấp")}
            </h1>
            {pendingReviewCount > 0 && (
              <span className="rounded-sm border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 font-mono tabular-nums text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                {pendingReviewCount} {t("tickets.need_review", "cần duyệt")}
              </span>
            )}
            {severeRelocationCount > 0 && (
              <span className="rounded-sm border border-rose-300 dark:border-rose-700 bg-rose-600 px-2 py-0.5 font-mono tabular-nums text-[11px] font-extrabold text-white">
                {severeRelocationCount} {t("tickets.urgent_relocation", "đổi kho khẩn cấp")}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {t("common.facility", tr("Cơ sở", "Facility"))}:{" "}
            <strong className="text-zinc-900 dark:text-zinc-200">
              {activeFacility?.name
                ? `${activeFacility.name} (${activeFacility.code || `ID: ${facilityId}`})`
                : facilityId
                ? tr(`Cơ sở #${facilityId}`, `Facility #${facilityId}`)
                : t("common.all", tr("Tất cả cơ sở", "All Facilities"))}
            </strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPcccModal(true)}
            disabled={!facilityId}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#27272A] disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">local_fire_department</span>
            <span>{tr("Giao kiểm tra PCCC định kỳ", "Assign PCCC Inspection")}</span>
          </button>
          <button
            type="button"
            onClick={loadTickets}
            disabled={loading}
            className="min-h-[38px] whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            {loading ? t("common.loading", tr("Đang tải...", "Loading...")) : t("common.refresh", tr("Làm mới", "Refresh"))}
          </button>
        </div>
      </div>

      {toastMsg && (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs font-bold text-emerald-900 dark:text-emerald-200">
          <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-[18px]">verified</span>
          <span>{toastMsg}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs font-bold text-rose-800 dark:text-rose-200">
          <span className="material-symbols-outlined text-rose-600 dark:text-rose-400 text-[18px]">error</span>
          <span>{error}</span>
        </div>
      )}

      {/* Filter bar */}
      <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4 space-y-3">
        {/* Status Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 w-24">
            {t("common.status", "Trạng thái")}:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {statusFilters.map((pill) => {
              const isSelected = statusFilter === pill.key;
              const isPending = pill.key === "pending_manager_review";
              const isSevere = pill.key === "severe_need_relocation";

              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setStatusFilter(pill.key)}
                  className={`relative whitespace-nowrap rounded-md border px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    isSelected
                      ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                      : isPending && pendingReviewCount > 0
                      ? "border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/80 font-bold"
                      : isSevere && severeRelocationCount > 0
                      ? "border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/80 font-bold"
                      : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-800"
                  }`}
                >
                  <span>{pill.label}</span>
                  {isPending && pendingReviewCount > 0 && (
                    <span className="ml-1.5 rounded-sm bg-amber-500 text-white px-1.5 py-0.2 font-mono tabular-nums text-[10px] font-bold">
                      {pendingReviewCount}
                    </span>
                  )}
                  {isSevere && severeRelocationCount > 0 && (
                    <span className="ml-1.5 rounded-sm bg-rose-600 text-white px-1.5 py-0.2 font-mono tabular-nums text-[10px] font-bold">
                      {severeRelocationCount}
                    </span>
                  )}
                  {pill.key === "pccc" && pcccCount > 0 && (
                    <span className="ml-1.5 rounded-sm bg-amber-600 text-white px-1.5 py-0.2 font-mono tabular-nums text-[10px] font-bold">
                      {pcccCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3">
          <span className="material-symbols-outlined text-zinc-400 text-[18px]">search</span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("common.search", "Tìm theo mã ticket, tên khách, số điện thoại, kho, hợp đồng...")}
            className="w-full text-xs text-zinc-900 dark:text-zinc-100 outline-none bg-transparent placeholder-zinc-400"
          />
        </div>
      </div>

      {/* Tickets List */}
      <section aria-label={tr("Danh sách phiếu hỗ trợ của quản lý", "Manager tickets list")} className="space-y-4">
        {loading ? (
          <p className="p-8 text-center text-xs text-zinc-400 dark:text-zinc-500">{t("common.loading", "Đang tải danh sách ticket...")}</p>
        ) : filteredTickets.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center text-zinc-500 dark:text-zinc-400 space-y-2">
            <span className="material-symbols-outlined text-4xl text-zinc-300 dark:text-zinc-700">inbox</span>
            <p className="font-display font-semibold text-zinc-700 dark:text-zinc-300">{t("common.no_data", "Không có ticket nào cần xử lý.")}</p>
            <p className="text-xs text-zinc-400 dark:text-zinc-500">
              {t("tickets.desc_empty", "Các sự cố do khách hàng báo lên hoặc yêu cầu đổi kho sẽ hiển thị tại đây.")}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredTickets.map((ticket) => {
              const stage = getTicketStage(ticket);
              const isUrgent = isUrgentCheckInTicket(ticket) && !stage.isResolved && !stage.isClosed;
              const staffName = resolveAssignedStaffName(ticket);
              const formattedUnit = formatUnitCodeDisplay(ticket.unitCode, isVi);

              return (
                <article
                  key={ticket.id}
                  className={`rounded-lg border p-5 transition flex flex-col justify-between ${
                    isUrgent || stage.isSevere
                      ? "border-rose-300 dark:border-rose-800 bg-white dark:bg-[#121216]"
                      : stage.isPendingReview
                      ? "border-amber-300 dark:border-amber-800 bg-white dark:bg-[#121216]"
                      : stage.isClosed
                      ? "border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8]/60 dark:bg-[#121216]/70 opacity-90"
                      : "border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216]"
                  }`}
                >
                  <div>
                    {/* Header: Chỉ hiển thị DUY NHẤT 1 Badge trạng thái chính */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 pb-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono tabular-nums text-sm font-bold text-zinc-950 dark:text-zinc-100">
                          {ticket.ticketNo || `#${ticket.id}`}
                        </span>

                        {stage.isClosed && (
                          <span className="inline-flex items-center gap-1 rounded-sm bg-[#F4F5F8] dark:bg-zinc-800 px-2 py-0.5 text-[10px] font-bold text-zinc-700 dark:text-zinc-300 border border-[#D4D7DF] dark:border-zinc-700">
                            <span className="material-symbols-outlined text-[12px] text-zinc-500">lock</span>
                            <span>{t("status.closed", "Đã đóng")}</span>
                          </span>
                        )}

                        {stage.isResolved && (
                          <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            <span className="material-symbols-outlined text-[12px] text-emerald-600 dark:text-emerald-400">check_circle</span>
                            <span>{t("status.resolved", "Đã xử lý xong (Hoàn thành)")}</span>
                          </span>
                        )}

                        {stage.isSevere && (
                          <span className="inline-flex items-center gap-1 rounded-sm bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 text-[10px] font-bold text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                            <span className="material-symbols-outlined text-[12px] text-rose-600 dark:text-rose-400">warning</span>
                            <span>{t("status.severe_need_relocation", "Hư hỏng nặng (Cần đổi kho)")}</span>
                          </span>
                        )}

                        {stage.isAssigned && (
                          <span className="inline-flex items-center gap-1 rounded-sm bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 text-[10px] font-bold text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            <span className="material-symbols-outlined text-[12px] text-indigo-600 dark:text-indigo-400">pending</span>
                            <span>{t("status.in_progress", "Đang xử lý")}</span>
                          </span>
                        )}

                        {stage.isPendingReview && (
                          <span className="inline-flex items-center gap-1 rounded-sm bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            <span className="material-symbols-outlined text-[12px] text-amber-700 dark:text-amber-400">schedule</span>
                            <span>{t("status.pending_manager_review", "Chờ Manager duyệt")}</span>
                          </span>
                        )}
                      </div>

                      <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 capitalize">
                        {ticket.category || t("tickets.category_default", "Sự cố thiết bị")}
                      </span>
                    </div>

                    {/* Subject & Description */}
                    <div className="mt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {isPcccInspectionTicket(ticket) && (
                          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-extrabold text-[#D97706] dark:border-amber-800 dark:bg-amber-950/60 dark:text-[#FCD34D]">
                            <span className="material-symbols-outlined text-[12px]" aria-hidden="true">local_fire_department</span>
                            <span>{tr("PCCC & AN NINH ĐỊNH KỲ", "PERIODIC PCCC & SAFETY")}</span>
                          </span>
                        )}
                        {(ticket.priority === "urgent" || String(ticket.subject || "").startsWith("[URGENT CHECK-IN]")) && (
                          <span className="inline-flex items-center whitespace-nowrap rounded-sm bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                            {isPcccInspectionTicket(ticket)
                              ? tr("KHẨN • PCCC", "URGENT • PCCC")
                              : tr("KHẨN • CHECK-IN", "URGENT • CHECK-IN")}
                          </span>
                        )}
                        <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                          {isPcccInspectionTicket(ticket)
                            ? formatPcccDisplaySubject(ticket.subject)
                            : ticket.subject || t("tickets.subject_default", tr("Sự cố phản ánh từ khách hàng", "Customer Incident Report"))}
                        </h2>
                      </div>
                      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed whitespace-pre-wrap">
                        {ticket.description || t("common.no_data", tr("Không có mô tả chi tiết.", "No detailed description."))}
                      </p>
                    </div>

                    {/* Meta info */}
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs border-t border-[#E4E6EC] dark:border-zinc-800 pt-2.5">
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          {isPcccInspectionTicket(ticket)
                            ? tr("Phạm vi kiểm tra", "Audit Scope")
                            : t("common.customer", tr("Khách hàng", "Customer"))}
                        </dt>
                        <dd className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {isPcccInspectionTicket(ticket)
                            ? tr("Nội bộ điểm kho (PCCC)", "Internal Facility Audit")
                            : ticket.customerName || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          {isPcccInspectionTicket(ticket)
                            ? tr("Đối tượng nhận báo cáo", "Report Recipient")
                            : t("common.phone", tr("Số điện thoại", "Phone"))}
                        </dt>
                        <dd className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {isPcccInspectionTicket(ticket)
                            ? tr("Quản lý cơ sở", "Facility Manager")
                            : ticket.customerPhone || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{t("tickets.current_unit", tr("Ô kho hiện tại", "Current Unit"))}</dt>
                        <dd className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 truncate flex items-center gap-1.5">
                          <span>{ticket.unitCode ? tr(`Kho ${formattedUnit.code}`, `Unit ${formattedUnit.code}`) : "—"}</span>
                          {formattedUnit.badge && (
                            <span className={`font-sans whitespace-nowrap px-1.5 py-0.2 rounded-sm text-[10px] font-semibold border ${formattedUnit.badge.className}`}>
                              {formattedUnit.badge.label}
                            </span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{t("common.agreement", tr("Hợp đồng", "Agreement"))}</dt>
                        <dd className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300 truncate">{ticket.agreementNo || `#${ticket.id}`}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{t("tickets.assigned_staff", tr("Nhân viên phụ trách", "Assigned Staff"))}</dt>
                        <dd className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {staffName ? (
                            <span className="text-[#2563EB] dark:text-[#3B82F6] font-bold">
                              {staffName}
                              {stage.isResolved || stage.isClosed ? (
                                <span className="ml-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">({tr("Đã xử lý", "Handled")})</span>
                              ) : (
                                <span className="ml-1 text-[11px] text-indigo-600 dark:text-indigo-400 font-normal">({tr("Đang phụ trách", "In charge")})</span>
                              )}
                            </span>
                          ) : stage.isResolved || stage.isClosed ? (
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium italic">{t("status.auto_completed", tr("Tự động hoàn tất", "Auto-completed"))}</span>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-400 font-bold italic">{t("tickets.not_assigned", tr("Chưa giao Staff", "Unassigned"))}</span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{t("tickets.created_at", tr("Thời gian tạo", "Created At"))}</dt>
                        <dd className="font-mono tabular-nums text-zinc-600 dark:text-zinc-400 truncate">{formatDate(ticket.createdAt)}</dd>
                      </div>
                    </dl>

                    {/* BÁO CÁO TỪ STAFF (NẾU ĐÃ CÓ BÁO CÁO) */}
                    {stage.isSevere && (
                      <div className="mt-3 rounded-lg bg-rose-50 dark:bg-rose-950/35 border border-rose-300 dark:border-rose-800 p-3 text-xs text-rose-950 dark:text-rose-100 space-y-1.5">
                        <div className="flex items-center gap-1.5 font-display font-extrabold text-rose-800 dark:text-rose-300 text-sm">
                          <span className="material-symbols-outlined text-[18px] text-rose-600 dark:text-rose-400">error</span>
                          <span>
                            {tr(
                              "BÁO CÁO TỪ STAFF: HƯ HỎNG NẶNG (Cần đổi kho)",
                              "STAFF REPORT: SEVERE DAMAGE (Relocation Required)"
                            )}
                          </span>
                        </div>
                        <p className="text-zinc-800 dark:text-zinc-200">
                          {ticket.reportNote ||
                            ticket.notes ||
                            tr(
                              "Kho bị sự cố nghiêm trọng không thể khắc phục tại chỗ. Yêu cầu Quản lý cơ sở đổi sang ô kho tương đương cho khách.",
                              "Unit suffered severe damage that cannot be repaired on-site. Facility Manager must relocate the customer to an equivalent unit."
                            )}
                        </p>
                        <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300 pt-0.5">
                          {tr(
                            "→ Cần xử lý: Bấm nút “Đổi kho khẩn cấp (0đ)” bên dưới để cấp ô kho mới và sinh mã PIN/QR cho khách.",
                            "→ Action needed: Click “Emergency Reassign (0 VND)” below to assign a new unit and generate new PIN/QR credentials."
                          )}
                        </div>
                      </div>
                    )}

                    {stage.isResolved && (
                      <div className="mt-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-2.5 text-xs text-emerald-950 dark:text-emerald-100 space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                          <span className="material-symbols-outlined text-[16px] text-emerald-600 dark:text-emerald-400">done_all</span>
                          <span>
                            {tr("Báo cáo Staff: Đã sửa / dọn dẹp xong", "Staff Report: Repaired / Resolved")}
                          </span>
                        </div>
                        <p className="text-zinc-700 dark:text-zinc-300">
                          {ticket.reportNote || ticket.resolution || tr("Sự cố đã được khắc phục hoàn tất.", "Incident has been fully resolved.")}
                        </p>
                      </div>
                    )}

                    {/* Ảnh nghiệm thu / hiện trường nếu có */}
                    {Array.isArray(ticket.evidenceUrls) && ticket.evidenceUrls.length > 0 && (
                      <div className="mt-2.5">
                        <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase block mb-1">
                          {tr(
                            `Ảnh hiện trường từ Staff (${ticket.evidenceUrls.length}):`,
                            `Staff Field Evidence (${ticket.evidenceUrls.length}):`
                          )}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {ticket.evidenceUrls.map((url, i) => (
                            <a
                              key={i}
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="h-12 w-12 rounded-md border border-[#D4D7DF] dark:border-zinc-700 overflow-hidden block hover:opacity-80 transition"
                            >
                              <img src={url} alt={tr(`Bằng chứng ${i + 1}`, `Evidence ${i + 1}`)} className="h-full w-full object-cover" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* ACTION BAR: Ẩn hoàn toàn nút giao việc khi đã resolved hoặc closed */}
                  <div className="mt-4 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
                    {stage.isClosed ? (
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 font-semibold italic flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px] text-zinc-400">lock</span>
                        <span>{t("tickets.closed_no_action", "Ticket đã đóng")}</span>
                      </div>
                    ) : stage.isResolved ? (
                      <>
                        <div className="text-xs text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[18px] text-emerald-600 dark:text-emerald-400">task_alt</span>
                          <span>{t("tickets.resolved_notice", "Sự cố đã hoàn tất xử lý")}</span>
                        </div>

                        <button
                          type="button"
                          disabled={closingTicketId === ticket.id}
                          onClick={() => handleCloseTicket(ticket.id)}
                          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 px-3 py-1.5 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                          title={tr("Đóng Ticket lưu trữ hồ sơ", "Close and archive ticket")}
                        >
                          <span className="material-symbols-outlined text-[16px] text-zinc-500">check</span>
                          <span>{closingTicketId === ticket.id ? tr("Đang đóng...", "Closing...") : tr("Đóng Ticket", "Close Ticket")}</span>
                        </button>
                      </>
                    ) : (
                      <>
                        {/* Nút Giao việc / Đổi Staff */}
                        <button
                          type="button"
                          onClick={() => setAssigningTicket(ticket)}
                          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                            stage.isPendingReview
                              ? "bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
                              : "border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800"
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]">assignment_ind</span>
                          <span>
                            {ticket.assignedEmployeeId || staffName
                              ? t("common.assign_staff_change", "Đổi Staff khác")
                              : t("common.assign_staff", "Giao việc cho Staff")}
                          </span>
                        </button>

                        {/* NÚT LÀM NỔI BẬT: Đổi kho khẩn cấp (0đ) khi Severe_Need_Relocation */}
                        {stage.isSevere && (
                          <button
                            type="button"
                            onClick={() => setEmergencyTicket(ticket)}
                            className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-extrabold text-white transition cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px]">swap_horiz</span>
                            <span>{t("common.emergency_reassign", "Đổi kho khẩn cấp (0đ)")}</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {/* Mở rộng chi tiết trao đổi tin nhắn & phụ phí: Khóa form khi Ticket đã resolved/closed */}
                  <details className="group mt-3 overflow-hidden rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B]">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-[11px] font-bold text-zinc-700 dark:text-zinc-200 hover:bg-[#ECEEF2] dark:hover:bg-zinc-800 [&::-webkit-details-marker]:hidden">
                      <span>{t("tickets.chat_fees", "Trao đổi tin nhắn nội bộ & Phụ phí")}</span>
                      <span className="text-[10px] text-zinc-500 transition-transform duration-200 group-open:rotate-180">▼</span>
                    </summary>
                    <div className="border-t border-[#E4E6EC] dark:border-zinc-800 bg-white dark:bg-[#121216] p-3 space-y-4">
                      {/* Lịch sử trao đổi & Gửi phản hồi / ghi chú */}
                      <StaffTicketReply
                        ticketId={ticket.id}
                        readOnly={stage.isResolved || stage.isClosed}
                      />

                      {/* Khung tóm tắt Phụ phí & Nút Duyệt/Từ chối cho Manager */}
                      <ManagerTicketChargeSection
                        ticketId={ticket.id}
                        isClosedOrResolved={stage.isResolved || stage.isClosed}
                      />
                    </div>
                  </details>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* MODAL 1: GIAO VIỆC CHO STAFF */}
      {assigningTicket && (
        <AssignStaffModal
          ticket={assigningTicket}
          facilityId={facilityId}
          isOpen={Boolean(assigningTicket)}
          onClose={() => setAssigningTicket(null)}
          onSuccess={handleAssignSuccess}
        />
      )}

      {/* MODAL 2: ĐỔI KHO KHẨN CẤP (0 VNĐ) */}
      {emergencyTicket && (
        <EmergencyReassignModal
          ticket={emergencyTicket}
          facilityId={facilityId}
          isOpen={Boolean(emergencyTicket)}
          onClose={() => setEmergencyTicket(null)}
          onSuccess={handleEmergencyReassignSuccess}
        />
      )}

      {/* MODAL 3: TẠO SỰ CỐ / TICKET MỚI */}
      {showCreateModal && (
        <ManagerCreateTicketModal
          isOpen={showCreateModal}
          facilityId={facilityId}
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            loadTickets();
            setToastMsg(tr("Tạo sự cố / ticket mới thành công!", "Created new incident ticket successfully!"));
            setTimeout(() => setToastMsg(""), 4000);
          }}
        />
      )}

      {/* MODAL 4: GIAO KIỂM TRA PCCC & AN NINH ĐỊNH KỲ */}
      {showPcccModal && (
        <ManagerPcccInspectionModal
          isOpen={showPcccModal}
          facilityId={facilityId}
          facilityName={activeFacility?.name}
          onClose={() => setShowPcccModal(false)}
          onSuccess={() => {
            setStatusFilter("pccc");
            loadTickets();
            setToastMsg(
              tr(
                "Đã giao nhiệm vụ kiểm tra PCCC & An ninh định kỳ cho nhân viên!",
                "Assigned periodic Fire Safety & Security inspection to staff!"
              )
            );
            setTimeout(() => setToastMsg(""), 4500);
          }}
        />
      )}
    </div>
  );
}
