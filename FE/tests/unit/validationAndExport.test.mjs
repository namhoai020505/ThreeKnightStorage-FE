import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidVietnamCccd,
  isValidVietnamPhone,
  parseNonNegativeAmount,
  validateUploadFiles,
} from "../../src/utils/validation.js";
import { buildCsvContent, escapeCsvCell } from "../../src/utils/csvExport.js";

test("Vietnam CCCD and Phone validation enforce standard formats", () => {
  assert.equal(isValidVietnamCccd("079198007777"), true);
  assert.equal(isValidVietnamCccd("07919800777"), false);
  assert.equal(isValidVietnamCccd("07919800777a"), false);

  assert.equal(isValidVietnamPhone("0909876543"), true);
  assert.equal(isValidVietnamPhone("+84909876543"), true);
  assert.equal(isValidVietnamPhone("0381234567"), true);
  assert.equal(isValidVietnamPhone("12345"), false);
});

test("parseNonNegativeAmount handles empty, valid zero/positive, and rejects negative", () => {
  assert.deepEqual(parseNonNegativeAmount(""), { valid: true, value: null });
  assert.deepEqual(parseNonNegativeAmount("0"), { valid: true, value: 0 });
  assert.deepEqual(parseNonNegativeAmount("1500000"), { valid: true, value: 1500000 });
  assert.deepEqual(parseNonNegativeAmount("-100"), { valid: false, value: null });
});

test("validateUploadFiles checks count, max file size, and MIME types", () => {
  const ok = validateUploadFiles([{ name: "img.jpg", size: 1024, type: "image/jpeg" }]);
  assert.equal(ok.valid, true);

  const tooMany = validateUploadFiles([{}, {}, {}, {}, {}, {}], { maxFiles: 5 });
  assert.equal(tooMany.valid, false);
  assert.equal(tooMany.code, "TOO_MANY_FILES");

  const tooBig = validateUploadFiles([{ name: "big.mp4", size: 20 * 1024 * 1024, type: "video/mp4" }]);
  assert.equal(tooBig.valid, false);
  assert.equal(tooBig.code, "FILE_TOO_LARGE");

  const badMime = validateUploadFiles([{ name: "script.exe", size: 512, type: "application/x-msdownload" }]);
  assert.equal(badMime.valid, false);
  assert.equal(badMime.code, "UNSUPPORTED_TYPE");
});

test("CSV export escapes quotes/commas/newlines and prepends UTF-8 BOM for Vietnamese Excel support", () => {
  assert.equal(escapeCsvCell('Kho "A-105", Tầng 1'), '"Kho ""A-105"", Tầng 1"');
  const csv = buildCsvContent(["Mã", "Số tiền"], [["INV-01", "1,200,000 đ"]]);
  assert.ok(csv.startsWith("\uFEFFMã,Số tiền\r\n"));
  assert.ok(csv.includes('INV-01,"1,200,000 đ"'));
});
