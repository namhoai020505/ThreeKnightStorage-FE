import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAccessControl } from "../hooks/useAccessControl";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import ShiftCoverageNotice from "../components/ShiftCoverageNotice";
import { FACILITY_GALLERY_PHOTOS as UNIT_PHOTOS } from "../constants/assets";

import AccessUnitGallery from "../components/AccessUnitGallery";
import UnitInformation from "../components/UnitInformation";
import AuthorizedMembersPanel from "../components/AuthorizedMembersPanel";

export default function CustomerAccessControl() {
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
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

  const [pinModal, setPinModal] = useState(null);
  const pinLock = useRef(false);
  const [pinResult, setPinResult] = useState(null);
  const [navigatingOut, setNavigatingOut] = useState(false);

  const openPinModal = () => {
    setPinResult(null);
    setPinModal({ currentPin: "", newPin: "", error: "", loading: false });
  };

  const closePinModal = () => {
    if (!pinLock.current) setPinModal(null);
  };

  const handleOpenCheckInQr = () => {
    if (isSuspended || navigatingOut) return;
    if (hasLiveRentals) handleCheckIn();
    setNavigatingOut(true);
    const targetAgreementId = selectedRentalId || activeRentalId || 1001;
    setTimeout(() => {
      navigate(`/storage-pass?agreementId=${targetAgreementId}`);
    }, 280);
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
    const weakPins = ["012345", "123456", "234567", "345678", "456789", "567890", "987654", "876543", "765432", "654321", "543210", "098765"];
    if (/^(\d)\1{5}$/.test(trimmed) || weakPins.includes(trimmed) || trimmed === pinModal.currentPin) {
      setPinModal((m) => ({ ...m, error: label("Mã PIN quá đơn giản hoặc trùng mã cũ", "Invalid PIN pattern or matches current") }));
      return;
    }
    pinLock.current = true;
    setPinModal((m) => ({ ...m, loading: true, error: "" }));
    try {
      const result = await handleChangePin(trimmed, pinModal.currentPin);
      setPinResult({ ...result, unitCode: activeUnitCode });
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

  const luminaSlides = useMemo(() => {
    return effectiveRentals.map((r, idx) => ({
      id: r.agreementId,
      unitCode: r.unitCode,
      title: `${label("Ô kho", "Unit")} ${r.unitCode}`,
      description: r.facilityName || "",
      media: r.imageUrl || r.image || UNIT_PHOTOS[idx % UNIT_PHOTOS.length],
    }));
  }, [effectiveRentals, isVi]);

  const selectedSlideIndex = useMemo(() => {
    const idx = effectiveRentals.findIndex((r) => r.agreementId === activeRentalId);
    return idx >= 0 ? idx : 0;
  }, [effectiveRentals, activeRentalId]);

  const displayPin = credentials?.keypadPin || "";

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="access" />

      {/* Full-Width Obsidian Context Header Band */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4 px-4 py-6 sm:px-6">
          <div>
            <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
              {label("Kiểm soát ra vào & Mã PIN", "Access Control & Keypad PIN")}
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-zinc-300">
              {label(
                "Xem mã PIN mở khóa, thẻ truy cập QR và quản lý danh sách thành viên ủy quyền mở ô kho.",
                "View keypad unlock PIN, digital QR storage pass, and manage shared access members."
              )}
            </p>
          </div>
          {activeUnitCode && (
            <div className="inline-flex items-center gap-2 rounded-sm border border-zinc-700 bg-[#09090B] px-3 py-1.5 font-mono text-xs font-bold text-zinc-100 tabular-nums">
              <span className="material-symbols-outlined text-[16px] text-[#3B82F6]" aria-hidden="true">key</span>
              <span>{label("Ô kho đang chọn:", "Selected Unit:")} {activeUnitCode}</span>
            </div>
          )}
        </div>
      </section>

      <motion.main
        initial={{ opacity: 0, y: 14 }}
        animate={{
          opacity: navigatingOut ? 0 : 1,
          y: navigatingOut ? -14 : 0,
          filter: navigatingOut ? "blur(4px)" : "blur(0px)",
        }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6"
      >
        {/* Suspended Access Banner */}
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
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-red-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">payments</span>
                    <span>{label("Thanh toán ngay", "Pay Now")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/support")}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-red-200 bg-white px-3.5 py-2 text-xs font-bold text-red-800 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-red-800 dark:bg-[#121216] dark:text-red-300 dark:hover:bg-red-950/50 cursor-pointer"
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

        {/* Loading state */}
        {rentalsLoading && (
          <div className="flex items-center gap-2.5 rounded-lg border border-[#D4D7DF] bg-white p-5 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-400">
            <span className="material-symbols-outlined animate-spin text-[18px] text-[#2563EB] dark:text-[#3B82F6]">
              progress_activity
            </span>
            {label("Đang tải danh sách ô kho của bạn...", "Loading your units...")}
          </div>
        )}

        {/* Unit Selection Gallery */}
        {hasLiveRentals ? (
          <div className="overflow-hidden rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]">
            <AccessUnitGallery
              slides={luminaSlides}
              selectedIndex={selectedSlideIndex}
              onSelect={setSelectedRentalId}
            />
          </div>
        ) : (
          !rentalsLoading && (
            <div className="rounded-lg border border-dashed border-[#D4D7DF] bg-white p-8 text-center dark:border-zinc-800 dark:bg-[#121216]">
              <span className="material-symbols-outlined text-[36px] text-zinc-400 dark:text-zinc-500">warehouse</span>
              <p className="mt-2 font-display text-sm font-extrabold text-zinc-950 dark:text-zinc-100">
                {label("Bạn chưa có hợp đồng thuê ô kho nào đang hoạt động", "No active storage unit found")}
              </p>
              <button
                type="button"
                onClick={() => navigate("/units")}
                className="mt-4 inline-flex min-h-[40px] items-center justify-center bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
              >
                {label("Đặt thuê kho ngay", "Rent Unit Now")}
              </button>
            </div>
          )
        )}

        {/* Unit Details Card (Cleaned Size Tier) */}
        {hasLiveRentals && <UnitInformation rental={currentUnit} />}

        {/* 2-Column Balanced Grid: Left (PIN & Storage Pass) - Right (Shared Unit Access) */}
        {hasLiveRentals && (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeRentalId}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Column 1 (Left lg:col-span-5): Thẻ truy cập & Mã PIN (Unlock PIN & Storage Pass) */}
                <div className="lg:col-span-5 flex flex-col justify-between rounded-lg border border-[#D4D7DF] bg-white p-5 dark:border-zinc-800 dark:bg-[#121216]">
                  <div className="space-y-4">
                    {/* Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] pb-3.5 dark:border-zinc-800">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[#D4D7DF] bg-[#F4F5F8] text-[#18181B] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#3B82F6]">
                          <span className="material-symbols-outlined text-[20px]">dialpad</span>
                        </div>
                        <div>
                          <h3 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
                            {label("Mã PIN mở khóa", "Unlock PIN Code")}
                          </h3>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {label("Bàn phím số tại cửa ô kho", "Keypad door lock")}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {currentFacilityCheckIn || selectedRental?.checkedInAt ? (
                          <span className="inline-flex items-center gap-1.5 rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            {label("Đã nhận kho", "Checked In")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-sm border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                            {label("Chờ nhận kho", "Awaiting Check-in")}
                          </span>
                        )}
                        <span className="rounded-sm border border-[#D4D7DF] bg-[#F4F5F8] px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-900 tabular-nums dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100">
                          {activeUnitCode}
                        </span>
                      </div>
                    </div>

                    {/* Unit Mini Banner */}
                    <div className="flex items-center gap-3 rounded-md border border-[#E4E6EC] bg-[#F4F5F8] p-2.5 dark:border-zinc-800 dark:bg-[#18181B]">
                      <img
                        src={currentUnit?.imageUrl || currentUnit?.image || UNIT_PHOTOS[selectedSlideIndex % UNIT_PHOTOS.length]}
                        alt={`Unit ${activeUnitCode}`}
                        className="h-14 w-20 rounded-md object-cover border border-[#D4D7DF] dark:border-zinc-700 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-mono text-xs font-bold text-zinc-950 dark:text-zinc-100 truncate tabular-nums">
                          {label("Ô kho", "Unit")} {activeUnitCode}
                        </div>
                        <div className="mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                          {currentUnit?.facilityName || label("Cơ sở lưu trữ", "Self Storage Facility")}
                        </div>
                      </div>
                    </div>

                    {/* PIN State Body */}
                    {isSuspended ? (
                      <div className="rounded-md border border-red-200 bg-red-50 p-4 text-center dark:border-red-900/60 dark:bg-red-950/35">
                        <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-red-700 dark:text-red-400">
                          <span className="material-symbols-outlined text-[18px]">lock</span>
                          <span>{label("MÃ PIN ĐANG BỊ KHÓA", "PIN CODE SUSPENDED")}</span>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-red-700 dark:text-red-300">
                          {label("Vui lòng thanh toán hóa đơn để mở khóa quyền truy cập.", "Please settle overdue invoices to restore access.")}
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate("/billing")}
                          className="mt-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-red-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[15px]">credit_card</span>
                          <span>{label("Xem hóa đơn", "Billing")}</span>
                        </button>
                      </div>
                    ) : isAwaitingCheckIn ? (
                      <div className="space-y-3">
                        <div className="rounded-md border border-amber-200 bg-amber-50 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
                          <div className="flex items-start gap-2.5">
                            <span className="material-symbols-outlined text-[20px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                              how_to_reg
                            </span>
                            <div className="text-xs">
                              <span className="font-bold text-amber-950 dark:text-amber-200">
                                {label("Đang chờ làm thủ tục nhận kho", "Awaiting Check-in")}
                              </span>
                              <p className="mt-1 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">
                                {label(
                                  "Mã PIN mở khóa sẽ được kích hoạt ngay khi bạn hoàn tất check-in nhận kho tại cơ sở. Bạn có thể bấm nút Thẻ ra vào bên dưới để làm thủ tục.",
                                  "Keypad PIN will activate upon facility check-in. Use your Storage Pass below to complete check-in."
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
                      <div className="rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-4 dark:border-zinc-800 dark:bg-[#18181B]">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          {label("Mã PIN hiện tại", "Current Unlock PIN")}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            {credentialsLoading ? (
                              <span className="text-xs font-medium text-zinc-500 animate-pulse dark:text-zinc-400">
                                {label("Đang tải...", "Loading PIN...")}
                              </span>
                            ) : (
                              <>
                                <motion.span
                                  key={showPin ? "show" : "hide"}
                                  initial={{ opacity: 0, filter: "blur(4px)" }}
                                  animate={{ opacity: 1, filter: "blur(0px)" }}
                                  transition={{ duration: 0.18 }}
                                  className="font-mono text-2xl font-black tracking-[0.28em] text-zinc-950 tabular-nums dark:text-zinc-100"
                                >
                                  {showPin ? displayPin : displayPin.replace(/./g, "•")}
                                </motion.span>
                                <button
                                  type="button"
                                  onClick={() => setShowPin((v) => !v)}
                                  className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-transparent text-zinc-500 hover:border-[#D4D7DF] hover:bg-white hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:bg-[#121216] dark:hover:text-zinc-100 transition cursor-pointer"
                                  title={showPin ? label("Ẩn mã PIN", "Hide PIN") : label("Hiện mã PIN", "Show PIN")}
                                >
                                  <span className="material-symbols-outlined text-[20px]">
                                    {showPin ? "visibility_off" : "visibility"}
                                  </span>
                                </button>
                              </>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={openPinModal}
                            disabled={!credentials}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-3 py-2 text-xs font-bold text-[#18181B] hover:border-[#18181B] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100 dark:hover:border-[#3B82F6] dark:hover:text-[#60A5FA] cursor-pointer disabled:opacity-50 transition"
                          >
                            <span className="material-symbols-outlined text-[15px]">edit</span>
                            <span>{label("Tạo mã PIN mới", "Generate New PIN")}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Storage Pass & PIN QR Button */}
                  <div className="mt-5 border-t border-[#E4E6EC] pt-4 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={handleOpenCheckInQr}
                      disabled={!selectedRentalId || credentialsLoading || isSuspended || navigatingOut}
                      className={`flex min-h-[44px] w-full items-center justify-center gap-2 px-4 py-3 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#121216] cursor-pointer ${
                        isSuspended
                          ? "rounded-md bg-red-600 text-white opacity-80 cursor-not-allowed"
                          : "bastion-chamfer-sm bg-[#18181B] text-white hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#2563EB] dark:text-white dark:hover:bg-[#3B82F6]"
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
                    <p className="mt-2 text-center text-[11px] text-zinc-500 dark:text-zinc-400">
                      {label(
                        "Quét mã QR tại cổng kiểm soát ra vào và quầy làm việc cơ sở",
                        "Scan QR pass at facility security gates and counter"
                      )}
                    </p>
                  </div>
                </div>

                {/* Column 2 (Right lg:col-span-7): Chia sẻ quyền truy cập (Shared Unit Access) */}
                <div className="lg:col-span-7">
                  <AuthorizedMembersPanel
                    members={authorizedMembers}
                    loading={membersLoading}
                    error={membersError}
                    agreementStatus={selectedRental?.status}
                    onAddMember={handleAddAuthorizedMember}
                    onRevokeMember={handleRevokeAuthorizedMember}
                  />
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* PIN Update Result Feedback */}
        {pinResult && (
          <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200 flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-[18px]">check_circle</span>
            <span>
              {label("Ô kho", "Unit")} <span className="font-mono font-bold tabular-nums">{pinResult.unitCode}</span>: {pinResult.message || label("Đã cập nhật mã PIN thành công.", "PIN updated successfully.")}
            </span>
          </div>
        )}
      </motion.main>

      <Footer />

      {/* PIN Change Modal */}
      {pinModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150"
            onClick={(e) => e.target === e.currentTarget && closePinModal()}
          >
            <div className="w-full max-w-sm rounded-lg border border-[#D4D7DF] bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#121216] space-y-4">
              <div className="flex items-center justify-between border-b border-[#E4E6EC] pb-3 dark:border-zinc-800">
                <div>
                  <h3 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
                    {label("Đổi mã PIN mở khóa", "Change Keypad PIN")}
                  </h3>
                  <p className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                    {label("Ô kho", "Unit")} {activeUnitCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closePinModal}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="mb-1 block font-semibold text-zinc-700 dark:text-zinc-300">
                    {label("Mã PIN hiện tại", "Current PIN")} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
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
                    autoFocus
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
                  className="min-h-[40px] rounded-md border border-[#D4D7DF] bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-[#F4F5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {label("Hủy bỏ", "Cancel")}
                </button>
                <button
                  type="button"
                  onClick={submitPinChange}
                  disabled={pinModal.loading || pinModal.newPin.length !== 6 || pinModal.currentPin.length !== 6}
                  className="min-h-[40px] bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white hover:bg-[#2563EB] disabled:opacity-50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
                >
                  {pinModal.loading
                    ? label("Đang lưu...", "Saving...")
                    : label("Xác nhận đổi PIN", "Confirm PIN")}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
