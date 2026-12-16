import authApi from "../services/api/authApi";
import {
  clearAuthSession,
  getStoredAccessToken,
  getStoredRefreshToken,
  getStoredUser as getStoredSessionUser,
  persistAuthSession,
} from "../utils/authSession";

export const authService = {
  async login({ email, password, rememberMe = true }) {
    const res = await authApi.login({ email, password, rememberMe });
    persistAuthSession(res?.data, rememberMe);
    return res;
  },

  async register(data) {
    return await authApi.register(data);
  },

  async verifyOtp({ email, otpCode, rememberMe = true }) {
    const res = await authApi.verifyOtp({ email, otpCode, rememberMe });
    persistAuthSession(res?.data, rememberMe);
    return res;
  },

  async resendOtp(email) {
    return await authApi.resendOtp(email);
  },

  async getCurrentUser() {
    return await authApi.getCurrentUser();
  },

  async getProfile() {
    const res = await authApi.getProfile();
    return res?.data ?? null;
  },

  async updateProfile(data) {
    const res = await authApi.updateProfile(data);
    return res?.data ?? null;
  },

  async googleLogin(idToken, rememberMe = true) {
    const res = await authApi.googleLogin(idToken, rememberMe);
    persistAuthSession(res?.data, rememberMe);
    return res;
  },

  async forgotPassword(email) {
    return await authApi.forgotPassword(email);
  },

  async resetPassword({ email, otpCode, newPassword, confirmNewPassword }) {
    return await authApi.resetPassword({ email, otpCode, newPassword, confirmNewPassword });
  },

  logout() {
    const refreshToken = getStoredRefreshToken();
    clearAuthSession();
    // Best-effort server-side revocation so the logged-out refresh token cannot be reused
    if (refreshToken) {
      authApi.logout(refreshToken).catch(() => {});
    }
  },

  isAuthenticated() {
    return Boolean(getStoredAccessToken() || getStoredRefreshToken());
  },

  getStoredUser() {
    return getStoredSessionUser();
  },
};

export default authService;
