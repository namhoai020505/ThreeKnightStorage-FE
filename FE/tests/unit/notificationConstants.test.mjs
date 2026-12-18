import test from "node:test";
import assert from "node:assert/strict";
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CATEGORY_META,
  getNotificationMeta,
  resolveNotificationTarget,
} from "../../src/constants/notificationConstants.js";
import { USER_ROLES } from "../../src/constants/roles.js";

test("NOTIFICATION_CATEGORY_META provides both Vietnamese and English labels for every concrete category", () => {
  const concreteCategories = Object.values(NOTIFICATION_CATEGORIES).filter(
    (c) => c !== NOTIFICATION_CATEGORIES.ALL
  );
  for (const key of concreteCategories) {
    const meta = NOTIFICATION_CATEGORY_META[key];
    assert.ok(meta, `Missing metadata for category ${key}`);
    assert.ok(meta.label?.length > 0, `Missing VI label for ${key}`);
    assert.ok(meta.labelEn?.length > 0, `Missing EN label for ${key}`);
  }
});

test("resolveNotificationTarget routes compensation claim notifications strictly within 5-role RBAC", () => {
  const claimNotif = { templateCode: "compensation_claim_submitted" };

  assert.equal(resolveNotificationTarget(claimNotif, [USER_ROLES.CUSTOMER]), "/compensation-claims");
  assert.equal(resolveNotificationTarget(claimNotif, [USER_ROLES.FACILITY_STAFF]), "/staff-dashboard");
  assert.equal(resolveNotificationTarget(claimNotif, [USER_ROLES.FACILITY_MANAGER]), "/manager-compensation-claims");
  assert.equal(resolveNotificationTarget(claimNotif, [USER_ROLES.BUSINESS_OPERATIONS_MANAGER]), "/ops-compensation-claims");
  assert.equal(resolveNotificationTarget(claimNotif, [USER_ROLES.SYSTEM_ADMINISTRATOR]), "/admin-compensation-claims");
});

test("resolveNotificationTarget never routes staff or admin into forbidden operations/manager routes", () => {
  const policyNotif = { templateCode: "policy_version_published_internal" };

  assert.equal(resolveNotificationTarget(policyNotif, [USER_ROLES.BUSINESS_OPERATIONS_MANAGER]), "/ops-policies");
  assert.equal(resolveNotificationTarget(policyNotif, [USER_ROLES.FACILITY_MANAGER]), "/manager-pricing");
  assert.equal(resolveNotificationTarget(policyNotif, [USER_ROLES.FACILITY_STAFF]), "/staff-dashboard");
  assert.equal(resolveNotificationTarget(policyNotif, [USER_ROLES.SYSTEM_ADMINISTRATOR]), "/admin-audit-log");
  assert.equal(resolveNotificationTarget({ templateCode: "policy_version_published_customer" }, [USER_ROLES.CUSTOMER]), "/units");
});

test("resolveNotificationTarget routes transfer, overdue, and payment templates accurately", () => {
  assert.equal(resolveNotificationTarget({ templateCode: "payment_confirmed", data: {} }, [USER_ROLES.CUSTOMER]), "/billing");
  assert.equal(
    resolveNotificationTarget({ templateCode: "payment_confirmed", data: { reservationId: 42 } }, [USER_ROLES.CUSTOMER]),
    "/reservations/42"
  );
  assert.equal(
    resolveNotificationTarget({ templateCode: "incoming_cross_facility_transfer_requested" }, [USER_ROLES.FACILITY_MANAGER]),
    "/manager-transfer-requests"
  );
  assert.equal(resolveNotificationTarget({ templateCode: "transfer_approved_customer" }, [USER_ROLES.CUSTOMER]), "/my-units");
  assert.equal(resolveNotificationTarget({ templateCode: "rental_overdue_7d" }, [USER_ROLES.FACILITY_STAFF]), "/staff-dashboard");
  assert.equal(resolveNotificationTarget({ templateCode: "rental_overdue_7d" }, [USER_ROLES.FACILITY_MANAGER]), "/manager-delinquent-cases");
  assert.equal(resolveNotificationTarget({ templateCode: "promotion_launched" }, [USER_ROLES.CUSTOMER]), "/vouchers");
  assert.equal(resolveNotificationTarget({ templateCode: "promotion_launched_internal" }, [USER_ROLES.FACILITY_MANAGER]), "/manager-pricing?tab=promotions");
  assert.equal(resolveNotificationTarget({ templateCode: "promotion_launched_internal" }, [USER_ROLES.FACILITY_STAFF]), "/staff-dashboard");
  assert.equal(resolveNotificationTarget({ templateCode: "promotion_launched_internal" }, [USER_ROLES.BUSINESS_OPERATIONS_MANAGER]), "/ops-promotions");
  assert.equal(getNotificationMeta("promotion_launched_internal").color, "emerald");
  assert.equal(getNotificationMeta("rental_overdue_7d").category, "overdue");
});
