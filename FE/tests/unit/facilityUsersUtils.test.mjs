import test from "node:test";
import assert from "node:assert/strict";
import {
  enrichFacilityCustomers,
  filterFacilityCustomers,
  filterFacilityStaff,
  formatStaffPositionLabel,
  resolveStaffIsActive,
  resolveStaffPositionValue,
  summarizeFacilityUsers,
} from "../../src/utils/facilityUsersUtils.js";

test("formatStaffPositionLabel and resolveStaffPositionValue map raw backend role codes cleanly", () => {
  assert.equal(formatStaffPositionLabel({ assignmentRole: "facility_staff" }, true), "Nhân viên cơ sở");
  assert.equal(formatStaffPositionLabel({ assignmentRole: "facility_staff" }, false), "Facility Staff");
  assert.equal(formatStaffPositionLabel({ position: "maintenance_staff" }, true), "Nhân viên bảo trì");
  assert.equal(resolveStaffPositionValue("facility_staff"), "Nhân viên cơ sở (Facility Staff)");
  assert.equal(resolveStaffPositionValue("security_staff"), "Nhân viên an ninh (Security Staff)");
});

test("resolveStaffIsActive prioritizes userStatus over employmentStatus when isActive is absent", () => {
  assert.equal(resolveStaffIsActive({ userStatus: "inactive", employmentStatus: "active" }), false);
  assert.equal(resolveStaffIsActive({ userStatus: "active", employmentStatus: "inactive" }), true);
  assert.equal(resolveStaffIsActive({ isActive: false, userStatus: "active" }), false);
  assert.equal(resolveStaffIsActive({ employmentStatus: "inactive" }), false);
});

test("enrichFacilityCustomers merges agreement units, overdue status, and balances accurately", () => {
  const customers = [
    {
      customerId: 17,
      fullName: "Nguyễn Đăng Phú",
      email: "boyhayhaha12345@gmail.com",
      phoneNumber: "0916781778",
      totalAgreements: 3,
      activeAgreements: 2,
      totalReservations: 3,
    },
    {
      customerId: 14,
      fullName: "Trần Quốc Bảo (Khách Quá Hạn)",
      email: "overdue@gmail.com",
      phoneNumber: "0988889999",
      totalAgreements: 2,
      activeAgreements: 0,
      totalReservations: 2,
    },
  ];

  const agreements = [
    {
      id: 101,
      agreementNo: "AGR-HCM-20261214-0004",
      customerId: 17,
      unitCode: "A-103",
      status: "active",
      outstandingBalance: 0,
      createdAt: "2026-12-14T02:00:00Z",
    },
    {
      id: 102,
      agreementNo: "AGR-HCM-20261216-0011",
      customerId: 17,
      unitCode: "B-101",
      status: "active",
      outstandingBalance: 0,
      createdAt: "2026-12-16T01:00:00Z",
    },
    {
      id: 90,
      agreementNo: "AGR-HCM-20261101-0001",
      customerId: 14,
      unitCode: "A-105",
      status: "overdue",
      outstandingBalance: 1500000,
      createdAt: "2026-11-01T01:00:00Z",
    },
    {
      id: 88,
      agreementNo: "AGR-HCM-20260901-0002",
      customerId: 14,
      unitCode: "A-102",
      status: "terminated",
      outstandingBalance: 0,
      createdAt: "2026-09-01T01:00:00Z",
    },
  ];

  const enriched = enrichFacilityCustomers(customers, agreements);
  const phu = enriched.find((c) => c.customerId === 17);
  const bao = enriched.find((c) => c.customerId === 14);

  assert.equal(phu.derivedStatus, "active");
  assert.deepEqual(phu.activeUnits, ["B-101", "A-103"]);
  assert.equal(phu.activeAgreements, 2);
  assert.equal(phu.totalAgreements, 3);

  // Overdue customer must be labeled overdue (not wrongly "moved_out")
  assert.equal(bao.derivedStatus, "overdue");
  assert.equal(bao.overdueAgreements, 1);
  assert.deepEqual(bao.activeUnits, ["A-105"]);
  assert.equal(bao.outstandingBalance, 1500000);

  // Search by unit code & agreement number now works!
  assert.equal(filterFacilityCustomers(enriched, { search: "b-101" }).length, 1);
  assert.equal(filterFacilityCustomers(enriched, { search: "AGR-HCM-20261101" }).length, 1);
  assert.equal(filterFacilityCustomers(enriched, { statusFilter: "overdue" }).length, 1);
});

test("summarizeFacilityUsers and filterFacilityStaff compute synchronized directory metrics", () => {
  const staff = [
    { userId: 11, employeeCode: "STF-HCM-01", fullName: "Lê Thị Mai", assignmentRole: "facility_staff", userStatus: "active" },
    { userId: 18, employeeCode: "STF-HCM-02", fullName: "Phú Nguyễn", assignmentRole: "facility_staff", userStatus: "inactive" },
  ];
  const customers = enrichFacilityCustomers(
    [
      { customerId: 1, fullName: "Khách A", totalAgreements: 1, activeAgreements: 1 },
      { customerId: 2, fullName: "Khách B", totalAgreements: 1, activeAgreements: 0 },
      { customerId: 3, fullName: "Khách C", totalAgreements: 0, activeAgreements: 0, totalReservations: 1 },
    ],
    [{ id: 10, customerId: 2, unitCode: "C-101", status: "overdue", outstandingBalance: 500000 }]
  );

  const summary = summarizeFacilityUsers(staff, customers);
  assert.deepEqual(summary, {
    totalStaff: 2,
    activeStaff: 1,
    inactiveStaff: 1,
    totalCustomers: 3,
    activeCustomers: 1,
    overdueCustomers: 1,
    reservedCustomers: 1,
    movedOutCustomers: 0,
  });

  assert.equal(filterFacilityStaff(staff, { search: "STF-HCM-02", isVi: true }).length, 1);
  assert.equal(filterFacilityStaff(staff, { search: "nhân viên cơ sở", isVi: true }).length, 2);
  assert.equal(filterFacilityStaff(staff, { statusFilter: "active", isVi: true }).length, 1);
});
