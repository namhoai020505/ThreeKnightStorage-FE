import test from "node:test";
import assert from "node:assert/strict";
import {
  VIETNAM_CCCD_PROVINCE_CODES,
  hasRegisteredIdentityNumber,
  isMaskedIdentityNumber,
  isValidVietnamCccd,
  isValidVietnamPhone,
  parseNonNegativeAmount,
  validateUploadFiles,
  validateVietnamCccd,
} from "../../src/utils/validation.js";
import { buildCsvContent, escapeCsvCell } from "../../src/utils/csvExport.js";

test("Vietnam CCCD structural validator matches BE Decree 137/2015 rules (63 provinces, century/gender/birth year, non-zero suffix)", () => {
  assert.equal(Object.keys(VIETNAM_CCCD_PROVINCE_CODES).length, 63);

  // Valid cases from BE QA matrix
  const hcmMale = validateVietnamCccd("079200123456");
  assert.equal(hcmMale.valid, true);
  assert.equal(hcmMale.provinceName, "TP. Hồ Chí Minh");
  assert.equal(hcmMale.gender, "male");
  assert.equal(hcmMale.birthYear, 2000);

  const hnFemale = validateVietnamCccd("001195000001");
  assert.equal(hnFemale.valid, true);
  assert.equal(hnFemale.provinceName, "Hà Nội");
  assert.equal(hnFemale.gender, "female");
  assert.equal(hnFemale.birthYear, 1995);

  const dnFemale = validateVietnamCccd("048304987654");
  assert.equal(dnFemale.valid, true);
  assert.equal(dnFemale.provinceName, "Đà Nẵng");
  assert.equal(dnFemale.gender, "female");
  assert.equal(dnFemale.birthYear, 2004);

  // Invalid cases from BE QA matrix
  assert.equal(validateVietnamCccd("079123456").valid, false); // 9 digits (legacy CMND)
  assert.equal(validateVietnamCccd("000200123456").valid, false); // invalid province 000
  assert.equal(validateVietnamCccd("003200123456").valid, false); // unused gap province 003
  assert.equal(validateVietnamCccd("079299123456").valid, false); // future birth year 2099
  assert.equal(validateVietnamCccd("079400123456").valid, false); // future century 22 (2100)
  assert.equal(validateVietnamCccd("079200000000").valid, false); // forbidden suffix 000000
  assert.equal(validateVietnamCccd("07919800777a").valid, false); // non-numeric

  // Masked CCCD compatibility with BE PR #18 (AuthUserDto masking)
  assert.equal(isMaskedIdentityNumber("********8901"), true);
  assert.equal(isMaskedIdentityNumber("079200123456"), false);
  assert.equal(hasRegisteredIdentityNumber("********8901"), true);
  assert.equal(hasRegisteredIdentityNumber("079200123456"), true);
  assert.equal(hasRegisteredIdentityNumber(""), false);
  assert.equal(hasRegisteredIdentityNumber(null), false);
});

test("Vietnam CCCD and Phone validation enforce standard formats", () => {
  assert.equal(isValidVietnamCccd("079198007777"), true);
  assert.equal(isValidVietnamCccd("07919800777"), false);
  assert.equal(isValidVietnamCccd("07919800777a"), false);
  assert.equal(isValidVietnamCccd("003200123456"), false);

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
