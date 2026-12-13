import { useId, useRef, useState } from "react";
import staffSupportService from "../api/staffSupportService";
import { useLanguage } from "../context/LanguageContext";

export default function StaffTicketResolve({ ticketId, onResolved }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const fieldId = useId();
  const lock = useRef(false);
  const [resolution, setResolution] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [completedResult, setCompletedResult] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (lock.current || completedResult) return;
    setError("");
    if (!resolution.trim()) {
      setError(t("staff.describe_work_required", tr("Vui lòng mô tả chi tiết công việc đã thực hiện để hoàn tất yêu cầu này.", "Please describe the work completed to resolve this ticket.")));
      return;
    }
    lock.current = true;
    setSubmitting(true);
    let result = null;
    try {
      result = await staffSupportService.completeTicket(ticketId, {
        resolution: resolution.trim(),
      });
      setCompletedResult(result || { status: "completed" });
    } catch (err) {
      setError(err.message || t("staff.complete_error", tr("Không thể hoàn tất ticket này. Vui lòng thử lại.", "Unable to complete this ticket. Please try again.")));
      lock.current = false;
      setSubmitting(false);
      return;
    }
    setSubmitting(false);
    if (onResolved) {
      onResolved(result);
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={submitting} className="mt-4 border-t border-[#E4E6EC] dark:border-zinc-800 pt-4 text-sm">
      <fieldset disabled={submitting || Boolean(completedResult)} className="space-y-3">
        <div className="flex items-center justify-between">
          <label htmlFor={fieldId} className="block font-display text-xs font-bold text-zinc-950 dark:text-zinc-100">
            {t("staff.complete_ticket_title", tr("Hoàn tất yêu cầu / Ghi nhận kết quả xử lý *", "Complete Request / Record Resolution *"))}
          </label>
        </div>

        <textarea
          id={fieldId}
          rows={3}
          required
          value={resolution}
          onChange={(event) => {
            setResolution(event.target.value);
            setError("");
          }}
          placeholder={t("staff.resolution_placeholder", tr("Mô tả công việc dọn dẹp, sửa chữa hoặc kiểm tra đã hoàn thành...", "Describe the cleaning, repair, or inspection work completed..."))}
          className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] p-3 text-xs text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition-colors"
        />

        {error && <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}

        <button
          type="submit"
          disabled={!resolution.trim() || Boolean(completedResult)}
          className="h-10 whitespace-nowrap bastion-chamfer-sm bg-[#047857] hover:bg-[#065f46] text-white px-4 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          {submitting
            ? t("common.processing", tr("Đang xử lý...", "Processing..."))
            : completedResult
            ? t("status.completed", tr("Đã hoàn thành", "Completed"))
            : t("staff.complete_btn", tr("Hoàn tất yêu cầu & Mở khóa ô kho", "Complete Request & Unlock Unit"))}
        </button>
      </fieldset>

      {completedResult && (
        <div className="mt-3 rounded-md bg-emerald-50 dark:bg-emerald-950/40 p-3.5 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-200">
          <p role="status" className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px]">check_circle</span>
            <span>{t("staff.completed_success", tr("Yêu cầu đã hoàn tất xử lý thành công!", "Ticket completed successfully!"))}</span>
          </p>
          {completedResult.unlockedUnitCode && (
            <p className="mt-1 flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
              <span className="material-symbols-outlined text-[15px] text-emerald-600 dark:text-emerald-400">lock_open</span>
              <span>
                {t("staff.unlocked_unit", tr("Ô kho", "Unit"))} <strong className="font-mono tabular-nums">{completedResult.unlockedUnitCode}</strong>{" "}
                {t("staff.unit_restored", tr("đã được tự động mở khóa và khôi phục trạng thái khả dụng.", "has been automatically unlocked and restored to available status."))}
              </span>
            </p>
          )}
        </div>
      )}
    </form>
  );
}
