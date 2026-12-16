export const DEFAULT_FACILITY_TIMEZONE = "Asia/Ho_Chi_Minh";

const PLAIN_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

function pad2(n) {
  return String(n).padStart(2, "0");
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isValidYmd(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

function getNativeTemporal() {
  return typeof globalThis !== "undefined" && globalThis.Temporal ? globalThis.Temporal : null;
}

/**
 * Resolves a calendar date (DateOnly string "YYYY-MM-DD", ISO timestamp, or Date)
 * into location-agnostic { year, month, day, iso } parts without UTC-midnight drift.
 */
export function parsePlainDateParts(value, timeZone = DEFAULT_FACILITY_TIMEZONE) {
  if (!value) return null;

  if (typeof value === "string") {
    const trimmed = value.trim();
    const match = PLAIN_DATE_RE.exec(trimmed);
    if (match) {
      const TemporalApi = getNativeTemporal();
      if (TemporalApi?.PlainDate) {
        try {
          const pd = TemporalApi.PlainDate.from(trimmed);
          return { year: pd.year, month: pd.month, day: pd.day, iso: pd.toString() };
        } catch {
          return null;
        }
      }
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      if (!isValidYmd(year, month, day)) return null;
      return { year, month, day, iso: `${year}-${pad2(month)}-${pad2(day)}` };
    }
  }

  const TemporalApi = getNativeTemporal();
  if (TemporalApi?.Instant) {
    try {
      const instant =
        value instanceof Date
          ? TemporalApi.Instant.fromEpochMilliseconds(value.getTime())
          : TemporalApi.Instant.from(String(value));
      const pd = instant.toZonedDateTimeISO(timeZone).toPlainDate();
      return { year: pd.year, month: pd.month, day: pd.day, iso: pd.toString() };
    } catch {
      // Fall through to legacy Date projection below
    }
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  try {
    const iso = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
    const match = PLAIN_DATE_RE.exec(iso);
    if (match) {
      return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
        iso,
      };
    }
  } catch {
    // Invalid timeZone fallback
  }

  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  return { year, month, day, iso: `${year}-${pad2(month)}-${pad2(day)}` };
}

/**
 * Returns today's calendar date in the explicit facility IANA time zone.
 */
export function getTodayPlainDate(timeZone = DEFAULT_FACILITY_TIMEZONE, now = null) {
  if (now == null) {
    const TemporalApi = getNativeTemporal();
    if (TemporalApi?.Now?.plainDateISO) {
      try {
        const pd = TemporalApi.Now.plainDateISO(timeZone);
        return { year: pd.year, month: pd.month, day: pd.day, iso: pd.toString() };
      } catch {
        // Fallback below
      }
    }
  }
  return parsePlainDateParts(now instanceof Date ? now : now != null ? new Date(now) : new Date(), timeZone);
}

/**
 * Adds calendar months to a PlainDate with overflow: "constrain" semantics
 * (e.g., Jan 31 + 1 month -> Feb 28 / Feb 29).
 */
export function addCalendarMonths(dateValue, months, timeZone = DEFAULT_FACILITY_TIMEZONE) {
  const parts = parsePlainDateParts(dateValue, timeZone);
  const delta = Number(months);
  if (!parts || !Number.isFinite(delta)) return null;

  const TemporalApi = getNativeTemporal();
  if (TemporalApi?.PlainDate) {
    try {
      return TemporalApi.PlainDate.from(parts.iso)
        .add({ months: Math.trunc(delta) }, { overflow: "constrain" })
        .toString();
    } catch {
      // Fallback below
    }
  }

  const totalMonths = parts.year * 12 + (parts.month - 1) + Math.trunc(delta);
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12 + 1;
  const clampedDay = Math.min(parts.day, daysInMonth(targetYear, targetMonth));
  return `${targetYear}-${pad2(targetMonth)}-${pad2(clampedDay)}`;
}

/**
 * Computes exact calendar day and balanced month+day differentials between two calendar dates.
 */
export function diffPlainDates(startValue, endValue, timeZone = DEFAULT_FACILITY_TIMEZONE) {
  const start = parsePlainDateParts(startValue, timeZone);
  const end = parsePlainDateParts(endValue, timeZone);
  if (!start || !end) return null;

  const TemporalApi = getNativeTemporal();
  if (TemporalApi?.PlainDate) {
    try {
      const s = TemporalApi.PlainDate.from(start.iso);
      const e = TemporalApi.PlainDate.from(end.iso);
      const dayDur = s.until(e, { largestUnit: "day" });
      const monthDur = s.until(e, { largestUnit: "month" });
      return {
        totalDays: dayDur.days,
        months: Math.abs(monthDur.months),
        days: Math.abs(monthDur.days),
        sign: dayDur.sign,
      };
    } catch {
      // Fallback below
    }
  }

  const startUtc = Date.UTC(start.year, start.month - 1, start.day);
  const endUtc = Date.UTC(end.year, end.month - 1, end.day);
  const totalDays = Math.round((endUtc - startUtc) / MS_PER_DAY);
  const sign = totalDays === 0 ? 0 : totalDays > 0 ? 1 : -1;

  const [earlier, later] = sign >= 0 ? [start, end] : [end, start];
  let months = (later.year - earlier.year) * 12 + (later.month - earlier.month);
  let anchorIso = addCalendarMonths(earlier.iso, months, timeZone);
  let anchor = parsePlainDateParts(anchorIso, timeZone);

  if (anchor && Date.UTC(anchor.year, anchor.month - 1, anchor.day) > Date.UTC(later.year, later.month - 1, later.day)) {
    months -= 1;
    anchorIso = addCalendarMonths(earlier.iso, months, timeZone);
    anchor = parsePlainDateParts(anchorIso, timeZone);
  }

  const anchorUtc = anchor ? Date.UTC(anchor.year, anchor.month - 1, anchor.day) : startUtc;
  const laterUtc = Date.UTC(later.year, later.month - 1, later.day);
  const remDays = Math.max(0, Math.round((laterUtc - anchorUtc) / MS_PER_DAY));

  return {
    totalDays,
    months: Math.max(0, months),
    days: remDays,
    sign,
  };
}

/**
 * Formats a calendar date without viewer-timezone shift (dd/MM/yyyy for VI, MM/dd/yyyy for EN).
 */
export function formatPlainDate(value, isVi = true, timeZone = DEFAULT_FACILITY_TIMEZONE) {
  const parts = parsePlainDateParts(value, timeZone);
  if (!parts) return "—";

  const locale = isVi ? "vi-VN" : "en-US";
  const TemporalApi = getNativeTemporal();
  if (TemporalApi?.PlainDate) {
    try {
      return TemporalApi.PlainDate.from(parts.iso).toLocaleString(locale, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      // Fallback below
    }
  }

  // Noon UTC ensures no DST/offset drift when formatting calendar dates.
  const utcNoon = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12, 0, 0));
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(utcNoon);
}

/**
 * Formats an instant timestamp (DateTimeOffset) in an explicit IANA time zone.
 */
export function formatTimestamp(
  value,
  isVi = true,
  { includeSeconds = false, timeZone = DEFAULT_FACILITY_TIMEZONE } = {}
) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const locale = isVi ? "vi-VN" : "en-US";
  const timeOpts = {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone,
  };
  if (includeSeconds) timeOpts.second = "2-digit";

  const timeStr = new Intl.DateTimeFormat(locale, timeOpts).format(date);
  const dateStr = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone,
  }).format(date);
  return `${timeStr} · ${dateStr}`;
}

