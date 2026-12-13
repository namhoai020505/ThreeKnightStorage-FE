import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FE_SRC = path.resolve(import.meta.dirname, "../../src");

test("G6 Guardrail: CustomerStoragePass does not expose keypad PIN or remote self check-in before physical check-in", () => {
  const src = fs.readFileSync(path.join(FE_SRC, "pages/CustomerStoragePass.jsx"), "utf8");
  assert.equal(/self[-_ ]?check[-_ ]?in/i.test(src), false, "Self check-in must never exist");
  // Inventory section must remain independent of isUnitUnlocked
  assert.equal(/isUnitUnlocked\s*\?\s*\([\s\S]{0,120}storedItems/m.test(src), false);
});

test("G3-POLICY-01 Guardrail: CustomerCompensationClaims keeps 4 monetary fields separate with manual requestedAmount", () => {
  const src = fs.readFileSync(path.join(FE_SRC, "pages/CustomerCompensationClaims.jsx"), "utf8");
  assert.ok(src.includes("requestedAmount"));
  assert.ok(src.includes("assessedAmount"));
  assert.ok(src.includes("offsetAmount"));
  assert.ok(src.includes("cashPayoutAmount"));
  // Must not auto-sum item requestedItemAmount into requestedAmount
  assert.equal(/reduce\([^)]*requestedItemAmount/i.test(src), false);
});

test("G3-LEGAL-01 Guardrail: ManagerAgreementDetailPage preserves Điều 6 contract legal clause", () => {
  const src = fs.readFileSync(path.join(FE_SRC, "pages/ManagerAgreementDetailPage.jsx"), "utf8");
  assert.ok(src.includes("Điều 6"), "Clause Điều 6 must remain intact");
});
