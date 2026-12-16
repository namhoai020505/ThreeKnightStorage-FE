import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_FACILITY_TIMEZONE,
  addCalendarMonths,
  buildRentalTimelineModel,
  diffPlainDates,
  formatCalendarDuration,
  formatPlainDate,
  formatTermBadgeText,
  formatTimestamp,
  getRentalTermStatus,
  parsePlainDateParts,
} from "../../src/utils/rentalTimelineUtils.js";

test("parsePlainDateParts preserves YYYY-MM-DD without timezone drift and projects instants to Asia/Ho_Chi_Minh", () => {
  const plain = parsePlainDateParts("2026-12-16");
  assert.deepEqual(plain, { year: 2026, month: 12, day: 16, iso: "2026-12-16" });

  // Invalid calendar date rejected
  assert.equal(parsePlainDateParts("2026-02-30"), null);

  // 18:30 UTC on Dec 16 is 01:30 on Dec 17 in Asia/Ho_Chi_Minh (UTC+7)
  const projected = parsePlainDateParts("2026-12-16T18:30:00Z", DEFAULT_FACILITY_TIMEZONE);
  assert.deepEqual(projected, { year: 2026, month: 12, day: 17, iso: "2026-12-17" });
});

test("addCalendarMonths clamps month-end dates using constrain semantics", () => {
  assert.equal(addCalendarMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addCalendarMonths("2024-01-31", 1), "2024-02-29");
  assert.equal(addCalendarMonths("2026-12-16", 3), "2027-03-16");
  assert.equal(addCalendarMonths("2026-12-16", 12), "2027-12-16");
});

test("diffPlainDates and formatCalendarDuration compute exact calendar months and total days", () => {
  const oneMonth = diffPlainDates("2026-12-16", "2027-01-16");
  assert.deepEqual(oneMonth, { totalDays: 31, months: 1, days: 0, sign: 1 });
  assert.equal(formatCalendarDuration("2026-12-16", "2027-01-16", true), "1 tháng (31 ngày)");
  assert.equal(formatCalendarDuration("2026-12-16", "2027-01-16", false), "1 month (31 days)");

  assert.equal(formatCalendarDuration("2026-12-01", "2027-01-06", true), "1 tháng 5 ngày (36 ngày)");
  assert.equal(formatCalendarDuration("2026-12-01", "2027-12-01", true), "1 năm (365 ngày)");
  assert.equal(formatCalendarDuration("2026-12-01", "2026-12-15", true), "14 ngày");
});

test("formatPlainDate and formatTimestamp render deterministic VI/EN dates in facility IANA timezone", () => {
  assert.equal(formatPlainDate("2026-12-16", true), "16/12/2026");
  assert.equal(formatPlainDate("2026-12-16", false), "12/16/2026");
  assert.equal(formatPlainDate(null, true), "—");

  const tsVi = formatTimestamp("2026-12-16T02:15:09Z", true, { includeSeconds: true });
  assert.equal(tsVi, "09:15:09 · 16/12/2026");

  const tsEn = formatTimestamp("2026-12-16T02:15:09Z", false, { includeSeconds: false });
  assert.equal(tsEn, "09:15 · 12/16/2026");
});

