import { useId, useRef, useState } from "react";
import rentalService from "../api/customerRentalService";
import { useLanguage } from "../context/LanguageContext";

export default function RefundPreview({ agreementId, requestedMoveOutDate }) {
  const panelId = useId();
  const lock = useRef(false);
  const { t, formatCurrency } = useLanguage();
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [opened, setOpened] = useState(false);

  const fieldDefs = [
    { label: t("common.deposit", "Original Deposit"), key: "originalDeposit" },
    { label: t("common.deposit_balance", "Deposit Balance"), key: "depositBalance" },
    { label: t("moveout.unused_rent_refund", "Unused Rent Refund"), key: "estimatedUnusedRentRefund" },
    { label: t("common.deductions", "Cleaning Fee"), key: "estimatedCleaningFee" },
    { label: t("common.deductions", "Repair Fee"), key: "estimatedRepairFee" },
    { label: t("moveout.early_termination_fee", "Early Termination Fee"), key: "earlyTerminationFee" },
    { label: t("moveout.unpaid_charges", "Unpaid Debt / Invoices"), key: "unpaidDebt" },
    { label: t("common.net_refund", "Estimated Net Refund"), key: "estimatedNetRefund", isBold: true },
  ];

  async function load() {
    if (lock.current) return;
    lock.current = true;
    setOpened(true);
    setLoading(true);
    setError("");
    setPreview(null);
    try {
      setPreview(await rentalService.getRefundPreview(agreementId, requestedMoveOutDate));
    } catch (err) {
      setError(err.status === 404 ? t("common.no_data", "Not found.") : err.message || t("common.error", "Failed to load."));
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  return (
    <section className="mt-2 border-t border-[#E4E6EC] dark:border-zinc-800 pt-2.5 text-xs">
      <button
        type="button"
        onClick={load}
        disabled={loading}
        aria-expanded={opened}
        aria-controls={panelId}
        className="font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline disabled:opacity-50 cursor-pointer"
      >
        {loading ? t("common.loading", "...") : t("moveout.estimate", "Ước tính tiền cọc hoàn lại")}
      </button>
      <div id={panelId} hidden={!opened} aria-busy={loading}>
        {loading && <p role="status" className="mt-1.5 text-zinc-500 dark:text-zinc-400">{t("common.loading", "Đang tải...")}</p>}
        {error && <p role="alert" className="mt-1.5 text-red-600 dark:text-red-400 font-medium">{error}</p>}
        {preview && (
          <div className="mt-2 rounded-md border border-[#D4D7DF] bg-white p-3 dark:border-zinc-800 dark:bg-[#121216]">
            <dl className="space-y-1.5 text-xs">
              {fieldDefs.map(({ label, key, isBold }) => (
                <div
                  key={key}
                  className={`flex justify-between gap-2 ${
                    isBold
                      ? "border-t border-[#E4E6EC] dark:border-zinc-800 pt-1.5 font-bold text-zinc-950 dark:text-white"
                      : "text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  <dt>{label}</dt>
                  <dd className="font-mono tabular-nums">
                    {typeof preview[key] === "number" && Number.isFinite(preview[key])
                      ? formatCurrency(preview[key])
                      : "—"}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 text-[10px] text-zinc-500 dark:text-zinc-400">
              *{t("moveout.estimate_note", "Chỉ mang tính chất ước tính dựa trên biên bản kiểm tra kho.")}
            </p>
            {preview.note && (
              <p className="mt-1 text-[10px] text-zinc-500 dark:text-zinc-400 italic">
                {preview.note}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
