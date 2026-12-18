import test from "node:test";
import assert from "node:assert/strict";
import {
  formatPolicyTypeLabel,
  parsePolicyContentEntries,
} from "../../src/utils/policyFormatUtils.js";

test("formatPolicyTypeLabel converts all known policy types into bilingual labels", () => {
  assert.equal(formatPolicyTypeLabel("rental_terms", true), "Điều khoản thuê");
  assert.equal(formatPolicyTypeLabel("rental_terms", false), "Rental Terms");
  assert.equal(formatPolicyTypeLabel("cancellation", true), "Hủy đặt chỗ / hợp đồng");
  assert.equal(formatPolicyTypeLabel("deposit", true), "Tiền cọc");
  assert.equal(formatPolicyTypeLabel("move_out", true), "Trả kho & nghiệm thu");
  assert.equal(formatPolicyTypeLabel("overdue", true), "Quá hạn & nhắc nợ");
  assert.equal(formatPolicyTypeLabel("renewal", true), "Gia hạn hợp đồng");
  assert.equal(formatPolicyTypeLabel("fee_waiver", true), "Miễn giảm phí");
  assert.equal(formatPolicyTypeLabel("transfer", true), "Chuyển đổi kho");
  assert.equal(formatPolicyTypeLabel("custom_rule_x", true), "Custom Rule X");
});

test("parsePolicyContentEntries formats seeded database JSON policies cleanly in VI and EN", () => {
  const rentalTerms = parsePolicyContentEntries(
    '{"minimum_months":1,"billing_cycle":"monthly","basic_cleaning_included":false}',
    true
  );
  assert.deepEqual(
    rentalTerms.map((e) => `${e.label}: ${e.value}`),
    [
      "Thời hạn thuê tối thiểu: 1 tháng",
      "Chu kỳ thanh toán: Hàng tháng",
      "Bao gồm vệ sinh cơ bản: Không",
    ]
  );

  const deposit = parsePolicyContentEntries(
    '{"refund_after_checkout":1,"manager_approval":1}',
    true
  );
  assert.deepEqual(
    deposit.map((e) => `${e.label}: ${e.value}`),
    [
      "Hoàn cọc sau trả kho: Có",
      "Quản lý duyệt hoàn cọc: Bắt buộc",
    ]
  );

  const overdueEn = parsePolicyContentEntries(
    '{"grace_days":0,"late_fee_from_day":1,"suspend_access_from_day":1,"default_after_days":30}',
    false
  );
  assert.deepEqual(
    overdueEn.map((e) => `${e.label}: ${e.value}`),
    [
      "Grace period: 0 days",
      "Late fee starts on: Overdue day 1",
      "PIN access locked on: Overdue day 1",
      "Default / liquidation after: 30 days",
    ]
  );
});

test("parsePolicyContentEntries returns null on malformed JSON and humanizes unknown keys", () => {
  assert.equal(parsePolicyContentEntries("{invalid json", true), null);

  const custom = parsePolicyContentEntries('{"custom_check_enabled":true,"extra_note":"VIP"}', true);
  assert.deepEqual(
    custom.map((e) => `${e.label}: ${e.value}`),
    ["Custom Check Enabled: Có", "Extra Note: VIP"]
  );
});
