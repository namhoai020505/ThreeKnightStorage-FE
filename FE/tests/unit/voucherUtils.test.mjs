import test from "node:test";
import assert from "node:assert/strict";
import {
  formatVoucherBadgeValue,
  formatVoucherDiscountSummary,
  formatVoucherDropdownOption,
  formatPromotionRuleLabel,
  getVoucherBucket,
  filterCustomerVouchers,
  consumePendingVoucherCode,
} from "../../src/utils/voucherUtils.js";

test("formatVoucherBadgeValue formats percentage, fixed amount (K/M), and free_days accurately", () => {
  assert.equal(formatVoucherBadgeValue({ discountType: "percentage", discountValue: 15 }, true), "-15%");
  assert.equal(formatVoucherBadgeValue({ discountType: "fixed_amount", discountValue: 200000 }, true), "-200K");
  assert.equal(formatVoucherBadgeValue({ discountType: "fixed_amount", discountValue: 1500000 }, true), "-1.5M");
  assert.equal(formatVoucherBadgeValue({ discountType: "fixed_amount", discountValue: 1000000 }, false), "-1M");
  assert.equal(formatVoucherBadgeValue({ discountType: "free_days", discountValue: 7 }, true), "+7 ngày");
  assert.equal(formatVoucherBadgeValue({ discountType: "free_days", discountValue: 7 }, false), "+7d");
});

test("formatVoucherDiscountSummary renders bilingual discount summaries with max cap", () => {
  const pctWithCap = { discountType: "percentage", discountValue: 20, maxDiscountAmount: 300000 };
  assert.match(formatVoucherDiscountSummary(pctWithCap, true), /Giảm 20%.*tối đa.*300\.000 đ/);
  assert.match(formatVoucherDiscountSummary(pctWithCap, false), /20% off.*max.*300,000 VND/);

  const freeDays = { discountType: "free_days", discountValue: 10 };
  assert.equal(formatVoucherDiscountSummary(freeDays, true), "Tặng 10 ngày thuê miễn phí");
  assert.equal(formatVoucherDiscountSummary(freeDays, false), "10 free rental days");
});

test("formatVoucherDropdownOption appends ineligible reason when promotion is not eligible", () => {
  const eligible = {
    code: "SUMMER20",
    name: "Ưu đãi hè",
    discountType: "percentage",
    discountValue: 20,
    isEligible: true,
  };
  assert.equal(formatVoucherDropdownOption(eligible, true), "SUMMER20 — Ưu đãi hè (Giảm 20%)");

  const ineligible = {
    code: "LONGTERM15",
    name: "Thuê dài hạn",
    discountType: "percentage",
    discountValue: 15,
    isEligible: false,
    ineligibleReason: "Áp dụng từ 3 tháng trở lên",
  };
  assert.equal(
    formatVoucherDropdownOption(ineligible, true),
    "LONGTERM15 — Thuê dài hạn (Giảm 15%) · [Áp dụng từ 3 tháng trở lên]"
  );
});

test("getVoucherBucket classifies eligible, expiring_soon, upcoming, expired, exhausted, and ineligible vouchers", () => {
  const now = new Date("2026-12-17T00:00:00Z");

  assert.equal(
    getVoucherBucket({ validFrom: "2026-12-01T00:00:00Z", validTo: "2027-01-30T00:00:00Z", isEligible: true }, now),
    "eligible"
  );
  assert.equal(
    getVoucherBucket({ validFrom: "2026-12-01T00:00:00Z", validTo: "2026-12-20T00:00:00Z", isEligible: true }, now),
    "expiring_soon"
  );
  assert.equal(
    getVoucherBucket({ validFrom: "2026-12-25T00:00:00Z", validTo: "2027-01-25T00:00:00Z", isEligible: false }, now),
    "upcoming"
  );
  assert.equal(
    getVoucherBucket({ validFrom: "2026-11-01T00:00:00Z", validTo: "2026-12-01T00:00:00Z", isEligible: false }, now),
    "expired"
  );
  assert.equal(
    getVoucherBucket(
      { validFrom: "2026-12-01T00:00:00Z", validTo: "2027-01-30T00:00:00Z", remainingUses: 0, isEligible: false },
      now
    ),
    "exhausted"
  );
  assert.equal(
    getVoucherBucket(
      { validFrom: "2026-12-01T00:00:00Z", validTo: "2027-01-30T00:00:00Z", customerRemainingUses: 0, isEligible: false },
      now
    ),
    "exhausted"
  );
  assert.equal(
    getVoucherBucket({ validFrom: "2026-12-01T00:00:00Z", validTo: "2027-01-30T00:00:00Z", isEligible: false }, now),
    "ineligible"
  );
});

