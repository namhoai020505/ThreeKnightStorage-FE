import { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import rentalService from "../api/customerRentalService";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import { BRAND_NAME } from "../constants/brand";
import RentalRenewal from "../components/RentalRenewal";
import MoveOutRequest from "../components/MoveOutRequest";
import PendingRefundBankInfo from "../components/PendingRefundBankInfo";
import UnitTransferRequest from "../components/UnitTransferRequest";
import UnitInformation from "../components/UnitInformation";
import { CardSkeleton } from "../components/SkeletonLoader";
import EmptyState from "../components/EmptyState";
import HandoverReportModal from "../components/HandoverReportModal";

const UNIT_CARD_IMAGES = [
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR6vQvGRB6gtHfaCHV6HGkSMY2MX6yms6f0fIWviNxwV-VPGg3qifeMjHvx&s=10",
  "https://hips.hearstapps.com/hmg-prod/images/self-storage-facility-interior-with-tools-royalty-free-image-1727987323.jpg?crop=0.671xw:1.00xh;0.325xw,0&resize=1200:*",
  "https://cdn-zero-one.storagekingusa.com/media/44f1a0b5-ad57-4a4c-b8af-06ebd9c6d8c9.webp",
  "https://spacevalet.in/wp-content/uploads/2024/07/SpaceValet_Sewri_0042-6-scaled.webp",
  "https://spacehubstore.com/assets/static/articles/v4/head/background-desktop.png",
  "https://www.aa-ministorage.com/wp-content/uploads/2019/09/AA-139.jpg",
];

function getStatusPillStyle(status) {
  if (status === "overdue") {
    return {
      badge: "border-red-400/50 bg-red-600/90 text-white",
      dot: "bg-red-200 animate-pulse",
      lightBadge: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
    };
  }
  if (status === "renew" || status === "move_out") {
    return {
      badge: "border-amber-400/50 bg-amber-600/90 text-white",
      dot: status === "renew" ? "bg-amber-200 animate-pulse" : "bg-amber-200",
      lightBadge: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    };
  }
  if (status === "terminated") {
    return {
      badge: "border-zinc-500/50 bg-zinc-800/90 text-zinc-100",
      dot: "bg-zinc-400",
      lightBadge: "bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
    };
  }
  return {
    badge: "border-blue-400/50 bg-[#2563EB]/90 text-white",
    dot: "bg-blue-200",
    lightBadge: "bg-blue-50 text-[#1D4ED8] border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800",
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
      const isOverdue =
        !isTerminated &&
        !isMoveOut &&
        (rawStatus === "overdue" || rawStatus === "defaulted" || Boolean(r.hasOverdueDebt));
      const daysLeft = r.endDate
        ? Math.ceil((new Date(r.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null;
      const isExpiringSoon = !isTerminated && !isMoveOut && !isOverdue && daysLeft !== null && daysLeft <= 7;

      let status = "active";
      let statusLabel = t("status.occupied", "Đang thuê");

      if (isTerminated) {
        status = "terminated";
        statusLabel = t("status.terminated", "Đã trả kho");
      } else if (isMoveOut) {
        status = "move_out";
        statusLabel = t("status.move_out", "Đang trả kho");
      } else if (isOverdue) {
        status = "overdue";
        statusLabel = t("status.overdue_locked", "Quá hạn / Đã khóa PIN");
      } else if (isExpiringSoon) {
        status = "renew";
        statusLabel = t("my_units.expiring_soon", "Sắp hết hạn");
      }

      const displayUnitCode = r.unitCode || (r.agreementNo ? `#${r.agreementNo}` : "");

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
        contractDate: `#${r.agreementNo || "AGR-2026"}`,
        contractLeft: isTerminated
          ? t("status.terminated", "Đã thanh lý & trả kho")
          : r.endDate
          ? `${t("common.due_date", "Hạn thanh toán")}: ${formatDate(r.endDate)}`
          : t("status.active", "Hoạt động"),
        endDate: r.endDate,
        rawRental: r,
        penaltyInvoiceId: r.penaltyInvoiceId,
        penaltyInvoiceNo: r.penaltyInvoiceNo,
        penaltyAmount: Number(r.penaltyAmount || 0),
        latestInspectionSummary: r.latestInspectionSummary,
        rawStatus,
      };
    });
  }, [activeRentals, t, formatDate]);

  const summaryCounts = useMemo(() => {
    const activeCount = units.filter((u) => u.status === "active" || u.status === "renew" || u.status === "overdue").length;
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
    return units.filter((u) => u.status === "active" || u.status === "renew" || u.status === "overdue");
  }, [units, activeTab]);

  const activeUnitIndex = useMemo(() => {
    if (!filteredUnits.length) return 0;
    const idx = filteredUnits.findIndex((u) => String(u.id) === String(selectedGalleryUnitId));
    return idx >= 0 ? idx : 0;
  }, [filteredUnits, selectedGalleryUnitId]);

  const activeGalleryUnit = filteredUnits[activeUnitIndex] || null;
  const facilityTitle = facilityNameState || activeRentals[0]?.facilityName || BRAND_NAME;

  const handleStepUnit = (delta) => {
    if (filteredUnits.length <= 1) return;
    const nextIdx = (activeUnitIndex + delta + filteredUnits.length) % filteredUnits.length;
    setSelectedGalleryUnitId(filteredUnits[nextIdx].id);
  };

  const activeStatusStyle = activeGalleryUnit ? getStatusPillStyle(activeGalleryUnit.status) : getStatusPillStyle("active");

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="my-units" />

      {/* Full-Bleed Architectural Unit Showcase (Edge-to-Edge Image) */}
      {!rentalsLoading && activeGalleryUnit ? (
        <section
          aria-label={t("my_units.title", "My Units")}
          className="relative w-full overflow-hidden border-b border-zinc-800 bg-[#09090B] text-white"
        >
          {/* Full-bleed edge-to-edge hero image */}
          <img
            src={activeGalleryUnit.imageSrc}
            alt={`${activeGalleryUnit.unitCode} - ${activeGalleryUnit.facilityName}`}
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-75 transition-opacity duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/65 to-[#09090B]/40" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/90 via-[#09090B]/45 to-transparent" />

          <div className="relative mx-auto flex min-h-[340px] max-w-[1280px] flex-col justify-between gap-6 px-4 py-6 sm:min-h-[390px] lg:px-6 lg:py-8">
            {/* Top Bar over Hero: Breadcrumb / Status / Multi-unit Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-white/20 bg-black/50 px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-100 backdrop-blur-md">
                  {activeGalleryUnit.unitTypeCode}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-[11px] font-bold backdrop-blur-md ${activeStatusStyle.badge}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${activeStatusStyle.dot}`} />
                  {activeGalleryUnit.statusLabel}
                </span>
                {activeGalleryUnit.daysLeft !== null &&
                  activeGalleryUnit.status !== "terminated" &&
                  activeGalleryUnit.status !== "move_out" && (
                    <span className="inline-flex items-center gap-1 rounded-sm border border-white/15 bg-black/45 px-2.5 py-1 font-mono text-[11px] font-semibold text-zinc-200 tabular-nums backdrop-blur-md">
                      <span className="material-symbols-outlined text-[14px] text-[#60A5FA]" aria-hidden="true">
                        schedule
                      </span>
                      {activeGalleryUnit.daysLeft > 0
                        ? label(`Còn ${activeGalleryUnit.daysLeft} ngày`, `${activeGalleryUnit.daysLeft}d left`)
                        : label("Đã đến hạn", "Due now")}
                    </span>
                  )}
              </div>

              <div className="flex items-center gap-2">
                {filteredUnits.length > 1 && (
                  <div className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/55 p-1 backdrop-blur-md">
                    <button
                      type="button"
                      onClick={() => handleStepUnit(-1)}
                      aria-label={label("Ô kho trước", "Previous unit")}
                      className="inline-flex h-8 w-8 items-center justify-center rounded text-zinc-200 hover:bg-white/15 transition cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                    </button>
                    <span className="px-2 font-mono text-xs font-bold tabular-nums text-zinc-100">
                      {activeUnitIndex + 1} / {filteredUnits.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleStepUnit(1)}
                      aria-label={label("Ô kho tiếp theo", "Next unit")}
                      className="inline-flex h-8 w-8 items-center justify-center rounded text-zinc-200 hover:bg-white/15 transition cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => navigate("/units")}
                  className="inline-flex min-h-[38px] items-center gap-1.5 bastion-chamfer-sm bg-[#2563EB] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#3B82F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add_circle</span>
                  {t("my_units.rent_btn", "Rent Unit")}
                </button>
              </div>
            </div>

            {/* Bottom Hero Content: Monumental Unit Title + Smart Action Dock */}
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#60A5FA]">
                  {t("my_units.title", "My Units")} • {activeGalleryUnit.contractDate}
                </p>
                <h1 className="font-display text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
                  {activeGalleryUnit.unitCode?.startsWith("#")
                    ? activeGalleryUnit.unitCode
                    : `${t("common.unit", "Ô kho")} ${activeGalleryUnit.unitCode}`}
                </h1>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-zinc-200">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-[#60A5FA]" aria-hidden="true">
                      location_on
                    </span>
                    {activeGalleryUnit.facilityName}
                  </span>
                  <span className="text-zinc-500">•</span>
                  <span className="font-mono text-zinc-200 tabular-nums">{activeGalleryUnit.contractLeft}</span>
                </div>
              </div>

              {/* Smart Quick Action Dock */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate(`/storage-pass?agreementId=${activeGalleryUnit.agreementId}`)}
                  className="inline-flex min-h-[42px] items-center gap-2 bastion-chamfer-sm bg-white px-4 py-2.5 text-xs font-extrabold text-[#09090B] transition hover:bg-[#EFF6FF] hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">qr_code_2</span>
                  {t("my_units.storage_pass", "Storage Pass")}
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/access-control")}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-md border border-white/25 bg-black/50 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:border-[#60A5FA] hover:bg-black/75 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px] text-[#60A5FA]" aria-hidden="true">dialpad</span>
                  {label("Mã PIN mở kho", "Keypad PIN")}
                </button>

                {activeGalleryUnit.status !== "terminated" &&
                  activeGalleryUnit.status !== "move_out" &&
                  activeGalleryUnit.endDate &&
                  activeGalleryUnit.daysLeft !== null &&
                  activeGalleryUnit.daysLeft <= 7 && (
                    <button
                      type="button"
                      onClick={() => setRenewalUnit(activeGalleryUnit)}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-zinc-950 transition hover:bg-amber-400 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">autorenew</span>
                      {t("my_units.renew", "Renew")}
                    </button>
                  )}

                {activeGalleryUnit.status === "overdue" &&
                  activeGalleryUnit.endDate &&
                  activeGalleryUnit.daysLeft !== null &&
                  activeGalleryUnit.daysLeft > 7 && (
                    <button
                      type="button"
                      onClick={() => navigate("/billing")}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md bg-red-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-red-500 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">receipt_long</span>
                      {t("billing.pay_monthly_invoice", "Thanh toán hóa đơn tháng")}
                    </button>
                  )}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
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
              <p className="mt-1.5 text-xs sm:text-sm text-zinc-300">
                {t("my_units.subtitle", "Manage active rental contracts and unit access")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/units")}
              className="inline-flex min-h-[40px] items-center gap-2 bastion-chamfer-sm bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#3B82F6] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add_circle</span>
              {t("my_units.rent_btn", "Rent Unit")}
            </button>
          </div>
        </section>
      )}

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
              className="min-h-[40px] bastion-chamfer-sm bg-[#18181B] px-4 py-1.5 font-bold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition cursor-pointer"
            >
              {t("auth.sign_in", "Sign In")}
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            <span className="material-symbols-outlined text-[18px]">error</span>
            {errorMessage}
          </div>
        )}

        {/* Filter & Fleet Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D7DF] bg-white px-4 py-3 dark:border-zinc-800 dark:bg-[#121216]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="material-symbols-outlined text-[19px] text-[#2563EB] dark:text-[#3B82F6]" aria-hidden="true">
              inventory_2
            </span>
            <h2 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
              {t("my_units.active_contracts", "Active Rentals")}
            </h2>
            <span className="rounded-sm bg-[#F4F5F8] px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-700 tabular-nums dark:bg-[#18181B] dark:text-zinc-300">
              {summaryCounts.activeCount} {label("đang dùng", "active")}
            </span>
          </div>

          <div className="inline-flex flex-wrap gap-1 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-1 dark:border-zinc-800 dark:bg-[#18181B]">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                  activeTab === tab.id
                    ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                    : "border-transparent text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Multi-Unit Fleet Selector Strip (when customer has > 1 unit) */}
        {!rentalsLoading && filteredUnits.length > 1 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredUnits.map((unit) => {
              const selected = String(unit.id) === String(activeGalleryUnit?.id);
              const pill = getStatusPillStyle(unit.status);
              return (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => setSelectedGalleryUnitId(unit.id)}
                  aria-pressed={selected}
                  className={`group flex items-center gap-3 rounded-lg border-2 bg-white p-2.5 text-left transition dark:bg-[#121216] cursor-pointer ${
                    selected
                      ? "border-[#2563EB] shadow-sm dark:border-[#3B82F6]"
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
                      <span className="font-mono text-xs font-extrabold text-zinc-950 dark:text-white truncate tabular-nums">
                        {unit.unitCode?.startsWith("#") ? unit.unitCode : `${t("common.unit", "Ô kho")} ${unit.unitCode}`}
                      </span>
                      <span className={`shrink-0 rounded-sm border px-1.5 py-0.5 text-[10px] font-bold ${pill.lightBadge}`}>
                        {unit.statusLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-zinc-600 dark:text-zinc-400">{unit.facilityName}</p>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-zinc-500 dark:text-zinc-500 tabular-nums">
                      {unit.contractDate}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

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
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              {/* Left Column (7 cols): Unit Specifications, Status Notices & Documents */}
              <div className="lg:col-span-7 space-y-5">
                <article className="rounded-lg border border-[#D4D7DF] bg-white p-5 dark:border-zinc-800 dark:bg-[#121216] space-y-4">
                  <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] pb-3.5 dark:border-zinc-800">
                    <div>
                      <h3 className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
                        {label("Chi tiết hợp đồng & ô kho", "Contract & Unit Specifications")}
                      </h3>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        {activeGalleryUnit.facilityName} •{" "}
                        <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums">
                          {activeGalleryUnit.contractDate}
                        </span>
                      </p>
                    </div>
                    <span className={`rounded-sm border px-2 py-0.5 text-[11px] font-bold ${activeStatusStyle.lightBadge}`}>
                      {activeGalleryUnit.statusLabel}
                    </span>
                  </header>

                  <UnitInformation rental={activeGalleryUnit.rawRental} />

                  {/* Quick Document & Support Actions */}
                  <footer className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2 border-t border-[#E4E6EC] dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => handleOpenHandover(activeGalleryUnit)}
                      data-testid="btn-view-handover"
                      className="flex items-center justify-between gap-3 rounded-md border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 text-left transition hover:bg-indigo-100/80 dark:border-indigo-900/60 dark:bg-indigo-950/35 dark:hover:bg-indigo-950/60 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="material-symbols-outlined text-[19px] text-indigo-600 dark:text-indigo-400" aria-hidden="true">
                          description
                        </span>
                        <div>
                          <div className="text-xs font-bold text-indigo-950 dark:text-indigo-200">
                            {t("customer.view_handover", "Biên bản bàn giao")}
                          </div>
                          <div className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80">
                            {label("Xem hồ sơ kiểm tra thực tế", "Inspect handover record")}
                          </div>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[16px] text-indigo-500" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        navigate("/support", {
                          state: { agreementId: activeGalleryUnit.agreementId, unitCode: activeGalleryUnit.unitCode },
                        })
                      }
                      className="flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-left transition hover:bg-red-100/80 dark:border-red-900/60 dark:bg-red-950/30 dark:hover:bg-red-950/55 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="material-symbols-outlined text-[19px] text-red-600 dark:text-red-400" aria-hidden="true">
                          report_problem
                        </span>
                        <div>
                          <div className="text-xs font-bold text-red-950 dark:text-red-200">
                            {t("my_units.report_issue", "Report Issue")}
                          </div>
                          <div className="text-[11px] text-red-700/80 dark:text-red-300/80">
                            {label("Gửi yêu cầu hỗ trợ kỹ thuật", "Open a support ticket")}
                          </div>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[16px] text-red-500" aria-hidden="true">
                        arrow_forward
                      </span>
                    </button>
                  </footer>
                </article>

                {/* Contextual Financial / Liquidation Notices */}
                {activeGalleryUnit.penaltyAmount > 0 && (
                  <div className="rounded-lg border border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/35 p-5 text-xs text-red-950 dark:text-red-100 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-red-200 dark:border-red-900/60 pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="material-symbols-outlined text-[22px] text-red-600 dark:text-red-400">error</span>
                        <div>
                          <h4 className="font-display text-sm font-extrabold tracking-tight text-red-900 dark:text-red-200">
                            {t("my_units.damage_penalty_title", "Cần thanh toán phí bù đắp thiệt hại sau nghiệm thu trả kho")}
                          </h4>
                          <p className="text-[11px] text-red-700 dark:text-red-300">
                            {t("my_units.damage_penalty_subtitle", "Chi phí hư hại vượt quá tiền cọc. Đã khấu trừ 100% tiền cọc.")}
                          </p>
                        </div>
                      </div>
                      {activeGalleryUnit.penaltyInvoiceNo && (
                        <span className="rounded-sm border border-red-300 bg-white dark:border-red-800 dark:bg-[#18181B] px-2.5 py-1 font-mono text-[11px] font-bold text-red-800 tabular-nums dark:text-red-200">
                          #{activeGalleryUnit.penaltyInvoiceNo}
                        </span>
                      )}
                    </div>

                    <div className="rounded-md bg-white dark:bg-[#121216] p-4 border border-red-200 dark:border-red-900/50 space-y-2">
                      {activeGalleryUnit.latestInspectionSummary && (
                        <div className="text-xs text-zinc-700 dark:text-zinc-300">
                          <span className="font-bold text-zinc-950 dark:text-zinc-100">
                            {t("my_units.inspection_note", "Ghi chú nghiệm thu:")}{" "}
                          </span>
                          {activeGalleryUnit.latestInspectionSummary}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between pt-1 text-xs">
                        <span className="font-semibold text-zinc-600 dark:text-zinc-400">
                          {t("my_units.deficit_amount", "Số tiền bồi thường cần thanh toán:")}
                        </span>
                        <span className="font-mono text-lg font-black text-red-600 tabular-nums dark:text-red-400">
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
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 transition cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">qr_code_2</span>
                        {t("my_units.pay_penalty_vietqr", "Thanh toán ngay bằng VietQR")}
                      </button>
                    </div>
                  </div>
                )}

                {activeGalleryUnit.penaltyAmount <= 0 && activeGalleryUnit.rawStatus === "checkout_pending" && (
                  <div className="flex items-center gap-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 p-4 text-xs text-amber-900 dark:text-amber-200">
                    <span className="material-symbols-outlined text-[22px] text-amber-600 dark:text-amber-400">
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
                    <div className="flex items-center gap-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 p-4 text-xs text-emerald-900 dark:text-emerald-200">
                      <span className="material-symbols-outlined text-[22px] text-emerald-600 dark:text-emerald-400">
                        verified
                      </span>
                      <div>
                        <div className="font-display font-extrabold text-sm text-emerald-950 dark:text-emerald-100">
                          {t("my_units.completed_title", "Hợp đồng đã hoàn tất thủ tục bàn giao & thanh lý")}
                        </div>
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                          {t(
                            "my_units.completed_desc",
                            "Kho đã được bàn giao lại cho cơ sở thành công và mọi nghĩa vụ tài chính đã được quyết toán đầy đủ."
                          )}
                        </div>
                      </div>
                    </div>
                  )}
              </div>

              {/* Right Column (5 cols): Smart Tabbed Lifecycle Panel (Transfer vs Move-Out) */}
              <div className="lg:col-span-5">
                {activeGalleryUnit.penaltyAmount <= 0 &&
                activeGalleryUnit.rawStatus !== "checkout_pending" &&
                activeGalleryUnit.status !== "terminated" &&
                activeGalleryUnit.rawStatus !== "completed" ? (
                  <div className="rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216] overflow-hidden">
                    <div className="border-b border-[#E4E6EC] bg-[#F4F5F8] p-3 dark:border-zinc-800 dark:bg-[#18181B]">
                      <div className="mb-2.5 flex items-center justify-between">
                        <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                          {label("Quản lý vòng đời hợp đồng", "Contract Lifecycle")}
                        </h3>
                        <span className="font-mono text-[11px] font-bold text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {activeGalleryUnit.unitCode}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 rounded-md border border-[#D4D7DF] bg-white p-1 dark:border-zinc-700 dark:bg-[#121216]">
                        <button
                          type="button"
                          onClick={() => setLifecycleTab("transfer")}
                          className={`inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-bold transition cursor-pointer ${
                            lifecycleTab === "transfer"
                              ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                              : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">swap_horiz</span>
                          <span>{label("Chuyển ô kho", "Transfer Unit")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLifecycleTab("move_out")}
                          className={`inline-flex items-center justify-center gap-1.5 rounded px-3 py-2 text-xs font-bold transition cursor-pointer ${
                            lifecycleTab === "move_out"
                              ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                              : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">logout</span>
                          <span>{label("Trả ô kho", "Move Out")}</span>
                        </button>
                      </div>
                    </div>

                    <div className="p-4">
                      {lifecycleTab === "transfer" ? (
                        <UnitTransferRequest
                          key={activeGalleryUnit.agreementId}
                          agreementId={activeGalleryUnit.agreementId || activeGalleryUnit.id}
                          facilityId={activeGalleryUnit.facilityId}
                          currentFacilityName={activeGalleryUnit.facilityName}
                        />
                      ) : (
                        <MoveOutRequest agreementId={activeGalleryUnit.agreementId || activeGalleryUnit.id} />
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-[#D4D7DF] bg-white p-5 dark:border-zinc-800 dark:bg-[#121216] space-y-3">
                    <h3 className="font-display text-sm font-extrabold text-zinc-950 dark:text-white">
                      {label("Hỗ trợ nhanh sau hợp đồng", "Post-Contract Quick Links")}
                    </h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      {label(
                        "Bạn có thể xem lại hóa đơn, trạng thái hoàn cọc hoặc thuê thêm ô kho mới bất cứ lúc nào.",
                        "Review your billing history, deposit refund status, or reserve a new unit anytime."
                      )}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => navigate("/billing")}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-3.5 py-2 text-xs font-bold text-zinc-900 hover:bg-zinc-200 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">receipt_long</span>
                        {label("Hóa đơn & Hoàn cọc", "Billing & Refunds")}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate("/units")}
                        className="inline-flex min-h-[38px] items-center gap-1.5 bastion-chamfer-sm bg-[#18181B] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add_circle</span>
                        {t("my_units.rent_btn", "Rent Unit")}
                      </button>
                    </div>
                  </div>
                )}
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
