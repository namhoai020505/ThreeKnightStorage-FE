import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAccessControl } from "../hooks/useAccessControl";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import ShiftCoverageNotice from "../components/ShiftCoverageNotice";
import { FACILITY_GALLERY_PHOTOS as UNIT_PHOTOS } from "../constants/assets";
import UnitInformation from "../components/UnitInformation";
import AuthorizedMembersPanel from "../components/AuthorizedMembersPanel";

export default function CustomerAccessControl() {
  const navigate = useNavigate();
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

  const openPinModal = () => {
    setPinResult(null);
    setPinModal({ currentPin: "", newPin: "", error: "", loading: false });
  };

  const closePinModal = () => {
    if (pinLock.current) return;
    if (pinDialogRef.current?.open) {
      pinDialogRef.current.close();
    }
    setPinModal(null);
  };

  // Sync native <dialog> top-layer modal state and handle Safari light-dismiss fallback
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
      // Fallback ignored if clipboard permission unavailable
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
    const weakPins = [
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
    if (/^(\d)\1{5}$/.test(trimmed) || weakPins.includes(trimmed) || trimmed === pinModal.currentPin) {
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

  const heroPhoto =
    currentUnit?.imageUrl || currentUnit?.image || UNIT_PHOTOS[selectedSlideIndex % UNIT_PHOTOS.length];

  const displayPin = credentials?.keypadPin || "";
  const pinDigits = useMemo(() => {
    const raw = displayPin ? displayPin.slice(0, 6).padEnd(6, "•") : "••••••";
    return raw.split("");
  }, [displayPin]);

  const accessStatusMeta = isSuspended
    ? {
        badge: "border-red-400/50 bg-red-600/90 text-white",
        dot: "bg-red-200 animate-pulse",
        text: label("Đang bị tạm khóa", "Access Suspended"),
      }
    : isAwaitingCheckIn
    ? {
        badge: "border-amber-400/50 bg-amber-600/90 text-white",
        dot: "bg-amber-200 animate-pulse",
        text: label("Chờ nhận kho tại quầy", "Awaiting Check-in"),
      }
    : {
        badge: "border-emerald-400/50 bg-emerald-600/90 text-white",
        dot: "bg-emerald-200",
        text: label("Hoạt động 24/7", "24/7 Active Access"),
      };

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="access" />

      {/* Full-Bleed Architectural Security Vault Hero */}
      <section className="relative w-full overflow-hidden border-b border-zinc-800 bg-[#09090B] text-white">
        {hasLiveRentals && (
          <>
            <img
              src={heroPhoto}
              alt={activeUnitCode ? `Unit ${activeUnitCode}` : "Storage Access"}
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/75 to-[#09090B]/55" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/70 to-transparent" />
          </>
        )}

        <div className="relative mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:py-9 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-white/15 bg-black/55 px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#60A5FA] backdrop-blur-md">
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">shield_lock</span>
                  {label("Trung tâm bảo mật ô kho", "Unit Security Vault")}
                </span>
                {hasLiveRentals && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[11px] font-bold backdrop-blur-md ${accessStatusMeta.badge}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${accessStatusMeta.dot}`} />
                    {accessStatusMeta.text}
                  </span>
                )}
              </div>

              <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl lg:text-4xl">
                {activeUnitCode
                  ? `${label("Mã PIN mở kho", "Keypad Access")} — ${activeUnitCode}`
                  : label("Kiểm soát ra vào & Mã PIN", "Access Control & Keypad PIN")}
              </h1>
              <p className="text-xs sm:text-sm text-zinc-300">
                {currentUnit?.facilityName
                  ? `${currentUnit.facilityName} • ${label(
                      "Quản lý mã PIN bàn phím, thẻ QR ra vào và thành viên được ủy quyền.",
                      "Manage keypad PIN, QR storage pass, and authorized access members."
                    )}`
                  : label(
                      "Xem mã PIN mở khóa, thẻ truy cập QR và quản lý danh sách thành viên ủy quyền mở ô kho.",
                      "View keypad unlock PIN, digital QR storage pass, and manage shared access members."
                    )}
              </p>
            </div>

            {hasLiveRentals && (
              <button
                type="button"
                onClick={() => navigate("/my-units")}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-white/20 bg-black/50 px-3.5 py-2 text-xs font-bold text-zinc-100 backdrop-blur-md transition hover:border-[#60A5FA] hover:bg-black/75 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px] text-[#60A5FA]" aria-hidden="true">
                  warehouse
                </span>
                {label("Về Kho của tôi", "My Units")}
              </button>
            )}
          </div>

          {/* Smart 1-Click Unit Switcher Pills (replaces bulky gallery box) */}
          {effectiveRentals.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mr-1">
                {label("Chọn ô kho:", "Switch Unit:")}
              </span>
              {effectiveRentals.map((r) => {
                const isSelected = r.agreementId === activeRentalId;
                return (
                  <button
                    key={r.agreementId}
                    type="button"
                    onClick={() => setSelectedRentalId(r.agreementId)}
                    aria-pressed={isSelected}
                    className={`inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      isSelected
                        ? "border-[#3B82F6] bg-[#2563EB] text-white shadow-sm"
                        : "border-white/20 bg-black/50 text-zinc-200 hover:border-white/45 hover:bg-black/75"
                    }`}
                  >
                    <span className="font-mono tabular-nums">{r.unitCode}</span>
                    {r.facilityName && (
                      <span className="hidden sm:inline text-[10px] opacity-80 truncate max-w-[140px]">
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
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-5"
      >
        {/* Suspended Access Alert */}
        {isSuspended && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-5 dark:border-red-900/60 dark:bg-red-950/35">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-red-200 bg-white text-red-600 dark:border-red-800 dark:bg-red-950/70 dark:text-red-400">
                <span className="material-symbols-outlined text-[20px]">lock</span>
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-extrabold tracking-tight text-red-900 dark:text-red-200">
                    {label("Quyền truy cập đang bị tạm khóa", "Access Suspended")}
                  </h2>
                  <span className="rounded-sm border border-red-200 bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-700 dark:border-red-800 dark:bg-[#18181B] dark:text-red-300">
                    {label("Tạm khóa", "Suspended")}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-red-800 dark:text-red-300">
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
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-red-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-700 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">payments</span>
                    <span>{label("Thanh toán ngay", "Pay Now")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/support")}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-red-200 bg-white px-3.5 py-2 text-xs font-bold text-red-800 transition hover:bg-red-50 dark:border-red-800 dark:bg-[#121216] dark:text-red-300 dark:hover:bg-red-950/50 cursor-pointer"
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
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {credentialsError}
          </div>
        )}

        {/* PIN Update Result Feedback */}
        {pinResult && (
          <div
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200 flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-[18px]">
              check_circle
            </span>
            <span>
              {label("Ô kho", "Unit")}{" "}
              <span className="font-mono font-bold tabular-nums">{pinResult.unitCode}</span>:{" "}
              {pinResult.message || label("Đã cập nhật mã PIN thành công.", "PIN updated successfully.")}
            </span>
          </div>
        )}

        {/* Loading state */}
        {rentalsLoading && (
          <div className="flex items-center gap-2.5 rounded-lg border border-[#D4D7DF] bg-white p-5 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-400">
            <span className="material-symbols-outlined animate-spin text-[18px] text-[#2563EB] dark:text-[#3B82F6]">
              progress_activity
            </span>
            {label("Đang tải danh sách ô kho của bạn...", "Loading your units...")}
          </div>
        )}

        {/* Empty State */}
        {!rentalsLoading && !hasLiveRentals && (
          <div className="rounded-lg border border-dashed border-[#D4D7DF] bg-white p-10 text-center dark:border-zinc-800 dark:bg-[#121216]">
            <span className="material-symbols-outlined text-[40px] text-zinc-400 dark:text-zinc-500">warehouse</span>
            <p className="mt-2 font-display text-sm font-extrabold text-zinc-950 dark:text-zinc-100">
              {label("Bạn chưa có hợp đồng thuê ô kho nào đang hoạt động", "No active storage unit found")}
            </p>
            <button
              type="button"
              onClick={() => navigate("/units")}
              className="mt-4 inline-flex min-h-[40px] items-center justify-center bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
            >
              {label("Đặt thuê kho ngay", "Rent Unit Now")}
            </button>
          </div>
        )}

        {/* Main Split Security Deck */}
        {hasLiveRentals && (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeRentalId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start"
            >
              {/* Left Column (5 cols): Smart Hardware-Style Keypad PIN Vault */}
              <article className="lg:col-span-5 overflow-hidden rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]">
                {/* Vault Module Header */}
                <header className="flex items-center justify-between gap-2 border-b border-[#E4E6EC] bg-[#F4F5F8] px-5 py-4 dark:border-zinc-800 dark:bg-[#18181B]">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#18181B] text-white dark:bg-[#2563EB]">
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">dialpad</span>
                    </div>
                    <div>
                      <h2 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-white">
                        {label("Mã PIN mở cửa", "Smart Keypad PIN")}
                      </h2>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {label("Nhập trực tiếp tại bàn phím cửa ô kho", "Enter directly at unit door keypad")}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-sm border border-[#D4D7DF] bg-white px-2 py-0.5 font-mono text-xs font-extrabold text-zinc-900 tabular-nums dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100">
                    {activeUnitCode}
                  </span>
                </header>

                <div className="p-5 space-y-5">
                  {isSuspended ? (
                    <div className="rounded-md border border-red-200 bg-red-50 p-5 text-center dark:border-red-900/60 dark:bg-red-950/35">
                      <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-red-700 dark:text-red-400">
                        <span className="material-symbols-outlined text-[18px]">lock</span>
                        <span>{label("MÃ PIN ĐANG BỊ KHÓA", "PIN CODE SUSPENDED")}</span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-red-700 dark:text-red-300">
                        {label(
                          "Vui lòng thanh toán hóa đơn để khôi phục quyền truy cập ô kho.",
                          "Please settle overdue invoices to restore keypad access."
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate("/billing")}
                        className="mt-3.5 inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-red-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-red-700 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">credit_card</span>
                        <span>{label("Xem hóa đơn", "View Billing")}</span>
                      </button>
                    </div>
                  ) : isAwaitingCheckIn ? (
                    <div className="space-y-3">
                      <div className="rounded-md border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
                        <div className="flex items-start gap-2.5">
                          <span className="material-symbols-outlined text-[20px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                            how_to_reg
                          </span>
                          <div className="text-xs">
                            <span className="font-extrabold text-amber-950 dark:text-amber-200">
                              {label("Đang chờ làm thủ tục nhận kho", "Awaiting Physical Check-in")}
                            </span>
                            <p className="mt-1 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                              {label(
                                "Mã PIN mở khóa sẽ tự động kích hoạt ngay sau khi nhân viên xác nhận bàn giao tại cơ sở. Bấm mở Thẻ truy cập QR bên dưới để làm thủ tục.",
                                "Your keypad PIN activates immediately after staff check-in at the facility. Open your QR Storage Pass below to check in."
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
                      {/* 6-Digit Segmented Hardware Vault Display */}
                      <div className="rounded-lg border border-zinc-800 bg-[#09090B] p-4 text-white shadow-inner">
                        <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-400">
                          <span>{label("MÃ PIN 6 CHỮ SỐ", "6-DIGIT ACCESS PIN")}</span>
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                            {currentFacilityCheckIn || selectedRental?.checkedInAt
                              ? label("ĐÃ KÍCH HOẠT", "ACTIVE")
                              : label("SẴN SÀNG", "READY")}
                          </span>
                        </div>

                        {credentialsLoading ? (
                          <div className="mt-4 grid grid-cols-6 gap-2">
                            {Array.from({ length: 6 }).map((_, i) => (
                              <div
                                key={i}
                                className="h-12 rounded-md border border-zinc-800 bg-zinc-900 animate-pulse"
                              />
                            ))}
                          </div>
                        ) : (
                          <motion.div
                            key={showPin ? "pin-visible" : "pin-masked"}
                            initial={{ opacity: 0.4, filter: "blur(3px)" }}
                            animate={{ opacity: 1, filter: "blur(0px)" }}
                            transition={{ duration: 0.16 }}
                            className="mt-3.5 grid grid-cols-6 gap-2"
                          >
                            {pinDigits.map((digit, idx) => (
                              <div
                                key={idx}
                                className="flex h-12 items-center justify-center rounded-md border border-zinc-700/80 bg-[#18181B] font-mono text-xl font-black text-white tabular-nums"
                              >
                                {showPin ? digit : "•"}
                              </div>
                            ))}
                          </motion.div>
                        )}
                      </div>

                      {/* Smart PIN Control Bar: Show/Hide, Copy, Change */}
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setShowPin((v) => !v)}
                          disabled={!displayPin}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-2.5 py-2 text-xs font-bold text-zinc-900 hover:bg-zinc-200 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer"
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
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-2.5 py-2 text-xs font-bold text-zinc-900 hover:bg-zinc-200 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition cursor-pointer"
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
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-md border border-[#2563EB]/40 bg-[#EFF6FF] px-2.5 py-2 text-xs font-bold text-[#1D4ED8] hover:bg-[#DBEAFE] dark:border-[#3B82F6]/40 dark:bg-[#2563EB]/15 dark:text-[#93C5FD] dark:hover:bg-[#2563EB]/25 disabled:opacity-40 transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
                          <span>{label("Đổi PIN", "Change")}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Storage Pass QR Primary Action */}
                  <div className="border-t border-[#E4E6EC] pt-4 dark:border-zinc-800 space-y-2">
                    <button
                      type="button"
                      onClick={handleOpenCheckInQr}
                      disabled={!selectedRentalId || credentialsLoading || isSuspended || navigatingOut}
                      className={`flex min-h-[44px] w-full items-center justify-center gap-2 px-4 py-3 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                        isSuspended
                          ? "rounded-md bg-red-600 text-white opacity-80 cursor-not-allowed"
                          : "bastion-chamfer-sm bg-[#18181B] text-white hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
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
                          : label("Mở Thẻ QR / Storage Pass & PIN", "Open QR Storage Pass & PIN")}
                      </span>
                    </button>
                    <p className="text-center text-[11px] text-zinc-500 dark:text-zinc-400">
                      {label(
                        "Quét mã QR tại cổng kiểm soát ra vào hoặc quầy lễ tân cơ sở",
                        "Scan QR pass at facility security gates and reception desk"
                      )}
                    </p>
                  </div>
                </div>
              </article>

              {/* Right Column (7 cols): Tabbed Security & Unit Console */}
              <div className="lg:col-span-7 space-y-4">
                <div className="inline-flex w-full sm:w-auto rounded-lg border border-[#D4D7DF] bg-white p-1 dark:border-zinc-800 dark:bg-[#121216]">
                  <button
                    type="button"
                    onClick={() => setRightTab("members")}
                    className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-xs font-bold transition cursor-pointer ${
                      rightTab === "members"
                        ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                        : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">group</span>
                    <span>{label("Thành viên ủy quyền", "Authorized Members")}</span>
                    <span
                      className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                        rightTab === "members"
                          ? "bg-white/20 text-white"
                          : "bg-[#F4F5F8] text-zinc-700 dark:bg-[#18181B] dark:text-zinc-300"
                      }`}
                    >
                      {authorizedMembers?.length || 0}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRightTab("unit")}
                    className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-xs font-bold transition cursor-pointer ${
                      rightTab === "unit"
                        ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                        : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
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

      {/* Native <dialog> Modal for PIN Change */}
      <dialog
        ref={pinDialogRef}
        aria-labelledby={pinDialogTitleId}
        {...({ closedby: "any" })}
        className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-lg border border-[#D4D7DF] bg-white p-0 text-zinc-950 shadow-2xl overscroll-contain backdrop:bg-black/55 backdrop:backdrop-blur-xs backdrop:overflow-hidden backdrop:overscroll-contain dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100"
      >
        {pinModal && (
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4E6EC] pb-3 dark:border-zinc-800">
              <div>
                <h1 id={pinDialogTitleId} className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
                  {label("Đổi mã PIN mở khóa", "Change Keypad PIN")}
                </h1>
                <p className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                  {label("Ô kho", "Unit")} {activeUnitCode}
                </p>
              </div>
              <button
                type="button"
                onClick={closePinModal}
                aria-label={label("Đóng hộp thoại", "Close dialog")}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="current-keypad-pin" className="mb-1 block font-semibold text-zinc-700 dark:text-zinc-300">
                  {label("Mã PIN hiện tại", "Current PIN")} <span className="text-red-500">*</span>
                </label>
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
                  className="w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2.5 text-center font-mono text-base font-bold tracking-[0.25em] text-zinc-950 tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                />
              </div>

              <div>
                <label htmlFor="new-keypad-pin" className="mb-1 block font-semibold text-zinc-700 dark:text-zinc-300">
                  {label("Mã PIN mới (6 chữ số)", "New PIN (6 digits)")} <span className="text-red-500">*</span>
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
                  className="w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2.5 text-center font-mono text-base font-bold tracking-[0.25em] text-zinc-950 tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                />
              </div>

              {pinModal.error && (
                <div className="rounded-md border border-red-200 bg-red-50 p-2.5 text-[11px] font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {pinModal.error}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
              <button
                type="button"
                onClick={closePinModal}
                className="min-h-[40px] rounded-md border border-[#D4D7DF] bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {label("Hủy bỏ", "Cancel")}
              </button>
              <button
                type="button"
                onClick={submitPinChange}
                disabled={pinModal.loading || pinModal.newPin.length !== 6 || pinModal.currentPin.length !== 6}
                className="min-h-[40px] bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white hover:bg-[#2563EB] disabled:opacity-50 transition cursor-pointer dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
              >
                {pinModal.loading
                  ? label("Đang lưu...", "Saving...")
                  : label("Xác nhận đổi PIN", "Confirm PIN")}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
