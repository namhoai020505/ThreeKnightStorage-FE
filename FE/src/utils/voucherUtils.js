/**
 * Shared voucher / promotion helpers for Customer Vouchers page,
 * Storage Booking dropdown, and Agreement Renewal modal.
 */

export const PENDING_VOUCHER_STORAGE_KEY = "tk_pending_promo_code";

export function savePendingVoucherCode(code) {
  const normalized = String(code || "").trim().toUpperCase();
  if (!normalized) return;
  try {
    sessionStorage.setItem(PENDING_VOUCHER_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage unavailability in private/sandboxed contexts
  }
}

export function clearPendingVoucherCode() {
  try {
    sessionStorage.removeItem(PENDING_VOUCHER_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function consumePendingVoucherCode(searchParams) {
  const fromQuery = searchParams?.get?.("promo")?.trim().toUpperCase();
  if (fromQuery) {
    clearPendingVoucherCode();
    return fromQuery;
  }
  try {
    const fromSession = sessionStorage.getItem(PENDING_VOUCHER_STORAGE_KEY)?.trim().toUpperCase();
    if (fromSession) {
      sessionStorage.removeItem(PENDING_VOUCHER_STORAGE_KEY);
      return fromSession;
    }
  } catch {
    // Ignore
  }
  return "";
}

function formatVnd(amount, isVi = true) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return "0 đ";
  return isVi ? `${Math.round(num).toLocaleString("vi-VN")} đ` : `${Math.round(num).toLocaleString("en-US")} VND`;
}

export function formatVoucherBadgeValue(promo, isVi = true) {
  if (!promo) return "";
  const type = String(promo.discountType || "").toLowerCase();
  const val = Number(promo.discountValue || 0);
  if (type === "percentage") return `-${val}%`;
  if (type === "free_days") return isVi ? `+${val} ngày` : `+${val}d`;
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `-${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) {
    return `-${Math.round(val / 1_000)}K`;
  }
  return `-${formatVnd(val, isVi)}`;
}

export function formatVoucherDiscountSummary(promo, isVi = true) {
  if (!promo) return "";
  const type = String(promo.discountType || "").toLowerCase();
  const val = Number(promo.discountValue || 0);
  const maxCap = promo.maxDiscountAmount != null ? Number(promo.maxDiscountAmount) : null;

  if (type === "percentage") {
    const base = isVi ? `Giảm ${val}%` : `${val}% off`;
    if (maxCap && maxCap > 0) {
      return isVi ? `${base} (tối đa ${formatVnd(maxCap, true)})` : `${base} (max ${formatVnd(maxCap, false)})`;
    }
    return base;
  }
  if (type === "free_days") {
    return isVi ? `Tặng ${val} ngày thuê miễn phí` : `${val} free rental days`;
  }
  return isVi ? `Giảm trực tiếp ${formatVnd(val, true)}` : `${formatVnd(val, false)} off`;
}

export function formatVoucherDropdownOption(promo, isVi = true) {
  if (!promo) return "";
  const summary = formatVoucherDiscountSummary(promo, isVi);
  const base = `${promo.code} — ${promo.name} (${summary})`;
  if (promo.isEligible === false && promo.ineligibleReason) {
    return `${base} · [${promo.ineligibleReason}]`;
  }
  return base;
}

export function formatPromotionRuleLabel(rule, { facilities = [], unitTypes = [], isVi = true } = {}) {
  if (!rule) return "";
  const type = String(rule.ruleType || "").trim().toLowerCase();
  const op = String(rule.operator || "eq").trim().toLowerCase();
  const val = String(rule.ruleValue ?? "").trim();

  if (type.includes("facility")) {
    const ids = val.split(",").map((s) => s.trim()).filter(Boolean);
    const names = ids.map((id) => {
      const fac = facilities.find((f) => String(f.id) === id);
      return fac ? (fac.name || fac.code || `#${id}`) : `#${id}`;
    });
    const joined = names.join(", ");
    return isVi ? `Cơ sở: ${joined}` : `Facility: ${joined}`;
  }

  if (type.includes("unit_type")) {
    const ids = val.split(",").map((s) => s.trim()).filter(Boolean);
    const names = ids.map((id) => {
      const ut = unitTypes.find((u) => String(u.id) === id);
      return ut ? (ut.name || ut.code || `#${id}`) : `#${id}`;
    });
    const joined = names.join(", ");
    return isVi ? `Loại kho: ${joined}` : `Unit type: ${joined}`;
  }

  if (type.includes("month")) {
    const n = Number(val);
    const monthUnitEn = n === 1 ? "month" : "months";
    const effectiveOp = type.startsWith("minimum") && (op === "eq" || op === "=") ? "gte" : op;
    if (effectiveOp === "gte" || effectiveOp === ">=") {
      return isVi ? `Thuê tối thiểu ${val} tháng` : `Min ${val} ${monthUnitEn}`;
    }
    if (effectiveOp === "lte" || effectiveOp === "<=") {
      return isVi ? `Thuê tối đa ${val} tháng` : `Max ${val} ${monthUnitEn}`;
    }
    if (effectiveOp === "gt" || effectiveOp === ">") {
      return isVi ? `Thuê trên ${val} tháng` : `Over ${val} ${monthUnitEn}`;
    }
    return isVi ? `Thuê ${val} tháng` : `${val} ${monthUnitEn}`;
  }

  if (type.includes("minimum_amount")) {
    return isVi ? `Đơn từ ${formatVnd(val, true)}` : `Min order ${formatVnd(val, false)}`;
  }

  if (type.includes("new_customer")) {
    return isVi ? "Chỉ khách hàng mới" : "New customers only";
  }

  if (rule.displayLabel) return rule.displayLabel;
  return `${rule.ruleType} ${rule.operator} ${rule.ruleValue}`.trim();
}

