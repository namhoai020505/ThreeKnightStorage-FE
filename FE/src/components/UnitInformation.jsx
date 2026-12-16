import { useLanguage } from "../context/LanguageContext";
import {
  formatCalendarDuration,
  formatPlainDate,
  formatTimestamp,
} from "../utils/rentalTimelineUtils";

function formatStorageCategory(rawName, isVi = true) {
  if (!rawName) return isVi ? "Kho hàng khô tiêu chuẩn" : "Standard Dry Storage";
  const text = String(rawName).trim();
  const lower = text.toLowerCase();

  let sizeVi = "";
  let sizeEn = "";
  if (/\b(extra\s*large|xl)\b/i.test(lower)) {
    sizeVi = "Cực lớn";
    sizeEn = "Extra Large";
  } else if (/\blarge\b/i.test(lower)) {
    sizeVi = "Lớn";
    sizeEn = "Large";
  } else if (/\bmedium\b/i.test(lower)) {
    sizeVi = "Trung bình";
    sizeEn = "Medium";
  } else if (/\bsmall\b/i.test(lower)) {
    sizeVi = "Nhỏ";
    sizeEn = "Small";
  } else if (/\bmini\b/i.test(lower)) {
    sizeVi = "Mini";
    sizeEn = "Mini";
  }

  let baseVi = "";
  let baseEn = "";
  if (lower.includes("seafood") || lower.includes("freeze") || lower.includes("cold") || lower.includes("đông lạnh") || lower.includes("hải sản")) {
    baseVi = "Kho đông lạnh / Hải sản";
    baseEn = "Cold / Seafood Storage";
  } else if (lower.includes("warm") || lower.includes("heated") || lower.includes("sưởi")) {
    baseVi = "Kho sưởi ấm";
    baseEn = "Heated Storage";
  } else if (lower.includes("climate") || lower.includes("temperature") || lower.includes("nhiệt độ") || lower.includes("điều hòa")) {
    baseVi = "Kho kiểm soát nhiệt độ";
    baseEn = "Climate-Controlled Storage";
  } else if (lower.includes("locker") || lower.includes("tủ khóa")) {
    baseVi = "Tủ khóa thông minh";
    baseEn = "Smart Locker";
  } else if (lower.includes("dry") || lower.includes("standard") || lower.includes("hàng khô") || lower.includes("tiêu chuẩn")) {
    baseVi = "Kho hàng khô tiêu chuẩn";
    baseEn = "Standard Dry Storage";
  }

  if (baseVi) {
    if (isVi) return sizeVi ? `${baseVi} (${sizeVi})` : baseVi;
    return sizeEn ? `${baseEn} (${sizeEn})` : baseEn;
  }

  return (
    text
      .replace(/\s*-\s*(Mini|Small|Medium|Large|Extra Large|XL|\d+(\.\d+)?\s*m²).*/i, "")
      .replace(/\s*\d+(\.\d+)?\s*(m2|m²)/gi, "")
      .trim() || text
  );
}

function formatLocationLabel(floorLabel, zoneLabel, isVi = true) {
  const parts = [];
  if (floorLabel) {
    const cleanFloor = String(floorLabel).replace(/^(tầng|floor)\s*/i, "").trim();
    parts.push(isVi ? `Tầng ${cleanFloor}` : `Floor ${cleanFloor}`);
  }
  if (zoneLabel) {
    const cleanZone = String(zoneLabel).replace(/^(dãy|khu|zone)\s*/i, "").trim();
    parts.push(isVi ? `Dãy ${cleanZone}` : `Zone ${cleanZone}`);
  }
  return parts.join(" · ");
}

