import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import QRCode from "qrcode";
import reservationService from "../api/customerReservationService";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import ShiftCoverageNotice from "../components/ShiftCoverageNotice";
import RentalTimelineCard from "../components/RentalTimelineCard";
import { formatCalendarDuration, formatPlainDate } from "../utils/rentalTimelineUtils";

function parseTypeAndSize(unitTypeName, isVi = true) {
  const name = String(unitTypeName || "").toLowerCase();
  let typeLabel = isVi ? "Kho hàng khô" : "Dry Storage";
  if (name.includes("seafood") || name.includes("freeze") || name.includes("đông lạnh") || name.includes("hải sản")) {
    typeLabel = isVi ? "Kho đông lạnh / Hải sản" : "Cold / Seafood Storage";
  } else if (name.includes("warm") || name.includes("heated") || name.includes("sưởi")) {
    typeLabel = isVi ? "Kho sưởi ấm" : "Heated Storage";
  } else if (name.includes("climate") || name.includes("nhiệt độ")) {
    typeLabel = isVi ? "Kho kiểm soát nhiệt độ" : "Climate Controlled";
  } else if (name.includes("locker") || name.includes("tủ khóa")) {
    typeLabel = isVi ? "Tủ khóa thông minh" : "Smart Locker";
  }

  let sizeLabel = isVi ? "Nhỏ (3 m²)" : "Small (3 m²)";
  if (name.includes("mini") || name.includes("1 m2") || name.includes("1 m²")) {
    sizeLabel = "Mini (1 m²)";
  } else if (name.includes("small") || name.includes("3 m2") || name.includes("3 m²")) {
    sizeLabel = isVi ? "Nhỏ (3 m²)" : "Small (3 m²)";
  } else if (name.includes("medium") || name.includes("6 m2") || name.includes("6 m²")) {
    sizeLabel = isVi ? "Trung bình (6 m²)" : "Medium (6 m²)";
  } else if ((name.includes("large") && !name.includes("extra")) || name.includes("10 m2") || name.includes("10 m²")) {
    sizeLabel = isVi ? "Lớn (10 m²)" : "Large (10 m²)";
  } else if (name.includes("extra large") || name.includes("xl") || name.includes("16 m2") || name.includes("16 m²")) {
    sizeLabel = isVi ? "Cực lớn (16 m²)" : "Extra Large (16 m²)";
  }

  return { typeLabel, sizeLabel };
}

