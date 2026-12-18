import { ADMIN_ROLES, MANAGER_ROLES, OPERATIONS_ROLES, STAFF_ROLES, hasAnyRole } from "./roles.js";

export const NOTIFICATION_ENDPOINTS = {
  LIST: "/v1/notifications",
  UNREAD_COUNT: "/v1/notifications/unread-count",
  MARK_READ: (id) => `/v1/notifications/${encodeURIComponent(id)}/read`,
  MARK_ALL_READ: "/v1/notifications/read-all",
};

export const NOTIFICATION_PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_PAGE_SIZE: 20,
  BELL_PREVIEW_SIZE: 8,
};

export const NOTIFICATION_CATEGORIES = {
  ALL: "all",
  PAYMENT: "payment",
  TRANSFER: "transfer",
  PRICING: "pricing",
  SUPPORT: "support",
  RENTAL: "rental",
  OVERDUE: "overdue",
};

export const NOTIFICATION_CATEGORY_META = {
  payment: { label: "Thanh toán", labelEn: "Payments", icon: "payments", color: "emerald" },
  transfer: { label: "Chuyển kho", labelEn: "Transfers", icon: "swap_horiz", color: "blue" },
  pricing: { label: "Giá & Chính sách", labelEn: "Pricing & Policies", icon: "sell", color: "indigo" },
  support: { label: "Hỗ trợ", labelEn: "Support", icon: "support_agent", color: "amber" },
  rental: { label: "Hợp đồng & Kho", labelEn: "Rentals & Units", icon: "warehouse", color: "blue" },
  overdue: { label: "Quá hạn / Cảnh báo", labelEn: "Overdue & Alerts", icon: "warning", color: "rose" },
};

export const NOTIFICATION_TEMPLATE_META = {
  // Flow 1 — Payment & Reservation
  payment_confirmed: { category: "payment", icon: "payments", color: "emerald" },
  facility_reservation_paid: { category: "payment", icon: "payments", color: "emerald" },
  payment_partial_received: { category: "payment", icon: "payments", color: "amber" },
  payment_late_reconciliation: { category: "payment", icon: "warning", color: "rose" },

  // Flow 2 — Check-in & Urgent Assistance (G6)
  check_in_completed: { category: "rental", icon: "warehouse", color: "emerald" },
  urgent_check_in_assistance_facility: { category: "support", icon: "warning", color: "rose" },

  // Flow 3/5 — Transfer
  incoming_cross_facility_transfer_requested: { category: "transfer", icon: "swap_horiz", color: "blue" },
  outgoing_transfer_approval_needed: { category: "transfer", icon: "swap_horiz", color: "amber" },
  transfer_fees_accepted_source: { category: "transfer", icon: "swap_horiz", color: "emerald" },
  incoming_cross_facility_transfer_approved: { category: "transfer", icon: "swap_horiz", color: "emerald" },
  incoming_cross_facility_transfer_rejected: { category: "transfer", icon: "swap_horiz", color: "rose" },
  incoming_cross_facility_transfer_cancelled: { category: "transfer", icon: "swap_horiz", color: "amber" },
  incoming_cross_facility_transfer_completed: { category: "transfer", icon: "swap_horiz", color: "emerald" },
  transfer_approved_customer: { category: "transfer", icon: "swap_horiz", color: "emerald" },
  transfer_rejected_customer: { category: "transfer", icon: "swap_horiz", color: "rose" },
  transfer_expired_customer: { category: "transfer", icon: "swap_horiz", color: "amber" },

  // Flow 4 — Pricing & Promotions
  price_rate_updated: { category: "pricing", icon: "sell", color: "indigo" },
  fee_rule_updated: { category: "pricing", icon: "sell", color: "indigo" },
  promotion_launched: { category: "pricing", icon: "sell", color: "emerald" },
  promotion_launched_internal: { category: "pricing", icon: "sell", color: "emerald" },

  // Flow 5/6 — Move-out, Renewal, Overdue, Refund
  move_out_requested_facility: { category: "rental", icon: "warehouse", color: "amber" },
  move_out_inspection_assigned_staff: { category: "rental", icon: "warehouse", color: "blue" },
  move_out_inspection_completed: { category: "rental", icon: "warehouse", color: "emerald" },
  penalty_invoice_created: { category: "payment", icon: "warning", color: "rose" },
  rental_renewal_completed: { category: "rental", icon: "warehouse", color: "emerald" },
  access_locked_overdue: { category: "overdue", icon: "warning", color: "rose" },
  unit_reassigned_customer: { category: "rental", icon: "warehouse", color: "blue" },
  refund_decided_customer: { category: "payment", icon: "payments", color: "emerald" },
  REFUND_PAYOUT_COMPLETED: { category: "payment", icon: "payments", color: "emerald" },

  // Flow 7 — Support Tickets
  support_ticket_created_facility: { category: "support", icon: "support_agent", color: "amber" },
  support_ticket_assigned_staff: { category: "support", icon: "support_agent", color: "blue" },
  ticket_charge_invoice: { category: "payment", icon: "payments", color: "amber" },
  support_ticket_resolved_customer: { category: "support", icon: "support_agent", color: "emerald" },
};

