import apiClient from "../api/apiClient";

const ENCRYPTED_PASSWORD_PREFIX = "enc:v1:";
const KEY_EXPIRED_ERROR_CODE = "Auth.EncryptionKeyExpired";

let cachedKeyState = null;
let inflightKeyRequest = null;

function isWebCryptoAvailable() {
  return (
    typeof window !== "undefined" &&
    typeof window.crypto !== "undefined" &&
    typeof window.crypto.subtle !== "undefined" &&
    typeof window.TextEncoder !== "undefined"
  );
}

function pemToArrayBuffer(pem) {
  const clean = String(pem || "")
    .replace(/-----BEGIN PUBLIC KEY-----/g, "")
    .replace(/-----END PUBLIC KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = window.atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return window.btoa(binary);
}

export function clearCachedAuthPublicKey() {
  cachedKeyState = null;
}

async function fetchAuthPublicKey(forceRefresh = false) {
  if (!isWebCryptoAvailable()) {
    return { enabled: false, keyId: "", cryptoKey: null };
  }

  if (!forceRefresh && cachedKeyState) {
    return cachedKeyState;
  }

  if (forceRefresh) {
    cachedKeyState = null;
    inflightKeyRequest = null;
  }

  if (inflightKeyRequest) {
    return inflightKeyRequest;
  }

  inflightKeyRequest = (async () => {
    try {
      const res = await apiClient.get("/v1/auth/public-key");
      const payload = res?.data;
      if (!payload?.enabled || !payload?.keyId || !payload?.publicKeyPem) {
        cachedKeyState = { enabled: false, keyId: "", cryptoKey: null };
        return cachedKeyState;
      }

      const spkiBuffer = pemToArrayBuffer(payload.publicKeyPem);
      const cryptoKey = await window.crypto.subtle.importKey(
        "spki",
        spkiBuffer,
        { name: "RSA-OAEP", hash: "SHA-256" },
        false,
        ["encrypt"]
      );

      cachedKeyState = {
        enabled: true,
        keyId: payload.keyId,
        cryptoKey,
      };
      return cachedKeyState;
    } catch {
      return { enabled: false, keyId: "", cryptoKey: null };
    } finally {
      inflightKeyRequest = null;
    }
  })();

  return inflightKeyRequest;
}

export function prefetchAuthPublicKey() {
  fetchAuthPublicKey(false).catch(() => {});
}

export async function encryptPasswordForTransport(plaintext, { forceRefresh = false } = {}) {
  if (!plaintext || typeof plaintext !== "string") {
    return plaintext;
  }

  if (plaintext.startsWith(ENCRYPTED_PASSWORD_PREFIX)) {
    return plaintext;
  }

  const keyState = await fetchAuthPublicKey(forceRefresh);
  if (!keyState.enabled || !keyState.cryptoKey || !keyState.keyId) {
    return plaintext;
  }

  try {
    const envelope = JSON.stringify({ p: plaintext, ts: Date.now() });
    const encoded = new TextEncoder().encode(envelope);
    const cipherBuffer = await window.crypto.subtle.encrypt(
      { name: "RSA-OAEP" },
      keyState.cryptoKey,
      encoded
    );
    return `${ENCRYPTED_PASSWORD_PREFIX}${keyState.keyId}:${arrayBufferToBase64(cipherBuffer)}`;
  } catch {
    return plaintext;
  }
}

export async function withEncryptedPasswordRetry(executeRequest) {
  try {
    return await executeRequest(false);
  } catch (err) {
    const errorCode = err?.raw?.errorCode || err?.errorCode || "";
    if (errorCode === KEY_EXPIRED_ERROR_CODE) {
      clearCachedAuthPublicKey();
      return await executeRequest(true);
    }
    throw err;
  }
}
