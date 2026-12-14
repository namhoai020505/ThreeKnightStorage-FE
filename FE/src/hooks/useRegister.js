import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { getDefaultRouteForUser } from "../constants/roles";
import { isValidVietnamCccd, isValidVietnamPhone } from "../utils/validation";

// Application layer: encapsulates Register page state, side effects and API data wiring.
export function useRegister() {
  const navigate = useNavigate();
  const { register, verifyOtp, resendOtp } = useAuth();
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [identityNumber, setIdentityNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // OTP Verification state
  const [isOtpStep, setIsOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const cooldownTimerRef = useRef(null);

  // Countdown timer for OTP resend cooldown
  useEffect(() => {
    if (resendCooldown > 0) {
      cooldownTimerRef.current = setInterval(() => {
        setResendCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(cooldownTimerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(cooldownTimerRef.current);
  }, [resendCooldown]);

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const cleanFullName = fullName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phoneNumber.trim();
    const cleanCccd = identityNumber.trim();

    if (!cleanFullName || !cleanEmail || !password || !cleanPhone || !cleanCccd) {
      setErrorMessage(tr("Vui lòng nhập đầy đủ Họ tên, Email, SĐT, CCCD và Mật khẩu (*).", "Please fill in Full Name, Email, Phone, National ID, and Password (*)."));
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMessage(tr("Địa chỉ email không đúng định dạng.", "Invalid email address format."));
      return;
    }

    if (!isValidVietnamPhone(cleanPhone)) {
      setErrorMessage(tr("Số điện thoại Việt Nam không hợp lệ (10 chữ số, bắt đầu bằng 0 hoặc +84).", "Invalid Vietnam phone number (10 digits starting with 0 or +84)."));
      return;
    }

    if (!isValidVietnamCccd(cleanCccd)) {
      setErrorMessage(tr("Số CCCD phải gồm đúng 12 chữ số theo chuẩn Căn cước công dân Việt Nam.", "National ID (CCCD) must be exactly 12 digits."));
      return;
    }

    if (password.length < 6) {
      setErrorMessage(tr("Mật khẩu phải có tối thiểu 6 ký tự.", "Password must be at least 6 characters long."));
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage(tr("Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại.", "Passwords do not match. Please verify your password."));
      return;
    }

    setLoading(true);
    try {
      const res = await register({
        fullName: cleanFullName,
        email: cleanEmail,
        password,
        phoneNumber: cleanPhone,
        identityNumber: cleanCccd,
      });

      setSuccessMessage(
        res?.message || tr("Đăng ký thành công! Mã OTP 6 chữ số đã được gửi tới email của bạn.", "Registration successful! A 6-digit OTP code has been sent to your email.")
      );
      setIsOtpStep(true);
      setResendCooldown(Number(res?.data?.cooldownSeconds ?? res?.cooldownSeconds ?? 60) || 60);
    } catch (err) {
      setErrorMessage(err?.message || tr("Đăng ký thất bại. Vui lòng thử lại.", "Registration failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const cleanCode = otpCode.trim();
    if (!cleanCode || cleanCode.length !== 6) {
      setErrorMessage(tr("Vui lòng nhập đủ mã OTP gồm 6 chữ số.", "Please enter the complete 6-digit OTP code."));
      return;
    }

    setOtpLoading(true);
    try {
      const res = await verifyOtp(email.trim(), cleanCode);
      setSuccessMessage(res?.message || tr("Kích hoạt tài khoản thành công! Đang chuyển hướng...", "Account activated successfully! Redirecting..."));

      const user = res?.data?.user;

      setTimeout(() => {
        navigate(getDefaultRouteForUser(user));
      }, 800);
    } catch (err) {
      setErrorMessage(err?.message || tr("Mã OTP không hợp lệ hoặc đã hết hạn.", "Invalid or expired OTP code."));
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || resendLoading) return;

    setErrorMessage("");
    setSuccessMessage("");
    setResendLoading(true);
    try {
      const res = await resendOtp(email.trim());
      setSuccessMessage(res?.message || tr("Mã OTP mới đã được gửi tới email của bạn.", "A new OTP code has been sent to your email."));
      setResendCooldown(Number(res?.data?.cooldownSeconds ?? res?.cooldownSeconds ?? 60) || 60);
    } catch (err) {
      setErrorMessage(err?.message || tr("Không thể gửi lại mã OTP. Vui lòng thử lại.", "Failed to resend OTP code. Please try again."));
    } finally {
      setResendLoading(false);
    }
  };

  const openOtpForEmail = (targetEmail) => {
    setEmail(targetEmail);
    setIsOtpStep(true);
    setErrorMessage("");
    setSuccessMessage(tr(`Vui lòng nhập mã OTP đã gửi đến ${targetEmail}`, `Please enter the OTP sent to ${targetEmail}`));
  };

  return {
    fullName,
    setFullName,
    email,
    setEmail,
    phoneNumber,
    setPhoneNumber,
    identityNumber,
    setIdentityNumber,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword,
    setShowPassword,
    showConfirmPassword,
    setShowConfirmPassword,
    isOtpStep,
    setIsOtpStep,
    otpCode,
    setOtpCode,
    resendCooldown,
    loading,
    otpLoading,
    resendLoading,
    errorMessage,
    successMessage,
    handleSubmit,
    handleVerifyOtp,
    handleResendOtp,
    openOtpForEmail,
  };
}

export default useRegister;
