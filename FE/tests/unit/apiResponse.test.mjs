import test from "node:test";
import assert from "node:assert/strict";
import { enc, toList, unwrap, unwrapRequired } from "../../src/services/api/apiResponse.js";

test("unwrap returns data on success and throws formatted errors on failure", () => {
  assert.deepEqual(unwrap({ success: true, data: { id: 10 } }), { id: 10 });
  assert.equal(unwrap({ success: true, data: null }), null);

  assert.throws(
    () => unwrap({ success: false, message: "Custom error message" }),
    /Custom error message/
  );

  assert.throws(
    () =>
      unwrap({
        success: false,
        message: "One or more validation errors occurred.",
        errors: { Phone: ["Invalid phone"], Cccd: ["Must be 12 digits"] },
      }),
    /Invalid phone • Must be 12 digits/
  );
});

test("unwrapRequired throws when data is null or undefined", () => {
  assert.throws(
    () => unwrapRequired({ success: true, data: null }, "Empty data"),
    /Empty data/
  );
  assert.deepEqual(unwrapRequired({ success: true, data: [] }), []);
});

test("toList normalizes arrays and paged { items } payloads", () => {
  assert.deepEqual(toList([1, 2, 3]), [1, 2, 3]);
  assert.deepEqual(toList({ items: [{ id: 1 }], totalCount: 1 }), [{ id: 1 }]);
  assert.deepEqual(toList(null), []);
});

test("enc safely encodes route path segments", () => {
  assert.equal(enc("AGR/2026#1"), "AGR%2F2026%231");
});