export default function CustomerReservationDetail() {
  const { id } = useParams();
  const { t, translateStatus, formatDate, formatCurrency, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const [qrImageUrl, setQrImageUrl] = useState("");

  useEffect(() => {
    let active = true;
    const token = detail?.checkInQrToken;
    if (!token) {
      setQrImageUrl("");
      return undefined;
    }
    QRCode.toDataURL(token, { width: 220, margin: 2, errorCorrectionLevel: "M" })
      .then((url) => { if (active) setQrImageUrl(url); })
      .catch(() => { if (active) setQrImageUrl(""); });
    return () => { active = false; };
  }, [detail?.checkInQrToken]);

  const handleCancelReservation = async () => {
    const isPaid = detail.status?.toLowerCase() === "confirmed";
    const msg = isPaid
      ? t("reservation.confirm_cancel_refund", tr("Bạn có chắc muốn hủy đơn đặt chỗ này? Yêu cầu hoàn tiền sẽ được tự động gửi đến Quản lý cơ sở xử lý.", "Are you sure you want to cancel this reservation? A refund request will automatically be sent to the Facility Manager."))
      : t("reservation.confirm_cancel", tr("Bạn có chắc muốn hủy đơn đặt chỗ này?", "Are you sure you want to cancel this reservation?"));
    if (!window.confirm(msg)) return;

    setCancelling(true);
    try {
      await reservationService.cancelReservation(
        detail.id,
        tr("Khách hàng hủy trên trang chi tiết đặt chỗ", "Customer cancelled from reservation detail page")
      );
      setAttempt((n) => n + 1);
    } catch (err) {
      alert(err?.message || t("common.error", tr("Không thể hủy đơn đặt chỗ", "Unable to cancel reservation")));
    } finally {
      setCancelling(false);
    }
  };

  useEffect(() => {
    let active = true;
    reservationService.getReservationDetail(id)
      .then((data) => { if (active) setDetail(data); })
      .catch((err) => { if (active) setError(err.status === 404 ? t("common.no_data", "Not found") : err.message || t("common.error", "Error loading")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, attempt, t]);

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="billing" />

      {/* Full-Width Obsidian Context Strip */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6">
          <div className="space-y-1.5">
            <Link
              to="/billing"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:text-white"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_back</span>
              <span>{t("common.back", "Back to invoices")}</span>
            </Link>
            <h1 className="font-display text-2xl font-black tracking-tight text-white">
              {t("common.details", "Reservation Details")}
            </h1>
          </div>
          {detail && (
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-sm border border-zinc-700 bg-[#09090B] px-2.5 py-1 text-xs font-bold text-zinc-100 hover:bg-zinc-800 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">print</span>
                <span>{t("common.print_receipt")}</span>
              </button>
              <span className="inline-flex items-center rounded-sm border border-zinc-700 bg-[#09090B] px-2.5 py-1 font-mono text-xs font-bold text-zinc-100 tabular-nums">
                {detail.reservationCode}
              </span>
            </div>
          )}
        </div>
      </section>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6">
        {loading ? (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-lg border border-[#D4D7DF] bg-white p-5 text-xs font-semibold text-zinc-600 dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-400"
          >
            <span className="material-symbols-outlined animate-spin text-[18px] text-[#2563EB] dark:text-[#3B82F6]">progress_activity</span>
            <span>{t("common.loading", "Loading reservation...")}</span>
          </div>
        ) : error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-5 dark:border-red-900/60 dark:bg-red-950/35">
            <p role="alert" className="text-xs font-semibold text-red-700 dark:text-red-300">{error}</p>
            <button
              type="button"
              onClick={() => { setError(""); setLoading(true); setAttempt((n) => n + 1); }}
              className="mt-3 inline-flex min-h-[40px] items-center rounded-md border border-red-200 bg-white px-3.5 py-2 text-xs font-bold text-red-700 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-red-800 dark:bg-[#121216] dark:text-red-300 cursor-pointer"
            >
              {t("common.refresh", "Try again")}
            </button>
          </div>
        ) : detail && (
          <div className="space-y-6 rounded-lg border border-[#D4D7DF] bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#121216]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] pb-4 dark:border-zinc-800">
              <h2 className="font-mono text-base font-bold text-zinc-950 tabular-nums dark:text-white">
                {detail.reservationCode}
              </h2>
              <span className="inline-flex items-center rounded-sm border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-xs font-bold text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/15 dark:text-[#93C5FD]">
                {translateStatus(detail.displayStatus || detail.status)}
              </span>
            </div>
            <RentalTimelineCard
              source={detail}
              mode="reservation"
              variant="full"
              embedded
              className="border-b border-[#E4E6EC] pb-5 dark:border-zinc-800"
            />
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              {(() => {
                const { typeLabel, sizeLabel } = parseTypeAndSize(detail.unitTypeName, isVi);
                const durationText = formatCalendarDuration(detail.startDate, detail.endDate, isVi);
                return [
                  [t("common.facility", tr("Cơ sở", "Facility")), detail.facilityName, false],
                  [t("common.unit", tr("Ô kho", "Unit")), detail.unitCode, true],
                  [t("home.unit_type", tr("Loại ô kho", "Unit Type")), typeLabel, false],
                  [t("common.size", tr("Phân loại kích thước", "Size Category")), sizeLabel, false],
                  [t("common.start_date", tr("Ngày bắt đầu thuê", "Start Date")), formatPlainDate(detail.startDate, isVi), true],
                  [t("common.end_date", tr("Ngày kết thúc dự kiến", "End Date")), formatPlainDate(detail.endDate, isVi), true],
                  [t("timeline.duration", tr("Thời hạn hợp đồng", "Contract Duration")), durationText, true],
                  [t("common.price", tr("Đơn giá / tháng", "Monthly Rate")), detail.monthlyRateSnapshot == null ? null : formatCurrency(detail.monthlyRateSnapshot), true],
                  [t("common.deposit", tr("Tiền đặt cọc", "Deposit")), detail.depositSnapshot == null ? null : formatCurrency(detail.depositSnapshot), true],
                  [t("common.total", tr("Tổng giá trị hợp đồng", "Total")), detail.quotedTotal == null ? null : formatCurrency(detail.quotedTotal), true],
                ];
              })().map(([label, value, isMono]) => (
                <div key={label} className="rounded-md border border-[#E4E6EC] bg-[#F4F5F8] p-3 dark:border-zinc-800 dark:bg-[#18181B]">
                  <dt className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">{label}</dt>
                  <dd className={`mt-1 break-words text-sm font-bold text-zinc-950 dark:text-zinc-100 ${isMono ? "font-mono tabular-nums" : ""}`}>
                    {value ?? "—"}
                  </dd>
                </div>
              ))}
            </dl>
            {detail.checkInInstructions && (
              <section className="border-t border-[#E4E6EC] pt-5 dark:border-zinc-800">
                <h2 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
                  {t("access.keypad_instructions", "Check-in instructions")}
                </h2>
                <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {detail.checkInInstructions}
                </p>
              </section>
            )}
            <ShiftCoverageNotice
              mode="checkin"
              coverage={detail.startDateShiftCoverage || null}
              facilityId={detail.facilityId}
              date={detail.startDate ? String(detail.startDate).slice(0, 10) : undefined}
              eligibleForUrgentCheckIn={detail.status?.toLowerCase() === "confirmed" && !detail.checkedInAt}
              reservationId={detail.id}
            />
            {detail.checkInQrToken && (
              <section className="border-t border-[#E4E6EC] pt-5 dark:border-zinc-800">
                <h2 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
                  {t("table.code", "Check-in Code")}
                </h2>
                {qrImageUrl && (
                  <div className="mt-3 inline-block rounded-lg border-2 border-[#18181B] bg-white p-2.5 dark:border-zinc-700">
                    <img
                      src={qrImageUrl}
                      alt="Check-in QR"
                      className="h-44 w-44"
                    />
                  </div>
                )}
                <p className="mt-3 break-all rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3 font-mono text-xs font-semibold text-zinc-900 tabular-nums dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-100">
                  {detail.checkInQrToken}
                </p>
              </section>
            )}
            {!!detail.invoices?.length && (
              <section className="border-t border-[#E4E6EC] pt-5 dark:border-zinc-800">
                <h2 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
                  {t("billing.invoices", "Invoices")}
                </h2>
                <ul className="mt-2.5 divide-y divide-[#E4E6EC] rounded-md border border-[#D4D7DF] bg-[#F4F5F8] text-xs dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#18181B]">
                  {detail.invoices.map((invoice) => (
                    <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-zinc-950 tabular-nums dark:text-zinc-100">{invoice.invoiceNo}</span>
                        {(invoice.issueDate || invoice.dueDate) && (
                          <p className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                            {invoice.issueDate ? `${t("timeline.issue_date", tr("Phát hành", "Issued"))}: ${formatPlainDate(invoice.issueDate, isVi)}` : ""}
                            {invoice.issueDate && invoice.dueDate ? " · " : ""}
                            {invoice.dueDate ? `${t("timeline.due_date", tr("Hạn nộp", "Due"))}: ${formatPlainDate(invoice.dueDate, isVi)}` : ""}
                          </p>
                        )}
                      </div>
                      <span className="font-mono font-semibold text-zinc-700 tabular-nums dark:text-zinc-300">
                        {formatCurrency(invoice.totalAmount)} · {translateStatus(invoice.status)}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {["pending", "awaiting_deposit", "confirmed"].includes(detail.status?.toLowerCase()) && (
              <div className="flex justify-end pt-4 border-t border-[#E4E6EC] dark:border-zinc-800">
                <button
                  type="button"
                  onClick={handleCancelReservation}
                  disabled={cancelling}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-4 text-xs font-bold text-red-700 transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">cancel</span>
                  {cancelling
                    ? t("common.loading", tr("Đang xử lý...", "Processing..."))
                    : detail.status?.toLowerCase() === "confirmed"
                    ? t("reservation.cancel_and_refund", tr("Hủy đặt chỗ & Hoàn tiền", "Cancel & Request Refund"))
                    : t("common.cancel", tr("Hủy đặt chỗ", "Cancel Reservation"))}
                </button>
              </div>
            )}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
