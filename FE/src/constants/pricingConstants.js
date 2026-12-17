export const RATE_CHANGE_STATUS = Object.freeze({
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  CANCELLED: "cancelled",
});

export const RATE_CHANGE_POLICY = Object.freeze({
  MIN_REASON_LENGTH: 10,
  MAX_REASON_LENGTH: 1000,
  MIN_REJECT_NOTE_LENGTH: 5,
  MAX_REVIEW_NOTE_LENGTH: 1000,
  DEFAULT_PAGE_SIZE: 100,
});
