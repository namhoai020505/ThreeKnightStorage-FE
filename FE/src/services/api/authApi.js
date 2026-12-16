import apiClient from "../../api/apiClient";
import {
  encryptPasswordForTransport,
  withEncryptedPasswordRetry,
} from "../../utils/authCrypto";

// Auth endpoints return the raw envelope because callers read res.data.accessToken / res.data.user.
const authApi = {
  login: ({ email, password, rememberMe = true }) =>
    withEncryptedPasswordRetry(async (forceRefresh) => {
      const protectedPassword = await encryptPasswordForTransport(password, { forceRefresh });
      return apiClient.post("/v1/auth/login", { email, password: protectedPassword, rememberMe });
    }),

  register: (data) =>
    withEncryptedPasswordRetry(async (forceRefresh) => {
      const protectedPassword = await encryptPasswordForTransport(data?.password, { forceRefresh });
      return apiClient.post("/v1/auth/register", {
        ...data,
        password: protectedPassword,
      });
    }),

  verifyOtp: ({ email, otpCode, rememberMe = true }) =>
    apiClient.post("/v1/auth/verify-otp", { email, otpCode, rememberMe }),
  resendOtp: (email) => apiClient.post("/v1/auth/resend-otp", { email }),
  getCurrentUser: () => apiClient.get("/v1/auth/me"),
  googleLogin: (idToken, rememberMe = true) =>
    apiClient.post("/v1/auth/google-login", { idToken, rememberMe }),
  refreshToken: (refreshToken) => apiClient.post("/v1/auth/refresh", { refreshToken }),
  logout: (refreshToken) => apiClient.post("/v1/auth/logout", { refreshToken: refreshToken || null }),
  getProfile: () => apiClient.get("/v1/profile"),
  updateProfile: (data) => apiClient.put("/v1/profile", data),

  changePassword: (data) =>
    withEncryptedPasswordRetry(async (forceRefresh) => {
      const [currentPassword, newPassword, confirmNewPassword] = await Promise.all([
        encryptPasswordForTransport(data?.currentPassword, { forceRefresh }),
        encryptPasswordForTransport(data?.newPassword, { forceRefresh }),
        encryptPasswordForTransport(data?.confirmNewPassword, { forceRefresh }),
      ]);
      return apiClient.post("/v1/change-password", {
        ...data,
        currentPassword,
        newPassword,
        confirmNewPassword,
      });
    }),

  forgotPassword: (email) => apiClient.post("/v1/auth/forgot-password", { email }),

  resetPassword: ({ email, otpCode, newPassword, confirmNewPassword }) =>
    withEncryptedPasswordRetry(async (forceRefresh) => {
      const [protectedNewPassword, protectedConfirmPassword] = await Promise.all([
        encryptPasswordForTransport(newPassword, { forceRefresh }),
        encryptPasswordForTransport(confirmNewPassword, { forceRefresh }),
      ]);
      return apiClient.post("/v1/auth/reset-password", {
        email,
        otpCode,
        newPassword: protectedNewPassword,
        confirmNewPassword: protectedConfirmPassword,
      });
    }),
};

export default authApi;