function formatDurationParts(durationObj, isVi = true) {
  const locale = isVi ? "vi-VN" : "en-US";
  if (typeof Intl !== "undefined" && typeof Intl.DurationFormat === "function") {
    try {
      const formatted = new Intl.DurationFormat(locale, { style: "long" }).format(durationObj);
      if (formatted) return formatted;
    } catch {
      // Fallback below
    }
  }

  const pieces = [];
  if (durationObj.years) {
    pieces.push(isVi ? `${durationObj.years} năm` : `${durationObj.years} ${durationObj.years === 1 ? "year" : "years"}`);
  }
  if (durationObj.months) {
    pieces.push(isVi ? `${durationObj.months} tháng` : `${durationObj.months} ${durationObj.months === 1 ? "month" : "months"}`);
  }
  if (durationObj.days) {
    pieces.push(isVi ? `${durationObj.days} ngày` : `${durationObj.days} ${durationObj.days === 1 ? "day" : "days"}`);
  }
  return pieces.join(isVi ? " " : ", ");
}

/**
 * Formats a contract lease term between startDate and endDate in localized human-readable form
 * (e.g., "3 tháng (90 ngày)" or "1 tháng 5 ngày (36 ngày)").
 */
export function formatCalendarDuration(startValue, endValue, isVi = true, { includeTotalDays = true } = {}) {
  const diff = diffPlainDates(startValue, endValue);
  if (!diff || diff.totalDays <= 0) return "—";

  const years = Math.floor(diff.months / 12);
  const remMonths = diff.months % 12;
  const durationObj = {};
  if (years > 0) durationObj.years = years;
  if (remMonths > 0) durationObj.months = remMonths;
  if (diff.days > 0 || (years === 0 && remMonths === 0)) durationObj.days = diff.days;

  const primary = formatDurationParts(durationObj, isVi);
  if (!includeTotalDays || (years === 0 && remMonths === 0)) {
    return primary;
  }

  const totalDaysLabel = isVi
    ? `${diff.totalDays} ngày`
    : `${diff.totalDays} ${diff.totalDays === 1 ? "day" : "days"}`;
  return `${primary} (${totalDaysLabel})`;
}

