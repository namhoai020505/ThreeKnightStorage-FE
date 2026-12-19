import DatePicker from "@/components/ui/date-picker";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import rentalService from "../api/customerRentalService";
import facilityService from "../api/facilityService";
import SupportDropdown from "./SupportDropdown";
import { useLanguage } from "../context/LanguageContext";
import { TRANSFER_PAID_STATUSES, TRANSFER_CLOSED_STATUSES, transferQrUrl } from "../domain/usecases/transferPayment";

function localDate() {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function resolveUnitCategory(typeOrUnit, isVi = true) {
  const cat = typeOrUnit?.storageCategory || typeOrUnit?.categoryName;
  if (cat && typeof cat === "string" && cat.trim()) return cat.trim();
  const n = (typeOrUnit?.name || "").toLowerCase();
  const c = (typeOrUnit?.code || "").toLowerCase();
  if (n.includes("climate") || c.includes("climate")) return isVi ? "Kho mát điều hòa" : "Climate Controlled";
  if (n.includes("seafood") || n.includes("freeze") || n.includes("cold") || c.includes("seafood")) return isVi ? "Kho lạnh / Thủy hải sản" : "Cold / Seafood Storage";
  if (n.includes("warm") || n.includes("heat") || c.includes("warm")) return isVi ? "Kho sưởi ấm" : "Heated Storage";
  return isVi ? "Kho hàng khô" : "Dry Storage";
}

function formatUnitDimension(len, wid, area) {
  const l = Number(len || 0);
  const w = Number(wid || 0);
  const a = Number(area || (l * w) || 0);
  return `${l}m × ${w}m (${a} m²)`;
}

export default function UnitTransferRequest({ agreementId, unitId, facilityId, currentFacilityName = "" }) {
  const navigate = useNavigate();
  const resolvedAgreementId = agreementId || unitId;
  const { t, translateStatus, lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [open, setOpen] = useState(false);
  const [facilities, setFacilities] = useState([]);
  const [facilitiesLoading, setFacilitiesLoading] = useState(false);
  const [transferMode, setTransferMode] = useState("same_facility");
  const [selectedFacilityId, setSelectedFacilityId] = useState(facilityId ? String(facilityId) : "");
  const [unitTypes, setUnitTypes] = useState([]);
  const [typesLoading, setTypesLoading] = useState(false);
  const [requestedUnitTypeId, setRequestedUnitTypeId] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedSize, setSelectedSize] = useState("");

  const targetFacilityId = useMemo(() => {
    return Number(selectedFacilityId) || Number(facilityId) || null;
  }, [selectedFacilityId, facilityId]);

  const [facilityUnits, setFacilityUnits] = useState([]);
  const [facilityUnitsLoading, setFacilityUnitsLoading] = useState(false);

  // Fetch real available units for the selected target facility
  useEffect(() => {
    if (!open || !targetFacilityId) return;
    let active = true;
    setFacilityUnitsLoading(true);
    facilityService
      .getAvailableUnits(targetFacilityId)
      .then((units) => {
        if (!active) return;
        setFacilityUnits(Array.isArray(units) ? units : []);
      })
      .catch((err) => {
        console.warn("Failed to load available units for facility", targetFacilityId, err);
        if (active) setFacilityUnits([]);
      })
      .finally(() => {
        if (active) setFacilityUnitsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, targetFacilityId]);

  // Real categories available in this facility
  const categoryOptions = useMemo(() => {
    const seen = new Set();
    const list = [];

    // 1. From real units in this facility
    if (facilityUnits.length > 0) {
      facilityUnits.forEach((u) => {
        const cat = resolveUnitCategory(u, isVi);
        if (cat && !seen.has(cat)) {
          seen.add(cat);
          list.push({ value: cat, label: cat });
        }
      });
    }

    // 2. Fallback if facilityUnits is empty
    if (list.length === 0 && unitTypes.length > 0) {
      unitTypes.forEach((t) => {
        const cat = resolveUnitCategory(t, isVi);
        if (cat && !seen.has(cat)) {
          seen.add(cat);
          list.push({ value: cat, label: cat });
        }
      });
    }

    return list;
  }, [facilityUnits, unitTypes, isVi]);

  // Real dimensions & sizes for the selected category in this facility
  const sizeOptions = useMemo(() => {
    if (!selectedCategory) return [];

    const seen = new Set();
    const list = [];

    // 1. From real units in this facility
    if (facilityUnits.length > 0) {
      const unitsInCat = facilityUnits.filter(
        (u) => resolveUnitCategory(u, isVi) === selectedCategory
      );

      unitsInCat.forEach((u) => {
        const len = Number(u.length ?? u.customLengthM ?? 0);
        const wid = Number(u.width ?? u.customWidthM ?? 0);
        const area = Number(u.areaM2 ?? u.area ?? (len * wid));
        const key = `${u.unitTypeId}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push({
            value: String(u.unitTypeId),
            label: formatUnitDimension(len, wid, area),
            area,
            unitTypeId: u.unitTypeId,
          });
        }
      });
    }

    // 2. Fallback to unitTypes
    if (list.length === 0 && unitTypes.length > 0) {
      const matchingTypes = unitTypes.filter(
        (t) => resolveUnitCategory(t, isVi) === selectedCategory
      );

      matchingTypes.forEach((t) => {
        const len = Number(t.lengthM || 0);
        const wid = Number(t.widthM || 0);
        const area = Number(t.areaM2 || (len * wid));
        const key = `${t.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          list.push({
            value: String(t.id),
            label: formatUnitDimension(len, wid, area),
            area,
            unitTypeId: t.id,
          });
        }
      });
    }

    return list.sort((a, b) => a.area - b.area);
  }, [facilityUnits, unitTypes, selectedCategory, isVi]);

  const selectedUnitType = useMemo(() => {
    return unitTypes.find((t) => String(t.id) === String(requestedUnitTypeId));
  }, [unitTypes, requestedUnitTypeId]);

  // Synchronize category selection when facility / categoryOptions change
  useEffect(() => {
    if (categoryOptions.length > 0) {
      const exists = categoryOptions.some((c) => c.value === selectedCategory);
      if (!exists) {
        handleCategoryChange(categoryOptions[0].value);
      }
    } else {
      setSelectedCategory("");
      setSelectedSize("");
      setRequestedUnitTypeId("");
    }
  }, [categoryOptions]);

  // Synchronize size selection when category / sizeOptions change
  useEffect(() => {
    if (sizeOptions.length > 0) {
      const exists = sizeOptions.some((s) => s.value === String(requestedUnitTypeId));
      if (!exists) {
        setSelectedSize(sizeOptions[0].value);
        setRequestedUnitTypeId(sizeOptions[0].value);
      }
    } else {
      setSelectedSize("");
      setRequestedUnitTypeId("");
    }
  }, [sizeOptions]);

  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat);
    const matchingUnit = facilityUnits.find((u) => resolveUnitCategory(u, isVi) === cat);
    if (matchingUnit) {
      setSelectedSize(String(matchingUnit.unitTypeId));
      setRequestedUnitTypeId(String(matchingUnit.unitTypeId));
    } else {
      const matchingType = unitTypes.find((t) => resolveUnitCategory(t, isVi) === cat);
      if (matchingType) {
        setSelectedSize(String(matchingType.id));
        setRequestedUnitTypeId(String(matchingType.id));
      } else {
        setSelectedSize("");
        setRequestedUnitTypeId("");
      }
    }
  };

  const handleSizeChange = (sz) => {
    setSelectedSize(sz);
    setRequestedUnitTypeId(sz);
  };
  const [requestedEffectiveDate, setRequestedEffectiveDate] = useState(localDate);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [copiedField, setCopiedField] = useState(null);
  const lock = useRef(false);
  const [paymentCheckError, setPaymentCheckError] = useState("");
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [paymentRefresh, setPaymentRefresh] = useState(0);
  const [paymentNotice, setPaymentNotice] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [acceptFeeQuote, setAcceptFeeQuote] = useState(true);
  const [acceptingFees, setAcceptingFees] = useState(false);
  const [acceptFeesError, setAcceptFeesError] = useState("");
  const previousPaymentStatus = useRef(null);

  const mapTransferError = (err, fallback) => {
    const code = err?.code || err?.errorCode || "";
    const msg = err?.message || "";
    const lower = `${code} ${msg}`.toLowerCase();
    if (lower.includes("transferprocessingfeenotconfigured")) {
      return t("transfer.err_processing_fee", tr("Hệ thống chưa cấu hình biểu phí xử lý chuyển cơ sở hiệu lực. Vui lòng liên hệ quản trị viên.", "Cross-facility transfer processing fee is not configured. Please contact an administrator."));
    }
    if (lower.includes("cleaningpolicynotconfigured")) {
      return t("transfer.err_cleaning_policy", tr("Hợp đồng chưa cấu hình chính sách phí vệ sinh kho cũ.", "Cleaning fee policy is not configured for this agreement."));
    }
    if (lower.includes("cleaningfeenotconfigured")) {
      return t("transfer.err_cleaning_fee", tr("Chưa có biểu phí vệ sinh cho loại kho cũ này.", "Cleaning fee schedule is not configured for this unit type."));
    }
    if (lower.includes("targetfacilityratenotfound")) {
      return t("transfer.err_target_rate", tr("Cơ sở đích chưa cấu hình bảng giá cho loại kho đã chọn.", "Target facility does not have a rate configured for the selected unit type."));
    }
    if (lower.includes("debt") || lower.includes("overdue")) {
      return t("billing.overdue_notice", tr("Cần thanh toán công nợ quá hạn trước.", "Outstanding debt must be settled first."));
    }
    return msg || fallback;
  };

  const cleanFeeLabel = (label, fallbackCode) =>
    String(label || fallbackCode || "").replace(/:+\s*$/, "");

  const getDisplayFeeLines = (source) => {
    if (!source) return [];
    if (Array.isArray(source.feeLines) && source.feeLines.length > 0) {
      return source.feeLines;
    }
    const lines = [];
    if (Number(source.diffRentAmount) > 0) {
      lines.push({ code: "DIFF_RENT", label: cleanFeeLabel(t("transfer.diff_rent", tr("Chênh lệch tiền thuê kỳ hiện tại", "Current cycle rent difference"))), amount: Number(source.diffRentAmount) });
    }
    if (Number(source.diffDepositAmount) > 0) {
      lines.push({ code: "DIFF_DEPOSIT", label: cleanFeeLabel(t("transfer.diff_deposit", tr("Chênh lệch tiền đặt cọc", "Deposit difference"))), amount: Number(source.diffDepositAmount) });
    }
    if (Number(source.processingFee) > 0) {
      lines.push({ code: "CROSS_FACILITY_PROCESSING_FEE", label: cleanFeeLabel(t("transfer.processing_fee", tr("Phí xử lý chuyển cơ sở", "Cross-facility processing fee"))), amount: Number(source.processingFee) });
    }
    if (Number(source.cleaningFee) > 0) {
      lines.push({ code: "OLD_UNIT_CLEANING", label: cleanFeeLabel(t("transfer.cleaning_fee", tr("Phí vệ sinh kho cũ", "Old unit cleaning fee"))), amount: Number(source.cleaningFee) });
    }
    lines.push({
      code: "CUSTOMER_SELF_TRANSPORT",
      label: cleanFeeLabel(t("transfer.shipping_fee", tr("Phí vận chuyển", "Transport fee"))),
      amount: Number(source.shippingFee || 0),
      notes: tr("Khách hàng tự vận chuyển hàng hóa; không thu phí vận chuyển.", "Customer self-transport; no transport fee charged."),
    });
    return lines;
  };

  const renderFeeLineItem = (line, idx, keyPrefix) => {
    const amountNum = Number(line.amount || 0);
    return (
      <div key={`${keyPrefix}-${line.code || "fee"}-${idx}`} className="space-y-0.5">
        <div className="flex items-baseline justify-between gap-2 text-zinc-700 dark:text-zinc-300">
          <span className="font-medium">{cleanFeeLabel(line.label, line.code)}</span>
          <span className="shrink-0 font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
            {amountNum > 0 ? `+${formatCurrency(amountNum)}` : formatCurrency(0)}
          </span>
        </div>
        {line.notes && (
          <p className="text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
            {line.notes}
          </p>
        )}
      </div>
    );
  };

  useEffect(() => {
    if (previousPaymentStatus.current === "pending_payment" && TRANSFER_PAID_STATUSES.includes(result?.status)) setPaymentNotice(true);
    if (TRANSFER_CLOSED_STATUSES.includes(result?.status)) setPaymentNotice(false);
    previousPaymentStatus.current = result?.status;
  }, [result?.status]);

  // Recover the existing request after navigation/reload rather than creating a second payment.
  useEffect(() => {
    if (!open || !resolvedAgreementId) return;
    let active = true;
    rentalService.getLatestTransferRequest(resolvedAgreementId).then((data) => {
      if (active && data?.id && !TRANSFER_CLOSED_STATUSES.includes(data.status) && data.status !== "completed") setResult(data);
    }).catch(() => {});
    return () => { active = false; };
  }, [open, resolvedAgreementId]);

  // Confirm payment or source-manager decision against the server; do not infer success from QR display or elapsed time.
  useEffect(() => {
    if (!result?.id || (result.status !== "pending_payment" && result.status !== "pending")) return;
    let active = true;
    let timer;
    let inFlight = false;
    const isPendingPayment = result.status === "pending_payment";
    const intervalMs = isPendingPayment ? 3000 : 5000;
    const refresh = async () => {
      if (!active || inFlight) return;
      if (document.hidden) { timer = setTimeout(refresh, intervalMs); return; }
      inFlight = true;
      if (isPendingPayment) setCheckingPayment(true);
      try {
        const snapshot = await rentalService.getLatestTransferRequest(resolvedAgreementId);
        if (active && snapshot?.id === result.id) {
          setResult((current) => ({ ...current, ...snapshot }));
          setPaymentCheckError("");
        } else if (active) {
          setPaymentCheckError(t("transfer.payment_status_changed", tr("Yêu cầu đã thay đổi. Vui lòng tải lại trang để kiểm tra.", "Transfer request changed. Please reload the page to check.")));
        }
      } catch (err) {
        if (active) setPaymentCheckError(err?.message || t("transfer.payment_check_error", tr("Chưa kiểm tra được thanh toán. Hệ thống sẽ tự thử lại.", "Unable to verify payment yet. Retrying automatically.")));
      } finally {
        inFlight = false;
        if (active) {
          setCheckingPayment(false);
          timer = setTimeout(refresh, intervalMs);
        }
      }
    };
    const onVisible = () => {
      if (!document.hidden) { clearTimeout(timer); refresh(); }
    };
    refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; clearTimeout(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [result?.id, result?.status, resolvedAgreementId, paymentRefresh, t]);

  useEffect(() => {
    if (facilityId && transferMode === "same_facility") {
      setSelectedFacilityId(String(facilityId));
    }
  }, [facilityId, transferMode]);

  // Keep both catalogue requests in one lifecycle. Updating either list must
  // not cancel the other request's loading-state cleanup.
  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setFacilitiesLoading(true);
    setTypesLoading(true);
    setError("");

    Promise.allSettled([
      facilityService.getFacilities(),
      facilityService.getUnitTypes(),
    ]).then(([facilityResult, typeResult]) => {
      if (!active) return;
      if (facilityResult.status === "fulfilled") {
        setFacilities(Array.isArray(facilityResult.value) ? facilityResult.value : []);
      }
      if (typeResult.status === "fulfilled") {
        setUnitTypes(Array.isArray(typeResult.value) ? typeResult.value : []);
      }
      const failed = [facilityResult, typeResult].find((result) => result.status === "rejected");
      if (failed) {
        setError(failed.reason?.message || t("common.error", "Unable to load transfer options. Close and reopen to retry."));
      }
      setFacilitiesLoading(false);
      setTypesLoading(false);
    });

    return () => { active = false; };
  }, [open, t]);

  // Load / Update transfer preview whenever facility, unit type, or date changes
  useEffect(() => {
    if (!open || !resolvedAgreementId) return;
    let active = true;

    const targetFacility = Number(selectedFacilityId) || Number(facilityId);
    const targetUnitType = Number(requestedUnitTypeId) || null;

    setPreview(null);
    setPreviewLoading(true);
    rentalService.getTransferPreview(resolvedAgreementId, {
      requestedFacilityId: targetFacility || undefined,
      requestedUnitTypeId: targetUnitType || undefined,
      moveOutDate: requestedEffectiveDate,
    })
      .then((data) => {
        if (active) {
          setPreview(data);
          if (data && !data.canTransfer && data.disabledReason) {
            setError(data.disabledReason);
          } else {
            setError("");
          }
        }
      })
      .catch((err) => {
        if (active) {
          setPreview(null);
          setError(mapTransferError(err, t("common.error", "Unable to load transfer preview")));
        }
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });

    return () => { active = false; };
  }, [open, resolvedAgreementId, selectedFacilityId, facilityId, requestedUnitTypeId, requestedEffectiveDate, t]);

  const copyToClipboard = (text, fieldName) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  async function submit(event) {
    event.preventDefault();
    if (loading || typesLoading || facilitiesLoading || previewLoading || !preview) return;
    const targetFacility = Number(selectedFacilityId) || Number(facilityId);
    if (!Number.isInteger(targetFacility) || targetFacility <= 0) {
      setError(t("common.required", "Select target facility"));
      return;
    }

    const unitTypeId = Number(requestedUnitTypeId);
    if (!Number.isInteger(unitTypeId) || unitTypeId <= 0) {
      setError(t("common.required", "Select target unit type"));
      return;
    }

    if (preview && !preview.canTransfer) {
      setError(preview.disabledReason || t("transfer.max_transfers_reached", "Maximum transfers reached"));
      return;
    }

    if (lock.current) return;
    lock.current = true;
    setLoading(true);
    setError("");
    try {
      const data = await rentalService.requestUnitTransfer(resolvedAgreementId, {
        requestedUnitTypeId: unitTypeId,
        requestedFacilityId: targetFacility,
        moveOutDate: requestedEffectiveDate,
        moveInDate: requestedEffectiveDate,
        reason: reason.trim() || t("transfer.title", "Transfer Request"),
        acceptFeeQuote,
      });
      setResult(data);
    } catch (err) {
      setError(mapTransferError(err, t("common.error", "Failed to submit request")));
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  async function handleAcceptTransferFees() {
    if (!result?.id || acceptingFees) return;
    setAcceptingFees(true);
    setAcceptFeesError("");
    try {
      const updated = await rentalService.acceptTransferFees(result.id, true);
      setResult(updated);
    } catch (err) {
      setAcceptFeesError(err?.message || t("common.error", tr("Không thể chấp thuận báo giá phí.", "Unable to accept fee quote.")));
    } finally {
      setAcceptingFees(false);
    }
  }

  function handleCancelTransfer() {
    if (!result?.id || cancelling) return;
    setConfirmCancelOpen(true);
  }

  async function executeCancelTransfer() {
    if (!result?.id || cancelling) return;

    setCancelling(true);
    setPaymentCheckError("");
    try {
      await rentalService.cancelTransferRequest(result.id);
      setConfirmCancelOpen(false);
      setResult(null);
      const targetFacility = Number(selectedFacilityId) || Number(facilityId);
      const targetUnitType = Number(requestedUnitTypeId) || null;
      rentalService
        .getTransferPreview(resolvedAgreementId, {
          requestedFacilityId: targetFacility || undefined,
          requestedUnitTypeId: targetUnitType || undefined,
          moveOutDate: requestedEffectiveDate,
        })
        .then((data) => {
          setPreview(data);
          if (data && !data.canTransfer && data.disabledReason) {
            setError(data.disabledReason);
          } else {
            setError("");
          }
        })
        .catch(() => {});
    } catch (err) {
      setPaymentCheckError(
        err?.message || t("transfer.cancel_failed", tr("Không thể hủy yêu cầu chuyển kho. Vui lòng thử lại.", "Unable to cancel transfer request. Please try again."))
      );
      setConfirmCancelOpen(false);
    } finally {
      setCancelling(false);
    }
  }

  const confirmCancelModal = confirmCancelOpen &&
    createPortal(
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs transition-opacity duration-150"
        onClick={(e) => e.target === e.currentTarget && !cancelling && setConfirmCancelOpen(false)}
      >
        <div className="w-full max-w-sm rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-5 shadow-2xl space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/60 text-red-600 dark:text-red-400">
              <span className="material-symbols-outlined text-[22px]">warning</span>
            </div>
            <div>
              <h3 className="font-display text-sm font-extrabold text-zinc-950 dark:text-white">
                {t("transfer.confirm_cancel_title", tr("Xác nhận hủy chuyển kho", "Confirm Cancel Transfer"))}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {t("transfer.confirm_cancel", tr("Bạn có chắc chắn muốn hủy yêu cầu chuyển kho này không?", "Are you sure you want to cancel this transfer request?"))}
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={cancelling}
              onClick={() => setConfirmCancelOpen(false)}
              className="min-h-[36px] rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
            >
              {t("common.back", "Quay lại")}
            </button>
            <button
              type="button"
              disabled={cancelling}
              onClick={executeCancelTransfer}
              className="min-h-[36px] rounded-md bg-red-600 hover:bg-red-700 text-white px-3.5 py-1.5 text-xs font-bold disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              {cancelling ? (
                <>
                  <span className="material-symbols-outlined animate-spin text-[14px]">progress_activity</span>
                  {t("common.processing", "Đang hủy…")}
                </>
              ) : (
                t("common.confirm", "Xác nhận hủy")
              )}
            </button>
          </div>
        </div>
      </div>,
      document.body
    );

  if (result) {
    const targetFacilityObj = facilities.find((f) => String(f.id) === String(selectedFacilityId));
    const paid = TRANSFER_PAID_STATUSES.includes(result.status);
    const closed = TRANSFER_CLOSED_STATUSES.includes(result.status);
    const qrUrl = transferQrUrl(result);
    const totalAmount = Number(result.amountDue ?? result.totalPaidAmount ?? 0);
    const needsFeeAcceptance = result.status === "pending" && totalAmount > 0 && !result.customerAcceptedAt;
    const waitingManagerApproval = result.status === "pending" && !needsFeeAcceptance;
    const requiresPayment = result.status === "pending_payment" && totalAmount > 0;
    const resultFeeLines = getDisplayFeeLines(result);

    return (
      <>
        {confirmCancelModal}
        <div role="status" className="rounded-lg border border-[#BFDBFE] bg-white dark:bg-[#121216] dark:border-[#3B82F6]/35 p-4 text-xs space-y-3">
        {paymentNotice && createPortal(
          <div role="alert" className="fixed bottom-5 right-4 z-[110] flex max-w-[calc(100vw-2rem)] items-start gap-3 rounded-lg border border-emerald-200 bg-white dark:border-emerald-800 dark:bg-[#121216] p-4 text-emerald-950 dark:text-emerald-100 shadow-2xl sm:right-6">
            <span aria-hidden="true" className="material-symbols-outlined text-2xl text-emerald-600 dark:text-emerald-400">check_circle</span>
            <div><p className="font-display text-sm font-extrabold">{t("transfer.payment_success", "Thanh toán chuyển kho thành công")}</p><p className="mt-1 font-mono text-xs tabular-nums">{Number(result.paidAmount ?? result.totalPaidAmount).toLocaleString("vi-VN")} VND · #{result.id}</p></div>
            <button type="button" aria-label={t("common.close", "Đóng thông báo")} onClick={() => setPaymentNotice(false)} className="rounded-md p-1 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"><span aria-hidden="true" className="material-symbols-outlined text-lg">close</span></button>
          </div>, document.body
        )}
        <div className="flex items-center justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-2.5">
          <div className="flex items-center gap-2 font-display font-extrabold text-zinc-950 dark:text-white text-sm">
            <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-[20px]">check_circle</span>
            <span>{paid && Number(result.totalPaidAmount) > 0 ? t("transfer.payment_success", "Thanh toán chuyển kho thành công") : t("transfer.request_sent", "Yêu cầu chuyển kho đã được tạo")}</span>
          </div>
          <span className="font-mono font-bold text-xs border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6]/40 dark:bg-[#2563EB]/15 dark:text-[#93C5FD] px-2 py-0.5 rounded-sm tabular-nums">
            #{result.id}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-zinc-600 dark:text-zinc-400">
          <div>
            <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">{t("common.status", "Trạng thái")}:</span>
            <span className="font-bold text-zinc-950 dark:text-zinc-100">
              {translateStatus(result.status || "pending")}
            </span>
          </div>
          {targetFacilityObj && (
            <div>
              <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">{t("common.facility", "Cơ sở mới")}:</span>
              <span className="font-semibold text-zinc-950 dark:text-zinc-100">{targetFacilityObj.name}</span>
            </div>
          )}
        </div>

        {paid && Number(result.totalPaidAmount) > 0 ? (
          <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-100 space-y-1.5">
            <p className="font-mono text-sm font-bold tabular-nums">{t("transfer.payment_received", "Đã nhận thanh toán")} {Number(result.paidAmount ?? result.totalPaidAmount).toLocaleString("vi-VN")} VND</p>
            <p className="leading-relaxed">
              {result.status === "moved_out_in_transit"
                ? tr(
                    "Nhân viên cơ sở nguồn đã xác nhận bạn dọn kho đi (Đang vận chuyển). Vui lòng di chuyển đồ tới cơ sở đích và gặp Nhân viên cơ sở đích để nhận ô kho mới cùng mã PIN 6 số.",
                    "Source facility staff confirmed move-out (In Transit). Please transport your items to the destination facility and meet staff there to receive your new unit and 6-digit PIN."
                  )
                : result.status === "completed"
                ? tr(
                    "Đã hoàn tất bàn giao ô kho tại cơ sở mới. Bạn có thể xem mã PIN mới tại mục Mã PIN mở kho.",
                    "Unit transfer handover completed. You can view your new PIN in Access Control."
                  )
                : tr(
                    "Thanh toán đã được xác nhận. Bước tiếp theo: vui lòng dọn đồ khỏi ô kho cũ và gặp Nhân viên cơ sở nguồn để kiểm tra hiện trạng & xác nhận dọn đi, sau đó nhận ô kho mới và mã PIN tại cơ sở đích.",
                    "Payment confirmed. Next step: empty your current unit and meet source facility staff for move-out verification, then check in at the destination facility for your new unit and PIN."
                  )}
            </p>
          </div>
        ) : closed ? (
          <div role="alert" className="rounded-md border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100">
            <p>{t("transfer.payment_closed", "Yêu cầu chuyển kho đã hủy hoặc kết thúc thời hạn thanh toán. Nếu bạn đã chuyển tiền, vui lòng kiểm tra Hóa đơn & Thanh toán hoặc liên hệ hỗ trợ; không chuyển lại tiền.")}</p>
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setResult(null)}
                className="rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-[#18181B] dark:text-amber-200 transition-colors cursor-pointer"
              >
                {t("common.close", "Đóng")}
              </button>
            </div>
          </div>
        ) : requiresPayment ? (
          <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3.5 space-y-3">
            <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200 text-xs">
              <span className="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-400">payments</span>
              <span>{t("transfer.pay_now_qr", "Quét mã VietQR thanh toán phí chuyển kho")}</span>
            </div>

            <p className="text-[11px] text-amber-800 dark:text-amber-300">
              {t("transfer.pay_instructions", "Quý khách vui lòng quét mã VietQR hoặc chuyển khoản đúng nội dung để hệ thống tự động xác nhận chuyển kho.")}
            </p>

            <div className="flex flex-col md:flex-row items-center gap-4 bg-white dark:bg-[#121216] p-3 rounded-md border border-amber-200 dark:border-zinc-800">
              <div className="flex flex-col items-center justify-center p-2 rounded-md bg-white border border-[#D4D7DF] dark:border-zinc-700">
                {qrUrl ? <img
                  src={qrUrl}
                  alt="VietQR Transfer Payment"
                  className="h-52 w-52 object-contain"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                /> : <p className="max-w-52 text-center text-xs text-amber-800">{t("transfer.qr_unavailable", "Mã QR chưa khả dụng. Vui lòng kiểm tra lại trạng thái thanh toán.")}</p>}
                <span className="font-mono text-[10px] font-semibold text-zinc-500 mt-1 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[12px]">qr_code</span> VietQR
                </span>
              </div>

              <div className="flex-1 space-y-2 text-xs w-full">
                <div className="space-y-1 border-b border-[#E4E6EC] pb-2 dark:border-zinc-800">
                  <p><span className="text-zinc-500 dark:text-zinc-400">{t("common.bank_name", "Ngân hàng")}: </span><strong className="text-zinc-950 dark:text-zinc-100">{result.paymentBankCode || (qrUrl ? new URL(qrUrl).searchParams.get("bank") : "—")}</strong></p>
                  <p><span className="text-zinc-500 dark:text-zinc-400">{t("common.account_number", "Số tài khoản")}: </span><strong className="break-all font-mono text-zinc-950 tabular-nums dark:text-zinc-100">{result.paymentAccountNo || (qrUrl ? new URL(qrUrl).searchParams.get("acc") : "—")}</strong></p>
                  <p><span className="text-zinc-500 dark:text-zinc-400">{t("common.account_holder", "Chủ tài khoản")}: </span><strong className="text-zinc-950 dark:text-zinc-100">{result.paymentAccountName || (qrUrl ? new URL(qrUrl).searchParams.get("holder") : "—")}</strong></p>
                </div>
                <div className="flex items-center justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-1.5">
                  <span className="text-zinc-500 dark:text-zinc-400">{t("billing.amount", "Số tiền")}:</span>
                  <span className="font-mono font-extrabold text-base text-amber-700 tabular-nums dark:text-amber-400">
                    {Number(result.amountDue ?? result.totalPaidAmount).toLocaleString("vi-VN")} VND
                  </span>
                </div>

                {result.invoiceId && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      navigate("/checkout", {
                        state: { invoiceId: result.invoiceId, transferRequestId: result.id },
                      });
                    }}
                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 bastion-chamfer-sm bg-[#18181B] px-3 py-2 text-xs font-bold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">qr_code_2</span>
                    {t("transfer.pay_via_payos", "Thanh toán qua PayOS")}
                  </button>
                )}

                {result.paymentContent && (
                  <div className="flex items-center justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-1.5">
                    <span className="text-zinc-500 dark:text-zinc-400">{t("billing.memo", "Nội dung CK")}:</span>
                    <div className="flex items-center gap-1">
                      <span className="font-mono font-bold text-zinc-950 tabular-nums dark:text-zinc-100">{result.paymentContent}</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(result.paymentContent, "memo")}
                        className="p-1 rounded-sm hover:bg-[#F4F5F8] dark:hover:bg-[#18181B] text-zinc-500 cursor-pointer"
                        title={tr("Sao chép nội dung chuyển khoản", "Copy memo")}
                      >
                        <span className="material-symbols-outlined text-[14px]">
                          {copiedField === "memo" ? "check" : "content_copy"}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2 text-[11px] text-zinc-500 dark:text-zinc-400">
              {resultFeeLines.map((line, idx) => renderFeeLineItem(line, idx, "qr"))}
              {result.holdUntil && (
                <div className="flex justify-between gap-2 pt-1 text-amber-700 dark:text-amber-300 font-semibold">
                  <span>{t("transfer.hold_until", tr("Giữ chỗ đến:", "Held until:"))}</span>
                  <span className="font-mono tabular-nums">{new Date(result.holdUntil).toLocaleString(isVi ? "vi-VN" : "en-US")}</span>
                </div>
              )}
                </div>
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-amber-900 dark:text-amber-200">{t("transfer.qr_prefilled", "Dùng ứng dụng ngân hàng quét QR để điền sẵn tài khoản, số tiền và nội dung chuyển khoản. Giữ nguyên nội dung để hệ thống nhận diện giao dịch.")}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 dark:border-amber-800 pt-3">
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelTransfer}
                className="min-h-[36px] rounded-md border border-red-200 bg-white px-3.5 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:bg-[#121216] dark:text-red-400 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">close</span>
                {cancelling ? t("common.processing", "Đang hủy…") : t("common.cancel", "Hủy")}
              </button>
              <button
                type="button"
                disabled={checkingPayment}
                onClick={() => setPaymentRefresh((value) => value + 1)}
                className="min-h-[36px] rounded-md border border-amber-300 bg-white px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-50 disabled:opacity-50 dark:border-amber-700 dark:bg-[#121216] dark:text-amber-200 transition-colors cursor-pointer"
              >
                {checkingPayment ? t("common.loading", "Đang kiểm tra…") : t("transfer.check_payment", "Tôi đã thanh toán · Kiểm tra lại")}
              </button>
            </div>
            {paymentCheckError && <p role="alert" className="text-xs text-red-700 dark:text-red-400">{paymentCheckError}</p>}
          </div>
        ) : needsFeeAcceptance ? (
          <div className="rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-3.5 text-amber-950 dark:text-amber-100 text-xs space-y-2.5">
            <div className="flex items-center gap-1.5 font-bold">
              <span className="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-400">receipt_long</span>
              <span>{t("transfer.needs_fee_acceptance", "Cần khách hàng chấp thuận mức phí chuyển kho")}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-amber-900 dark:text-amber-200">
              {t("transfer.needs_fee_acceptance_desc", "Vui lòng xác nhận đồng ý báo giá các khoản phí bên dưới để Quản lý cơ sở nguồn xem xét phê duyệt và giữ ô kho mới.")}
            </p>
            <div className="rounded-md bg-white dark:bg-[#121216] border border-amber-200 dark:border-zinc-800 p-2.5 space-y-2 text-[11px]">
              {resultFeeLines.map((line, idx) => renderFeeLineItem(line, idx, "accept"))}
              <div className="flex justify-between pt-1.5 border-t border-amber-200 dark:border-zinc-700 font-bold text-zinc-950 dark:text-zinc-100">
                <span>{t("transfer.total_payment", "Tổng thanh toán bổ sung:")}</span>
                <span className="font-mono text-amber-700 tabular-nums dark:text-amber-400">{formatCurrency(totalAmount)}</span>
              </div>
            </div>
            {acceptFeesError && <p role="alert" className="text-xs text-red-700 dark:text-red-400 font-medium">{acceptFeesError}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelTransfer}
                className="min-h-[36px] rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:bg-[#121216] dark:text-red-400 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[14px]">close</span>
                {cancelling ? t("common.processing", "Đang hủy…") : t("common.cancel", "Hủy")}
              </button>
              <button
                type="button"
                disabled={acceptingFees}
                onClick={handleAcceptTransferFees}
                className="min-h-[36px] rounded-md bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-1.5 text-xs font-bold disabled:opacity-50 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">check_circle</span>
                {acceptingFees ? t("common.processing", "Đang xác nhận…") : t("transfer.accept_fees_btn", "Chấp thuận báo giá")}
              </button>
            </div>
          </div>
        ) : waitingManagerApproval ? (
          <div className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF] dark:bg-[#2563EB]/10 dark:border-[#3B82F6]/35 p-3.5 text-zinc-950 dark:text-zinc-100 text-xs space-y-2.5">
            <div className="flex items-center gap-1.5 font-bold">
              <span className="material-symbols-outlined text-[18px] text-[#2563EB] dark:text-[#60A5FA]">hourglass_top</span>
              <span>
                {totalAmount <= 0
                  ? t("transfer.fee_notice", "Yêu cầu chuyển kho miễn phí đã được tiếp nhận — Đang chờ Quản lý cơ sở nguồn phê duyệt.")
                  : t("transfer.waiting_source_manager", "Đã đồng ý mức phí — Đang chờ Quản lý cơ sở nguồn phê duyệt & gán ô kho mới.")}
              </span>
            </div>
            <div className="rounded-md bg-white dark:bg-[#121216] border border-[#D4D7DF] dark:border-zinc-800 p-2.5 space-y-2 text-[11px]">
              {resultFeeLines.map((line, idx) => renderFeeLineItem(line, idx, "wait"))}
              {totalAmount > 0 && (
                <div className="flex justify-between pt-1.5 border-t border-[#E4E6EC] dark:border-zinc-700 font-bold text-zinc-950 dark:text-zinc-100">
                  <span>{t("transfer.total_payment", "Tổng thanh toán bổ sung:")}</span>
                  <span className="font-mono tabular-nums">{formatCurrency(totalAmount)}</span>
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={cancelling}
                onClick={handleCancelTransfer}
                className="min-h-[36px] rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/60 dark:bg-[#121216] dark:text-red-400 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[14px]">close</span>
                {cancelling ? t("common.processing", "Đang hủy…") : t("common.cancel", "Hủy")}
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-200 text-xs">
            <p>
              {totalAmount <= 0
                ? t("transfer.fee_notice", "Yêu cầu chuyển kho miễn phí đã được tiếp nhận và nhân viên sẽ xử lý.")
                : t("transfer.payment_updating", "Đang cập nhật trạng thái yêu cầu chuyển kho. Vui lòng kiểm tra Hóa đơn & Thanh toán trước khi chuyển thêm tiền.")}
            </p>
          </div>
        )}
      </div>
    </>
  );
}

const otherFacilities = facilities.filter((f) => String(f.id) !== String(facilityId));

return (
  <>
    {confirmCancelModal}
    <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className="text-xs group">
      <summary className="cursor-pointer font-semibold text-zinc-950 dark:text-zinc-100 hover:text-[#2563EB] dark:hover:text-[#60A5FA] flex items-center justify-between transition-colors select-none py-0.5">
        <span className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-[#2563EB] dark:text-[#3B82F6]">swap_horiz</span>
          <span className="font-display font-extrabold text-zinc-950 dark:text-zinc-100">{t("transfer.title", "Yêu cầu chuyển kho")}</span>
        </span>
        <div className="flex items-center gap-2">
          {preview && (
            <span className={`px-2 py-0.5 rounded-sm font-mono text-[10px] font-bold border tabular-nums ${
              preview.transferCount >= preview.maxTransfers
                ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900"
                : "bg-white text-zinc-700 border-[#D4D7DF] dark:bg-[#121216] dark:text-zinc-300 dark:border-zinc-700"
            }`}>
              {t("transfer.transfers_count", "Lượt chuyển:")} {preview.transferCount} / {preview.maxTransfers}
            </span>
          )}
          <span className="material-symbols-outlined text-[18px] text-zinc-400 group-open:rotate-180 transition-transform">expand_more</span>
        </div>
      </summary>

      <div className="pt-3 border-t border-[#E4E6EC] dark:border-zinc-800 mt-2.5">
        <form onSubmit={submit} className="space-y-3">
        {/* Limit Warning if max reached */}
        {preview && !preview.canTransfer && (
          <div role="alert" className="rounded-md bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 p-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
            <span className="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">warning</span>
            <span>{preview.disabledReason || t("transfer.max_transfers_reached", "Hợp đồng đã đạt giới hạn tối đa 2 lần chuyển kho.")}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setTransferMode("same_facility");
                setSelectedFacilityId(String(facilityId));
              }}
              className={`min-h-[38px] flex items-center justify-center gap-1.5 rounded-md border p-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                transferMode === "same_facility"
                  ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                  : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] text-zinc-700 dark:text-zinc-300 hover:border-[#18181B] dark:hover:border-zinc-500"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">domain</span>
              {t("transfer.same_facility", "Same Facility")}
            </button>

            <button
              type="button"
              onClick={() => {
                setTransferMode("cross_facility");
                if (otherFacilities.length > 0 && String(selectedFacilityId) === String(facilityId)) {
                  setSelectedFacilityId(String(otherFacilities[0].id));
                }
              }}
              className={`min-h-[38px] flex items-center justify-center gap-1.5 rounded-md border p-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                transferMode === "cross_facility"
                  ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                  : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] text-zinc-700 dark:text-zinc-300 hover:border-[#18181B] dark:hover:border-zinc-500"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
              {t("transfer.cross_facility", "Another Facility")}
            </button>
          </div>
        </div>

        {transferMode === "cross_facility" ? (
          <div className="space-y-1.5">
            <SupportDropdown
              label={t("transfer.target_facility", "Target Facility")}
              icon="warehouse"
              disabled={facilitiesLoading || (preview && !preview.canTransfer)}
              value={selectedFacilityId}
              onChange={setSelectedFacilityId}
              placeholder={facilitiesLoading ? t("common.loading", "Loading...") : t("transfer.target_facility", "Target Facility")}
              options={otherFacilities.map((f) => ({
                value: String(f.id),
                label: `${f.name} (${f.city || f.address || "Branch"})`,
              }))}
            />
          </div>
        ) : (
          <div className="rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-2.5 flex items-center justify-between text-xs text-zinc-600 dark:text-zinc-400">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="material-symbols-outlined text-[16px] text-zinc-400">store</span>
              {t("common.facility", "Facility")}:
            </span>
            <span className="font-bold text-zinc-950 dark:text-zinc-100">
              {currentFacilityName || facilities.find((f) => String(f.id) === String(facilityId))?.name || t("common.facility", "Current")}
            </span>
          </div>
        )}

        {/* Tách loại kho và kích thước ra 2 dropdown riêng biệt */}
        <div className="space-y-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <SupportDropdown
              label={isVi ? "1. Loại Kho Thực Tế" : "1. Storage Category"}
              icon="category"
              disabled={facilityUnitsLoading || typesLoading || (preview && !preview.canTransfer)}
              value={selectedCategory}
              onChange={handleCategoryChange}
              placeholder={facilityUnitsLoading ? t("common.loading", "Đang tải...") : (isVi ? "Chọn loại kho..." : "Select category...")}
              options={categoryOptions}
            />

            <SupportDropdown
              label={isVi ? "2. Kích Thước Thực Tế" : "2. Dimensions & Area"}
              icon="aspect_ratio"
              disabled={facilityUnitsLoading || typesLoading || (preview && !preview.canTransfer) || !selectedCategory}
              value={selectedSize}
              onChange={handleSizeChange}
              placeholder={
                facilityUnitsLoading
                  ? t("common.loading", "Đang tải...")
                  : !selectedCategory
                  ? (isVi ? "← Chọn loại kho trước" : "← Select category first")
                  : (isVi ? "Chọn kích thước..." : "Select size...")
              }
              options={sizeOptions}
            />
          </div>

          {selectedUnitType && (
            <div className="flex items-center justify-between rounded-md bg-white dark:bg-[#121216] border border-[#BFDBFE] dark:border-[#3B82F6]/35 p-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#2563EB] dark:text-[#60A5FA] text-[18px]">verified</span>
                <div>
                  <p className="font-bold text-zinc-950 dark:text-zinc-100">{selectedUnitType.name}</p>
                  <p className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                    {selectedUnitType.lengthM}m × {selectedUnitType.widthM}m × {selectedUnitType.heightM}m 
                    {selectedUnitType.areaM2 ? ` • ${selectedUnitType.areaM2} m²` : ""}
                    {selectedUnitType.volumeM3 ? ` • ${selectedUnitType.volumeM3} m³` : ""}
                  </p>
                </div>
              </div>
              <span className="font-mono text-[11px] font-bold border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6]/40 dark:bg-[#2563EB]/15 dark:text-[#93C5FD] px-2 py-0.5 rounded-sm tabular-nums">
                {selectedUnitType.code}
              </span>
            </div>
          )}
        </div>

        <label className="block font-semibold text-zinc-700 dark:text-zinc-300">
          {t("transfer.effective_date", "Target Date")}
          <DatePicker
            required
            min={localDate()}
            value={requestedEffectiveDate}
            onChange={(event) => setRequestedEffectiveDate(event.target.value)}
            disabled={preview && !preview.canTransfer}
          />
        </label>

        {/* Live Price Breakdown Box */}
        {preview && requestedUnitTypeId && preview.targetMonthlyRate != null && (
          <div className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF]/60 dark:bg-[#2563EB]/10 dark:border-[#3B82F6]/35 p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between font-bold text-zinc-950 dark:text-zinc-100">
              <span className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-[#2563EB] dark:text-[#60A5FA]">receipt_long</span>
                {t("transfer.price_breakdown", "Chi tiết chi phí chuyển kho")}
              </span>
              <span className={`px-2 py-0.5 rounded-sm border text-[10px] font-bold ${
                preview.totalRequiredPayment > 0
                  ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              }`}>
                {preview.totalRequiredPayment > 0
                  ? tr("Cần thanh toán thêm", "Additional payment required")
                  : t("transfer.free_transfer", tr("Miễn phí", "Free"))}
              </span>
            </div>

            {preview.availableUnitsCount != null && (
              <div className="flex items-center justify-between py-1.5 px-2.5 rounded-md bg-white dark:bg-[#121216] border border-[#D4D7DF] dark:border-zinc-800 text-[11px]">
                <span className="text-zinc-600 dark:text-zinc-400 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[15px] text-[#2563EB] dark:text-[#60A5FA]">warehouse</span>
                  {t("transfer.units_in_stock", "Kho trống khả dụng tại cơ sở:")}
                </span>
                <span className={`font-mono font-bold tabular-nums ${preview.availableUnitsCount > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}`}>
                  {preview.availableUnitsCount > 0
                    ? `${preview.availableUnitsCount} ${t("transfer.units_available", "kho sẵn sàng")}`
                    : t("transfer.waiting_availability", "Đang chờ sắp xếp")}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-[#BFDBFE]/80 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400">
              <div>
                <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">{t("transfer.current_rate", tr("Giá thuê hiện tại:", "Current monthly rate:"))}</span>
                <span className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-200">{formatCurrency(Number(preview.currentMonthlyRate || 0))}/{tr("tháng", "mo")}</span>
              </div>
              <div>
                <span className="block text-[10px] text-zinc-500 dark:text-zinc-400">{t("transfer.target_rate", tr("Giá thuê kho mới:", "New unit monthly rate:"))}</span>
                <span className="font-mono font-bold text-[#2563EB] tabular-nums dark:text-[#60A5FA]">{formatCurrency(Number(preview.targetMonthlyRate || 0))}/{tr("tháng", "mo")}</span>
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#BFDBFE]/80 dark:border-zinc-800">
              {preview.cleaningFeePolicyStatus === "included_in_contract" && (
                <div className="inline-flex items-center gap-1 rounded-sm border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  <span className="material-symbols-outlined text-[13px]">verified</span>
                  {t("transfer.cleaning_included", tr("Đã bao gồm vệ sinh cơ bản trong hợp đồng (0 đ)", "Basic cleaning included in contract (0 VND)"))}
                </div>
              )}
              {getDisplayFeeLines(preview).map((line, idx) => renderFeeLineItem(line, idx, "preview"))}
              <div className="flex justify-between font-bold text-sm text-zinc-950 dark:text-zinc-100 pt-2 border-t border-[#BFDBFE] dark:border-zinc-800">
                <span>{t("transfer.total_payment", tr("Tổng thanh toán bổ sung:", "Total additional payment:"))}</span>
                <span className={`font-mono tabular-nums ${preview.totalRequiredPayment > 0 ? "text-amber-700 dark:text-amber-400 font-extrabold" : "text-emerald-700 dark:text-emerald-400"}`}>
                  {preview.totalRequiredPayment > 0 ? formatCurrency(Number(preview.totalRequiredPayment)) : t("transfer.free_transfer", tr("0 đ (Miễn phí)", "0 VND (Free)"))}
                </span>
              </div>
            </div>

            {preview.isDowngrade && (
              <div className="rounded-md bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-2 text-emerald-800 dark:text-emerald-300 text-[11px] flex items-start gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-emerald-600 dark:text-emerald-400 mt-0.5">redeem</span>
                <span>{t("transfer.downgrade_notice", tr("Kho mới có giá tiết kiệm hơn! Quý khách sẽ nhận được voucher ưu đãi giảm 10% cho kỳ thanh toán tiếp theo.", "Lower monthly rate! You will receive a 10% discount voucher for your next billing period."))}</span>
              </div>
            )}
          </div>
        )}

        <label className="block font-semibold text-zinc-700 dark:text-zinc-300">
          {t("common.reason", "Reason")}
          <textarea
            required
            rows="2"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            disabled={preview && !preview.canTransfer}
            className="mt-1 block w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] p-2 text-xs text-zinc-950 dark:text-zinc-100 focus-visible:ring-2 focus-visible:ring-[#2563EB] focus:outline-none"
            placeholder={t("common.notes", "Notes...")}
          />
        </label>

        <label className="flex items-start gap-2 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] p-2.5 text-[11px] text-zinc-700 dark:text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={acceptFeeQuote}
            onChange={(event) => setAcceptFeeQuote(event.target.checked)}
            disabled={preview && !preview.canTransfer}
            className="mt-0.5 h-3.5 w-3.5 rounded border-[#D4D7DF] accent-[#2563EB]"
          />
          <span>
            {t(
              "transfer.accept_fee_quote_label",
              tr(
                "Tôi đã xem chi tiết các khoản phí chuyển kho và đồng ý áp dụng báo giá này (có thể bỏ chọn để lưu nháp và xác nhận sau).",
                "I have reviewed the transfer fee breakdown and accept this quote (uncheck to save as draft and confirm later)."
              )
            )}
          </span>
        </label>

        {error && <p role="alert" className="rounded-md bg-red-50 dark:bg-red-950/40 p-2.5 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/50">{error}</p>}

        <button
          type="submit"
          disabled={loading || typesLoading || facilitiesLoading || previewLoading || !preview?.canTransfer || !requestedUnitTypeId || !requestedEffectiveDate || !reason.trim()}
          className="min-h-[40px] bastion-chamfer-sm bg-[#18181B] hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] text-white px-3.5 py-2.5 font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-50 cursor-pointer w-full flex items-center justify-center gap-1.5"
        >
          {loading || typesLoading || facilitiesLoading || previewLoading ? (
            t("common.loading", "Loading...")
          ) : (
            <>
              <span className="material-symbols-outlined text-[16px]">send</span>
              {t("transfer.submit", "Submit Transfer Request")}
            </>
          )}
        </button>
      </form>
      </div>
    </details>
  </>
);
}
