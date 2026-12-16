import axios from "axios";
import appConfig from "../config/appConfig";
import STORAGE_KEYS from "../constants/storageKeys";

export const AUTH_REFRESHED_EVENT = "tk:auth-refreshed";
export const AUTH_EXPIRED_EVENT = "tk:auth-expired";

const DEFAULT_ACCESS_TOKEN_MINUTES = 60;
const DEFAULT_REFRESH_BUFFER_MS = 2 * 60 * 1000; // Refresh proactively 2 minutes before expiry

let inflightRefreshPromise = null;

function safeGet(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage, key, value) {
  try {
    storage.setItem(key, value);
  } catch {
    // Ignore quota / restricted storage errors
  }
}

function safeRemove(storage, key) {
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function getStoredAccessToken() {
  const tabToken = safeGet(sessionStorage, STORAGE_KEYS.ACCESS_TOKEN);
  if (tabToken) return tabToken;

  const sharedToken = safeGet(localStorage, STORAGE_KEYS.ACCESS_TOKEN);
  if (sharedToken) {
    // Mirror into tab sessionStorage so parallel multi-tab roles remain isolated later
    safeSet(sessionStorage, STORAGE_KEYS.ACCESS_TOKEN, sharedToken);
    const sharedRefresh = safeGet(localStorage, STORAGE_KEYS.REFRESH_TOKEN);
    if (sharedRefresh && !safeGet(sessionStorage, STORAGE_KEYS.REFRESH_TOKEN)) {
      safeSet(sessionStorage, STORAGE_KEYS.REFRESH_TOKEN, sharedRefresh);
    }
    const sharedExp = safeGet(localStorage, STORAGE_KEYS.TOKEN_EXPIRES_AT);
    if (sharedExp && !safeGet(sessionStorage, STORAGE_KEYS.TOKEN_EXPIRES_AT)) {
      safeSet(sessionStorage, STORAGE_KEYS.TOKEN_EXPIRES_AT, sharedExp);
    }
    const sharedRemember = safeGet(localStorage, STORAGE_KEYS.REMEMBER_SESSION);
    if (sharedRemember && !safeGet(sessionStorage, STORAGE_KEYS.REMEMBER_SESSION)) {
      safeSet(sessionStorage, STORAGE_KEYS.REMEMBER_SESSION, sharedRemember);
    }
    return sharedToken;
  }

  return null;
}

export function getStoredRefreshToken() {
  const tabRefresh = safeGet(sessionStorage, STORAGE_KEYS.REFRESH_TOKEN);
  if (tabRefresh) return tabRefresh;

  const sharedRefresh = safeGet(localStorage, STORAGE_KEYS.REFRESH_TOKEN);
  if (sharedRefresh) {
    safeSet(sessionStorage, STORAGE_KEYS.REFRESH_TOKEN, sharedRefresh);
    return sharedRefresh;
  }

  return null;
}

export function getStoredTokenExpiresAt() {
  const raw =
    safeGet(sessionStorage, STORAGE_KEYS.TOKEN_EXPIRES_AT) ||
    safeGet(localStorage, STORAGE_KEYS.TOKEN_EXPIRES_AT);
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function isRememberedSession() {
  const tabVal = safeGet(sessionStorage, STORAGE_KEYS.REMEMBER_SESSION);
  if (tabVal === "true") return true;
  if (tabVal === "false") return false;

  const sharedVal = safeGet(localStorage, STORAGE_KEYS.REMEMBER_SESSION);
  if (sharedVal === "true") return true;
  if (sharedVal === "false") return false;

  return Boolean(
    safeGet(localStorage, STORAGE_KEYS.REFRESH_TOKEN) ||
      safeGet(localStorage, STORAGE_KEYS.ACCESS_TOKEN)
  );
}

export function getStoredUser() {
  const raw =
    safeGet(sessionStorage, STORAGE_KEYS.CURRENT_USER) ||
    safeGet(localStorage, STORAGE_KEYS.CURRENT_USER);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function persistAuthSession(authData, explicitRememberMe) {
  if (!authData?.accessToken) return;

  const remember =
    typeof explicitRememberMe === "boolean"
      ? explicitRememberMe
      : typeof authData.rememberMe === "boolean"
      ? authData.rememberMe
      : isRememberedSession();

  const expiresInMinutes =
    Number(authData.expiresInMinutes) > 0
      ? Number(authData.expiresInMinutes)
      : DEFAULT_ACCESS_TOKEN_MINUTES;
  const expiresAt = String(Date.now() + expiresInMinutes * 60 * 1000);

  // Always store in current tab sessionStorage
  safeSet(sessionStorage, STORAGE_KEYS.ACCESS_TOKEN, authData.accessToken);
  safeSet(sessionStorage, STORAGE_KEYS.TOKEN_EXPIRES_AT, expiresAt);
  safeSet(sessionStorage, STORAGE_KEYS.REMEMBER_SESSION, remember ? "true" : "false");
  if (authData.refreshToken) {
    safeSet(sessionStorage, STORAGE_KEYS.REFRESH_TOKEN, authData.refreshToken);
  }
  if (authData.user) {
    safeSet(sessionStorage, STORAGE_KEYS.CURRENT_USER, JSON.stringify(authData.user));
  }

  // Persist across browser restarts only when "Remember me" is enabled
  if (remember) {
    safeSet(localStorage, STORAGE_KEYS.ACCESS_TOKEN, authData.accessToken);
    safeSet(localStorage, STORAGE_KEYS.TOKEN_EXPIRES_AT, expiresAt);
    safeSet(localStorage, STORAGE_KEYS.REMEMBER_SESSION, "true");
    if (authData.refreshToken) {
      safeSet(localStorage, STORAGE_KEYS.REFRESH_TOKEN, authData.refreshToken);
    }
    if (authData.user) {
      safeSet(localStorage, STORAGE_KEYS.CURRENT_USER, JSON.stringify(authData.user));
    }
  } else {
    safeRemove(localStorage, STORAGE_KEYS.ACCESS_TOKEN);
    safeRemove(localStorage, STORAGE_KEYS.REFRESH_TOKEN);
    safeRemove(localStorage, STORAGE_KEYS.TOKEN_EXPIRES_AT);
    safeRemove(localStorage, STORAGE_KEYS.CURRENT_USER);
    safeRemove(localStorage, STORAGE_KEYS.REMEMBER_SESSION);
  }
}

export function persistUserSnapshot(userData) {
  if (!userData) return;
  const serialized = JSON.stringify(userData);
  safeSet(sessionStorage, STORAGE_KEYS.CURRENT_USER, serialized);
  if (isRememberedSession()) {
    safeSet(localStorage, STORAGE_KEYS.CURRENT_USER, serialized);
  }
}

export function clearAuthSession() {
  const keys = [
    STORAGE_KEYS.ACCESS_TOKEN,
    STORAGE_KEYS.REFRESH_TOKEN,
    STORAGE_KEYS.TOKEN_EXPIRES_AT,
    STORAGE_KEYS.CURRENT_USER,
    STORAGE_KEYS.REMEMBER_SESSION,
  ];
  keys.forEach((key) => {
    safeRemove(sessionStorage, key);
    safeRemove(localStorage, key);
  });
}

export function isAccessTokenExpiringSoon(bufferMs = DEFAULT_REFRESH_BUFFER_MS) {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return false;

  const accessToken = getStoredAccessToken();
  if (!accessToken) return true;

  const expiresAt = getStoredTokenExpiresAt();
  if (!expiresAt) return false;

  return Date.now() + bufferMs >= expiresAt;
}

export async function refreshAuthSessionSingleFlight({ force = false } = {}) {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) {
    return { ok: false, fatal: true, accessToken: null, user: null };
  }

  if (!force && !isAccessTokenExpiringSoon(DEFAULT_REFRESH_BUFFER_MS)) {
    return {
      ok: true,
      fatal: false,
      accessToken: getStoredAccessToken(),
      user: getStoredUser(),
    };
  }

  if (inflightRefreshPromise) {
    return inflightRefreshPromise;
  }

  inflightRefreshPromise = (async () => {
    const prevLocalRefresh = safeGet(localStorage, STORAGE_KEYS.REFRESH_TOKEN);
    const prevLocalUser = (() => {
      try {
        const raw = safeGet(localStorage, STORAGE_KEYS.CURRENT_USER);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    })();

    try {
      const response = await axios.post(
        `${appConfig.api.baseUrl}/v1/auth/refresh`,
        { refreshToken },
        {
          headers: { "Content-Type": "application/json" },
          timeout: appConfig.api.timeoutMs,
          withCredentials: true,
        }
      );

      const authData = response?.data?.data;
      if (!authData?.accessToken) {
        return { ok: false, fatal: true, accessToken: null, user: null };
      }

      const remember =
        typeof authData.rememberMe === "boolean"
          ? authData.rememberMe
          : isRememberedSession();

      // Avoid overwriting another role's shared localStorage session when user opens parallel tabs
      const shouldUpdateLocalStorage =
        remember &&
        (!prevLocalRefresh ||
          prevLocalRefresh === refreshToken ||
          (prevLocalUser?.id && authData.user?.id && prevLocalUser.id === authData.user.id));

      const expiresInMinutes =
        Number(authData.expiresInMinutes) > 0
          ? Number(authData.expiresInMinutes)
          : DEFAULT_ACCESS_TOKEN_MINUTES;
      const expiresAt = String(Date.now() + expiresInMinutes * 60 * 1000);

      safeSet(sessionStorage, STORAGE_KEYS.ACCESS_TOKEN, authData.accessToken);
      safeSet(sessionStorage, STORAGE_KEYS.TOKEN_EXPIRES_AT, expiresAt);
      safeSet(sessionStorage, STORAGE_KEYS.REMEMBER_SESSION, remember ? "true" : "false");
      if (authData.refreshToken) {
        safeSet(sessionStorage, STORAGE_KEYS.REFRESH_TOKEN, authData.refreshToken);
      }
      if (authData.user) {
        safeSet(sessionStorage, STORAGE_KEYS.CURRENT_USER, JSON.stringify(authData.user));
      }

      if (shouldUpdateLocalStorage) {
        safeSet(localStorage, STORAGE_KEYS.ACCESS_TOKEN, authData.accessToken);
        safeSet(localStorage, STORAGE_KEYS.TOKEN_EXPIRES_AT, expiresAt);
        safeSet(localStorage, STORAGE_KEYS.REMEMBER_SESSION, "true");
        if (authData.refreshToken) {
          safeSet(localStorage, STORAGE_KEYS.REFRESH_TOKEN, authData.refreshToken);
        }
        if (authData.user) {
          safeSet(localStorage, STORAGE_KEYS.CURRENT_USER, JSON.stringify(authData.user));
        }
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(AUTH_REFRESHED_EVENT, {
            detail: {
              accessToken: authData.accessToken,
              user: authData.user || null,
              expiresAt: Number(expiresAt),
            },
          })
        );
      }

      return {
        ok: true,
        fatal: false,
        accessToken: authData.accessToken,
        user: authData.user || null,
      };
    } catch (err) {
      const status = err?.response?.status ?? 0;
      const isFatalAuthRejection = status === 401 || status === 403 || status === 400 || status === 422;
      return {
        ok: false,
        fatal: isFatalAuthRejection,
        accessToken: null,
        user: null,
      };
    } finally {
      inflightRefreshPromise = null;
    }
  })();

  return inflightRefreshPromise;
}

export async function getFreshAccessToken(bufferMs = DEFAULT_REFRESH_BUFFER_MS) {
  if (getStoredRefreshToken() && isAccessTokenExpiringSoon(bufferMs)) {
    const result = await refreshAuthSessionSingleFlight();
    if (result.ok && result.accessToken) {
      return result.accessToken;
    }
  }
  return getStoredAccessToken();
}
