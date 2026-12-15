import DatePicker from "@/components/ui/date-picker";
import { useEffect, useId, useRef, useState } from "react";
import RefundPreview from "./RefundPreview";
import rentalService from "../api/customerRentalService";
import { useLanguage } from "../context/LanguageContext";

const POPULAR_BANKS = [
  "Vietcombank (VCB)",
  "Techcombank (TCB)",
  "BIDV",
  "VietinBank",
  "Agribank",
  "MB Bank",
  "ACB",
  "VPBank",
  "TPBank",
  "Sacombank",
  "HDBank",
  "VIB",
  "SHB",
  "MSB",
  "SeABank",
  "OCB",
];

function getTodayVN() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const val = (type) => parts.find((p) => p.type === type)?.value || "";
  return `${val("year")}-${val("month")}-${val("day")}`;
}

function normalizeIsoDate(raw) {
  if (!raw) return "";
  const str = String(raw).trim();
  const match = str.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : "";
}

export default function MoveOutRequest({ agreementId, endDate }) {
  const id = useId();
  const lock = useRef(false);
  const { t, lang, formatCurrency, formatDate, translateStatus } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const todayStr = getTodayVN();
  const endDateStr = normalizeIsoDate(endDate);
  const maxDateStr = endDateStr ? (endDateStr >= todayStr ? endDateStr : todayStr) : undefined;
  const isPastContractEnd = Boolean(endDateStr && endDateStr < todayStr);

  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [bankName, setBankName] = useState("Vietcombank (VCB)");
  const [accountNumber, setAccountNumber] = useState("");
  const [accountHolder, setAccountHolder] = useState("");

  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const [bankSubmitted, setBankSubmitted] = useState(false);
  const [moveOutQrToken, setMoveOutQrToken] = useState("");
  const [payoutCompleted, setPayoutCompleted] = useState(null);

  const syncStateFromStorage = () => {
    try {
      if (!agreementId) return;
      const payoutRaw = localStorage.getItem(`refund_payout_completed_${agreementId}`);
      if (payoutRaw) {
        setPayoutCompleted(JSON.parse(payoutRaw));
      }
      const bankRaw = localStorage.getItem(`refund_bank_info_${agreementId}`);
      if (bankRaw) {
        const parsed = JSON.parse(bankRaw);
        if (parsed.requestedMoveOutDate) setDate(parsed.requestedMoveOutDate);
        if (parsed.bankName) setBankName(parsed.bankName);
        if (parsed.accountNumber) setAccountNumber(parsed.accountNumber);
        if (parsed.accountHolder) setAccountHolder(parsed.accountHolder);
        setBankSubmitted(true);
      }
    } catch (err) {
      console.warn("Storage sync error:", err);
    }
  };

  useEffect(() => {
    syncStateFromStorage();

    const handleStorageChange = (e) => {
      if (!e.key || e.key.includes(String(agreementId))) {
        syncStateFromStorage();
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [agreementId]);

  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    setError("");

    if (!date) {
      setError(t("common.required", "Date required"));
      return;
    }

    if (date < todayStr) {
      setError(tr("Ngày trả kho không được nhỏ hơn hôm nay.", "Move-out date cannot be earlier than today."));
      return;
    }

    if (maxDateStr && date > maxDateStr) {
      setError(
        isPastContractEnd
          ? tr(
              `Hợp đồng đã quá hạn từ ngày ${formatDate(endDateStr)}. Vui lòng chọn ngày trả kho là hôm nay (${formatDate(todayStr)}) hoặc gia hạn hợp đồng.`,
              `This agreement expired on ${formatDate(endDateStr)}. Please select today (${formatDate(todayStr)}) or renew the agreement.`
            )
          : tr(
              `Ngày trả kho không được vượt quá ngày kết thúc hợp đồng (${formatDate(endDateStr)}). Vui lòng gia hạn hợp đồng nếu muốn thuê tiếp.`,
              `Move-out date cannot exceed the agreement end date (${formatDate(endDateStr)}). Please renew if you wish to extend.`
            )
      );
      return;
    }

    if (!bankName.trim() || !accountNumber.trim() || !accountHolder.trim()) {
      setError(t("common.required", "Bank details required"));
      return;
    }

    lock.current = true;
    setSending(true);

    try {
      const bankData = {
        requestedMoveOutDate: date,
        bankName: bankName.trim(),
        bankAccountNo: accountNumber.trim(),
        bankAccountNumber: accountNumber.trim(),
        accountNumber: accountNumber.trim(),
        bankAccountHolder: accountHolder.trim().toUpperCase(),
        accountHolder: accountHolder.trim().toUpperCase(),
        submittedAt: new Date().toISOString(),
      };

      const resp = await rentalService.requestMoveOut(agreementId, {
        requestedMoveOutDate: date,
        reason: reason.trim(),
        ...bankData,
      });

      localStorage.setItem(`refund_bank_info_${agreementId}`, JSON.stringify(bankData));
      window.dispatchEvent(new Event("storage"));

      if (resp?.moveOutQrToken) {
        setMoveOutQrToken(resp.moveOutQrToken);
      }
      setBankSubmitted(true);
    } catch (err) {
      setError(err?.message || t("common.error", "Error requesting move-out"));
    } finally {
      lock.current = false;
      setSending(false);
    }
  }

  return (
    <details className="text-xs group">
      <summary className="cursor-pointer font-semibold text-zinc-950 dark:text-zinc-100 hover:text-[#2563EB] dark:hover:text-[#60A5FA] flex items-center justify-between transition-colors select-none py-0.5">
        <span className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-400">output</span>
          <span className="font-display font-extrabold text-zinc-950 dark:text-zinc-100">{t("moveout.preview", "Báo trả kho & Xem trước hoàn cọc")}</span>
        </span>
        <span className="material-symbols-outlined text-[18px] text-zinc-400 group-open:rotate-180 transition-transform">expand_more</span>
      </summary>
      <div className="pt-3 border-t border-[#E4E6EC] dark:border-zinc-800 mt-2.5">
        <RefundPreview agreementId={agreementId} requestedMoveOutDate={date} />

      {payoutCompleted ? (
        <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-100 space-y-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-[22px]">verified</span>
            <div>
              <h4 className="font-display font-extrabold text-sm text-emerald-900 dark:text-emerald-200">{t("status.refunded", "Refund Completed")}</h4>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-md bg-white dark:bg-[#121216] p-2.5 border border-emerald-200 dark:border-emerald-900/60">
            <div>
              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">{t("common.net_refund", "Refund Amount")}:</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 text-xs tabular-nums">
                {formatCurrency(payoutCompleted.amount)}
              </span>
            </div>
            {payoutCompleted.transactionRef && (
              <div>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">{t("table.code", "Ref")}:</span>
                <span className="font-mono font-bold text-zinc-900 dark:text-zinc-100 text-xs tabular-nums">{payoutCompleted.transactionRef}</span>
              </div>
            )}
            {payoutCompleted.bankName && (
              <div>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">{t("common.account_number", "Account")}:</span>
                <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200 text-xs tabular-nums">{payoutCompleted.bankName} - {payoutCompleted.accountNumber}</span>
              </div>
            )}
            {payoutCompleted.completedAt && (
              <div>
                <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">{t("common.date", "Date")}:</span>
                <span className="font-mono text-zinc-600 dark:text-zinc-400 text-xs tabular-nums">{formatDate(payoutCompleted.completedAt)}</span>
              </div>
            )}
          </div>

          {payoutCompleted.proofUrl && (
            <div className="space-y-1.5 border-t border-emerald-200 dark:border-emerald-900/60 pt-2.5">
              <span className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">receipt_long</span>
                {t("common.upload_proof", "Receipt Proof")}:
              </span>
              <div className="overflow-hidden rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-[#121216] p-1 max-w-sm">
                <img
                  src={payoutCompleted.proofUrl}
                  alt={t("common.upload_proof", "Proof")}
                  className="max-h-56 w-full object-contain rounded-sm"
                />
              </div>
            </div>
          )}
        </div>
      ) : bankSubmitted ? (
        <div className="mt-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 text-xs text-zinc-950 dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/10 dark:text-zinc-100 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[#2563EB] dark:text-[#60A5FA] text-[20px] mt-0.5">mark_email_read</span>
            <div>
              <p className="font-bold text-zinc-950 dark:text-zinc-100 text-xs leading-snug">
                {t("moveout.request_submitted", "Bank details submitted")}
              </p>
              {date && (
                <p className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-0.5">
                  {t("moveout.moveout_date", "Ngày trả kho")}: <strong className="font-mono">{formatDate(date)}</strong>
                </p>
              )}
            </div>
          </div>

          <div className="rounded-md bg-white dark:bg-[#121216] p-2.5 border border-[#D4D7DF] dark:border-zinc-800 space-y-1.5 text-zinc-700 dark:text-zinc-300">
            <p className="font-semibold text-zinc-900 dark:text-zinc-100 text-[11px]">{t("common.bank_info", "Bank Information")}:</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div>
                <span className="text-zinc-500 dark:text-zinc-400 block text-[10px]">{t("common.bank_name", "Bank")}:</span>
                <strong className="text-zinc-950 dark:text-zinc-100">{bankName || "—"}</strong>
              </div>
              <div>
                <span className="text-zinc-500 dark:text-zinc-400 block text-[10px]">{t("common.account_number", "Account")}:</span>
                <strong className="text-zinc-950 dark:text-zinc-100 font-mono tabular-nums">{accountNumber || "—"}</strong>
              </div>
              <div>
                <span className="text-zinc-500 dark:text-zinc-400 block text-[10px]">{t("common.account_holder", "Holder")}:</span>
                <strong className="text-zinc-950 dark:text-zinc-100 uppercase">{accountHolder || "—"}</strong>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#BFDBFE]/80 dark:border-zinc-800 pt-2 text-[11px]">
            <span className="text-[#1D4ED8] dark:text-[#93C5FD] font-medium flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]">schedule</span>
              {translateStatus("pending_manager_payout")}
            </span>
            {moveOutQrToken && (
              <span className="font-mono text-[10px] text-zinc-700 dark:text-zinc-300 bg-white dark:bg-[#121216] px-2 py-0.5 rounded-sm border border-[#D4D7DF] dark:border-zinc-700 truncate max-w-[180px]" title={moveOutQrToken}>
                QR: {moveOutQrToken.slice(0, 18)}...
              </span>
            )}
            <button
              type="button"
              onClick={() => setBankSubmitted(false)}
              className="text-[#2563EB] dark:text-[#60A5FA] font-semibold underline hover:text-[#1D4ED8] cursor-pointer"
            >
              {t("common.edit", "Edit")}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} aria-busy={sending} className="mt-3 space-y-3">
          <fieldset disabled={sending} className="space-y-3 text-xs">
            <div>
              <label htmlFor={`${id}-date`} className="mb-1 block font-semibold text-zinc-700 dark:text-zinc-300">
                {t("moveout.expected_date", "Expected Move-out Date")} *
              </label>
              <DatePicker
                id={`${id}-date`}
                required
                min={todayStr}
                max={maxDateStr}
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  setError("");
                }}
              />
              {maxDateStr && (
                <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                  {isPastContractEnd
                    ? tr(
                        `Hợp đồng đã quá hạn (${formatDate(endDateStr)}). Chỉ có thể chọn trả kho trong hôm nay (${formatDate(todayStr)}) hoặc gia hạn hợp đồng.`,
                        `Agreement expired on ${formatDate(endDateStr)}. You can only move out today (${formatDate(todayStr)}) or renew first.`
                      )
                    : tr(
                        `Ngày trả kho tối đa: ${formatDate(maxDateStr)} (theo hạn hợp đồng). Nếu cần ở thêm, vui lòng gia hạn hợp đồng.`,
                        `Latest allowed move-out date: ${formatDate(maxDateStr)} (agreement end date). Renew if you need more time.`
                      )}
                </p>
              )}
            </div>

            <div>
              <label htmlFor={`${id}-reason`} className="mb-1 block font-semibold text-zinc-700 dark:text-zinc-300">
                {t("moveout.reason", "Reason (Optional)")}
              </label>
              <textarea
                id={`${id}-reason`}
                rows={2}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder={t("common.notes", "Notes...")}
                className="w-full rounded-md border border-[#D4D7DF] bg-white p-2 text-xs text-zinc-950 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
              />
            </div>

            <div className="rounded-md border border-[#D4D7DF] bg-white p-3 space-y-2.5 dark:border-zinc-800 dark:bg-[#121216]">
              <div className="flex items-center gap-1.5 font-bold text-zinc-950 dark:text-zinc-100 text-xs">
                <span className="material-symbols-outlined text-[#2563EB] dark:text-[#3B82F6] text-[18px]">account_balance</span>
                <span>{t("common.bank_info", "Bank Account for Refund")} *</span>
              </div>

              <div className="space-y-2 pt-1">
                <div>
                  <label htmlFor={`${id}-bank`} className="mb-1 block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                    {t("common.bank_name", "Beneficiary Bank")} *
                  </label>
                  <select
                    id={`${id}-bank`}
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full rounded-md border border-[#D4D7DF] bg-white p-2 text-xs text-zinc-950 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 cursor-pointer"
                  >
                    {POPULAR_BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label htmlFor={`${id}-acc`} className="mb-1 block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                      {t("common.account_number", "Account Number")} *
                    </label>
                    <input
                      id={`${id}-acc`}
                      type="text"
                      required
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder={t("common.account_number", "Account number")}
                      className="w-full rounded-md border border-[#D4D7DF] bg-white p-2 font-mono text-xs text-zinc-950 tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label htmlFor={`${id}-holder`} className="mb-1 block text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                      {t("common.account_holder", "Account Holder")} *
                    </label>
                    <input
                      id={`${id}-holder`}
                      type="text"
                      required
                      value={accountHolder}
                      onChange={(e) => setAccountHolder(e.target.value)}
                      placeholder={t("common.account_holder", "Holder name")}
                      className="w-full rounded-md border border-[#D4D7DF] bg-white p-2 text-xs text-zinc-950 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 uppercase"
                    />
                  </div>
                </div>
              </div>
            </div>

            {error && <p role="alert" className="text-red-600 dark:text-red-400 text-xs font-medium">{error}</p>}

            <button
              type="submit"
              disabled={sending || !date || !bankName || !accountNumber || !accountHolder}
              className="w-full min-h-[40px] bastion-chamfer-sm bg-[#18181B] hover:bg-[#2563EB] p-2.5 font-bold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-50 text-xs dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
            >
              {sending ? t("common.loading", "Submitting...") : t("moveout.send_bank", "Submit Bank Account")}
            </button>
          </fieldset>
        </form>
      )}
      </div>
    </details>
  );
}