export function getNotificationMeta(templateCode) {
  if (!templateCode) return { category: "rental", icon: "notifications", color: "blue" };
  if (NOTIFICATION_TEMPLATE_META[templateCode]) {
    return NOTIFICATION_TEMPLATE_META[templateCode];
  }
  const lower = String(templateCode).toLowerCase();
  if (lower.startsWith("rental_expiry_") || lower.startsWith("rental_overdue_")) {
    return { category: "overdue", icon: "warning", color: "rose" };
  }
  if (lower.includes("transfer")) return { category: "transfer", icon: "swap_horiz", color: "blue" };
  if (lower.includes("payment") || lower.includes("refund") || lower.includes("invoice")) {
    return { category: "payment", icon: "payments", color: "emerald" };
  }
  if (lower.includes("ticket") || lower.includes("support")) {
    return { category: "support", icon: "support_agent", color: "amber" };
  }
  if (lower.includes("price") || lower.includes("fee") || lower.includes("promo")) {
    return { category: "pricing", icon: "sell", color: "indigo" };
  }
  return { category: "rental", icon: "notifications", color: "blue" };
}

export function resolveNotificationTarget(item, userRoles = []) {
  const code = String(item?.templateCode || "");
  const data = item?.data || {};
  const isStaff = hasAnyRole(userRoles, STAFF_ROLES);
  const isManager = hasAnyRole(userRoles, MANAGER_ROLES);
  const isOperations = hasAnyRole(userRoles, OPERATIONS_ROLES);
  const isAdmin = hasAnyRole(userRoles, ADMIN_ROLES);

  if (code.toLowerCase().includes("compensation") || code.toLowerCase().includes("claim")) {
    if (isOperations) return "/ops-compensation-claims";
    if (isManager) return "/manager-compensation-claims";
    if (isAdmin) return "/admin-compensation-claims";
    if (isStaff) return "/staff-dashboard";
    return "/compensation-claims";
  }

  switch (code) {
    case "payment_confirmed":
      return data.reservationId ? `/reservations/${data.reservationId}` : "/billing";
    case "facility_reservation_paid":
      if (isManager) return "/manager-units";
      if (isStaff) return "/staff-dashboard";
      if (isOperations) return "/ops-overview";
      return "/notifications";
    case "payment_partial_received":
    case "penalty_invoice_created":
    case "ticket_charge_invoice":
    case "REFUND_PAYOUT_COMPLETED":
    case "payment_late_reconciliation":
      return "/billing";
    case "check_in_completed":
    case "rental_renewal_completed":
    case "transfer_approved_customer":
    case "transfer_rejected_customer":
    case "transfer_expired_customer":
      return "/my-units";
    case "incoming_cross_facility_transfer_requested":
    case "incoming_cross_facility_transfer_approved":
    case "incoming_cross_facility_transfer_rejected":
    case "incoming_cross_facility_transfer_cancelled":
    case "incoming_cross_facility_transfer_completed":
    case "outgoing_transfer_approval_needed":
    case "transfer_fees_accepted_source":
      if (isManager) return "/manager-transfer-requests";
      if (isStaff) return "/staff-dashboard";
      if (isOperations) return "/ops-overview";
      return "/my-units";
    case "promotion_launched":
      return "/vouchers";
    case "price_rate_updated":
    case "policy_version_published_customer":
      return "/units";
    case "price_rate_updated_internal":
    case "price_range_updated_internal":
    case "fee_rule_updated":
    case "fee_rule_updated_internal":
      if (isOperations) return "/ops-pricing";
      if (isManager) return "/manager-pricing";
      if (isStaff) return "/staff-dashboard";
      if (isAdmin) return "/admin-audit-log";
      return "/units";
    case "promotion_launched_internal":
      if (isOperations) return "/ops-promotions";
      if (isManager) return "/manager-pricing?tab=promotions";
      if (isStaff) return "/staff-dashboard";
      return "/vouchers";
    case "policy_version_published_internal":
      if (isOperations) return "/ops-policies";
      if (isManager) return "/manager-pricing";
      if (isStaff) return "/staff-dashboard";
      if (isAdmin) return "/admin-audit-log";
      return "/units";
    case "move_out_requested_facility":
      if (isManager) {
        return data.agreementId ? `/manager-agreements/${data.agreementId}` : "/manager-move-outs";
      }
      if (isStaff) return "/staff-dashboard";
      return "/notifications";
    case "move_out_inspection_assigned_staff":
      return isStaff ? "/staff-dashboard" : "/notifications";
    case "move_out_inspection_completed":
    case "refund_decided_customer":
      return "/billing";
    case "access_locked_overdue":
    case "unit_reassigned_customer":
      return "/access-control";
    case "support_ticket_created_facility":
    case "urgent_check_in_assistance_facility":
      if (isManager) return "/manager-tickets";
      if (isStaff) return "/staff-dashboard";
      return "/notifications";
    case "support_ticket_assigned_staff":
      return isStaff ? "/staff-dashboard" : isManager ? "/manager-tickets" : "/notifications";
    case "support_ticket_resolved_customer":
      return "/support";
    default:
      if (code.startsWith("rental_expiry_") || code.startsWith("rental_overdue_")) {
        if (isManager) return "/manager-delinquent-cases";
        if (isStaff) return "/staff-dashboard";
        return "/my-units";
      }
      return "/notifications";
  }
}

export function formatRelativeTime(value, lang = "vi") {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diffSec = Math.round((date.getTime() - Date.now()) / 1000);
  const absSec = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat(lang === "en" ? "en" : "vi", { numeric: "auto" });
  if (absSec < 60) return rtf.format(diffSec, "second");
  const diffMin = Math.round(diffSec / 60);
  if (Math.abs(diffMin) < 60) return rtf.format(diffMin, "minute");
  const diffHour = Math.round(diffMin / 60);
  if (Math.abs(diffHour) < 24) return rtf.format(diffHour, "hour");
  const diffDay = Math.round(diffHour / 24);
  if (Math.abs(diffDay) < 30) return rtf.format(diffDay, "day");
  return date.toLocaleDateString(lang === "en" ? "en-US" : "vi-VN");
}
