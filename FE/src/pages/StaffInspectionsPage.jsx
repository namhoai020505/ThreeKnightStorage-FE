import DatePicker from "@/components/ui/date-picker";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import PageBackground from "../components/PageBackground";
import staffInspectionService from "../api/staffInspectionService";
import InspectionFormModal from "../components/InspectionFormModal";
import { useLanguage } from "../context/LanguageContext";

function today() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type) => parts.find((part) => part.type === type).value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

function cleanUnitCode(code) {
  if (!code || code === "N/A") return "—";
  let s = String(code).trim();
  s = s.replace(/^(Unit|Ô kho|Kho)\s*/i, "");
  s = s.replace(/-(PENDING|INSPECT|OCCUPIED|AVAILABLE|CLEANING|MAINTENANCE|RESERVED|RENTED|VACANT).*$/i, "");
  return s.trim() || "—";
}

function extractBankInfo(item) {
  if (item?.bankName || item?.bankAccountNo || item?.bankAccountHolder) {
    return {
      bankName: item.bankName || "",
      accountNo: item.bankAccountNo || "",
      accountHolder: item.bankAccountHolder || "",
    };
  }
  const raw = item?.reason;
  if (!raw || typeof raw !== "string") return null;
  let str = raw.trim();
  while ((str.startsWith('"') && str.endsWith('"')) || (str.startsWith("'") && str.endsWith("'"))) {
    str = str.slice(1, -1).trim();
  }
  if (str.includes('\\"')) str = str.replace(/\\"/g, '"');
  if (str.startsWith("{") && str.endsWith("}")) {
    try {
      const parsed = JSON.parse(str);
      if (parsed.bank || parsed.acc || parsed.holder) {
        return {
          bankName: parsed.bank || "",
          accountNo: parsed.acc || "",
          accountHolder: parsed.holder || "",
        };
      }
    } catch {
      // ignore
    }
  }
  if (str.includes("BANK:") || str.includes("ACC:")) {
    const parts = str.split("|");
    return {
      bankName: parts.find((p) => p.startsWith("BANK:"))?.replace("BANK:", "").trim() || "",
      accountNo: parts.find((p) => p.startsWith("ACC:"))?.replace("ACC:", "").trim() || "",
      accountHolder: parts.find((p) => p.startsWith("NAME:"))?.replace("NAME:", "").trim() || "",
    };
  }
  return null;
}

export default function StaffInspectionsPage() {
  const { t, formatCurrency, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [facilityId, setFacilityId] = useState("");
  const [date, setDate] = useState(() => today());
  const [filterAll, setFilterAll] = useState(true);
  const [inspections, setInspections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toastMsg, setToastMsg] = useState("");
  const [selectedInspection, setSelectedInspection] = useState(null);

  const requestId = useRef(0);

  const loadData = async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");

    try {
      const params = {
        facilityId: facilityId ? Number(facilityId) : undefined,
      };
      if (!filterAll && date) {
        params.date = date;
      }

      const data = await staffInspectionService.getAssignedInspections(params);
      if (currentRequest === requestId.current) {
        setInspections(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err.message || tr("Không thể tải danh sách kho cần kiểm tra.", "Unable to load assigned inspections."));
      }
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, date, filterAll]);

  function handleInspectionSuccess(result) {
    const unitCode = selectedInspection?.unitCode || "—";
    const isOver = result.penaltyAmount > 0;
    setToastMsg(
      isOver
        ? `${t("staff_inspections.over_deposit", "Hư hỏng vượt cọc: Phạt thêm")} ${formatCurrency(result.penaltyAmount)} (${t("common.unit", "Kho")} ${unitCode})`
        : `${t("staff_inspections.deduct_damage", "Khấu trừ hư hại: Hoàn lại")} ${formatCurrency(result.refundAmount)} (${t("common.unit", "Kho")} ${unitCode})`
    );

    // Cập nhật trạng thái item tại local
    setInspections((prev) =>
      prev.map((item) =>
        item.id === selectedInspection.id
          ? {
              ...item,
              status: "completed",
              inspectionResult: result,
              refundAmount: result.refundAmount,
              penaltyAmount: result.penaltyAmount,
              hasDamage: result.hasDamage,
            }
          : item
      )
    );
  }

  return (
    <div className="relative min-h-screen bg-[#ECEEF2] dark:bg-[#09090B] text-zinc-950 dark:text-zinc-100">
      <PageBackground />
      {/* Obsidian Field Operations Bar */}
      <header className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto max-w-[1320px] px-4 py-4 lg:px-6 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <Link
              to="/staff-dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white transition-colors"
            >
              {t("staff_inspections.back", "← Bảng điều khiển Nhân viên")}
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                {t("staff_inspections.title", "Kiểm tra trả kho & Nghiệm thu cọc")}
              </h1>
              {facilityId && (
                <span className="rounded-md border border-zinc-700 bg-[#121216] px-2 py-0.5 font-mono tabular-nums text-xs text-zinc-300">
                  FAC-{facilityId}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={loadData}
            className="h-10 rounded-md border border-zinc-700 bg-[#121216] px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {loading ? t("common.loading", "Đang tải...") : t("common.refresh", "Làm mới")}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-4 py-6 lg:px-6">
        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4 text-xs">
          <label className="font-semibold text-zinc-600 dark:text-zinc-400 flex items-center gap-2">
            {t("common.facility", "Cơ sở")}:
            <input
              type="number"
              min="1"
              step="1"
              value={facilityId}
              onChange={(e) => setFacilityId(e.target.value)}
              placeholder={t("common.all_facilities", "Tất cả cơ sở")}
              className="h-10 w-32 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-3 font-mono tabular-nums text-xs text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </label>

          <label className="font-semibold text-zinc-600 dark:text-zinc-400 flex items-center gap-2">
            {t("moveout.moveout_date", "Ngày trả kho")}:
            <div className="w-44">
              <DatePicker
                value={date}
                disabled={filterAll}
                onChange={(e) => {
                  setFilterAll(false);
                  setDate(e.target.value);
                }}
              />
            </div>
          </label>

          <div className="flex gap-1.5 ml-auto rounded-md bg-[#F4F5F8] dark:bg-[#121216] p-1 border border-[#E4E6EC] dark:border-zinc-800">
            <button
              type="button"
              onClick={() => {
                setFilterAll(false);
                setDate(today());
              }}
              className={`h-9 rounded-md px-3 font-bold transition-colors cursor-pointer ${
                !filterAll && date === today()
                  ? "bg-[#2563EB] text-white"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-[#18181B] hover:text-zinc-950 dark:hover:text-zinc-100"
              }`}
            >
              {t("common.today", "Hôm nay")}
            </button>
            <button
              type="button"
              onClick={() => setFilterAll((v) => !v)}
              className={`h-9 rounded-md px-3 font-bold transition-colors cursor-pointer ${
                filterAll
                  ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                  : "text-zinc-600 dark:text-zinc-400 hover:bg-white dark:hover:bg-[#18181B] hover:text-zinc-950 dark:hover:text-zinc-100"
              }`}
            >
              {t("common.all_dates", "Tất cả ngày")}
            </button>
          </div>
        </div>

        {toastMsg && (
          <div role="status" className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs font-bold text-emerald-900 dark:text-emerald-200">
            <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-[18px]">verified</span>
            <span>{toastMsg}</span>
          </div>
        )}

        {/* List of Expiring Units Assigned for Inspection */}
        <section aria-label={tr("Danh sách kiểm tra", "Inspection list")} aria-busy={loading} className="mt-5">
          {loading ? (
            <p role="status" className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {t("common.loading", "Đang tải...")}
            </p>
          ) : error ? (
            <div role="alert" className="rounded-lg bg-white dark:bg-[#18181B] p-6 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/60">
              <p className="font-semibold">{error}</p>
              <button type="button" onClick={loadData} className="mt-2 text-sm text-zinc-950 dark:text-zinc-100 underline cursor-pointer">
                {t("common.refresh", "Thử lại")}
              </button>
            </div>
          ) : inspections.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-12 text-center text-zinc-500 dark:text-zinc-400 space-y-2">
              <span className="material-symbols-outlined text-4xl text-zinc-300 dark:text-zinc-700">fact_check</span>
              <p className="font-semibold text-zinc-700 dark:text-zinc-300">
                {t("common.no_data", "Không có dữ liệu")}
              </p>
            </div>
          ) : (
            <>
              <p className="mb-3 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{inspections.length}</span> {t("staff_inspections.inspected_units_count", "kho cần nghiệm thu trả kho")}
              </p>

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {inspections.map((item) => {
                  const deposit = Number(item.depositAmount ?? item.deposit ?? 0);
                  const isCompleted = item.status === "completed" || item.inspectionResult != null;
                  const hasDamage = item.hasDamage || item.inspectionResult?.hasDamage;
                  const isOver = (item.penaltyAmount ?? item.inspectionResult?.penaltyAmount) > 0;
                  const refundAmt = Number(item.refundAmount ?? item.inspectionResult?.refundAmount ?? 0);
                  const normalizedPayoutStatus = String(item.payoutStatus || "").trim().toLowerCase();
                  const isRefundCompleted = Boolean(normalizedPayoutStatus === "completed" || item.refundedAt);
                  const isRefundRejected = normalizedPayoutStatus === "rejected";

                  return (
                    <article
                      key={item.id}
                      className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4 text-xs transition-colors hover:border-zinc-400 dark:hover:border-zinc-700 flex flex-col justify-between"
                    >
                      <div>
                        {/* Header: Unit & Status */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 pb-2.5">
                          <div className="flex items-center gap-1.5">
                            <span className="material-symbols-outlined text-[18px] text-zinc-950 dark:text-zinc-100">warehouse</span>
                            <strong className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                              {t("common.unit", "Ô kho")} <span className="font-mono tabular-nums">{cleanUnitCode(item.unitCode)}</span>
                            </strong>
                          </div>
                          <span
                            className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-bold uppercase border ${
                              isCompleted
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900"
                                : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900"
                            }`}
                          >
                            {isCompleted ? t("staff_inspections.inspected", "Đã nghiệm thu") : t("staff_inspections.pending_inspection", "Chờ kiểm tra")}
                          </span>
                        </div>

                        {/* Details */}
                        <dl className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                          <div>
                            <dt className="text-[11px] text-zinc-500 dark:text-zinc-400">{t("common.customer", "Khách hàng")}</dt>
                            <dd className="font-semibold text-zinc-950 dark:text-zinc-100 truncate">{item.customerName || "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-zinc-500 dark:text-zinc-400">{t("common.phone", "Điện thoại")}</dt>
                            <dd className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-200 truncate">{item.customerPhone || "—"}</dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-zinc-500 dark:text-zinc-400">{t("common.agreement", "Hợp đồng")}</dt>
                            <dd className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300 truncate">{item.agreementNo || `#${item.id}`}</dd>
                          </div>
                          <div>
                            <dt className="text-[11px] text-zinc-500 dark:text-zinc-400">{t("moveout.end_date", "Ngày hết hạn / Trả")}</dt>
                            <dd className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-200 truncate">
                              {item.expirationDate || item.requestedMoveOutDate || today()}
                            </dd>
                          </div>
                        </dl>

                        {/* Tiền cọc */}
                        <div className="mt-3 flex items-center justify-between rounded-md bg-[#F4F5F8] dark:bg-[#121216] p-2.5 border border-[#E4E6EC] dark:border-zinc-800">
                          <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">{t("moveout.initial_deposit", "Tiền cọc ban đầu")}:</span>
                          <span className="font-mono tabular-nums text-xs font-bold text-zinc-950 dark:text-zinc-100">{formatCurrency(deposit)}</span>
                        </div>

                        {/* Tài khoản ngân hàng nhận hoàn cọc của khách */}
                        {(() => {
                          const bank = extractBankInfo(item);
                          if (!bank) return null;
                          return (
                            <div className="mt-2.5 rounded-md border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-2.5 text-[11px] space-y-1">
                              <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                                <span className="material-symbols-outlined text-[15px]">account_balance</span>
                                <span>{tr("TK nhận hoàn cọc (Quản lý chuyển khoản):", "Customer Refund Bank Account:")}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-zinc-700 dark:text-zinc-300">
                                {bank.bankName && (
                                  <span>
                                    <span className="text-zinc-500 dark:text-zinc-400">{tr("Ngân hàng", "Bank")}:</span>{" "}
                                    <strong className="text-zinc-950 dark:text-zinc-100">{bank.bankName}</strong>
                                  </span>
                                )}
                                {bank.accountNo && (
                                  <span>
                                    <span className="text-zinc-500 dark:text-zinc-400">STK:</span>{" "}
                                    <strong className="font-mono tabular-nums text-zinc-950 dark:text-zinc-100 bg-white dark:bg-[#121216] px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                                      {bank.accountNo}
                                    </strong>
                                  </span>
                                )}
                                {bank.accountHolder && (
                                  <span>
                                    <span className="text-zinc-500 dark:text-zinc-400">{tr("Chủ TK", "Holder")}:</span>{" "}
                                    <strong className="text-zinc-950 dark:text-zinc-100">{bank.accountHolder}</strong>
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Chỉ báo ảnh bàn giao & ảnh trả kho */}
                        {((item.handoverBaseline?.photoUrls?.length || 0) > 0 || (item.checkOutPhotoUrls?.length || 0) > 0) && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {(item.handoverBaseline?.photoUrls?.length || 0) > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-sm border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                                <span className="material-symbols-outlined text-[13px]">compare</span>
                                {tr(`${item.handoverBaseline.photoUrls.length} ảnh bàn giao gốc`, `${item.handoverBaseline.photoUrls.length} baseline photo(s)`)}
                              </span>
                            )}
                            {(item.checkOutPhotoUrls?.length || 0) > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-sm border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                <span className="material-symbols-outlined text-[13px]">photo_camera</span>
                                {tr(`${item.checkOutPhotoUrls.length} ảnh trả kho`, `${item.checkOutPhotoUrls.length} return photo(s)`)}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Kết quả kiểm tra nếu đã thực hiện */}
                        {isCompleted && (
                          <div className="mt-3 space-y-2 rounded-md p-2.5 border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] text-[11px]">
                            {isOver ? (
                              <div className="rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 p-2 text-rose-900 dark:text-rose-200">
                                <span className="font-bold flex items-center gap-1">
                                  <span className="material-symbols-outlined text-[14px] text-rose-600 dark:text-rose-400">warning</span>
                                  <span>
                                    {t("staff_inspections.over_deposit", "Hư hỏng vượt cọc: Phạt thêm")}{" "}
                                    <span className="font-mono tabular-nums">{formatCurrency(item.penaltyAmount ?? item.inspectionResult?.penaltyAmount)}</span>
                                  </span>
                                </span>
                              </div>
                            ) : hasDamage ? (
                              <div className="rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 p-2 text-amber-900 dark:text-amber-200">
                                <span className="font-bold">
                                  {t("staff_inspections.deduct_damage", "Khấu trừ hư hại: Hoàn lại")}{" "}
                                  <span className="font-mono tabular-nums">{formatCurrency(item.refundAmount ?? item.inspectionResult?.refundAmount)}</span>
                                </span>
                              </div>
                            ) : (
                              <div className="rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 p-2 text-emerald-900 dark:text-emerald-200">
                                <span className="font-bold">{t("staff_inspections.intact_refund", "Kho nguyên vẹn: Hoàn trả 100% cọc")}</span>
                              </div>
                            )}

                            {/* Trạng thái chi trả theo Module 2 */}
                            <div>
                              {isOver ? (
                                <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-2 py-0.5 font-bold text-rose-800 dark:text-rose-300 text-[10px]">
                                  <span className="material-symbols-outlined text-[12px]">receipt_long</span>
                                  {tr("Chờ khách hàng thanh toán hóa đơn phạt", "Awaiting customer penalty payment")}
                                </span>
                              ) : refundAmt <= 0 ? (
                                <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-2 py-0.5 font-bold text-zinc-700 dark:text-zinc-300 text-[10px]">
                                  <span className="material-symbols-outlined text-[12px]">task_alt</span>
                                  {tr("Đã tất toán (Không hoàn cọc)", "Settled (No deposit refund)")}
                                </span>
                              ) : item.refundMethod === "cash" ? (
                                isRefundCompleted ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 px-2 py-0.5 font-bold text-emerald-800 dark:text-emerald-300 text-[10px]">
                                    <span className="material-symbols-outlined text-[12px]">payments</span>
                                    {tr(
                                      `Đã chi trả tiền mặt tại quầy (${formatCurrency(refundAmt)})`,
                                      `Cash paid at counter (${formatCurrency(refundAmt)})`
                                    )}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 px-2 py-0.5 font-bold text-amber-800 dark:text-amber-300 text-[10px]">
                                    <span className="material-symbols-outlined text-[12px]">schedule</span>
                                    {tr(
                                      `Chờ chi trả tiền mặt tại quầy (${formatCurrency(refundAmt)})`,
                                      `Awaiting counter cash payout (${formatCurrency(refundAmt)})`
                                    )}
                                  </span>
                                )
                              ) : isRefundCompleted ? (
                                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 px-2 py-0.5 font-bold text-emerald-800 dark:text-emerald-300 text-[10px]">
                                  <span className="material-symbols-outlined text-[12px]">check_circle</span>
                                  {tr(
                                    `Đã hoàn tất chuyển khoản hoàn cọc (${formatCurrency(refundAmt)})`,
                                    `Bank refund completed (${formatCurrency(refundAmt)})`
                                  )}
                                </span>
                              ) : isRefundRejected ? (
                                <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-2 py-0.5 font-bold text-rose-800 dark:text-rose-300 text-[10px]">
                                  <span className="material-symbols-outlined text-[12px]">cancel</span>
                                  {tr("Yêu cầu hoàn cọc đã bị Quản lý từ chối", "Refund request rejected by Manager")}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 px-2 py-0.5 font-bold text-amber-800 dark:text-amber-300 text-[10px]">
                                  <span className="material-symbols-outlined text-[12px]">schedule</span>
                                  {tr(
                                    `Đang chờ Quản lý chuyển khoản hoàn cọc (${formatCurrency(refundAmt)})`,
                                    `Awaiting Manager bank refund (${formatCurrency(refundAmt)})`
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Action button */}
                      <div className="mt-4 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                        <button
                          type="button"
                          onClick={() => setSelectedInspection(item)}
                          className="w-full h-10 inline-flex items-center justify-center gap-1.5 bastion-chamfer-sm bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3.5 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">fact_check</span>
                          <span>{isCompleted ? t("staff_inspections.recheck", "Kiểm tra lại / Cập nhật") : t("staff_inspections.do_inspection", "Tiến hành kiểm tra trả kho")}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </main>

      {/* Modal kiểm tra trả kho & nghiệm thu */}
      {selectedInspection && (
        <InspectionFormModal
          inspection={selectedInspection}
          isOpen={Boolean(selectedInspection)}
          onClose={() => setSelectedInspection(null)}
          onSuccess={handleInspectionSuccess}
        />
      )}
    </div>
  );
}