/**
 * Evaluates contract progress & remaining/overdue day status relative to facility local today.
 */
export function getRentalTermStatus({
  startDate,
  endDate,
  actualEndDate = null,
  status = "",
  timeZone = DEFAULT_FACILITY_TIMEZONE,
  now = null,
} = {}) {
  const start = parsePlainDateParts(startDate, timeZone);
  const end = parsePlainDateParts(endDate, timeZone);
  const today = getTodayPlainDate(timeZone, now);
  const rawStatus = String(status || "").toLowerCase();

  const isEnded =
    rawStatus === "terminated" ||
    rawStatus === "completed" ||
    rawStatus === "ended" ||
    rawStatus === "cancelled";

  if (!start || !end || !today) {
    return {
      phase: isEnded ? "ended" : "unknown",
      totalDays: null,
      elapsedDays: null,
      remainingDays: null,
      daysUntilStart: null,
      overdueDays: 0,
      progressPercent: isEnded ? 100 : 0,
    };
  }

  const totalDiff = diffPlainDates(start.iso, end.iso, timeZone);
  const totalDays = Math.max(1, totalDiff?.totalDays ?? 0);

  const effectiveToday = isEnded && actualEndDate ? parsePlainDateParts(actualEndDate, timeZone) || today : today;
  const fromStart = diffPlainDates(start.iso, effectiveToday.iso, timeZone)?.totalDays ?? 0;
  const untilEnd = diffPlainDates(effectiveToday.iso, end.iso, timeZone)?.totalDays ?? 0;

  if (isEnded) {
    return {
      phase: rawStatus === "cancelled" ? "cancelled" : "ended",
      totalDays,
      elapsedDays: Math.max(0, fromStart),
      remainingDays: 0,
      daysUntilStart: 0,
      overdueDays: 0,
      progressPercent: 100,
    };
  }

  if (fromStart < 0) {
    return {
      phase: "upcoming",
      totalDays,
      elapsedDays: 0,
      remainingDays: totalDays,
      daysUntilStart: Math.abs(fromStart),
      overdueDays: 0,
      progressPercent: 0,
    };
  }

  const isOverdue =
    rawStatus === "overdue" || rawStatus === "defaulted" || rawStatus === "delinquent" || untilEnd < 0;

  if (isOverdue) {
    return {
      phase: "overdue",
      totalDays,
      elapsedDays: fromStart,
      remainingDays: untilEnd,
      daysUntilStart: 0,
      overdueDays: Math.max(0, -untilEnd),
      progressPercent: 100,
    };
  }

  const progressPercent = Math.min(100, Math.max(0, Math.round((fromStart / totalDays) * 100)));

  if (untilEnd === 0) {
    return {
      phase: "due_today",
      totalDays,
      elapsedDays: totalDays,
      remainingDays: 0,
      daysUntilStart: 0,
      overdueDays: 0,
      progressPercent: 100,
    };
  }

  if (untilEnd <= 7) {
    return {
      phase: "expiring_soon",
      totalDays,
      elapsedDays: fromStart,
      remainingDays: untilEnd,
      daysUntilStart: 0,
      overdueDays: 0,
      progressPercent,
    };
  }

  return {
    phase: "active",
    totalDays,
    elapsedDays: fromStart,
    remainingDays: untilEnd,
    daysUntilStart: 0,
    overdueDays: 0,
    progressPercent,
  };
}

