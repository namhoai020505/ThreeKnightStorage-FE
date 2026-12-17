import { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import rentalService from "../api/customerRentalService";
import reservationService from "../api/customerReservationService";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import { BRAND_NAME } from "../constants/brand";
import RentalRenewal from "../components/RentalRenewal";
import MoveOutRequest from "../components/MoveOutRequest";
import PendingRefundBankInfo from "../components/PendingRefundBankInfo";
import UnitTransferRequest from "../components/UnitTransferRequest";
import UnitInformation from "../components/UnitInformation";
import RentalTimelineCard from "../components/RentalTimelineCard";
import { CardSkeleton } from "../components/SkeletonLoader";
import EmptyState from "../components/EmptyState";
import HandoverReportModal from "../components/HandoverReportModal";
import {
  formatCalendarDuration,
  formatPlainDate,
  formatTermBadgeText,
  getRentalTermStatus,
} from "../utils/rentalTimelineUtils";

const UNIT_CARD_IMAGES = [
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR6vQvGRB6gtHfaCHV6HGkSMY2MX6yms6f0fIWviNxwV-VPGg3qifeMjHvx&s=10",
  "https://hips.hearstapps.com/hmg-prod/images/self-storage-facility-interior-with-tools-royalty-free-image-1727987323.jpg?crop=0.671xw:1.00xh;0.325xw,0&resize=1200:*",
  "https://cdn-zero-one.storagekingusa.com/media/44f1a0b5-ad57-4a4c-b8af-06ebd9c6d8c9.webp",
  "https://spacevalet.in/wp-content/uploads/2024/07/SpaceValet_Sewri_0042-6-scaled.webp",
  "https://spacehubstore.com/assets/static/articles/v4/head/background-desktop.png",
  "https://www.aa-ministorage.com/wp-content/uploads/2019/09/AA-139.jpg",
];

// Strictly follows DESIGN.md Status-Only Chroma Rule:
// Occupied = Indigo (#4F46E5), Reserved/Pending/Expiring = Amber (#D97706),
// Overdue/Locked = Crimson (#DC2626), Completed/Settled = Emerald (#059669)
function getBastionStatusBadge(status) {
  if (status === "overdue" || status === "defaulted") {
    return {
      pill: "bg-[#FEF2F2] text-[#DC2626] border-[#FECACA] dark:bg-red-950/60 dark:text-[#FDA4AF] dark:border-red-800",
      overlay: "bg-[#450A0A]/90 text-[#FDA4AF] border-red-700/80",
      dot: "bg-[#DC2626] dark:bg-[#FDA4AF] animate-pulse",
      overlayDot: "bg-[#FDA4AF] animate-pulse",
    };
  }
  if (status === "renew" || status === "move_out") {
    return {
      pill: "bg-[#FFFBEB] text-[#D97706] border-[#FDE68A] dark:bg-amber-950/60 dark:text-[#FCD34D] dark:border-amber-800",
      overlay: "bg-[#451A03]/90 text-[#FCD34D] border-amber-700/80",
      dot: status === "renew" ? "bg-[#D97706] dark:bg-[#FCD34D] animate-pulse" : "bg-[#D97706] dark:bg-[#FCD34D]",
      overlayDot: status === "renew" ? "bg-[#FCD34D] animate-pulse" : "bg-[#FCD34D]",
    };
  }
  if (status === "terminated") {
    return {
      pill: "bg-[#ECFDF5] text-[#059669] border-[#A7F3D0] dark:bg-emerald-950/60 dark:text-[#6EE7B7] dark:border-emerald-800",
      overlay: "bg-[#064E3B]/90 text-[#6EE7B7] border-emerald-700/80",
      dot: "bg-[#059669] dark:bg-[#6EE7B7]",
      overlayDot: "bg-[#6EE7B7]",
    };
  }
  // Occupied / Active rental agreement -> Occupied Indigo
  return {
    pill: "bg-[#EEF2FF] text-[#4F46E5] border-[#C7D2FE] dark:bg-indigo-950/60 dark:text-[#A5B4FC] dark:border-indigo-800",
    overlay: "bg-[#1E1B4B]/90 text-[#A5B4FC] border-indigo-700/80",
    dot: "bg-[#4F46E5] dark:bg-[#A5B4FC]",
    overlayDot: "bg-[#A5B4FC]",
  };
}

export default function CustomerMyUnits() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, lang, formatDate, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const label = (vi, en) => (isVi ? vi : en);

  const [activeRentals, setActiveRentals] = useState([]);
  const [rentalsLoading, setRentalsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [facilityNameState, setFacilityNameState] = useState("");

  const [activeTab, setActiveTab] = useState("all");
  const [selectedGalleryUnitId, setSelectedGalleryUnitId] = useState(null);
  const [lifecycleTab, setLifecycleTab] = useState("transfer");
  const [renewalUnit, setRenewalUnit] = useState(null);

  const [handoverData, setHandoverData] = useState(null);
  const [handoverLoading, setHandoverLoading] = useState(false);
  const [handoverError, setHandoverError] = useState("");
  const [isHandoverModalOpen, setIsHandoverModalOpen] = useState(false);
  const handoverRequest = useRef(0);

  const [rentalDetailsById, setRentalDetailsById] = useState({});
  const [detailLoadingId, setDetailLoadingId] = useState(null);

  const handleCloseHandover = () => {
    handoverRequest.current += 1;
    setIsHandoverModalOpen(false);
  };

  const handleOpenHandover = async (unit) => {
    const requestId = ++handoverRequest.current;
    setIsHandoverModalOpen(true);
    setHandoverLoading(true);
    setHandoverError("");
    setHandoverData(null);
    try {
      const data = await rentalService.getHandoverRecord(unit.agreementId);
      if (requestId === handoverRequest.current) setHandoverData(data);
    } catch (err) {
      if (requestId === handoverRequest.current) {
        setHandoverError(
          err.status === 404
            ? t(
                "customer.handover_pending_notice",
                "Chưa có biên bản được ghi nhận. Nhân viên tại cơ sở sẽ lập biên bản sau khi kiểm tra và bàn giao thực tế."
              )
            : err.message || t("common.error", "Error loading record")
        );
      }
    } finally {
      if (requestId === handoverRequest.current) setHandoverLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      setActiveRentals([]);
      setRentalsLoading(false);
      return;
    }

    let active = true;
    setRentalsLoading(true);
    setErrorMessage("");

    rentalService
      .getMyRentals()
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        const activeList = list.filter((r) => (r.status || "").toLowerCase() !== "ended");
        setActiveRentals(activeList);
        if (activeList.length > 0 && activeList[0].facilityName) {
          setFacilityNameState(activeList[0].facilityName);
        }
      })
      .catch((err) => {
        if (active) setErrorMessage(err.message || t("common.error", "Failed to load rentals"));
      })
      .finally(() => {
        if (active) setRentalsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, t]);

  const units = useMemo(() => {
    return activeRentals.map((r, idx) => {
      const rawStatus = (r.status || "").toLowerCase();
      const isTerminated = rawStatus === "terminated" || rawStatus === "completed" || rawStatus === "ended";
      const isMoveOut = rawStatus === "move_out_scheduled" || rawStatus === "checkout_pending";
      const isDefaulted = !isTerminated && !isMoveOut && rawStatus === "defaulted";
      const isOverdue =
        !isTerminated &&
        !isMoveOut &&
        !isDefaulted &&
        (rawStatus === "overdue" || Boolean(r.hasOverdueDebt));
      const termStatus = getRentalTermStatus({
        startDate: r.startDate,
        endDate: r.endDate,
        actualEndDate: r.actualEndDate,
        status: r.status,
      });
      const daysLeft = termStatus.remainingDays;
      const isExpiringSoon = !isTerminated && !isMoveOut && !isDefaulted && !isOverdue && daysLeft !== null && daysLeft <= 7;

      let status = "active";
      let statusLabel = t("status.occupied", "Đang thuê");

      if (isTerminated) {
        status = "terminated";
        statusLabel = t("status.terminated", "Đã trả kho");
      } else if (isMoveOut) {
        status = "move_out";
        statusLabel = t("status.move_out", "Đang trả kho");
      } else if (isDefaulted) {
        status = "defaulted";
        statusLabel = label("Quá hạn >30 ngày / Chờ thanh lý", "Defaulted (>30d) / Pending Liquidation");
      } else if (isOverdue) {
        status = "overdue";
        statusLabel = t("status.overdue_locked", "Quá hạn / Đã khóa PIN");
      } else if (isExpiringSoon) {
        status = "renew";
        statusLabel = t("my_units.expiring_soon", "Sắp hết hạn");
      }

      const displayUnitCode = r.unitCode || (r.agreementNo ? `#${r.agreementNo}` : "");
      const startLabel = formatPlainDate(r.startDate, isVi);
      const endLabel = formatPlainDate(r.endDate, isVi);
      const durationLabel = formatCalendarDuration(r.startDate, r.endDate, isVi, { includeTotalDays: false });
      const termWindow =
        r.startDate && r.endDate
          ? `${startLabel} → ${endLabel}${durationLabel !== "—" ? ` (${durationLabel})` : ""}`
          : r.endDate
            ? `${t("timeline.end_date", label("Hết hạn", "Ends"))}: ${endLabel}`
            : t("status.active", "Hoạt động");

      return {
        id: String(r.agreementId),
        agreementId: r.agreementId,
        agreementNo: r.agreementNo,
        storageUnitId: r.storageUnitId,
        facilityId: r.facilityId,
        unitCode: displayUnitCode,
        unitTypeCode: r.unitTypeCode || "STANDARD",
        facilityName: r.facilityName || BRAND_NAME,
        imageSrc: r.imageUrl || r.image || UNIT_CARD_IMAGES[idx % UNIT_CARD_IMAGES.length],
        status,
        statusLabel,
        daysLeft,
        termStatus,
        termBadgeLabel: formatTermBadgeText(termStatus, isVi),
        contractDate: `#${r.agreementNo || "AGR-2026"}`,
        contractLeft: isTerminated
          ? r.actualEndDate
            ? `${t("timeline.actual_end_date", label("Kết thúc thực tế", "Ended"))}: ${formatPlainDate(r.actualEndDate, isVi)}`
            : t("status.terminated", "Đã thanh lý & trả kho")
          : termWindow,
        termRangeCompact: r.startDate && r.endDate ? `${startLabel} → ${endLabel}` : "",
        startDate: r.startDate,
        endDate: r.endDate,
        rawRental: r,
        penaltyInvoiceId: r.penaltyInvoiceId,
        penaltyInvoiceNo: r.penaltyInvoiceNo,
        penaltyAmount: Number(r.penaltyAmount || 0),
        latestInspectionSummary: r.latestInspectionSummary,
        rawStatus,
      };
    });
  }, [activeRentals, t, isVi]);

  const summaryCounts = useMemo(() => {
    const activeCount = units.filter(
      (u) => u.status === "active" || u.status === "renew" || u.status === "overdue" || u.status === "defaulted"
    ).length;
    const attentionCount = units.filter((u) => u.status === "renew" || u.status === "overdue" || u.penaltyAmount > 0).length;
    const endedCount = units.filter((u) => u.status === "terminated" || u.status === "move_out").length;
    return { total: units.length, activeCount, attentionCount, endedCount };
  }, [units]);

  const tabs = useMemo(() => {
    const list = [
      { id: "all", label: `${t("common.all", "Tất cả")} (${summaryCounts.total})` },
      { id: "active", label: `${t("common.active", "Đang thuê")} (${summaryCounts.activeCount})` },
    ];
    if (summaryCounts.attentionCount > 0) {
      list.push({ id: "renew", label: `${t("my_units.renew", "Gia hạn hợp đồng")} (${summaryCounts.attentionCount})` });
    }
    if (summaryCounts.endedCount > 0) {
      list.push({ id: "ended", label: `${t("status.terminated", "Đã trả kho")} (${summaryCounts.endedCount})` });
    }
    return list;
  }, [summaryCounts, t]);

  const filteredUnits = useMemo(() => {
    if (activeTab === "all") return units;
    if (activeTab === "renew") return units.filter((u) => u.status === "renew" || u.status === "overdue");
    if (activeTab === "ended") return units.filter((u) => u.status === "terminated" || u.status === "move_out");
    return units.filter(
      (u) => u.status === "active" || u.status === "renew" || u.status === "overdue" || u.status === "defaulted"
    );
  }, [units, activeTab]);

  const activeUnitIndex = useMemo(() => {
    if (!filteredUnits.length) return 0;
    const idx = filteredUnits.findIndex((u) => String(u.id) === String(selectedGalleryUnitId));
    return idx >= 0 ? idx : 0;
  }, [filteredUnits, selectedGalleryUnitId]);

  const activeGalleryUnit = filteredUnits[activeUnitIndex] || null;
  const activeAgreementId = activeGalleryUnit?.agreementId || null;

  useEffect(() => {
    if (!user || !activeAgreementId) return undefined;
    if (rentalDetailsById[activeAgreementId]) return undefined;

    let active = true;
    setDetailLoadingId(activeAgreementId);

    (async () => {
      try {
        const detail = await rentalService.getRentalDetail(activeAgreementId);
        let reservationMeta = null;
        if (detail?.reservationId) {
          try {
            const resDetail = await reservationService.getReservationDetail(detail.reservationId);
            if (resDetail) {
              reservationMeta = {
                reservationCreatedAt: resDetail.createdAt || null,
                confirmedAt: resDetail.confirmedAt || null,
              };
            }
          } catch {
            // Optional enrichment — reservation metadata unavailable is non-fatal
          }
        }
        if (active && detail) {
          setRentalDetailsById((prev) => ({
            ...prev,
            [activeAgreementId]: {
              ...detail,
              ...(reservationMeta || {}),
            },
          }));
        }
      } catch {
        // Fallback smoothly to RentalSummaryDto timestamps already present
      } finally {
        if (active) {
          setDetailLoadingId((curr) => (curr === activeAgreementId ? null : curr));
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [user, activeAgreementId, rentalDetailsById]);

  const activeRentalEnriched = useMemo(() => {
    if (!activeGalleryUnit) return null;
    const detail = rentalDetailsById[activeGalleryUnit.agreementId];
    if (!detail) return activeGalleryUnit.rawRental;
    return {
      ...activeGalleryUnit.rawRental,
      ...detail,
      facilityName: activeGalleryUnit.rawRental?.facilityName || detail.facility?.name,
      facilityAddress: activeGalleryUnit.rawRental?.facilityAddress || detail.facility?.addressLine,
      facilityCity: activeGalleryUnit.rawRental?.facilityCity || detail.facility?.city,
      unitCode: activeGalleryUnit.rawRental?.unitCode || detail.unit?.unitCode,
      floorLabel: activeGalleryUnit.rawRental?.floorLabel || detail.unit?.floorLabel,
      zoneLabel: activeGalleryUnit.rawRental?.zoneLabel || detail.unit?.zoneLabel,
      unitTypeName: activeGalleryUnit.rawRental?.unitTypeName || detail.unit?.unitTypeName,
      dimensions: activeGalleryUnit.rawRental?.dimensions || detail.unit?.dimensions,
      areaM2: activeGalleryUnit.rawRental?.areaM2 ?? detail.unit?.areaM2,
      volumeM3: activeGalleryUnit.rawRental?.volumeM3 ?? detail.unit?.volumeM3,
    };
  }, [activeGalleryUnit, rentalDetailsById]);

  const facilityTitle = facilityNameState || activeRentals[0]?.facilityName || BRAND_NAME;
  const activeStatusStyle = activeGalleryUnit ? getBastionStatusBadge(activeGalleryUnit.status) : getBastionStatusBadge("active");

  const handleStepUnit = (delta) => {
    if (filteredUnits.length <= 1) return;
    const nextIdx = (activeUnitIndex + delta + filteredUnits.length) % filteredUnits.length;
    setSelectedGalleryUnitId(filteredUnits[nextIdx].id);
  };

  return (
    <div className="relative flex min-h-screen flex-col text-[#09090B] transition-colors dark:text-[#F4F4F5]">
      <PageBackground />
      <Header active="my-units" />

      {/* Consistent Obsidian Context Header Band (matches Billing, Support, Storage Pass) */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-[#F4F4F5]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-end justify-between gap-4 px-4 py-6 lg:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
                {t("my_units.title", "My Units")}
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-zinc-700 bg-[#09090B] px-2.5 py-1 text-xs font-semibold text-zinc-200">
                <span className="material-symbols-outlined text-[14px] text-[#3B82F6]" aria-hidden="true">
                  warehouse
                </span>
                {facilityTitle}
              </span>
            </div>
            <p className="mt-1.5 text-xs sm:text-sm text-[#A1A1AA]">
              {t("my_units.subtitle", "Manage active rental contracts and unit access")}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!rentalsLoading && units.length > 0 && (
              <div className="hidden sm:inline-flex items-center gap-3 rounded-md border border-zinc-800 bg-[#09090B] px-3.5 py-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-[#A1A1AA]">{label("Đang thuê:", "Active:")}</span>
                  <span className="font-mono font-bold text-white tabular-nums">{summaryCounts.activeCount}</span>
                </div>
                <span className="h-3.5 w-px bg-zinc-800" aria-hidden="true" />
                <div className="flex items-center gap-1.5">
                  <span className="text-[#A1A1AA]">{label("Tổng:", "Total:")}</span>
                  <span className="font-mono font-bold text-white tabular-nums">{summaryCounts.total}</span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate("/units")}
              className="inline-flex min-h-[40px] items-center gap-2 bastion-chamfer-sm bg-[#2563EB] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#3B82F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#18181B] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add_circle</span>
              {t("my_units.rent_btn", "Rent Unit")}
            </button>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 lg:px-6 space-y-6">
        {user && <PendingRefundBankInfo />}

        {!user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-4 text-xs font-semibold text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/15 dark:text-[#93C5FD]">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">info</span>
              <span>{t("auth.sign_in", "Sign In")}</span>
            </div>
            <button
              type="button"
              onClick={() => navigate("/login", { state: { from: { pathname: "/my-units" } } })}
              className="min-h-[40px] bastion-chamfer-sm bg-[#18181B] px-4 py-2 font-bold text-white hover:bg-[#27272A] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition cursor-pointer"
            >
              {t("auth.sign_in", "Sign In")}
            </button>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs font-medium text-[#DC2626] dark:border-red-900/60 dark:bg-red-950/40 dark:text-[#FDA4AF]"
          >
            <span className="material-symbols-outlined text-[18px]">error</span>
            {errorMessage}
          </div>
        )}

        {/* Filter Bar (Flat 1px border surface per DESIGN.md) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4D7DF] pb-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-[#2563EB] dark:text-[#3B82F6]" aria-hidden="true">
              inventory_2
            </span>
            <h2 className="font-display text-base font-extrabold tracking-tight text-[#09090B] dark:text-[#F4F4F5]">
              {t("my_units.active_contracts", "Active Rentals")}
            </h2>
          </div>

          <div className="inline-flex flex-wrap gap-1 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-1 dark:border-zinc-800 dark:bg-[#18181B]">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[34px] rounded-md border px-3 py-1 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                  activeTab === tab.id
                    ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                    : "border-transparent text-[#3F3F46] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {rentalsLoading ? (
          <CardSkeleton count={3} />
        ) : filteredUnits.length === 0 ? (
          <EmptyState
            icon="warehouse"
            title={t("my_units.empty_contracts", "No active units")}
            description={t("my_units.empty_reservations", "No units found")}
            actionText={t("my_units.rent_btn", "Rent Unit")}
            onAction={() => navigate("/units")}
          />
        ) : (
          activeGalleryUnit && (
            <div className="space-y-6">
              {/* Full-Bleed Edge-to-Edge Unit Visual Frame (Zero empty side whitespace) */}
              <article className="overflow-hidden rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]">
                {/* Full-bleed edge-to-edge photo */}
                <div className="relative h-[250px] sm:h-[320px] w-full bg-[#09090B]">
                  <img
                    src={activeGalleryUnit.imageSrc}
                    alt={`${activeGalleryUnit.unitCode} - ${activeGalleryUnit.facilityName}`}
                    fetchPriority="high"
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/35 to-[#09090B]/20" />

                  {/* Top overlay row: Unit Type + Status Pill + Multi-Unit Stepper */}
                  <div className="absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-2 p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-sm border border-white/20 bg-[#09090B]/75 px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-100 backdrop-blur-sm">
                        {activeGalleryUnit.unitTypeCode}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[11px] font-bold backdrop-blur-sm ${activeStatusStyle.overlay}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${activeStatusStyle.overlayDot}`} />
                        {activeGalleryUnit.statusLabel}
                      </span>
                    </div>

                    {filteredUnits.length > 1 && (
                      <div className="inline-flex items-center gap-1 rounded-md border border-white/20 bg-[#09090B]/75 p-1 text-white backdrop-blur-sm">
                        <button
                          type="button"
                          onClick={() => handleStepUnit(-1)}
                          aria-label={label("Ô kho trước", "Previous unit")}
                          className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-white/15 transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                        </button>
                        <span className="px-2 font-mono text-xs font-bold tabular-nums">
                          {activeUnitIndex + 1} / {filteredUnits.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleStepUnit(1)}
                          aria-label={label("Ô kho tiếp theo", "Next unit")}
                          className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-white/15 transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Bottom overlay row: Unit Title, Facility & Due Date */}
                  <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-4 sm:p-6 text-white">
                    <div className="space-y-1">
                      <h3 className="font-display text-2xl font-black tracking-tight sm:text-3xl">
                        {activeGalleryUnit.unitCode?.startsWith("#")
                          ? activeGalleryUnit.unitCode
                          : `${t("common.unit", "Ô kho")} ${activeGalleryUnit.unitCode}`}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-200">
                        <span>{activeGalleryUnit.facilityName}</span>
                        <span className="text-zinc-500">•</span>
                        <span className="font-mono font-semibold text-white tabular-nums">
                          {activeGalleryUnit.contractDate}
                        </span>
                        <span className="text-zinc-500">•</span>
                        <span className="font-mono tabular-nums">{activeGalleryUnit.contractLeft}</span>
                      </div>
                    </div>

                    {activeGalleryUnit.termBadgeLabel &&
                      activeGalleryUnit.status !== "terminated" &&
                      activeGalleryUnit.status !== "move_out" && (
                        <span className="inline-flex items-center gap-1.5 rounded-sm border border-white/20 bg-[#09090B]/80 px-2.5 py-1 font-mono text-xs font-bold text-zinc-100 tabular-nums backdrop-blur-sm">
                          <span className="material-symbols-outlined text-[15px] text-[#3B82F6]" aria-hidden="true">
                            schedule
                          </span>
                          {activeGalleryUnit.termBadgeLabel}
                        </span>
                      )}
                  </div>
                </div>

                {/* Machined Action Command Strip (Strict Bastion Monolith monochrome + cobalt) */}
                <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E6EC] bg-[#F4F5F8] px-4 py-3.5 dark:border-zinc-800 dark:bg-[#18181B] sm:px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/storage-pass?agreementId=${activeGalleryUnit.agreementId}`)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">qr_code_2</span>
                      {t("my_units.storage_pass", "Storage Pass")}
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate("/access-control")}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-3.5 py-2 text-xs font-bold text-[#09090B] transition hover:bg-[#ECEEF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#121216] dark:text-[#F4F4F5] dark:hover:bg-[#27272A] cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-[#2563EB] dark:text-[#3B82F6]" aria-hidden="true">
                        dialpad
                      </span>
                      {label("Mã PIN mở kho", "Keypad PIN")}
                    </button>

                    {activeGalleryUnit.status !== "terminated" &&
                      activeGalleryUnit.status !== "move_out" &&
                      activeGalleryUnit.status !== "defaulted" &&
                      activeGalleryUnit.endDate &&
                      activeGalleryUnit.daysLeft !== null &&
                      activeGalleryUnit.daysLeft <= 7 && (
                        <button
                          type="button"
                          onClick={() => setRenewalUnit(activeGalleryUnit)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-3.5 py-2 text-xs font-bold text-[#09090B] transition hover:border-[#18181B] hover:bg-[#ECEEF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#121216] dark:text-[#F4F4F5] dark:hover:bg-[#27272A] cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">autorenew</span>
                          {t("my_units.renew", "Renew")}
                        </button>
                      )}

                    {activeGalleryUnit.status === "defaulted" && (
                      <button
                        type="button"
                        onClick={() => navigate("/billing")}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[#DC2626] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">gavel</span>
                        {label("Xem công nợ quá hạn", "View Defaulted Debt")}
                      </button>
                    )}

                    {activeGalleryUnit.status === "overdue" &&
                      activeGalleryUnit.endDate &&
                      activeGalleryUnit.daysLeft !== null &&
                      activeGalleryUnit.daysLeft > 7 && (
                        <button
                          type="button"
                          onClick={() => navigate("/billing")}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[#DC2626] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">receipt_long</span>
                          {t("billing.pay_monthly_invoice", "Thanh toán hóa đơn tháng")}
                        </button>
                      )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenHandover(activeGalleryUnit)}
                      data-testid="btn-view-handover"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-3.5 py-2 text-xs font-bold text-[#09090B] transition hover:bg-[#ECEEF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#121216] dark:text-[#F4F4F5] dark:hover:bg-[#27272A] cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">description</span>
                      {t("customer.view_handover", "Biên bản bàn giao")}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        navigate("/support", {
                          state: { agreementId: activeGalleryUnit.agreementId, unitCode: activeGalleryUnit.unitCode },
                        })
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2 text-xs font-bold text-[#DC2626] transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-red-900/60 dark:bg-red-950/40 dark:text-[#FDA4AF] dark:hover:bg-red-950/70 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">report_problem</span>
                      {t("my_units.report_issue", "Report Issue")}
                    </button>
                  </div>
                </footer>
              </article>

              {/* Multi-Unit Selector Strip (only when > 1 unit) */}
              {filteredUnits.length > 1 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredUnits.map((unit) => {
                    const selected = String(unit.id) === String(activeGalleryUnit.id);
                    const badge = getBastionStatusBadge(unit.status);
                    return (
                      <button
                        key={unit.id}
                        type="button"
                        onClick={() => setSelectedGalleryUnitId(unit.id)}
                        aria-pressed={selected}
                        className={`flex items-center gap-3 rounded-lg border-2 bg-white p-2.5 text-left transition dark:bg-[#121216] cursor-pointer ${
                          selected
                            ? "border-[#2563EB] dark:border-[#3B82F6]"
                            : "border-transparent ring-1 ring-[#D4D7DF] hover:ring-zinc-400 dark:ring-zinc-800 dark:hover:ring-zinc-600"
                        }`}
                      >
                        <img
                          src={unit.imageSrc}
                          alt={`${unit.unitCode} - ${unit.facilityName}`}
                          loading="lazy"
                          className="h-14 w-20 shrink-0 rounded-md object-cover aspect-video"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-[#09090B] dark:text-[#F4F4F5] truncate tabular-nums">
                              {unit.unitCode?.startsWith("#") ? unit.unitCode : `${t("common.unit", "Ô kho")} ${unit.unitCode}`}
                            </span>
                            <span className={`shrink-0 rounded-sm border px-1.5 py-0.5 text-[10px] font-bold ${badge.pill}`}>
                              {unit.statusLabel}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-[#71717A] dark:text-[#A1A1AA]">{unit.facilityName}</p>
                          <p className="mt-0.5 truncate font-mono text-[10px] text-[#71717A] dark:text-zinc-500 tabular-nums">
                            {unit.contractDate}
                            {unit.termRangeCompact ? ` · ${unit.termRangeCompact}` : ""}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Split 12-Column Operations Workspace (7 cols Timeline + Specs + 5 cols Lifecycle Panel) */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
                <div className="lg:col-span-7 space-y-5">
                  <RentalTimelineCard
                    source={activeRentalEnriched}
                    mode="agreement"
                    variant="full"
                    loading={detailLoadingId === activeGalleryUnit.agreementId}
                  />

                  <article className="rounded-lg border border-[#D4D7DF] bg-white p-5 dark:border-zinc-800 dark:bg-[#121216] space-y-4">
                    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] pb-3.5 dark:border-zinc-800">
                      <div>
                        <h3 className="font-display text-sm font-extrabold tracking-tight text-[#09090B] dark:text-[#F4F4F5]">
                          {label("Thông số ô kho & Hợp đồng", "Unit & Agreement Specifications")}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                          {activeGalleryUnit.facilityName} •{" "}
                          <span className="font-mono font-semibold text-[#09090B] dark:text-[#F4F4F5] tabular-nums">
                            {activeGalleryUnit.contractDate}
                          </span>
                        </p>
                      </div>
                      <span className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[11px] font-bold ${activeStatusStyle.pill}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${activeStatusStyle.dot}`} />
                        {activeGalleryUnit.statusLabel}
                      </span>
                    </header>

                    <UnitInformation
                      rental={activeRentalEnriched}
                      embedded
                      showTimelineSummary={false}
                    />
                  </article>

                  {/* Contextual Financial / Liquidation Notices (Status-Only Chroma) */}
                  {activeGalleryUnit.status === "defaulted" && (
                    <div
                      role="alert"
                      className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] dark:border-red-800 dark:bg-red-950/35 p-5 text-xs text-red-950 dark:text-red-100 space-y-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="material-symbols-outlined text-[22px] text-[#DC2626] dark:text-[#FDA4AF] shrink-0">
                          gavel
                        </span>
                        <div className="space-y-1">
                          <h4 className="font-display text-sm font-extrabold tracking-tight text-[#DC2626] dark:text-[#FDA4AF]">
                            {label(
                              "Hợp đồng đã quá hạn nghiêm trọng (>30 ngày) — Đang chờ xử lý thanh lý",
                              "Agreement Defaulted (>30 Days Overdue) — Pending Liquidation"
                            )}
                          </h4>
                          <p className="text-[11px] leading-relaxed text-red-900 dark:text-red-200">
                            {label(
                              "Quyền truy cập mã PIN đã bị khóa và hợp đồng không còn đủ điều kiện tự gia hạn trực tuyến theo quy định quá hạn. Vui lòng liên hệ trực tiếp Quản lý cơ sở hoặc kiểm tra hóa đơn công nợ để được hướng dẫn xử lý.",
                              "Keypad PIN access is suspended and this agreement is no longer eligible for online self-renewal under overdue policy. Please contact the facility manager or review your overdue invoices for settlement guidance."
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeGalleryUnit.penaltyAmount > 0 && (
                    <div
                      role="alert"
                      className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] dark:border-red-800 dark:bg-red-950/35 p-5 text-xs text-red-950 dark:text-red-100 space-y-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FECACA] dark:border-red-900/60 pb-3">
                        <div className="flex items-center gap-2.5">
                          <span className="material-symbols-outlined text-[22px] text-[#DC2626] dark:text-[#FDA4AF]">error</span>
                          <div>
                            <h4 className="font-display text-sm font-extrabold tracking-tight text-[#DC2626] dark:text-[#FDA4AF]">
                              {t("my_units.damage_penalty_title", "Cần thanh toán phí bù đắp thiệt hại sau nghiệm thu trả kho")}
                            </h4>
                            <p className="text-[11px] text-red-800 dark:text-red-300">
                              {t("my_units.damage_penalty_subtitle", "Chi phí hư hại vượt quá tiền cọc. Đã khấu trừ 100% tiền cọc.")}
                            </p>
                          </div>
                        </div>
                        {activeGalleryUnit.penaltyInvoiceNo && (
                          <span className="rounded-sm border border-[#FECACA] bg-white dark:border-red-800 dark:bg-[#18181B] px-2.5 py-1 font-mono text-[11px] font-bold text-[#DC2626] tabular-nums dark:text-[#FDA4AF]">
                            #{activeGalleryUnit.penaltyInvoiceNo}
                          </span>
                        )}
                      </div>

                      <div className="rounded-md bg-white dark:bg-[#121216] p-4 border border-[#FECACA] dark:border-red-900/50 space-y-2">
                        {activeGalleryUnit.latestInspectionSummary && (
                          <div className="text-xs text-[#3F3F46] dark:text-zinc-300">
                            <span className="font-bold text-[#09090B] dark:text-[#F4F4F5]">
                              {t("my_units.inspection_note", "Ghi chú nghiệm thu:")}{" "}
                            </span>
                            {activeGalleryUnit.latestInspectionSummary}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center justify-between pt-1 text-xs">
                          <span className="font-semibold text-[#71717A] dark:text-[#A1A1AA]">
                            {t("my_units.deficit_amount", "Số tiền bồi thường cần thanh toán:")}
                          </span>
                          <span className="font-mono text-lg font-black text-[#DC2626] tabular-nums dark:text-[#FDA4AF]">
                            {formatCurrency
                              ? formatCurrency(activeGalleryUnit.penaltyAmount)
                              : `${activeGalleryUnit.penaltyAmount.toLocaleString("vi-VN")} VND`}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <p className="text-[11px] text-red-800 dark:text-red-300 max-w-lg">
                          {t(
                            "my_units.penalty_settle_notice",
                            "Vui lòng quét mã VietQR để thanh toán hóa đơn phạt này. Hợp đồng sẽ tự động chuyển sang trạng thái Hoàn tất thanh lý ngay khi nhận được thanh toán."
                          )}
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate("/checkout", { state: { invoiceId: activeGalleryUnit.penaltyInvoiceId } })}
                          className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#DC2626] px-4 py-2 text-xs font-bold text-white hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">qr_code_2</span>
                          {t("my_units.pay_penalty_vietqr", "Thanh toán ngay bằng VietQR")}
                        </button>
                      </div>
                    </div>
                  )}

                  {activeGalleryUnit.penaltyAmount <= 0 && activeGalleryUnit.rawStatus === "checkout_pending" && (
                    <div className="flex items-center gap-3 rounded-lg bg-[#FFFBEB] dark:bg-amber-950/30 border border-[#FDE68A] dark:border-amber-900/60 p-4 text-xs text-amber-900 dark:text-amber-200">
                      <span className="material-symbols-outlined text-[22px] text-[#D97706] dark:text-[#FCD34D]">
                        hourglass_top
                      </span>
                      <div className="flex-1">
                        <div className="font-display font-extrabold text-sm text-amber-950 dark:text-amber-100">
                          {t("my_units.checkout_pending_title", "Đang xử lý thủ tục hoàn trả kho & đối soát cọc")}
                        </div>
                        <div className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">
                          {t(
                            "my_units.checkout_pending_desc",
                            "Nhân viên cơ sở đã hoàn tất biên bản nghiệm thu trả kho. Lệnh hoàn cọc đang được xử lý chuyển khoản hoặc nhận tiền mặt tại quầy lễ tân theo thông tin quý khách đã đăng ký."
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {activeGalleryUnit.penaltyAmount <= 0 &&
                    activeGalleryUnit.rawStatus !== "checkout_pending" &&
                    (activeGalleryUnit.status === "terminated" || activeGalleryUnit.rawStatus === "completed") && (
                      <div className="flex items-center gap-3 rounded-lg bg-[#ECFDF5] dark:bg-emerald-950/30 border border-[#A7F3D0] dark:border-emerald-900/60 p-4 text-xs text-emerald-900 dark:text-emerald-200">
                        <span className="material-symbols-outlined text-[22px] text-[#059669] dark:text-[#6EE7B7]">
                          verified
                        </span>
                        <div>
                          <div className="font-display font-extrabold text-sm text-emerald-950 dark:text-emerald-100">
                            {t("my_units.completed_title", "Hợp đồng đã hoàn tất thủ tục bàn giao & thanh lý")}
                          </div>
                          <div className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-0.5">
                            {t(
                              "my_units.completed_desc",
                              "Kho đã được bàn giao lại cho cơ sở thành công và mọi nghĩa vụ tài chính đã được quyết toán đầy đủ."
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                </div>

                {/* Right Column (5 cols): Smart 2-Tab Lifecycle Panel */}
                <div className="lg:col-span-5">
                  {activeGalleryUnit.status === "defaulted" ? (
                    <article className="rounded-lg border border-[#FECACA] bg-white p-5 dark:border-red-900/60 dark:bg-[#121216] space-y-3">
                      <h3 className="font-display text-sm font-extrabold text-[#DC2626] dark:text-[#FDA4AF]">
                        {label("Hợp đồng quá hạn >30 ngày (Chờ thanh lý)", "Defaulted Agreement (Pending Liquidation)")}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#3F3F46] dark:text-[#A1A1AA]">
                        {label(
                          "Các thao tác tự gia hạn, chuyển ô kho và trả kho trực tuyến tạm khóa cho hợp đồng đã quá hạn trên 30 ngày. Vui lòng xem chi tiết công nợ hoặc gửi yêu cầu hỗ trợ để làm việc với Quản lý cơ sở.",
                          "Online self-renewal, unit transfer, and standard move-out are locked for agreements overdue by more than 30 days. Please review your outstanding balance or contact the facility manager."
                        )}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => navigate("/billing")}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[#DC2626] px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">receipt_long</span>
                          {label("Xem hóa đơn công nợ", "View Overdue Invoices")}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            navigate("/support", {
                              state: { agreementId: activeGalleryUnit.agreementId, unitCode: activeGalleryUnit.unitCode },
                            })
                          }
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-3.5 py-2 text-xs font-bold text-[#09090B] hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5] dark:hover:bg-[#27272A] cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">support_agent</span>
                          {label("Liên hệ quản lý cơ sở", "Contact Facility Manager")}
                        </button>
                      </div>
                    </article>
                  ) : activeGalleryUnit.penaltyAmount <= 0 &&
                  activeGalleryUnit.rawStatus !== "checkout_pending" &&
                  activeGalleryUnit.status !== "terminated" &&
                  activeGalleryUnit.rawStatus !== "completed" ? (
                    <article className="overflow-hidden rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]">
                      <header className="border-b border-[#E4E6EC] bg-[#F4F5F8] p-4 dark:border-zinc-800 dark:bg-[#18181B]">
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#3F3F46] dark:text-[#A1A1AA]">
                            {t("common.actions", "Thao tác")} • {label("Vòng đời hợp đồng", "Contract Lifecycle")}
                          </h3>
                          <span className="rounded-sm border border-[#D4D7DF] bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#09090B] tabular-nums dark:border-zinc-700 dark:bg-[#121216] dark:text-[#F4F4F5]">
                            {activeGalleryUnit.unitCode}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1 rounded-md border border-[#D4D7DF] bg-white p-1 dark:border-zinc-700 dark:bg-[#121216]">
                          <button
                            type="button"
                            onClick={() => setLifecycleTab("transfer")}
                            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                              lifecycleTab === "transfer"
                                ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                                : "text-[#3F3F46] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                            }`}
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">swap_horiz</span>
                            <span>{label("Chuyển ô kho", "Transfer Unit")}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setLifecycleTab("move_out")}
                            className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                              lifecycleTab === "move_out"
                                ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                                : "text-[#3F3F46] hover:text-[#09090B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                            }`}
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">logout</span>
                            <span>{label("Trả ô kho", "Move Out")}</span>
                          </button>
                        </div>
                      </header>

                      <div className="p-4">
                        {lifecycleTab === "transfer" ? (
                          <UnitTransferRequest
                            key={activeGalleryUnit.agreementId}
                            agreementId={activeGalleryUnit.agreementId || activeGalleryUnit.id}
                            facilityId={activeGalleryUnit.facilityId}
                            currentFacilityName={activeGalleryUnit.facilityName}
                          />
                        ) : (
                          <MoveOutRequest
                            agreementId={activeGalleryUnit.agreementId || activeGalleryUnit.id}
                            endDate={activeGalleryUnit.endDate}
                          />
                        )}
                      </div>
                    </article>
                  ) : (
                    <article className="rounded-lg border border-[#D4D7DF] bg-white p-5 dark:border-zinc-800 dark:bg-[#121216] space-y-3">
                      <h3 className="font-display text-sm font-extrabold text-[#09090B] dark:text-[#F4F4F5]">
                        {label("Hỗ trợ sau thanh lý", "Post-Contract Actions")}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#3F3F46] dark:text-[#A1A1AA]">
                        {label(
                          "Xem lại lịch sử hóa đơn, trạng thái hoàn cọc hoặc đăng ký thuê ô kho mới khi có nhu cầu.",
                          "Review your invoice history, deposit refund status, or reserve a new storage unit anytime."
                        )}
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => navigate("/billing")}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-3.5 py-2 text-xs font-bold text-[#09090B] hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5] dark:hover:bg-[#27272A] cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">receipt_long</span>
                          {label("Hóa đơn & Hoàn cọc", "Billing & Refunds")}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate("/units")}
                          className="inline-flex min-h-[40px] items-center gap-1.5 bastion-chamfer-sm bg-[#18181B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#27272A] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add_circle</span>
                          {t("my_units.rent_btn", "Rent Unit")}
                        </button>
                      </div>
                    </article>
                  )}
                </div>
              </div>
            </div>
          )
        )}
      </main>

      {renewalUnit && (
        <RentalRenewal
          key={renewalUnit.id}
          unit={renewalUnit}
          onClose={() => setRenewalUnit(null)}
        />
      )}

      {isHandoverModalOpen && (
        <HandoverReportModal
          record={handoverData}
          loading={handoverLoading}
          error={handoverError}
          onClose={handleCloseHandover}
        />
      )}

      <Footer />
    </div>
  );
}
