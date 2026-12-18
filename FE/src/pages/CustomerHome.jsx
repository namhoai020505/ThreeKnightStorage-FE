import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  Box,
  Flame,
  Info,
  Lock,
  MapPin,
  Package,
  RefreshCw,
  Ruler,
  Search,
  Snowflake,
  Tag,
  Thermometer,
  X,
} from "lucide-react";
import { useHome } from "../hooks/useHome";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import CustomSelect from "../components/ui/CustomSelect";
import { clearPendingVoucherCode } from "../utils/voucherUtils";

// Self-contained architectural SVG fallback when external storage imagery fails to load.
const FALLBACK_UNIT_SVG =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400" fill="none">
      <rect width="640" height="400" fill="#18181B"/>
      <rect x="48" y="48" width="544" height="304" rx="12" stroke="#3F3F46" stroke-width="2"/>
      <line x1="48" y1="112" x2="592" y2="112" stroke="#27272A" stroke-width="2"/>
      <line x1="48" y1="176" x2="592" y2="176" stroke="#27272A" stroke-width="2"/>
      <line x1="48" y1="240" x2="592" y2="240" stroke="#27272A" stroke-width="2"/>
      <line x1="48" y1="304" x2="592" y2="304" stroke="#27272A" stroke-width="2"/>
      <rect x="276" y="168" width="88" height="64" rx="8" fill="#2563EB"/>
      <circle cx="320" cy="196" r="6" fill="#FFFFFF"/>
      <path d="M317 202h6l2 12h-10l2-12z" fill="#FFFFFF"/>
      <text x="320" y="274" text-anchor="middle" fill="#A1A1AA" font-family="Inter, sans-serif" font-size="14" font-weight="600" letter-spacing="2">THREE KNIGHT</text>
    </svg>`
  );

function getPreservationMeta(storageType, isVi) {
  switch (storageType) {
    case "cold":
      return {
        label: isVi ? "Kho lạnh / Đông sâu" : "Cold / Freeze",
        Icon: Snowflake,
        pillClass: "border-blue-400/30 bg-blue-950/85 text-blue-100",
      };
    case "warm":
      return {
        label: isVi ? "Kho sưởi ấm" : "Heated Warm",
        Icon: Flame,
        pillClass: "border-amber-400/30 bg-amber-950/85 text-amber-100",
      };
    case "climate":
      return {
        label: isVi ? "Kiểm soát nhiệt độ" : "Climate-Controlled",
        Icon: Thermometer,
        pillClass: "border-teal-400/30 bg-teal-950/85 text-teal-100",
      };
    case "locker":
      return {
        label: isVi ? "Tủ khóa mini" : "Smart Locker",
        Icon: Lock,
        pillClass: "border-white/20 bg-zinc-950/85 text-zinc-100",
      };
    default:
      return {
        label: isVi ? "Kho hàng khô" : "Dry Storage",
        Icon: Package,
        pillClass: "border-white/20 bg-zinc-950/85 text-zinc-100",
      };
  }
}

function StorageUnitCard({ unit, index, isVi, formatCurrency, promoCode = "" }) {
  const [imgError, setImgError] = useState(false);
  const { label: typeBadgeLabel, Icon: PreservationIcon, pillClass } = getPreservationMeta(
    unit.storageType,
    isVi
  );

  const floorText = isVi ? unit.floorVi || unit.floor : unit.floorEn || unit.floor;
  const locationLine = [unit.facilityName, floorText].filter(Boolean).join(" • ");
  const climateLabel = isVi ? unit.climateNoteVi || unit.climateNote : unit.climateNote;
  const detailUrl = `/storage-detail?facilityId=${encodeURIComponent(
    unit.facilityId
  )}&unitId=${encodeURIComponent(unit.id)}${
    promoCode ? `&promo=${encodeURIComponent(promoCode)}` : ""
  }`;
  const dimCompact = `${unit.length}×${unit.width}×${unit.heightNum}m`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border border-[#D4D7DF] bg-white transition-colors duration-150 hover:border-[#18181B] dark:border-zinc-800 dark:bg-[#121216] dark:hover:border-[#3B82F6]">
      {/* 16:10 Media Frame */}
      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-[#E4E6EC] bg-zinc-900 dark:border-zinc-800">
        <img
          src={imgError || !unit.image ? FALLBACK_UNIT_SVG : unit.image}
          alt={`${isVi ? "Ô kho" : "Storage Unit"} ${unit.unitCode}${
            unit.facilityName ? ` - ${unit.facilityName}` : ""
          }`}
          loading={index < 4 ? "eager" : "lazy"}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/45 to-transparent"
        />

        {/* Top-left: Semantic Status Badge (Available) */}
        <div className="absolute left-2.5 top-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/95 dark:text-emerald-300">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400"
              aria-hidden="true"
            />
            {isVi ? "Sẵn sàng" : "Available"}
          </span>
        </div>

        {/* Top-right: Preservation Category Badge */}
        <div className="absolute right-2.5 top-2.5 max-w-[58%]">
          <span
            className={`inline-flex items-center gap-1 truncate rounded-sm border px-2 py-0.5 text-[11px] font-semibold ${pillClass}`}
          >
            <PreservationIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{typeBadgeLabel}</span>
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-display text-base font-extrabold tracking-tight text-zinc-950 tabular-nums dark:text-white">
            {isVi ? `Ô kho ${unit.unitCode}` : `Unit ${unit.unitCode}`}
          </h2>
          {unit.typeCode && (
            <span className="shrink-0 rounded-xs border border-[#D4D7DF] bg-[#F4F5F8] px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-700 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300">
              {unit.typeCode}
            </span>
          )}
        </div>

        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
          <span className="truncate" title={locationLine}>
            {locationLine || (isVi ? "Cơ sở Three Knight" : "Three Knight Facility")}
          </span>
        </p>

        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
          <PreservationIcon className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
          <span className="truncate">{climateLabel}</span>
        </p>

        {/* 3-Column Machined Technical Spec Strip */}
        <div className="mb-4 mt-4 grid grid-cols-3 divide-x divide-[#D4D7DF] rounded-md border border-[#D4D7DF] bg-[#F4F5F8] text-center dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#18181B]">
          <div className="px-2 py-2">
            <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
              {isVi ? "Diện tích" : "Area"}
            </div>
            <div className="mt-0.5 font-mono text-xs font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
              {unit.areaM2} m²
            </div>
          </div>
          <div className="px-1.5 py-2">
            <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
              {isVi ? "D × R × C" : "L × W × H"}
            </div>
            <div
              className="mt-0.5 truncate font-mono text-xs font-bold text-zinc-950 tabular-nums dark:text-zinc-100"
              title={unit.dimensionFull}
            >
              {dimCompact}
            </div>
          </div>
          <div className="px-2 py-2">
            <div className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
              {isVi ? "Thể tích" : "Volume"}
            </div>
            <div className="mt-0.5 font-mono text-xs font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
              {unit.volume}
            </div>
          </div>
        </div>

        {/* Distinct Card Footer: VND Rate + Chamfered CTA */}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-[#E4E6EC] pt-3.5 dark:border-zinc-800">
          <div className="min-w-0">
            <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              {isVi ? "Giá thuê / tháng" : "Monthly rate"}
            </div>
            <div className="mt-0.5 flex items-baseline gap-1 truncate font-mono tabular-nums">
              <span className="text-base font-bold tracking-tight text-zinc-950 dark:text-white">
                {formatCurrency(unit.rentPrice)}
              </span>
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                /{isVi ? "th" : "mo"}
              </span>
            </div>
          </div>

          <Link
            to={detailUrl}
            state={{ unit }}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1 bastion-chamfer-sm bg-[#18181B] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:bg-[#2563EB] dark:text-white dark:hover:bg-[#3B82F6] dark:focus-visible:ring-offset-[#121216]"
          >
            <span>{isVi ? "Đặt kho ngay" : "Book Now"}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function UnitCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]"
    >
      <div className="aspect-[16/10] w-full animate-pulse bg-zinc-200/80 dark:bg-zinc-800" />
      <div className="flex flex-1 flex-col p-4">
        <div className="h-5 w-28 animate-pulse rounded-sm bg-zinc-200 dark:bg-zinc-800" />
        <div className="mt-2 h-3.5 w-44 animate-pulse rounded-sm bg-zinc-100 dark:bg-zinc-800/80" />
        <div className="mt-4 h-12 w-full animate-pulse rounded-md bg-zinc-100 dark:bg-zinc-800/70" />
        <div className="mt-4 flex items-center justify-between border-t border-[#E4E6EC] pt-3.5 dark:border-zinc-800">
          <div className="h-6 w-24 animate-pulse rounded-sm bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-9 w-24 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </div>
    </div>
  );
}

export default function CustomerHome() {
  const { t, lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const [searchParams, setSearchParams] = useSearchParams();
  const activePromoCode = (searchParams.get("promo") || "").trim().toUpperCase();

  const handleClearPromo = () => {
    clearPendingVoucherCode();
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("promo");
        return next;
      },
      { replace: true }
    );
  };

  const {
    selectedLocation,
    setSelectedLocation,
    selectedType,
    setSelectedType,
    selectedSize,
    setSelectedSize,
    searchKeyword,
    setSearchKeyword,
    resetFilters,
    sortBy,
    setSortBy,
    activeSizeTab,
    setActiveSizeTab,
    locations,
    storageTypes,
    sizeFilters,
    sizeGuideTabs,
    filteredUnits,
    loading,
    error,
    refetch,
  } = useHome();

  const [showSizeGuide, setShowSizeGuide] = useState(false);

  const activeSizeGuide = useMemo(
    () =>
      sizeGuideTabs.find((tab) => tab.id === activeSizeTab) ||
      sizeGuideTabs[1] ||
      sizeGuideTabs[0],
    [sizeGuideTabs, activeSizeTab]
  );

  const activeFilterChips = useMemo(() => {
    const chips = [];

    if (searchKeyword.trim()) {
      chips.push({
        key: "search",
        label: `${isVi ? "Từ khóa" : "Search"}: "${searchKeyword.trim()}"`,
        onRemove: () => setSearchKeyword(""),
      });
    }

    if (selectedLocation !== "all") {
      const loc = locations.find((l) => l.id === selectedLocation);
      chips.push({
        key: "location",
        label: `${isVi ? "Cơ sở" : "Facility"}: ${loc ? loc.name || loc.label : selectedLocation}`,
        onRemove: () => setSelectedLocation("all"),
      });
    }

    if (selectedType !== "all") {
      const st = storageTypes.find((t) => t.id === selectedType);
      chips.push({
        key: "type",
        label: `${isVi ? "Loại kho" : "Category"}: ${st ? (isVi ? st.desc : st.label) : selectedType}`,
        onRemove: () => setSelectedType("all"),
      });
    }

    if (selectedSize !== "all") {
      const sz = sizeFilters.find((s) => s.id === selectedSize);
      chips.push({
        key: "size",
        label: `${isVi ? "Kích thước" : "Size"}: ${sz ? (isVi ? sz.labelVi : sz.label) : selectedSize}`,
        onRemove: () => setSelectedSize("all"),
      });
    }

    return chips;
  }, [
    searchKeyword,
    selectedLocation,
    selectedType,
    selectedSize,
    locations,
    storageTypes,
    sizeFilters,
    isVi,
    setSearchKeyword,
    setSelectedLocation,
    setSelectedType,
    setSelectedSize,
  ]);

  const isFiltering = activeFilterChips.length > 0;

  const resolvedErrorText =
    error === "LOAD_ERROR"
      ? isVi
        ? "Không thể tải danh sách ô kho. Vui lòng kiểm tra kết nối và thử lại."
        : "Unable to load available storage units. Please check your connection and try again."
      : error;

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="rent" />

      {/* Full-Width Obsidian Catalog Header Band */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-7 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
                {isVi ? "Danh sách ô kho sẵn sàng" : "Available Storage Units"}
              </h1>

              {!error && (
                <div aria-live="polite" aria-atomic="true">
                  <span className="inline-flex items-center gap-1.5 rounded-sm border border-zinc-700 bg-[#09090B] px-2.5 py-1 font-mono text-xs font-bold text-zinc-100 tabular-nums">
                    <span
                      className="h-2 w-2 rounded-full bg-emerald-400"
                      aria-hidden="true"
                    />
                    {loading
                      ? isVi
                        ? "Đang tải..."
                        : "Syncing..."
                      : isVi
                      ? `${filteredUnits.length} ô kho trống`
                      : `${filteredUnits.length} ${
                          filteredUnits.length === 1 ? "unit" : "units"
                        }`}
                  </span>
                </div>
              )}
            </div>

            <p className="mt-1.5 text-sm text-zinc-300">
              {isVi
                ? "Tìm kiếm, lọc nhanh theo cơ sở, loại bảo quản và diện tích — nhấn vào từng thẻ để đặt kho trực tuyến."
                : "Filter by facility, preservation tier, and size — select any unit to inspect specs and book online."}
            </p>
          </div>

          {/* Secondary Shortcuts: Quick Size Guide + About Three Knight */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSizeGuide((prev) => !prev)}
              aria-expanded={showSizeGuide}
              aria-controls="quick-size-guide"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-zinc-700 bg-[#09090B] px-3.5 text-xs font-semibold text-zinc-100 transition-colors hover:border-[#3B82F6] hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] cursor-pointer"
            >
              <Ruler className="h-3.5 w-3.5 text-[#60A5FA]" aria-hidden="true" />
              <span>{isVi ? "Gợi ý kích thước" : "Size Guide"}</span>
            </button>

            <Link
              to="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-zinc-700 bg-transparent px-3.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-500 hover:bg-zinc-900 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              <Info className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              <span>{isVi ? "Giới thiệu Three Knight" : "About Three Knight"}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        {/* Selected Promo Code Banner (carried from /vouchers) */}
        {activePromoCode && (
          <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A8A] sm:flex-row sm:items-center dark:border-[#3B82F6]/40 dark:bg-[#2563EB]/15 dark:text-[#BFDBFE]">
            <div className="flex items-start gap-2.5 sm:items-center">
              <Tag className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB] sm:mt-0 dark:text-[#60A5FA]" aria-hidden="true" />
              <div>
                <span className="font-semibold">
                  {t("vouchers.selected_banner_title", "Đang chọn mã giảm giá:")}
                </span>{" "}
                <span className="inline-flex items-center rounded-xs border border-[#93C5FD] bg-white px-2 py-0.5 font-mono text-xs font-black tracking-wider text-[#1D4ED8] dark:border-[#3B82F6]/50 dark:bg-[#09090B] dark:text-[#93C5FD]">
                  {activePromoCode}
                </span>
                <p className="mt-0.5 text-[11px] text-[#1E40AF]/85 dark:text-[#BFDBFE]/85">
                  {t(
                    "vouchers.selected_banner_desc",
                    "Chọn một ô kho bên dưới để tự động áp dụng mã ưu đãi này vào báo giá thuê."
                  )}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                to="/vouchers"
                className="inline-flex h-8 items-center rounded-md border border-[#93C5FD] bg-white px-3 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE] dark:border-[#3B82F6]/40 dark:bg-[#121216] dark:text-[#93C5FD] dark:hover:bg-[#1E293B]"
              >
                {t("vouchers.change_voucher", "Đổi mã khác")}
              </Link>
              <button
                type="button"
                onClick={handleClearPromo}
                className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold text-[#1E3A8A] hover:bg-[#DBEAFE] dark:text-[#BFDBFE] dark:hover:bg-[#2563EB]/25 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("vouchers.clear_voucher", "Bỏ chọn")}</span>
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Quick Size Guide Panel */}
        {showSizeGuide && activeSizeGuide && (
          <section
            id="quick-size-guide"
            aria-label={isVi ? "Bảng gợi ý kích thước nhanh" : "Quick size guide"}
            className="rounded-lg border border-[#D4D7DF] bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-[#121216]"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] pb-3 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Box className="h-4 w-4 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                  {isVi ? "Gợi ý chọn kích thước ô kho" : "Quick Storage Size Guide"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSizeGuide(false)}
                aria-label={isVi ? "Đóng bảng gợi ý kích thước" : "Close size guide"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3.5 flex flex-wrap gap-1.5" role="tablist">
              {sizeGuideTabs.map((tab) => {
                const isSelected = tab.id === activeSizeGuide.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveSizeTab(tab.id)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 font-mono text-xs font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                      isSelected
                        ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                        : "border-[#D4D7DF] bg-[#F4F5F8] text-zinc-700 hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <span>{tab.area}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3.5 flex flex-col gap-4 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-[#18181B]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                    {isVi ? activeSizeGuide.titleVi : activeSizeGuide.title}
                  </span>
                  <span className="rounded-xs border border-[#D4D7DF] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-700 tabular-nums dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-300">
                    {activeSizeGuide.dimensions}
                  </span>
                </div>
                <p className="max-w-2xl text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {isVi ? activeSizeGuide.descVi : activeSizeGuide.desc}
                </p>
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {isVi ? "Sức chứa tham khảo: " : "Typical fit: "}
                  <span className="font-medium text-zinc-600 dark:text-zinc-400">
                    {isVi ? activeSizeGuide.capacityVi : activeSizeGuide.capacityEn}
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedSize(activeSizeGuide.id);
                  setShowSizeGuide(false);
                }}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 bastion-chamfer-sm bg-[#18181B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:text-white dark:hover:bg-[#3B82F6] cursor-pointer"
              >
                <span>
                  {isVi
                    ? `Lọc ô kho cỡ ${activeSizeGuide.area}`
                    : `Filter ${activeSizeGuide.area} Units`}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>
        )}

        {/* Command Filter Rail & Quick Category Tabs */}
        <section
          aria-label={isVi ? "Tìm kiếm và lọc ô kho" : "Search and filter storage units"}
          className="space-y-3 rounded-lg border border-[#D4D7DF] bg-white p-4 dark:border-zinc-800 dark:bg-[#121216]"
        >
          {/* Quick Preservation Tier Segmented Strip */}
          {storageTypes.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E4E6EC] pb-3 dark:border-zinc-800">
              {storageTypes.map((st) => {
                const isSelected = selectedType === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedType(st.id)}
                    aria-pressed={isSelected}
                    className={`inline-flex h-8 items-center rounded-md border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB] dark:text-white"
                        : "border-[#D4D7DF] bg-[#F4F5F8] text-zinc-700 hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white"
                    }`}
                  >
                    {isVi ? st.desc : st.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2 lg:grid-cols-12">
            {/* 1. Search Input */}
            <div className="relative sm:col-span-2 lg:col-span-4">
              <label htmlFor="search-units-input" className="sr-only">
                {isVi
                  ? "Tìm ô kho theo mã kho, cơ sở hoặc loại bảo quản"
                  : "Search storage units by code, facility, or category"}
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
                aria-hidden="true"
              />
              <input
                id="search-units-input"
                name="searchUnits"
                type="search"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder={
                  isVi
                    ? "Tìm mã kho (A-101), cơ sở, loại bảo quản..."
                    : "Search unit code (A-101), facility, climate..."
                }
                className="h-10 w-full rounded-lg border border-[#D4D7DF] bg-[#F4F5F8] pl-10 pr-9 text-xs font-medium text-zinc-950 placeholder:text-zinc-500 transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-100 dark:placeholder:text-zinc-400 dark:focus:border-[#3B82F6] dark:focus:bg-[#121216] dark:focus:ring-[#3B82F6]/25"
              />
              {searchKeyword && (
                <button
                  type="button"
                  onClick={() => setSearchKeyword("")}
                  aria-label={isVi ? "Xóa từ khóa tìm kiếm" : "Clear search"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* 2. Facility */}
            <div className="lg:col-span-2">
              <CustomSelect
                id="filter-facility"
                ariaLabel={isVi ? "Lọc theo cơ sở kho" : "Filter by facility"}
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
              >
                <option value="all">{isVi ? "Tất cả cơ sở" : "All Facilities"}</option>
                {locations
                  .filter((l) => l.id !== "all")
                  .map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name || loc.label}
                    </option>
                  ))}
              </CustomSelect>
            </div>

            {/* 3. Preservation Category (Deduplicated) */}
            <div className="lg:col-span-2">
              <CustomSelect
                id="filter-category"
                ariaLabel={isVi ? "Lọc theo loại bảo quản" : "Filter by preservation category"}
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
              >
                {storageTypes.map((st) => (
                  <option key={st.id} value={st.id}>
                    {isVi ? st.desc : st.label}
                  </option>
                ))}
              </CustomSelect>
            </div>

            {/* 4. Size Filter */}
            <div className="lg:col-span-2">
              <CustomSelect
                id="filter-size"
                ariaLabel={isVi ? "Lọc theo kích thước" : "Filter by size"}
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
              >
                {sizeFilters.map((sz) => (
                  <option key={sz.id} value={sz.id}>
                    {isVi ? sz.labelVi : sz.label}
                  </option>
                ))}
              </CustomSelect>
            </div>

            {/* 5. Sort */}
            <div className="sm:col-span-2 lg:col-span-2">
              <CustomSelect
                id="filter-sort"
                ariaLabel={isVi ? "Sắp xếp danh sách ô kho" : "Sort storage units"}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="recommended">{isVi ? "Đề xuất tốt nhất" : "Recommended"}</option>
                <option value="price-asc">{isVi ? "Giá: Thấp → Cao" : "Price: Low → High"}</option>
                <option value="price-desc">{isVi ? "Giá: Cao → Thấp" : "Price: High → Low"}</option>
                <option value="size">{isVi ? "Diện tích: Lớn nhất" : "Area: Largest"}</option>
              </CustomSelect>
            </div>
          </div>

          {/* Removable Active Filter Chips */}
          {isFiltering && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E6EC] pt-3 dark:border-zinc-800">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeFilterChips.map((chip) => (
                  <span
                    key={chip.key}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-xs font-medium text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/15 dark:text-[#93C5FD]"
                  >
                    <span>{chip.label}</span>
                    <button
                      type="button"
                      onClick={chip.onRemove}
                      aria-label={`${isVi ? "Gỡ bộ lọc" : "Remove filter"} ${chip.label}`}
                      className="rounded-xs p-0.5 text-[#1D4ED8] transition-colors hover:bg-[#BFDBFE]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#93C5FD] dark:hover:bg-[#2563EB]/30 cursor-pointer"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>

              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isVi ? "Đặt lại tất cả" : "Reset all"}</span>
              </button>
            </div>
          )}
        </section>

        {/* Error Recovery Banner */}
        {error && (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3.5 text-xs text-red-800 sm:flex-row sm:items-center dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200"
          >
            <div className="flex items-center gap-2.5 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
              <span>{resolvedErrorText}</span>
            </div>
            <button
              type="button"
              onClick={refetch}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md bg-[#18181B] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isVi ? "Thử lại" : "Try Again"}</span>
            </button>
          </div>
        )}

        {/* Responsive Storage Unit Grid (1–4 Columns) */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <UnitCardSkeleton key={idx} />
            ))}
          </div>
        ) : !error && filteredUnits.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#B9BECB] bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-[#121216]">
            <div className="flex h-12 w-12 items-center justify-center bastion-chamfer-sm bg-[#18181B] text-[#F4F4F5] dark:bg-[#27272A] dark:text-[#3B82F6]">
              <Search className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-base font-bold text-zinc-950 dark:text-white">
              {isVi ? "Không tìm thấy ô kho phù hợp" : "No matching storage units found"}
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {isVi
                ? "Thử chọn cơ sở khác, mở rộng kích thước hoặc đặt lại bộ lọc để xem toàn bộ danh sách ô kho đang trống."
                : "Try selecting another facility, widening your size filter, or resetting filters to browse all available units."}
            </p>
            {isFiltering && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 inline-flex h-10 items-center gap-2 bastion-chamfer-sm bg-[#18181B] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:text-white dark:hover:bg-[#3B82F6] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isVi ? "Xem tất cả ô kho" : "View All Units"}</span>
              </button>
            )}
          </div>
        ) : !error ? (
          <section
            aria-label={isVi ? "Lưới danh sách ô kho khả dụng" : "Available storage units grid"}
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {filteredUnits.map((unit, index) => (
              <StorageUnitCard
                key={unit.id ?? `${unit.facilityId}-${unit.unitCode}-${index}`}
                unit={unit}
                index={index}
                isVi={isVi}
                formatCurrency={formatCurrency}
                promoCode={activePromoCode}
              />
            ))}
          </section>
        ) : null}
      </main>

      <Footer />
    </div>
  );
}