test("getRentalTermStatus evaluates upcoming, active, expiring_soon, due_today, overdue, and ended phases", () => {
  const fixedNow = new Date("2026-12-16T03:00:00Z"); // 2026-12-16 10:00 in Asia/Ho_Chi_Minh

  const upcoming = getRentalTermStatus({
    startDate: "2026-12-20",
    endDate: "2027-01-20",
    status: "active",
    now: fixedNow,
  });
  assert.equal(upcoming.phase, "upcoming");
  assert.equal(upcoming.daysUntilStart, 4);
  assert.equal(formatTermBadgeText(upcoming, true), "Bắt đầu sau 4 ngày");

  const active = getRentalTermStatus({
    startDate: "2026-12-01",
    endDate: "2027-01-01",
    status: "active",
    now: fixedNow,
  });
  assert.equal(active.phase, "active");
  assert.equal(active.remainingDays, 16);
  assert.equal(active.progressPercent, 48);

  const expiring = getRentalTermStatus({
    startDate: "2026-11-20",
    endDate: "2026-12-20",
    status: "active",
    now: fixedNow,
  });
  assert.equal(expiring.phase, "expiring_soon");
  assert.equal(expiring.remainingDays, 4);

  const dueToday = getRentalTermStatus({
    startDate: "2026-11-16",
    endDate: "2026-12-16",
    status: "active",
    now: fixedNow,
  });
  assert.equal(dueToday.phase, "due_today");
  assert.equal(formatTermBadgeText(dueToday, true), "Hết hạn hôm nay");

  const overdue = getRentalTermStatus({
    startDate: "2026-11-01",
    endDate: "2026-12-10",
    status: "overdue",
    now: fixedNow,
  });
  assert.equal(overdue.phase, "overdue");
  assert.equal(overdue.overdueDays, 6);
  assert.equal(formatTermBadgeText(overdue, true), "Quá hạn 6 ngày");

  const ended = getRentalTermStatus({
    startDate: "2026-10-01",
    endDate: "2026-12-31",
    actualEndDate: "2026-12-10",
    status: "terminated",
    now: fixedNow,
  });
  assert.equal(ended.phase, "ended");
  assert.equal(ended.progressPercent, 100);
});

test("buildRentalTimelineModel emits complete agreement milestones and never shows fake 00:00 when unchecked-in", () => {
  const fixedNow = new Date("2026-12-16T03:00:00Z");

  const managerDto = {
    createdAt: "2026-12-14T01:20:00Z",
    signedAt: "2026-12-14T01:25:00Z",
    updatedAt: "2026-12-16T02:00:00Z",
    startDate: "2026-12-15",
    endDate: "2027-03-15",
    checkedInAt: null,
    requestedMoveOutDate: "2027-02-28",
    checkedOutAt: null,
    actualEndDate: null,
    status: "active",
    invoices: [
      { invoiceNo: "INV-2026-001", issueDate: "2026-12-14", dueDate: "2026-12-14", status: "paid" },
      { invoiceNo: "INV-2027-002", issueDate: "2027-01-08", dueDate: "2027-01-15", status: "open" },
    ],
  };

  const model = buildRentalTimelineModel(managerDto, { isVi: true, mode: "agreement", now: fixedNow });
  const ids = model.milestones.map((m) => m.id);

  assert.deepEqual(ids, [
    "createdAt",
    "signedAt",
    "startDate",
    "endDate",
    "checkedInAt",
    "nextInvoiceDue",
    "requestedMoveOut",
    "updatedAt",
  ]);

  const checkInMilestone = model.milestones.find((m) => m.id === "checkedInAt");
  assert.equal(checkInMilestone.value, "Chưa nhận kho");
  assert.equal(checkInMilestone.recorded, false);
  assert.ok(!checkInMilestone.value.includes("00:00"));

  assert.equal(model.termSummary.durationLabel, "3 tháng (90 ngày)");
});

test("buildRentalTimelineModel emits complete reservation milestones including hold expiry and confirmation", () => {
  const fixedNow = new Date("2026-12-16T03:00:00Z");
  const reservation = {
    createdAt: "2026-12-16T02:00:00Z",
    holdUntil: "2026-12-16T02:15:00Z",
    confirmedAt: "2026-12-16T02:05:00Z",
    cancelledAt: null,
    startDate: "2026-12-16",
    endDate: "2027-02-16",
    status: "confirmed",
  };

  const model = buildRentalTimelineModel(reservation, { isVi: true, mode: "reservation", now: fixedNow });
  const ids = model.milestones.map((m) => m.id);

  assert.deepEqual(ids, ["createdAt", "holdUntil", "confirmedAt", "startDate", "endDate"]);
  assert.equal(model.termSummary.durationLabel, "2 tháng (62 ngày)");
  const holdMilestone = model.milestones.find((m) => m.id === "holdUntil");
  assert.equal(holdMilestone.tone, "success");
});
