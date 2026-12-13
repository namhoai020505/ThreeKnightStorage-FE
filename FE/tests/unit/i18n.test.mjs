import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { interpolate, translateKey } from "../../src/utils/i18n.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localesDir = path.resolve(__dirname, "../../src/locales");

const viDict = JSON.parse(fs.readFileSync(path.join(localesDir, "vi.json"), "utf8"));
const enDict = JSON.parse(fs.readFileSync(path.join(localesDir, "en.json"), "utf8"));

test("vi.json and en.json have identical key sets and non-empty string values", () => {
  const viKeys = Object.keys(viDict).sort();
  const enKeys = Object.keys(enDict).sort();

  const missingInEn = viKeys.filter((k) => !(k in enDict));
  const missingInVi = enKeys.filter((k) => !(k in viDict));

  assert.deepEqual(missingInEn, [], `Keys missing in en.json: ${missingInEn.join(", ")}`);
  assert.deepEqual(missingInVi, [], `Keys missing in vi.json: ${missingInVi.join(", ")}`);
  assert.ok(viKeys.length > 1100, "Expected full dictionary of 1100+ keys");

  for (const key of viKeys) {
    assert.equal(typeof viDict[key], "string", `vi.json[${key}] must be a string`);
    assert.equal(typeof enDict[key], "string", `en.json[${key}] must be a string`);
  }
});

test("interpolate replaces {{param}} placeholders and preserves unmatched tokens", () => {
  assert.equal(
    interpolate("Maximum {{maxFiles}} files allowed.", { maxFiles: 8 }),
    "Maximum 8 files allowed."
  );
  assert.equal(
    interpolate('Tệp "{{fileName}}" vượt quá dung lượng 10MB.', { fileName: "invoice.pdf" }),
    'Tệp "invoice.pdf" vượt quá dung lượng 10MB.'
  );
  assert.equal(interpolate("Keep {{unknown}} intact", {}), "Keep {{unknown}} intact");
});

test("translateKey resolves vi/en keys, supports interpolation, and falls back gracefully", () => {
  const dicts = { vi: viDict, en: enDict };

  assert.equal(translateKey(dicts, "vi", "not_found.title"), "Không tìm thấy trang");
  assert.equal(translateKey(dicts, "en", "not_found.title"), "Page Not Found");

  assert.equal(
    translateKey(dicts, "vi", "validation.too_many_files", { maxFiles: 8 }),
    "Chỉ được đính kèm tối đa 8 tệp."
  );
  assert.equal(
    translateKey(dicts, "en", "validation.too_many_files", { maxFiles: 8 }),
    "Maximum 8 files allowed."
  );

  // Backwards-compatible fallback signature
  assert.equal(translateKey(dicts, "en", "nonexistent.key", "Custom Fallback"), "Custom Fallback");
  assert.equal(
    translateKey(dicts, "en", "nonexistent.key", "Hello {{name}}", { name: "Phu" }),
    "Hello Phu"
  );
  assert.equal(translateKey(dicts, "en", "nonexistent.key"), "nonexistent.key");
});
