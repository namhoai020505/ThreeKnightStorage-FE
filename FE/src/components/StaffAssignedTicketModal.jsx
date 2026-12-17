import { useLanguage } from "../context/LanguageContext";
import { useState } from "react";
import staffSupportService from "../api/staffSupportService";
import StaffTicketReply from "./StaffTicketReply";
import StaffTicketCharge from "./StaffTicketCharge";
import MediaUpload from "./MediaUpload";
import {
  PCCC_CHECKLIST_ITEMS,
  formatPcccChecklistReport,
  formatPcccDisplaySubject,
  isPcccInspectionTicket,
} from "../constants/pcccInspection";

function formatDate(val, isVi) {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleString(isVi ? "vi-VN" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return String(val);
  }
}

export default function StaffAssignedTicketModal({ ticket, isOpen, onClose, onSuccess }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const formatPriority = (p) => {
    switch (String(p || "").toLowerCase()) {
      case "urgent": return tr("Khẩn cấp", "Urgent");
      case "critical": return tr("Nghiêm trọng", "Critical");
      case "high": return tr("Cao", "High");
      case "medium":
      case "normal": return tr("Bình thường", "Normal");
      case "low": return tr("Thấp", "Low");
      default: return p;
    }
  };
  const [activeAction, setActiveAction] = useState("resolve"); // 'resolve' | 'severe' | 'charge'
  const [resolveNote, setResolveNote] = useState("");
  const [pcccStatuses, setPcccStatuses] = useState(() =>
    Object.fromEntries(PCCC_CHECKLIST_ITEMS.map((item) => [item.id, "pass"]))
  );
  const [severeNote, setSevereNote] = useState("");
  const [evidenceUrls, setEvidenceUrls] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen || !ticket) return null;

  const isPccc = isPcccInspectionTicket(ticket);
  const pcccIssueCount = Object.values(pcccStatuses).filter((s) => s === "issue").length;
  const pcccPassCount = PCCC_CHECKLIST_ITEMS.length - pcccIssueCount;

  const isResolvedOrClosed =
    ticket.status === "resolved" ||
    ticket.status === "closed" ||
    ticket.status === "completed";

  const isSevere = ticket.status === "severe_need_relocation";

  function handleAddPhoto(uploaded) {
    const url = uploaded?.url || (typeof uploaded === "string" ? uploaded : null);
    if (!url) return;
    setEvidenceUrls((prev) => [...prev, url]);
  }

  function handleRemovePhoto(idx) {
    setEvidenceUrls((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleResolveSubmit(e) {
    e.preventDefault();
    if (isPccc && pcccIssueCount > 0 && !resolveNote.trim()) {
      setError(
        tr(
          "Có hạng mục PCCC được đánh dấu 'Cần xử lý' — vui lòng ghi rõ chi tiết để Quản lý nắm thông tin.",
          "One or more PCCC items are marked 'Issue' — please describe the details for the Manager."
        )
      );
      return;
    }
    if (!isPccc && !resolveNote.trim()) {
      setError(tr("Vui lòng nhập ghi chú kết quả xử lý công việc.", "Please enter resolution notes."));
      return;
    }

    const finalNote = isPccc
      ? formatPcccChecklistReport(pcccStatuses, resolveNote, isVi)
      : resolveNote.trim();

    setSubmitting(true);
    setError("");
    try {
      const res = await staffSupportService.reportTicket(ticket.id, {
        result: "Resolved",
        note: finalNote,
        evidenceUrls,
      });
      if (onSuccess) onSuccess(res || { ...ticket, status: "resolved", resolution: finalNote });
      onClose();
    } catch (err) {
      setError(err.message || tr("Không thể báo cáo hoàn thành. Vui lòng thử lại.", "Unable to submit resolution report. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSevereSubmit(e) {
    e.preventDefault();
    if (!severeNote.trim()) {
      setError(tr("Vui lòng ghi rõ mô tả hư hỏng nặng và lý do cần đổi kho.", "Please describe the severe damage and why unit relocation is required."));
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await staffSupportService.reportTicket(ticket.id, {
        result: "Severe_Need_Relocation",
        note: severeNote.trim(),
        evidenceUrls,
      });
      if (onSuccess) onSuccess(res || { ...ticket, status: "severe_need_relocation", resolution: severeNote });
      onClose();
    } catch (err) {
      setError(err.message || tr("Không thể gửi báo cáo hư hỏng nặng. Vui lòng thử lại.", "Unable to submit severe damage report. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-2xl rounded-lg bg-white dark:bg-[#18181B] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800 max-h-[92vh] flex flex-col overflow-hidden text-zinc-950 dark:text-zinc-100">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-zinc-800 p-4 sm:p-5 bg-[#18181B] text-zinc-100 shrink-0">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`material-symbols-outlined text-[22px] ${isPccc ? "text-amber-400" : "text-zinc-200"}`}>
                {isPccc ? "local_fire_department" : "assignment_turned_in"}
              </span>
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                {isPccc ? tr("Kiểm tra PCCC định kỳ:", "Periodic PCCC Audit:") : tr("Ticket công việc:", "Work Ticket:")}{" "}
                <span className="font-mono tabular-nums">#{ticket.ticketNo || ticket.id}</span>
              </h2>
              {isPccc && (
                <span className="whitespace-nowrap rounded-sm border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                  {tr("PCCC & AN NINH", "FIRE SAFETY")}
                </span>
              )}
              {ticket.priority && (
                <span
                  className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-bold border ${
                    ticket.priority === "urgent" || ticket.priority === "critical"
                      ? "bg-rose-950/70 text-rose-300 border-rose-800"
                      : "bg-indigo-950/70 text-indigo-300 border-indigo-800"
                  }`}
                >
                  {formatPriority(ticket.priority)}
                </span>
              )}
            </div>

            <p className="mt-1 text-xs text-zinc-400 flex flex-wrap items-center gap-x-3 gap-y-1">
              {ticket.unitCode && (
                <span className="font-semibold text-zinc-300">
                  {tr("Ô kho:", "Unit:")} <strong className="font-mono tabular-nums text-white">{ticket.unitCode}</strong>
                </span>
              )}
              {ticket.customerName && (
                <span>
                  {tr("Khách:", "Customer:")} <strong className="text-zinc-200">{ticket.customerName}</strong>
                </span>
              )}
              {ticket.createdAt && (
                <span className="font-mono tabular-nums text-zinc-400">
                  <span className="font-sans">{tr("Giao việc lúc:", "Assigned at:")}</span> {formatDate(ticket.createdAt, isVi)}
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-zinc-700 bg-[#121216] p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 text-xs">
          {/* Thông tin sự cố / yêu cầu */}
          <div className="rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-3.5 space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
              {tr("Nội dung yêu cầu / Sự cố:", "Request / Issue Details:")}
            </span>
            <p className="font-display font-bold text-zinc-950 dark:text-zinc-100 text-sm">
              {isPccc
                ? formatPcccDisplaySubject(ticket.subject)
                : ticket.subject || tr("Yêu cầu kiểm tra & dọn dẹp kho", "Unit inspection & cleaning request")}
            </p>
            {ticket.description && (
              <p className="text-zinc-600 dark:text-zinc-400 whitespace-pre-line leading-relaxed">
                {ticket.description}
              </p>
            )}
          </div>

          {/* Đã hoàn thành Banner (Read-only) */}
          {isResolvedOrClosed && (
            <div className="rounded-md border border-emerald-300 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/30 p-4 space-y-1.5 text-emerald-950 dark:text-emerald-200">
              <div className="flex items-center gap-2 font-bold text-emerald-900 dark:text-emerald-300">
                <span className="material-symbols-outlined text-[18px] text-emerald-700 dark:text-emerald-400">
                  check_circle
                </span>
                <span>{t("staff_tickets.completed_notice", tr("Công việc đã được nghiệm thu hoàn tất", "Work has been completed and verified"))}</span>
              </div>
              <p className="text-emerald-800 dark:text-emerald-300">
                <strong>{tr("Kết quả:", "Result:")}</strong> {ticket.resolution || tr("Đã xử lý xong", "Resolved")}
              </p>
              {ticket.resolvedAt && (
                <p className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  <span className="font-sans">{tr("Thời gian hoàn thành:", "Completed at:")}</span> {formatDate(ticket.resolvedAt, isVi)}
                </p>
              )}
            </div>
          )}

          {/* Cảnh báo Hư hỏng nặng (Severe) */}
          {isSevere && (
            <div className="rounded-md border border-rose-300 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 p-4 space-y-1.5 text-rose-950 dark:text-rose-200">
              <div className="flex items-center gap-2 font-bold text-rose-900 dark:text-rose-300">
                <span className="material-symbols-outlined text-[18px] text-rose-700 dark:text-rose-400">
                  warning
                </span>
                <span>{t("staff_tickets.severe_notice", tr("Đã báo cáo hư hỏng nặng — Cần Manager đổi kho", "Severe damage reported — Awaiting Manager relocation"))}</span>
              </div>
              <p className="text-rose-800 dark:text-rose-300">
                {ticket.resolution || tr("Chờ Quản lý cơ sở điều phối ô kho mới thay thế cho khách.", "Awaiting Facility Manager to assign a replacement unit.")}
              </p>
            </div>
          )}

          {/* Thao tác thực thi công việc (Chỉ hiện khi chưa xong) */}
          {!isResolvedOrClosed && (
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 pb-2.5">
                <span className="font-display text-xs font-bold uppercase tracking-wider text-zinc-950 dark:text-zinc-100 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-zinc-900 dark:text-zinc-100">
                    handyman
                  </span>
                  <span>{tr("Hành động xử lý của Nhân viên:", "Staff Actions:")}</span>
                </span>

                {/* Sub-tabs điều hướng thao tác */}
                <div className="flex flex-wrap items-center gap-1 bg-white dark:bg-[#18181B] p-1 rounded-md border border-[#D4D7DF] dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveAction("resolve");
                      setError("");
                    }}
                    className={`inline-flex h-8 items-center gap-1 whitespace-nowrap px-2.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      activeAction === "resolve"
                        ? "bg-[#047857] text-white"
                        : "text-zinc-600 dark:text-zinc-400 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">check_circle</span>
                    <span>{tr("Báo cáo xong", "Mark Resolved")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveAction("severe");
                      setError("");
                    }}
                    className={`inline-flex h-8 items-center gap-1 whitespace-nowrap px-2.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      activeAction === "severe"
                        ? "bg-rose-600 text-white"
                        : "text-zinc-600 dark:text-zinc-400 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">warning</span>
                    <span>{tr("Hư hỏng nặng", "Severe Damage")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveAction("charge");
                      setError("");
                    }}
                    className={`inline-flex h-8 items-center gap-1 whitespace-nowrap px-2.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      activeAction === "charge"
                        ? "bg-amber-600 text-white"
                        : "text-zinc-600 dark:text-zinc-400 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">add_circle</span>
                    <span>{tr("Phụ phí", "Charge")}</span>
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-2.5 text-rose-700 dark:text-rose-300 font-medium">
                  {error}
                </div>
              )}

              {/* Form 1: Báo cáo hoàn thành (có Interactive Checklist PCCC nếu là nhiệm vụ PCCC) */}
              {activeAction === "resolve" && (
                <form onSubmit={handleResolveSubmit} className="space-y-3">
                  {isPccc && (
                    <div className="rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3 dark:border-zinc-800 dark:bg-[#121216] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#09090B] dark:text-[#F4F4F5]">
                          {tr("Bảng kiểm tra PCCC & An ninh tại hiện trường", "On-Site Fire Safety & Security Checklist")}
                        </span>
                        <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold tabular-nums">
                          <span className="rounded-sm border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-0.5 text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#6EE7B7]">
                            {tr("Đạt", "Pass")}: {pcccPassCount}/{PCCC_CHECKLIST_ITEMS.length}
                          </span>
                          {pcccIssueCount > 0 && (
                            <span className="rounded-sm border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-0.5 text-[#DC2626] dark:border-red-800 dark:bg-red-950/60 dark:text-[#FDA4AF]">
                              {tr("Cần xử lý", "Issue")}: {pcccIssueCount}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        {PCCC_CHECKLIST_ITEMS.map((item, idx) => {
                          const state = pcccStatuses[item.id] || "pass";
                          return (
                            <div
                              key={item.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#E4E6EC] bg-white px-3 py-2 dark:border-zinc-800 dark:bg-[#18181B]"
                            >
                              <span className="flex-1 min-w-[200px] text-xs text-[#09090B] dark:text-[#F4F4F5] leading-snug">
                                <span className="font-mono font-bold text-[#71717A] mr-1.5">{idx + 1}.</span>
                                {isVi ? item.vi : item.en}
                              </span>
                              <div className="inline-flex rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-0.5 dark:border-zinc-700 dark:bg-[#121216]">
                                <button
                                  type="button"
                                  onClick={() => setPcccStatuses((prev) => ({ ...prev, [item.id]: "pass" }))}
                                  className={`rounded px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                                    state === "pass"
                                      ? "bg-[#059669] text-white"
                                      : "text-[#71717A] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-white"
                                  }`}
                                >
                                  {tr("Đạt", "Pass")}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPcccStatuses((prev) => ({ ...prev, [item.id]: "issue" }))}
                                  className={`rounded px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                                    state === "issue"
                                      ? "bg-[#DC2626] text-white"
                                      : "text-[#71717A] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-white"
                                  }`}
                                >
                                  {tr("Cần xử lý", "Issue")}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <label className="block text-zinc-700 dark:text-zinc-300 font-semibold">
                    {isPccc
                      ? pcccIssueCount > 0
                        ? tr("Ghi chú hạng mục PCCC cần xử lý: *", "Details of PCCC issues found: *")
                        : tr("Ghi chú kiểm tra PCCC thực tế (tùy chọn):", "Field PCCC inspection notes (optional):")
                      : tr("Ghi chú nghiệm thu hoàn thành: *", "Resolution inspection notes: *")}
                    <textarea
                      rows={2}
                      required={!isPccc || pcccIssueCount > 0}
                      value={resolveNote}
                      onChange={(e) => {
                        setResolveNote(e.target.value);
                        setError("");
                      }}
                      placeholder={
                        isPccc
                          ? tr(
                              "VD: Đã kiểm tra toàn bộ bình CO2 tầng 1–2 còn áp suất tốt, lối thoát hiểm và camera hoạt động ổn định...",
                              "e.g., All Floor 1-2 CO2 extinguishers pressurized, emergency exits clear, CCTV operational..."
                            )
                          : tr("VD: Đã lau chùi kho sạch sẽ, kiểm tra khóa và đèn chiếu sáng hoạt động tốt...", "e.g., Unit cleaned thoroughly, lock and lighting verified working...")
                      }
                      className="mt-1 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] p-2.5 text-xs text-zinc-950 dark:text-zinc-100 placeholder-zinc-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none"
                    />
                  </label>

                  {/* Ảnh bằng chứng */}
                  <div>
                    <span className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                      {isPccc
                        ? tr("Ảnh chụp kiểm tra thiết bị PCCC / hiện trường (tùy chọn):", "Fire safety / facility audit photos (optional):")
                        : tr("Ảnh chụp sau khi sửa / dọn dẹp (tùy chọn):", "After-service photos (optional):")}
                    </span>
                    <MediaUpload
                      onUploaded={handleAddPhoto}
                      buttonLabel={tr("Tải ảnh bằng chứng", "Upload Evidence Photo")}
                      className="inline-block"
                    />
                    {evidenceUrls.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {evidenceUrls.map((url, idx) => (
                          <div key={idx} className="relative group">
                            <img
                              src={url}
                              alt={tr("Ảnh bằng chứng", "Proof")}
                              className="h-14 w-14 object-cover rounded-md border border-[#D4D7DF] dark:border-zinc-700"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(idx)}
                              className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center bg-rose-600 text-white rounded-full hover:bg-rose-700 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[12px]">close</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={submitting || (!isPccc && !resolveNote.trim()) || (isPccc && pcccIssueCount > 0 && !resolveNote.trim())}
                      className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#047857] hover:bg-[#065f46] px-4 font-bold text-white transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        task_alt
                      </span>
                      <span>
                        {submitting
                          ? tr("Đang gửi báo cáo...", "Submitting report...")
                          : isPccc
                          ? tr("Gửi biên bản kiểm tra PCCC", "Submit PCCC Audit Report")
                          : tr("Xác nhận báo cáo hoàn thành", "Confirm Resolution Report")}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* Form 2: Báo cáo hư hỏng nặng */}
              {activeAction === "severe" && (
                <form onSubmit={handleSevereSubmit} className="space-y-3">
                  <div className="flex items-start gap-2 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 p-2.5 text-rose-800 dark:text-rose-200 text-[11px]">
                    <span className="material-symbols-outlined text-[16px] text-rose-600 dark:text-rose-400 shrink-0 mt-0.5">warning</span>
                    <div>
                      {isVi ? (
                        <>Báo cáo mức độ này khi ô kho bị hư hỏng nghiêm trọng không thể sửa chữa kịp thời lúc bàn giao cho khách. Hệ thống sẽ khóa ô kho và chuyển yêu cầu tới Quản lý cơ sở để kích hoạt <strong>Đổi kho khẩn cấp</strong>.</>
                      ) : (
                        <>Use this when the unit has severe damage that cannot be repaired in time for handover. The system will lock the unit and escalate to the Facility Manager for an <strong>Emergency Reassignment</strong>.</>
                      )}
                    </div>
                  </div>

                  <label className="block text-zinc-700 dark:text-zinc-300 font-semibold">
                    {tr("Mô tả mức độ hư hỏng nặng: *", "Describe severe damage details: *")}
                    <textarea
                      id="staff-ticket-severe-note"
                      rows={2}
                      required
                      value={severeNote}
                      onChange={(e) => {
                        setSevereNote(e.target.value);
                        setError("");
                      }}
                      placeholder={tr("VD: Cửa cuốn bị kẹt ray méo mó không kéo được, trần kho bị rò rỉ nước ngập sàn...", "e.g., Bent roller door track won't open, ceiling leak flooding the floor...")}
                      className="mt-1 w-full rounded-md border border-rose-300 dark:border-rose-800 bg-white dark:bg-[#18181B] p-2.5 text-xs text-zinc-950 dark:text-zinc-100 placeholder-zinc-400 focus:border-rose-500 focus:outline-none"
                    />
                  </label>

                  <div>
                    <span className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                      {tr("Ảnh hiện trường hư hỏng:", "Damage scene photos:")}
                    </span>
                    <MediaUpload
                      onUploaded={handleAddPhoto}
                      buttonLabel={tr("Tải ảnh hư hại", "Upload Damage Photo")}
                      className="inline-block"
                    />
                    {evidenceUrls.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {evidenceUrls.map((url, idx) => (
                          <div key={idx} className="relative group">
                            <img
                              src={url}
                              alt={tr("Ảnh bằng chứng", "Proof")}
                              className="h-14 w-14 object-cover rounded-md border border-[#D4D7DF] dark:border-zinc-700"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(idx)}
                              className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center bg-rose-600 text-white rounded-full hover:bg-rose-700 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[12px]">close</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={submitting || !severeNote.trim()}
                      className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-rose-600 hover:bg-rose-700 px-4 font-bold text-white transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        emergency
                      </span>
                      <span>
                        {submitting ? tr("Đang gửi báo cáo...", "Submitting report...") : tr("Gửi báo cáo hư nặng — Chuyển Manager đổi kho", "Report Severe Damage — Escalate to Manager")}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* Form 3: Đề xuất phụ phí */}
              {activeAction === "charge" && (
                <div className="pt-1">
                  <StaffTicketCharge
                    ticketId={ticket.id}
                    facilityId={ticket.facilityId}
                    onProposed={() => {
                      setActiveAction("resolve");
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Trao đổi nội bộ giữa Staff & Manager */}
          <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-3.5 space-y-2">
            <span className="font-display text-xs font-bold text-zinc-950 dark:text-zinc-100 uppercase tracking-wider flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-[#2563EB] dark:text-blue-400">
                forum
              </span>
              <span>{t("staff_tickets.internal_notes", "Ghi chú nội bộ")}</span>
            </span>

            <StaffTicketReply
              ticketId={ticket.id}
              readOnly={isResolvedOrClosed}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-[#E4E6EC] dark:border-zinc-800 p-3 bg-[#F4F5F8] dark:bg-[#121216] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-4 font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer text-xs"
          >
            {t("common.close", tr("Đóng", "Close"))}
          </button>
        </div>
      </div>
    </div>
  );
}
