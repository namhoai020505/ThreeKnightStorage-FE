import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  LogIn,
  RefreshCw,
  Search,
  ShieldCheck,
  Tag,
  Ticket,
  Users,
  X,
} from "lucide-react";
import catalogApi from "../services/api/catalogApi";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import {
  filterCustomerVouchers,
  formatVoucherBadgeValue,
  formatVoucherDiscountSummary,
  getVoucherBucket,
  savePendingVoucherCode,
} from "../utils/voucherUtils";

function getBucketMeta(bucket, t) {
  switch (bucket) {
    case "eligible":
      return {
        label: t("vouchers.status_eligible", "Sẵn sàng áp dụng"),
        pillClass:
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300",
        dotClass: "bg-emerald-500",
        usable: true,
      };
    case "expiring_soon":
      return {
        label: t("vouchers.status_expiring", "Sắp hết hạn"),
        pillClass:
          "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300",
        dotClass: "bg-amber-500",
        usable: true,
      };
    case "upcoming":
      return {
        label: t("vouchers.status_upcoming", "Sắp diễn ra"),
        pillClass:
          "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800/70 dark:bg-blue-950/60 dark:text-blue-300",
        dotClass: "bg-blue-500",
        usable: false,
      };
    case "expired":
      return {
        label: t("vouchers.status_expired", "Đã hết hạn"),
        pillClass:
          "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400",
        dotClass: "bg-zinc-400",
        usable: false,
      };
    case "exhausted":
      return {
        label: t("vouchers.status_exhausted", "Đã hết lượt"),
        pillClass:
          "border-red-200 bg-red-50 text-red-700 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300",
        dotClass: "bg-red-500",
        usable: false,
      };
    default:
      return {
        label: t("vouchers.status_ineligible", "Chưa đủ điều kiện"),
        pillClass:
          "border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300",
        dotClass: "bg-zinc-500",
        usable: false,
      };
  }
}

function getDiscountTypeLabel(discountType, t) {
  const type = String(discountType || "").toLowerCase();
  if (type === "percentage") return t("vouchers.type_percentage", "Giảm theo %");
  if (type === "free_days") return t("vouchers.type_free_days", "Tặng ngày thuê");
  return t("vouchers.type_fixed", "Giảm tiền mặt");
}

function VoucherCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-lg border border-[#D4D7DF] bg-white sm:flex-row dark:border-zinc-800 dark:bg-[#121216]"
    >
      <div className="h-28 w-full animate-pulse bg-zinc-900 sm:h-auto sm:w-40" />
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="h-5 w-48 animate-pulse rounded-sm bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-9 w-full animate-pulse rounded-md bg-zinc-100 dark:bg-zinc-800/80" />
        <div className="h-4 w-64 animate-pulse rounded-sm bg-zinc-100 dark:bg-zinc-800/70" />
        <div className="mt-auto flex justify-end gap-2 border-t border-[#E4E6EC] pt-3 dark:border-zinc-800">
          <div className="h-9 w-36 animate-pulse rounded-md bg-zinc-200 dark:bg-zinc-800" />
        </div>
      </div>
    </div>
  );
}

