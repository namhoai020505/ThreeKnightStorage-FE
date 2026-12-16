import QRCode from "qrcode";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { useAccessControl } from "../hooks/useAccessControl";
import customerRentalService from "../api/customerRentalService";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import ShiftCoverageNotice from "../components/ShiftCoverageNotice";
import RentalTimelineCard from "../components/RentalTimelineCard";
import HandoverReportModal from "../components/HandoverReportModal";
import { collectUniqueMediaUrls, resolveMediaUrl } from "../utils/mediaUrl";

export default function CustomerStoragePass() {
  const navigate = useNavigate();
  const { t, translateStatus, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [searchParams, setSearchParams] = useSearchParams();
  const urlAgreementId = Number(searchParams.get("agreementId"));

  const {
    activeRentals,
    selectedRental,
    selectedRentalId,
    setSelectedRentalId,
    currentUnitCode,
    checkInQrValue,
    matchingReservation,
    currentFacilityCheckIn,
    isUnitUnlocked,
    verifyUnlockPin,
    lockUnit,
    credentials,
    credentialsLoading,
  } = useAccessControl();

  const [qrCopied, setQrCopied] = useState(false);
  const [navigatingBack, setNavigatingBack] = useState(false);
  const [rentalDetailsById, setRentalDetailsById] = useState({});
  const [detailLoadingId, setDetailLoadingId] = useState(null);
  const [handoverRecord, setHandoverRecord] = useState(null);
  const [handoverLoading, setHandoverLoading] = useState(false);
  const [handoverError, setHandoverError] = useState("");
  const [handoverModalOpen, setHandoverModalOpen] = useState(false);

  useEffect(() => {
    if (!selectedRentalId || selectedRental?.isReservationFallback) return undefined;
    if (rentalDetailsById[selectedRentalId]) return undefined;

    let active = true;
    setDetailLoadingId(selectedRentalId);
    customerRentalService
      .getRentalDetail(selectedRentalId)
      .then((detail) => {
        if (active && detail) {
          setRentalDetailsById((prev) => ({ ...prev, [selectedRentalId]: detail }));
        }
      })
      .catch(() => {
        // Non-fatal: summary fields still render cleanly
      })
      .finally(() => {
        if (active) setDetailLoadingId((curr) => (curr === selectedRentalId ? null : curr));
      });

    return () => {
      active = false;
    };
  }, [selectedRentalId, selectedRental?.isReservationFallback, rentalDetailsById]);

  const timelineSource = useMemo(() => {
    if (!selectedRental) return null;
    const detail = selectedRentalId ? rentalDetailsById[selectedRentalId] : null;
    return {
      ...selectedRental,
      ...(detail || {}),
      reservationCreatedAt: matchingReservation?.createdAt || detail?.reservationCreatedAt || null,
      confirmedAt: matchingReservation?.confirmedAt || detail?.confirmedAt || null,
    };
  }, [selectedRental, selectedRentalId, rentalDetailsById, matchingReservation]);

  const handleBackToAccess = () => {
    if (navigatingBack) return;
    setNavigatingBack(true);
    setTimeout(() => {
      navigate("/access-control");
    }, 240);
  };

  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [unlockPin, setUnlockPin] = useState("");
  const [showUnlockPin, setShowUnlockPin] = useState(false);
  const [unlockError, setUnlockError] = useState("");
  const [unlockLoading, setUnlockLoading] = useState(false);

  useEffect(() => {
    if (!selectedRentalId || selectedRental?.isReservationFallback || !selectedRental?.checkedInAt) {
      setHandoverRecord(null);
      setHandoverLoading(false);
      setHandoverError("");
      return undefined;
    }

    let active = true;
    setHandoverLoading(true);
    setHandoverError("");
    customerRentalService
      .getHandoverRecord(selectedRentalId)
      .then((rec) => {
        if (active) setHandoverRecord(rec || null);
      })
      .catch((err) => {
        if (active) {
          setHandoverRecord(null);
          setHandoverError(err?.message || "");
        }
      })
      .finally(() => {
        if (active) setHandoverLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedRentalId, selectedRental?.isReservationFallback, selectedRental?.checkedInAt]);

  const handoverConditionPhotos = useMemo(
    () =>
      collectUniqueMediaUrls(
        handoverRecord?.inspection?.conditionPhotoUrls,
        (handoverRecord?.inspection?.items || []).map((it) => it?.photoUrl)
      ),
    [handoverRecord]
  );

  useEffect(() => {
    if (urlAgreementId && activeRentals?.length > 0) {
      const match = activeRentals.find((r) => r.agreementId === urlAgreementId);
      if (match && selectedRentalId !== urlAgreementId) {
        setSelectedRentalId(urlAgreementId);
      }
    }
  }, [urlAgreementId, activeRentals, selectedRentalId, setSelectedRentalId]);

  const hasLiveRentals = Boolean(activeRentals && activeRentals.length > 0);
  const activeUnitCode = (hasLiveRentals && currentUnitCode) ? currentUnitCode : selectedRental?.unitCode || "HN-101";
  const isSuspended = credentials?.suspended || credentials?.status === "suspended";

  const [qrImageUrl, setQrImageUrl] = useState("");

  const qrDisplayCode = useMemo(() => {
    if (checkInQrValue) {
      return checkInQrValue;
    }
    if (!selectedRental?.checkedInAt && matchingReservation?.reservationCode) {
      return matchingReservation.reservationCode;
    }
    return selectedRental?.agreementNo || "";
  }, [selectedRental?.checkedInAt, selectedRental?.agreementNo, matchingReservation?.reservationCode, checkInQrValue]);

  useEffect(() => {
    let active = true;
    const payload = qrDisplayCode || checkInQrValue;
    if (!payload) {
      setQrImageUrl("");
      return;
    }
    QRCode.toDataURL(payload, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: "L",
      color: {
        dark: "#000000",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) setQrImageUrl(url);
      })
      .catch(() => {
        if (active) setQrImageUrl("");
      });
    return () => {
      active = false;
    };
  }, [qrDisplayCode, checkInQrValue]);

  const handleCopyQrValue = async () => {
    if (!checkInQrValue) return;
    try {
      await navigator.clipboard.writeText(checkInQrValue);
      setQrCopied(true);
      setTimeout(() => setQrCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const handleOpenUnlockModal = () => {
    if (isSuspended) return;
    setUnlockPin("");
    setUnlockError("");
    setUnlockLoading(false);
    setShowUnlockPin(false);
    setUnlockModalOpen(true);
  };

  const handleVerifyUnlockSubmit = async (e) => {
    e.preventDefault();
    const pin = unlockPin.trim();
    if (!pin) {
      setUnlockError(t("auth.otp_placeholder", "Enter PIN"));
      return;
    }
    setUnlockLoading(true);
    setUnlockError("");
    try {
      await verifyUnlockPin(pin);
      setUnlockModalOpen(false);
      setUnlockPin("");
      setUnlockError("");
    } catch (err) {
      setUnlockError(err?.message || t("common.error", "Incorrect PIN"));
    } finally {
      setUnlockLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="access" />

      {/* Full-Width Obsidian Gate Pass Header Band */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-end justify-between gap-4 px-4 py-6 lg:px-6">
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleBackToAccess}
              disabled={navigatingBack}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              {t("common.back", "Back")}
            </button>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl tabular-nums">
                {t("common.unit", "Unit")} <span className="font-mono">{activeUnitCode}</span>
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-zinc-700 bg-[#09090B] px-2.5 py-1 text-xs font-bold text-zinc-100">
                <span className="material-symbols-outlined text-[14px] text-[#3B82F6]" aria-hidden="true">qr_code_scanner</span>
                {t("my_units.storage_pass", "Storage Pass")}
              </span>
            </div>
          </div>

          {hasLiveRentals && activeRentals.length > 1 && (
            <div className="flex items-center gap-1 overflow-x-auto rounded-md border border-zinc-700 bg-[#09090B] p-1">
              {activeRentals.map((r) => {
                const isActive = r.agreementId === selectedRentalId;
                return (
                  <button
                    key={r.agreementId}
                    type="button"
                    onClick={() => {
                      setSelectedRentalId(r.agreementId);
                      setSearchParams({ agreementId: String(r.agreementId) });
                    }}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] cursor-pointer tabular-nums ${
                      isActive
                        ? "border-[#3B82F6] bg-[#2563EB] text-white"
                        : "border-transparent text-zinc-400 hover:bg-zinc-800 hover:text-white"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">door_front</span>
                    {t("common.unit", "Unit")} {r.unitCode}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <motion.main
        initial={{ opacity: 0, y: 16, filter: "blur(4px)" }}
        animate={{
          opacity: navigatingBack ? 0 : 1,
          y: navigatingBack ? 16 : 0,
          filter: navigatingBack ? "blur(4px)" : "blur(0px)",
        }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 lg:px-6"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="rounded-lg border border-[#D4D7DF] bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#121216]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] pb-4 dark:border-zinc-800">
              <div>
                <h2 className="font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white">
                  {selectedRental?.facilityName || t("common.facility", "Facility")}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("my_units.storage_pass", "Gate Pass")}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {t("status.active", "Active")}
              </span>
            </div>

            {!selectedRental?.checkedInAt && (selectedRental?.facilityId || matchingReservation?.facilityId) && (
              <div className="mt-4">
                <ShiftCoverageNotice
                  mode="checkin"
                  facilityId={selectedRental?.facilityId || matchingReservation?.facilityId}
                  eligibleForUrgentCheckIn={Boolean(selectedRental?.agreementId || matchingReservation?.id)}
                  agreementId={selectedRental?.agreementId}
                  reservationId={matchingReservation?.id}
                />
              </div>
            )}

            <div className="mt-6 flex flex-col items-center rounded-lg border border-[#D4D7DF] bg-[#F4F5F8] p-5 sm:p-6 text-center dark:border-zinc-800 dark:bg-[#18181B]">
              <div className="relative rounded-lg border-2 border-[#18181B] bg-white p-4 dark:border-zinc-600">
                {qrImageUrl ? (
                  <img
                    src={qrImageUrl}
                    alt={`QR ${activeUnitCode}`}
                    className="h-64 w-64 object-contain sm:h-72 sm:w-72"
                  />
                ) : (
                  <div className="h-64 w-64 flex flex-col items-center justify-center sm:h-72 sm:w-72 text-zinc-400 text-xs">
                    <span className="material-symbols-outlined text-[48px] mb-2 text-zinc-300">qr_code_2</span>
                    <span>{isSuspended ? (isVi ? "Mã QR tạm khóa" : "Access pass suspended") : (isVi ? "Đang tải mã truy cập..." : "Loading access pass...")}</span>
                  </div>
                )}
                <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 rounded-sm border border-zinc-700 bg-[#18181B] px-3 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-widest text-white">
                  {t("my_units.storage_pass", "GATE")}
                </div>
              </div>

              <div className="mt-6 w-full max-w-[420px] rounded-md border border-[#D4D7DF] bg-white p-3 dark:border-zinc-700 dark:bg-[#121216]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{t("table.code", "Code")}</div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <code className="truncate font-mono text-xs font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
                    {checkInQrValue || (isSuspended ? (isVi ? "MÃ TẠM KHÓA" : "SUSPENDED") : (isVi ? "Đang tải mã..." : "Loading..."))}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyQrValue}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-3 py-1.5 text-xs font-bold text-zinc-900 hover:border-[#18181B] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:border-[#3B82F6] transition cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]">
                      {qrCopied ? "check" : "content_copy"}
                    </span>
                    {qrCopied ? t("common.copied", "Copied") : t("common.copy", "Copy")}
                  </button>
                </div>
              </div>

              {currentFacilityCheckIn && (
                <div className="mt-4 flex w-full max-w-[420px] items-center gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-left text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
                  <span className="material-symbols-outlined text-[22px] text-emerald-600 dark:text-emerald-400">verified</span>
                  <div className="text-xs">
                    <div className="font-bold">{t("status.checked_in", "Checked In")}</div>
                    <div className="font-mono text-[11px] text-emerald-700 tabular-nums dark:text-emerald-300">
                      {currentFacilityCheckIn.timeLabel || t("status.checked_in", "Checked In")}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6">
              {isUnitUnlocked ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/40">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-md bg-emerald-600 text-white">
                      <span className="material-symbols-outlined text-[20px]">lock_open</span>
                    </span>
                    <div>
                      <div className="font-display text-sm font-extrabold text-emerald-900 dark:text-emerald-200">
                        {t("access.lock_status_unlocked", "Unlocked")}
                      </div>
                      <div className="font-mono text-xs text-emerald-700 tabular-nums dark:text-emerald-300">
                        {t("common.unit", "Unit")} {activeUnitCode}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => lockUnit(selectedRentalId)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-emerald-700 dark:bg-[#121216] dark:text-emerald-200 dark:hover:bg-emerald-950 transition cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]">lock</span>
                      {t("access.lock_action", "Khóa cửa")}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleOpenUnlockModal}
                  disabled={!selectedRentalId || credentialsLoading || isSuspended}
                  className="w-full min-h-[48px] flex items-center justify-center gap-2 bastion-chamfer-sm bg-[#18181B] px-4 py-3.5 text-sm font-bold text-white hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:focus-visible:ring-offset-[#121216] transition disabled:opacity-50 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">lock</span>
                  <span>{isVi ? "Kho đang khóa" : "Unit is Locked"}</span>
                  <span className="text-xs font-normal opacity-80">({isVi ? "Bấm để mở" : "Tap to unlock"})</span>
                </button>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[#D4D7DF] bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#121216]">
            <div>
              <div className="flex items-center justify-between border-b border-[#E4E6EC] pb-3.5 dark:border-zinc-800">
                <h3 className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
                  {t("common.details", "Unit Information")}
                </h3>
                <span className="rounded-sm border border-[#D4D7DF] bg-[#F4F5F8] px-2.5 py-0.5 font-mono text-xs font-bold text-zinc-900 tabular-nums dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100">
                  {t("common.unit", "Unit")} {activeUnitCode}
                </span>
              </div>

              <div className="mt-4 divide-y divide-[#E4E6EC] text-xs dark:divide-zinc-800">
                <div className="flex items-center justify-between py-3">
                  <span className="text-zinc-500 dark:text-zinc-400">{t("common.unit", "Unit Code")}</span>
                  <span className="font-mono font-bold text-zinc-950 tabular-nums dark:text-zinc-100">{activeUnitCode}</span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-zinc-500 dark:text-zinc-400">{t("common.facility", "Facility")}</span>
                  <span className="font-bold text-zinc-950 dark:text-zinc-100">
                    {selectedRental?.facilityName || t("common.facility", "Facility")}
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-zinc-500 dark:text-zinc-400">{t("common.agreement", "Agreement")}</span>
                  <span className="font-mono font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
                    {selectedRental?.agreementNo || "AGR-HN-1006"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-zinc-500 dark:text-zinc-400">{t("common.status", "Status")}</span>
                  <span className="inline-flex items-center gap-1.5 rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    {selectedRental?.status ? translateStatus(selectedRental.status) : t("status.active", "Active")}
                  </span>
                </div>
                <div className="flex items-center justify-between py-3">
                  <span className="text-zinc-500 dark:text-zinc-400">{t("access.title", "Lock State")}</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-bold ${
                      isUnitUnlocked
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "border-[#D4D7DF] bg-[#F4F5F8] text-zinc-600 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[13px]">
                      {isUnitUnlocked ? "lock_open" : "lock"}
                    </span>
                    {isUnitUnlocked ? t("access.lock_status_unlocked", "Unlocked") : t("access.lock_status_locked", "Locked")}
                  </span>
                </div>
              </div>

              {timelineSource && (
                <RentalTimelineCard
                  source={timelineSource}
                  mode="agreement"
                  variant="compact"
                  embedded
                  loading={Boolean(selectedRentalId && detailLoadingId === selectedRentalId)}
                  className="mt-5 border-t border-[#E4E6EC] pt-4 dark:border-zinc-800"
                />
              )}
            </div>
          </div>
        </div>

        {selectedRentalId ? (
          <div className="mt-6 space-y-6 animate-in fade-in duration-300">
            <div className="rounded-lg border border-[#D4D7DF] bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#121216]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] pb-4 dark:border-zinc-800">
                <div>
                  <h3 className="font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white">
                    {tr("Hiện trạng bàn giao ô kho", "Unit Handover Condition")} ·{" "}
                    <span className="font-mono tabular-nums">{activeUnitCode}</span>
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {tr(
                      "Ảnh đối chiếu tình trạng ô kho trước khi bàn giao & quy định tự quản tài sản",
                      "Pre-handover unit baseline photos & post-handover self-custody policy"
                    )}
                  </p>
                </div>
                {handoverRecord && (
                  <button
                    type="button"
                    onClick={() => setHandoverModalOpen(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-3.5 py-2 text-xs font-bold text-zinc-900 hover:border-[#18181B] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:border-zinc-500 transition cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">description</span>
                    {tr("Xem biên bản bàn giao", "View Handover Report")}
                  </button>
                )}
              </div>

              <div className="mt-4 space-y-4">
                <div className="rounded-md border border-indigo-200 bg-indigo-50/70 p-4 text-xs leading-relaxed text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/30 dark:text-indigo-200">
                  <p className="font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px]">verified_user</span>
                    {tr("Quy định tự quản tài sản sau khi bàn giao kho", "Post-Handover Self-Custody Policy")}
                  </p>
                  <p className="mt-1.5">
                    {tr(
                      "Theo điều khoản hợp đồng thuê kho, sau khi hoàn tất bàn giao ô kho (handover), hệ thống Three Knight không quản lý, kiểm đếm hay xác minh đồ đạc khách hàng cất giữ bên trong. Bộ ảnh tình trạng ô kho chụp trước bàn giao dưới đây được lưu làm căn cứ đối chiếu khi nhận lại kho; mọi hư hại ghi nhận lúc trả kho đều phải kèm hình ảnh hiện trường làm bằng chứng.",
                      "Under the Rental Agreement, once handover is completed Three Knight does not manage, inventory, or verify items stored inside the unit. The pre-handover condition photos below serve as the visual baseline for move-out comparison; any damage reported upon return must be supported by photographic evidence."
                    )}
                  </p>
                </div>

                {handoverLoading ? (
                  <div className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {t("common.loading", tr("Đang tải ảnh hiện trạng bàn giao...", "Loading handover photos..."))}
                  </div>
                ) : handoverConditionPhotos.length > 0 ? (
                  <div>
                    <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                      {tr(
                        `Ảnh hiện trạng ô kho trước khi bàn giao (${handoverConditionPhotos.length} ảnh)`,
                        `Pre-handover unit condition photos (${handoverConditionPhotos.length})`
                      )}
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {handoverConditionPhotos.map((rawUrl, idx) => {
                        const href = resolveMediaUrl(rawUrl) || rawUrl;
                        return (
                          <a
                            key={rawUrl}
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group overflow-hidden rounded-md border border-[#D4D7DF] bg-[#F4F5F8] dark:border-zinc-800 dark:bg-[#18181B] hover:border-[#2563EB] transition"
                          >
                            <div className="aspect-[4/3] overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                              <img
                                src={href}
                                alt={tr(`Ảnh bàn giao kho #${idx + 1}`, `Handover baseline #${idx + 1}`)}
                                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                              />
                            </div>
                            <p className="px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 truncate">
                              {tr(`Ảnh hiện trạng #${idx + 1}`, `Baseline #${idx + 1}`)}
                            </p>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="rounded-md border border-dashed border-[#D4D7DF] bg-[#F4F5F8] p-5 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-400">
                    {selectedRental?.checkedInAt
                      ? tr(
                          "Chưa ghi nhận ảnh hiện trạng bàn giao cho ô kho này.",
                          "No pre-handover condition photos recorded for this unit."
                        )
                      : tr(
                          "Ảnh hiện trạng ô kho sẽ được nhân viên chụp và lưu lại ngay khi bạn làm thủ tục check-in nhận kho tại cơ sở.",
                          "Pre-handover condition photos will be captured and saved by staff when you check in at the facility."
                        )}
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </motion.main>

      <Footer />

      {handoverModalOpen && (
        <HandoverReportModal
          record={handoverRecord}
          loading={handoverLoading}
          error={handoverError}
          onClose={() => setHandoverModalOpen(false)}
        />
      )}

      {unlockModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={(e) => e.target === e.currentTarget && setUnlockModalOpen(false)}
          >
            <div className="w-full max-w-[420px] rounded-lg border border-[#D4D7DF] bg-white p-6 text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-start justify-between gap-3 border-b border-[#E4E6EC] pb-3.5 dark:border-zinc-800">
                <div>
                  <h3 className="font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white">
                    {t("access.lock_status_unlocked", "Unlock Unit")} <span className="font-mono tabular-nums">{activeUnitCode}</span>
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{t("access.keypad_instructions", "Enter PIN")}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setUnlockModalOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-md text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              {unlockError && (
                <div className="mt-3.5 rounded-md border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {unlockError}
                </div>
              )}

              <form onSubmit={handleVerifyUnlockSubmit} className="mt-5 space-y-4">
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-zinc-900 dark:text-zinc-200">{t("access.pin_display", "Keypad PIN")}</label>
                    <button
                      type="button"
                      onClick={() => setShowUnlockPin(!showUnlockPin)}
                      className="text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                    >
                      {showUnlockPin ? t("my_units.hide_pin", "Hide PIN") : t("my_units.show_pin", "Show PIN")}
                    </button>
                  </div>
                  <input
                    type={showUnlockPin ? "text" : "password"}
                    inputMode="numeric"
                    maxLength={8}
                    autoFocus
                    placeholder="••••••"
                    value={unlockPin}
                    onChange={(e) => {
                      setUnlockPin(e.target.value.replace(/\D/g, "").slice(0, 8));
                      setUnlockError("");
                    }}
                    className="mt-2 w-full rounded-md border border-[#D4D7DF] bg-white px-4 py-3 text-center font-mono text-2xl font-black tracking-[0.25em] text-zinc-950 tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 transition"
                  />
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setUnlockModalOpen(false)}
                    className="flex-1 min-h-[44px] rounded-md border border-[#D4D7DF] bg-white py-2.5 text-xs font-bold text-zinc-700 hover:bg-[#F4F5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {t("common.cancel", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={unlockPin.length < 4 || unlockLoading}
                    className="flex-1 min-h-[44px] bastion-chamfer-sm bg-[#18181B] py-2.5 text-xs font-bold text-white hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                  >
                    {unlockLoading ? t("common.loading", "Verifying...") : t("common.confirm", "Verify & Unlock")}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
