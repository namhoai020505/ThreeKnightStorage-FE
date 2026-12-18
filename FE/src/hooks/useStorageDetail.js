import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import catalogApi from "../services/api/catalogApi";
import reservationApi from "../services/api/reservationApi";
import paymentApi from "../services/api/paymentApi";
import { DEFAULT_STORAGE_UNIT_IMAGE } from "../constants/assets";
import BUSINESS_CONFIG from "../config/businessConfig";
import { useLanguage } from "../context/LanguageContext";
import {
  PENDING_VOUCHER_STORAGE_KEY,
  clearPendingVoucherCode,
} from "../utils/voucherUtils";

function readInitialVoucherCode(searchParams) {
  const fromQuery = searchParams?.get?.("promo")?.trim().toUpperCase();
  if (fromQuery) return fromQuery;
  try {
    const fromSession = sessionStorage.getItem(PENDING_VOUCHER_STORAGE_KEY)?.trim().toUpperCase();
    if (fromSession) return fromSession;
  } catch {
    // Ignore storage unavailability
  }
  return "";
}

const WEEKDAYS_SHORT_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_SHORT_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function toISODate(date) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
}

function formatDateCompact(date, isVi = false) {
  const dayStr = String(date.getDate()).padStart(2, "0");
  const monthStr = String(date.getMonth() + 1).padStart(2, "0");
  if (isVi) {
    return `${WEEKDAYS_SHORT_VI[date.getDay()]}, ${dayStr}/${monthStr}/${date.getFullYear()}`;
  }
  return `${WEEKDAYS_SHORT_EN[date.getDay()]}, ${monthStr}/${dayStr}/${date.getFullYear()}`;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function nextFriday(base) {
  const day = base.getDay();
  let diff = (5 - day + 7) % 7 || 7;
  if (diff <= 1) diff += 7;
  return addDays(base, diff);
}

export function useStorageDetail() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const unitFromState = location.state?.unit || null;

  const [unit, setUnit] = useState(unitFromState);
  const [unitLoading, setUnitLoading] = useState(!unitFromState);
  const [unitError, setUnitError] = useState("");

  useEffect(() => {
    if (unitFromState) {
      setUnit(unitFromState);
      setUnitLoading(false);
      return;
    }

    const qFacilityId = Number(searchParams.get("facilityId"));
    const qUnitId = Number(searchParams.get("unitId"));

    let active = true;
    setUnitLoading(true);
    setUnitError("");

    async function hydrateUnit() {
      try {
        const [facilities, unitTypes] = await Promise.all([
          catalogApi.getFacilities(),
          catalogApi.getUnitTypes(),
        ]);

        const targetFacility = qFacilityId
          ? facilities.find((f) => f.id === qFacilityId) || facilities[0]
          : facilities[0];

        if (!targetFacility) {
          if (active) setUnitError(tr("Không tìm thấy cơ sở kho đang hoạt động.", "No active storage facilities found."));
          return;
        }

        const available = await catalogApi.getAvailableUnits(targetFacility.id);
        const picked = qUnitId
          ? available.find((u) => u.id === qUnitId) || available[0]
          : available[0];

        if (!picked) {
          if (active) setUnitError(tr("Không còn ô kho trống tại cơ sở này.", "No available units found at this facility."));
          return;
        }

        const unitType = unitTypes.find((ut) => ut.id === picked.unitTypeId);
        const categoryName = picked.storageCategory || picked.categoryName || unitType?.categoryName || unitType?.name || tr("Kho hàng khô", "Dry Storage");
        const length = picked.customLengthM ?? picked.length ?? unitType?.lengthM ?? 2;
        const width = picked.customWidthM ?? picked.width ?? unitType?.widthM ?? 1.5;
        const height = picked.customHeightM ?? picked.height ?? unitType?.heightM ?? 2.5;
        const area = picked.customAreaM2 ?? picked.area ?? picked.areaM2 ?? unitType?.areaM2 ?? Number((length * width).toFixed(1));
        const dimension = `${length}m × ${width}m`;

        if (active) {
          setUnit({
            id: picked.id,
            facilityId: picked.facilityId,
            unitTypeId: picked.unitTypeId,
            unitCode: picked.unitCode,
            facilityName: targetFacility.name,
            address: targetFacility.address,
            floorLabel: picked.floorLabel || "1",
            zoneLabel: picked.zoneLabel || "A",
            floor: [
              picked.floorLabel && (isVi ? `Tầng ${picked.floorLabel}` : `Floor ${picked.floorLabel}`),
              picked.zoneLabel && (isVi ? `Khu ${picked.zoneLabel}` : `Zone ${picked.zoneLabel}`),
            ]
              .filter(Boolean)
              .join(" • "),
            dimension,
            sizeLabel: dimension,
            length,
            width,
            height: `${height}m`,
            area,
            areaM2: area,
            volume: picked.volume || `${(area * height).toFixed(1)} m³`,
            categoryName,
            typeName: categoryName,
            fitNote: unitType?.description || "",
            rentPrice: picked.monthlyRate ?? picked.monthlyPrice ?? 0,
            image: DEFAULT_STORAGE_UNIT_IMAGE,
          });
        }
      } catch (err) {
        if (active) setUnitError(err?.message || tr("Không thể tải thông tin ô kho đã chọn.", "Unable to load selected storage unit."));
      } finally {
        if (active) setUnitLoading(false);
      }
    }

    hydrateUnit();
    return () => {
      active = false;
    };
  }, [unitFromState, searchParams, isVi]);

  const localizedUnit = useMemo(() => {
    if (!unit) return unit;
    const floor = [
      unit.floorLabel && (isVi ? `Tầng ${unit.floorLabel}` : `Floor ${unit.floorLabel}`),
      unit.zoneLabel && (isVi ? `Khu ${unit.zoneLabel}` : `Zone ${unit.zoneLabel}`),
    ]
      .filter(Boolean)
      .join(" • ");
    const fallbackCategory =
      !unit.categoryName || unit.categoryName === "Kho hàng khô" || unit.categoryName === "Dry Storage"
        ? tr("Kho hàng khô", "Dry Storage")
        : unit.categoryName;
    return {
      ...unit,
      floor: floor || unit.floor,
      categoryName: fallbackCategory,
      typeName: unit.typeName === "Kho hàng khô" || unit.typeName === "Dry Storage" ? fallbackCategory : (unit.typeName || fallbackCategory),
    };
  }, [unit, isVi]);

  const [moveInOption, setMoveInOption] = useState("today");
  const [durationMonths, setDurationMonths] = useState(1);
  const [voucherInput, setVoucherInput] = useState(() => readInitialVoucherCode(searchParams));
  const [appliedVoucher, setAppliedVoucher] = useState(() => readInitialVoucherCode(searchParams));
  const [voucherError, setVoucherError] = useState("");
  const [availablePromotions, setAvailablePromotions] = useState([]);
  const [promotionsLoading, setPromotionsLoading] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [agreeLock, setAgreeLock] = useState(true);

  useEffect(() => {
    clearPendingVoucherCode();
  }, []);

  useEffect(() => {
    const queryPromo = searchParams.get("promo")?.trim().toUpperCase();
    if (queryPromo) {
      setVoucherInput(queryPromo);
      setAppliedVoucher(queryPromo);
      setVoucherError("");
    }
  }, [searchParams]);

  const [holdCountdown, setHoldCountdown] = useState(BUSINESS_CONFIG.RESERVATION.HOLD_TIMEOUT_SECONDS);
  useEffect(() => {
    if (holdCountdown <= 0) return;
    const id = setInterval(() => setHoldCountdown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [holdCountdown]);

  const today = useMemo(() => new Date(new Date().setHours(0, 0, 0, 0)), []);
  const tomorrow = useMemo(() => addDays(today, 1), [today]);
  const friday = useMemo(() => nextFriday(today), [today]);
  const minCustomDateISO = toISODate(today);
  const [customDate, setCustomDate] = useState(minCustomDateISO);

  const moveInOptions = useMemo(
    () => [
      { id: "today", label: `${isVi ? "Hôm nay" : "Today"} (${formatDateCompact(today, isVi)})` },
      { id: "tomorrow", label: `${isVi ? "Ngày mai" : "Tomorrow"} (${formatDateCompact(tomorrow, isVi)})` },
      { id: "fri", label: formatDateCompact(friday, isVi) },
      { id: "custom", label: t("booking.custom_date", tr("Chọn ngày khác", "Custom Date")) },
    ],
    [today, tomorrow, friday, t, isVi]
  );

  const resolvedStartDate = useMemo(() => {
    if (moveInOption === "tomorrow") return tomorrow;
    if (moveInOption === "fri") return friday;
    if (moveInOption === "custom") {
      const parsed = customDate ? new Date(`${customDate}T00:00:00`) : null;
      return parsed && !Number.isNaN(parsed.getTime()) ? parsed : today;
    }
    return today;
  }, [moveInOption, today, tomorrow, friday, customDate]);

  const isCustomDateInvalid = moveInOption === "custom" && (!customDate || customDate < minCustomDateISO);
  const holdCountdownStr = `${String(Math.floor(holdCountdown / 60)).padStart(2, "0")}:${String(holdCountdown % 60).padStart(2, "0")}`;
  const resolvedStartDateLabel = formatDateCompact(resolvedStartDate, isVi);

  const [pricing, setPricing] = useState(null);
  const [pricingLoading, setPricingLoading] = useState(false);
  const [pricingError, setPricingError] = useState("");

  useEffect(() => {
    if (!unit?.facilityId) {
      setAvailablePromotions([]);
      setPromotionsLoading(false);
      return;
    }
    let active = true;
    setPromotionsLoading(true);
    catalogApi
      .getAvailablePromotions({
        facilityId: unit.facilityId,
        unitTypeId: unit.unitTypeId,
        durationMonths,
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
  }, [unit?.facilityId, unit?.unitTypeId, durationMonths]);

  useEffect(() => {
    if (!unit?.facilityId || !unit?.unitTypeId || isCustomDateInvalid) {
      setPricingLoading(false);
      return;
    }
    let active = true;
    const normalizedVoucher = appliedVoucher.trim().toUpperCase();
    setPricingLoading(true);
    setPricingError("");
    catalogApi
      .getPricingQuote({
        facilityId: unit.facilityId,
        unitTypeId: unit.unitTypeId,
        startDate: toISODate(resolvedStartDate),
        durationMonths,
        promotionCode: normalizedVoucher || undefined,
      })
      .then((data) => {
        if (active) {
          setPricing(data);
          if (normalizedVoucher) {
            setVoucherError("");
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        if (normalizedVoucher) {
          setVoucherError(
            err?.message ||
              tr(
                "Mã giảm giá không hợp lệ hoặc không đáp ứng điều kiện cho cấu hình thuê này.",
                "Promo code is invalid or does not meet the eligibility rules for this booking."
              )
          );
          // Fallback to base quote without wiping out the pricing summary
          setAppliedVoucher("");
        } else {
          setPricingError(err?.message || tr("Không thể tính báo giá thuê kho.", "Unable to calculate pricing quote."));
        }
      })
      .finally(() => {
        if (active) setPricingLoading(false);
      });
    return () => {
      active = false;
    };
  }, [unit?.facilityId, unit?.unitTypeId, durationMonths, appliedVoucher, resolvedStartDate, isCustomDateInvalid]);

  const handleApplyVoucher = () => {
    const normalized = voucherInput.trim().toUpperCase();
    setVoucherError("");
    setVoucherInput(normalized);
    setAppliedVoucher(normalized);
  };

  const handleSelectVoucher = (code) => {
    const normalized = String(code || "").trim().toUpperCase();
    setVoucherError("");
    setVoucherInput(normalized);
    setAppliedVoucher(normalized);
  };

  const handleClearVoucher = () => {
    setVoucherError("");
    setVoucherInput("");
    setAppliedVoucher("");
  };

  const [booking, setBooking] = useState(null);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");

  const canSubmit = Boolean(unit) && agreeTerms && agreeLock && !pricingLoading && !bookingLoading && !isCustomDateInvalid && !pricingError;

  const submitBooking = async () => {
    if (!unit) return null;
    setBookingLoading(true);
    setBookingError("");
    const idempotencyKey = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `rsv-${Date.now()}`;
    try {
      const reservation = await reservationApi.createReservation({
        facilityId: unit.facilityId,
        unitTypeId: unit.unitTypeId,
        storageUnitId: Number.isInteger(unit.id) ? unit.id : undefined,
        startDate: toISODate(resolvedStartDate),
        durationMonths,
        promotionCode: appliedVoucher.trim() || undefined,
        idempotencyKey,
      });
      const checkout = await paymentApi.createCheckout({
        reservationId: reservation.reservationId,
        paymentMethod: "payos",
      });
      setBooking({ reservation, checkout });
      navigate("/checkout", { state: { checkout, reservation } });
      return { reservation, checkout };
    } catch (err) {
      if (err?.status === 409) {
        setBookingError(
          tr(
            "Ô kho hoặc ngày bạn chọn vừa được người khác đặt trước. Vui lòng chọn ngày hoặc ô kho khác.",
            "The selected unit or date was just booked by someone else. Please choose another date or unit."
          )
        );
      } else if (err?.status === 401) {
        setBookingError(tr("Vui lòng đăng nhập để đặt chỗ.", "Please sign in to place a reservation."));
      } else {
        setBookingError(err?.message || tr("Đặt chỗ thất bại. Vui lòng thử lại.", "Booking failed. Please try again."));
      }
      throw err;
    } finally {
      setBookingLoading(false);
    }
  };

  return {
    unit: localizedUnit,
    unitLoading,
    unitError,
    moveInOptions,
    moveInOption,
    setMoveInOption,
    customDate,
    setCustomDate,
    minCustomDateISO,
    isCustomDateInvalid,
    resolvedStartDate,
    resolvedStartDateLabel,
    holdCountdownStr,
    durationMonths,
    setDurationMonths,
    voucherInput,
    setVoucherInput,
    appliedVoucher,
    voucherError,
    availablePromotions,
    promotionsLoading,
    handleApplyVoucher,
    handleSelectVoucher,
    handleClearVoucher,
    agreeTerms,
    setAgreeTerms,
    agreeLock,
    setAgreeLock,
    canSubmit,
    pricing,
    pricingLoading,
    pricingError,
    booking,
    bookingLoading,
    bookingError,
    submitBooking,
  };
}
