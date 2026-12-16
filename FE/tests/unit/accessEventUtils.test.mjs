import test from "node:test";
import assert from "node:assert/strict";
import {
  ACCESS_RESULT_OPTIONS,
  CLIENT_SEARCH_PAGE_SIZE,
  DEFAULT_ACCESS_PAGE_SIZE,
  buildAccessEventsCsvData,
  buildAccessEventsQueryParams,
  filterAccessEventsLocally,
  normalizeAccessResultKey,
  normalizeFacilityUnits,
  resolveUnitSearch,
  summarizeAccessEvents,
} from "../../src/utils/accessEventUtils.js";

const SAMPLE_UNITS = [
  { unitId: 10, unitCode: "B-101", physicalStatus: "occupied", customerName: "Nguyễn Đăng Phú", currentAgreementNo: "AGR-HCM-20261216-0011" },
  { unitId: 3, unitCode: "A-103", physicalStatus: "occupied", customerName: "Nguyễn Đăng Phú", currentAgreementNo: "AGR-HCM-20261214-0004" },
  { unitId: 5, unitCode: "A-105", physicalStatus: "available", customerName: "", currentAgreementNo: "" },
  { unitId: 10, unitCode: "B-101", physicalStatus: "occupied", customerName: "Nguyễn Đăng Phú" }, // duplicate id ignored
];

const SAMPLE_EVENTS = [
  {
    id: 1,
    storageUnitId: 10,
    unitCode: "B-101",
    agreementNo: "AGR-HCM-20261216-0011",
    accessPointName: "Main vehicle gate",
    actorName: "Nguyễn Đăng Phú",
    result: "granted",
    reason: "Unit door opened by customer",
    occurredAt: "2026-12-16T02:08:28Z",
  },
  {
    id: 2,
    storageUnitId: 3,
    unitCode: "A-103",
    agreementNo: "AGR-HCM-20261214-0004",
    accessPointName: "Main vehicle gate",
    actorName: "Nguyễn Đăng Phú",
    result: "denied",
    reason: "Invalid PIN entered",
    occurredAt: "2026-12-14T01:39:54Z",
  },
  {
    id: 3,
    storageUnitId: 5,
    unitCode: "A-105",
    agreementNo: "AGR-HCM-20261210-0002",
    accessPointName: "Corridor B",
    actorName: "Trần Minh Anh",
    result: "error",
    reason: "Lock controller timeout",
    occurredAt: "2026-12-10T04:10:00Z",
  },
];

test("ACCESS_RESULT_OPTIONS aligns with backend AccessEvent.Result values", () => {
  assert.deepEqual(ACCESS_RESULT_OPTIONS, ["", "granted", "denied", "error"]);
  assert.equal(normalizeAccessResultKey("granted"), "granted");
  assert.equal(normalizeAccessResultKey("SUCCESS"), "granted");
  assert.equal(normalizeAccessResultKey("denied"), "denied");
  assert.equal(normalizeAccessResultKey("error"), "error");
  assert.equal(normalizeAccessResultKey("failed"), "error");
});

test("normalizeFacilityUnits deduplicates and sorts unit codes naturally", () => {
  const units = normalizeFacilityUnits(SAMPLE_UNITS);
  assert.deepEqual(
    units.map((u) => u.unitCode),
    ["A-103", "A-105", "B-101"]
  );
  assert.equal(units[0].id, 3);
  assert.equal(units[2].id, 10);
});

test("resolveUnitSearch resolves exact unit codes regardless of case or hyphens", () => {
  const res1 = resolveUnitSearch("a103", SAMPLE_UNITS);
  assert.equal(res1.exactUnit?.id, 3);
  assert.equal(res1.exactUnit?.unitCode, "A-103");

  const res2 = resolveUnitSearch(" B-101 ", SAMPLE_UNITS);
  assert.equal(res2.exactUnit?.id, 10);

  // Prefix matching multiple units returns chips without forcing single unitId
  const resPrefix = resolveUnitSearch("A-", SAMPLE_UNITS);
  assert.equal(resPrefix.exactUnit, null);
  assert.deepEqual(
    resPrefix.matchedUnits.map((u) => u.unitCode),
    ["A-103", "A-105"]
  );

  // Unique numeric suffix resolves directly to that unit
  const resUniqueNum = resolveUnitSearch("105", SAMPLE_UNITS);
  assert.equal(resUniqueNum.exactUnit?.id, 5);
});

test("buildAccessEventsQueryParams attaches unitId, result, and ISO date range for backend API", () => {
  const params = buildAccessEventsQueryParams({
    facilityId: "2",
    selectedUnitId: "",
    resolvedUnitId: 3,
    result: "granted",
    dateFrom: "2026-12-10",
    dateTo: "2026-12-16",
    page: 2,
  });

  assert.equal(params.facilityId, 2);
  assert.equal(params.unitId, 3);
  assert.equal(params.result, "granted");
  assert.equal(params.page, 2);
  assert.equal(params.pageSize, DEFAULT_ACCESS_PAGE_SIZE);
  assert.ok(typeof params.from === "string" && params.from.endsWith("Z"));
  assert.ok(typeof params.to === "string" && params.to.endsWith("Z"));
  assert.ok(new Date(params.from).getTime() < new Date(params.to).getTime());

  // Unresolved text search expands pageSize to CLIENT_SEARCH_PAGE_SIZE on page 1
  const textParams = buildAccessEventsQueryParams({
    facilityId: "2",
    hasUnresolvedTextFilter: true,
    page: 3,
  });
  assert.equal(textParams.page, 1);
  assert.equal(textParams.pageSize, CLIENT_SEARCH_PAGE_SIZE);
  assert.equal(textParams.unitId, undefined);
});

test("filterAccessEventsLocally filters by unit code, agreement, actor, and skips when serverFilteredByUnit", () => {
  const byCompactUnit = filterAccessEventsLocally(SAMPLE_EVENTS, { query: "b101" });
  assert.deepEqual(byCompactUnit.map((e) => e.id), [1]);

  const byCustomer = filterAccessEventsLocally(SAMPLE_EVENTS, { query: "Trần Minh Anh" });
  assert.deepEqual(byCustomer.map((e) => e.id), [3]);

  const byAgreement = filterAccessEventsLocally(SAMPLE_EVENTS, { query: "20261214-0004" });
  assert.deepEqual(byAgreement.map((e) => e.id), [2]);

  const serverFiltered = filterAccessEventsLocally(SAMPLE_EVENTS, {
    query: "non-matching-label",
    serverFilteredByUnit: true,
  });
  assert.equal(serverFiltered.length, SAMPLE_EVENTS.length);
});

test("summarizeAccessEvents and buildAccessEventsCsvData compute accurate telemetry and CSV rows", () => {
  const summary = summarizeAccessEvents(SAMPLE_EVENTS);
  assert.deepEqual(summary, {
    total: 3,
    granted: 1,
    denied: 1,
    error: 1,
    uniqueUnits: 3,
  });

  const { headers, rows } = buildAccessEventsCsvData(SAMPLE_EVENTS, {
    isVi: true,
    formatDateTime: (v) => v,
    formatResultLabel: (v) => v.toUpperCase(),
  });
  assert.equal(headers.length, 7);
  assert.equal(headers[1], "Ô kho");
  assert.equal(rows.length, 3);
  assert.equal(rows[0][1], "B-101");
  assert.equal(rows[0][5], "GRANTED");
  assert.equal(rows[1][6], "Invalid PIN entered");
});