test("filterCustomerVouchers filters by tab bucket and search text across code, name, and rules", () => {
  const now = new Date("2026-12-17T00:00:00Z");
  const vouchers = [
    {
      code: "WELCOME10",
      name: "Khách hàng mới",
      validFrom: "2026-12-01T00:00:00Z",
      validTo: "2027-02-01T00:00:00Z",
      isEligible: true,
      rules: [{ displayLabel: "Chỉ dành cho khách hàng mới" }],
    },
    {
      code: "FLASH3D",
      name: "Flash Sale",
      validFrom: "2026-12-01T00:00:00Z",
      validTo: "2026-12-20T00:00:00Z",
      isEligible: true,
      rules: [{ displayLabel: "Cơ sở Thủ Đức" }],
    },
    {
      code: "EXHAUSTED50",
      name: "Đã hết suất",
      validFrom: "2026-12-01T00:00:00Z",
      validTo: "2027-02-01T00:00:00Z",
      remainingUses: 0,
      isEligible: false,
      rules: [],
    },
  ];

  assert.equal(filterCustomerVouchers(vouchers, "all", "", now).length, 3);
  assert.deepEqual(
    filterCustomerVouchers(vouchers, "eligible", "", now).map((v) => v.code),
    ["WELCOME10", "FLASH3D"]
  );
  assert.deepEqual(
    filterCustomerVouchers(vouchers, "expiring_soon", "", now).map((v) => v.code),
    ["FLASH3D"]
  );
  assert.deepEqual(
    filterCustomerVouchers(vouchers, "unavailable", "", now).map((v) => v.code),
    ["EXHAUSTED50"]
  );
  assert.deepEqual(
    filterCustomerVouchers(vouchers, "all", "thủ đức", now).map((v) => v.code),
    ["FLASH3D"]
  );
});

test("consumePendingVoucherCode normalizes URL query parameter to uppercase", () => {
  const params = new URLSearchParams("facilityId=1&promo=  summer20  ");
  assert.equal(consumePendingVoucherCode(params), "SUMMER20");
  assert.equal(consumePendingVoucherCode(new URLSearchParams("")), "");
});

test("formatPromotionRuleLabel converts raw rule syntax into readable bilingual labels", () => {
  const facilities = [{ id: 1, code: "HCM-TD", name: "Kho Thủ Đức" }];
  const unitTypes = [{ id: 2, code: "M-DRY", name: "Kho tiêu chuẩn 6m²" }];

  assert.equal(
    formatPromotionRuleLabel({ ruleType: "minimum_months", operator: "gte", ruleValue: "1" }, { isVi: true }),
    "Thuê tối thiểu 1 tháng"
  );
  assert.equal(
    formatPromotionRuleLabel({ ruleType: "minimum_months", operator: "gte", ruleValue: "3" }, { isVi: false }),
    "Min 3 months"
  );
  assert.equal(
    formatPromotionRuleLabel({ ruleType: "facility", operator: "eq", ruleValue: "1" }, { facilities, isVi: true }),
    "Cơ sở: Kho Thủ Đức"
  );
  assert.equal(
    formatPromotionRuleLabel({ ruleType: "unit_type", operator: "eq", ruleValue: "2" }, { unitTypes, isVi: true }),
    "Loại kho: Kho tiêu chuẩn 6m²"
  );
  assert.equal(
    formatPromotionRuleLabel({ ruleType: "new_customer", operator: "eq", ruleValue: "true" }, { isVi: true }),
    "Chỉ khách hàng mới"
  );
});
