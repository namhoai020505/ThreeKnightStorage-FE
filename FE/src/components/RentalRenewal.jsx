import SelectDropdown from "@/components/ui/select-dropdown";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, Tag, X } from "lucide-react";
import rentalService from "../api/customerRentalService";
import catalogApi from "../services/api/catalogApi";
import { useLanguage } from "../context/LanguageContext";
import {
  formatVoucherDiscountSummary,
  formatVoucherDropdownOption,
} from "../utils/voucherUtils";

export default function RentalRenewal({ unit, onClose }) {
  const navigate = useNavigate();
  const { t, lang, formatCurrency, formatDate, translateStatus } = useLanguage();
  const isVi = lang === "vi";
  const dialog = useRef(null);
  const lock = useRef(false);
  const [months, setMonths] = useState(1);
  const [promoCode, setPromoCode] = useState("");
  const [availablePromotions, setAvailablePromotions] = useState([]);
  const [promotionsLoading, setPromotionsLoading] = useState(false);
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
    let active = true;
    setPromotionsLoading(true);
    catalogApi
      .getAvailablePromotions({
        facilityId: unit?.facilityId,
        unitTypeId: unit?.rawRental?.unitTypeId ?? unit?.unitTypeId,
        durationMonths: months,
        includeAll: true,
      })
      .then((list) => {
        if (active) setAvailablePromotions(Array.isArray(list) ? list : []);
      })
      .catch(() => {
        if (active) setAvailablePromotions([]);
      })
      .finally(() => {
        if (active) setPromotionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [unit?.facilityId, unit?.rawRental?.unitTypeId, unit?.unitTypeId, months]);

  useEffect(() => {
    if (!result) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [result]);

  const selectedDropdownPromo = useMemo(() => {
    const normalized = promoCode.trim().toUpperCase();
    if (!normalized) return "";
    return availablePromotions.some((p) => String(p.code || "").toUpperCase() === normalized)
      ? normalized
      : "";
  }, [availablePromotions, promoCode]);

  const matchedPromotion = useMemo(() => {
    const normalized = promoCode.trim().toUpperCase();
    if (!normalized) return null;
    return availablePromotions.find((p) => String(p.code || "").toUpperCase() === normalized) || null;
  }, [availablePromotions, promoCode]);

  const eligibleCount = useMemo(
    () => availablePromotions.filter((p) => p.isEligible !== false).length,
    [availablePromotions]
  );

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
      const normalizedPromo = promoCode.trim().toUpperCase();
      const data = await rentalService.renewAgreement(unit.id, months, normalizedPromo || undefined);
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
      className={`fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-lg rounded-lg border border-[#D4D7DF] bg-white p-6 text-zinc-950 shadow-2xl backdrop:bg-black/50 dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100 ${result ? "max-h-[88vh] overflow-y-auto" : "min-h-[420px] overflow-visible"}`}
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

          <dl className="space-y-2 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3.5 text-xs dark:border-zinc-800 dark:bg-[#18181B]">
            {[
              [t("table.code", "Code"), result.renewalId],
              [t("common.end_date", "Current Expiry"), result.oldEndDate ? formatDate(result.oldEndDate) : "—"],
              [t("renewal.new_end_date", "New Expiry"), result.requestedEndDate || result.newEndDate ? formatDate(result.requestedEndDate || result.newEndDate) : "—"],
              ...(result.appliedPromotionCode
                ? [[t("vouchers.applied_promo_code", "Mã giảm giá áp dụng"), result.appliedPromotionCode, "emerald"]]
                : []),
              ...(result.discountAmount > 0
                ? [[t("vouchers.applied_discount", "Giảm giá khuyến mãi"), `-${formatCurrency(result.discountAmount)}`, "emerald"]]
                : []),
              [t("renewal.renewal_fee", "Renewal Amount"), formatCurrency(result.totalRenewalAmount)],
              ...(result.overdueLateFeeAmount > 0 ? [[t("renewal.overdue_fee", "Overdue & Late Fee"), formatCurrency(result.overdueLateFeeAmount)]] : []),
              [t("billing.total_due", "Total Due"), formatCurrency(result.totalDueAmount || result.totalRenewalAmount)],
              ...(result.invoiceNo ? [[t("billing.invoice_no", "Invoice"), result.invoiceNo]] : []),
              [t("common.status", "Status"), translateStatus("pending_payment")],
            ].map(([labelText, value, tone]) => (
              <div key={labelText} className="flex flex-wrap justify-between gap-2">
                <dt className="text-zinc-500 dark:text-zinc-400">{labelText}</dt>
                <dd
                  className={`font-mono font-semibold tabular-nums ${
                    tone === "emerald"
                      ? "text-emerald-700 dark:text-emerald-400"
                      : "text-zinc-950 dark:text-zinc-100"
                  }`}
                >
                  {value}
                </dd>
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

          {/* Voucher / Promotion Selector */}
          <div className="space-y-2.5 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3.5 dark:border-zinc-800 dark:bg-[#18181B]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                <span className="font-bold text-zinc-900 dark:text-zinc-100">
                  {t("vouchers.section_title", "Mã giảm giá / Ưu đãi")}
                </span>
                {!promotionsLoading && eligibleCount > 0 && (
                  <span className="rounded-xs border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 tabular-nums dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {eligibleCount} {isVi ? "khả dụng" : "ready"}
                  </span>
                )}
              </div>
              <Link
                to="/vouchers"
                onClick={onClose}
                className="text-[11px] font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
              >
                {t("vouchers.view_all", "Xem tất cả mã")} →
              </Link>
            </div>

            <SelectDropdown
              id="renewal-voucher-select"
              ariaLabel={t("vouchers.dropdown_label", "Chọn nhanh mã giảm giá")}
              disabled={busy || promotionsLoading}
              value={selectedDropdownPromo}
              onChange={(event) => {
                setError("");
                setPromoCode(String(event?.target?.value ?? "").trim().toUpperCase());
              }}
              menuClassName="w-full max-w-full"
              placeholder={
                promotionsLoading
                  ? t("vouchers.dropdown_loading", "Đang tải mã giảm giá khả dụng...")
                  : availablePromotions.length === 0
                  ? t("vouchers.dropdown_empty", "Chưa có mã ưu đãi khả dụng cho cấu hình này")
                  : t("vouchers.dropdown_placeholder", "-- Chọn mã giảm giá khả dụng --")
              }
            >
              <option value="">
                {promotionsLoading
                  ? t("vouchers.dropdown_loading", "Đang tải mã giảm giá khả dụng...")
                  : availablePromotions.length === 0
                  ? t("vouchers.dropdown_empty", "Chưa có mã ưu đãi khả dụng cho cấu hình này")
                  : t("vouchers.dropdown_placeholder", "-- Chọn mã giảm giá khả dụng --")}
              </option>
              {availablePromotions.map((promo) => (
                <option
                  key={promo.promotionId ?? promo.code}
                  value={promo.code}
                  disabled={promo.isEligible === false}
                >
                  {formatVoucherDropdownOption(promo, isVi)}
                </option>
              ))}
            </SelectDropdown>

            <div className="flex items-center gap-2">
              <input
                type="text"
                disabled={busy}
                value={promoCode}
                onChange={(e) => {
                  setError("");
                  setPromoCode(e.target.value.toUpperCase());
                }}
                placeholder={t("vouchers.manual_placeholder", "Nhập mã giảm giá (VD: WELCOME10)")}
                className="h-9 min-w-0 flex-1 rounded-md border border-[#D4D7DF] bg-white px-3 font-mono text-xs font-bold uppercase tracking-wider text-zinc-950 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-500 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 disabled:opacity-50 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100 dark:placeholder:text-zinc-400"
              />
              {promoCode && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setError("");
                    setPromoCode("");
                  }}
                  aria-label={t("vouchers.remove_btn", "Gỡ mã")}
                  className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-[#D4D7DF] bg-white px-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("vouchers.remove_btn", "Gỡ mã")}</span>
                </button>
              )}
            </div>

            {promoCode.trim() ? (
              <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[11px] text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/45 dark:text-emerald-200">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <span className="truncate">
                  {t("vouchers.applied_code_label", "Đã áp dụng mã")}:{" "}
                  <strong className="font-mono font-black tracking-wider">{promoCode.trim()}</strong>
                  {matchedPromotion ? ` · ${formatVoucherDiscountSummary(matchedPromotion, isVi)}` : ""}
                </span>
              </div>
            ) : (
              <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                {t(
                  "vouchers.renewal_hint",
                  "Chọn mã từ danh sách gợi ý hoặc nhập tay. Hệ thống sẽ tự động khấu trừ khi tạo hóa đơn gia hạn."
                )}
              </p>
            )}
          </div>

          {error && <p role="alert" className="font-medium text-red-600 dark:text-red-400">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[44px] bastion-chamfer-sm bg-[#18181B] p-3 font-bold text-white transition hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
          >
            {busy ? t("common.loading", "Submitting...") : t("my_units.renew", "Renew")}
          </button>
        </form>
      )}
    </dialog>
  );
}
