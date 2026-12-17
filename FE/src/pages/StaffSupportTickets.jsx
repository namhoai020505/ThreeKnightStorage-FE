import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import PageBackground from "../components/PageBackground";
import staffSupportService from "../api/staffSupportService";
import StaffTicketReply from "../components/StaffTicketReply";
import StaffTicketCharge from "../components/StaffTicketCharge";
import TicketReportModal from "../components/TicketReportModal";
import ManagerFacilityContext from "../context/ManagerFacilityContext";
import { useAuth } from "../context/AuthContext";
import { TICKET_STATUS_LIST } from "../constants/ticketConstants";
import { useLanguage } from "../context/LanguageContext";

export default function StaffSupportTickets() {
  const { t, translateStatus, formatDate, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const formatCategory = (cat) => {
    switch (String(cat || "").toLowerCase()) {
      case "cleaning": return tr("Vệ sinh", "Cleaning");
      case "maintenance": return tr("Bảo trì", "Maintenance");
      case "damage": return tr("Hư hỏng / Sự cố", "Damage / Issue");
      case "access": return tr("Ra vào / Khóa", "Access / Lock");
      case "billing": return tr("Thanh toán", "Billing");
      case "transfer": return tr("Chuyển kho", "Unit Transfer");
      case "other": return tr("Khác", "Other");
      default: return cat || "—";
    }
  };
  const formatPriority = (p) => {
    switch (String(p || "").toLowerCase()) {
      case "urgent": return tr("Khẩn cấp", "Urgent");
      case "high": return tr("Cao", "High");
      case "medium":
      case "normal": return tr("Bình thường", "Normal");
      case "low": return tr("Thấp", "Low");
      default: return p || "—";
    }
  };
  const location = useLocation();
  const isManagerRoute = location.pathname.startsWith("/manager-");
  const managerFacilityContext = useContext(ManagerFacilityContext);
  const { user } = useAuth();

  const CATEGORY_PILLS = [
    { key: "", label: t("common.all", "Tất cả") },
    { key: "cleaning", label: t("tickets.category_cleaning", "Vệ sinh") },
    { key: "maintenance", label: t("tickets.category_maintenance", "Bảo trì") },
    { key: "damage", label: t("tickets.category_damage", "Sự cố") },
  ];

  const STATUS_PILLS = [
    { key: "", label: t("common.all", "Tất cả") },
    { key: "open", label: t("status.open", "Chờ xử lý") },
    { key: "in_progress", label: t("status.in_progress", "Đang xử lý") },
    { key: "completed", label: t("status.completed", "Đã xong") },
  ];

  const activeFacilityId = managerFacilityContext?.facilityId || user?.facilityId || "";
  const activeFacility = managerFacilityContext?.activeFacility || null;

  const [tickets, setTickets] = useState([]);
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState(() => ({
    facilityId: activeFacilityId || undefined,
    onlyAssignedToMe: !isManagerRoute ? true : undefined,
  }));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reportSuccess, setReportSuccess] = useState("");
  const [reportingTicket, setReportingTicket] = useState(null);
  const [showChargeForm, setShowChargeForm] = useState({});

  const toggleChargeForm = (ticketId) => {
    setShowChargeForm((prev) => ({ ...prev, [ticketId]: !prev[ticketId] }));
  };

  const requestId = useRef(0);

  // Bộ lọc: chỉ hiển thị Ticket do Manager phân công cho Staff đang đăng nhập
  const displayTickets = useMemo(() => {
    if (isManagerRoute) return tickets;

    const currentUserId = user?.id || user?.userId || user?.employeeId;
    const currentEmpId = user?.employeeId;
    const currentName = (user?.fullName || user?.name || "").trim().toLowerCase();

    return tickets.filter((ticket) => {
      // Nếu backend đã flag isAssignedToMe
      if (ticket.isAssignedToMe === true) return true;

      // So khớp với ID nhân viên
      if (currentUserId && (ticket.assignedEmployeeId === currentUserId || ticket.assignedToId === currentUserId || String(ticket.assignedEmployeeId) === String(currentUserId))) {
        return true;
      }
      if (currentEmpId && (ticket.assignedEmployeeId === currentEmpId || String(ticket.assignedEmployeeId) === String(currentEmpId))) {
        return true;
      }

      // So khớp tên nhân viên
      if (currentName && ticket.assignedEmployeeName && ticket.assignedEmployeeName.trim().toLowerCase() === currentName) {
        return true;
      }

      // Nếu ticket chưa gán hoặc gán cho người khác, Staff không được tự nhận
      return false;
    });
  }, [tickets, isManagerRoute, user]);

  useEffect(() => {
    const id = ++requestId.current;
    let active = true;

    const fetchParams = {
      ...query,
      onlyAssignedToMe: !isManagerRoute ? true : undefined,
    };

    staffSupportService
      .getTickets(fetchParams)
      .then((data) => {
        if (!active || id !== requestId.current) return;
        setTickets(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (active && id === requestId.current) {
          setError(
            err.status === 403
              ? tr("Bạn không có quyền xem danh sách ticket này.", "You do not have permission to view these tickets.")
              : err.message || tr("Không thể tải danh sách ticket.", "Unable to load support tickets.")
          );
        }
      })
      .finally(() => {
        if (active && id === requestId.current) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [query, isManagerRoute]);

  function load(filters) {
    requestId.current++;
    setLoading(true);
    setError("");
    setQuery({
      ...filters,
      onlyAssignedToMe: !isManagerRoute ? true : undefined,
    });
  }

  // Cập nhật khi cơ sở thay đổi
  useEffect(() => {
    if (activeFacilityId) {
      load({
        facilityId: activeFacilityId,
        category: category || undefined,
        status: status || undefined,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFacilityId]);

  function handleCategoryChange(catKey) {
    setCategory(catKey);
    load({
      facilityId: activeFacilityId || undefined,
      category: catKey || undefined,
      status: status || undefined,
    });
  }

  function handleStatusChange(statKey) {
    setStatus(statKey);
    load({
      facilityId: activeFacilityId || undefined,
      category: category || undefined,
      status: statKey || undefined,
    });
  }

  function handleClearFilters() {
    setCategory("");
    setStatus("");
    load({
      facilityId: activeFacilityId || undefined,
    });
  }

  function handleReportSuccess(ticket, result) {
    const isSevere = result?.result === "Severe_Need_Relocation";
    setReportSuccess(
      isSevere
        ? tr(
            `Đã gửi báo cáo Ticket ${ticket.ticketNo || `#${ticket.id}`}: Hư hỏng nặng. Yêu cầu đổi ô kho đã được chuyển đến Quản lý cơ sở.`,
            `Reported Ticket ${ticket.ticketNo || `#${ticket.id}`}: Severe Damage. Unit relocation request has been forwarded to the Facility Manager.`
          )
        : tr(
            `Đã gửi báo cáo nghiệm thu hoàn tất cho Ticket ${ticket.ticketNo || `#${ticket.id}`}.`,
            `Resolution report submitted for Ticket ${ticket.ticketNo || `#${ticket.id}`}.`
          )
    );
    load(query);
  }

  return (
    <div className="relative min-h-screen bg-[#ECEEF2] dark:bg-[#09090B] text-zinc-950 dark:text-zinc-100">
      <PageBackground />
      {/* Obsidian Field Operations Bar */}
      <header className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto max-w-[1320px] px-4 py-4 lg:px-6 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            {!isManagerRoute && (
              <Link
                to="/staff-dashboard"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white transition-colors"
              >
                {t("staff_inspections.back", "← Bảng điều khiển Nhân viên")}
              </Link>
            )}
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                {t("staff_tickets.title", "Xử lý sự cố kỹ thuật")}
              </h1>
              {(activeFacility?.facilityCode || activeFacilityId) && (
                <span className="rounded-md border border-zinc-700 bg-[#121216] px-2 py-0.5 font-mono tabular-nums text-xs text-zinc-300">
                  {activeFacility?.facilityCode || `FAC-${activeFacilityId}`}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => load(query)}
            disabled={loading}
            className="h-10 rounded-md border border-zinc-700 bg-[#121216] px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? t("common.loading", "Đang tải...") : t("common.refresh", "Làm mới")}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-4 py-6 lg:px-6">
        {/* Filter bar */}
        <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4 space-y-3.5">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 w-24">{t("table.category", "Danh mục")}:</span>
            <div className="flex flex-wrap gap-1.5 rounded-md bg-[#F4F5F8] dark:bg-[#121216] p-1 border border-[#E4E6EC] dark:border-zinc-800">
              {CATEGORY_PILLS.map((pill) => {
                const isSelected = category === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => handleCategoryChange(pill.key)}
                    className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#2563EB] text-white"
                        : "text-zinc-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-[#18181B] hover:text-zinc-950 dark:hover:text-zinc-100"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 w-24">{t("table.status", "Trạng thái")}:</span>
            <div className="flex flex-wrap gap-1.5 rounded-md bg-[#F4F5F8] dark:bg-[#121216] p-1 border border-[#E4E6EC] dark:border-zinc-800">
              {STATUS_PILLS.map((pill) => {
                const isSelected = status === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => handleStatusChange(pill.key)}
                    className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                        : "text-zinc-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-[#18181B] hover:text-zinc-950 dark:hover:text-zinc-100"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Controls: Reset */}
          {(category || status) && (
            <div className="flex justify-end pt-2 border-t border-[#E4E6EC] dark:border-zinc-800">
              <button
                type="button"
                onClick={handleClearFilters}
                className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
              >
                {t("common.clear_filter", "Xóa bộ lọc")}
              </button>
            </div>
          )}
        </div>

        <section aria-label={tr("Danh sách yêu cầu hỗ trợ", "Support ticket list")} aria-busy={loading} className="mt-5">
          {reportSuccess && (
            <div role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 text-xs font-bold text-emerald-900 dark:text-emerald-200">
              <span className="material-symbols-outlined text-[18px] text-emerald-600 dark:text-emerald-400">verified</span>
              <span>{reportSuccess}</span>
            </div>
          )}

          {loading ? (
            <p role="status" className="p-6 text-center text-sm text-zinc-500 dark:text-zinc-400">{t("common.loading", "Đang tải...")}</p>
          ) : error ? (
            <div role="alert" className="rounded-lg bg-white dark:bg-[#18181B] p-6 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/60">
              <p className="font-semibold">{error}</p>
              <button type="button" onClick={() => load(query)} className="mt-2 text-sm text-zinc-950 dark:text-zinc-100 underline cursor-pointer">
                {t("common.refresh", "Thử lại")}
              </button>
            </div>
          ) : displayTickets.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-10 text-center text-zinc-500 dark:text-zinc-400 space-y-2">
              <span className="material-symbols-outlined text-4xl text-zinc-300 dark:text-zinc-700">task_alt</span>
              <p className="font-semibold text-zinc-700 dark:text-zinc-300">
                {t("common.no_data", "Không có dữ liệu")}
              </p>
            </div>
          ) : (
            <>
              <p className="mb-3 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{displayTickets.length}</span> {t("staff.tickets", "Sự cố & Hỗ trợ")}
              </p>
              <div className="grid items-start gap-4 lg:grid-cols-2">
                {displayTickets.map((ticket) => {
                  const isSevere = ticket.reportResult === "Severe_Need_Relocation" || ticket.evaluationResult === "Severe_Need_Relocation";
                  const isResolved = ticket.reportResult === "Resolved" || ticket.status === "completed" || ticket.status === "resolved";
                  const isClosed = ticket.status === "closed";

                  return (
                    <article
                      key={ticket.id}
                      className="min-w-0 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-5 transition-colors hover:border-zinc-400 dark:hover:border-zinc-700"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono tabular-nums text-sm font-bold text-zinc-950 dark:text-zinc-100">
                            {ticket.ticketNo || `#${ticket.id}`}
                          </span>
                          {ticket.hasProposedCharges && (
                            <span className="rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 px-2 py-0.5 text-[10px] font-bold">
                              {t("tickets.proposed_charge", "Đã đề xuất phí")}
                            </span>
                          )}
                          {isSevere && (
                            <span className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 px-2 py-0.5 text-[10px] font-bold flex items-center gap-1">
                              <span className="material-symbols-outlined text-[12px]">warning</span>
                              {t("tickets.severe_need_relocation", "Hư hỏng nặng - Đổi kho")}
                            </span>
                          )}
                          {isResolved && !isSevere && (
                            <span className="rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-bold flex items-center gap-1">
                              <span className="material-symbols-outlined text-[12px]">check_circle</span>
                              {t("common.done", "Đã xong")}
                            </span>
                          )}
                        </div>
                        <span className="rounded-md border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 capitalize">
                          {translateStatus(ticket.status)}
                        </span>
                      </div>

                      <h2 className="mt-3 break-words font-display font-bold text-zinc-950 dark:text-zinc-100 text-sm">
                        {ticket.subject || t("tickets.issue_job", "Công việc sự cố kho")}
                      </h2>

                      <dl className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                        {[
                          [t("common.customer", "Khách hàng"), ticket.customerName || ticket.customerId, false],
                          [
                            t("common.facility", "Cơ sở"),
                            ticket.facilityName || ticket.facilityCode || ticket.facilityId,
                            false,
                          ],
                          [t("common.agreement", "Hợp đồng"), ticket.agreementNo || ticket.agreementId, true],
                          [t("common.unit", "Ô kho"), ticket.unitCode || ticket.storageUnitId, true],
                          [t("table.category", tr("Danh mục", "Category")), formatCategory(ticket.category), false],
                          [t("table.priority", tr("Mức ưu tiên", "Priority")), formatPriority(ticket.priority), false],
                          [
                            t("tickets.assigned_staff", tr("Nhân viên phụ trách", "Assigned Staff")),
                            ticket.assignedEmployeeName ||
                              (ticket.assignedEmployeeId
                                ? `${tr("Nhân viên", "Staff")} #${ticket.assignedEmployeeId}`
                                : t("tickets.not_assigned", tr("Chưa gán", "Unassigned"))),
                            false,
                          ],
                          [t("common.date", "Ngày tạo"), formatDate(ticket.createdAt), true],
                        ].map(([label, value, isMono]) => (
                          <div key={label}>
                            <dt className="text-[11px] text-zinc-500 dark:text-zinc-400">{label}</dt>
                            <dd className={`font-semibold text-zinc-900 dark:text-zinc-200 truncate ${isMono ? "font-mono tabular-nums" : ""}`}>{value ?? "—"}</dd>
                          </div>
                        ))}
                      </dl>

                      <p className="mt-3 whitespace-pre-wrap break-words border-t border-[#E4E6EC] dark:border-zinc-800 pt-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                        {ticket.description || t("common.no_notes", "Không có ghi chú")}
                      </p>

                      {/* Hiển thị kết quả báo cáo nếu có */}
                      {isSevere && (
                        <div className="mt-3 rounded-md bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 p-3 text-xs text-rose-950 dark:text-rose-200 space-y-1">
                          <div className="flex items-center gap-1.5 font-bold text-rose-800 dark:text-rose-300">
                            <span className="material-symbols-outlined text-[16px]">warning</span>
                            <span>{tr("Kết quả: Hư hỏng nặng (Cần đổi kho)", "Result: Severe Damage (Relocation Needed)")}</span>
                          </div>
                          <p className="text-zinc-700 dark:text-zinc-300">
                            {ticket.reportNote || ticket.note || ticket.resolution || tr("Kho hư hỏng nghiêm trọng, yêu cầu đổi kho tương đương.", "Severe unit damage reported; equivalent unit relocation requested.")}
                          </p>
                          <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">
                            {tr("→ Đang chờ Quản lý cơ sở thực hiện đổi ô kho tương đương miễn phí cho khách.", "→ Awaiting Facility Manager to perform a free equivalent unit relocation.")}
                          </p>
                        </div>
                      )}

                      {isResolved && !isSevere && (
                        <div className="mt-3 rounded-md bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 p-3 text-xs text-emerald-950 dark:text-emerald-200 space-y-1">
                          <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                            <span className="material-symbols-outlined text-[16px]">check_circle</span>
                            <span>{tr("Kết quả: Đã giải quyết xong", "Result: Resolved")}</span>
                          </div>
                          <p className="text-zinc-700 dark:text-zinc-300">
                            {ticket.reportNote || ticket.note || ticket.resolution || tr("Đã kiểm tra, vệ sinh và sửa chữa hoàn tất.", "Inspection, cleaning, and repair completed.")}
                          </p>
                        </div>
                      )}

                      {/* Ảnh bằng chứng nghiệm thu EvidenceUrls */}
                      {Array.isArray(ticket.evidenceUrls) && ticket.evidenceUrls.length > 0 && (
                        <div className="mt-3 border-t border-[#E4E6EC] dark:border-zinc-800 pt-2.5">
                          <span className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block mb-1.5">
                            {tr(`Ảnh chụp nghiệm thu (${ticket.evidenceUrls.length}):`, `Inspection photos (${ticket.evidenceUrls.length}):`)}
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {ticket.evidenceUrls.map((url, i) => (
                              <a
                                key={i}
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                className="h-14 w-14 rounded-md border border-[#D4D7DF] dark:border-zinc-700 overflow-hidden block hover:opacity-80 transition"
                                title={tr("Xem ảnh gốc", "View full image")}
                              >
                                <img src={url} alt={tr(`Bằng chứng ${i + 1}`, `Evidence ${i + 1}`)} className="h-full w-full object-cover" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Nút Báo cáo kết quả xử lý (Nghiệm thu) */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3">
                        <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          {isSevere
                            ? tr("Đã yêu cầu đổi kho", "Relocation requested")
                            : isResolved
                            ? tr("Đã hoàn tất nghiệm thu", "Inspection resolved")
                            : tr("Đang chờ bạn xử lý & nghiệm thu", "Awaiting your action & report")}
                        </span>
                        <button
                          type="button"
                          onClick={() => setReportingTicket(ticket)}
                          className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">assignment_turned_in</span>
                          <span>{isResolved || isSevere ? tr("Báo cáo lại", "Update Report") : tr("Báo cáo kết quả xử lý", "Submit Report")}</span>
                        </button>
                      </div>

                      {/* Mở rộng chi tiết phụ: Trao đổi tin nhắn nội bộ & Đề xuất phụ phí */}
                      <details className="group mt-3 overflow-hidden rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216]">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-xs font-bold text-zinc-950 dark:text-zinc-100 transition-colors hover:bg-zinc-200/50 dark:hover:bg-zinc-800/70 [&::-webkit-details-marker]:hidden">
                          <span>{t("tickets.internal_discussion", tr("Trao đổi nội bộ", "Internal Discussion"))}</span>
                          <span className="material-symbols-outlined text-[18px] text-zinc-500 dark:text-zinc-400 transition-transform duration-200 group-open:rotate-180">expand_more</span>
                        </summary>
                        <div className="border-t border-[#E4E6EC] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-3 space-y-3">
                          <StaffTicketReply
                            ticketId={ticket.id}
                            readOnly={isResolved || isClosed}
                          />

                          {!isResolved && !isClosed && (
                            <div className="pt-2 border-t border-[#E4E6EC] dark:border-zinc-800">
                              {showChargeForm[ticket.id] ? (
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                                      {t("tickets.propose_charge_title", tr("Đề xuất phụ phí", "Propose Charge"))}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => toggleChargeForm(ticket.id)}
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 cursor-pointer whitespace-nowrap"
                                    >
                                      <span className="material-symbols-outlined text-[14px]">close</span>
                                      <span>{tr("Thu gọn", "Collapse")}</span>
                                    </button>
                                  </div>
                                  <StaffTicketCharge
                                    ticketId={ticket.id}
                                    facilityId={ticket.facilityId}
                                    onChargeProposed={() => toggleChargeForm(ticket.id)}
                                  />
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => toggleChargeForm(ticket.id)}
                                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 px-3 text-xs font-bold text-amber-900 dark:text-amber-200 transition-colors cursor-pointer"
                                >
                                  <span className="material-symbols-outlined text-[15px] text-amber-700 dark:text-amber-400">add_circle</span>
                                  <span>{tr("Đề xuất thu phụ phí / bồi thường", "Propose Extra Charge / Fee")}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </details>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </main>

      {/* TicketReportModal: Báo cáo kết quả xử lý (Resolved / Severe_Need_Relocation) */}
      {reportingTicket && (
        <TicketReportModal
          ticket={reportingTicket}
          isOpen={Boolean(reportingTicket)}
          onClose={() => setReportingTicket(null)}
          onSuccess={(res) => handleReportSuccess(reportingTicket, res)}
        />
      )}
    </div>
  );
}