function getStatusPillStyle(status) {
  const s = String(status || "").toLowerCase();
  if (s === "overdue" || s === "defaulted" || s === "delinquent") {
    return "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] dark:border-red-800 dark:bg-red-950/60 dark:text-[#FDA4AF]";
  }
  if (s === "expiring_soon" || s === "move_out_scheduled" || s === "checkout_pending") {
    return "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] dark:border-amber-800 dark:bg-amber-950/60 dark:text-[#FCD34D]";
  }
  if (s === "terminated" || s === "completed" || s === "ended") {
    return "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#6EE7B7]";
  }
  return "border-[#C7D2FE] bg-[#EEF2FF] text-[#4338CA] dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-[#A5B4FC]";
}

export default function UnitInformation({
  rental,
  embedded = false,
  showTimelineSummary = true,
  className = "",
}) {
  const { lang, formatCurrency, translateStatus } = useLanguage();
  if (!rental) return null;

  const isVi = lang === "vi";
  const label = (vi, en) => (isVi ? vi : en);
  const missing = "—";
  const amount = (value) =>
    value !== null && value !== undefined && Number.isFinite(Number(value))
      ? formatCurrency(value)
      : missing;
  const measurement = (value, suffix) =>
    value !== null && value !== undefined && Number.isFinite(Number(value))
      ? `${new Intl.NumberFormat(isVi ? "vi-VN" : "en-US").format(Number(value))} ${suffix}`
      : missing;

  const locationText = formatLocationLabel(rental.floorLabel, rental.zoneLabel, isVi);
  const address = [rental.facilityAddress, rental.facilityCity].filter(Boolean).join(", ");
  const category = formatStorageCategory(
    rental.categoryName || rental.storageCategory || rental.unitTypeName,
    isVi
  );
  const dimensions = rental.dimensions
    ? rental.dimensions.replace(/\s*x\s*/gi, " × ")
    : rental.lengthM && rental.widthM
      ? `${rental.lengthM}m × ${rental.widthM}m × ${rental.heightM || 2.5}m`
      : missing;

  const areaText = measurement(rental.areaM2, "m²");
  const volumeValue = rental.volumeM3 || (rental.areaM2 ? Number(rental.areaM2) * 2.5 : null);
  const volumeText = measurement(volumeValue, "m³");

  const tz = rental.facility?.timezone || rental.timezone;
  const startText = formatPlainDate(rental.startDate, isVi, tz);
  const endText = formatPlainDate(rental.endDate, isVi, tz);
  const termLength = formatCalendarDuration(rental.startDate, rental.endDate, isVi);
  const hasDateRange = Boolean(rental.startDate && rental.endDate);

  const createdOrSigned = rental.createdAt || rental.reservationCreatedAt || rental.signedAt;
  const createdDisplay = createdOrSigned ? formatTimestamp(createdOrSigned, isVi, { timeZone: tz }) : missing;
  const checkedInDisplay = rental.checkedInAt
    ? formatTimestamp(rental.checkedInAt, isVi, { timeZone: tz })
    : label("Chưa nhận kho", "Not checked in");

  const containerClass = embedded
    ? `space-y-4 ${className}`
    : `rounded-lg border border-[#D4D7DF] bg-white p-5 dark:border-zinc-800 dark:bg-[#121216] space-y-4 ${className}`;

  return (
    <section aria-label={label("Thông tin chi tiết ô kho", "Unit Details")} className={containerClass}>
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] pb-3.5 dark:border-zinc-800">
          <h2 className="flex items-center gap-2 font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
            <span aria-hidden="true" className="material-symbols-outlined text-lg text-[#2563EB] dark:text-[#3B82F6]">
              warehouse
            </span>
            {label("Thông tin chi tiết ô kho", "Unit Details")}
          </h2>
          {rental.unitCode && (
            <span className="rounded-sm bg-[#EFF6FF] px-2.5 py-0.5 font-mono text-xs font-bold text-[#1D4ED8] tabular-nums dark:bg-[#2563EB]/15 dark:text-[#93C5FD] border border-[#BFDBFE] dark:border-[#3B82F6]/35">
              {rental.unitCode}
            </span>
          )}
        </div>
      )}

      {/* 1. Facility & Location Context Strip */}
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-[#E4E6EC] bg-[#F4F5F8] p-3.5 dark:border-zinc-800 dark:bg-[#18181B]">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-zinc-950 dark:text-zinc-100">
            <span aria-hidden="true" className="material-symbols-outlined text-[16px] text-[#2563EB] dark:text-[#60A5FA] shrink-0">
              location_on
            </span>
            <span className="break-words">{rental.facilityName || missing}</span>
          </div>
          <p className="pl-6 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            {address || label("Chưa có địa chỉ cơ sở", "Facility address unavailable")}
          </p>
        </div>

        {locationText && (
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#D4D7DF] bg-white px-2.5 py-1 text-[11px] font-bold text-zinc-800 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-200 whitespace-nowrap">
            <span aria-hidden="true" className="material-symbols-outlined text-[14px] text-[#2563EB] dark:text-[#60A5FA]">
              layers
            </span>
            {locationText}
          </span>
        )}
      </div>

      {/* 2. Physical Unit Specifications (Clear 2-Column Tiles, Zero Truncation) */}
      <div className="space-y-2.5">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {label("Thông số vật lý ô kho", "Physical Unit Specs")}
        </h3>
        <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-md border border-[#E4E6EC] bg-white p-3 dark:border-zinc-800 dark:bg-[#18181B]/60">
            <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {label("Mã ô kho & Vị trí", "Unit Code & Location")}
            </dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2 text-xs font-bold text-zinc-950 dark:text-zinc-100">
              <span className="font-mono tabular-nums text-[#1D4ED8] dark:text-[#93C5FD]">
                {rental.unitCode || missing}
              </span>
              {locationText && (
                <>
                  <span className="text-zinc-300 dark:text-zinc-700">•</span>
                  <span>{locationText}</span>
                </>
              )}
            </dd>
          </div>

          <div className="rounded-md border border-[#E4E6EC] bg-white p-3 dark:border-zinc-800 dark:bg-[#18181B]/60">
            <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {label("Loại hình lưu trữ", "Storage Category")}
            </dt>
            <dd className="mt-1 text-xs font-bold text-zinc-950 dark:text-zinc-100 break-words">
              {category}
            </dd>
          </div>

          <div className="rounded-md border border-[#E4E6EC] bg-white p-3 dark:border-zinc-800 dark:bg-[#18181B]/60">
            <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {label("Diện tích & Thể tích lưu trữ", "Floor Area & Volume")}
            </dt>
            <dd className="mt-1 font-mono text-xs font-bold tabular-nums text-zinc-950 dark:text-zinc-100">
              {areaText} <span className="font-sans font-normal text-zinc-400">•</span> {volumeText}
            </dd>
          </div>

          <div className="rounded-md border border-[#E4E6EC] bg-white p-3 dark:border-zinc-800 dark:bg-[#18181B]/60">
            <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {label("Kích thước (Dài × Rộng × Cao)", "Dimensions (L × W × H)")}
            </dt>
            <dd className="mt-1 font-mono text-xs font-bold tabular-nums text-zinc-950 dark:text-zinc-100">
              {dimensions}
            </dd>
          </div>
        </dl>
      </div>

      {/* 3. Agreement & Financial Terms (Full-Width Readable Date Range + Pricing) */}
      <div className="space-y-2.5">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          {label("Hợp đồng & Chi phí thuê", "Agreement & Pricing")}
        </h3>

        <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-md border border-[#E4E6EC] bg-white p-3 dark:border-zinc-800 dark:bg-[#18181B]/60">
            <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {label("Số hợp đồng", "Agreement No.")}
            </dt>
            <dd className="mt-1 font-mono text-xs font-bold tabular-nums text-zinc-950 dark:text-zinc-100 break-all">
              {rental.agreementNo || missing}
            </dd>
          </div>

          <div className="rounded-md border border-[#E4E6EC] bg-white p-3 dark:border-zinc-800 dark:bg-[#18181B]/60">
            <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {label("Trạng thái hợp đồng", "Contract Status")}
            </dt>
            <dd className="mt-1">
              {rental.status ? (
                <span className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-bold ${getStatusPillStyle(rental.status)}`}>
                  {translateStatus(rental.status)}
                </span>
              ) : (
                <span className="text-xs font-bold text-zinc-950 dark:text-zinc-100">{missing}</span>
              )}
            </dd>
          </div>

          {/* Full-width contract term cell so dates NEVER truncate */}
          <div className="sm:col-span-2 rounded-md border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3 dark:border-[#3B82F6]/30 dark:bg-[#2563EB]/10">
            <dt className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-[#1E3A8A] dark:text-[#93C5FD]">
              <span>{label("Thời hạn hiệu lực hợp đồng", "Contract Effective Term")}</span>
              {termLength !== missing && (
                <span className="rounded-sm border border-[#BFDBFE] bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#1D4ED8] tabular-nums dark:border-[#3B82F6]/35 dark:bg-[#121216] dark:text-[#93C5FD]">
                  {termLength}
                </span>
              )}
            </dt>
            <dd className="mt-1.5 font-mono text-sm font-extrabold tabular-nums text-zinc-950 dark:text-white">
              {hasDateRange ? (
                <span className="inline-flex flex-wrap items-center gap-2">
                  <time dateTime={rental.startDate}>{startText}</time>
                  <span className="text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true">→</span>
                  <time dateTime={rental.endDate}>{endText}</time>
                </span>
              ) : (
                missing
              )}
            </dd>
          </div>

          <div className="rounded-md border border-[#E4E6EC] bg-white p-3 dark:border-zinc-800 dark:bg-[#18181B]/60">
            <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {label("Giá thuê định kỳ / tháng", "Monthly Rental Rate")}
            </dt>
            <dd className="mt-1 font-mono text-sm font-extrabold tabular-nums text-zinc-950 dark:text-zinc-100">
              {amount(rental.monthlyRate)}
            </dd>
          </div>

          <div className="rounded-md border border-[#E4E6EC] bg-white p-3 dark:border-zinc-800 dark:bg-[#18181B]/60">
            <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              {label("Số dư tiền cọc (hoàn lại)", "Refundable Deposit Balance")}
            </dt>
            <dd className="mt-1 font-mono text-sm font-extrabold tabular-nums text-[#059669] dark:text-[#6EE7B7]">
              {amount(rental.depositBalance)}
            </dd>
          </div>

          {showTimelineSummary && (
            <>
              {createdOrSigned && (
                <div className="rounded-md border border-[#E4E6EC] bg-white p-3 dark:border-zinc-800 dark:bg-[#18181B]/60">
                  <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {label("Ngày tạo / ký hợp đồng", "Created / Signed At")}
                  </dt>
                  <dd className="mt-1 font-mono text-xs font-bold tabular-nums text-zinc-950 dark:text-zinc-100">
                    <time dateTime={createdOrSigned}>{createdDisplay}</time>
                  </dd>
                </div>
              )}

              <div className="rounded-md border border-[#E4E6EC] bg-white p-3 dark:border-zinc-800 dark:bg-[#18181B]/60">
                <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {label("Thời điểm nhận kho", "Checked-In At")}
                </dt>
                <dd className="mt-1 font-mono text-xs font-bold tabular-nums text-zinc-950 dark:text-zinc-100">
                  {rental.checkedInAt ? <time dateTime={rental.checkedInAt}>{checkedInDisplay}</time> : checkedInDisplay}
                </dd>
              </div>
            </>
          )}
        </dl>
      </div>

      {rental.hasOverdueDebt && (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800 dark:bg-amber-950/35 dark:border-amber-800 dark:text-amber-200">
          {label(
            "Hợp đồng có khoản nợ quá hạn cần thanh toán. Xem chi tiết tại Hóa đơn & Thanh toán.",
            "This agreement has overdue charges. View Invoices & Payments for details."
          )}
        </p>
      )}
    </section>
  );
}
