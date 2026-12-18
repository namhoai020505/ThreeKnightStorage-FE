/**
 * Human-readable bilingual formatting for Rental Policy types and JSON configuration entries.
 * Used across Business Operations (/ops-policies) and Facility Manager (/manager-pricing) tables.
 */

const POLICY_TYPE_LABELS = {
  rental_terms: { vi: "Điều khoản thuê", en: "Rental Terms" },
  deposit: { vi: "Tiền cọc", en: "Security Deposit" },
  renewal: { vi: "Gia hạn hợp đồng", en: "Contract Renewal" },
  cancellation: { vi: "Hủy đặt chỗ / hợp đồng", en: "Cancellation" },
  move_out: { vi: "Trả kho & nghiệm thu", en: "Move-Out & Inspection" },
  unit_return: { vi: "Trả kho & vệ sinh", en: "Unit Return" },
  overdue: { vi: "Quá hạn & nhắc nợ", en: "Overdue & Dunning" },
  fee_waiver: { vi: "Miễn giảm phí", en: "Fee Waiver" },
  transfer: { vi: "Chuyển đổi kho", en: "Unit Transfer" },
};

const BILLING_CYCLE_LABELS = {
  monthly: { vi: "Hàng tháng", en: "Monthly" },
  quarterly: { vi: "Hàng quý", en: "Quarterly" },
  yearly: { vi: "Hàng năm", en: "Yearly" },
  weekly: { vi: "Hàng tuần", en: "Weekly" },
};

function asBool(val) {
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val !== 0;
  const s = String(val ?? "").trim().toLowerCase();
  if (s === "true" || s === "1" || s === "yes") return true;
  if (s === "false" || s === "0" || s === "no") return false;
  return null;
}

function fmtYesNo(val, isVi, yesVi = "Có", noVi = "Không", yesEn = "Yes", noEn = "No") {
  const b = asBool(val);
  if (b === null) return String(val ?? "—");
  return isVi ? (b ? yesVi : noVi) : (b ? yesEn : noEn);
}

function fmtUnit(val, viUnit, enSingular, enPlural, isVi) {
  const n = Number(val);
  if (!Number.isFinite(n)) return String(val ?? "—");
  if (isVi) return `${n} ${viUnit}`;
  return `${n} ${n === 1 ? enSingular : enPlural}`;
}

