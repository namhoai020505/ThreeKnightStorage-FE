import test from "node:test";
import assert from "node:assert/strict";
import {
  PCCC_CHECKLIST_ITEMS,
  PCCC_SUBJECT_PREFIX,
  buildPcccTicketPayload,
  formatPcccChecklistReport,
  formatPcccDisplaySubject,
  isPcccInspectionTicket,
} from "../../src/constants/pcccInspection.js";

test("buildPcccTicketPayload uses [INTERNAL] [PCCC] prefix so customers never see internal safety rounds", () => {
  const payload = buildPcccTicketPayload({
    facilityId: 2,
    frequency: "weekly",
    zone: "all_facility",
    assignedStaffId: 15,
    priority: "high",
    customNotes: "Kiểm tra bình CO2 hành lang A",
    isVi: true,
  });

  assert.equal(payload.facilityId, 2);
  assert.equal(payload.category, "maintenance");
  assert.equal(payload.storageUnitId, null);
  assert.equal(payload.assignToStaffId, 15);
  assert.equal(payload.assignToEmployeeId, 15);
  assert.ok(payload.subject.startsWith(PCCC_SUBJECT_PREFIX));
  assert.ok(payload.description.includes("Kiểm tra bình CO2 hành lang A"));
  assert.equal(isPcccInspectionTicket(payload), true);
  assert.ok(!formatPcccDisplaySubject(payload.subject).startsWith("[INTERNAL]"));
});

test("formatPcccChecklistReport tallies passed and issue items cleanly in VI and EN", () => {
  const statuses = Object.fromEntries(PCCC_CHECKLIST_ITEMS.map((i) => [i.id, "pass"]));
  statuses.extinguishers = "issue";

  const viReport = formatPcccChecklistReport(statuses, "Bình CO2 #3 áp suất thấp", true);
  assert.ok(viReport.includes("Đạt: 5/6 | Cần xử lý: 1"));
  assert.ok(viReport.includes("[CẦN XỬ LÝ]"));
  assert.ok(viReport.includes("Bình CO2 #3 áp suất thấp"));

  const enReport = formatPcccChecklistReport(statuses, "CO2 #3 low pressure", false);
  assert.ok(enReport.includes("Passed: 5/6 | Issues: 1"));
  assert.ok(enReport.includes("[ISSUE]"));
});
