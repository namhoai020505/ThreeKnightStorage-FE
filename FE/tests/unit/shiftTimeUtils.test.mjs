import test from "node:test";
import assert from "node:assert/strict";
import {
  buildRosterUtcFetchRange,
  extractWallClockTime,
  formatLocalDateKey,
  formatShiftName,
  formatShiftWindow,
  getPresetUtcIntervalMs,
  intervalsOverlap,
} from "../../src/utils/shiftTimeUtils.js";

test("extractWallClockTime & formatShiftWindow preserve UTC wall-clock hours without +7h double shift", () => {
  assert.equal(extractWallClockTime("2026-12-10T14:00:00+00:00"), "14:00");
  assert.equal(extractWallClockTime("2026-12-10T22:00:00Z"), "22:00");
  assert.equal(
    formatShiftWindow("2026-12-10T14:00:00+00:00", "2026-12-10T22:00:00+00:00"),
    "14:00 – 22:00"
  );
  assert.equal(
    formatShiftWindow("2026-12-13T22:00:00+00:00", "2026-12-14T06:00:00+00:00"),
    "22:00 – 06:00"
  );
});

test("formatShiftName localizes standard shift names in VI and EN", () => {
  assert.equal(formatShiftName("Afternoon Shift", true), "Ca chiều");
  assert.equal(formatShiftName("Morning Shift", true), "Ca sáng");
  assert.equal(formatShiftName("Night Shift", true), "Ca tối / đêm");
  assert.equal(formatShiftName("Ca chiều", false), "Afternoon Shift");
});

test("buildRosterUtcFetchRange buffers Sunday overnight shifts past Monday 06:00Z", () => {
  const { fromDate, toDate } = buildRosterUtcFetchRange("2026-12-07", "2026-12-13");
  assert.equal(fromDate, "2026-12-06T00:00:00.000Z");
  assert.equal(toDate, "2026-12-15T00:00:00.000Z");

  // Sunday Night Shift ends Monday 2026-12-14T06:00:00Z -> must fit inside [fromDate, toDate]
  const sundayNightEndMs = Date.parse("2026-12-14T06:00:00.000Z");
  assert.ok(sundayNightEndMs <= Date.parse(toDate));
});

test("getPresetUtcIntervalMs handles cross-midnight Night Shift and 24h Shift correctly", () => {
  const night = getPresetUtcIntervalMs("2026-12-13", { startHour: 22, endHour: 30 });
  assert.equal(night.startDate.toISOString(), "2026-12-13T22:00:00.000Z");
  assert.equal(night.endDate.toISOString(), "2026-12-14T06:00:00.000Z");
  assert.equal((night.endsAtMs - night.startsAtMs) / 3600000, 8);

  const shift24h = getPresetUtcIntervalMs("2026-12-07", { startHour: 8, endHour: 32 });
  assert.equal(shift24h.startDate.toISOString(), "2026-12-07T08:00:00.000Z");
  assert.equal(shift24h.endDate.toISOString(), "2026-12-08T08:00:00.000Z");
  assert.equal((shift24h.endsAtMs - shift24h.startsAtMs) / 3600000, 24);
});

test("intervalsOverlap detects true overlaps while allowing back-to-back shifts", () => {
  const morning = getPresetUtcIntervalMs("2026-12-10", { startHour: 6, endHour: 14 });
  const afternoon = getPresetUtcIntervalMs("2026-12-10", { startHour: 14, endHour: 22 });
  const fullDay = getPresetUtcIntervalMs("2026-12-10", { startHour: 8, endHour: 32 });

  // 06:00-14:00 and 14:00-22:00 touch at 14:00 -> NOT overlapping
  assert.equal(intervalsOverlap(morning.startsAtMs, morning.endsAtMs, afternoon.startsAtMs, afternoon.endsAtMs), false);
  // 06:00-14:00 and 08:00-08:00(+1d) -> overlapping
  assert.equal(intervalsOverlap(morning.startsAtMs, morning.endsAtMs, fullDay.startsAtMs, fullDay.endsAtMs), true);
});

test("formatLocalDateKey formats YYYY-MM-DD consistently", () => {
  const sample = new Date(2026, 11, 7, 1, 30, 0); // Dec 7, 2026 01:30 local
  assert.equal(formatLocalDateKey(sample), "2026-12-07");
});