export function formatTermBadgeText(termStatus, isVi = true) {
  if (!termStatus) return "";
  const dayWord = (n) => (isVi ? `${n} ngày` : `${n} ${n === 1 ? "day" : "days"}`);

  switch (termStatus.phase) {
    case "ended":
      return isVi ? "Đã hoàn tất / Thanh lý" : "Completed / Settled";
    case "cancelled":
      return isVi ? "Đã hủy" : "Cancelled";
    case "upcoming":
      return isVi
        ? `Bắt đầu sau ${dayWord(termStatus.daysUntilStart)}`
        : `Starts in ${dayWord(termStatus.daysUntilStart)}`;
    case "overdue":
      return termStatus.overdueDays > 0
        ? isVi
          ? `Quá hạn ${dayWord(termStatus.overdueDays)}`
          : `Overdue by ${dayWord(termStatus.overdueDays)}`
        : isVi
          ? "Đang quá hạn thanh toán"
          : "Payment Overdue";
    case "due_today":
      return isVi ? "Hết hạn hôm nay" : "Expires Today";
    case "expiring_soon":
      return isVi
        ? `Sắp hết hạn · Còn ${dayWord(termStatus.remainingDays)}`
        : `Expiring soon · ${dayWord(termStatus.remainingDays)} left`;
    case "active":
      return isVi
        ? `Còn ${dayWord(termStatus.remainingDays)}`
        : `${dayWord(termStatus.remainingDays)} remaining`;
    default:
      return "";
  }
}

function findNextOpenInvoice(invoices) {
  if (!Array.isArray(invoices) || invoices.length === 0) return null;
  const openOnes = invoices.filter((inv) => {
    const s = String(inv?.status || "").toLowerCase();
    return s === "open" || s === "overdue" || s === "partially_paid" || s === "unpaid" || s === "pending";
  });
  if (openOnes.length === 0) return null;
  return [...openOnes].sort((a, b) => String(a.dueDate || "").localeCompare(String(b.dueDate || "")))[0];
}

function findEarliestInvoice(invoices) {
  if (!Array.isArray(invoices) || invoices.length === 0) return null;
  return [...invoices]
    .filter((inv) => inv?.issueDate)
    .sort((a, b) => String(a.issueDate).localeCompare(String(b.issueDate)))[0] || null;
}

/**
 * Builds a complete, normalized timeline model from any rental agreement or reservation object.
 */
