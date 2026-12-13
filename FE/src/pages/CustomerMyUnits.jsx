import { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import rentalService from "../api/customerRentalService";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import { BRAND_NAME } from "../constants/brand";
import { CoverflowCarousel } from "@/components/ui/coverflow-carousel";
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

export default function CustomerMyUnits() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t, translateStatus, formatDate, formatCurrency } = useLanguage();

  const [activeRentals, setActiveRentals] = useState([]);
  const [rentalsLoading, setRentalsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [facilityNameState, setFacilityNameState] = useState("");

  const [activeTab, setActiveTab] = useState("all");
  const [selectedGalleryUnitId, setSelectedGalleryUnitId] = useState(null);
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
        setHandoverError(err.status === 404
          ? t("customer.handover_pending_notice", "Chưa có biên bản được ghi nhận. Nhân viên tại cơ sở sẽ lập biên bản sau khi kiểm tra và bàn giao thực tế.")
          : err.message || t("common.error", "Error loading record"));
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
    return activeRentals.map((r) => {
      const rawStatus = (r.status || "").toLowerCase();
      const isTerminated = rawStatus === "terminated" || rawStatus === "completed" || rawStatus === "ended";
      const isMoveOut = rawStatus === "move_out_scheduled" || rawStatus === "checkout_pending";
      const isOverdue = !isTerminated && !isMoveOut && (rawStatus === "overdue" || rawStatus === "defaulted" || Boolean(r.hasOverdueDebt));
      const isExpiringSoon = !isTerminated && !isMoveOut && !isOverdue && r.endDate
        ? Math.ceil((new Date(r.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) <= 7
        : false;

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
        status,
        statusLabel,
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

  const tabs = useMemo(() => {
    const activeCount = units.filter((u) => u.status === "active" || u.status === "renew" || u.status === "overdue").length;
    const renewCount = units.filter((u) => u.status === "renew" || u.status === "overdue").length;
    const endedCount = units.filter((u) => u.status === "terminated" || u.status === "move_out").length;

    const list = [
      { id: "all", label: `${t("common.all", "Tất cả")} (${units.length})` },
      { id: "active", label: `${t("common.active", "Đang thuê")} (${activeCount})` },
    ];

    if (renewCount > 0) {
      list.push({ id: "renew", label: `${t("my_units.renew", "Gia hạn hợp đồng")} (${renewCount})` });
    }

    if (endedCount > 0) {
      list.push({ id: "ended", label: `${t("status.terminated", "Đã trả kho")} (${endedCount})` });
    }

    return list;
  }, [units, t]);

  const filteredUnits = useMemo(() => {
    if (activeTab === "all") return units;
    if (activeTab === "renew") return units.filter((u) => u.status === "renew" || u.status === "overdue");
    if (activeTab === "ended") return units.filter((u) => u.status === "terminated" || u.status === "move_out");
    return units.filter((u) => u.status === "active" || u.status === "renew" || u.status === "overdue");
  }, [units, activeTab]);

  const unitSlides = useMemo(() => {
    return filteredUnits.map((u, idx) => {
      let statusBg = "bg-indigo-600/90 border-indigo-400/40 text-white";
      let statusDot = "bg-indigo-200";
      if (u.status === "overdue") {
        statusBg = "bg-red-600/90 border-red-400/40 text-white";
        statusDot = "bg-red-200 animate-pulse";
      } else if (u.status === "renew") {
        statusBg = "bg-amber-600/90 border-amber-400/40 text-white";
        statusDot = "bg-amber-200 animate-pulse";
      } else if (u.status === "move_out") {
        statusBg = "bg-amber-600/90 border-amber-400/40 text-white";
        statusDot = "bg-amber-200";
      } else if (u.status === "terminated") {
        statusBg = "bg-zinc-800/90 border-zinc-600/50 text-zinc-100";
        statusDot = "bg-zinc-400";
      }

      const statusBadge = (
        <span className={`inline-flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[11px] font-bold backdrop-blur-md border ${statusBg}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
          {u.statusLabel}
        </span>
      );

      return {
        id: String(u.id),
        title: u.unitCode?.startsWith("#") ? u.unitCode : `${t("common.unit", "Ô kho")} ${u.unitCode}`,
        src: u.imageUrl || u.image || UNIT_CARD_IMAGES[idx % UNIT_CARD_IMAGES.length],
        alt: `${u.unitCode} - ${u.facilityName}`,
        badge: u.unitTypeCode || "STANDARD",
        statusBadge,
        meta: [
          { label: t("common.facility", "Facility"), value: u.facilityName },
          { label: t("common.agreement", "Agreement"), value: u.contractLeft },
        ],
        unitData: u,
      };
    });
  }, [filteredUnits, t]);

  const activeGalleryUnit = useMemo(() => {
    if (!filteredUnits || filteredUnits.length === 0) return null;
    return filteredUnits.find((u) => String(u.id) === String(selectedGalleryUnitId)) || filteredUnits[0];
  }, [filteredUnits, selectedGalleryUnitId]);

  const handleSelectGalleryUnit = (slide) => {
    setSelectedGalleryUnitId(slide.id);
  };

  const facilityTitle = facilityNameState || activeRentals[0]?.facilityName || BRAND_NAME;

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="my-units" />

      {/* Full-Width Obsidian Portal Header Band */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-end justify-between gap-4 px-4 py-6 lg:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
                {t("my_units.title", "My Units")}
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-zinc-700 bg-[#09090B] px-2.5 py-1 text-xs font-semibold text-zinc-200">
                <span className="material-symbols-outlined text-[14px] text-[#3B82F6]" aria-hidden="true">warehouse</span>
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
            className="inline-flex min-h-[40px] items-center gap-2 bastion-chamfer-sm bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#3B82F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#18181B] cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">add_circle</span>
            {t("my_units.rent_btn", "Rent Unit")}
          </button>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 lg:px-6">
        {user && (
          <div className="mb-4">
            <PendingRefundBankInfo />
          </div>
        )}

        {!user && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-4 text-xs font-semibold text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/15 dark:text-[#93C5FD]">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">info</span>
              <span>{t("auth.sign_in", "Sign In")}</span>
            </div>
            <button
              type="button"
              onClick={() => navigate("/login", { state: { from: { pathname: "/my-units" } } })}
              className="min-h-[40px] bastion-chamfer-sm bg-[#18181B] px-4 py-1.5 font-bold text-white hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition cursor-pointer"
            >
              {t("auth.sign_in", "Sign In")}
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            <span className="material-symbols-outlined text-[18px]">error</span>
            {errorMessage}
          </div>
        )}

        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4D7DF] pb-3.5 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-[#2563EB] dark:text-[#3B82F6]">inventory_2</span>
              <h2 className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
                {t("my_units.active_contracts", "Active Rentals")}
              </h2>
            </div>

            <div className="inline-flex flex-wrap gap-1 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-1 dark:border-zinc-800 dark:bg-[#18181B]">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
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

          {rentalsLoading ? (
            <div className="mt-6">
              <CardSkeleton count={3} />
            </div>
          ) : filteredUnits.length === 0 ? (
            <EmptyState
              className="mt-6"
              icon="warehouse"
              title={t("my_units.empty_contracts", "No active units")}
              description={t("my_units.empty_reservations", "No units found")}
              actionText={t("my_units.rent_btn", "Rent Unit")}
              onAction={() => navigate("/units")}
            />
          ) : (
            <div className="mt-6 space-y-6">
              <div className="overflow-hidden rounded-lg border border-[#D4D7DF] bg-white px-2 py-6 dark:border-zinc-800 dark:bg-[#121216] sm:px-6">
                <div className="mx-auto max-w-5xl">
                  <CoverflowCarousel
                    slides={unitSlides}
                    cardWidth="clamp(220px, 26vw, 320px)"
                    rotate={32}
                    depth={0.46}
                    gap={0.16}
                    fade={0.12}
                    showNavigation={unitSlides.length > 1}
                    showCaption={unitSlides.length > 1}
                    showPagination={unitSlides.length > 3}
                    label={t("my_units.title", "My Units")}
                    onActiveSlideChange={handleSelectGalleryUnit}
                  />
                </div>
              </div>

              {activeGalleryUnit && (
                <div className="rounded-lg border border-[#D4D7DF] bg-white p-5 dark:border-zinc-800 dark:bg-[#121216]">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E6EC] pb-4 dark:border-zinc-800">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center bastion-chamfer-sm bg-[#18181B] text-white dark:bg-[#18181B] dark:text-[#3B82F6] dark:border dark:border-zinc-700">
                        <span className="material-symbols-outlined text-[22px]">warehouse</span>
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="font-display text-lg font-extrabold tracking-tight text-zinc-950 tabular-nums dark:text-white">
                            {t("common.unit", "Unit")} <span className="font-mono">{activeGalleryUnit.unitCode}</span>
                          </h3>
                          <span
                            className={`rounded-sm border px-2 py-0.5 text-[11px] font-bold ${
                              activeGalleryUnit.status === "overdue"
                                ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800"
                                : activeGalleryUnit.status === "renew"
                                ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
                                : activeGalleryUnit.status === "terminated"
                                ? "bg-zinc-100 text-zinc-700 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700"
                                : activeGalleryUnit.status === "move_out"
                                ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
                                : "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800"
                            }`}
                          >
                            {activeGalleryUnit.statusLabel}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                          <span>{activeGalleryUnit.facilityName}</span>
                          <span className="text-zinc-300 dark:text-zinc-700">•</span>
                          <span className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">{activeGalleryUnit.contractDate}</span>
                          <span className="text-zinc-300 dark:text-zinc-700">•</span>
                          <span>{activeGalleryUnit.contractLeft}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/storage-pass?agreementId=${activeGalleryUnit.agreementId}`)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 bastion-chamfer-sm bg-[#18181B] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">qr_code_2</span>
                        {t("my_units.storage_pass", "Storage Pass")}
                      </button>

                      {activeGalleryUnit.status !== "terminated" &&
                        activeGalleryUnit.status !== "move_out" &&
                        activeGalleryUnit.endDate &&
                        Math.ceil((new Date(activeGalleryUnit.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) <= 7 && (
                        <button
                          type="button"
                          onClick={() => setRenewalUnit(activeGalleryUnit)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-3.5 py-2 text-xs font-bold text-zinc-900 transition hover:border-[#18181B] hover:bg-[#F4F5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:border-zinc-500 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">autorenew</span>
                          {t("my_units.renew", "Renew")}
                        </button>
                      )}

                      {activeGalleryUnit.status === "overdue" &&
                        activeGalleryUnit.endDate &&
                        Math.ceil((new Date(activeGalleryUnit.endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)) > 7 && (
                        <button
                          type="button"
                          onClick={() => navigate("/billing")}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-red-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">receipt_long</span>
                          {t("billing.pay_monthly_invoice", "Thanh toán hóa đơn tháng")}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleOpenHandover(activeGalleryUnit)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-950 cursor-pointer"
                        title={t("customer.view_handover", "Biên bản bàn giao")}
                        data-testid="btn-view-handover"
                      >
                        <span className="material-symbols-outlined text-[16px]">description</span>
                        {t("customer.view_handover", "Biên bản bàn giao")}
                      </button>

                      <button
                        type="button"
                        onClick={() => navigate("/support", { state: { agreementId: activeGalleryUnit.agreementId, unitCode: activeGalleryUnit.unitCode } })}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70 cursor-pointer"
                        title={t("my_units.report_issue", "Report Issue")}
                      >
                        <span className="material-symbols-outlined text-[16px]">report_problem</span>
                        {t("my_units.report_issue", "Report Issue")}
                      </button>
                    </div>
                  </div>

                  <UnitInformation rental={activeGalleryUnit.rawRental} className="mt-4" />

                  {activeGalleryUnit.penaltyAmount > 0 ? (
                    <div className="mt-4 rounded-lg border border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/35 p-5 text-xs text-red-950 dark:text-red-100 space-y-3.5">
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
                            <span className="font-bold text-zinc-950 dark:text-zinc-100">{t("my_units.inspection_note", "Ghi chú nghiệm thu:")} </span>
                            {activeGalleryUnit.latestInspectionSummary}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center justify-between pt-1 text-xs">
                          <span className="font-semibold text-zinc-600 dark:text-zinc-400">
                            {t("my_units.deficit_amount", "Số tiền bồi thường cần thanh toán:")}
                          </span>
                          <span className="font-mono text-lg font-black text-red-600 tabular-nums dark:text-red-400">
                            {formatCurrency ? formatCurrency(activeGalleryUnit.penaltyAmount) : `${activeGalleryUnit.penaltyAmount.toLocaleString("vi-VN")} VND`}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <p className="text-[11px] text-red-800 dark:text-red-300 max-w-lg">
                          {t("my_units.penalty_settle_notice", "Vui lòng quét mã VietQR để thanh toán hóa đơn phạt này. Hợp đồng sẽ tự động chuyển sang trạng thái Hoàn tất thanh lý ngay khi nhận được thanh toán.")}
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate("/checkout", { state: { invoiceId: activeGalleryUnit.penaltyInvoiceId } })}
                          className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">qr_code_2</span>
                          {t("my_units.pay_penalty_vietqr", "Thanh toán ngay bằng VietQR")}
                        </button>
                      </div>
                    </div>
                  ) : activeGalleryUnit.rawStatus === "checkout_pending" ? (
                    <div className="mt-4 flex items-center gap-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 p-4 text-xs text-amber-900 dark:text-amber-200">
                      <span className="material-symbols-outlined text-[22px] text-amber-600 dark:text-amber-400">hourglass_top</span>
                      <div className="flex-1">
                        <div className="font-display font-extrabold text-sm text-amber-950 dark:text-amber-100">
                          {t("my_units.checkout_pending_title", "Đang xử lý thủ tục hoàn trả kho & đối soát cọc")}
                        </div>
                        <div className="text-[11px] text-amber-800 dark:text-amber-300 mt-1">
                          {t("my_units.checkout_pending_desc", "Nhân viên cơ sở đã hoàn tất biên bản nghiệm thu trả kho. Lệnh hoàn cọc đang được xử lý chuyển khoản hoặc nhận tiền mặt tại quầy lễ tân theo thông tin quý khách đã đăng ký.")}
                        </div>
                      </div>
                    </div>
                  ) : activeGalleryUnit.status === "terminated" || activeGalleryUnit.rawStatus === "completed" ? (
                    <div className="mt-4 flex items-center gap-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 p-4 text-xs text-emerald-900 dark:text-emerald-200">
                      <span className="material-symbols-outlined text-[22px] text-emerald-600 dark:text-emerald-400">verified</span>
                      <div>
                        <div className="font-display font-extrabold text-sm text-emerald-950 dark:text-emerald-100">
                          {t("my_units.completed_title", "Hợp đồng đã hoàn tất thủ tục bàn giao & thanh lý")}
                        </div>
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                          {t("my_units.completed_desc", "Kho đã được bàn giao lại cho cơ sở thành công và mọi nghĩa vụ tài chính đã được quyết toán đầy đủ.")}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-5">
                      <h4 className="font-display text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-3">
                        {t("common.actions", "Thao tác")}
                      </h4>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                        <div className="rounded-lg bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 p-4">
                          <MoveOutRequest agreementId={activeGalleryUnit.agreementId || activeGalleryUnit.id} />
                        </div>
                        <div className="rounded-lg bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 p-4">
                          <UnitTransferRequest
                            key={activeGalleryUnit.agreementId}
                            agreementId={activeGalleryUnit.agreementId || activeGalleryUnit.id}
                            facilityId={activeGalleryUnit.facilityId}
                            currentFacilityName={activeGalleryUnit.facilityName}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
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
