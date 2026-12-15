import apiClient from "../api/apiClient";

const ENCRYPTED_PASSWORD_V1_PREFIX = "enc:v1:";
const ENCRYPTED_PASSWORD_V2_PREFIX = "enc:v2:";
const ALG_RSA_OAEP_256 = "RSA-OAEP-256";
const ALG_ECDH_P256_AES_GCM = "ECDH-P256-AES-256-GCM";
const HKDF_INFO_V2 = "threeknight.auth.v2";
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
    return { enabled: false, keyId: "", algorithm: "", cryptoKey: null };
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
      const res = await apiClient.get("/v1/auth/public-key", {
        params: forceRefresh ? { _t: Date.now() } : undefined,
      });
      const payload = res?.data;
      if (!payload?.enabled || !payload?.keyId || !payload?.publicKeyPem) {
        cachedKeyState = { enabled: false, keyId: "", algorithm: "", cryptoKey: null };
        return cachedKeyState;
      }

      const spkiBuffer = pemToArrayBuffer(payload.publicKeyPem);
      const algorithm = payload.algorithm || ALG_RSA_OAEP_256;

      let cryptoKey;
      if (algorithm === ALG_ECDH_P256_AES_GCM) {
        cryptoKey = await window.crypto.subtle.importKey(
          "spki",
          spkiBuffer,
          { name: "ECDH", namedCurve: "P-256" },
          false,
          []
        );
      } else {
        cryptoKey = await window.crypto.subtle.importKey(
          "spki",
          spkiBuffer,
          { name: "RSA-OAEP", hash: "SHA-256" },
          false,
          ["encrypt"]
        );
      }

      cachedKeyState = {
        enabled: true,
        keyId: payload.keyId,
        algorithm,
        cryptoKey,
      };
      return cachedKeyState;
    } catch {
      return { enabled: false, keyId: "", algorithm: "", cryptoKey: null };
    } finally {
      inflightKeyRequest = null;
    }
  })();

  return inflightKeyRequest;
}

export function prefetchAuthPublicKey() {
  fetchAuthPublicKey(false).catch(() => {});
}

async function encryptV2EcdhAesGcm(plaintext, keyState) {
  const ephemeral = await window.crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );

  const sharedSecret = await window.crypto.subtle.deriveBits(
    { name: "ECDH", public: keyState.cryptoKey },
    ephemeral.privateKey,
    256
  );

  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const hkdfBaseKey = await window.crypto.subtle.importKey(
    "raw",
    sharedSecret,
    "HKDF",
    false,
    ["deriveKey"]
  );

  const aesKey = await window.crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: iv,
      info: new TextEncoder().encode(HKDF_INFO_V2),
    },
    hkdfBaseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"]
  );

  const envelope = JSON.stringify({ p: plaintext, ts: Date.now() });
  const encoded = new TextEncoder().encode(envelope);
  const cipherWithTag = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv, tagLength: 128 },
    aesKey,
    encoded
  );

  const ephSpki = await window.crypto.subtle.exportKey("spki", ephemeral.publicKey);
  return `${ENCRYPTED_PASSWORD_V2_PREFIX}${keyState.keyId}:${arrayBufferToBase64(ephSpki)}:${arrayBufferToBase64(iv)}:${arrayBufferToBase64(cipherWithTag)}`;
}

async function encryptV1RsaOaep(plaintext, keyState) {
  const envelope = JSON.stringify({ p: plaintext, ts: Date.now() });
  const encoded = new TextEncoder().encode(envelope);
  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: "RSA-OAEP" },
    keyState.cryptoKey,
    encoded
  );
  return `${ENCRYPTED_PASSWORD_V1_PREFIX}${keyState.keyId}:${arrayBufferToBase64(cipherBuffer)}`;
}

export async function encryptPasswordForTransport(plaintext, { forceRefresh = false } = {}) {
  if (!plaintext || typeof plaintext !== "string") {
    return plaintext;
  }

  if (
    plaintext.startsWith(ENCRYPTED_PASSWORD_V2_PREFIX) ||
    plaintext.startsWith(ENCRYPTED_PASSWORD_V1_PREFIX)
  ) {
    return plaintext;
  }

  const keyState = await fetchAuthPublicKey(forceRefresh);
  if (!keyState.enabled || !keyState.cryptoKey || !keyState.keyId) {
    return plaintext;
  }

  try {
    if (keyState.algorithm === ALG_ECDH_P256_AES_GCM) {
      return await encryptV2EcdhAesGcm(plaintext, keyState);
    }
    return await encryptV1RsaOaep(plaintext, keyState);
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