export function buildRentalTimelineModel(
  source,
  {
    isVi = true,
    mode = "agreement",
    includeSeconds = false,
    timeZone = DEFAULT_FACILITY_TIMEZONE,
    now = null,
  } = {}
) {
  if (!source) {
    return { termSummary: null, milestones: [], timeZone };
  }

  const resolvedTz = source.facility?.timezone || source.timezone || timeZone || DEFAULT_FACILITY_TIMEZONE;
  const startIso = parsePlainDateParts(source.startDate, resolvedTz)?.iso || null;
  const endIso = parsePlainDateParts(source.endDate, resolvedTz)?.iso || null;
  const actualEndIso = parsePlainDateParts(source.actualEndDate, resolvedTz)?.iso || null;
  const durationLabel = formatCalendarDuration(startIso, endIso, isVi);

  const termStatus = getRentalTermStatus({
    startDate: startIso,
    endDate: endIso,
    actualEndDate: actualEndIso,
    status: source.status,
    timeZone: resolvedTz,
    now,
  });

  const termSummary = {
    startDateIso: startIso,
    endDateIso: endIso,
    startDateLabel: formatPlainDate(startIso, isVi, resolvedTz),
    endDateLabel: formatPlainDate(endIso, isVi, resolvedTz),
    durationLabel,
    badgeLabel: formatTermBadgeText(termStatus, isVi),
    termStatus,
  };

  const milestones = [];

  if (mode === "reservation") {
    milestones.push({
      id: "createdAt",
      icon: "edit_calendar",
      labelKey: "timeline.reservation_created_at",
      label: isVi ? "Ngày tạo đơn đặt chỗ" : "Reservation Created",
      value: formatTimestamp(source.createdAt, isVi, { includeSeconds, timeZone: resolvedTz }),
      dateTime: source.createdAt || undefined,
      tone: "neutral",
      recorded: Boolean(source.createdAt),
    });

    if (source.holdUntil) {
      const holdExpired = !source.confirmedAt && !source.cancelledAt && new Date(source.holdUntil).getTime() <= (now ? new Date(now).getTime() : Date.now());
      milestones.push({
        id: "holdUntil",
        icon: "hourglass_bottom",
        labelKey: "timeline.hold_until",
        label: isVi ? "Hạn giữ chỗ thanh toán" : "Payment Hold Expiry",
        value: formatTimestamp(source.holdUntil, isVi, { includeSeconds, timeZone: resolvedTz }),
        subtext: holdExpired
          ? isVi
            ? "Đã quá hạn giữ chỗ"
            : "Hold window elapsed"
          : source.confirmedAt
            ? isVi
              ? "Đã thanh toán đúng hạn"
              : "Paid within hold window"
            : isVi
              ? "Hạn chót hoàn tất VietQR"
              : "Deadline to complete payment",
        dateTime: source.holdUntil,
        tone: holdExpired ? "danger" : source.confirmedAt ? "success" : "warning",
        recorded: true,
      });
    }

    if (source.confirmedAt) {
      milestones.push({
        id: "confirmedAt",
        icon: "verified",
        labelKey: "timeline.confirmed_at",
        label: isVi ? "Thời điểm xác nhận thanh toán" : "Payment Confirmed",
        value: formatTimestamp(source.confirmedAt, isVi, { includeSeconds, timeZone: resolvedTz }),
        dateTime: source.confirmedAt,
        tone: "success",
        recorded: true,
      });
    } else if (!source.cancelledAt) {
      milestones.push({
        id: "confirmedAt",
        icon: "pending",
        labelKey: "timeline.confirmed_at",
        label: isVi ? "Thời điểm xác nhận thanh toán" : "Payment Confirmed",
        value: isVi ? "Chưa xác nhận" : "Pending confirmation",
        tone: "warning",
        recorded: false,
      });
    }

    if (source.cancelledAt) {
      milestones.push({
        id: "cancelledAt",
        icon: "event_busy",
        labelKey: "timeline.cancelled_at",
        label: isVi ? "Thời điểm hủy đơn" : "Cancelled At",
        value: formatTimestamp(source.cancelledAt, isVi, { includeSeconds, timeZone: resolvedTz }),
        subtext: source.cancellationReason || undefined,
        dateTime: source.cancelledAt,
        tone: "danger",
        recorded: true,
      });
    }

    milestones.push({
      id: "startDate",
      icon: "event_available",
      labelKey: "timeline.start_date",
      label: isVi ? "Ngày bắt đầu thuê" : "Rental Start Date",
      value: formatPlainDate(startIso, isVi, resolvedTz),
      dateTime: startIso || undefined,
      tone: "accent",
      recorded: Boolean(startIso),
    });

    milestones.push({
      id: "endDate",
      icon: "event_note",
      labelKey: "timeline.end_date",
      label: isVi ? "Ngày kết thúc dự kiến" : "Scheduled End Date",
      value: formatPlainDate(endIso, isVi, resolvedTz),
      subtext: durationLabel !== "—" ? `${isVi ? "Thời hạn" : "Term"}: ${durationLabel}` : undefined,
      dateTime: endIso || undefined,
      tone: "neutral",
      recorded: Boolean(endIso),
    });

    return { termSummary, milestones, timeZone: resolvedTz };
  }

  // Agreement mode (Customer active rentals / Storage Pass / Manager Agreement Detail & Quick View)
  const invoices = source.latestInvoices || source.invoices || [];
  const earliestInvoice = findEarliestInvoice(invoices);
  const nextOpenInvoice = findNextOpenInvoice(invoices);
  const rawCreatedAt = source.createdAt || source.reservationCreatedAt || null;

  // 1. Contract Created At
  if (rawCreatedAt) {
    milestones.push({
      id: "createdAt",
      icon: "edit_calendar",
      labelKey: "timeline.created_at",
      label: isVi ? "Ngày tạo hợp đồng" : "Contract Created",
      value: formatTimestamp(rawCreatedAt, isVi, { includeSeconds, timeZone: resolvedTz }),
      dateTime: rawCreatedAt,
      tone: "neutral",
      recorded: true,
    });
  } else if (source.signedAt) {
    milestones.push({
      id: "createdAt",
      icon: "edit_calendar",
      labelKey: "timeline.created_at",
      label: isVi ? "Ngày tạo & ký hợp đồng" : "Created & Signed",
      value: formatTimestamp(source.signedAt, isVi, { includeSeconds, timeZone: resolvedTz }),
      dateTime: source.signedAt,
      tone: "neutral",
      recorded: true,
    });
  } else if (earliestInvoice?.issueDate) {
    milestones.push({
      id: "createdAt",
      icon: "edit_calendar",
      labelKey: "timeline.initial_invoice_date",
      label: isVi ? "Ngày lập hợp đồng" : "Contract Issued",
      value: formatPlainDate(earliestInvoice.issueDate, isVi, resolvedTz),
      dateTime: earliestInvoice.issueDate,
      tone: "neutral",
      recorded: true,
    });
  }

  // 2. Signed / Confirmed At (distinct card when createdAt already shown separately, or always show if signedAt exists and differs)
  if (rawCreatedAt || !source.signedAt) {
    const signedValue = source.signedAt || source.confirmedAt || null;
    milestones.push({
      id: "signedAt",
      icon: "draw",
      labelKey: "timeline.signed_at",
      label: isVi ? "Thời điểm ký kết" : "Signed At",
      value: signedValue
        ? formatTimestamp(signedValue, isVi, { includeSeconds, timeZone: resolvedTz })
        : isVi
          ? "Chưa ký xác nhận"
          : "Not signed yet",
      dateTime: signedValue || undefined,
      tone: signedValue ? "success" : "muted",
      recorded: Boolean(signedValue),
    });
  }

  // 3. Lease Start Date
  milestones.push({
    id: "startDate",
    icon: "event_available",
    labelKey: "timeline.start_date",
    label: isVi ? "Ngày bắt đầu thuê" : "Start Date",
    value: formatPlainDate(startIso, isVi, resolvedTz),
    subtext:
      termStatus.phase === "upcoming"
        ? formatTermBadgeText(termStatus, isVi)
        : undefined,
    dateTime: startIso || undefined,
    tone: "accent",
    recorded: Boolean(startIso),
  });

  // 4. Lease End Date + Duration
  milestones.push({
    id: "endDate",
    icon: "event_note",
    labelKey: "timeline.end_date",
    label: isVi ? "Ngày hết hạn hợp đồng" : "End Date",
    value: formatPlainDate(endIso, isVi, resolvedTz),
    subtext: durationLabel !== "—" ? `${isVi ? "Thời hạn" : "Duration"}: ${durationLabel}` : undefined,
    dateTime: endIso || undefined,
    tone:
      termStatus.phase === "overdue"
        ? "danger"
        : termStatus.phase === "expiring_soon" || termStatus.phase === "due_today"
          ? "warning"
          : "neutral",
    recorded: Boolean(endIso),
  });

  // 5. Physical Check-in Timestamp (fixes legacy fake "00:00" when null)
  milestones.push({
    id: "checkedInAt",
    icon: "login",
    labelKey: "timeline.checked_in_at",
    label: isVi ? "Thời điểm nhận kho" : "Checked-In At",
    value: source.checkedInAt
      ? formatTimestamp(source.checkedInAt, isVi, { includeSeconds, timeZone: resolvedTz })
      : isVi
        ? "Chưa nhận kho"
        : "Not checked in yet",
    dateTime: source.checkedInAt || undefined,
    tone: source.checkedInAt ? "success" : "warning",
    recorded: Boolean(source.checkedInAt),
  });

  // 6. Next Payment Due Date (when an unpaid / overdue invoice exists)
  if (nextOpenInvoice?.dueDate) {
    const isInvOverdue = String(nextOpenInvoice.status || "").toLowerCase() === "overdue";
    milestones.push({
      id: "nextInvoiceDue",
      icon: "receipt_long",
      labelKey: "timeline.next_due_date",
      label: isVi ? "Hạn thanh toán hóa đơn" : "Next Payment Due",
      value: formatPlainDate(nextOpenInvoice.dueDate, isVi, resolvedTz),
      subtext: nextOpenInvoice.invoiceNo ? `#${nextOpenInvoice.invoiceNo}` : undefined,
      dateTime: nextOpenInvoice.dueDate,
      tone: isInvOverdue ? "danger" : "warning",
      recorded: true,
    });
  }

  // 7. Pending Renewal (when customer has requested a renewal awaiting payment)
  if (source.pendingRenewal?.requestedEndDate) {
    milestones.push({
      id: "pendingRenewal",
      icon: "autorenew",
      labelKey: "timeline.pending_renewal",
      label: isVi ? "Gia hạn đang chờ" : "Pending Renewal",
      value: `${formatPlainDate(source.pendingRenewal.oldEndDate, isVi, resolvedTz)} → ${formatPlainDate(source.pendingRenewal.requestedEndDate, isVi, resolvedTz)}`,
      subtext: source.pendingRenewal.createdAt
        ? `${isVi ? "Gửi lúc" : "Requested"}: ${formatTimestamp(source.pendingRenewal.createdAt, isVi, { timeZone: resolvedTz })}`
        : undefined,
      dateTime: source.pendingRenewal.requestedEndDate,
      tone: "warning",
      recorded: true,
    });
  }

  // 8. Active Unit Transfer Schedule
  if (source.activeTransfer?.moveOutDate || source.activeTransfer?.moveInDate) {
    milestones.push({
      id: "activeTransfer",
      icon: "swap_horiz",
      labelKey: "timeline.active_transfer",
      label: isVi ? "Lịch chuyển ô kho" : "Unit Transfer Schedule",
      value: `${formatPlainDate(source.activeTransfer.moveOutDate, isVi, resolvedTz)} → ${formatPlainDate(source.activeTransfer.moveInDate, isVi, resolvedTz)}`,
      subtext: source.activeTransfer.createdAt
        ? `${isVi ? "Tạo lúc" : "Created"}: ${formatTimestamp(source.activeTransfer.createdAt, isVi, { timeZone: resolvedTz })}`
        : undefined,
      dateTime: source.activeTransfer.moveInDate || source.activeTransfer.moveOutDate,
      tone: "accent",
      recorded: true,
    });
  }

  // 9. Requested Move-Out Date
  const moveOutDate = source.requestedMoveOutDate || source.pendingMoveOut?.requestedMoveOutDate || null;
  if (moveOutDate) {
    const moveOutCreatedAt = source.pendingMoveOut?.createdAt || null;
    milestones.push({
      id: "requestedMoveOut",
      icon: "event_upcoming",
      labelKey: "timeline.requested_move_out",
      label: isVi ? "Ngày dự kiến trả kho" : "Requested Move-Out",
      value: formatPlainDate(moveOutDate, isVi, resolvedTz),
      subtext: moveOutCreatedAt
        ? `${isVi ? "Đăng ký" : "Submitted"}: ${formatTimestamp(moveOutCreatedAt, isVi, { timeZone: resolvedTz })}`
        : undefined,
      dateTime: moveOutDate,
      tone: "warning",
      recorded: true,
    });
  }

  // 10. Physical Check-Out Timestamp
  if (source.checkedOutAt) {
    milestones.push({
      id: "checkedOutAt",
      icon: "logout",
      labelKey: "timeline.checked_out_at",
      label: isVi ? "Thời điểm trả kho" : "Checked-Out At",
      value: formatTimestamp(source.checkedOutAt, isVi, { includeSeconds, timeZone: resolvedTz }),
      dateTime: source.checkedOutAt,
      tone: "success",
      recorded: true,
    });
  }

  // 11. Actual End Date
  if (actualEndIso) {
    milestones.push({
      id: "actualEndDate",
      icon: "task_alt",
      labelKey: "timeline.actual_end_date",
      label: isVi ? "Ngày kết thúc thực tế" : "Actual End Date",
      value: formatPlainDate(actualEndIso, isVi, resolvedTz),
      dateTime: actualEndIso,
      tone: "success",
      recorded: true,
    });
  }

  // 12. Last Updated At (typically on Manager agreement detail)
  if (source.updatedAt) {
    milestones.push({
      id: "updatedAt",
      icon: "update",
      labelKey: "timeline.updated_at",
      label: isVi ? "Cập nhật lần cuối" : "Last Updated",
      value: formatTimestamp(source.updatedAt, isVi, { includeSeconds, timeZone: resolvedTz }),
      dateTime: source.updatedAt,
      tone: "muted",
      recorded: true,
    });
  }

  return { termSummary, milestones, timeZone: resolvedTz };
}
