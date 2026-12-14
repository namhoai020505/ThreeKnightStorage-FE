import test from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_ROLES,
  CUSTOMER_ROLES,
  MANAGER_ROLES,
  OPERATIONS_ROLES,
  STAFF_ROLES,
  USER_ROLES,
  getDefaultRouteForUser,
  hasAnyRole,
} from "../../src/constants/roles.js";

test("hasAnyRole matches roles case-insensitively across all 5 canonical roles", () => {
  assert.equal(hasAnyRole(["Storage_Customer"], CUSTOMER_ROLES), true);
  assert.equal(hasAnyRole(["FACILITY_STAFF"], STAFF_ROLES), true);
  assert.equal(hasAnyRole(["facility_manager"], MANAGER_ROLES), true);
  assert.equal(hasAnyRole(["BUSINESS_OPERATIONS_MANAGER"], OPERATIONS_ROLES), true);
  assert.equal(hasAnyRole(["system_administrator"], ADMIN_ROLES), true);

  assert.equal(hasAnyRole(["facility_staff"], MANAGER_ROLES), false);
  assert.equal(hasAnyRole(["storage_customer"], ADMIN_ROLES), false);
  assert.equal(hasAnyRole([], CUSTOMER_ROLES), false);
});

test("getDefaultRouteForUser resolves correct landing route for each role", () => {
  assert.equal(getDefaultRouteForUser({ roles: [USER_ROLES.BUSINESS_OPERATIONS_MANAGER] }), "/ops-overview");
  assert.equal(getDefaultRouteForUser({ roles: [USER_ROLES.SYSTEM_ADMINISTRATOR] }), "/admin-users");
  assert.equal(getDefaultRouteForUser({ roles: [USER_ROLES.FACILITY_MANAGER] }), "/manager-dashboard");
  assert.equal(getDefaultRouteForUser({ roles: [USER_ROLES.FACILITY_STAFF] }), "/staff-dashboard");
  assert.equal(getDefaultRouteForUser({ roles: [USER_ROLES.CUSTOMER] }), "/");
  assert.equal(getDefaultRouteForUser(null), "/");
});