export default function CustomerVouchersPage() {
  const { user } = useAuth();
  const { t, lang, formatDate } = useLanguage();
  const isVi = lang === "vi";
  const navigate = useNavigate();

  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterTab, setFilterTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedCode, setCopiedCode] = useState("");

  const loadVouchers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const list = await catalogApi.getAvailablePromotions({ includeAll: true });
      setVouchers(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(err?.message || t("vouchers.load_error", "Không thể tải danh sách mã giảm giá. Vui lòng thử lại."));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadVouchers();
  }, [loadVouchers, user?.id]);

  const metrics = useMemo(() => {
    const now = new Date();
    let eligible = 0;
    let expiringSoon = 0;
    let unavailable = 0;

    for (const promo of vouchers) {
      const bucket = getVoucherBucket(promo, now);
      if (bucket === "eligible") {
        eligible += 1;
      } else if (bucket === "expiring_soon") {
        eligible += 1;
        expiringSoon += 1;
      } else {
        unavailable += 1;
      }
    }

    return {
      total: vouchers.length,
      eligible,
      expiringSoon,
      unavailable,
    };
  }, [vouchers]);

  const filteredVouchers = useMemo(
    () => filterCustomerVouchers(vouchers, filterTab, searchQuery),
    [vouchers, filterTab, searchQuery]
  );

  const handleCopyCode = async (code) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? "" : prev));
      }, 2000);
    } catch {
      // Fallback for non-HTTPS / restricted clipboard contexts
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(""), 2000);
    }
  };

  const handleUseForBooking = (code) => {
    savePendingVoucherCode(code);
    navigate(`/units?promo=${encodeURIComponent(code)}`);
  };

  const tabs = [
    { id: "all", label: t("vouchers.tab_all", "Tất cả"), count: metrics.total },
    { id: "eligible", label: t("vouchers.tab_eligible", "Có thể dùng"), count: metrics.eligible },
    { id: "expiring_soon", label: t("vouchers.tab_expiring", "Sắp hết hạn"), count: metrics.expiringSoon },
    { id: "unavailable", label: t("vouchers.tab_unavailable", "Chưa khả dụng / Hết lượt"), count: metrics.unavailable },
  ];

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="vouchers" />

      {/* Full-Width Obsidian Header Band */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-7 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
                {t("vouchers.page_title", "Kho mã giảm giá & Ưu đãi")}
              </h1>

              {!error && (
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-zinc-700 bg-[#09090B] px-2.5 py-1 font-mono text-xs font-bold text-zinc-100 tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                  {loading
                    ? t("common.loading", "Đang tải...")
                    : `${metrics.eligible} ${t("vouchers.ready_count", "mã sẵn sàng")}`}
                </span>
              )}
            </div>

            <p className="mt-1.5 max-w-2xl text-sm text-zinc-300">
              {t(
                "vouchers.page_subtitle",
                "Theo dõi các chương trình khuyến mãi đang áp dụng, kiểm tra điều kiện và chọn nhanh mã khi thuê hoặc gia hạn ô kho."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadVouchers}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-zinc-700 bg-[#09090B] px-3.5 text-xs font-semibold text-zinc-100 transition-colors hover:border-[#3B82F6] hover:bg-zinc-900 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-[#60A5FA] ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>{t("vouchers.refresh", "Làm mới")}</span>
            </button>

            <Link
              to="/units"
              className="inline-flex h-9 items-center gap-1.5 bastion-chamfer-sm bg-[#2563EB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#3B82F6]"
            >
              <span>{t("vouchers.rent_now", "Thuê ô kho ngay")}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        {/* 3-Column KPI Strip */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Voucher summary metrics">
          <div className="flex items-center justify-between rounded-lg border border-[#D4D7DF] bg-white px-4 py-3.5 dark:border-zinc-800 dark:bg-[#121216]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t("vouchers.kpi_total", "Tổng chương trình ưu đãi")}
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-zinc-950 tabular-nums dark:text-white">
                {loading ? "—" : metrics.total}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-[#D4D7DF] bg-[#F4F5F8] text-zinc-700 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200">
              <Ticket className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[#D4D7DF] bg-white px-4 py-3.5 dark:border-zinc-800 dark:bg-[#121216]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t("vouchers.kpi_eligible", "Có thể áp dụng ngay")}
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-emerald-700 tabular-nums dark:text-emerald-400">
                {loading ? "—" : metrics.eligible}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[#D4D7DF] bg-white px-4 py-3.5 dark:border-zinc-800 dark:bg-[#121216]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t("vouchers.kpi_expiring", "Sắp hết hạn (≤ 7 ngày)")}
              </p>
              <p className="mt-1 font-mono text-2xl font-black text-amber-700 tabular-nums dark:text-amber-400">
                {loading ? "—" : metrics.expiringSoon}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-400">
              <Clock className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
        </section>

        {/* Guest Personalization Notice */}
        {!user && (
          <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A8A] sm:flex-row sm:items-center dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/12 dark:text-[#BFDBFE]">
            <div className="flex items-center gap-2.5">
              <Info className="h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
              <span>
                {t(
                  "vouchers.guest_hint",
                  "Đăng nhập tài khoản để xem chính xác số lượt sử dụng còn lại và các mã ưu đãi dành riêng cho bạn."
                )}
              </span>
            </div>
            <Link
              to="/login"
              state={{ from: { pathname: "/vouchers" } }}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-[#18181B] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("vouchers.sign_in_cta", "Đăng nhập ngay")}</span>
            </Link>
          </div>
        )}

        {/* Filter Tabs & Search Rail */}
        <section className="space-y-3 rounded-lg border border-[#D4D7DF] bg-white p-4 dark:border-zinc-800 dark:bg-[#121216]">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filter vouchers">
              {tabs.map((tab) => {
                const isSelected = filterTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setFilterTab(tab.id)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB] dark:text-white"
                        : "border-[#D4D7DF] bg-[#F4F5F8] text-zinc-700 hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:border-zinc-700 dark:hover:text-white"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-xs px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                        isSelected
                          ? "bg-white/15 text-white"
                          : "bg-white text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-80">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(
                  "vouchers.search_placeholder",
                  "Tìm theo mã (VD: SUMMER20), tên ưu đãi hoặc điều kiện..."
                )}
                className="h-9 w-full rounded-md border border-[#D4D7DF] bg-[#F4F5F8] pl-9 pr-8 text-xs font-medium text-zinc-950 placeholder:text-zinc-500 transition-colors focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-100 dark:placeholder:text-zinc-400 dark:focus:border-[#3B82F6] dark:focus:bg-[#121216]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label={t("vouchers.clear_voucher", "Bỏ chọn")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-800 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Error Recovery */}
        {error && (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3.5 text-xs text-red-800 sm:flex-row sm:items-center dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200"
          >
            <div className="flex items-center gap-2.5 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadVouchers}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-[#18181B] px-3 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-zinc-100 dark:text-zinc-950 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("vouchers.refresh", "Làm mới")}</span>
            </button>
          </div>
        )}

        {/* Voucher Grid */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {Array.from({ length: 4 }).map((_, idx) => (
              <VoucherCardSkeleton key={idx} />
            ))}
          </div>
        ) : !error && filteredVouchers.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#B9BECB] bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-[#121216]">
            <div className="flex h-12 w-12 items-center justify-center bastion-chamfer-sm bg-[#18181B] text-[#F4F4F5] dark:bg-[#27272A] dark:text-[#3B82F6]">
              <Tag className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-base font-bold text-zinc-950 dark:text-white">
              {t("vouchers.empty_title", "Chưa tìm thấy mã giảm giá phù hợp")}
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {t(
                "vouchers.empty_desc",
                "Thử xóa từ khóa tìm kiếm, đổi bộ lọc hoặc quay lại sau khi có chương trình ưu đãi mới."
              )}
            </p>
            {(filterTab !== "all" || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setFilterTab("all");
                  setSearchQuery("");
                }}
                className="mt-5 inline-flex h-9 items-center gap-1.5 bastion-chamfer-sm bg-[#18181B] px-4 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("vouchers.reset_filter", "Xem tất cả ưu đãi")}</span>
              </button>
            )}
          </div>
        ) : !error ? (
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-label="Available vouchers list">
            {filteredVouchers.map((promo) => {
              const bucket = getVoucherBucket(promo);
              const meta = getBucketMeta(bucket, t);
              const badgeVal = formatVoucherBadgeValue(promo, isVi);
              const summary = formatVoucherDiscountSummary(promo, isVi);
              const isCopied = copiedCode === promo.code;

              const globalQuotaText =
                promo.usageLimit != null
                  ? `${Math.max(0, promo.remainingUses ?? 0)}/${promo.usageLimit} ${t("vouchers.remaining_suffix", "lượt còn lại")}`
                  : t("vouchers.unlimited", "Không giới hạn");

              const personalQuotaText =
                promo.perCustomerLimit != null
                  ? user
                    ? `${Math.max(0, promo.customerRemainingUses ?? 0)}/${promo.perCustomerLimit} ${t("vouchers.remaining_suffix", "lượt còn lại")}`
                    : `${promo.perCustomerLimit} ${isVi ? "lượt / khách" : "uses / customer"}`
                  : t("vouchers.unlimited", "Không giới hạn");

              return (
                <article
                  key={promo.promotionId ?? promo.code}
                  className={`flex flex-col overflow-hidden rounded-lg border bg-white transition-colors sm:flex-row dark:bg-[#121216] ${
                    meta.usable
                      ? "border-[#D4D7DF] hover:border-[#18181B] dark:border-zinc-800 dark:hover:border-[#3B82F6]"
                      : "border-[#E4E6EC] opacity-85 dark:border-zinc-800/80"
                  }`}
                >
                  {/* Left Architectural Ticket Stub */}
                  <div className="flex shrink-0 flex-row items-center justify-between gap-3 border-b border-dashed border-zinc-700 bg-[#18181B] p-4 text-white sm:w-40 sm:flex-col sm:justify-center sm:border-b-0 sm:border-r sm:text-center dark:bg-[#09090B]">
                    <div>
                      <div className="font-mono text-2xl font-black tracking-tight text-white tabular-nums sm:text-3xl">
                        {badgeVal}
                      </div>
                      <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        {getDiscountTypeLabel(promo.discountType, t)}
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-[10px] font-bold ${meta.pillClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} aria-hidden="true" />
                      {meta.label}
                    </span>
                  </div>

                  {/* Right Voucher Details */}
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-white">
                          {promo.name}
                        </h2>
                        <p className="mt-0.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">
                          {summary}
                        </p>
                      </div>
                    </div>

                    {promo.description && (
                      <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {promo.description}
                      </p>
                    )}

                    {/* Prominent Monospace Code Box + Copy Button */}
                    <div className="mt-3 flex items-center justify-between gap-2 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-3 py-2 dark:border-zinc-700 dark:bg-[#18181B]">
                      <div className="flex min-w-0 items-center gap-2">
                        <Tag className="h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
                        <span className="truncate font-mono text-sm font-black tracking-wider text-zinc-950 select-all dark:text-white">
                          {promo.code}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(promo.code)}
                        className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-sm border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                          isCopied
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "border-[#D4D7DF] bg-white text-zinc-800 hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-200 dark:hover:bg-zinc-800"
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="h-3 w-3" aria-hidden="true" />
                            <span>{t("common.copied", "Đã sao chép")}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>{t("common.copy", "Sao chép")}</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Validity & Quotas */}
                    <div className="mt-3 grid grid-cols-1 gap-1.5 text-[11px] text-zinc-600 sm:grid-cols-2 dark:text-zinc-400">
                      <div className="flex items-center gap-1.5">
                        <CalendarClock className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
                        <span className="truncate tabular-nums">
                          <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                            {t("vouchers.validity", "Hiệu lực")}:
                          </strong>{" "}
                          {promo.validFrom ? formatDate(promo.validFrom) : "—"} →{" "}
                          {promo.validTo ? formatDate(promo.validTo) : "—"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
                        <span className="truncate tabular-nums">
                          <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                            {t("vouchers.personal_quota", "Lượt của bạn")}:
                          </strong>{" "}
                          {personalQuotaText}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 sm:col-span-2">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500" aria-hidden="true" />
                        <span className="truncate tabular-nums">
                          <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                            {t("vouchers.global_quota", "Lượt toàn hệ thống")}:
                          </strong>{" "}
                          {globalQuotaText}
                          {user && promo.customerUsedCount > 0 && (
                            <span className="ml-1.5 text-zinc-500 dark:text-zinc-400">
                              ({t("vouchers.used_prefix", "Đã dùng")}: {promo.customerUsedCount})
                            </span>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Eligibility Rules Chips */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {Array.isArray(promo.rules) && promo.rules.length > 0 ? (
                        promo.rules.map((rule, rIdx) => (
                          <span
                            key={`${promo.code}-rule-${rIdx}`}
                            className="inline-flex items-center rounded-xs border border-[#D4D7DF] bg-[#F4F5F8] px-2 py-0.5 text-[10px] font-medium text-zinc-700 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-300"
                          >
                            {rule.displayLabel || `${rule.ruleType}: ${rule.ruleValue}`}
                          </span>
                        ))
                      ) : (
                        <span className="inline-flex items-center rounded-xs border border-[#E4E6EC] bg-[#F4F5F8] px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-400">
                          {t("vouchers.no_extra_conditions", "Áp dụng chung cho tất cả cơ sở & loại ô kho")}
                        </span>
                      )}
                    </div>

                    {/* Ineligible Reason Alert */}
                    {!meta.usable && promo.ineligibleReason && (
                      <div className="mt-3 flex items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{promo.ineligibleReason}</span>
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="mt-auto flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E6EC] pt-3.5 dark:border-zinc-800">
                      {user && meta.usable && (
                        <Link
                          to="/my-units"
                          className="inline-flex h-8 items-center justify-center rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-semibold text-zinc-700 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          {t("vouchers.go_my_units", "Dùng khi gia hạn")}
                        </Link>
                      )}

                      <button
                        type="button"
                        disabled={!meta.usable}
                        onClick={() => handleUseForBooking(promo.code)}
                        className="inline-flex h-8 items-center justify-center gap-1.5 bastion-chamfer-sm bg-[#18181B] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                      >
                        <span>{t("vouchers.use_for_booking", "Thuê kho & Áp mã này")}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        ) : null}
      </main>

      <Footer />
    </div>
  );
}
