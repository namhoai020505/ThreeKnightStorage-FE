import { useRef, useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  MailCheck,
  Phone,
  QrCode,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLogin } from "../hooks/useLogin";
import { useRegister } from "../hooks/useRegister";
import { useForgotPassword } from "../hooks/useForgotPassword";
import { useLanguage } from "../context/LanguageContext";
import ThemeSwitcher from "../components/ThemeSwitcher";
import LanguageSwitcher from "../components/LanguageSwitcher";
import { validateVietnamCccd } from "../utils/cccdValidator";
import { BrandLogo } from "../components/BrandLogo";
import LegalPolicyModal, { LEGAL_DOC_IDS } from "../components/LegalPolicyModal";
import { cn } from "@/lib/utils";
import { getDefaultRouteForUser } from "../constants/roles";
import { prefetchAuthPublicKey } from "../utils/authCrypto";

const slideVariants = {
  enter: (direction) => ({
    x: direction > 0 ? 24 : -24,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
    transition: {
      duration: 0.24,
      ease: [0.22, 1, 0.36, 1],
    },
  },
  exit: (direction) => ({
    x: direction > 0 ? -24 : 24,
    opacity: 0,
    transition: {
      duration: 0.16,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

const INPUT_CLASS =
  "auth-input h-11 w-full rounded-lg border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] pl-10 pr-4 text-[13.5px] text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none transition-colors hover:border-[#B9BECB] dark:hover:border-zinc-600 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#121216]";

const INPUT_INVALID_CLASS =
  "!border-red-500 dark:!border-red-500 focus:!border-red-500 dark:focus:!border-red-500";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LABEL_CLASS =
  "mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300";

const DEFAULT_GOOGLE_CLIENT_ID =
  "128500365753-o0ab9gi875j9n4iiabpe8187hhop51gl.apps.googleusercontent.com";

// Holds the latest mounted AuthScene callback so GSI initialize() never invokes a stale closure across route/logout cycles.
let activeGoogleCredentialHandler = null;

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

function GoogleSignInButton({
  gsiReady,
  gsiLoadFailed,
  loading,
  disabled,
  isVi,
  loadingLabel,
  fallbackLabel,
}) {
  const containerRef = useRef(null);
  const buttonHostRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(360);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const measure = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) {
        setContainerWidth(w);
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Google Identity Services renderButton accepts integer width up to 400px
  const gsiWidth = Math.max(240, Math.min(400, containerWidth));
  const scaleX = containerWidth > gsiWidth ? containerWidth / gsiWidth : 1;

  useEffect(() => {
    const host = buttonHostRef.current;
    if (!gsiReady || loading || !host || !window.google?.accounts?.id) return;
    host.innerHTML = "";
    try {
      window.google.accounts.id.renderButton(host, {
        type: "standard",
        theme: "outline",
        size: "large",
        shape: "rectangular",
        text: "continue_with",
        logo_alignment: "center",
        width: gsiWidth,
        locale: isVi ? "vi" : "en",
      });
    } catch (err) {
      console.warn("Google renderButton error:", err);
    }
  }, [gsiReady, loading, gsiWidth, isVi]);

  if (loading) {
    return (
      <div className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-[13px] font-semibold text-zinc-700 dark:text-zinc-200 opacity-75">
        <Spinner />
        <span>{loadingLabel}</span>
      </div>
    );
  }

  if (gsiLoadFailed) {
    return (
      <div className="rounded-lg border border-amber-300/80 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2.5 text-center text-[12px] text-amber-800 dark:text-amber-200">
        {isVi
          ? "Không thể tải nút Google Sign-In. Vui lòng tắt trình chặn script cho accounts.google.com hoặc đăng nhập bằng Email/Mật khẩu."
          : "Could not load Google Sign-In. Please disable script blockers for accounts.google.com or sign in with Email/Password."}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cn(
        "group relative h-11 w-full overflow-hidden rounded-lg",
        disabled && "pointer-events-none opacity-60"
      )}
    >
      {/* Visual Three Knight styled button underneath */}
      <div
        aria-hidden="true"
        className="flex h-full w-full items-center justify-center gap-2.5 rounded-lg border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-[13px] font-semibold text-zinc-800 dark:text-zinc-100 transition-colors group-hover:border-[#B9BECB] dark:group-hover:border-zinc-600 group-hover:bg-[#F4F5F8] dark:group-hover:bg-zinc-800"
      >
        <GoogleIcon />
        <span>{fallbackLabel}</span>
      </div>

      {/* Real interactive Google GSI iframe overlaid transparently across the entire button */}
      {gsiReady && (
        <div
          ref={buttonHostRef}
          style={{ transform: `scale(${scaleX}, 1.15)` }}
          className="absolute inset-0 z-10 flex items-center justify-center opacity-[0.001] cursor-pointer"
        />
      )}
    </div>
  );
}

function Spinner({ className = "text-current" }) {
  return (
    <svg className={cn("h-4 w-4 animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

export default function AuthScene() {
  const navigate = useNavigate();
  const location = useLocation();
  const { googleLogin } = useAuth();
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const isRegister = location.pathname.startsWith("/register");
  const direction = isRegister ? 1 : -1;

  // Google OAuth state (uses official renderButton iframe directly so Brave/CocCoc/Incognito work without One Tap)
  const [gsiReady, setGsiReady] = useState(false);
  const [gsiLoadFailed, setGsiLoadFailed] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState("");
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [resetSuccessBanner, setResetSuccessBanner] = useState("");
  const [loginEmailTouched, setLoginEmailTouched] = useState(false);
  const [registerEmailTouched, setRegisterEmailTouched] = useState(false);
  const [forgotEmailTouched, setForgotEmailTouched] = useState(false);
  const [legalModalDoc, setLegalModalDoc] = useState(null);

  useEffect(() => {
    prefetchAuthPublicKey();
  }, []);

  useEffect(() => {
    setGoogleError("");
    setLoginEmailTouched(false);
    setRegisterEmailTouched(false);
    setForgotEmailTouched(false);
    if (isRegister) {
      setIsForgotPassword(false);
    }
  }, [location.pathname, isRegister]);

  const handleGoogleCredential = async (idToken) => {
    setGoogleLoading(true);
    setGoogleError("");
    try {
      const res = await googleLogin(idToken);
      const user = res?.data?.user;
      setTimeout(() => {
        navigate(getDefaultRouteForUser(user));
      }, 700);
    } catch (err) {
      setGoogleError(err?.message || tr("Đăng nhập Google thất bại. Vui lòng thử lại.", "Google sign-in failed. Please try again."));
    } finally {
      setGoogleLoading(false);
    }
  };

  useEffect(() => {
    activeGoogleCredentialHandler = handleGoogleCredential;
    return () => {
      if (activeGoogleCredentialHandler === handleGoogleCredential) {
        activeGoogleCredentialHandler = null;
      }
    };
  });

  useEffect(() => {
    const clientId =
      (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim() || DEFAULT_GOOGLE_CLIENT_ID;

    const initGsi = () => {
      if (!window.google?.accounts?.id) return false;
      if (window.__gsiInitializedClientId !== clientId) {
        try {
          window.google.accounts.id.initialize({
            client_id: clientId,
            callback: async (response) => {
              if (response?.credential && activeGoogleCredentialHandler) {
                await activeGoogleCredentialHandler(response.credential);
              }
            },
            auto_select: false,
            cancel_on_tap_outside: true,
          });
          window.__gsiInitializedClientId = clientId;
        } catch (err) {
          console.warn("Google Identity initialization error:", err);
          return false;
        }
      }
      setGsiLoadFailed(false);
      setGsiReady(true);
      return true;
    };

    if (initGsi()) return undefined;

    let elapsed = 0;
    const intervalMs = 200;
    const maxWaitMs = 8000;
    const timer = setInterval(() => {
      elapsed += intervalMs;
      if (initGsi()) {
        clearInterval(timer);
      } else if (elapsed >= maxWaitMs) {
        clearInterval(timer);
        setGsiLoadFailed(true);
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, []);

  // Login hook
  const {
    email: loginEmail,
    setEmail: setLoginEmail,
    password: loginPassword,
    setPassword: setLoginPassword,
    showPassword: showLoginPassword,
    setShowPassword: setShowLoginPassword,
    rememberMe,
    setRememberMe,
    loading: loginLoading,
    errorMessage: loginError,
    successMessage: loginSuccess,
    sessionExpired,
    unverifiedEmail,
    handleSubmit: handleLoginSubmit,
  } = useLogin();

  // Register hook
  const {
    fullName,
    setFullName,
    email: registerEmail,
    setEmail: setRegisterEmail,
    phoneNumber,
    setPhoneNumber,
    identityNumber,
    setIdentityNumber,
    password: registerPassword,
    setPassword: setRegisterPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword: showRegisterPassword,
    setShowPassword: setShowRegisterPassword,
    showConfirmPassword,
    setShowConfirmPassword,
    isOtpStep,
    setIsOtpStep,
    otpCode,
    setOtpCode,
    resendCooldown,
    loading: registerLoading,
    otpLoading,
    resendLoading,
    errorMessage: registerError,
    successMessage: registerSuccess,
    handleSubmit: handleRegisterSubmit,
    handleVerifyOtp,
    handleResendOtp,
    openOtpForEmail,
  } = useRegister();

  const hasConfirm = confirmPassword.length > 0;
  const isMatch = hasConfirm && registerPassword === confirmPassword;
  const isMismatch = hasConfirm && registerPassword !== confirmPassword;

  // Forgot Password hook
  const {
    step: forgotStep,
    email: forgotEmail,
    setEmail: setForgotEmail,
    otpCode: forgotOtpCode,
    setOtpCode: setForgotOtpCode,
    newPassword: forgotNewPassword,
    setNewPassword: setForgotNewPassword,
    confirmNewPassword: forgotConfirmNewPassword,
    setConfirmNewPassword: setForgotConfirmNewPassword,
    showNewPassword: showForgotNewPassword,
    setShowNewPassword: setShowForgotNewPassword,
    showConfirmNewPassword: showForgotConfirmNewPassword,
    setShowConfirmNewPassword: setShowForgotConfirmNewPassword,
    cooldown: forgotCooldown,
    expirationMinutes: forgotExpirationMinutes,
    requestLoading: forgotRequestLoading,
    resetLoading: forgotResetLoading,
    resendLoading: forgotResendLoading,
    errorMessage: forgotError,
    successMessage: forgotSuccess,
    resetFormState: resetForgotForm,
    handleRequestOtp: handleForgotRequestOtp,
    handleResendOtp: handleForgotResendOtp,
    handleResetPassword: handleForgotResetPassword,
    backToEmailStep: backToForgotEmailStep,
  } = useForgotPassword({
    onResetSuccess: (resetEmail, msg) => {
      setIsForgotPassword(false);
      setLoginEmail(resetEmail);
      setLoginPassword("");
      setResetSuccessBanner(msg);
    },
  });

  const hasForgotConfirm = forgotConfirmNewPassword.length > 0;
  const isForgotMatch = hasForgotConfirm && forgotNewPassword === forgotConfirmNewPassword;
  const isForgotMismatch = hasForgotConfirm && forgotNewPassword !== forgotConfirmNewPassword;

  const isLoginEmailInvalid =
    loginEmailTouched && loginEmail.trim().length > 0 && !EMAIL_REGEX.test(loginEmail.trim());
  const isRegisterEmailInvalid =
    registerEmailTouched && registerEmail.trim().length > 0 && !EMAIL_REGEX.test(registerEmail.trim());
  const isForgotEmailInvalid =
    forgotEmailTouched && forgotEmail.trim().length > 0 && !EMAIL_REGEX.test(forgotEmail.trim());

  return (
    <div className="relative flex min-h-screen w-full overflow-x-hidden bg-[#ECEEF2] text-zinc-950 transition-colors duration-200 dark:bg-[#09090B] dark:text-zinc-100">
      <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-12">
        {/* LEFT MONOLITH PANEL (5 cols on lg+): Full-Height Obsidian Architectural Showcase */}
        <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-zinc-800 bg-[#18181B] p-10 text-zinc-100 lg:col-span-5 lg:flex xl:p-12">
          {/* Subtle Architectural 3-Pillar Top Accent echoing BrandLogo */}
          <div className="relative z-10">
            <div className="mb-8 grid grid-cols-12 gap-1.5" aria-hidden="true">
              <div className="col-span-4 h-1 bg-zinc-700" />
              <div className="col-span-4 h-1 bg-[#3B82F6]" />
              <div className="col-span-4 h-1 bg-zinc-700" />
            </div>

            <Link
              to="/"
              className="group inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#18181B]"
            >
              <BrandLogo
                size="lg"
                theme="dark"
                subtitle={isVi ? "Kho tự quản thông minh" : "Smart Self-Storage"}
                markClassName="transition-transform duration-200 group-hover:scale-[1.03]"
              />
            </Link>

            <h2 className="mt-12 font-display text-3xl font-black tracking-[-0.03em] leading-[1.1] text-white xl:text-4xl">
              {isVi
                ? "Quản trị ô kho, mã PIN 24/7 và thanh toán VietQR trên một nền tảng."
                : "Manage your storage unit, 24/7 PIN access, and VietQR billing in one portal."}
            </h2>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-400">
              {isVi
                ? "Đăng nhập hoặc khởi tạo tài khoản để đặt kho trực tuyến, xuất trình QR Gate Pass khi nhận kho và theo dõi hợp đồng theo thời gian thực."
                : "Sign in or create an account to reserve units online, present your QR Gate Pass at check-in, and monitor rental agreements in real time."}
            </p>
          </div>

          {/* 3-Pillar Operational Architecture Summary */}
          <div className="relative z-10 mt-10 space-y-3 border-t border-zinc-800 pt-7">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-zinc-800 bg-[#09090B] text-[#3B82F6]">
                <QrCode className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {isVi ? "Đặt kho & Thanh toán VietQR tức thì" : "Instant Online Booking & VietQR"}
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {isVi
                    ? "Xác nhận chỗ trực tuyến 100%, không cần làm thủ tục tại quầy."
                    : "100% digital reservation with automated payment confirmation."}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-zinc-800 bg-[#09090B] text-emerald-400">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {isVi ? "Mã PIN 6 số riêng tư & Ủy quyền thành viên" : "Private 6-Digit PIN & Shared Members"}
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {isVi
                    ? "Chủ động đổi mã khóa và cấp quyền ra vào cho người thân, nhân viên."
                    : "Rotate your keypad code and manage authorized members anytime."}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-zinc-800 bg-[#09090B] text-zinc-300">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {isVi ? "Biên bản bàn giao & Kiểm định minh bạch" : "Verified Handover & Inspection Records"}
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {isVi
                    ? "Lưu trữ đầy đủ ảnh nghiệm thu nhận kho, trả kho và đối soát tiền cọc."
                    : "Every check-in, move-out report, and deposit settlement stays documented."}
                </p>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-8 flex items-center justify-between border-t border-zinc-800 pt-5 text-xs text-zinc-500">
            <span>© {new Date().getFullYear()} Three Knight</span>
            <Link to="/units" className="font-semibold text-zinc-300 transition-colors hover:text-white">
              {isVi ? "Xem danh sách ô kho →" : "Browse units →"}
            </Link>
          </div>
        </aside>

        {/* RIGHT AUTH WORKSPACE (7 cols on lg+) */}
        <div className="flex min-h-screen flex-col lg:col-span-7">
          {/* Compact Top Controls Bar */}
          <header className="relative z-10 flex h-16 flex-shrink-0 items-center justify-between border-b border-[#D4D7DF] bg-white px-4 sm:px-8 dark:border-zinc-800 dark:bg-[#09090B]">
            <div className="flex items-center gap-3">
              <Link
                to="/"
                className="group inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] lg:hidden"
              >
                <BrandLogo
                  size="sm"
                  subtitle={isVi ? "Kho tự quản thông minh" : "Smart Self-Storage"}
                  markClassName="transition-transform duration-200 group-hover:scale-[1.03]"
                />
              </Link>
              <Link
                to="/"
                className="hidden text-xs font-semibold text-zinc-600 transition-colors hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white lg:inline-flex"
              >
                {isVi ? "← Quay về trang giới thiệu" : "← Back to Home"}
              </Link>
            </div>

            <div className="flex items-center gap-2">
              <ThemeSwitcher />
              <LanguageSwitcher />
            </div>
          </header>

          {/* Centered Auth Console */}
          <main className="auth-main relative z-10 mx-auto flex w-full flex-1 items-center justify-center px-4 py-8 sm:px-6">
            <div className="mx-auto w-full max-w-[460px]">
              <motion.section
                layout
                transition={{
                  layout: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                }}
                className="auth-console relative overflow-hidden rounded-lg border"
              >
                <div className="p-5 sm:p-7">
                  {/* Segmented Tab Switcher */}
                  <div className="mb-5 flex h-11 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-1 dark:border-zinc-800 dark:bg-[#09090B]">
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(false);
                        navigate("/login");
                      }}
                      className={cn(
                        "relative flex h-full flex-1 items-center justify-center rounded-sm text-[13px] font-semibold transition-colors cursor-pointer",
                        !isRegister
                          ? "text-white"
                          : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-200"
                      )}
                    >
                      {!isRegister && (
                        <motion.div
                          layoutId="auth-tab-pill"
                          className="absolute inset-0 rounded-sm bg-[#18181B] dark:bg-[#2563EB]"
                          transition={{ type: "spring", stiffness: 450, damping: 35 }}
                        />
                      )}
                      <span className="relative z-10 flex items-center justify-center gap-1.5">
                        <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("auth.sign_in", "Sign In")}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(false);
                        setResetSuccessBanner("");
                        navigate("/register");
                      }}
                      className={cn(
                        "relative flex h-full flex-1 items-center justify-center rounded-sm text-[13px] font-semibold transition-colors cursor-pointer",
                        isRegister
                          ? "text-white"
                          : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-200"
                      )}
                    >
                      {isRegister && (
                        <motion.div
                          layoutId="auth-tab-pill"
                          className="absolute inset-0 rounded-sm bg-[#18181B] dark:bg-[#2563EB]"
                          transition={{ type: "spring", stiffness: 450, damping: 35 }}
                        />
                      )}
                      <span className="relative z-10 flex items-center justify-center gap-1.5">
                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("auth.sign_up", "Sign Up")}
                      </span>
                    </button>
                  </div>

                  {/* Google error banner */}
                  {googleError && (
                    <div
                      role="alert"
                      className="mb-4 flex items-center justify-between gap-2 rounded-md border border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-950/50 p-3 text-[13px] text-red-800 dark:text-red-200"
                    >
                      <div className="flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                        <span>{googleError}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setGoogleError("")}
                        className="rounded-xs p-0.5 text-red-500 hover:bg-red-100 dark:hover:bg-red-900/50 transition cursor-pointer"
                        aria-label={t("common.close", "Đóng")}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <AnimatePresence mode="wait" custom={direction} initial={false}>
                    {!isRegister && isForgotPassword ? (
                      /* ================= FORGOT / RESET PASSWORD VIEW ================= */
                      <motion.div
                        key={`forgot-scene-${forgotStep}`}
                        custom={direction}
                        variants={slideVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        className="space-y-4"
                      >
                        <div>
                          <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
                            {forgotStep === "email"
                              ? t("auth.forgot_title", "Quên mật khẩu")
                              : t("auth.reset_title", "Đặt lại mật khẩu")}
                          </h1>
                          <p className="mt-1 text-[13px] text-zinc-600 dark:text-zinc-400">
                            {forgotStep === "email"
                              ? t(
                                  "auth.forgot_subtitle",
                                  "Nhập email tài khoản của bạn để nhận mã OTP đặt lại mật khẩu."
                                )
                              : t(
                                  "auth.reset_subtitle",
                                  "Nhập mã OTP 6 chữ số đã gửi tới email và mật khẩu mới của bạn."
                                )}
                          </p>
                        </div>

                        {forgotError && (
                          <div
                            role="alert"
                            className="flex items-center gap-2 rounded-md border border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-950/40 p-3 text-[13px] text-red-800 dark:text-red-200"
                          >
                            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                            <span>{forgotError}</span>
                          </div>
                        )}

                        {forgotSuccess && (
                          <div
                            role="status"
                            aria-live="polite"
                            className="flex items-center gap-2 rounded-md border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-[13px] text-emerald-800 dark:text-emerald-200"
                          >
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                            <span>{forgotSuccess}</span>
                          </div>
                        )}

                      {forgotStep === "email" ? (
                        <form
                          noValidate
                          onSubmit={(e) => {
                            setErrorPopupDismissed(false);
                            setForgotEmailTouched(true);
                            handleForgotRequestOtp(e);
                          }}
                          className="space-y-3.5"
                        >
                          <div>
                            <label htmlFor="forgot-email" className={LABEL_CLASS}>
                              {t("auth.email", "Email")}
                            </label>
                            <div className="relative">
                              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                              <input
                                id="forgot-email"
                                name="email"
                                type="email"
                                autoComplete="email"
                                autoCorrect="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                required
                                aria-invalid={isForgotEmailInvalid}
                                placeholder="name@threeknight.vn"
                                value={forgotEmail}
                                onChange={(e) => setForgotEmail(e.target.value)}
                                onBlur={() => setForgotEmailTouched(true)}
                                className={cn(INPUT_CLASS, isForgotEmailInvalid && INPUT_INVALID_CLASS)}
                              />
                            </div>
                            {isForgotEmailInvalid && (
                              <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                                {t("auth.invalid_email_format", "Email không đúng định dạng (vd: name@domain.com)")}
                              </p>
                            )}
                          </div>

                          <button
                            type="submit"
                            disabled={forgotRequestLoading}
                            className="mt-1 flex h-11 w-full items-center justify-center gap-2 bastion-chamfer-sm bg-[#18181B] text-[13.5px] font-bold text-white transition-colors hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-70 cursor-pointer"
                          >
                            {forgotRequestLoading ? (
                              <span className="flex items-center justify-center gap-2">
                                <Spinner />
                                {t("auth.sending_otp", "Đang gửi mã OTP...")}
                              </span>
                            ) : (
                              <>
                                {t("auth.send_reset_otp", "Gửi mã OTP")}
                                <ArrowRight className="h-4 w-4" />
                              </>
                            )}
                          </button>

                          <div className="pt-1 text-center text-[13px]">
                            <button
                              type="button"
                              onClick={() => setIsForgotPassword(false)}
                              className="font-semibold text-zinc-600 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 hover:underline cursor-pointer"
                            >
                              {t("auth.back_to_login", "← Quay lại đăng nhập")}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <form
                          noValidate
                          onSubmit={(e) => {
                            setErrorPopupDismissed(false);
                            handleForgotResetPassword(e);
                          }}
                          className="space-y-3.5"
                        >
                          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950/60 px-3.5 py-2.5 text-[12.5px] text-zinc-600 dark:text-zinc-300">
                            {t("auth.sent_code_to", "Chúng tôi đã gửi mã xác thực gồm 6 chữ số tới")}{" "}
                            <strong className="text-zinc-900 dark:text-white">{forgotEmail.trim()}</strong>.{" "}
                            <span className="text-zinc-500 dark:text-zinc-400">
                              ({t("auth.otp_expires_in", "Mã OTP có hiệu lực trong")} {forgotExpirationMinutes}{" "}
                              {t("auth.minutes", "phút")})
                            </span>
                          </div>

                          <div>
                            <label htmlFor="forgot-otp" className={LABEL_CLASS}>
                              {t("auth.enter_otp", "Mã xác thực OTP")}
                            </label>
                            <input
                              id="forgot-otp"
                              name="otpCode"
                              type="text"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              required
                              maxLength={6}
                              placeholder="000000"
                              value={forgotOtpCode}
                              onChange={(e) => setForgotOtpCode(e.target.value.replace(/\D/g, ""))}
                              className="auth-input h-11 w-full rounded-xl border border-zinc-300/90 dark:border-zinc-700/90 bg-zinc-50/85 dark:bg-zinc-950/80 px-4 text-center font-mono text-[20px] font-bold tracking-[0.35em] text-zinc-900 dark:text-white outline-none transition focus:border-blue-600 dark:focus:border-blue-500 focus:bg-white dark:focus:bg-zinc-950"
                            />
                          </div>

                          <div>
                            <label htmlFor="forgot-new-password" className={LABEL_CLASS}>
                              {t("auth.new_password", "Mật khẩu mới")}
                            </label>
                            <div className="relative">
                              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                              <input
                                id="forgot-new-password"
                                name="newPassword"
                                type={showForgotNewPassword ? "text" : "password"}
                                autoComplete="new-password"
                                required
                                placeholder="••••••••"
                                value={forgotNewPassword}
                                onChange={(e) => setForgotNewPassword(e.target.value)}
                                className={cn(INPUT_CLASS, "pr-10")}
                              />
                              <button
                                type="button"
                                aria-pressed={showForgotNewPassword}
                                onClick={() => setShowForgotNewPassword((prev) => !prev)}
                                aria-label={showForgotNewPassword ? tr("Ẩn mật khẩu", "Hide password") : tr("Hiện mật khẩu", "Show password")}
                                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition cursor-pointer"
                              >
                                {showForgotNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                            <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                              {t("auth.min_chars", "Tối thiểu 6 ký tự")}
                            </p>
                          </div>

                          <div>
                            <label htmlFor="forgot-confirm-password" className={LABEL_CLASS}>
                              {t("auth.confirm_new_password", "Xác nhận mật khẩu mới")}
                            </label>
                            <div className="relative">
                              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                              <input
                                id="forgot-confirm-password"
                                name="confirmNewPassword"
                                type={showForgotConfirmNewPassword ? "text" : "password"}
                                autoComplete="new-password"
                                required
                                placeholder="••••••••"
                                value={forgotConfirmNewPassword}
                                onChange={(e) => setForgotConfirmNewPassword(e.target.value)}
                                className={cn(INPUT_CLASS, "pr-10")}
                              />
                              <button
                                type="button"
                                aria-pressed={showForgotConfirmNewPassword}
                                onClick={() => setShowForgotConfirmNewPassword((prev) => !prev)}
                                aria-label={showForgotConfirmNewPassword ? tr("Ẩn mật khẩu", "Hide password") : tr("Hiện mật khẩu", "Show password")}
                                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition cursor-pointer"
                              >
                                {showForgotConfirmNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                              </button>
                            </div>
                            {hasForgotConfirm && (
                              <p
                                className={cn(
                                  "mt-1 text-[11px] font-medium",
                                  isForgotMatch
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : isForgotMismatch
                                    ? "text-red-600 dark:text-red-400"
                                    : "text-zinc-500"
                                )}
                              >
                                {isForgotMatch
                                  ? t("auth.passwords_match", "✓ Mật khẩu khớp")
                                  : t("auth.passwords_must_match", "✕ Mật khẩu phải khớp nhau")}
                              </p>
                            )}
                          </div>

                          <button
                            type="submit"
                            disabled={forgotResetLoading || forgotOtpCode.length !== 6}
                            className="mt-1 flex h-11 w-full items-center justify-center gap-2 bastion-chamfer-sm bg-[#18181B] text-[13.5px] font-bold text-white transition-colors hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-70 cursor-pointer"
                          >
                            {forgotResetLoading ? (
                              <span className="flex items-center justify-center gap-2">
                                <Spinner />
                                {t("auth.resetting_password", "Đang đặt lại mật khẩu...")}
                              </span>
                            ) : (
                              <>
                                {t("auth.reset_password_btn", "Đặt lại mật khẩu")}
                                <ArrowRight className="h-4 w-4" />
                              </>
                            )}
                          </button>

                          <div className="flex items-center justify-between pt-1 text-[12px]">
                            <button
                              type="button"
                              onClick={backToForgotEmailStep}
                              className="font-medium text-zinc-500 dark:text-zinc-400 hover:underline cursor-pointer"
                            >
                              {t("auth.change_email", "← Đổi email")}
                            </button>

                            <button
                              type="button"
                              disabled={forgotResendLoading || forgotCooldown > 0}
                              onClick={handleForgotResendOtp}
                              className="font-semibold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50 cursor-pointer"
                            >
                              {forgotCooldown > 0
                                ? `${t("auth.resend_in", "Gửi lại sau")} ${forgotCooldown}s`
                                : forgotResendLoading
                                ? t("auth.resending", "Đang gửi lại...")
                                : t("auth.resend_code", "Gửi lại mã")}
                            </button>
                          </div>
                        </form>
                      )}
                    </motion.div>
                  ) : !isRegister ? (
                    /* ================= SIGN IN VIEW ================= */
                    <motion.div
                      key="signin-scene"
                      custom={direction}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      className="space-y-4"
                    >
                      <div>
                        <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
                          {t("auth.sign_in", "Sign In")}
                        </h1>
                        <p className="mt-1 text-[13px] text-zinc-600 dark:text-zinc-400">
                          {t(
                            "auth.welcome_back",
                            isVi
                              ? "Truy cập hệ thống quản lý & đặt kho thông minh Three Knight."
                              : "Access your Three Knight smart storage & unit management portal."
                          )}
                        </p>
                      </div>

                      {sessionExpired && (
                        <div
                          role="alert"
                          className="flex items-center gap-2 rounded-md border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-950/40 p-3 text-[13px] text-amber-900 dark:text-amber-200"
                        >
                          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                          <span>{t("auth.session_expired", "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.")}</span>
                        </div>
                      )}

                      {loginError && (
                        <div
                          role="alert"
                          className="rounded-md border border-[#FECACA] dark:border-rose-500/30 bg-[#FEF2F2] dark:bg-rose-950/40 p-3 text-[13px] text-[#991B1B] dark:text-rose-200"
                        >
                          <div className="flex items-center gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626] dark:text-rose-400" aria-hidden="true" />
                            <span>{loginError}</span>
                          </div>
                          {unverifiedEmail && (
                            <div className="mt-2.5 flex items-center justify-between border-t border-[#FECACA]/80 dark:border-rose-500/20 pt-2 text-[12px]">
                              <span>{t("auth.activate_account_prompt", "Kích hoạt tài khoản này?")}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  openOtpForEmail(unverifiedEmail);
                                  navigate("/register");
                                }}
                                className="rounded font-bold text-[#2563EB] dark:text-blue-400 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 cursor-pointer"
                              >
                                {t("auth.verify_otp_link", "Xác thực mã OTP →")}
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {(loginSuccess || resetSuccessBanner) && (
                        <div
                          role="status"
                          aria-live="polite"
                          className="flex items-center gap-2 rounded-md border border-[#A7F3D0] dark:border-emerald-500/30 bg-[#ECFDF5] dark:bg-emerald-950/40 p-3 text-[13px] text-[#065F46] dark:text-emerald-200"
                        >
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669] dark:text-emerald-400" aria-hidden="true" />
                          <span>{loginSuccess || resetSuccessBanner}</span>
                        </div>
                      )}

                      <form
                        noValidate
                        onSubmit={(e) => {
                          setGoogleError("");
                          setResetSuccessBanner("");
                          setLoginEmailTouched(true);
                          handleLoginSubmit(e);
                        }}
                        className="space-y-3.5"
                      >
                        <div>
                          <label htmlFor="login-email" className={LABEL_CLASS}>
                            {t("auth.email_or_username", "Email or Username")}
                          </label>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                            <input
                              id="login-email"
                              name="email"
                              type="email"
                              autoComplete="username"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              enterKeyHint="next"
                              required
                              aria-invalid={isLoginEmailInvalid}
                              placeholder="name@threeknight.vn"
                              value={loginEmail}
                              onChange={(e) => {
                                if (googleError) setGoogleError("");
                                setLoginEmail(e.target.value);
                              }}
                              onBlur={() => setLoginEmailTouched(true)}
                              className={cn(INPUT_CLASS, isLoginEmailInvalid && INPUT_INVALID_CLASS)}
                            />
                          </div>
                          {isLoginEmailInvalid && (
                            <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                              {t("auth.invalid_email_format", "Email không đúng định dạng (vd: name@domain.com)")}
                            </p>
                          )}
                        </div>

                        <div>
                          <div className="mb-1.5 flex items-center justify-between">
                            <label htmlFor="login-password" className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
                              {t("auth.password", "Password")}
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setGoogleError("");
                                setResetSuccessBanner("");
                                resetForgotForm(loginEmail);
                                setIsForgotPassword(true);
                              }}
                              className="text-[12px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                            >
                              {t("auth.forgot_password", "Forgot password?")}
                            </button>
                          </div>

                          <div className="relative">
                            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                            <input
                              id="login-password"
                              name="password"
                              type={showLoginPassword ? "text" : "password"}
                              autoComplete="current-password"
                              enterKeyHint="done"
                              required
                              placeholder="••••••••"
                              value={loginPassword}
                              onChange={(e) => {
                                if (googleError) setGoogleError("");
                                setLoginPassword(e.target.value);
                              }}
                              className={cn(INPUT_CLASS, "pr-10")}
                            />
                            <button
                              type="button"
                              aria-pressed={showLoginPassword}
                              onClick={() => setShowLoginPassword((prev) => !prev)}
                              aria-label={showLoginPassword ? tr("Ẩn mật khẩu", "Hide password") : tr("Hiện mật khẩu", "Show password")}
                              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition cursor-pointer"
                            >
                              {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center pt-0.5">
                          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-zinc-600 dark:text-zinc-300">
                            <input
                              id="login-remember"
                              name="rememberMe"
                              type="checkbox"
                              checked={rememberMe}
                              onChange={(e) => setRememberMe(e.target.checked)}
                              className="h-4 w-4 rounded accent-blue-600 dark:accent-blue-500"
                            />
                            {t("auth.remember_me", "Remember me")}
                          </label>
                        </div>

                        <button
                          type="submit"
                          disabled={loginLoading || googleLoading}
                          className="mt-1 flex h-11 w-full items-center justify-center gap-2 bastion-chamfer-sm bg-[#18181B] text-[13.5px] font-bold text-white transition-colors hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-70 cursor-pointer"
                        >
                          {loginLoading ? (
                            <span className="flex items-center justify-center gap-2">
                              <Spinner />
                              {t("auth.signing_in", "Signing in...")}
                            </span>
                          ) : (
                            <>
                              {t("auth.sign_in", "Sign In")}
                              <ArrowRight className="h-4 w-4" />
                            </>
                          )}
                        </button>
                      </form>

                      <div className="my-4 flex items-center justify-center gap-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                        <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                        {t("auth.or_continue_with", "or continue with")}
                        <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-800" />
                      </div>

                      <GoogleSignInButton
                        gsiReady={gsiReady}
                        gsiLoadFailed={gsiLoadFailed}
                        loading={googleLoading}
                        disabled={loginLoading}
                        isVi={isVi}
                        loadingLabel={t("auth.connecting_google", "Đang kết nối Google...")}
                        fallbackLabel={t("auth.continue_google", "Continue with Google")}
                      />

                      <div className="pt-1 text-center text-[13px] text-zinc-500 dark:text-zinc-400">
                        {t("auth.no_account", "Don't have an account?")}{" "}
                        <button
                          type="button"
                          onClick={() => navigate("/register")}
                          className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {t("auth.sign_up", "Sign up")}
                        </button>
                      </div>
                    </motion.div>
                  ) : (
                    /* ================= SIGN UP / OTP VIEW ================= */
                    <motion.div
                      key="signup-scene"
                      custom={direction}
                      variants={slideVariants}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      className="space-y-4"
                    >
                      <div>
                        <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
                          {isOtpStep
                            ? t("auth.verify_account_title", "Xác thực tài khoản")
                            : t("auth.sign_up", "Đăng ký tài khoản")}
                        </h1>
                        {isOtpStep && (
                          <p className="mt-1 text-[13px] text-zinc-600 dark:text-zinc-400">
                            {t("auth.verify_account_subtitle", "Nhập mã gồm 6 chữ số đã được gửi đến email của bạn")}
                          </p>
                        )}
                      </div>

                      {registerError && (
                        <div
                          role="alert"
                          className="flex items-center gap-2 rounded-md border border-red-300 dark:border-red-500/30 bg-red-50 dark:bg-red-950/40 p-3 text-[13px] text-red-800 dark:text-red-200"
                        >
                          <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                          <span>{registerError}</span>
                        </div>
                      )}

                      {registerSuccess && (
                        <div
                          role="status"
                          aria-live="polite"
                          className="flex items-center gap-2 rounded-md border border-emerald-300 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-[13px] text-emerald-800 dark:text-emerald-200"
                        >
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          <span>{registerSuccess}</span>
                        </div>
                      )}

                      {isOtpStep ? (
                        <form
                          noValidate
                          onSubmit={(e) => {
                            setErrorPopupDismissed(false);
                            handleVerifyOtp(e);
                          }}
                          className="space-y-4 text-center"
                        >
                          <div className="mx-auto flex h-12 w-12 items-center justify-center bastion-chamfer-sm bg-[#18181B] text-[#3B82F6] dark:bg-[#2563EB]/20 dark:text-[#60A5FA]">
                            <MailCheck className="h-5 w-5" aria-hidden="true" />
                          </div>

                          <div className="text-[13px] text-zinc-600 dark:text-zinc-300">
                            {t("auth.sent_code_to", "Chúng tôi đã gửi mã xác thực gồm 6 chữ số tới")}{" "}
                            <strong className="text-zinc-950 dark:text-white">{registerEmail}</strong>.
                          </div>

                          <div>
                            <input
                              type="text"
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              required
                              maxLength={6}
                              value={otpCode}
                              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                              className="auth-input h-12 w-52 rounded-lg border-2 border-[#2563EB] dark:border-[#3B82F6] bg-white dark:bg-[#18181B] text-center font-mono text-[24px] font-bold tracking-[0.3em] text-zinc-950 dark:text-white outline-none focus:ring-4 focus:ring-[#2563EB]/20"
                            />
                            <div className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                              {t("auth.code_valid_time", "Mã có hiệu lực trong 10 phút")}
                            </div>
                          </div>

                          <div className="space-y-3 pt-1">
                            <button
                              type="submit"
                              disabled={otpLoading || otpCode.length !== 6}
                              className="flex h-11 w-full items-center justify-center gap-2 bastion-chamfer-sm bg-[#18181B] text-[13.5px] font-bold text-white transition-colors hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-60 cursor-pointer"
                            >
                              {otpLoading ? (
                                <span className="flex items-center justify-center gap-2">
                                  <Spinner />
                                  {t("auth.verifying", "Đang xác thực...")}
                                </span>
                              ) : (
                                <>
                                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                                  {t("auth.verify_and_activate", "Xác thực & Kích hoạt")}
                                </>
                              )}
                            </button>

                            <div className="flex items-center justify-between text-[12px]">
                              <button
                                type="button"
                                onClick={() => setIsOtpStep(false)}
                                className="font-medium text-zinc-500 dark:text-zinc-400 hover:underline cursor-pointer"
                              >
                                {t("auth.back_to_edit", "← Quay lại chỉnh sửa")}
                              </button>

                              <button
                                type="button"
                                disabled={resendLoading || resendCooldown > 0}
                                onClick={handleResendOtp}
                                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50 cursor-pointer"
                              >
                                {resendCooldown > 0
                                  ? `${t("auth.resend_in", "Gửi lại sau")} ${resendCooldown}s`
                                  : resendLoading
                                  ? t("auth.resending", "Đang gửi lại...")
                                  : t("auth.resend_code", "Gửi lại mã")}
                              </button>
                            </div>
                          </div>
                        </form>
                      ) : (
                        <form
                          noValidate
                          onSubmit={(e) => {
                            setErrorPopupDismissed(false);
                            setRegisterEmailTouched(true);
                            handleRegisterSubmit(e);
                          }}
                          className="space-y-3"
                        >
                          <div>
                            <label htmlFor="register-fullname" className={LABEL_CLASS}>
                              {t("auth.full_name", "Full Name")} *
                            </label>
                            <div className="relative">
                              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                              <input
                                id="register-fullname"
                                name="fullName"
                                type="text"
                                autoComplete="name"
                                required
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                className={INPUT_CLASS}
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label htmlFor="register-email" className={LABEL_CLASS}>
                                {t("auth.email", "Email")} *
                              </label>
                              <div className="relative">
                                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                                <input
                                  id="register-email"
                                  name="email"
                                  type="email"
                                  autoComplete="email"
                                  autoCorrect="off"
                                  autoCapitalize="none"
                                  spellCheck={false}
                                  required
                                  aria-invalid={isRegisterEmailInvalid}
                                  value={registerEmail}
                                  onChange={(e) => setRegisterEmail(e.target.value)}
                                  onBlur={() => setRegisterEmailTouched(true)}
                                  className={cn(INPUT_CLASS, isRegisterEmailInvalid && INPUT_INVALID_CLASS)}
                                />
                              </div>
                              {isRegisterEmailInvalid && (
                                <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                                  {t("auth.invalid_email_format", "Email không đúng định dạng (vd: name@domain.com)")}
                                </p>
                              )}
                            </div>

                            <div>
                              <label htmlFor="register-phone" className={LABEL_CLASS}>
                                {t("auth.phone_number", "Phone Number")} *
                              </label>
                              <div className="relative">
                                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                                <input
                                  id="register-phone"
                                  name="phone"
                                  type="tel"
                                  autoComplete="tel"
                                  required
                                  value={phoneNumber}
                                  onChange={(e) => setPhoneNumber(e.target.value)}
                                  className={INPUT_CLASS}
                                />
                              </div>
                            </div>
                          </div>

                          <div>
                            <label htmlFor="register-cccd" className={LABEL_CLASS}>
                              {t("auth.identity_number", "Số CCCD")} *
                            </label>
                            <div className="relative">
                              <BadgeCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                              <input
                                id="register-cccd"
                                name="identityNumber"
                                type="text"
                                inputMode="numeric"
                                required
                                maxLength={12}
                                value={identityNumber}
                                onChange={(e) => setIdentityNumber(e.target.value.replace(/\D/g, "").slice(0, 12))}
                                placeholder={
                                  isVi
                                    ? "CCCD gồm đúng 12 chữ số (VD: 079200123456)"
                                    : "12-digit Citizen ID (e.g. 079200123456)"
                                }
                                className={INPUT_CLASS}
                              />
                            </div>
                            {identityNumber.length === 12 && (() => {
                              const check = validateVietnamCccd(identityNumber, { isVi });
                              if (check.valid) {
                                const genderLabel = isVi
                                  ? check.gender === "male"
                                    ? "Nam"
                                    : "Nữ"
                                  : check.gender === "male"
                                  ? "Male"
                                  : "Female";
                                return (
                                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#059669] dark:text-[#6EE7B7]">
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    <span>
                                      {isVi
                                        ? `Hợp lệ — ${check.provinceName} • ${genderLabel} • Năm sinh ${check.birthYear}`
                                        : `Valid — ${check.provinceName} • ${genderLabel} • Born ${check.birthYear}`}
                                    </span>
                                  </p>
                                );
                              }
                              return (
                                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#DC2626] dark:text-[#FDA4AF]">
                                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                  <span>{check.message}</span>
                                </p>
                              );
                            })()}
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label htmlFor="register-password" className={LABEL_CLASS}>
                                {t("auth.password", "Password")} *
                              </label>
                              <div className="relative">
                                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                                <input
                                  id="register-password"
                                  name="newPassword"
                                  type={showRegisterPassword ? "text" : "password"}
                                  autoComplete="new-password"
                                  required
                                  value={registerPassword}
                                  onChange={(e) => setRegisterPassword(e.target.value)}
                                  className={cn(INPUT_CLASS, "pr-10")}
                                />
                                <button
                                  type="button"
                                  aria-pressed={showRegisterPassword}
                                  onClick={() => setShowRegisterPassword((prev) => !prev)}
                                  aria-label={showRegisterPassword ? tr("Ẩn mật khẩu", "Hide password") : tr("Hiện mật khẩu", "Show password")}
                                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition cursor-pointer"
                                >
                                  {showRegisterPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                              </div>
                            </div>

                            <div>
                              <label htmlFor="register-confirm-password" className={LABEL_CLASS}>
                                {t("auth.confirm_password", "Confirm Password")} *
                              </label>
                              <div className="relative">
                                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                                <input
                                  id="register-confirm-password"
                                  name="confirmPassword"
                                  type={showConfirmPassword ? "text" : "password"}
                                  autoComplete="new-password"
                                  required
                                  value={confirmPassword}
                                  onChange={(e) => setConfirmPassword(e.target.value)}
                                  className={cn(
                                    INPUT_CLASS,
                                    "pr-10",
                                    isMismatch && "border-red-400 dark:border-red-500 focus:border-red-500",
                                    isMatch && "border-emerald-500 dark:border-emerald-400 focus:border-emerald-500"
                                  )}
                                />
                                <button
                                  type="button"
                                  aria-pressed={showConfirmPassword}
                                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                                  aria-label={showConfirmPassword ? tr("Ẩn mật khẩu", "Hide password") : tr("Hiện mật khẩu", "Show password")}
                                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-200 transition cursor-pointer"
                                >
                                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                              </div>
                            </div>
                          </div>

                          <div>
                            <div className="flex gap-1.5 pt-1">
                              <div className={cn("h-1.5 flex-1 rounded-full transition-colors", registerPassword.length >= 6 ? "bg-blue-600 dark:bg-blue-400" : "bg-zinc-200 dark:bg-zinc-800")} />
                              <div className={cn("h-1.5 flex-1 rounded-full transition-colors", registerPassword.length >= 8 ? "bg-blue-600 dark:bg-blue-400" : "bg-zinc-200 dark:bg-zinc-800")} />
                              <div className={cn("h-1.5 flex-1 rounded-full transition-colors", registerPassword.length >= 10 ? "bg-blue-600 dark:bg-blue-400" : "bg-zinc-200 dark:bg-zinc-800")} />
                              <div
                                className={cn(
                                  "h-1.5 flex-1 rounded-full transition-colors",
                                  isMatch ? "bg-emerald-500" : isMismatch ? "bg-red-500" : "bg-zinc-200 dark:bg-zinc-800"
                                )}
                              />
                            </div>
                            <div className="mt-1.5 flex items-center justify-between text-[11px]">
                              <span className="text-zinc-500 dark:text-zinc-400">{t("auth.min_chars", "Tối thiểu 6 ký tự")}</span>
                              {isMismatch && (
                                <span className="font-semibold text-red-600 dark:text-red-400">{t("auth.passwords_must_match", "✕ Mật khẩu phải khớp nhau")}</span>
                              )}
                              {isMatch && (
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{t("auth.passwords_match", "✓ Mật khẩu khớp")}</span>
                              )}
                              {!hasConfirm && (
                                <span className="text-zinc-400 dark:text-zinc-500">{t("auth.passwords_hint", "Mật khẩu xác nhận cần trùng khớp")}</span>
                              )}
                            </div>
                          </div>

                          <div className="pt-0.5">
                            <label className="flex items-start gap-2 text-[12px] text-zinc-600 dark:text-zinc-300 cursor-pointer">
                              <input
                                id="register-terms"
                                name="terms"
                                type="checkbox"
                                required
                                defaultChecked
                                className="mt-0.5 h-4 w-4 rounded accent-blue-600 dark:accent-blue-500"
                              />
                              <span>
                                {isVi ? "Tôi đồng ý với " : "I agree to the "}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setLegalModalDoc(LEGAL_DOC_IDS.TERMS);
                                  }}
                                  className="font-semibold text-blue-600 underline underline-offset-2 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xs dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                                >
                                  {t("auth.terms_service", isVi ? "Điều khoản dịch vụ" : "Terms of Service")}
                                </button>
                                {isVi ? " và " : " and "}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setLegalModalDoc(LEGAL_DOC_IDS.PRIVACY);
                                  }}
                                  className="font-semibold text-blue-600 underline underline-offset-2 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xs dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                                >
                                  {t("auth.privacy_policy", isVi ? "Chính sách bảo mật" : "Privacy Policy")}
                                </button>
                                .
                              </span>
                            </label>
                          </div>

                          <button
                            type="submit"
                            disabled={registerLoading || googleLoading}
                            className="mt-1 flex h-11 w-full items-center justify-center gap-2 bastion-chamfer-sm bg-[#18181B] text-[13.5px] font-bold text-white transition-colors hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-70 cursor-pointer"
                          >
                            {registerLoading ? (
                              <span className="flex items-center justify-center gap-2">
                                <Spinner />
                                {t("auth.creating_account", "Signing up...")}
                              </span>
                            ) : (
                              t("auth.sign_up", "Sign Up")
                            )}
                          </button>

                          <div className="my-3 flex items-center justify-center gap-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-400 dark:text-zinc-500">
                            <span className="h-px flex-1 bg-[#D4D7DF] dark:bg-zinc-800" />
                            {t("auth.or_continue_with", "hoặc tiếp tục với")}
                            <span className="h-px flex-1 bg-[#D4D7DF] dark:bg-zinc-800" />
                          </div>

                          <GoogleSignInButton
                            gsiReady={gsiReady}
                            gsiLoadFailed={gsiLoadFailed}
                            loading={googleLoading}
                            disabled={registerLoading}
                            isVi={isVi}
                            loadingLabel={t("auth.connecting_google", "Đang kết nối Google...")}
                            fallbackLabel={t("auth.continue_google", "Continue with Google")}
                          />
                        </form>
                      )}

                      <div className="pt-1 text-center text-[13px] text-zinc-500 dark:text-zinc-400">
                        {t("auth.already_have_account", "Đã có tài khoản?")}{" "}
                        <button
                          type="button"
                          onClick={() => navigate("/login")}
                          className="font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          {t("auth.sign_in", "Sign in")}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                </div>
              </motion.section>
            </div>
          </main>

          {/* Compact Legal Footer */}
          <footer className="relative z-10 flex-shrink-0 border-t border-[#D4D7DF] bg-white px-4 py-3.5 text-[12px] text-zinc-600 dark:border-zinc-800 dark:bg-[#09090B] dark:text-zinc-400 select-none">
            <div className="mx-auto flex max-w-[680px] flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[12px]">
              <Link to="/" className="transition hover:text-zinc-950 dark:hover:text-white hover:underline whitespace-nowrap">
                {isVi ? "Giới thiệu" : "About"}
              </Link>
              <span aria-hidden="true">•</span>
              <Link to="/units" className="transition hover:text-zinc-950 dark:hover:text-white hover:underline whitespace-nowrap">
                {isVi ? "Thuê ô kho" : "Rent a Unit"}
              </Link>
              <span aria-hidden="true">•</span>
              <Link to="/support" className="transition hover:text-zinc-950 dark:hover:text-white hover:underline whitespace-nowrap">
                {t("auth.help_center", tr("Trung tâm trợ giúp", "Help Center"))}
              </Link>
              <span aria-hidden="true">•</span>
              <Link to="/support?topic=terms" className="transition hover:text-zinc-950 dark:hover:text-white hover:underline whitespace-nowrap">
                {t("auth.terms_service", tr("Điều khoản dịch vụ", "Terms of Service"))}
              </Link>
              <span aria-hidden="true">•</span>
              <Link to="/support?topic=privacy" className="transition hover:text-zinc-950 dark:hover:text-white hover:underline whitespace-nowrap">
                {t("auth.privacy_policy", tr("Chính sách bảo mật", "Privacy Policy"))}
              </Link>
            </div>
          </footer>
        </div>
      </div>

      <LegalPolicyModal
        open={Boolean(legalModalDoc)}
        activeDocId={legalModalDoc}
        docIds={[LEGAL_DOC_IDS.TERMS, LEGAL_DOC_IDS.PRIVACY]}
        onSelectDoc={setLegalModalDoc}
        onClose={() => setLegalModalDoc(null)}
      />
    </div>
  );
}