export function getVoucherBucket(promo, now = new Date()) {
  if (!promo) return "unavailable";
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const validFromMs = promo.validFrom ? new Date(promo.validFrom).getTime() : 0;
  const validToMs = promo.validTo ? new Date(promo.validTo).getTime() : Infinity;

  if (Number.isFinite(validToMs) && validToMs < nowMs) return "expired";
  if (Number.isFinite(validFromMs) && validFromMs > nowMs) return "upcoming";

  const exhaustedGlobal = promo.remainingUses != null && Number(promo.remainingUses) <= 0;
  const exhaustedCustomer = promo.customerRemainingUses != null && Number(promo.customerRemainingUses) <= 0;
  if (exhaustedGlobal || exhaustedCustomer) return "exhausted";

  if (promo.isEligible === false) return "ineligible";

  const daysLeft = (validToMs - nowMs) / (1000 * 60 * 60 * 24);
  if (Number.isFinite(daysLeft) && daysLeft <= 7) return "expiring_soon";
  return "eligible";
}

export function filterCustomerVouchers(vouchers = [], filterTab = "all", searchQuery = "", now = new Date()) {
  const q = String(searchQuery || "").trim().toLowerCase();
  return (Array.isArray(vouchers) ? vouchers : []).filter((promo) => {
    const bucket = getVoucherBucket(promo, now);
    if (filterTab === "eligible" && bucket !== "eligible" && bucket !== "expiring_soon") {
      return false;
    }
    if (filterTab === "expiring_soon" && bucket !== "expiring_soon") {
      return false;
    }
    if (filterTab === "unavailable" && (bucket === "eligible" || bucket === "expiring_soon")) {
      return false;
    }
    if (!q) return true;
    const rulesText = (promo.rules || [])
      .map((r) => r.displayLabel || r.ruleValue || "")
      .join(" ")
      .toLowerCase();
    return (
      String(promo.code || "").toLowerCase().includes(q) ||
      String(promo.name || "").toLowerCase().includes(q) ||
      String(promo.description || "").toLowerCase().includes(q) ||
      rulesText.includes(q)
    );
  });
}
