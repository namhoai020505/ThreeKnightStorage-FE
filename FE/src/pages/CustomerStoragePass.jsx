import QRCode from "qrcode";
import SelectDropdown from "@/components/ui/select-dropdown";
import { useEffect, useMemo, useRef, useState } from "react";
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

export default function CustomerStoragePass() {
  const navigate = useNavigate();
  const { t, translateStatus, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [searchParams, setSearchParams] = useSearchParams();
  const urlAgreementId = Number(searchParams.get("agreementId"));

  const ITEM_CATEGORIES = useMemo(() => [
    { value: "household", label: t("storage_pass.cat_household", tr("Đồ gia dụng / Nội thất", "Household / Furniture")) },
    { value: "documents", label: t("storage_pass.cat_documents", tr("Hồ sơ / Giấy tờ", "Documents / Files")) },
    { value: "commercial", label: t("storage_pass.cat_business", tr("Hàng hóa kinh doanh", "Commercial Goods")) },
    { value: "electronics", label: t("storage_pass.cat_fragile", tr("Thiết bị điện tử / Dễ vỡ", "Electronics / Fragile")) },
    { value: "personal", label: t("storage_pass.cat_seasonal", tr("Đồ mùa vụ / Thể thao", "Seasonal / Sports")) },
    { value: "other", label: t("storage_pass.cat_other", tr("Khác", "Other")) },
  ], [t, isVi]);

  const CATEGORY_LABELS = useMemo(() => Object.fromEntries(ITEM_CATEGORIES.map((c) => [c.value, c.label])), [ITEM_CATEGORIES]);

  const createEmptyItemRow = () => ({
    itemName: "",
    quantity: 1,
    category: "household",
  });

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
    storedItems,
    itemsLoading,
    handleDeclareItems,
    handleUpdateStoredItem,
    handleDeleteStoredItem,
    credentials,
    credentialsLoading,
  } = useAccessControl();

  const [qrCopied, setQrCopied] = useState(false);
  const [navigatingBack, setNavigatingBack] = useState(false);
  const [rentalDetailsById, setRentalDetailsById] = useState({});
  const [detailLoadingId, setDetailLoadingId] = useState(null);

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

  const [declareModalOpen, setDeclareModalOpen] = useState(false);
  const [declareRows, setDeclareRows] = useState([createEmptyItemRow()]);
  const [declareSaving, setDeclareSaving] = useState(false);
  const [declareError, setDeclareError] = useState("");

  const [editItemModal, setEditItemModal] = useState(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");

  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const formatStoredItemAuditJson = (rawJson) => {
    if (!rawJson) return "";
    try {
      const parsed = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
      if (!parsed || typeof parsed !== "object") return String(rawJson);
      const parts = [];
      const name = parsed.itemName ?? parsed.ItemName;
      const qty = parsed.quantity ?? parsed.Quantity;
      const cat = parsed.category ?? parsed.Category;
      const status = parsed.verificationStatus ?? parsed.VerificationStatus;
      const note = parsed.verificationNote ?? parsed.VerificationNote;
      if (name != null) parts.push(`${isVi ? "Tên" : "Item"}: ${name}`);
      if (qty != null) parts.push(`${isVi ? "SL" : "Qty"}: ${qty}`);
      if (cat) parts.push(`${isVi ? "Phân loại" : "Category"}: ${CATEGORY_LABELS[cat] || cat}`);
      if (status) {
        const statusText =
          status === "verified"
            ? (isVi ? "Đã xác minh" : "Verified")
            : (isVi ? "Chưa xác minh" : "Unverified");
        parts.push(`${isVi ? "Trạng thái" : "Status"}: ${statusText}`);
      }
      if (note) parts.push(`${isVi ? "Ghi chú" : "Note"}: ${note}`);
      return parts.length > 0 ? parts.join(" · ") : String(rawJson);
    } catch {
      return String(rawJson);
    }
  };

  useEffect(() => {
    if (!editItemModal && !historyModalOpen) return;
    const handleKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (editItemModal && !editSaving) setEditItemModal(null);
      else if (historyModalOpen) setHistoryModalOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editItemModal, editSaving, historyModalOpen]);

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

  const handleOpenDeclareModal = () => {
    setDeclareRows([createEmptyItemRow()]);
    setDeclareError("");
    setDeclareSaving(false);
    setDeclareModalOpen(true);
  };

  const handleSaveDeclaredItemsSubmit = async (e) => {
    e.preventDefault();
    const validItems = declareRows.filter((it) => it.itemName && it.itemName.trim().length > 0);
    if (validItems.length === 0) {
      setDeclareError(t("common.required", "Please enter at least 1 item"));
      return;
    }
    setDeclareSaving(true);
    setDeclareError("");
    try {
      await handleDeclareItems(validItems);
      setDeclareModalOpen(false);
      setDeclareRows([createEmptyItemRow()]);
    } catch (err) {
      setDeclareError(err?.message || t("common.error", "Failed to save items"));
    } finally {
      setDeclareSaving(false);
    }
  };

  const handleOpenEditItemModal = (item) => {
    setEditError("");
    setEditSaving(false);
    setEditItemModal({
      id: item.id,
      itemName: item.itemName || "",
      category: item.category || "household",
      quantity: item.quantity || 1,
      estimatedValue: item.estimatedValue ?? "",
      description: item.description || "",
      locationNote: item.locationNote || "",
      verificationStatus: item.verificationStatus || "unverified",
    });
  };

  const handleSaveEditItemSubmit = async (e) => {
    e.preventDefault();
    if (!editItemModal?.id) return;
    if (!editItemModal.itemName.trim()) {
      setEditError(t("common.required", tr("Vui lòng nhập tên vật phẩm", "Please enter item name")));
      return;
    }
    setEditSaving(true);
    setEditError("");
    try {
      await handleUpdateStoredItem(editItemModal.id, {
        itemName: editItemModal.itemName.trim(),
        category: editItemModal.category,
        quantity: Math.max(1, Number(editItemModal.quantity) || 1),
        estimatedValue: editItemModal.estimatedValue === "" ? null : Number(editItemModal.estimatedValue),
        description: editItemModal.description || null,
        locationNote: editItemModal.locationNote || null,
      });
      setEditItemModal(null);
    } catch (err) {
      setEditError(err?.message || t("common.error", tr("Không thể cập nhật vật phẩm", "Unable to update item")));
    } finally {
      setEditSaving(false);
    }
  };

  const handleOpenHistoryModal = async () => {
    if (!selectedRentalId) return;
    setHistoryModalOpen(true);
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const list = await customerRentalService.getStoredItemHistory(selectedRentalId);
      setHistoryItems(Array.isArray(list) ? list : []);
    } catch (err) {
      setHistoryError(err?.message || t("common.error", tr("Không thể tải lịch sử khai báo", "Unable to load declaration history")));
    } finally {
      setHistoryLoading(false);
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
                    {t("common.unit", "Unit")} <span className="font-mono tabular-nums">{activeUnitCode}</span>
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("common.details", "Inventory")}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenHistoryModal}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-3.5 py-2 text-xs font-bold text-zinc-900 hover:border-[#18181B] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:border-zinc-500 transition cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">history</span>
                    {t("storage_pass.item_history", tr("Lịch sử khai báo", "Declaration History"))}
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenDeclareModal}
                    className="inline-flex min-h-[40px] items-center gap-1.5 bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">add</span>
                    {t("common.add", "Declare Items")}
                  </button>
                </div>
              </div>

              <div className="mt-4">
                {itemsLoading ? (
                  <div className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">{t("common.loading", "Loading...")}</div>
                ) : storedItems && storedItems.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#D4D7DF] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                          <th className="py-2.5 font-bold">{t("table.name", "Item Name")}</th>
                          <th className="py-2.5 font-bold">{t("common.type", "Category")}</th>
                          <th className="py-2.5 font-bold text-center">{t("common.size", "Quantity")}</th>
                          <th className="py-2.5 font-bold">{t("storage_pass.verification", tr("Xác minh", "Verification"))}</th>
                          <th className="py-2.5 font-bold text-right">{t("common.actions", "Actions")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                        {storedItems.map((item) => {
                          const isVerified = item.verificationStatus === "verified";
                          return (
                            <tr key={item.id} className="hover:bg-[#F4F5F8] dark:hover:bg-[#18181B] transition">
                              <td className="py-3 font-semibold text-zinc-950 dark:text-zinc-100">{item.itemName}</td>
                              <td className="py-3 text-zinc-600 dark:text-zinc-400">
                                {CATEGORY_LABELS[item.category] || item.category || t("common.optional", "General")}
                              </td>
                              <td className="py-3 text-center font-mono font-bold text-zinc-950 tabular-nums dark:text-zinc-100">{item.quantity}</td>
                              <td className="py-3">
                                {isVerified ? (
                                  <div className="space-y-0.5">
                                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                      <span className="material-symbols-outlined text-[13px]">verified</span>
                                      {t("storage_pass.verified_by", tr("Đã xác minh bởi", "Verified by"))} {item.verifiedByName || tr("Nhân viên", "Staff")}
                                      {item.verifiedAt ? ` • ${new Date(item.verifiedAt).toLocaleString(isVi ? "vi-VN" : "en-US")}` : ""}
                                    </span>
                                    {item.verificationNote && (
                                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 italic">{item.verificationNote}</p>
                                    )}
                                  </div>
                                ) : (
                                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                    <span className="material-symbols-outlined text-[13px]">pending</span>
                                    {t("storage_pass.unverified_badge", tr("Khách tự khai • Chưa xác minh", "Self-declared • Unverified"))}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 text-right space-x-3 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditItemModal(item)}
                                  className="text-[#2563EB] dark:text-[#60A5FA] hover:underline font-semibold cursor-pointer"
                                >
                                  {t("common.edit", tr("Sửa", "Edit"))}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteStoredItem(item.id)}
                                  className="text-red-600 dark:text-red-400 hover:underline font-semibold cursor-pointer"
                                >
                                  {t("common.delete", "Remove")}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {t("common.no_data", "No items declared")}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </motion.main>

      <Footer />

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

      {declareModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={(e) => e.target === e.currentTarget && !declareSaving && setDeclareModalOpen(false)}
          >
            <div className="w-full max-w-[480px] rounded-lg border border-[#D4D7DF] bg-white p-6 text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-start justify-between gap-3 border-b border-[#E4E6EC] pb-3.5 dark:border-zinc-800">
                <div>
                  <h3 className="font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white">
                    {t("storage_pass.add_items", tr("Khai báo đồ đạc", "Declare Items"))} • {t("common.unit", tr("Ô kho", "Unit"))} <span className="font-mono tabular-nums">{activeUnitCode}</span>
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{t("storage_pass.add_items_desc", tr("Thêm danh sách đồ đạc để quản lý và theo dõi tài sản", "Add your stored items to manage and track your inventory"))}</p>
                </div>
                <button
                  type="button"
                  onClick={() => !declareSaving && setDeclareModalOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-md text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              {declareError && (
                <div className="mt-3.5 rounded-md border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {declareError}
                </div>
              )}

              <form onSubmit={handleSaveDeclaredItemsSubmit} className="mt-5 space-y-4">
                <div className={`space-y-3 pr-1 ${declareRows.length > 2 ? "max-h-[380px] overflow-y-auto pb-36 overscroll-contain" : "overflow-visible pb-4"}`}>
                  {declareRows.map((item, idx) => (
                    <div key={idx} className="rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-zinc-900 dark:text-zinc-100">
                          {t("storage_pass.item", tr("Vật phẩm", "Item"))} #{idx + 1}
                        </span>
                        {declareRows.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = declareRows.filter((_, i) => i !== idx);
                              setDeclareRows(next);
                            }}
                            className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                          >
                            {t("common.delete", tr("Xóa", "Remove"))}
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder={t("storage_pass.item_name_placeholder", tr("Nhập tên đồ đạc, vật phẩm...", "Enter item name..."))}
                        value={item.itemName}
                        onChange={(e) => {
                          const next = [...declareRows];
                          next[idx].itemName = e.target.value;
                          setDeclareRows(next);
                        }}
                        className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-2 text-xs text-zinc-950 dark:text-zinc-100 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <SelectDropdown
                          value={item.category}
                          onChange={(e) => {
                            const next = [...declareRows];
                            next[idx].category = e.target.value;
                            setDeclareRows(next);
                          }}
                          className="w-full"
                        >
                          {ITEM_CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>{c.label}</option>
                          ))}
                        </SelectDropdown>
                        <input
                          type="number"
                          min="1"
                          placeholder={t("storage_pass.quantity", tr("Số lượng", "Quantity"))}
                          value={item.quantity}
                          onChange={(e) => {
                            const next = [...declareRows];
                            next[idx].quantity = Math.max(1, parseInt(e.target.value, 10) || 1);
                            setDeclareRows(next);
                          }}
                          className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-2 font-mono text-xs text-zinc-950 tabular-nums dark:text-zinc-100 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setDeclareRows([...declareRows, createEmptyItemRow()])}
                  className="w-full min-h-[40px] rounded-md border border-dashed border-[#B9BECB] dark:border-zinc-600 bg-[#F4F5F8] dark:bg-[#18181B] py-2.5 text-xs font-bold text-zinc-900 dark:text-zinc-100 hover:border-[#18181B] dark:hover:border-zinc-400 transition cursor-pointer"
                >
                  + {t("storage_pass.add_another_item", tr("Thêm đồ đạc khác", "Add another item"))}
                </button>

                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setDeclareModalOpen(false)}
                    className="flex-1 min-h-[44px] rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] py-2.5 text-xs font-bold text-zinc-700 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer"
                  >
                    {t("common.cancel", tr("Hủy", "Cancel"))}
                  </button>
                  <button
                    type="submit"
                    disabled={declareSaving}
                    className="flex-1 min-h-[44px] bastion-chamfer-sm bg-[#18181B] dark:bg-[#2563EB] text-white py-2.5 text-xs font-bold hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-50 transition cursor-pointer"
                  >
                    {declareSaving ? t("common.loading", tr("Đang lưu...", "Saving...")) : t("storage_pass.save_items", tr("Lưu danh sách đồ đạc", "Save Declared Items"))}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {editItemModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={(e) => e.target === e.currentTarget && !editSaving && setEditItemModal(null)}
          >
            <div className="w-full max-w-[460px] rounded-lg border border-[#D4D7DF] bg-white p-6 text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-start justify-between gap-3 border-b border-[#E4E6EC] pb-3.5 dark:border-zinc-800">
                <div>
                  <h3 className="font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white">
                    {t("storage_pass.edit_item", tr("Cập nhật vật phẩm", "Edit Stored Item"))}
                  </h3>
                  <p className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                    {t("common.unit", tr("Ô kho", "Unit"))} {activeUnitCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !editSaving && setEditItemModal(null)}
                  className="flex h-9 w-9 items-center justify-center rounded-md text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>

              {editItemModal.verificationStatus === "verified" && (
                <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-200">
                  {t(
                    "storage_pass.edit_verified_warning",
                    tr(
                      "Khi lưu thay đổi, món đồ sẽ chuyển lại trạng thái Chưa xác minh cho tới lần kiểm tra thực tế tiếp theo (lịch sử xác minh cũ vẫn được lưu).",
                      "Saving changes will reset this item's status to Unverified until the next physical inspection (previous verification history is preserved)."
                    )
                  )}
                </div>
              )}

              {editError && (
                <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {editError}
                </div>
              )}

              <form onSubmit={handleSaveEditItemSubmit} className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  placeholder={t("storage_pass.item_name_placeholder", tr("Nhập tên đồ đạc, vật phẩm...", "Enter item name..."))}
                  value={editItemModal.itemName}
                  onChange={(e) => setEditItemModal((prev) => ({ ...prev, itemName: e.target.value }))}
                  className="w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2 text-xs text-zinc-950 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                />
                <div className="grid grid-cols-2 gap-2">
                  <SelectDropdown
                    value={editItemModal.category}
                    onChange={(e) => setEditItemModal((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full"
                  >
                    {ITEM_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </SelectDropdown>
                  <input
                    type="number"
                    min="1"
                    value={editItemModal.quantity}
                    onChange={(e) => setEditItemModal((prev) => ({ ...prev, quantity: Math.max(1, parseInt(e.target.value, 10) || 1) }))}
                    className="rounded-md border border-[#D4D7DF] bg-white px-3 py-2 font-mono text-xs tabular-nums text-zinc-950 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                  />
                </div>
                <input
                  type="number"
                  min="0"
                  placeholder={t("storage_pass.estimated_value", tr("Giá trị ước tính (VNĐ, tùy chọn)", "Estimated value (VND, optional)"))}
                  value={editItemModal.estimatedValue}
                  onChange={(e) => setEditItemModal((prev) => ({ ...prev, estimatedValue: e.target.value }))}
                  className="w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2 font-mono text-xs tabular-nums text-zinc-950 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                />
                <div className="flex gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditItemModal(null)}
                    className="flex-1 min-h-[44px] rounded-md border border-[#D4D7DF] bg-white py-2.5 text-xs font-bold text-zinc-700 hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {t("common.cancel", tr("Hủy", "Cancel"))}
                  </button>
                  <button
                    type="submit"
                    disabled={editSaving}
                    className="flex-1 min-h-[44px] bastion-chamfer-sm bg-[#18181B] text-white py-2.5 text-xs font-bold hover:bg-[#2563EB] disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                  >
                    {editSaving ? t("common.loading", tr("Đang lưu...", "Saving...")) : t("common.save", tr("Lưu thay đổi", "Save Changes"))}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {historyModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={(e) => e.target === e.currentTarget && setHistoryModalOpen(false)}
          >
            <div className="w-full max-w-[620px] max-h-[85vh] flex flex-col rounded-lg border border-[#D4D7DF] bg-white p-6 text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100">
              <div className="flex items-start justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3.5">
                <div>
                  <h3 className="font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white">
                    {t("storage_pass.item_history", tr("Lịch sử khai báo & xác minh", "Declaration & Verification History"))}
                  </h3>
                  <p className="font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                    {t("common.unit", tr("Ô kho", "Unit"))} {activeUnitCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryModalOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-md text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">close</span>
                </button>
              </div>
              <div className="mt-4 overflow-y-auto space-y-2.5 pr-1 text-xs">
                {historyLoading ? (
                  <p className="py-8 text-center text-zinc-500 dark:text-zinc-400">{t("common.loading", tr("Đang tải...", "Loading..."))}</p>
                ) : historyError ? (
                  <p className="rounded-md bg-red-50 border border-red-200 p-3 text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">{historyError}</p>
                ) : historyItems.length === 0 ? (
                  <p className="py-8 text-center text-zinc-500 dark:text-zinc-400">{t("common.no_data", tr("Chưa có lịch sử thay đổi.", "No change history yet."))}</p>
                ) : (
                  historyItems.map((entry) => (
                    <div key={entry.auditLogId} className="rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3 space-y-1 dark:border-zinc-800 dark:bg-[#18181B]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-bold text-zinc-950 dark:text-zinc-100">
                          <span className="rounded-sm bg-[#18181B] text-white px-1.5 py-0.5 font-mono text-[10px] dark:bg-[#2563EB]">{entry.action}</span>
                          <span>{entry.actorName || `${tr("Người dùng", "User")} #${entry.actorUserId}`}</span>
                          <span className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400">({entry.actorRole})</span>
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                          {entry.occurredAt ? new Date(entry.occurredAt).toLocaleString(isVi ? "vi-VN" : "en-US") : ""}
                        </span>
                      </div>
                      {entry.oldValuesJson && (
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 break-words">
                          <strong className="text-zinc-950 dark:text-zinc-200">{tr("Trước:", "Before:")}</strong>{" "}
                          {formatStoredItemAuditJson(entry.oldValuesJson)}
                        </p>
                      )}
                      {entry.newValuesJson && (
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 break-words">
                          <strong className="text-zinc-950 dark:text-zinc-200">{tr("Sau:", "After:")}</strong>{" "}
                          {formatStoredItemAuditJson(entry.newValuesJson)}
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

    </div>
  );
}
