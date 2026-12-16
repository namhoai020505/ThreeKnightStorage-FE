import { createContext, useContext, useState, useEffect } from "react";
import authService from "../api/authService";
import STORAGE_KEYS from "../constants/storageKeys";
import {
  AUTH_EXPIRED_EVENT,
  AUTH_REFRESHED_EVENT,
  getStoredAccessToken,
  getStoredRefreshToken,
  getStoredUser,
  isAccessTokenExpiringSoon,
  persistUserSnapshot,
  refreshAuthSessionSingleFlight,
} from "../utils/authSession";

const AuthContext = createContext(null);

const PROACTIVE_REFRESH_BUFFER_MS = 5 * 60 * 1000;
const SESSION_HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000;

function withLocalAvatar(rawUser) {
  if (!rawUser) return null;
  let avatar = null;
  try {
    avatar = localStorage.getItem(`storage_user_avatar_${rawUser.id}`);
  } catch {
    avatar = null;
  }
  return { ...rawUser, avatarUrl: avatar || rawUser.avatarUrl || null };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => withLocalAvatar(getStoredUser()));
  const [token, setToken] = useState(() => getStoredAccessToken());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadUser() {
      const hasSession = Boolean(getStoredAccessToken() || getStoredRefreshToken());
      if (hasSession) {
        try {
          const res = await authService.getCurrentUser();
          if (!active) return;
          if (res?.data) {
            const userData = withLocalAvatar(res.data);
            setUser(userData);
            persistUserSnapshot(userData);
          }
          const latestToken = getStoredAccessToken();
          if (latestToken) {
            setToken(latestToken);
          }
        } catch (err) {
          if (!active) return;
          const status = err?.status ?? err?.response?.status ?? 0;
          if (status === 401 || status === 403) {
            console.warn("Phiên đăng nhập không hợp lệ hoặc đã hết hạn:", err?.message);
            authService.logout();
            setUser(null);
            setToken(null);
          } else {
            // Keep persisted session intact on transient network / Render cold-start errors
            console.warn("Tạm thời không thể đồng bộ phiên đăng nhập với máy chủ:", err?.message);
          }
        }
      }
      if (active) {
        setLoading(false);
      }
    }

    loadUser();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleRefreshed = (event) => {
      const detail = event?.detail;
      if (detail?.accessToken) {
        setToken(detail.accessToken);
      }
      if (detail?.user) {
        setUser((prev) => {
          const merged = withLocalAvatar({ ...(prev || {}), ...detail.user });
          persistUserSnapshot(merged);
          return merged;
        });
      }
    };

    const handleExpired = () => {
      setUser(null);
      setToken(null);
    };

    const keepSessionFresh = () => {
      if (getStoredRefreshToken() && isAccessTokenExpiringSoon(PROACTIVE_REFRESH_BUFFER_MS)) {
        refreshAuthSessionSingleFlight().catch(() => {});
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        keepSessionFresh();
      }
    };

    const handleStorage = (e) => {
      if (
        e.key !== STORAGE_KEYS.ACCESS_TOKEN &&
        e.key !== STORAGE_KEYS.REFRESH_TOKEN
      ) {
        return;
      }
      if (e.newValue === null && e.oldValue) {
        // Synchronize explicit logout across tabs of the SAME account without affecting parallel different-role tabs
        const tabAccess = sessionStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
        const tabRefresh = sessionStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
        if (
          (e.key === STORAGE_KEYS.ACCESS_TOKEN && tabAccess === e.oldValue) ||
          (e.key === STORAGE_KEYS.REFRESH_TOKEN && tabRefresh === e.oldValue)
        ) {
          sessionStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
          sessionStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
          sessionStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRES_AT);
          sessionStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
          sessionStorage.removeItem(STORAGE_KEYS.REMEMBER_SESSION);
          setUser(null);
          setToken(null);
        }
      }
    };

    window.addEventListener(AUTH_REFRESHED_EVENT, handleRefreshed);
    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("storage", handleStorage);

    const heartbeatTimer = window.setInterval(keepSessionFresh, SESSION_HEARTBEAT_INTERVAL_MS);

    return () => {
      window.removeEventListener(AUTH_REFRESHED_EVENT, handleRefreshed);
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("storage", handleStorage);
      window.clearInterval(heartbeatTimer);
    };
  }, []);

  const updateUser = (partial) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...partial };
      persistUserSnapshot(next);
      return next;
    });
  };

  const updateAvatar = (avatarUrl) => {
    if (user?.id) {
      if (avatarUrl) {
        localStorage.setItem(`storage_user_avatar_${user.id}`, avatarUrl);
      } else {
        localStorage.removeItem(`storage_user_avatar_${user.id}`);
      }
    }
    updateUser({ avatarUrl: avatarUrl || null });
  };

  const refreshUser = async () => {
    try {
      const res = await authService.getCurrentUser();
      if (res?.data) {
        const userData = withLocalAvatar(res.data);
        setUser(userData);
        persistUserSnapshot(userData);
        const latestToken = getStoredAccessToken();
        if (latestToken) {
          setToken(latestToken);
        }
        return userData;
      }
    } catch (err) {
      console.warn("Refresh user error:", err);
    }
  };

  const login = async (email, password, rememberMe = true) => {
    const res = await authService.login({ email, password, rememberMe });
    if (res?.data?.accessToken) {
      setToken(res.data.accessToken);
      const userData = withLocalAvatar(res.data.user);
      setUser(userData);
    }
    return res;
  };

  const verifyOtp = async (email, otpCode, rememberMe = true) => {
    const res = await authService.verifyOtp({ email, otpCode, rememberMe });
    if (res?.data?.accessToken) {
      setToken(res.data.accessToken);
      const userData = withLocalAvatar(res.data.user);
      setUser(userData);
    }
    return res;
  };

  const googleLogin = async (idToken, rememberMe = true) => {
    const res = await authService.googleLogin(idToken, rememberMe);
    if (res?.data?.accessToken) {
      setToken(res.data.accessToken);
      const userData = withLocalAvatar(res.data.user);
      setUser(userData);
    }
    return res;
  };

  const logout = () => {
    authService.logout();
    setUser(null);
    setToken(null);
  };

  const value = {
    user,
    token,
    isAuthenticated: !!token,
    loading,
    login,
    register: authService.register,
    verifyOtp,
    resendOtp: authService.resendOtp,
    googleLogin,
    logout,
    updateUser,
    updateAvatar,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

export default AuthContext;
