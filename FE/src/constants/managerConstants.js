/**
 * Constants strictly aligned with database CHECK constraints & BE domain constants.
 * Fully localized in English for the unified Manager Portal.
 */

export const DUTY_ROLES = [
  { value: "staff", label: "Operations Staff (staff)" },
  { value: "shift_lead", label: "Shift Lead (shift_lead)" },
  { value: "manager_on_call", label: "Manager on Call (manager_on_call)" },
];

export const STAFF_TASK_TYPES = [
  { value: "other", label: "General Tasks / Other" },
  { value: "maintenance", label: "Unit Maintenance" },
  { value: "inspection", label: "Facility Inspection" },
  { value: "support", label: "Customer Support" },
  { value: "check_in", label: "Check-in Procedure" },
  { value: "check_out", label: "Check-out Procedure" },
];

export const STAFF_TASK_STATUSES = [
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "blocked", label: "Blocked" },
  { value: "done", label: "Completed" },
];

export const UNIT_PHYSICAL_STATUS_OPTIONS = [
  ["available", "Available"],
  ["cleaning", "Cleaning"],
  ["pending_inspection", "Pending Inspection"],
  ["maintenance", "Maintenance"],
  ["out_of_service", "Out of Service"],
  ["occupied", "Occupied"],
  ["reserved", "Reserved"],
];

export const DELINQUENT_ACTION_TYPES = [
  ["reminder_sent", "Payment Reminder Sent"],
  ["customer_contacted", "Customer Contacted"],
  ["late_fee_added", "Late Fee Added"],
  ["credential_suspended", "Access Credential Suspended"],
  ["payment_plan", "Payment Plan Arranged"],
  ["waived", "Debt Waived"],
  ["termination_started", "Contract Termination Started"],
  ["note", "Internal Follow-up Note"],
];

export const DELINQUENT_CASE_STATUSES = [
  ["grace", "Grace Period"],
  ["delinquent", "Delinquent"],
  ["cured", "Cured / Settled"],
  ["waived", "Waived"],
  ["termination_started", "Termination Started"],
];

export const DECISION_STATUS = {
  APPROVED: "approved",
  REJECTED: "rejected",
  PENDING: "pending",
};

/**
 * Storage-unit & floor-plan validation policy aligned 1-to-1 with BE StorageUnitPolicy & StorageUnitPolicySettings.
 */
export const STORAGE_UNIT_POLICY = {
  MIN_DIMENSION_M: 0.5,
  MAX_DIMENSION_M: 50,
  MIN_HEIGHT_M: 0.5,
  MAX_HEIGHT_M: 15,
  MAX_MONTHLY_RATE: 500_000_000,
  MAX_UNIT_CODE_LENGTH: 50,
  MAX_LABEL_LENGTH: 50,
  MAX_CATEGORY_LENGTH: 100,
  MAX_NOTES_LENGTH: 255,
  MAX_IMAGE_URL_LENGTH: 1000,
  MAX_IMAGE_UPLOAD_BYTES: 10 * 1024 * 1024,
  UNIT_CODE_REGEX: /^[A-Z0-9][A-Z0-9\-_]{0,49}$/,
  DEFAULT_MAP_SLOT_WIDTH: 22,
  DEFAULT_MAP_SLOT_HEIGHT: 16,
};

export const FLOOR_PLAN_GRID = {
  COLS: 6,
  ROWS: 7,
  ORIGIN_X: 5,
  ORIGIN_Y: 5,
  STEP_X: 27,
  STEP_Y: 23,
};

export const SYSTEM_MANAGED_UNIT_STATUSES = new Set(["occupied", "reserved"]);

export const UNLISTED_REQUIRED_UNIT_STATUSES = new Set(["out_of_service", "maintenance", "damaged"]);

export const MANAGER_CREATE_UNIT_STATUSES = [
  "available",
  "cleaning",
  "maintenance",
  "out_of_service",
];

export const MANAGER_ALLOWED_STATUS_TRANSITIONS = {
  available: ["cleaning", "maintenance", "damaged", "pending_inspection", "out_of_service"],
  cleaning: ["available", "maintenance", "damaged", "pending_inspection", "out_of_service"],
  pending_inspection: ["available", "cleaning", "maintenance", "damaged", "out_of_service"],
  maintenance: ["available", "cleaning", "damaged", "pending_inspection", "out_of_service"],
  damaged: ["available", "cleaning", "maintenance", "pending_inspection", "out_of_service"],
  out_of_service: ["available", "cleaning", "maintenance", "damaged"],
};

export function isSystemManagedUnitStatus(status) {
  return SYSTEM_MANAGED_UNIT_STATUSES.has(String(status || "").trim().toLowerCase());
}

export function requiresUnlistedUnitStatus(status) {
  return UNLISTED_REQUIRED_UNIT_STATUSES.has(String(status || "").trim().toLowerCase());
}

export function getAllowedManagerStatuses(currentStatus, isCreating = false) {
  if (isCreating) return new Set(MANAGER_CREATE_UNIT_STATUSES);
  const key = String(currentStatus || "").trim().toLowerCase();
  if (isSystemManagedUnitStatus(key)) return new Set([key]);
  return new Set([key, ...(MANAGER_ALLOWED_STATUS_TRANSITIONS[key] || [])]);
}

export function isValidUnitCodeFormat(code) {
  const normalized = String(code || "").trim().toUpperCase();
  return (
    normalized.length > 0 &&
    normalized.length <= STORAGE_UNIT_POLICY.MAX_UNIT_CODE_LENGTH &&
    STORAGE_UNIT_POLICY.UNIT_CODE_REGEX.test(normalized)
  );
}

export function isValidUnitImageUrl(url) {
  const trimmed = String(url || "").trim();
  if (!trimmed) return true;
  if (trimmed.length > STORAGE_UNIT_POLICY.MAX_IMAGE_URL_LENGTH) return false;
  if (/^data:/i.test(trimmed)) return false;
  if (/^\/uploads\//i.test(trimmed)) return true;
  return /^https?:\/\/.+/i.test(trimmed);
}

export function doMapRectanglesOverlap(a, b) {
  const ax = Number(a.x) || 0;
  const ay = Number(a.y) || 0;
  const aw = Number(a.width) || STORAGE_UNIT_POLICY.DEFAULT_MAP_SLOT_WIDTH;
  const ah = Number(a.height) || STORAGE_UNIT_POLICY.DEFAULT_MAP_SLOT_HEIGHT;
  const bx = Number(b.x) || 0;
  const by = Number(b.y) || 0;
  const bw = Number(b.width) || STORAGE_UNIT_POLICY.DEFAULT_MAP_SLOT_WIDTH;
  const bh = Number(b.height) || STORAGE_UNIT_POLICY.DEFAULT_MAP_SLOT_HEIGHT;
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
