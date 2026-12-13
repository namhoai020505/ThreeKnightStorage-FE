import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import staffTaskService from "../api/staffTaskService";

const STATUS_OPTIONS = [
  { value: "todo", vi: "Chưa bắt đầu", en: "To Do" },
  { value: "in_progress", vi: "Đang kiểm tra / Xử lý", en: "In Progress" },
  { value: "done", vi: "Đã khắc phục xong", en: "Resolved / Done" },
  { value: "blocked", vi: "Hư hỏng nặng - Báo Manager đổi kho", en: "Severe / Blocked - Request Relocation" },
];

function getAutoProgress(st) {
  switch (st) {
    case "done":
    case "completed":
      return 100;
    case "in_progress":
    case "blocked":
      return 50;
    case "todo":
    default:
      return 0;
  }
}

export default function StaffTaskStatus({ task, onUpdated }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const currentStatus = task.status === "completed" ? "done" : task.status;
  const isTaskInitiallyDone = currentStatus === "done";

  const [status, setStatus] = useState(
    STATUS_OPTIONS.some((o) => o.value === currentStatus) ? currentStatus : "in_progress"
  );
  const [reportNote, setReportNote] = useState("");
  const [isReopening, setIsReopening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    const s = task.status === "completed" ? "done" : task.status;
    setStatus(STATUS_OPTIONS.some((o) => o.value === s) ? s : "in_progress");
  }, [task.status]);

  const isDone = status === "done" || status === "completed";
  const derivedProgress = getAutoProgress(status);

  // Khóa thẻ sau khi đã hoàn thành (Done) - Chỉ hiển thị badge xanh trừ khi người dùng bấm Mở lại nhiệm vụ
  if (isTaskInitiallyDone && !isReopening) {
    return (
      <div className="w-full border-t border-[#E4E6EC] dark:border-zinc-800 pt-2 flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 px-3 py-1.5 rounded-md">
          <span className="material-symbols-outlined text-[15px]">check_circle</span>
          <span>{tr("Đã hoàn thành", "Completed")}</span>
        </span>
        <button
          type="button"
          onClick={() => {
            setIsReopening(true);
            setStatus("in_progress");
            setSaved(false);
            setError("");
          }}
          className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 underline transition-colors cursor-pointer whitespace-nowrap"
        >
          {tr("Mở lại nhiệm vụ", "Reopen task")}
        </button>
      </div>
    );
  }

  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    setError("");
    setSaved(false);

    if (status === "blocked" && !reportNote.trim()) {
      setError(tr("Vui lòng nhập ghi chú chi tiết tình trạng hư hỏng nặng để báo cáo Manager đổi kho.", "Please enter severe damage details to escalate unit relocation to the Manager."));
      return;
    }

    const targetStatus = isDone ? "done" : status;
    const progressPercent = targetStatus === "done" ? 100 : derivedProgress;

    lock.current = true;
    setBusy(true);
    try {
      const updated = await staffTaskService.updateStatus(task.id, {
        status: targetStatus,
        progressPercent,
        reportNote: reportNote.trim() || undefined,
      });

      if (onUpdated) {
        onUpdated(updated);
      }

      const nextStatus = updated.status === "completed" ? "done" : updated.status;
      setStatus(nextStatus);
      setSaved(true);

      if (nextStatus === "done") {
        setIsReopening(false);
        setReportNote("");
      }
    } catch (err) {
      setError(err.message || tr("Không thể cập nhật nhiệm vụ.", "Unable to update task."));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      aria-label={tr(`Cập nhật nhiệm vụ ${task.id}`, `Update task ${task.id}`)}
      aria-busy={busy}
      className="w-full border-t border-[#E4E6EC] dark:border-zinc-800 pt-3 text-xs space-y-2.5"
    >
      <fieldset disabled={busy} className="space-y-2.5">
        <div className="flex flex-wrap items-end gap-2.5">
          <label className="flex flex-col gap-1 flex-1 min-w-[200px]">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">{t("common.status", tr("Trạng thái nghiệp vụ", "Status"))}</span>
            <SelectDropdown
              value={status}
              onChange={(event) => {
                const val = event.target.value;
                setStatus(val);
                setSaved(false);
                setError("");
              }}
              className="h-10 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 text-xs font-medium text-zinc-950 dark:text-zinc-100"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {isVi ? opt.vi : opt.en}
                </option>
              ))}
            </SelectDropdown>
          </label>

          <div className="flex flex-col gap-1">
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">{t("staff.progress", tr("Tiến độ", "Progress"))}</span>
            <div className="h-10 px-3 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] flex items-center justify-center font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 text-xs">
              {derivedProgress}%
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="h-10 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] px-3.5 font-bold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            >
              {busy ? tr("Đang lưu...", "Saving...") : tr("Cập nhật nhiệm vụ", "Update Task")}
            </button>

            {isReopening && (
              <button
                type="button"
                onClick={() => {
                  setIsReopening(false);
                  setStatus("done");
                  setError("");
                }}
                className="h-10 whitespace-nowrap rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-700 px-3 font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
              >
                {t("common.cancel", tr("Hủy", "Cancel"))}
              </button>
            )}
          </div>
        </div>

        {/* Ô nhập Ghi chú báo cáo tình trạng khi Đã xong hoặc Hư hỏng nặng */}
        {(status === "done" || status === "blocked") && (
          <div className="w-full flex flex-col gap-1 pt-1">
            <label className="font-semibold text-zinc-700 dark:text-zinc-300 flex items-center justify-between">
              <span>
                {t("staff.report_note", tr("Ghi chú báo cáo", "Report Note"))}{" "}
                {status === "blocked" ? (
                  <span className="text-rose-600 dark:text-rose-400 font-bold">{tr("* (Bắt buộc cho Manager đổi kho)", "* (Required for Manager relocation)")}</span>
                ) : (
                  <span className="text-zinc-400 font-normal">{tr("(Tùy chọn)", "(Optional)")}</span>
                )}
              </span>
            </label>
            <textarea
              rows={2}
              value={reportNote}
              onChange={(e) => {
                setReportNote(e.target.value);
                setSaved(false);
                setError("");
              }}
              placeholder={
                status === "blocked"
                  ? tr("Ví dụ: Hỏng then cài và nẹp cửa rỉ sét nặng không thể sửa tại chỗ, đề nghị Manager đổi kho mới cho khách...", "e.g., Severely rusted door latch cannot be repaired on-site; requesting Manager to relocate unit...")
                  : tr("Ví dụ: Đã tra dầu bảo dưỡng và căn chỉnh then cài cửa, hoạt động trơn tru bình thường...", "e.g., Lubricated and aligned door latch, operating smoothly...")
              }
              className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] p-2.5 text-xs text-zinc-950 dark:text-zinc-100 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-hidden"
            />
          </div>
        )}
      </fieldset>

      {error && (
        <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {saved && (
        <p role="status" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <span className="material-symbols-outlined text-[15px]">check_circle</span>
          <span>{t("staff.task_updated", tr("Nhiệm vụ đã được cập nhật thành công.", "Task updated successfully."))}</span>
        </p>
      )}
    </form>
  );
}
