import SelectDropdown from "@/components/ui/select-dropdown";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import rentalService from "../api/customerRentalService";
import { useLanguage } from "../context/LanguageContext";

export default function RentalRenewal({ unit, onClose }) {
  const navigate = useNavigate();
  const { t, formatCurrency, formatDate, translateStatus } = useLanguage();
  const dialog = useRef(null);
  const lock = useRef(false);
  const [months, setMonths] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [timeLeft, setTimeLeft] = useState(15 * 60);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) {
      element.showModal();
    }
    return () => {
      if (element && element.open) element.close();
    };
  }, []);

  useEffect(() => {
    if (!result) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [result]);

  const formattedCountdown = `${Math.floor(timeLeft / 60)
    .toString()
    .padStart(2, "0")}:${(timeLeft % 60).toString().padStart(2, "0")}`;

  async function submit(event) {
    event.preventDefault();
    if (lock.current || result) return;
    const rawStatus = String(unit?.rawStatus || unit?.status || "").toLowerCase();
    if (rawStatus === "defaulted") {
      setError(
        t(
          "renewal.defaulted_blocked",
          "Hợp đồng đã quá hạn nghiêm trọng (>30 ngày) và đang chờ thanh lý, không thể tự gia hạn trực tuyến. Vui lòng liên hệ quản lý cơ sở."
        )
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const data = await rentalService.renewAgreement(unit.id, months);
      setResult(data);
      setTimeLeft(15 * 60);
    } catch (err) {
      setError(err.status === 404 ? t("common.no_data", "Not found") : err.message || t("common.error", "Failed to renew"));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => {
        if (lock.current) event.preventDefault();
        else onClose();
      }}
      aria-labelledby="renewal-title"
      className={`fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-[#D4D7DF] bg-white p-6 text-zinc-950 shadow-2xl backdrop:bg-black/50 dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100 ${result ? "max-h-[85vh] overflow-y-auto" : "min-h-[380px] overflow-visible"}`}
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#E4E6EC] pb-3.5 dark:border-zinc-800">
        <h2 id="renewal-title" className="font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white">
          {t("renewal.title", "Renew")} • {t("common.unit", "Unit")} <span className="font-mono tabular-nums">{unit.unitCode}</span>
        </h2>
        <button
          id="btn-close-renewal-modal"
          type="button"
          disabled={busy}
          onClick={onClose}
          className="rounded-md border border-[#D4D7DF] bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-[#F4F5F8] disabled:opacity-50 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
        >
          {t("common.close", "Close")}
        </button>
      </div>

      {result ? (
        <div className="mt-4 space-y-3 text-sm">
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/35">
            <div className="flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-200">
              <span className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] animate-pulse text-amber-600 dark:text-amber-400">
                  timer
                </span>
                {t("common.due_date", "Hold Time")}:
              </span>
              <span className="font-mono text-sm font-black text-amber-800 tabular-nums dark:text-amber-300">
                {formattedCountdown}
              </span>
            </div>
          </div>

          <dl className="space-y-2 rounded-md bg-[#F4F5F8] p-3.5 text-xs border border-[#D4D7DF] dark:border-zinc-800 dark:bg-[#18181B]">
            {[
              [t("table.code", "Code"), result.renewalId],
              [t("common.end_date", "Current Expiry"), result.oldEndDate ? formatDate(result.oldEndDate) : "—"],
              [t("renewal.new_end_date", "New Expiry"), result.requestedEndDate || result.newEndDate ? formatDate(result.requestedEndDate || result.newEndDate) : "—"],
              [t("renewal.renewal_fee", "Renewal Amount"), formatCurrency(result.totalRenewalAmount)],
              ...(result.overdueLateFeeAmount > 0 ? [[t("renewal.overdue_fee", "Overdue & Late Fee"), formatCurrency(result.overdueLateFeeAmount)]] : []),
              [t("billing.total_due", "Total Due"), formatCurrency(result.totalDueAmount || result.totalRenewalAmount)],
              ...(result.invoiceNo ? [[t("billing.invoice_no", "Invoice"), result.invoiceNo]] : []),
              [t("common.status", "Status"), translateStatus("pending_payment")],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-2">
                <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
                <dd className="font-mono font-semibold text-zinc-950 tabular-nums dark:text-zinc-100">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate("/checkout", {
                  state: {
                    renewalId: result.renewalId,
                    invoiceId: result.invoiceId,
                    amount: result.totalDueAmount || result.totalRenewalAmount,
                    agreementNo: unit.unitCode,
                  },
                });
              }}
              className="w-full min-h-[44px] bastion-chamfer-sm bg-[#18181B] py-2.5 text-xs font-bold text-white transition hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
            >
              {t("billing.pay_now", "Pay Now")}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate("/billing");
              }}
              className="w-full min-h-[40px] rounded-md border border-[#D4D7DF] bg-white py-2 text-xs font-semibold text-zinc-700 transition hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {t("nav.billing", "Invoices")}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} aria-busy={busy} className="mt-4 space-y-4 text-xs">
          <label className="block font-semibold text-zinc-700 dark:text-zinc-300">
            {t("renewal.select_months", "Select Duration")}
            <SelectDropdown
              disabled={busy}
              value={months}
              onChange={(event) => setMonths(Number(event.target.value))}
              className="mt-2 w-full rounded-md border border-[#D4D7DF] p-2 dark:border-zinc-700"
            >
              {Array.from({ length: 12 }, (_, index) => index + 1).map((value) => (
                <option key={value} value={value}>
                  {value} {t("renewal.months_count", "months")}
                </option>
              ))}
            </SelectDropdown>
          </label>
          {error && <p role="alert" className="text-red-600 dark:text-red-400 font-medium">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[44px] bastion-chamfer-sm bg-[#18181B] p-3 font-bold text-white hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition cursor-pointer"
          >
            {busy ? t("common.loading", "Submitting...") : t("my_units.renew", "Renew")}
          </button>
        </form>
      )}
    </dialog>
  );
}