const POLICY_FIELD_CONFIG = {
  // rental_terms
  minimum_months: {
    vi: "Thời hạn thuê tối thiểu",
    en: "Minimum rental term",
    format: (v, isVi) => fmtUnit(v, "tháng", "month", "months", isVi),
  },
  min_rental_months: {
    vi: "Thời hạn thuê tối thiểu",
    en: "Minimum rental term",
    format: (v, isVi) => fmtUnit(v, "tháng", "month", "months", isVi),
  },
  billing_cycle: {
    vi: "Chu kỳ thanh toán",
    en: "Billing cycle",
    format: (v, isVi) => {
      const entry = BILLING_CYCLE_LABELS[String(v ?? "").trim().toLowerCase()];
      return entry ? (isVi ? entry.vi : entry.en) : String(v ?? "—");
    },
  },
  basic_cleaning_included: {
    vi: "Bao gồm vệ sinh cơ bản",
    en: "Basic cleaning included",
    format: (v, isVi) => fmtYesNo(v, isVi),
  },

  // deposit
  refund_after_checkout: {
    vi: "Hoàn cọc sau trả kho",
    en: "Refund after check-out",
    format: (v, isVi) => fmtYesNo(v, isVi),
  },
  manager_approval: {
    vi: "Quản lý duyệt hoàn cọc",
    en: "Manager approval",
    format: (v, isVi) => fmtYesNo(v, isVi, "Bắt buộc", "Không bắt buộc", "Required", "Optional"),
  },
  deposit_months: {
    vi: "Mức tiền đặt cọc",
    en: "Deposit requirement",
    format: (v, isVi) => fmtUnit(v, "tháng tiền thuê", "month rent", "months rent", isVi),
  },
  refundable: {
    vi: "Hoàn lại tiền cọc",
    en: "Refundable",
    format: (v, isVi) => fmtYesNo(v, isVi),
  },

  // cancellation
  free_before_start_days: {
    vi: "Hủy miễn phí trước ngày nhận kho",
    en: "Free cancellation before start",
    format: (v, isVi) => fmtUnit(v, "ngày", "day", "days", isVi),
  },
  free_cancel_hours: {
    vi: "Hủy miễn phí trong vòng",
    en: "Free cancellation window",
    format: (v, isVi) => fmtUnit(v, "giờ", "hour", "hours", isVi),
  },
  refund_percent: {
    vi: "Tỷ lệ hoàn tiền",
    en: "Refund rate",
    format: (v) => `${Number(v)}%`,
  },
  unused_rent_refund_percent: {
    vi: "Hoàn tiền thuê chưa sử dụng",
    en: "Unused rent refund",
    format: (v) => `${Number(v)}%`,
  },
  early_termination_fee_percent: {
    vi: "Phí chấm dứt hợp đồng sớm",
    en: "Early termination fee",
    format: (v) => `${Number(v)}%`,
  },

  // renewal
  invoice_days_before_expiry: {
    vi: "Tạo hóa đơn nhắc gia hạn trước",
    en: "Generate renewal invoice before expiry",
    format: (v, isVi) => fmtUnit(v, "ngày", "day", "days", isVi),
  },
  auto_renew_notice_days: {
    vi: "Báo nhắc gia hạn trước",
    en: "Renewal notice before expiry",
    format: (v, isVi) => fmtUnit(v, "ngày", "day", "days", isVi),
  },
  max_renewal_months: {
    vi: "Gia hạn tối đa mỗi lần",
    en: "Max renewal duration",
    format: (v, isVi) => fmtUnit(v, "tháng", "month", "months", isVi),
  },

  // move_out / unit_return
  inspection_required: {
    vi: "Nghiệm thu ô kho khi trả",
    en: "Move-out inspection",
    format: (v, isVi) => fmtYesNo(v, isVi, "Bắt buộc", "Không bắt buộc", "Required", "Optional"),
  },
  notice_days: {
    vi: "Báo trước khi trả kho",
    en: "Move-out notice",
    format: (v, isVi) => fmtUnit(v, "ngày", "day", "days", isVi),
  },
  broom_swept_required: {
    vi: "Yêu cầu dọn sạch cơ bản",
    en: "Broom-swept condition required",
    format: (v, isVi) => fmtYesNo(v, isVi, "Bắt buộc", "Không", "Required", "No"),
  },

  // overdue
  grace_days: {
    vi: "Thời gian ân hạn",
    en: "Grace period",
    format: (v, isVi) => fmtUnit(v, "ngày", "day", "days", isVi),
  },
  late_fee_from_day: {
    vi: "Tính phí trễ hạn từ",
    en: "Late fee starts on",
    format: (v, isVi) => (isVi ? `Ngày quá hạn thứ ${v}` : `Overdue day ${v}`),
  },
  suspend_access_from_day: {
    vi: "Tạm khóa mã PIN từ",
    en: "PIN access locked on",
    format: (v, isVi) => (isVi ? `Ngày quá hạn thứ ${v}` : `Overdue day ${v}`),
  },
  default_after_days: {
    vi: "Quá hạn nghiêm trọng / thanh lý sau",
    en: "Default / liquidation after",
    format: (v, isVi) => fmtUnit(v, "ngày", "day", "days", isVi),
  },
  late_fee_percent: {
    vi: "Tỷ lệ phí phạt trễ hạn",
    en: "Late fee percentage",
    format: (v) => `${Number(v)}%`,
  },

  // fee_waiver
  max_waiver_percent: {
    vi: "Mức miễn giảm tối đa",
    en: "Max waiver limit",
    format: (v) => `${Number(v)}%`,
  },
  requires_operations_approval: {
    vi: "Yêu cầu BOM phê duyệt",
    en: "Operations approval required",
    format: (v, isVi) => fmtYesNo(v, isVi, "Bắt buộc", "Không", "Required", "No"),
  },

  // transfer
  max_transfers_per_agreement: {
    vi: "Chuyển kho tối đa / HĐ",
    en: "Max transfers / agreement",
    format: (v, isVi) => fmtUnit(v, "lần", "time", "times", isVi),
  },
  max_transfer_reschedules: {
    vi: "Đổi lịch chuyển tối đa",
    en: "Max transfer reschedules",
    format: (v, isVi) => fmtUnit(v, "lần", "time", "times", isVi),
  },
  max_transfer_transit_days: {
    vi: "Thời gian trung chuyển tối đa",
    en: "Max transit window",
    format: (v, isVi) => fmtUnit(v, "ngày", "day", "days", isVi),
  },
  transfer_reschedule_cutoff_hours: {
    vi: "Hạn đổi lịch trước",
    en: "Reschedule cutoff",
    format: (v, isVi) => fmtUnit(v, "giờ", "hour", "hours", isVi),
  },
};

function humanizeSnakeKey(key) {
  return String(key || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function formatPolicyTypeLabel(policyType, isVi = true) {
  const norm = String(policyType || "").trim().toLowerCase();
  const meta = POLICY_TYPE_LABELS[norm];
  if (meta) return isVi ? meta.vi : meta.en;
  return humanizeSnakeKey(policyType);
}

/**
 * Parses a policy JSON string into readable [{ key, label, value }] entries.
 * Returns null if content is not a valid JSON object (so caller can display raw fallback).
 */
export function parsePolicyContentEntries(content, isVi = true) {
  if (!content) return [];
  let parsed = content;
  if (typeof content === "string") {
    try {
      parsed = JSON.parse(content);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }

  return Object.entries(parsed).map(([rawKey, rawVal]) => {
    const normKey = rawKey.trim().toLowerCase();
    const cfg = POLICY_FIELD_CONFIG[normKey];
    if (cfg) {
      return {
        key: rawKey,
        label: isVi ? cfg.vi : cfg.en,
        value: cfg.format(rawVal, isVi),
      };
    }

    let formattedVal;
    if (typeof rawVal === "boolean") {
      formattedVal = fmtYesNo(rawVal, isVi);
    } else if (rawVal && typeof rawVal === "object") {
      formattedVal = JSON.stringify(rawVal);
    } else {
      formattedVal = String(rawVal ?? "—");
    }

    return {
      key: rawKey,
      label: humanizeSnakeKey(rawKey),
      value: formattedVal,
    };
  });
}
