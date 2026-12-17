import { useLanguage } from "../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, AlertTriangle, ShieldAlert, Lock } from "lucide-react";
import adminUserService from "../api/adminUserService";

export default function AdminUserStatusForm({
  user, onUpdated, onSavingChange, disabled = false, isSelf = false, compact = false }) {
  const { t, lang, formatDate, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const statusOptions = [
    ["active", tr("Đang hoạt động", "Active")],
    ["disabled", tr("Vô hiệu hóa", "Disabled")],
    ["locked", tr("Đã khóa", "Locked")],
  ];

  const [status, setStatus] = useState(user.status);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const submitting = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    setStatus(user.status);
  }, [user.status]);

  async function submit(event) {
    event.preventDefault();
    if (disabled || isSelf || submitting.current || status === user.status) return;
    submitting.current = true;
    setSaving(true);
    onSavingChange(true);
    setError("");
    setNotice("");
    let updated;
    try {
      updated = await adminUserService.updateStatus(user.id, { status, reason: reason.trim() });
    } catch (err) {
      if (mounted.current)
        setError(
          err.status === 404
            ? tr("Không tìm thấy người dùng.", "User not found.")
            : err.message || tr("Không thể cập nhật trạng thái người dùng.", "Failed to update user status.")
        );
      return;
    } finally {
      submitting.current = false;
      if (mounted.current) {
        setSaving(false);
        onSavingChange(false);
      }
    }
    window.dispatchEvent(new Event("admin-data-changed"));
    if (mounted.current) {
      setStatus(updated.status);
      setReason("");
      setNotice(tr("Cập nhật trạng thái tài khoản thành công.", "User status updated successfully."));
      setTimeout(() => setNotice(""), 3500);
      onUpdated(updated);
    }
  }

  const isChanged = !isSelf && status !== user.status;
  const isFormLocked = disabled || isSelf || saving;

  const formBody = (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <ShieldAlert size={16} className="text-[#2563EB] dark:text-[#3B82F6] shrink-0" />
        <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
          {tr("Truy cập & Trạng thái tài khoản", "Account Access & Status")}
        </h3>
      </div>

      {isSelf && (
        <div
          role="status"
          className="mb-3 flex items-start gap-2 rounded-md border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-[11px] font-medium text-amber-800 dark:text-amber-200"
        >
          <Lock size={14} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <span>
            {tr(
              "Đây là tài khoản đang đăng nhập của bạn. Không thể tự vô hiệu hóa hoặc tự khóa phiên làm việc hiện tại.",
              "This is your currently signed-in account. Self-disabling or locking your active session is disabled."
            )}
          </span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mb-3 flex items-center gap-2 rounded-md bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60"
        >
          <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-3 flex items-start gap-2 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          <div>
            <strong className="block text-xs font-bold">{tr("Lỗi cập nhật trạng thái", "Status Update Error")}</strong>
            <p className="text-xs mt-0.5">{error}</p>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200 mb-1.5">
            {tr("Trạng thái tài khoản", "Account Status")}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {statusOptions.map(([value, label]) => {
              const isSelected = status === value;
              return (
                <button
                  key={value}
                  type="button"
                  disabled={isFormLocked}
                  onClick={() => setStatus(value)}
                  className={`rounded-md border py-2 px-1.5 text-xs font-bold transition-colors truncate ${
                    isFormLocked ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                  } ${
                    isSelected
                      ? value === "active"
                        ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                        : value === "locked"
                        ? "border-red-600 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300"
                        : "border-zinc-900 dark:border-zinc-400 bg-zinc-900 dark:bg-zinc-700 text-white dark:text-zinc-100"
                      : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-600 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
            {tr("Lý do / Ghi chú kiểm toán", "Reason / Audit Note")}{" "}
            {isChanged && <span className="text-[#2563EB] dark:text-[#3B82F6]">*</span>}
          </label>
          <input
            type="text"
            value={reason}
            disabled={isFormLocked}
            onChange={(e) => setReason(e.target.value)}
            placeholder={tr(
              "VD: Xác minh bảo mật, yêu cầu từ khách hàng...",
              "e.g. Security verification, customer request..."
            )}
            className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 placeholder:!text-zinc-400 dark:placeholder:!text-zinc-500"
          />
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={isFormLocked || !isChanged}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              isChanged
                ? "bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                : "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 cursor-not-allowed"
            }`}
          >
            {saving ? tr("Đang lưu...", "Saving...") : tr("Lưu trạng thái", "Save Status")}
          </button>
        </div>
      </form>
    </div>
  );

  if (compact) {
    return formBody;
  }

  return (
    <section className="reference-card mb-5 !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-5">
      {formBody}
    </section>
  );
}
