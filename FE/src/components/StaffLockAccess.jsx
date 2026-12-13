import { useLanguage } from "../context/LanguageContext";
import { useRef, useState } from "react";
import staffAgreementService from "../api/staffAgreementService";

export default function StaffLockAccess({
 agreementId, onLocked }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const lock = useRef(false);

  async function submit(event) {
    event.preventDefault();
    if (!reason.trim()) {
      setError(tr("Vui lòng nhập lý do khóa quyền truy cập.", "Enter the reason for locking access."));
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setLoading(true);
    setError("");
    try {
      await staffAgreementService.lockAccess(agreementId, reason.trim());
      setSuccess(true);
      await onLocked?.();
    } catch (err) {
      setError(err.message || tr("Không thể khóa quyền truy cập hợp đồng.", "Unable to lock agreement access."));
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  if (success) return <p role="status" className="mt-3 rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">{t("access.lock_success", tr("Đã khóa truy cập thành công.", "Access locked successfully."))}</p>;

  return <div className="mt-3 border-t border-red-200 dark:border-red-900/60 pt-3 text-xs">
    <button type="button" onClick={() => setOpen((value) => !value)} className="inline-flex h-10 items-center gap-1.5 rounded-md border border-red-300 dark:border-red-800 bg-white dark:bg-[#121216] px-3 font-bold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors whitespace-nowrap cursor-pointer">
      <span className="material-symbols-outlined text-[16px]">{open ? "close" : "lock"}</span>
      <span>{open ? tr("Hủy khóa truy cập", "Cancel access lock") : tr("Khóa truy cập", "Lock access")}</span>
    </button>
    {open && <form onSubmit={submit} className="mt-2.5 space-y-2.5">
      <label className="block font-semibold text-zinc-700 dark:text-zinc-300">{t("common.reason", tr("Lý do", "Reason"))}<textarea required rows="2" value={reason} onChange={(event) => setReason(event.target.value)} placeholder={tr("Thanh toán quá hạn hoặc niêm phong kiểm tra", "Payment overdue or sealing inspection reason")} className="mt-1 block w-full rounded-md border border-red-200 dark:border-red-900/70 bg-white dark:bg-[#121216] p-2.5 text-zinc-950 dark:text-zinc-100 outline-none focus:border-red-500" /></label>
      {error && <p role="alert" className="rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-2 text-red-700 dark:text-red-300 font-medium">{error}</p>}
      <button disabled={loading} className="h-10 whitespace-nowrap bastion-chamfer-sm bg-red-700 hover:bg-red-800 px-4 font-bold text-white transition-colors disabled:opacity-50 cursor-pointer">{loading ? tr("Đang khóa...", "Locking...") : tr("Xác nhận khóa truy cập", "Confirm lock access")}</button>
    </form>}
  </div>;
}
