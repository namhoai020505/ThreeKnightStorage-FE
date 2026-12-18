import DatePicker from "@/components/ui/date-picker";
import SelectDropdown from "@/components/ui/select-dropdown";
import { useMemo, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  DoorOpen,
  Footprints,
  Loader2,
  Map as MapIcon,
  MapPin,
  Tag,
  Warehouse,
  X,
} from "lucide-react";
import { useStorageDetail } from "../hooks/useStorageDetail";
import { useAuth } from "../hooks/useAuth";
import { hasRegisteredIdentityNumber, isValidVietnamPhone } from "../utils/validation";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import ShiftCoverageNotice from "../components/ShiftCoverageNotice";
import LegalPolicyModal, { LEGAL_DOC_IDS } from "../components/LegalPolicyModal";
import {
  addCalendarMonths,
  formatCalendarDuration,
  formatPlainDate,
  getTodayPlainDate,
  parsePlainDateParts,
} from "../utils/rentalTimelineUtils";
import {
  formatVoucherDiscountSummary,
  formatVoucherDropdownOption,
} from "../utils/voucherUtils";

export default function CustomerStorageDetail() {
  const { t, lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const label = (vi, en) => (isVi ? vi : en);

  const {
    unit,
    unitLoading,
    unitError,
    moveInOptions,
    moveInOption,
    setMoveInOption,
    customDate,
    setCustomDate,
    minCustomDateISO,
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
    bookingLoading,
    bookingError,
    submitBooking,
  } = useStorageDetail();

  // 12-month options with 100% synchronized VIE / ENG (no hardcoded "1 tháng")
  const DURATION_OPTIONS = useMemo(
    () =>
      Array.from({ length: 12 }, (_, idx) => {
        const m = idx + 1;
        return {
          months: m,
          label: isVi ? `${m} tháng` : `${m} ${m === 1 ? "month" : "months"}`,
        };
      }),
    [isVi]
  );

  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const [policyModalDoc, setPolicyModalDoc] = useState(null);
  const firstPaymentDueToday = pricing?.firstPaymentAmount ?? 0;
  const isMissingKycIdentity = Boolean(
    user && (!hasRegisteredIdentityNumber(user.identityNumber) || !isValidVietnamPhone(user.phoneNumber))
  );

  const projectedSchedule = useMemo(() => {
    const createdToday = getTodayPlainDate();
    const startParts = resolvedStartDate
      ? parsePlainDateParts(
          `${resolvedStartDate.getFullYear()}-${String(resolvedStartDate.getMonth() + 1).padStart(2, "0")}-${String(resolvedStartDate.getDate()).padStart(2, "0")}`
        )
      : createdToday;
    const startIso = startParts?.iso || null;
    const endIso = startIso ? addCalendarMonths(startIso, durationMonths) : null;
    return {
      createdIso: createdToday?.iso || null,
      createdLabel: formatPlainDate(createdToday?.iso, isVi),
      startIso,
      startLabel: formatPlainDate(startIso, isVi),
      endIso,
      endLabel: formatPlainDate(endIso, isVi),
      durationLabel: formatCalendarDuration(startIso, endIso, isVi),
    };
  }, [resolvedStartDate, durationMonths, isVi]);

  const eligiblePromotionsCount = useMemo(
    () => (availablePromotions || []).filter((p) => p.isEligible !== false).length,
    [availablePromotions]
  );

  const selectedDropdownVoucherValue = useMemo(() => {
    const activeCode = (pricing?.appliedPromotionCode || appliedVoucher || "").trim().toUpperCase();
    if (!activeCode) return "";
    return (availablePromotions || []).some((p) => String(p.code || "").toUpperCase() === activeCode)
      ? activeCode
      : "";
  }, [availablePromotions, pricing?.appliedPromotionCode, appliedVoucher]);

  const appliedPromotionMeta = useMemo(() => {
    const code = (pricing?.appliedPromotionCode || "").trim().toUpperCase();
    if (!code) return null;
    return (availablePromotions || []).find((p) => String(p.code || "").toUpperCase() === code) || null;
  }, [availablePromotions, pricing?.appliedPromotionCode]);

  const handleConfirmClick = () => {
    if (!user) {
      navigate("/login", { state: { from: location } });
      return;
    }
    if (isMissingKycIdentity) {
      navigate("/profile");
      return;
    }
    submitBooking().catch(() => {});
  };

  if (unitLoading) {
    return (
      <div className="relative flex min-h-screen flex-col text-zinc-950 dark:text-zinc-100">
        <PageBackground />
        <Header active="rent" />
        <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center p-12">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            <Loader2 className="h-5 w-5 animate-spin text-[#2563EB] dark:text-[#3B82F6]" aria-hidden="true" />
            <span>{label("Đang tải thông tin ô kho...", "Loading storage unit...")}</span>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!unit) {
    return (
      <div className="relative flex min-h-screen flex-col text-zinc-950 dark:text-zinc-100">
        <PageBackground />
        <Header active="rent" />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center bastion-chamfer-sm bg-[#18181B] text-[#F4F4F5] dark:bg-[#27272A] dark:text-[#3B82F6]">
            <Warehouse className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-lg font-extrabold text-zinc-950 dark:text-zinc-100">
            {label("Không tìm thấy ô kho đã chọn", "No storage unit selected")}
          </h1>
          <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
            {unitError || label("Vui lòng chọn một ô kho khả dụng từ danh sách.", "Please pick an available storage unit from the catalog.")}
          </p>
          <Link
            to="/units"
            className="mt-5 inline-flex h-10 items-center bastion-chamfer-sm bg-[#18181B] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
          >
            {label("Xem danh sách kho trống", "Browse Available Units")}
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  const rawCategory = unit.categoryName || unit.typeName || "Kho hàng khô";
  const categoryName = rawCategory.replace(/\s*\d+(\.\d+)?\s*(m2|m²)/gi, "").trim() || rawCategory;
  const areaValue = unit.areaM2 || unit.area || 3;
  const rawDimension = unit.dimension || (unit.length && unit.width ? `${unit.length}m × ${unit.width}m` : "2.0m × 1.5m");
  const dimensionStr = rawDimension.replace(/\s*\([^)]*m[2²][^)]*\)/gi, "").trim();
  const floorName = unit.floorLabel || "1";
  const zoneName = unit.zoneLabel || "A";

  // Generate mini grid positions for floor plan
  const nearbyUnits = [
    { code: `${zoneName}-${floorName}01`, isTarget: unit.unitCode.endsWith("01") || (!unit.unitCode.includes("02") && !unit.unitCode.includes("03") && !unit.unitCode.includes("04")) },
    { code: `${zoneName}-${floorName}02`, isTarget: unit.unitCode.endsWith("02") },
    { code: `${zoneName}-${floorName}03`, isTarget: unit.unitCode.endsWith("03") },
    { code: `${zoneName}-${floorName}04`, isTarget: unit.unitCode.endsWith("04") },
    { code: `${zoneName}-${floorName}05`, isTarget: unit.unitCode.endsWith("05") },
    { code: `${zoneName}-${floorName}06`, isTarget: unit.unitCode.endsWith("06") },
  ];

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 dark:text-zinc-100">
      <PageBackground />
      <Header active="rent" />

      {/* Obsidian Facility Context & Hold Timer Strip */}
      <div className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3 text-xs">
            <Link
              to="/units"
              className="inline-flex items-center gap-1.5 font-semibold text-zinc-300 transition-colors hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label("Danh sách kho", "All Units")}</span>
            </Link>
            <span className="text-zinc-700" aria-hidden="true">/</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <MapPin className="h-3.5 w-3.5 text-[#3B82F6]" aria-hidden="true" />
              <span>{unit.facilityName}</span>
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-sm border border-amber-500/40 bg-amber-950/60 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-300 tabular-nums">
            <Clock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>{label("Thời gian giữ chỗ:", "Hold Time:")} {holdCountdownStr}</span>
          </div>
        </div>
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Main Unit Details (lg:col-span-7) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="overflow-hidden rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]">
              {/* Unit Header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D4D7DF] p-5 sm:p-6 dark:border-zinc-800">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-zinc-950 dark:text-white tabular-nums">
                      {label("Ô kho", "Unit")} {unit.unitCode}
                    </h1>
                    <span className="rounded-sm border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-bold text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/15 dark:text-[#93C5FD]">
                      {categoryName}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {label("Tầng", "Floor")} {floorName} • {label("Khu", "Zone")} {zoneName} • {unit.facilityName}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 block">
                    {label("Đơn giá thuê", "Rental Rate")}
                  </span>
                  <span className="font-mono text-xl font-bold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                    {formatCurrency(unit.rentPrice)}
                    <span className="font-sans text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      /{label("tháng", "mo")}
                    </span>
                  </span>
                </div>
              </div>

              {/* 4-Column Hairline Architectural Spec Grid */}
              <div className="grid grid-cols-2 divide-x divide-y divide-[#D4D7DF] border-b border-[#D4D7DF] bg-[#F4F5F8] sm:grid-cols-4 sm:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#18181B]">
                <div className="p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {label("Diện tích", "Area")}
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-zinc-950 dark:text-zinc-100 tabular-nums">
                    {areaValue} m²
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-zinc-600 dark:text-zinc-400 tabular-nums">
                    {dimensionStr}
                  </div>
                </div>

                <div className="p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {label("Loại kho", "Category")}
                  </div>
                  <div className="mt-1 text-xs font-bold text-zinc-950 dark:text-zinc-100 truncate" title={categoryName}>
                    {categoryName}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400">
                    {unit.height ? `${label("Cao:", "Height:")} ${unit.height}` : label("Tiêu chuẩn", "Standard")}
                  </div>
                </div>

                <div className="p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {label("An ninh", "Security")}
                  </div>
                  <div className="mt-1 text-xs font-bold text-zinc-950 dark:text-zinc-100">
                    {label("Khóa số & PIN", "Smart PIN Lock")}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400">
                    CCTV 24/7
                  </div>
                </div>

                <div className="p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {label("Ra vào", "Access")}
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-zinc-950 dark:text-zinc-100">
                    24/7
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400">
                    {label("Mã PIN cá nhân", "Keyless PIN")}
                  </div>
                </div>
              </div>

              {/* Photos & Architectural Floor Plan Grid */}
              <div className="p-5 sm:p-6">
                <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100 mb-3.5">
                  {label("Hình ảnh thực tế & Sơ đồ vị trí ô kho", "Photos & Floor Route to Unit")}
                </h2>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Photo 1: Unit Real Photo */}
                  <div className="relative overflow-hidden rounded-md border border-[#D4D7DF] bg-zinc-900 dark:border-zinc-800">
                    <img
                      src={unit.image || "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=800&q=80"}
                      alt={`Unit ${unit.unitCode}`}
                      className="h-52 w-full object-cover transition duration-300 hover:scale-[1.03]"
                    />
                    <div className="absolute bottom-2.5 left-2.5 rounded-xs bg-[#09090B]/85 px-2 py-1 font-mono text-[10px] font-bold text-white tabular-nums">
                      {unit.unitCode} ({dimensionStr})
                    </div>
                  </div>

                  {/* Photo 2: Architectural Blueprint Mini Floor Plan */}
                  <div className="bastion-blueprint relative flex h-52 flex-col justify-between rounded-md border border-[#D4D7DF] p-3.5 dark:border-zinc-800">
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-[#D4D7DF] pb-2 text-[11px] font-bold text-zinc-900 dark:border-zinc-800 dark:text-zinc-100">
                      <span className="flex items-center gap-1.5 truncate">
                        <MapIcon className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                        <span className="truncate">{label(`Vị trí ô ${unit.unitCode}`, `Route to ${unit.unitCode}`)}</span>
                      </span>
                      <span className="shrink-0 rounded-xs border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/20 dark:text-[#93C5FD]">
                        {label(`T${floorName}`, `F${floorName}`)} · {label(`Khu ${zoneName}`, `Zone ${zoneName}`)}
                      </span>
                    </div>

                    {/* Architectural Mini Grid */}
                    <div className="my-2 flex items-center justify-between gap-2">
                      {/* Entrance Marker */}
                      <div className="flex flex-col items-center justify-center rounded-sm border border-dashed border-emerald-500/70 bg-emerald-50/90 px-2 py-2 text-center dark:border-emerald-500/50 dark:bg-emerald-950/60">
                        <DoorOpen className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                        <span className="mt-1 text-[9px] font-bold text-emerald-800 dark:text-emerald-300">
                          {label("Lối vào", "Entry")}
                        </span>
                      </div>

                      {/* Direction arrow */}
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />

                      {/* Grid Slots */}
                      <div className="grid flex-1 grid-cols-3 gap-1.5">
                        {nearbyUnits.map((u, i) => (
                          <div
                            key={i}
                            className={`flex flex-col items-center justify-center rounded-xs p-1.5 text-center transition-colors ${
                              u.isTarget
                                ? "border border-[#1D4ED8] bg-[#2563EB] font-bold text-white dark:border-[#60A5FA]"
                                : "border border-[#D4D7DF] bg-white text-zinc-600 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300"
                            }`}
                          >
                            <span className="font-mono text-[10px] leading-tight tabular-nums">
                              {u.isTarget ? unit.unitCode : u.code}
                            </span>
                            {u.isTarget && (
                              <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-wider opacity-95">
                                {label("Đã chọn", "Target")}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Route Step Path */}
                    <div className="flex items-center gap-1.5 rounded-xs border border-[#D4D7DF] bg-white px-2.5 py-1.5 text-[10px] font-medium text-zinc-700 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-300">
                      <Footprints className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                      <span className="truncate">
                        {label(
                          `Cổng chính → Tầng ${floorName} → Dãy ${zoneName} → ${unit.unitCode}`,
                          `Main Entrance → Floor ${floorName} → Zone ${zoneName} → ${unit.unitCode}`
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Move-in Date Picker Panel */}
            <div className="rounded-lg border border-[#D4D7DF] bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#121216]">
              <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100 mb-3.5">
                {label("Chọn ngày bắt đầu thuê", "Select Move-in Date")}
              </h2>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {moveInOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMoveInOption(opt.id)}
                    className={`rounded-md border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      moveInOption === opt.id
                        ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB] dark:text-white"
                        : "border-[#D4D7DF] bg-[#F4F5F8] text-zinc-700 hover:border-zinc-400 hover:bg-white dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:border-zinc-700"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3.5 dark:border-zinc-800 dark:bg-[#18181B]">
                <div className="flex items-center gap-3 text-xs">
                  <div className="flex h-10 w-10 flex-col items-center justify-center rounded-sm bg-[#18181B] text-white font-mono dark:bg-[#2563EB]">
                    <span className="text-[9px] uppercase leading-none opacity-80">{label("TH", "M")}</span>
                    <span className="text-xs font-bold leading-none mt-0.5 tabular-nums">
                      {String(resolvedStartDate.getMonth() + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-zinc-950 dark:text-zinc-100 block">
                      {label("Ngày kích hoạt hợp đồng:", "Contract Start Date:")}
                    </span>
                    <span className="text-zinc-600 dark:text-zinc-400">{resolvedStartDateLabel}</span>
                  </div>
                </div>

                {moveInOption === "custom" && (
                  <div className="w-48">
                    <DatePicker value={customDate} min={minCustomDateISO} onChange={(e) => setCustomDate(e.target.value)} />
                  </div>
                )}
              </div>

              <div className="mt-3.5">
                <ShiftCoverageNotice
                  mode="quote"
                  coverage={pricing?.startDateShiftCoverage || null}
                  facilityId={unit?.facilityId}
                  date={
                    resolvedStartDate
                      ? `${resolvedStartDate.getFullYear()}-${String(resolvedStartDate.getMonth() + 1).padStart(2, "0")}-${String(resolvedStartDate.getDate()).padStart(2, "0")}`
                      : undefined
                  }
                />
              </div>
            </div>
          </div>

          {/* Right Sidebar: Architectural Order Ledger (lg:col-span-5) */}
          <aside className="overflow-visible rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216] lg:col-span-5 lg:sticky lg:top-20">
            {/* Obsidian Ledger Header */}
            <div className="flex items-center justify-between rounded-t-lg border-b border-zinc-800 bg-[#18181B] px-5 py-3.5 text-white">
              <h2 className="font-display text-sm font-bold tracking-tight">
                {label("Tóm tắt đặt thuê", "Order Summary")}
              </h2>
              <span className="rounded-xs border border-zinc-700 bg-[#09090B] px-2 py-0.5 font-mono text-xs font-bold text-[#60A5FA] tabular-nums">
                {unit.unitCode}
              </span>
            </div>

            <div className="p-5 space-y-4">
              {/* Duration Selector (12 buttons) */}
              <div>
                <label className="mb-2 block text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  {label("Thời gian thuê (Tháng)", "Rental Duration (Months)")}
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {DURATION_OPTIONS.map((opt) => (
                    <button
                      key={opt.months}
                      type="button"
                      onClick={() => setDurationMonths(opt.months)}
                      className={`rounded-md border px-2 py-1.5 text-[11px] font-bold tabular-nums transition-colors cursor-pointer ${
                        durationMonths === opt.months
                          ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB] dark:text-white"
                          : "border-[#D4D7DF] bg-[#F4F5F8] text-zinc-700 hover:border-zinc-400 hover:bg-white dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:border-zinc-700"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Projected Contract Schedule Box */}
              <div className="rounded-md border border-[#E4E6EC] bg-[#F4F5F8] p-3.5 text-xs dark:border-zinc-800 dark:bg-[#18181B] space-y-2">
                <div className="flex items-center justify-between gap-2 border-b border-[#E4E6EC] pb-2 dark:border-zinc-800">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                    <Clock className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                    {t("timeline.projected_schedule", label("Lịch trình hợp đồng dự kiến", "Projected Rental Schedule"))}
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[#1D4ED8] dark:text-[#93C5FD] tabular-nums">
                    {projectedSchedule.durationLabel}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
                  <div>
                    <dt className="text-zinc-500 dark:text-zinc-400">
                      {t("timeline.order_created_date", label("Ngày lập đơn", "Order Date"))}
                    </dt>
                    <dd className="mt-0.5 font-mono font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">
                      {projectedSchedule.createdIso ? (
                        <time dateTime={projectedSchedule.createdIso}>{projectedSchedule.createdLabel}</time>
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500 dark:text-zinc-400">
                      {t("timeline.hold_window", label("Hạn giữ chỗ thanh toán", "Payment Hold"))}
                    </dt>
                    <dd className="mt-0.5 font-mono font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                      {holdCountdownStr}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500 dark:text-zinc-400">
                      {t("timeline.start_date", label("Ngày bắt đầu thuê", "Start Date"))}
                    </dt>
                    <dd className="mt-0.5 font-mono font-bold text-[#1D4ED8] dark:text-[#93C5FD] tabular-nums">
                      {projectedSchedule.startIso ? (
                        <time dateTime={projectedSchedule.startIso}>{projectedSchedule.startLabel}</time>
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-zinc-500 dark:text-zinc-400">
                      {t("timeline.end_date", label("Ngày hết hạn dự kiến", "Scheduled End"))}
                    </dt>
                    <dd className="mt-0.5 font-mono font-bold text-zinc-900 dark:text-zinc-100 tabular-nums">
                      {projectedSchedule.endIso ? (
                        <time dateTime={projectedSchedule.endIso}>{projectedSchedule.endLabel}</time>
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Voucher / Promotion Selector Panel */}
              <div className="space-y-2.5 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3.5 dark:border-zinc-800 dark:bg-[#18181B]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                    <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                      {t("vouchers.section_title", label("Mã giảm giá / Ưu đãi", "Voucher / Promo Code"))}
                    </span>
                    {!promotionsLoading && eligiblePromotionsCount > 0 && (
                      <span className="rounded-xs border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 tabular-nums dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {eligiblePromotionsCount} {label("khả dụng", "ready")}
                      </span>
                    )}
                  </div>
                  <Link
                    to="/vouchers"
                    className="text-[11px] font-semibold text-[#2563EB] hover:underline dark:text-[#60A5FA]"
                  >
                    {t("vouchers.view_all", label("Xem tất cả mã", "Browse all vouchers"))} →
                  </Link>
                </div>

                {/* Dropdown selector */}
                <SelectDropdown
                  id="booking-voucher-select"
                  ariaLabel={t("vouchers.dropdown_label", label("Chọn nhanh mã giảm giá", "Choose an available voucher"))}
                  disabled={promotionsLoading || pricingLoading}
                  value={selectedDropdownVoucherValue}
                  onChange={(e) => {
                    const picked = String(e?.target?.value ?? "");
                    if (!picked) {
                      handleClearVoucher();
                    } else {
                      handleSelectVoucher(picked);
                    }
                  }}
                  menuClassName="w-full max-w-full"
                  placeholder={
                    promotionsLoading
                      ? t("vouchers.dropdown_loading", label("Đang tải mã giảm giá khả dụng...", "Loading available vouchers..."))
                      : availablePromotions.length === 0
                      ? t("vouchers.dropdown_empty", label("Chưa có mã ưu đãi khả dụng cho cấu hình này", "No vouchers available for this selection"))
                      : t("vouchers.dropdown_placeholder", label("-- Chọn mã giảm giá khả dụng --", "-- Select an available voucher --"))
                  }
                >
                  <option value="">
                    {promotionsLoading
                      ? t("vouchers.dropdown_loading", label("Đang tải mã giảm giá khả dụng...", "Loading available vouchers..."))
                      : availablePromotions.length === 0
                      ? t("vouchers.dropdown_empty", label("Chưa có mã ưu đãi khả dụng cho cấu hình này", "No vouchers available for this selection"))
                      : t("vouchers.dropdown_placeholder", label("-- Chọn mã giảm giá khả dụng --", "-- Select an available voucher --"))}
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

                {/* Manual voucher code input */}
                <div className="flex items-center gap-2">
                  <input
                    id="booking-voucher-input"
                    type="text"
                    value={voucherInput}
                    onChange={(e) => setVoucherInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleApplyVoucher();
                      }
                    }}
                    placeholder={t(
                      "vouchers.manual_placeholder",
                      label("Nhập mã giảm giá (VD: WELCOME10)", "Enter promo code (e.g. WELCOME10)")
                    )}
                    className="h-9 min-w-0 flex-1 rounded-md border border-[#D4D7DF] bg-white px-3 font-mono text-xs font-bold uppercase tracking-wider text-zinc-950 placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-500 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100 dark:placeholder:text-zinc-400"
                  />
                  <button
                    type="button"
                    onClick={handleApplyVoucher}
                    disabled={!voucherInput.trim() || pricingLoading}
                    className="inline-flex h-9 shrink-0 items-center justify-center rounded-md bg-[#18181B] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                  >
                    {t("vouchers.apply_btn", label("Áp dụng", "Apply"))}
                  </button>
                </div>

                {/* Clear Applied Voucher Badge */}
                {pricing?.appliedPromotionCode && (
                  <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/45 dark:text-emerald-200">
                    <div className="flex min-w-0 items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold">
                            {t("vouchers.applied_code_label", label("Đã áp dụng mã", "Voucher applied"))}:
                          </span>
                          <span className="rounded-xs border border-emerald-300 bg-white px-1.5 py-0.5 font-mono text-[11px] font-black tracking-wider text-emerald-800 dark:border-emerald-700 dark:bg-[#09090B] dark:text-emerald-300">
                            {pricing.appliedPromotionCode}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-emerald-700/90 tabular-nums dark:text-emerald-300/90">
                          {pricing.discountAmount > 0
                            ? `${t("vouchers.saved_amount", label("Tiết kiệm", "You save"))} ${formatCurrency(pricing.discountAmount)}`
                            : appliedPromotionMeta
                            ? formatVoucherDiscountSummary(appliedPromotionMeta, isVi)
                            : ""}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearVoucher}
                      aria-label={t("vouchers.remove_btn", label("Gỡ mã", "Remove"))}
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-sm border border-emerald-300 bg-white px-2 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-[#121216] dark:text-emerald-300 dark:hover:bg-emerald-950 cursor-pointer"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                      <span>{t("vouchers.remove_btn", label("Gỡ mã", "Remove"))}</span>
                    </button>
                  </div>
                )}

                {/* Voucher Validation Error */}
                {voucherError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/45 dark:text-red-300"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                    <span>{voucherError}</span>
                  </div>
                )}
              </div>

              {/* Pricing Error Banner */}
              {pricingError && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {pricingError}
                </div>
              )}

              {/* Pricing Breakdown */}
              {pricingLoading ? (
                <div className="py-4 text-center text-xs text-zinc-500 animate-pulse">
                  {label("Đang tính cước phí...", "Calculating pricing...")}
                </div>
              ) : pricing && (
                <div className="space-y-2.5 border-t border-[#E4E6EC] pt-3.5 text-xs tabular-nums dark:border-zinc-800">
                  <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-300">
                    <span>{label("Đơn giá thuê / tháng:", "Monthly Rate:")}</span>
                    <span className="font-mono font-semibold text-zinc-950 dark:text-zinc-100">{formatCurrency(pricing.baseMonthlyRate)}</span>
                  </div>

                  {durationMonths > 1 && (
                    <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                      <span>{label(`Tổng tiền thuê (${durationMonths} tháng):`, `Full Term (${durationMonths} mo):`)}</span>
                      <span className="font-mono">{formatCurrency(pricing.rentSubtotal)}</span>
                    </div>
                  )}

                  {pricing.discountAmount > 0 && (
                    <div className="flex items-center justify-between font-semibold text-emerald-700 dark:text-emerald-400">
                      <span>{label(`Ưu đãi (${pricing.appliedPromotionCode}):`, `Discount (${pricing.appliedPromotionCode}):`)}</span>
                      <span className="font-mono">-{formatCurrency(pricing.discountAmount)}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-300">
                    <span>{label("Tiền cọc giữ kho (hoàn lại):", "Security Deposit (Refundable):")}</span>
                    <span className="font-mono font-semibold text-zinc-950 dark:text-zinc-100">{formatCurrency(pricing.depositAmount)}</span>
                  </div>

                  {pricing.bookingFee > 0 && (
                    <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-300">
                      <span>{label("Phí giữ chỗ:", "Booking Fee:")}</span>
                      <span className="font-mono font-semibold text-zinc-950 dark:text-zinc-100">{formatCurrency(pricing.bookingFee)}</span>
                    </div>
                  )}

                  {pricing.taxAmount > 0 && (
                    <div className="flex items-center justify-between text-zinc-600 dark:text-zinc-400">
                      <span>{label(`Thuế VAT (${pricing.vatRatePercent}%):`, `VAT (${pricing.vatRatePercent}%):`)}</span>
                      <span className="font-mono">{formatCurrency(pricing.taxAmount)}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Total Due Today */}
              <div className="flex items-center justify-between rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-4 py-3.5 dark:border-zinc-800 dark:bg-[#18181B]">
                <div>
                  <div className="text-xs font-bold text-zinc-950 dark:text-zinc-100">
                    {label("Tổng thanh toán hôm nay", "Total Due Today")}
                  </div>
                  {pricing?.totalContractAmount != null && durationMonths > 1 && (
                    <div className="mt-0.5 font-mono text-[11px] text-zinc-600 dark:text-zinc-400 tabular-nums">
                      {label("Tổng hợp đồng:", "Contract total:")} {formatCurrency(pricing.totalContractAmount)}
                    </div>
                  )}
                </div>
                <span className="font-mono text-xl font-bold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                  {formatCurrency(firstPaymentDueToday)}
                </span>
              </div>

              {/* Agreement Checkboxes */}
              <div className="space-y-2.5 border-t border-[#E4E6EC] pt-3.5 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={() => setAgreeTerms((v) => !v)}
                    className="mt-0.5 h-4 w-4 rounded-xs border-[#B9BECB] accent-[#2563EB]"
                  />
                  <span>
                    {label("Tôi đồng ý với các ", "I agree to the ")}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setPolicyModalDoc(LEGAL_DOC_IDS.RENTAL_TERMS);
                      }}
                      className="font-semibold text-[#2563EB] underline hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xs dark:text-[#60A5FA] dark:hover:text-[#93C5FD] cursor-pointer"
                    >
                      {label("điều khoản thuê kho", "rental terms")}
                    </button>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={agreeLock}
                    onChange={() => setAgreeLock((v) => !v)}
                    className="mt-0.5 h-4 w-4 rounded-xs border-[#B9BECB] accent-[#2563EB]"
                  />
                  <span>
                    {label("Tôi xác nhận đã hiểu ", "I confirm I understand the ")}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setPolicyModalDoc(LEGAL_DOC_IDS.PIN_GUIDE);
                      }}
                      className="font-semibold text-[#2563EB] underline hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-xs dark:text-[#60A5FA] dark:hover:text-[#93C5FD] cursor-pointer"
                    >
                      {label("hướng dẫn nhận kho & mở khóa bằng mã PIN", "check-in & keyless PIN opening instructions")}
                    </button>
                  </span>
                </label>
              </div>

              {isMissingKycIdentity && (
                <div
                  role="alert"
                  className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] p-3.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 space-y-2"
                >
                  <div className="font-bold text-[#D97706] dark:text-[#FCD34D]">
                    {label(
                      "Yêu cầu cập nhật Số điện thoại & CCCD (12 chữ số) trước khi thuê kho",
                      "Valid Phone & 12-digit National ID (CCCD) required before booking"
                    )}
                  </div>
                  <p className="text-[11px] leading-relaxed text-amber-900 dark:text-amber-300">
                    {label(
                      "Nhân viên cơ sở cần đối chiếu đúng số CCCD đã đăng ký trên hồ sơ của bạn khi bàn giao kho (KYC). Vui lòng hoàn tất thông tin tại trang Hồ sơ cá nhân.",
                      "Facility staff must verify your registered 12-digit CCCD during check-in handover (KYC). Please complete your profile first."
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate("/profile")}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[#18181B] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#27272A] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition cursor-pointer"
                  >
                    {label("Cập nhật CCCD & SĐT ngay", "Update Profile Now")}
                  </button>
                </div>
              )}

              {bookingError && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {bookingError}
                </div>
              )}

              <button
                type="button"
                disabled={!canSubmit || isMissingKycIdentity}
                onClick={handleConfirmClick}
                className="flex h-11 w-full items-center justify-center gap-2 bastion-chamfer-sm bg-[#18181B] text-xs font-bold text-white transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer dark:bg-[#2563EB] dark:text-white dark:hover:bg-[#3B82F6]"
              >
                {bookingLoading
                  ? label("Đang xử lý đặt kho...", "Processing...")
                  : isMissingKycIdentity
                  ? label("Cần cập nhật CCCD 12 số để đặt kho", "12-digit CCCD Required to Book")
                  : label("Xác nhận thuê kho ngay", "Rent This Unit Now")}
              </button>
            </div>
          </aside>
        </div>
      </main>

      <LegalPolicyModal
        open={Boolean(policyModalDoc)}
        activeDocId={policyModalDoc}
        docIds={[LEGAL_DOC_IDS.RENTAL_TERMS, LEGAL_DOC_IDS.PIN_GUIDE]}
        onSelectDoc={setPolicyModalDoc}
        onClose={() => setPolicyModalDoc(null)}
      />

      <Footer />
    </div>
  );
}
