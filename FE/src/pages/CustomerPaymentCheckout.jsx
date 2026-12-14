import { useState, useMemo, useEffect } from "react";
import QRCode from "qrcode";
import { usePaymentCheckout } from "../hooks/usePaymentCheckout";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import ShiftCoverageNotice from "../components/ShiftCoverageNotice";
import { formatVnd } from "../lib/utils";
import { CHECKOUT_STATUS } from "../constants/paymentConstants";

function CustomerPaymentCheckout() {
  const { t, formatCurrency, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const {
    checkout,
    reservation,
    loading,
    error,
    status,
    partialInfo,
    checkInQrToken,
    formattedCountdown,
    progressPercent,
    cancelModalOpen,
    cancelling,
    cancelError,
    handleOpenCancelModal,
    handleCloseCancelModal,
    handleConfirmCancel,
    navigate,
  } = usePaymentCheckout();

  const displayAmount =
    partialInfo?.remainingAmount ??
    checkout?.amount ??
    checkout?.vietQr?.amount ??
    reservation?.quotedTotal ??
    reservation?.amount ??
    0;

  const bankCode = checkout?.vietQr?.bankCode || "";
  const accountNo = checkout?.vietQr?.accountNo || "";
  const accountName = checkout?.vietQr?.accountName || "";
  const memo = checkout?.vietQr?.transferContent || checkout?.invoiceNo || "";
  const isPayOs = checkout?.provider === "PayOS" || checkout?.paymentMethod === "payos";
  const [payOsQrImageUrl, setPayOsQrImageUrl] = useState("");
  const currentQrSrc = payOsQrImageUrl || checkout?.vietQr?.qrImageUrl || "";
  const [copiedField, setCopiedField] = useState(null);
  const [checkInQrImageUrl, setCheckInQrImageUrl] = useState("");

  useEffect(() => {
    let active = true;
    if (!checkout?.qrCode) {
      setPayOsQrImageUrl("");
      return undefined;
    }
    QRCode.toDataURL(checkout.qrCode, { width: 280, margin: 2, errorCorrectionLevel: "M" })
      .then((url) => { if (active) setPayOsQrImageUrl(url); })
      .catch(() => { if (active) setPayOsQrImageUrl(""); });
    return () => { active = false; };
  }, [checkout?.qrCode]);

  useEffect(() => {
    let active = true;
    if (!checkInQrToken) {
      setCheckInQrImageUrl("");
      return undefined;
    }
    QRCode.toDataURL(checkInQrToken, { width: 220, margin: 2, errorCorrectionLevel: "M" })
      .then((url) => { if (active) setCheckInQrImageUrl(url); })
      .catch(() => { if (active) setCheckInQrImageUrl(""); });
    return () => { active = false; };
  }, [checkInQrToken]);

  const copyToClipboard = (text, fieldName) => {
    if (!text) return;
    navigator.clipboard.writeText(String(text));
    setCopiedField(fieldName);
    setTimeout(() => {
      setCopiedField(null);
    }, 2000);
  };

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="billing" />

      {/* Full-Width Obsidian Payment Header Band */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-end justify-between gap-4 px-4 py-5 lg:px-6">
          <div>
            <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
              {t("billing.vnpay_qr", "VietQR Payment")}
            </h1>
            {reservation?.reservationCode && (
              <p className="mt-1 text-xs text-zinc-300">
                {t("table.code", "Code")}:{" "}
                <span className="font-mono font-bold text-white tabular-nums">{reservation.reservationCode}</span>
              </p>
            )}
          </div>
          {status !== CHECKOUT_STATUS.SUCCESS &&
            status !== CHECKOUT_STATUS.EXPIRED &&
            status !== CHECKOUT_STATUS.FAILED &&
            !loading &&
            !(error && !checkout) && (
              <div className="inline-flex items-center gap-2 rounded-sm border border-amber-500/40 bg-amber-950/60 px-3 py-1.5 font-mono text-xs font-bold text-amber-300 tabular-nums">
                <span className="material-symbols-outlined animate-pulse text-[16px] text-amber-400">timer</span>
                <span>{t("common.due_date", "Hold Time")}: {formattedCountdown}</span>
              </div>
            )}
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-8 lg:px-6">
        {loading ? (
          <div className="mx-auto mt-12 flex max-w-[480px] flex-col items-center justify-center rounded-lg border border-[#D4D7DF] bg-white p-12 text-center dark:border-zinc-800 dark:bg-[#121216]">
            <span className="material-symbols-outlined animate-spin text-[36px] text-[#2563EB] dark:text-[#3B82F6]">
              progress_activity
            </span>
            <div className="mt-4 font-display text-base font-extrabold text-zinc-950 dark:text-zinc-100">
              {t("common.loading", "Loading...")}
            </div>
          </div>
        ) : error && !checkout ? (
          <div className="mx-auto mt-10 max-w-[500px] rounded-lg border border-red-200 bg-white p-8 text-center dark:border-red-900/60 dark:bg-[#121216]">
            <span className="material-symbols-outlined text-[44px] text-red-600 dark:text-red-400">
              error_outline
            </span>
            <h2 className="mt-3 font-display text-lg font-extrabold text-red-700 dark:text-red-300">
              {t("billing.pay_failed", "Payment Error")}
            </h2>
            <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">{error}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => navigate("/units")}
                className="inline-flex min-h-[40px] items-center gap-2 bastion-chamfer-sm bg-[#18181B] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">search</span>
                {t("home.available_units", "Available Units")}
              </button>
              <button
                onClick={() => navigate("/billing")}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#D4D7DF] bg-white px-5 py-2.5 text-xs font-semibold text-zinc-700 transition hover:bg-[#F4F5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {t("nav.billing", "Invoices")}
              </button>
            </div>
          </div>
        ) : status === CHECKOUT_STATUS.SUCCESS ? (
          (() => {
            const successInvoiceNo = String(checkout?.invoiceNo || reservation?.reservationCode || "").toUpperCase();
            const isChargeInvoice = successInvoiceNo.startsWith("INV-CHG-");
            const isPenaltyInvoice = successInvoiceNo.startsWith("INV-PEN-");
            const isRenewalInvoice =
              successInvoiceNo.startsWith("INV-RENEW-") ||
              successInvoiceNo.startsWith("INV-AUTO-") ||
              successInvoiceNo.startsWith("INV-MTH-");
            const hasReservationTarget = Boolean(
              reservation?.reservationId || reservation?.id || checkout?.reservationId
            );
            const rsvTargetId = reservation?.reservationId || reservation?.id || checkout?.reservationId;

            const successTitle = isChargeInvoice
              ? tr("Thanh toán phụ phí thành công", "Extra Charge Paid Successfully")
              : isPenaltyInvoice
              ? tr("Tất toán phí phạt trả kho thành công", "Move-out Penalty Settled")
              : isRenewalInvoice
              ? tr("Thanh toán gia hạn / kỳ thuê thành công", "Renewal / Billing Period Paid")
              : t("billing.pay_success", tr("Thanh toán thành công", "Payment Successful"));

            const successSubtitle = isChargeInvoice
              ? tr("Khoản phụ phí hư hại / sự cố đã được ghi nhận thanh toán đầy đủ.", "The damage/incident charge has been recorded as paid in full.")
              : isPenaltyInvoice
              ? tr("Công nợ sau nghiệm thu đã được tất toán. Hợp đồng của bạn đã hoàn tất.", "Post-inspection balance has been settled. Your agreement is now complete.")
              : isRenewalInvoice
              ? tr("Hóa đơn thuê kho kỳ mới đã được thanh toán và cập nhật vào hợp đồng.", "Your rental renewal invoice has been paid and applied to your agreement.")
              : t("common.success", tr("Thành công", "Success"));

            const successTypeLabel = isChargeInvoice
              ? tr("Phụ phí hư hại / Sự cố (Ticket)", "Damage / Incident Fee (Ticket)")
              : isPenaltyInvoice
              ? tr("Phí phạt nghiệm thu trả kho", "Move-out Inspection Penalty")
              : isRenewalInvoice
              ? tr("Tiền thuê / Gia hạn định kỳ", "Recurring Rent / Renewal")
              : tr("Đặt chỗ & Thuê kho", "Reservation & Storage Rental");

            return (
              <div className="mx-auto mt-4 max-w-[540px] rounded-lg border border-emerald-200 bg-white p-7 sm:p-8 text-center dark:border-emerald-900/60 dark:bg-[#121216]">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <span className="material-symbols-outlined text-[40px]">check_circle</span>
                </div>
                <h2 className="mt-5 font-display text-2xl font-extrabold tracking-tight text-emerald-700 dark:text-emerald-300">
                  {successTitle}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {successSubtitle}
                </p>

                <div className="mt-6 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-4 text-left text-xs dark:border-zinc-800 dark:bg-[#18181B]">
                  <div className="flex justify-between py-2 border-b border-[#E4E6EC] dark:border-zinc-800">
                    <span className="text-zinc-500 dark:text-zinc-400">{t("table.code", "Code")}:</span>
                    <span className="font-mono font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
                      {checkout?.invoiceNo || reservation?.reservationCode || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-[#E4E6EC] dark:border-zinc-800">
                    <span className="text-zinc-500 dark:text-zinc-400">{t("common.type", "Loại hóa đơn")}:</span>
                    <span className="font-semibold text-zinc-950 dark:text-zinc-100">{successTypeLabel}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-[#E4E6EC] dark:border-zinc-800">
                    <span className="text-zinc-500 dark:text-zinc-400">{t("common.amount", "Amount")}:</span>
                    <span className="font-mono font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
                      {formatCurrency(displayAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-zinc-500 dark:text-zinc-400">{t("billing.payment_method", "Method")}:</span>
                    <span className="font-medium text-zinc-950 dark:text-zinc-100">
                      {isPayOs ? "PayOS (VietQR)" : t("billing.bank_transfer", "Bank Transfer")}
                    </span>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                  {hasReservationTarget && !isChargeInvoice && !isPenaltyInvoice && (
                    <button
                      onClick={() => navigate(`/reservations/${rsvTargetId}`)}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">qr_code_2</span>
                      {t("reservation.view_checkin_qr", "Check-in QR")}
                    </button>
                  )}
                  {(isChargeInvoice || isPenaltyInvoice) && (
                    <button
                      onClick={() => navigate("/billing")}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                      {t("nav.billing", "Lịch sử hóa đơn")}
                    </button>
                  )}
                  {isChargeInvoice && (
                    <button
                      onClick={() => navigate("/support")}
                      className="inline-flex min-h-[40px] items-center gap-2 bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">support_agent</span>
                      {t("nav.support", "Ticket hỗ trợ")}
                    </button>
                  )}
                  {!isChargeInvoice && (
                    <button
                      onClick={() => navigate("/my-units")}
                      className="inline-flex min-h-[40px] items-center gap-2 bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">warehouse</span>
                      {t("nav.my_units", "My Units")}
                    </button>
                  )}
                  {!isChargeInvoice && !isPenaltyInvoice && (
                    <button
                      onClick={() => navigate("/access-control")}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#D4D7DF] bg-white px-4 py-2 text-xs font-bold text-zinc-900 transition hover:border-[#18181B] hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:border-zinc-500 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">key</span>
                      {t("access.pin_display", "PIN Code")}
                    </button>
                  )}
                </div>
                {checkInQrToken && (
                  <div className="mt-5 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-4 text-center text-xs dark:border-zinc-800 dark:bg-[#18181B]">
                    <div className="font-bold text-zinc-950 dark:text-zinc-100 mb-2">
                      {tr("Mã QR Check-in (Xuất trình tại quầy)", "Check-in QR (Present at Counter)")}
                    </div>
                    {checkInQrImageUrl && (
                      <div className="mx-auto mb-3 inline-block rounded-lg border-2 border-[#18181B] bg-white p-2 dark:border-zinc-600">
                        <img
                          src={checkInQrImageUrl}
                          alt="Check-in QR"
                          className="h-44 w-44"
                        />
                      </div>
                    )}
                    <p className="break-all font-mono text-[11px] text-zinc-600 tabular-nums dark:text-zinc-300">{checkInQrToken}</p>
                  </div>
                )}
              </div>
            );
          })()
        ) : status === CHECKOUT_STATUS.EXPIRED ? (
          <div className="mx-auto mt-6 max-w-[520px] rounded-lg border border-red-200 bg-white p-8 text-center dark:border-red-900/60 dark:bg-[#121216]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600 dark:border-red-800 dark:bg-red-950/60 dark:text-red-400">
              <span className="material-symbols-outlined text-[40px]">timer_off</span>
            </div>
            <h2 className="mt-5 font-display text-2xl font-extrabold text-red-700 dark:text-red-300">
              {t("status.expired", "Expired")}
            </h2>
            <div className="mt-6">
              <button
                onClick={() => navigate("/units")}
                className="inline-flex min-h-[44px] items-center gap-2 bastion-chamfer-sm bg-[#18181B] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">refresh</span>
                {t("my_units.rent_btn", "Rent Unit")}
              </button>
            </div>
          </div>
        ) : status === CHECKOUT_STATUS.FAILED ? (
          <div className="mx-auto mt-6 max-w-[520px] rounded-lg border border-red-200 bg-white p-8 text-center dark:border-red-900/60 dark:bg-[#121216]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600 dark:border-red-800 dark:bg-red-950/60 dark:text-red-400">
              <span className="material-symbols-outlined text-[40px]">cancel</span>
            </div>
            <h2 className="mt-5 font-display text-2xl font-extrabold text-red-700 dark:text-red-300">
              {t("status.cancelled", "Cancelled")}
            </h2>
            <div className="mt-6 flex justify-center gap-3">
              <button
                onClick={() => navigate("/units")}
                className="inline-flex min-h-[44px] items-center gap-2 bastion-chamfer-sm bg-[#18181B] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">search</span>
                {t("my_units.rent_btn", "Rent Unit")}
              </button>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-[500px]">
            <div className="overflow-hidden rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-800/70 dark:bg-amber-950/35">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-200">
                  <span className="material-symbols-outlined animate-pulse text-[18px] text-amber-600 dark:text-amber-400">
                    timer
                  </span>
                  {t("common.due_date", "Hold Time")}:
                </div>
                <div className="font-mono text-xl font-black tracking-wider text-amber-800 tabular-nums dark:text-amber-300">
                  {formattedCountdown}
                </div>
              </div>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-amber-200/70 dark:bg-amber-950">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-red-600 transition-all duration-1000"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {(reservation?.startDateShiftCoverage || reservation?.facilityId) && (
              <div className="mt-4">
                <ShiftCoverageNotice
                  mode="quote"
                  coverage={reservation?.startDateShiftCoverage || null}
                  facilityId={reservation?.facilityId}
                  date={reservation?.startDate ? String(reservation.startDate).slice(0, 10) : undefined}
                />
              </div>
            )}

            <div className="mt-5 rounded-lg border border-[#D4D7DF] bg-white p-6 text-center dark:border-zinc-800 dark:bg-[#121216]">
              <div className="flex items-center justify-center gap-2 font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white">
                <span>{t("billing.vnpay_qr", "VietQR Payment")}</span>
                {isPayOs && (
                  <span className="rounded-sm bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    PayOS
                  </span>
                )}
              </div>
              {reservation?.reservationCode && (
                <div className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  {t("table.code", "Code")}:{" "}
                  <span className="font-mono font-bold text-zinc-950 tabular-nums dark:text-zinc-100">{reservation.reservationCode}</span>
                </div>
              )}

              <div className="mt-4 flex flex-col items-center">
                <div className="relative h-[290px] w-[290px] overflow-hidden rounded-lg border-2 border-[#18181B] bg-white p-2.5 dark:border-zinc-600 flex items-center justify-center">
                  {currentQrSrc ? (
                    <img
                      key={currentQrSrc}
                      src={currentQrSrc}
                      alt="VietQR Payment Code"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-zinc-500 p-4 text-center">
                      <span className="material-symbols-outlined text-[40px] text-zinc-300 mb-2">qr_code_scanner</span>
                      <span className="text-xs">{t("billing.qr_not_available", "QR code is being generated...")}</span>
                    </div>
                  )}
                </div>

                <div className="mt-2.5 text-[11px] text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[14px] text-emerald-600 dark:text-emerald-400">verified</span>
                  {t("billing.payment_method", "Mobile Banking / E-Wallet")}
                </div>

                <div className="mt-3 text-sm font-bold text-zinc-950 dark:text-zinc-100">
                  {accountName || t("billing.bank_transfer", "Bank Transfer")}
                </div>
                <div className="mt-0.5 font-mono text-2xl font-black text-[#2563EB] tabular-nums dark:text-[#60A5FA]">
                  {formatCurrency(displayAmount)}
                </div>
                {partialInfo && (
                  <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    {tr(
                      `Đã nhận thanh toán một phần: ${formatCurrency(partialInfo.paidAmount)} / ${formatCurrency(partialInfo.totalAmount)}. Vui lòng chuyển khoản phần còn lại ${formatCurrency(partialInfo.remainingAmount)}.`,
                      `Partial payment received: ${formatCurrency(partialInfo.paidAmount)} / ${formatCurrency(partialInfo.totalAmount)}. Please transfer remaining ${formatCurrency(partialInfo.remainingAmount)}.`
                    )}
                  </div>
                )}

                <div className="mt-4 w-full rounded-md bg-[#F4F5F8] border border-[#D4D7DF] p-4 text-left text-xs space-y-2.5 dark:border-zinc-800 dark:bg-[#18181B]">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-500 dark:text-zinc-400">{t("common.bank_name", "Bank")}:</span>
                    <span className="font-bold text-zinc-950 dark:text-zinc-100">{bankCode || "—"}</span>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E4E6EC] pt-2.5 dark:border-zinc-800">
                    <span className="text-zinc-500 dark:text-zinc-400">{t("common.account_number", "Account Number")}:</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-zinc-950 tabular-nums dark:text-zinc-100">{accountNo || "—"}</span>
                      {accountNo && (
                        <button
                          type="button"
                          onClick={() => copyToClipboard(accountNo, "acc")}
                          className="rounded-md bg-white border border-[#D4D7DF] px-2.5 py-1 text-[11px] font-semibold text-zinc-900 hover:border-[#18181B] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100 dark:hover:border-[#3B82F6] transition cursor-pointer"
                        >
                          {copiedField === "acc" ? t("common.copied", "Copied") : t("common.copy", "Copy")}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E4E6EC] pt-2.5 dark:border-zinc-800">
                    <span className="text-zinc-500 dark:text-zinc-400">{t("common.account_holder", "Account Holder")}:</span>
                    <span className="font-bold text-zinc-950 dark:text-zinc-100">{accountName || "—"}</span>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#E4E6EC] pt-2.5 dark:border-zinc-800">
                    <span className="text-zinc-500 dark:text-zinc-400">{t("common.notes", "Memo")}:</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-xs text-zinc-950 tabular-nums dark:text-zinc-100">{memo || "—"}</span>
                      {memo && (
                        <button
                          type="button"
                          onClick={() => copyToClipboard(memo, "memo")}
                          className="rounded-md bg-white border border-[#D4D7DF] px-2.5 py-1 text-[11px] font-semibold text-zinc-900 hover:border-[#18181B] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100 dark:hover:border-[#3B82F6] transition cursor-pointer"
                        >
                          {copiedField === "memo" ? t("common.copied", "Copied") : t("common.copy", "Copy")}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <span className="material-symbols-outlined animate-spin text-[16px] text-[#2563EB] dark:text-[#3B82F6]">
                    sync
                  </span>
                  {t("common.loading", "Listening for payment...")}
                </div>

                {checkout?.checkoutUrl && (
                  <a
                    href={checkout.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 bastion-chamfer-sm bg-[#18181B] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
                  >
                    <span className="material-symbols-outlined text-[18px]">open_in_new</span>
                    {t("billing.open_payos_checkout", tr("Mở trang thanh toán PayOS", "Open PayOS Checkout"))}
                  </a>
                )}
              </div>

              <div className="mt-6 border-t border-[#E4E6EC] pt-4 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={handleOpenCancelModal}
                  className="min-h-[40px] rounded-md border border-red-200 bg-white px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-red-900/60 dark:bg-[#18181B] dark:text-red-300 dark:hover:bg-red-950/50 transition cursor-pointer"
                >
                  {t("common.cancel", "Cancel Reservation")}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />

      {cancelModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
          onClick={(e) => e.target === e.currentTarget && handleCloseCancelModal()}
        >
          <div className="w-full max-w-[400px] rounded-lg border border-[#D4D7DF] bg-white p-6 text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600 dark:border-red-800 dark:bg-red-950/60 dark:text-red-400">
                <span className="material-symbols-outlined text-[22px]">warning</span>
              </div>
              <div>
                <h3 className="font-display text-base font-extrabold text-zinc-950 dark:text-white">{t("reservation.cancel_confirm_title", "Confirm Cancel")}</h3>
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {t("reservation.cancel_confirm_message", "Are you sure you want to cancel this reservation?")}
            </p>

            {cancelError && (
              <div className="mt-3 rounded-md bg-red-50 border border-red-200 p-2.5 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                {cancelError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={handleCloseCancelModal}
                disabled={cancelling}
                className="min-h-[40px] rounded-md border border-[#D4D7DF] bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:bg-zinc-800 transition disabled:opacity-50 cursor-pointer"
              >
                {t("common.back", "Keep")}
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={cancelling}
                className="min-h-[40px] rounded-md bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {cancelling ? t("common.loading", "Cancelling...") : t("reservation.cancel_confirm_title", "Confirm Cancel")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CustomerPaymentCheckout;
