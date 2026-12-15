/**
 * Shared client-side validation utilities for Customer & Staff workflows.
 */
import {
  VIETNAM_CCCD_PROVINCE_CODES,
  hasRegisteredIdentityNumber,
  isMaskedIdentityNumber,
  validateVietnamCccd,
} from "./cccdValidator.js";

export {
  VIETNAM_CCCD_PROVINCE_CODES,
  hasRegisteredIdentityNumber,
  isMaskedIdentityNumber,
  validateVietnamCccd,
};

export function isValidVietnamCccd(value) {
  return validateVietnamCccd(value).valid;
}

export function isValidVietnamPhone(value) {
  const normalized = String(value || "").replace(/[\s.-]/g, "").trim();
  return /^(?:\+?84|0)(?:3|5|7|8|9)\d{8}$/.test(normalized);
}

export function parseNonNegativeAmount(value) {
  if (value === "" || value === null || value === undefined) {
    return { valid: true, value: null };
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return { valid: false, value: null };
  }
  return { valid: true, value: num };
}

export function validateUploadFiles(
  files,
  { maxFiles = 5, maxFileSizeBytes = 10 * 1024 * 1024, allowedMimePrefixes = ["image/", "video/", "application/pdf"] } = {}
) {
  const list = Array.from(files || []).filter(Boolean);
  if (list.length > maxFiles) {
    return { valid: false, code: "TOO_MANY_FILES", maxFiles };
  }
  for (const file of list) {
    if (typeof file.size === "number" && file.size > maxFileSizeBytes) {
      return { valid: false, code: "FILE_TOO_LARGE", fileName: file.name, maxFileSizeBytes };
    }
    const mime = String(file.type || "").toLowerCase();
    if (mime && allowedMimePrefixes.length > 0) {
      const ok = allowedMimePrefixes.some((prefix) => mime.startsWith(prefix));
      if (!ok) {
        return { valid: false, code: "UNSUPPORTED_TYPE", fileName: file.name, mime };
      }
    }
  }
  return { valid: true, files: list };
}
