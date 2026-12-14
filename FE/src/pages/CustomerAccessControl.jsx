import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAccessControl } from "../hooks/useAccessControl";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import authApi from "../services/api/authApi";
import { isValidVietnamCccd } from "../utils/validation";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import ShiftCoverageNotice from "../components/ShiftCoverageNotice";
import { FACILITY_GALLERY_PHOTOS as UNIT_PHOTOS } from "../constants/assets";
import UnitInformation from "../components/UnitInformation";
import AuthorizedMembersPanel from "../components/AuthorizedMembersPanel";

export default function CustomerAccessControl() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const label = (vi, en) => (isVi ? vi : en);

  const {
    rentalsLoading,
    activeRentals,
    selectedRental,
    selectedRentalId,
    setSelectedRentalId,
    currentUnitCode,
    currentFacilityCheckIn,
    showPin,
    setShowPin,
    credentials,
    credentialsLoading,
    credentialsError,
    handleCheckIn,
    handleChangePin,
    handleResetPin,
    authorizedMembers,
    membersLoading,
    membersError,
    handleAddAuthorizedMember,
    handleRevokeAuthorizedMember,
  } = useAccessControl();

  const isSuspended =
    credentials?.status?.toLowerCase() === "suspended" ||
    Boolean(credentials?.suspendedReason) ||
    selectedRental?.status?.toLowerCase() === "suspended" ||
    Boolean(selectedRental?.isOverdue);

  const isAwaitingCheckIn =
    Boolean(selectedRental) &&
    (Boolean(selectedRental.isReservationFallback) ||
      selectedRental.status?.toLowerCase() === "draft" ||
      (!selectedRental.checkedInAt && selectedRental.status?.toLowerCase() !== "active"));

  const [rightTab, setRightTab] = useState("members");
  const [copiedPin, setCopiedPin] = useState(false);
  const [pinModal, setPinModal] = useState(null);
  const pinLock = useRef(false);
  const pinDialogRef = useRef(null);
  const pinDialogTitleId = useId();
  const [pinResult, setPinResult] = useState(null);
  const [navigatingOut, setNavigatingOut] = useState(false);

  const WEAK_PINS = [
    "012345",
    "123456",
    "234567",
    "345678",
    "456789",
    "567890",
    "987654",
    "876543",
    "765432",
    "654321",
    "543210",
    "098765",
  ];

  const openPinModal = () => {
    setPinResult(null);
    setPinModal({
      mode: "change",
      currentPin: "",
      newPin: "",
      confirmPin: "",
      verifyMethod: "password",
      accountPassword: "",
      cccdInput: "",
      identityVerified: false,
      error: "",
      loading: false,
    });
  };

  const openForgotPinModal = () => {
    setPinResult(null);
    setPinModal({
      mode: "forgot",
      currentPin: "",
      newPin: "",
      confirmPin: "",
      verifyMethod: user?.email ? "password" : "cccd",
      accountPassword: "",
      cccdInput: "",
      identityVerified: false,
      error: "",
      loading: false,
    });
  };

  const closePinModal = () => {
    if (pinLock.current) return;
    if (pinDialogRef.current?.open) {
      pinDialogRef.current.close();
    }
    setPinModal(null);
  };

  useEffect(() => {
    const dialog = pinDialogRef.current;
    if (!dialog) return;

    if (pinModal && !dialog.open) {
      dialog.showModal();
    } else if (!pinModal && dialog.open) {
      dialog.close();
    }

    const handleNativeClose = () => {
      dialog.returnValue = "";
      if (!pinLock.current) setPinModal(null);
    };

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onPointerDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e) => {
      if (!("closedBy" in HTMLDialogElement.prototype) && pressedOutside && isOutside(e) && !pinLock.current) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("close", handleNativeClose);
    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("close", handleNativeClose);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [Boolean(pinModal)]);

  const handleOpenCheckInQr = () => {
    if (isSuspended || navigatingOut) return;
    if (hasLiveRentals) handleCheckIn();
    setNavigatingOut(true);
    const targetAgreementId = selectedRentalId || activeRentalId || 1001;
    setTimeout(() => {
      navigate(`/storage-pass?agreementId=${targetAgreementId}`);
    }, 280);
  };

  const handleCopyPin = async () => {
    if (!displayPin || isSuspended || isAwaitingCheckIn) return;
    try {
      await navigator.clipboard.writeText(displayPin);
      setCopiedPin(true);
      setTimeout(() => setCopiedPin(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const submitPinChange = async () => {
    if (!pinModal || pinLock.current) return;
    const trimmed = pinModal.newPin.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setPinModal((m) => ({ ...m, error: label("Vui lòng nhập đủ 6 chữ số", "Enter 6 digits") }));
      return;
    }
    if (!/^\d{6}$/.test(pinModal.currentPin)) {
      setPinModal((m) => ({ ...m, error: label("Vui lòng nhập mã PIN hiện tại (6 số)", "Enter current 6 digits") }));
      return;
    }
    if (/^(\d)\1{5}$/.test(trimmed) || WEAK_PINS.includes(trimmed) || trimmed === pinModal.currentPin) {
      setPinModal((m) => ({
        ...m,
        error: label("Mã PIN quá đơn giản hoặc trùng mã cũ", "Invalid PIN pattern or matches current"),
      }));
      return;
    }
    pinLock.current = true;
    setPinModal((m) => ({ ...m, loading: true, error: "" }));
    try {
      const result = await handleChangePin(trimmed, pinModal.currentPin);
      setPinResult({ ...result, unitCode: activeUnitCode });
      if (pinDialogRef.current?.open) pinDialogRef.current.close();
      setPinModal(null);
    } catch (err) {
      setPinModal((m) => ({
        ...m,
        loading: false,
        error: err?.message || label("Không thể cập nhật mã PIN", "Failed to update PIN"),
      }));
    } finally {
      pinLock.current = false;
    }
  };

  const verifyIdentityForPinReset = async () => {
    if (!pinModal || pinLock.current) return;
    setPinModal((m) => ({ ...m, error: "" }));

    if (pinModal.verifyMethod === "password") {
      if (!user?.email) {
        setPinModal((m) => ({
          ...m,
          error: label("Không tìm thấy email tài khoản để xác minh.", "Account email unavailable for verification."),
        }));
        return;
      }
      if (!pinModal.accountPassword) {
        setPinModal((m) => ({
          ...m,
          error: label("Vui lòng nhập mật khẩu đăng nhập tài khoản.", "Please enter your account password."),
        }));
        return;
      }
      pinLock.current = true;
      setPinModal((m) => ({ ...m, loading: true, error: "" }));
      try {
        await authApi.login({ email: user.email, password: pinModal.accountPassword });
        setPinModal((m) => ({ ...m, loading: false, identityVerified: true, error: "" }));
      } catch {
        setPinModal((m) => ({
          ...m,
          loading: false,
          error: label(
            "Mật khẩu tài khoản không chính xác. Nếu đăng nhập bằng Google, hãy chuyển sang xác minh bằng CCCD.",
            "Incorrect account password. If you signed in with Google, switch to National ID (CCCD) verification."
          ),
        }));
      } finally {
        pinLock.current = false;
      }
      return;
    }

    // CCCD verification path (for Google OAuth or users preferring CCCD)
    const cleanCccd = pinModal.cccdInput.trim();
    const registeredCccd = String(user?.identityNumber || "").trim();
    if (!registeredCccd) {
      setPinModal((m) => ({
        ...m,
        error: label(
          "Tài khoản chưa cập nhật số CCCD. Vui lòng cập nhật tại Hồ sơ cá nhân hoặc xác minh bằng mật khẩu.",
          "No registered CCCD on profile. Please update your Profile or verify using your password."
        ),
      }));
      return;
    }
    if (!isValidVietnamCccd(cleanCccd) || cleanCccd !== registeredCccd) {
      setPinModal((m) => ({
        ...m,
        error: label(
          "Số CCCD 12 chữ số không khớp với hồ sơ chủ hợp đồng.",
          "12-digit National ID (CCCD) does not match the contract holder's profile."
        ),
      }));
      return;
    }
    setPinModal((m) => ({ ...m, identityVerified: true, error: "" }));
  };

  const submitForgotPinReset = async () => {
    if (!pinModal || pinLock.current || !pinModal.identityVerified) return;
    const trimmed = pinModal.newPin.trim();
    if (!/^\d{6}$/.test(trimmed)) {
      setPinModal((m) => ({ ...m, error: label("Vui lòng nhập mã PIN mới gồm đúng 6 chữ số.", "Enter a valid 6-digit new PIN.") }));
      return;
    }
    if (trimmed !== pinModal.confirmPin.trim()) {
      setPinModal((m) => ({ ...m, error: label("Mã PIN xác nhận không khớp.", "Confirmation PIN does not match.") }));
      return;
    }
    if (/^(\d)\1{5}$/.test(trimmed) || WEAK_PINS.includes(trimmed)) {
      setPinModal((m) => ({
        ...m,
        error: label("Mã PIN quá đơn giản (tránh 111111, 123456...).", "PIN is too simple (avoid 111111, 123456...)."),
      }));
      return;
    }
    pinLock.current = true;
    setPinModal((m) => ({ ...m, loading: true, error: "" }));
    try {
      const result = await handleResetPin(trimmed);
      setPinResult({
        ...result,
        unitCode: activeUnitCode,
        message: label("Đã xác minh danh tính và đặt lại mã PIN mới thành công.", "Identity verified and new keypad PIN set successfully."),
      });
      if (pinDialogRef.current?.open) pinDialogRef.current.close();
      setPinModal(null);
    } catch (err) {
      setPinModal((m) => ({
        ...m,
        loading: false,
        error: err?.message || label("Không thể đặt lại mã PIN. Vui lòng thử lại.", "Failed to reset PIN. Please try again."),
      }));
    } finally {
      pinLock.current = false;
    }
  };

  const hasLiveRentals = Boolean(activeRentals && activeRentals.length > 0);
  const effectiveRentals = activeRentals;
  const activeRentalId = selectedRentalId || effectiveRentals[0]?.agreementId || null;
  const currentUnit = useMemo(
    () => effectiveRentals.find((r) => r.agreementId === activeRentalId) || effectiveRentals[0],
    [effectiveRentals, activeRentalId]
  );
  const activeUnitCode = currentUnitCode || currentUnit?.unitCode || "";

  const selectedSlideIndex = useMemo(() => {
    const idx = effectiveRentals.findIndex((r) => r.agreementId === activeRentalId);
    return idx >= 0 ? idx : 0;
  }, [effectiveRentals, activeRentalId]);

  const unitPhoto =
    currentUnit?.imageUrl || currentUnit?.image || UNIT_PHOTOS[selectedSlideIndex % UNIT_PHOTOS.length];

  const displayPin = credentials?.keypadPin || "";
  const pinDigits = useMemo(() => {
    const raw = displayPin ? displayPin.slice(0, 6).padEnd(6, "•") : "••••••";
    return raw.split("");
  }, [displayPin]);

  // Status-Only Chroma Rule (DESIGN.md)
  const accessStatusBadge = isSuspended
    ? {
        cls: "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] dark:border-red-800 dark:bg-red-950/60 dark:text-[#FDA4AF]",
        dot: "bg-[#DC2626] dark:bg-[#FDA4AF] animate-pulse",
        text: label("Tạm khóa", "Suspended"),
      }
    : isAwaitingCheckIn
    ? {
        cls: "border-[#FDE68A] bg-[#FFFBEB] text-[#D97706] dark:border-amber-800 dark:bg-amber-950/60 dark:text-[#FCD34D]",
        dot: "bg-[#D97706] dark:bg-[#FCD34D] animate-pulse",
        text: label("Chờ nhận kho", "Awaiting Check-in"),
      }
    : {
        cls: "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#6EE7B7]",
        dot: "bg-[#059669] dark:bg-[#6EE7B7]",
        text: currentFacilityCheckIn || selectedRental?.checkedInAt
          ? label("Đã nhận kho • 24/7", "Checked In • 24/7")
          : label("Hoạt động 24/7", "Active 24/7"),
      };

  return (
    <div className="relative flex min-h-screen flex-col text-[#09090B] transition-colors dark:text-[#F4F4F5]">
      <PageBackground />
      <Header active="access" />

      {/* Solid Obsidian Context Header Band (Atmosphere Boundary Rule — clinical & high-contrast) */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-[#F4F4F5]">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
                {label("Kiểm soát ra vào & Mã PIN", "Access Control & Keypad PIN")}
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-[#A1A1AA]">
                {label(
                  "Xem mã PIN bàn phím 6 số, mở thẻ QR truy cập và quản lý thành viên ủy quyền.",
                  "View your 6-digit keypad PIN, open QR storage pass, and manage authorized members."
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeUnitCode && (
                <div className="inline-flex items-center gap-2 rounded-sm border border-zinc-700 bg-[#09090B] px-3 py-1.5 font-mono text-xs font-bold text-zinc-100 tabular-nums">
                  <span className="material-symbols-outlined text-[15px] text-[#3B82F6]" aria-hidden="true">key</span>
                  <span>{label("Ô kho:", "Unit:")} {activeUnitCode}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => navigate("/my-units")}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-zinc-700 bg-[#09090B] px-3 py-1.5 text-xs font-bold text-zinc-200 transition hover:border-zinc-500 hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px] text-[#3B82F6]" aria-hidden="true">warehouse</span>
                <span>{label("Kho của tôi", "My Units")}</span>
              </button>
            </div>
          </div>

          {/* 1-Click Unit Switcher Strip when customer rents multiple units */}
          {effectiveRentals.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-3.5">
              <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#A1A1AA] mr-1">
                {label("Chọn ô kho:", "Select Unit:")}
              </span>
              {effectiveRentals.map((r) => {
                const isSelected = r.agreementId === activeRentalId;
                return (
                  <button
                    key={r.agreementId}
                    type="button"
                    onClick={() => setSelectedRentalId(r.agreementId)}
                    aria-pressed={isSelected}
                    className={`inline-flex min-h-[36px] items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] cursor-pointer ${
                      isSelected
                        ? "border-[#3B82F6] bg-[#2563EB] text-white"
                        : "border-zinc-700 bg-[#09090B] text-zinc-300 hover:border-zinc-500 hover:text-white"
                    }`}
                  >
                    <span className="font-mono tabular-nums">{r.unitCode}</span>
                    {r.facilityName && (
                      <span className="hidden sm:inline text-[11px] opacity-80 truncate max-w-[150px]">
                        • {r.facilityName}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <motion.main
        initial={{ opacity: 0, y: 12 }}
        animate={{
          opacity: navigatingOut ? 0 : 1,
          y: navigatingOut ? -12 : 0,
          filter: navigatingOut ? "blur(4px)" : "blur(0px)",
        }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6"
      >
        {/* Suspended Access Banner (Overdue Crimson) */}
        {isSuspended && (
          <div
            role="alert"
            className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-5 dark:border-red-900/60 dark:bg-red-950/35"
          >
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#FECACA] bg-white text-[#DC2626] dark:border-red-800 dark:bg-red-950/70 dark:text-[#FDA4AF]">
                <span className="material-symbols-outlined text-[20px]">lock</span>
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-extrabold tracking-tight text-[#DC2626] dark:text-[#FDA4AF]">
                    {label("Quyền truy cập đang bị tạm khóa", "Access Suspended")}
                  </h2>
                  <span className="rounded-sm border border-[#FECACA] bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#DC2626] dark:border-red-800 dark:bg-[#18181B] dark:text-[#FDA4AF]">
                    {label("Tạm khóa", "Suspended")}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-red-900 dark:text-red-300">
                  {credentials?.suspendedReason ||
                    label(
                      "Quyền mở khóa ô kho bị tạm dừng do có khoản thanh toán quá hạn hoặc yêu cầu từ quản trị viên.",
                      "Unit access suspended due to overdue payment or admin policy."
                    )}
                </p>
                <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => navigate("/billing")}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[#DC2626] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">payments</span>
                    <span>{label("Thanh toán ngay", "Pay Now")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/support")}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#FECACA] bg-white px-3.5 py-2 text-xs font-bold text-[#DC2626] transition hover:bg-red-50 dark:border-red-800 dark:bg-[#121216] dark:text-[#FDA4AF] dark:hover:bg-red-950/50 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">support_agent</span>
                    <span>{label("Liên hệ hỗ trợ", "Support")}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Credentials Error */}
        {!isAwaitingCheckIn && credentialsError && (
          <div
            role="alert"
            className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#DC2626] dark:border-red-900/60 dark:bg-red-950/40 dark:text-[#FDA4AF]"
          >
            {credentialsError}
          </div>
        )}

        {/* PIN Update Result Feedback (Available Emerald) */}
        {pinResult && (
          <div
            role="status"
            className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-xs font-medium text-[#059669] dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-[#6EE7B7] flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            <span>
              {label("Ô kho", "Unit")}{" "}
              <span className="font-mono font-bold tabular-nums">{pinResult.unitCode}</span>:{" "}
              {pinResult.message || label("Đã cập nhật mã PIN thành công.", "PIN updated successfully.")}
            </span>
          </div>
        )}

        {/* Loading state */}
        {rentalsLoading && (
          <div className="flex items-center gap-2.5 rounded-lg border border-[#D4D7DF] bg-white p-5 text-xs font-medium text-[#3F3F46] dark:border-zinc-800 dark:bg-[#121216] dark:text-[#A1A1AA]">
            <span className="material-symbols-outlined animate-spin text-[18px] text-[#2563EB] dark:text-[#3B82F6]">
              progress_activity
            </span>
            {label("Đang tải danh sách ô kho của bạn...", "Loading your units...")}
          </div>
        )}

        {/* Empty State */}
        {!rentalsLoading && !hasLiveRentals && (
          <div className="rounded-lg border border-dashed border-[#D4D7DF] bg-white p-10 text-center dark:border-zinc-800 dark:bg-[#121216]">
            <span className="material-symbols-outlined text-[38px] text-[#71717A]">warehouse</span>
            <p className="mt-2 font-display text-sm font-extrabold text-[#09090B] dark:text-[#F4F4F5]">
              {label("Bạn chưa có hợp đồng thuê ô kho nào đang hoạt động", "No active storage unit found")}
            </p>
            <button
              type="button"
              onClick={() => navigate("/units")}
              className="mt-4 inline-flex min-h-[40px] items-center justify-center bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#27272A] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
            >
              {label("Đặt thuê kho ngay", "Rent Unit Now")}
            </button>
          </div>
        )}

        {/* Split 12-Column Security Workspace (5 cols PIN Vault + 7 cols Tabbed Console) */}
        {hasLiveRentals && (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeRentalId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
            >
              {/* Left Column (5 cols): Machined 6-Digit PIN Vault Card */}
              <article className="lg:col-span-5 overflow-hidden rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]">
                {/* Full-bleed compact unit photo strip */}
                <div className="relative h-32 w-full bg-[#09090B]">
                  <img
                    src={unitPhoto}
                    alt={`Unit ${activeUnitCode}`}
                    fetchPriority="high"
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/90 via-[#09090B]/40 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-white">
                    <div className="min-w-0">
                      <div className="font-mono text-base font-black tracking-tight tabular-nums truncate">
                        {label("Ô kho", "Unit")} {activeUnitCode}
                      </div>
                      <div className="text-[11px] text-zinc-300 truncate">
                        {currentUnit?.facilityName || label("Cơ sở lưu trữ", "Self Storage Facility")}
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[10px] font-bold ${accessStatusBadge.cls}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${accessStatusBadge.dot}`} />
                      {accessStatusBadge.text}
                    </span>
                  </div>
                </div>

                <div className="p-5 space-y-5">
                  {isSuspended ? (
                    <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] p-4 text-center dark:border-red-900/60 dark:bg-red-950/35">
                      <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-[#DC2626] dark:text-[#FDA4AF]">
                        <span className="material-symbols-outlined text-[18px]">lock</span>
                        <span>{label("MÃ PIN ĐANG BỊ KHÓA", "PIN CODE SUSPENDED")}</span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-red-900 dark:text-red-300">
                        {label(
                          "Vui lòng thanh toán hóa đơn để mở khóa quyền truy cập ô kho.",
                          "Please settle overdue invoices to restore keypad access."
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate("/billing")}
                        className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[#DC2626] px-4 py-2 text-xs font-bold text-white transition hover:bg-red-700 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[15px]">credit_card</span>
                        <span>{label("Xem hóa đơn", "View Billing")}</span>
                      </button>
                    </div>
                  ) : isAwaitingCheckIn ? (
                    <div className="space-y-3">
                      <div className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
                        <div className="flex items-start gap-2.5">
                          <span className="material-symbols-outlined text-[20px] text-[#D97706] dark:text-[#FCD34D] shrink-0 mt-0.5">
                            how_to_reg
                          </span>
                          <div className="text-xs">
                            <span className="font-extrabold text-amber-950 dark:text-amber-200">
                              {label("Đang chờ làm thủ tục nhận kho", "Awaiting Physical Check-in")}
                            </span>
                            <p className="mt-1 text-[11px] leading-relaxed text-amber-900 dark:text-amber-300">
                              {label(
                                "Mã PIN mở khóa sẽ được kích hoạt ngay khi bạn hoàn tất check-in nhận kho tại cơ sở. Bấm mở Thẻ truy cập QR bên dưới để làm thủ tục.",
                                "Keypad PIN activates upon facility check-in. Open your QR Storage Pass below to complete check-in."
                              )}
                            </p>
                          </div>
                        </div>
                      </div>
                      <ShiftCoverageNotice
                        mode="checkin"
                        facilityId={selectedRental?.facilityId}
                        eligibleForUrgentCheckIn={Boolean(selectedRental?.agreementId || selectedRental?.reservationId)}
                        agreementId={selectedRental?.isReservationFallback ? null : selectedRental?.agreementId}
                        reservationId={selectedRental?.reservationId}
                      />
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* 6-Digit Segmented Hardware Vault Panel */}
                      <div className="rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-4 dark:border-zinc-800 dark:bg-[#09090B]">
                        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.06em] text-[#71717A] dark:text-[#A1A1AA]">
                          <span>{label("Mã PIN bàn phím (6 số)", "6-Digit Keypad PIN")}</span>
                          <span className="font-mono text-[10px] text-[#059669] dark:text-[#6EE7B7]">
                            {label("ĐANG HOẠT ĐỘNG", "ACTIVE")}
                          </span>
                        </div>

                        {credentialsLoading ? (
                          <div className="mt-3 grid grid-cols-6 gap-2">
                            {Array.from({ length: 6 }).map((_, i) => (
                              <div
                                key={i}
                                className="h-12 rounded-md border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#18181B] animate-pulse"
                              />
                            ))}
                          </div>
                        ) : (
                          <motion.div
                            key={showPin ? "pin-visible" : "pin-masked"}
                            initial={{ opacity: 0.4, filter: "blur(3px)" }}
                            animate={{ opacity: 1, filter: "blur(0px)" }}
                            transition={{ duration: 0.16 }}
                            className="mt-3 grid grid-cols-6 gap-2"
                          >
                            {pinDigits.map((digit, idx) => (
                              <div
                                key={idx}
                                className="flex h-12 items-center justify-center rounded-md border border-[#D4D7DF] bg-white font-mono text-xl font-black text-[#09090B] tabular-nums dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
                              >
                                {showPin ? digit : "•"}
                              </div>
                            ))}
                          </motion.div>
                        )}
                      </div>

                      {/* 3 Machined Controls (Show/Hide, Copy, Change PIN) */}
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setShowPin((v) => !v)}
                          disabled={!displayPin}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-2.5 py-2 text-xs font-bold text-[#09090B] hover:bg-[#F4F5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5] dark:hover:bg-[#27272A] disabled:opacity-40 transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            {showPin ? "visibility_off" : "visibility"}
                          </span>
                          <span>{showPin ? label("Ẩn PIN", "Hide") : label("Hiện PIN", "Show")}</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleCopyPin}
                          disabled={!displayPin}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-2.5 py-2 text-xs font-bold text-[#09090B] hover:bg-[#F4F5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5] dark:hover:bg-[#27272A] disabled:opacity-40 transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            {copiedPin ? "check" : "content_copy"}
                          </span>
                          <span>{copiedPin ? label("Đã chép", "Copied") : label("Sao chép", "Copy")}</span>
                        </button>

                        <button
                          type="button"
                          onClick={openPinModal}
                          disabled={!credentials}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-2.5 py-2 text-xs font-bold text-[#2563EB] hover:border-[#2563EB] hover:bg-[#EFF6FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#3B82F6] dark:hover:border-[#3B82F6] dark:hover:bg-[#27272A] disabled:opacity-40 transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
                          <span>{label("Đổi PIN", "Change")}</span>
                        </button>
                      </div>

                      {/* Forgot PIN Security Recovery Trigger */}
                      <div className="flex items-center justify-between rounded-md border border-[#E4E6EC] bg-[#F4F5F8] px-3 py-2 text-[11px] dark:border-zinc-800 dark:bg-[#18181B]">
                        <span className="text-[#71717A] dark:text-[#A1A1AA]">
                          {label("Quên mã PIN cũ hoặc nghi ngờ lộ mã?", "Forgot old PIN or suspect exposure?")}
                        </span>
                        <button
                          type="button"
                          onClick={openForgotPinModal}
                          disabled={!credentials}
                          className="font-bold text-[#2563EB] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-[#3B82F6] disabled:opacity-40 cursor-pointer"
                        >
                          {label("Đặt lại mã PIN", "Reset PIN")}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Primary Action: QR Storage Pass */}
                  <div className="border-t border-[#E4E6EC] pt-4 dark:border-zinc-800 space-y-2">
                    <button
                      type="button"
                      onClick={handleOpenCheckInQr}
                      disabled={!selectedRentalId || credentialsLoading || isSuspended || navigatingOut}
                      className={`flex min-h-[44px] w-full items-center justify-center gap-2 px-4 py-3 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                        isSuspended
                          ? "rounded-md bg-[#DC2626] text-white opacity-80 cursor-not-allowed"
                          : "bastion-chamfer-sm bg-[#18181B] text-white hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {isSuspended ? "lock" : navigatingOut ? "progress_activity" : "qr_code_2"}
                      </span>
                      <span>
                        {isSuspended
                          ? label("Quyền truy cập bị tạm khóa", "Access Suspended")
                          : credentialsLoading
                          ? label("Đang tải dữ liệu...", "Loading...")
                          : navigatingOut
                          ? label("Đang mở thẻ...", "Opening Pass...")
                          : label("Thẻ truy cập QR / Storage Pass & PIN", "Storage Pass & PIN (QR)")}
                      </span>
                    </button>
                    <p className="text-center text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                      {label(
                        "Quét mã QR tại cổng kiểm soát ra vào và quầy làm việc cơ sở",
                        "Scan QR pass at facility security gates and reception counter"
                      )}
                    </p>
                  </div>
                </div>
              </article>

              {/* Right Column (7 cols): Tabbed Security & Unit Console */}
              <div className="lg:col-span-7 space-y-4">
                <div className="inline-flex w-full sm:w-auto rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-1 dark:border-zinc-800 dark:bg-[#18181B]">
                  <button
                    type="button"
                    onClick={() => setRightTab("members")}
                    className={`flex-1 sm:flex-initial inline-flex min-h-[38px] items-center justify-center gap-2 rounded-md px-4 py-1.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                      rightTab === "members"
                        ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                        : "text-[#3F3F46] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">group</span>
                    <span>{label("Thành viên ủy quyền", "Authorized Members")}</span>
                    <span
                      className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                        rightTab === "members"
                          ? "bg-white/20 text-white"
                          : "bg-white text-[#09090B] border border-[#D4D7DF] dark:bg-[#121216] dark:text-[#F4F4F5] dark:border-zinc-700"
                      }`}
                    >
                      {authorizedMembers?.length || 0}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRightTab("unit")}
                    className={`flex-1 sm:flex-initial inline-flex min-h-[38px] items-center justify-center gap-2 rounded-md px-4 py-1.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                      rightTab === "unit"
                        ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                        : "text-[#3F3F46] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">info</span>
                    <span>{label("Thông tin ô kho", "Unit Details")}</span>
                  </button>
                </div>

                {rightTab === "members" ? (
                  <AuthorizedMembersPanel
                    members={authorizedMembers}
                    loading={membersLoading}
                    error={membersError}
                    agreementStatus={selectedRental?.status}
                    onAddMember={handleAddAuthorizedMember}
                    onRevokeMember={handleRevokeAuthorizedMember}
                  />
                ) : (
                  <div className="rounded-lg border border-[#D4D7DF] bg-white p-5 dark:border-zinc-800 dark:bg-[#121216]">
                    <UnitInformation rental={currentUnit} />
                  </div>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        )}
      </motion.main>

      <Footer />

      {/* Native <dialog> Modal for Change PIN & Forgot PIN Security Recovery */}
      <dialog
        ref={pinDialogRef}
        aria-labelledby={pinDialogTitleId}
        {...({ closedby: "any" })}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-lg border border-[#D4D7DF] bg-white p-0 text-[#09090B] shadow-2xl overscroll-contain backdrop:bg-black/55 backdrop:backdrop-blur-xs backdrop:overflow-hidden backdrop:overscroll-contain dark:border-zinc-800 dark:bg-[#121216] dark:text-[#F4F4F5]"
      >
        {pinModal && (
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4E6EC] pb-3 dark:border-zinc-800">
              <div>
                <h1 id={pinDialogTitleId} className="font-display text-sm font-extrabold tracking-tight text-[#09090B] dark:text-[#F4F4F5]">
                  {pinModal.mode === "forgot"
                    ? label("Quên mã PIN — Đặt lại bảo mật", "Forgot PIN — Secure Reset")
                    : label("Đổi mã PIN mở khóa", "Change Keypad PIN")}
                </h1>
                <p className="font-mono text-[11px] text-[#71717A] tabular-nums dark:text-[#A1A1AA]">
                  {label("Ô kho", "Unit")} {activeUnitCode}
                </p>
              </div>
              <button
                type="button"
                onClick={closePinModal}
                aria-label={label("Đóng hộp thoại", "Close dialog")}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#71717A] hover:bg-[#F4F5F8] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:bg-[#18181B] dark:hover:text-[#F4F4F5] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {pinModal.mode === "change" ? (
              <>
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label htmlFor="current-keypad-pin" className="font-semibold text-[#3F3F46] dark:text-zinc-300">
                        {label("Mã PIN hiện tại", "Current PIN")} <span className="text-[#DC2626]">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setPinModal((m) => ({
                            ...m,
                            mode: "forgot",
                            error: "",
                            identityVerified: false,
                          }))
                        }
                        className="text-[11px] font-bold text-[#2563EB] hover:underline dark:text-[#3B82F6] cursor-pointer"
                      >
                        {label("Quên mã PIN?", "Forgot PIN?")}
                      </button>
                    </div>
                    <input
                      id="current-keypad-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      autoFocus
                      disabled={pinModal.loading}
                      value={pinModal.currentPin}
                      onChange={(e) =>
                        setPinModal((m) => ({
                          ...m,
                          currentPin: e.target.value.replace(/\D/g, "").slice(0, 6),
                        }))
                      }
                      placeholder="••••••"
                      className="w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2.5 text-center font-mono text-base font-bold tracking-[0.25em] text-[#09090B] tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
                    />
                  </div>

                  <div>
                    <label htmlFor="new-keypad-pin" className="mb-1 block font-semibold text-[#3F3F46] dark:text-zinc-300">
                      {label("Mã PIN mới (6 chữ số)", "New PIN (6 digits)")} <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="new-keypad-pin"
                      disabled={pinModal.loading}
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={pinModal.newPin}
                      onChange={(e) =>
                        setPinModal((m) => ({
                          ...m,
                          newPin: e.target.value.replace(/\D/g, "").slice(0, 6),
                        }))
                      }
                      onKeyDown={(e) => e.key === "Enter" && submitPinChange()}
                      placeholder={label("Nhập 6 số mới", "Enter 6 digits")}
                      className="w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2.5 text-center font-mono text-base font-bold tracking-[0.25em] text-[#09090B] tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
                    />
                  </div>

                  {pinModal.error && (
                    <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-[11px] font-semibold text-[#DC2626] dark:border-red-900/60 dark:bg-red-950/40 dark:text-[#FDA4AF]">
                      {pinModal.error}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={closePinModal}
                    className="min-h-[40px] rounded-md border border-[#D4D7DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#3F3F46] hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:bg-[#27272A] cursor-pointer"
                  >
                    {label("Hủy bỏ", "Cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={submitPinChange}
                    disabled={pinModal.loading || pinModal.newPin.length !== 6 || pinModal.currentPin.length !== 6}
                    className="min-h-[40px] bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
                  >
                    {pinModal.loading
                      ? label("Đang lưu...", "Saving...")
                      : label("Xác nhận đổi PIN", "Confirm PIN")}
                  </button>
                </div>
              </>
            ) : !pinModal.identityVerified ? (
              /* Forgot PIN Step 1: Owner Identity Re-verification */
              <>
                <div className="space-y-3 text-xs">
                  <p className="text-[11px] leading-relaxed text-[#71717A] dark:text-[#A1A1AA]">
                    {label(
                      "Để bảo vệ tài sản trong ô kho, vui lòng xác minh lại danh tính chủ hợp đồng trước khi đặt mã PIN 6 số mới.",
                      "To protect your stored belongings, please re-verify your account identity before setting a new 6-digit PIN."
                    )}
                  </p>

                  <div className="grid grid-cols-2 gap-1 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-1 dark:border-zinc-700 dark:bg-[#18181B]">
                    <button
                      type="button"
                      onClick={() => setPinModal((m) => ({ ...m, verifyMethod: "password", error: "" }))}
                      className={`min-h-[34px] rounded px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                        pinModal.verifyMethod === "password"
                          ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                          : "text-[#3F3F46] dark:text-[#A1A1AA]"
                      }`}
                    >
                      {label("Mật khẩu tài khoản", "Account Password")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPinModal((m) => ({ ...m, verifyMethod: "cccd", error: "" }))}
                      className={`min-h-[34px] rounded px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                        pinModal.verifyMethod === "cccd"
                          ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                          : "text-[#3F3F46] dark:text-[#A1A1AA]"
                      }`}
                    >
                      {label("Số CCCD (12 số)", "National ID (CCCD)")}
                    </button>
                  </div>

                  {pinModal.verifyMethod === "password" ? (
                    <div>
                      <label htmlFor="verify-account-pw" className="mb-1 block font-semibold text-[#3F3F46] dark:text-zinc-300">
                        {label("Mật khẩu đăng nhập", "Account Password")} <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="verify-account-pw"
                        type="password"
                        autoFocus
                        disabled={pinModal.loading}
                        value={pinModal.accountPassword}
                        onChange={(e) => setPinModal((m) => ({ ...m, accountPassword: e.target.value }))}
                        onKeyDown={(e) => e.key === "Enter" && verifyIdentityForPinReset()}
                        placeholder={label("Nhập mật khẩu tài khoản", "Enter your login password")}
                        className="w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2.5 text-xs text-[#09090B] outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
                      />
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="verify-cccd-number" className="mb-1 block font-semibold text-[#3F3F46] dark:text-zinc-300">
                        {label("Số CCCD đã đăng ký (12 chữ số)", "Registered 12-digit CCCD")} <span className="text-[#DC2626]">*</span>
                      </label>
                      <input
                        id="verify-cccd-number"
                        type="text"
                        inputMode="numeric"
                        maxLength={12}
                        autoFocus
                        disabled={pinModal.loading}
                        value={pinModal.cccdInput}
                        onChange={(e) =>
                          setPinModal((m) => ({
                            ...m,
                            cccdInput: e.target.value.replace(/\D/g, "").slice(0, 12),
                          }))
                        }
                        onKeyDown={(e) => e.key === "Enter" && verifyIdentityForPinReset()}
                        placeholder="079200008901"
                        className="w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2.5 text-center font-mono text-sm font-bold tracking-widest text-[#09090B] tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
                      />
                    </div>
                  )}

                  {pinModal.error && (
                    <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-[11px] font-semibold text-[#DC2626] dark:border-red-900/60 dark:bg-red-950/40 dark:text-[#FDA4AF]">
                      {pinModal.error}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => {
                      closePinModal();
                      navigate("/support");
                    }}
                    className="text-[11px] font-semibold text-[#71717A] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-white cursor-pointer"
                  >
                    {label("Hỗ trợ tại quầy?", "Need counter help?")}
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={closePinModal}
                      className="min-h-[40px] rounded-md border border-[#D4D7DF] bg-white px-3 py-2 text-xs font-semibold text-[#3F3F46] hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 cursor-pointer"
                    >
                      {label("Hủy", "Cancel")}
                    </button>
                    <button
                      type="button"
                      onClick={verifyIdentityForPinReset}
                      disabled={pinModal.loading}
                      className="min-h-[40px] bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-50 transition cursor-pointer dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
                    >
                      {pinModal.loading ? label("Đang xác minh...", "Verifying...") : label("Tiếp tục", "Continue")}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              /* Forgot PIN Step 2: Set New 6-Digit PIN */
              <>
                <div className="space-y-3 text-xs">
                  <div className="flex items-center gap-2 rounded-md border border-[#A7F3D0] bg-[#ECFDF5] p-2.5 text-[11px] font-bold text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-[#6EE7B7]">
                    <span className="material-symbols-outlined text-[16px]">verified_user</span>
                    <span>{label("Đã xác minh danh tính chủ hợp đồng", "Account identity verified")}</span>
                  </div>

                  <div>
                    <label htmlFor="reset-new-pin" className="mb-1 block font-semibold text-[#3F3F46] dark:text-zinc-300">
                      {label("Mã PIN mới (6 chữ số)", "New PIN (6 digits)")} <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="reset-new-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      autoFocus
                      disabled={pinModal.loading}
                      value={pinModal.newPin}
                      onChange={(e) =>
                        setPinModal((m) => ({
                          ...m,
                          newPin: e.target.value.replace(/\D/g, "").slice(0, 6),
                        }))
                      }
                      placeholder={label("Nhập 6 số mới", "Enter 6 new digits")}
                      className="w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2.5 text-center font-mono text-base font-bold tracking-[0.25em] text-[#09090B] tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
                    />
                  </div>

                  <div>
                    <label htmlFor="reset-confirm-pin" className="mb-1 block font-semibold text-[#3F3F46] dark:text-zinc-300">
                      {label("Nhập lại mã PIN mới", "Confirm New PIN")} <span className="text-[#DC2626]">*</span>
                    </label>
                    <input
                      id="reset-confirm-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      disabled={pinModal.loading}
                      value={pinModal.confirmPin}
                      onChange={(e) =>
                        setPinModal((m) => ({
                          ...m,
                          confirmPin: e.target.value.replace(/\D/g, "").slice(0, 6),
                        }))
                      }
                      onKeyDown={(e) => e.key === "Enter" && submitForgotPinReset()}
                      placeholder="••••••"
                      className="w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2.5 text-center font-mono text-base font-bold tracking-[0.25em] text-[#09090B] tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
                    />
                  </div>

                  {pinModal.error && (
                    <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-[11px] font-semibold text-[#DC2626] dark:border-red-900/60 dark:bg-red-950/40 dark:text-[#FDA4AF]">
                      {pinModal.error}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={closePinModal}
                    className="min-h-[40px] rounded-md border border-[#D4D7DF] bg-white px-3.5 py-2 text-xs font-semibold text-[#3F3F46] hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 cursor-pointer"
                  >
                    {label("Hủy bỏ", "Cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={submitForgotPinReset}
                    disabled={pinModal.loading || pinModal.newPin.length !== 6 || pinModal.confirmPin.length !== 6}
                    className="min-h-[40px] bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white hover:bg-[#27272A] disabled:opacity-50 transition cursor-pointer dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
                  >
                    {pinModal.loading ? label("Đang đặt lại...", "Resetting...") : label("Đặt lại mã PIN", "Reset PIN")}
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
