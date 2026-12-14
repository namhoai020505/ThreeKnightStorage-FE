/**
 * Pure i18n helper utilities for dictionary lookup and `{{param}}` interpolation.
 * Kept framework-agnostic so it can be unit-tested directly with Node's test runner.
 */

export function interpolate(template, params) {
  if (typeof template !== "string" || !params || typeof params !== "object") {
    return template;
  }
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, token) => {
    const val = params[token];
    return val !== undefined && val !== null ? String(val) : match;
  });
}

/**
 * Resolves a translation key with backwards-compatible fallback and optional interpolation.
 *
 * Supported call signatures:
 * - translateKey(dicts, lang, "key")
 * - translateKey(dicts, lang, "key", "Fallback text")
 * - translateKey(dicts, lang, "key", { count: 5 })
 * - translateKey(dicts, lang, "key", "Fallback {{count}}", { count: 5 })
 */
export function translateKey(dictionaries, lang, key, fallbackOrParams, maybeParams) {
  if (!key) return "";

  let fallback;
  let params;

  if (fallbackOrParams && typeof fallbackOrParams === "object" && !Array.isArray(fallbackOrParams)) {
    params = fallbackOrParams;
  } else {
    fallback = fallbackOrParams;
    if (maybeParams && typeof maybeParams === "object") {
      params = maybeParams;
    }
  }

  const currentDict = dictionaries?.[lang] || {};
  if (currentDict[key] !== undefined) {
    return interpolate(currentDict[key], params);
  }

  const fallbackDict = dictionaries?.vi || {};
  if (fallbackDict[key] !== undefined) {
    return interpolate(fallbackDict[key], params);
  }

  const resolvedFallback = fallback !== undefined ? fallback : key;
  return typeof resolvedFallback === "string" ? interpolate(resolvedFallback, params) : resolvedFallback;
}
