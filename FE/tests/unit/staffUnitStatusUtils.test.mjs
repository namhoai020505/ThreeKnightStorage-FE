import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  STAFF_UNIT_STATUS_META,
  STAFF_UNIT_STATUS_ORDER,
  filterStaffUnits,
  getStaffUnitStatusMeta,
  normalizeStaffUnitRecord,
  normalizeStaffUnitStatus,
  summarizeStaffUnitStatuses,
} from "../../src/utils/staffUnitStatusUtils.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const viLocale = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../../src/locales/vi.json"), "utf8")
);
const enLocale = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../../src/locales/en.json"), "utf8")
);

test("normalizeStaffUnitStatus reads BE physicalStatus and legacy status aliases", () => {
  assert.equal(normalizeStaffUnitStatus({ unitId: 1, physicalStatus: "available" }), "available");
  assert.equal(normalizeStaffUnitStatus({ unitId: 2, physicalStatus: "Occupied" }), "occupied");
  assert.equal(normalizeStaffUnitStatus({ unitId: 3, PhysicalStatus: "RESERVED" }), "reserved");
  assert.equal(normalizeStaffUnitStatus({ unitId: 4, physicalStatus: "pending_inspection" }), "pending_inspection");
  assert.equal(normalizeStaffUnitStatus({ unitId: 5, physicalStatus: "under_inspection" }), "pending_inspection");
  assert.equal(normalizeStaffUnitStatus({ unitId: 6, physicalStatus: "cleaning" }), "cleaning");
  assert.equal(normalizeStaffUnitStatus({ unitId: 7, physicalStatus: "under_maintenance" }), "maintenance");
  assert.equal(normalizeStaffUnitStatus({ unitId: 8, physicalStatus: "damaged" }), "maintenance");
  assert.equal(normalizeStaffUnitStatus({ unitId: 9, physicalStatus: "out_of_service" }), "out_of_service");
  assert.equal(normalizeStaffUnitStatus({ unitId: 10, status: "vacant" }), "available");
  assert.equal(normalizeStaffUnitStatus({ unitId: 11, status: "rented" }), "occupied");
  assert.equal(normalizeStaffUnitStatus({ unitId: 12 }), "unknown");
});

test("normalizeStaffUnitRecord populates both status and physicalStatus for v1 StaffUnitGridDto payloads", () => {
  const raw = {
    unitId: 102,
    unitCode: "A-102",
    physicalStatus: "occupied",
    customerName: "Trần Quốc Bảo",
  };
  const normalized = normalizeStaffUnitRecord(raw);
  assert.equal(normalized.physicalStatus, "occupied");
  assert.equal(normalized.status, "occupied");
  assert.equal(normalized.customerName, "Trần Quốc Bảo");
});

test("summarizeStaffUnitStatuses counts all canonical statuses accurately from physicalStatus-only DTOs", () => {
  const sampleUnits = [
    { unitId: 1, unitCode: "A-101", physicalStatus: "available" },
    { unitId: 2, unitCode: "A-102", physicalStatus: "occupied", customerName: "Trần Quốc Bảo" },
    { unitId: 3, unitCode: "A-103", physicalStatus: "reserved" },
    { unitId: 4, unitCode: "A-104", physicalStatus: "occupied", customerName: "Nguyễn Đăng Phú" },
    { unitId: 5, unitCode: "A-105", physicalStatus: "cleaning" },
    { unitId: 6, unitCode: "A-106", physicalStatus: "maintenance" },
    { unitId: 7, unitCode: "A-107", physicalStatus: "under_maintenance" },
    { unitId: 8, unitCode: "A-108", physicalStatus: "pending_inspection" },
    { unitId: 9, unitCode: "A-109", physicalStatus: "out_of_service" },
    { unitId: 10, unitCode: "A-110", physicalStatus: "available" },
  ];

  const summary = summarizeStaffUnitStatuses(sampleUnits);
  assert.equal(summary.total, 10);
  assert.equal(summary.available, 2);
  assert.equal(summary.occupied, 2);
  assert.equal(summary.reserved, 1);
  assert.equal(summary.cleaning, 1);
  assert.equal(summary.maintenance, 2);
  assert.equal(summary.pending_inspection, 1);
  assert.equal(summary.out_of_service, 1);
  assert.equal(summary.occupancyRate, 20);
});

test("filterStaffUnits filters accurately by status pill and search term", () => {
  const sampleUnits = [
    { unitId: 1, unitCode: "A-101", unitTypeName: "Small Dry 3m2", physicalStatus: "available" },
    { unitId: 2, unitCode: "A-102", unitTypeName: "Small Dry 3m2", physicalStatus: "occupied", customerName: "Trần Quốc Bảo" },
    { unitId: 3, unitCode: "A-103", unitTypeName: "Mini 1m2", physicalStatus: "reserved", customerName: "Lê Minh" },
    { unitId: 4, unitCode: "A-104", unitTypeName: "Mini 1m2", physicalStatus: "under_maintenance" },
    { unitId: 5, unitCode: "A-105", unitTypeName: "Medium 6m2", physicalStatus: "pending_inspection" },
  ];

  assert.equal(filterStaffUnits(sampleUnits, "all", "").length, 5);
  assert.deepEqual(
    filterStaffUnits(sampleUnits, "occupied", "").map((u) => u.unitCode),
    ["A-102"]
  );
  assert.deepEqual(
    filterStaffUnits(sampleUnits, "reserved", "").map((u) => u.unitCode),
    ["A-103"]
  );
  assert.deepEqual(
    filterStaffUnits(sampleUnits, "maintenance", "").map((u) => u.unitCode),
    ["A-104"]
  );
  assert.deepEqual(
    filterStaffUnits(sampleUnits, "pending_inspection", "").map((u) => u.unitCode),
    ["A-105"]
  );
  assert.deepEqual(
    filterStaffUnits(sampleUnits, "all", "quốc bảo").map((u) => u.unitCode),
    ["A-102"]
  );
});

test("every canonical staff unit status has complete metadata and matching vi/en locale entries", () => {
  for (const statusKey of STAFF_UNIT_STATUS_ORDER) {
    const meta = getStaffUnitStatusMeta(statusKey);
    assert.ok(STAFF_UNIT_STATUS_META[statusKey], `missing metadata for ${statusKey}`);
    assert.ok(meta.vi.length > 0);
    assert.ok(meta.en.length > 0);
    assert.ok(viLocale[meta.i18nKey], `missing vi locale key ${meta.i18nKey}`);
    assert.ok(enLocale[meta.i18nKey], `missing en locale key ${meta.i18nKey}`);
  }
});
