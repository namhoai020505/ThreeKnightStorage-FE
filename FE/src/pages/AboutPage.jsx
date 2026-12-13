import { useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock,
  KeyRound,
  MapPin,
  Package,
  QrCode,
  Ruler,
  ScanLine,
  ShieldCheck,
  Snowflake,
  Thermometer,
  Users,
} from "lucide-react";
import { useHome } from "../hooks/useHome";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";

// Proportional footprint preview dimensions for the geometric Size Guide visualizer.
const SIZE_VISUAL_SCALE = {
  mini: { wPct: 26, hPct: 26, grid: "1.0m × 1.0m" },
  small: { wPct: 44, hPct: 38, grid: "1.5m × 2.0m" },
  medium: { wPct: 60, hPct: 52, grid: "2.0m × 3.0m" },
  large: { wPct: 76, hPct: 68, grid: "2.5m × 4.0m" },
  xlarge: { wPct: 92, hPct: 86, grid: "4.0m × 4.0m" },
};

export default function AboutPage() {
  const { lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const { hash } = useLocation();

  useEffect(() => {
    if (hash === "#size-guide") {
      const target = document.getElementById("size-guide");
      if (target) {
        requestAnimationFrame(() => {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    }
  }, [hash]);

  const {
    activeSizeTab,
    setActiveSizeTab,
    locations,
    allUnits,
    filteredFacilities,
    sizeGuideTabs,
    loading,
  } = useHome();

  const activeSizeGuide = useMemo(
    () =>
      sizeGuideTabs.find((tab) => tab.id === activeSizeTab) ||
      sizeGuideTabs[1] ||
      sizeGuideTabs[0],
    [sizeGuideTabs, activeSizeTab]
  );

  // Real API-derived metrics for the Hero Hardware Access Console
  const liveHeroSummary = useMemo(() => {
    const branchCount = Math.max(0, locations.length - 1);
    const minRate = allUnits.reduce((min, u) => {
      if (!u.rentPrice || u.rentPrice <= 0) return min;
      return min == null || u.rentPrice < min ? u.rentPrice : min;
    }, null);
    return {
      unitCount: allUnits.length,
      branchCount,
      minRate,
    };
  }, [allUnits, locations]);

  const scrollToSizeGuide = () => {
    const target = document.getElementById("size-guide");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const moveInSteps = useMemo(
    () => [
      {
        num: "1",
        Icon: QrCode,
        title: isVi ? "Đặt online, xác minh CCCD & VietQR" : "Book Online, Verify ID & Pay VietQR",
        desc: isVi
          ? "Chọn ô kho trống trực tuyến 100%, xác nhận SĐT/CCCD và thanh toán tức thì qua VietQR — không cần ra quầy."
          : "Pick an available unit 100% online, confirm phone & CCCD identity, and pay instantly via VietQR with zero counter visit.",
      },
      {
        num: "2",
        Icon: ScanLine,
        title: isVi ? "Check-in QR Gate Pass tại cơ sở" : "On-Site QR Gate Pass Check-In",
        desc: isVi
          ? "Xuất trình mã QR Gate Pass khi đến kho, nhân viên xác thực và hoàn tất biên bản bàn giao minh bạch."
          : "Present your QR Gate Pass on arrival so facility staff can verify your reservation and record the handover report.",
      },
      {
        num: "3",
        Icon: KeyRound,
        title: isVi ? "Mở khóa mã PIN 6 số chủ động 24/7" : "Unlock 24/7 with Personal 6-Digit PIN",
        desc: isVi
          ? "Ra vào ô kho bất cứ lúc nào bằng mã PIN cá nhân, dễ dàng đổi mã hoặc cấp quyền cho người thân và nhân viên."
          : "Access your unit anytime with your private 6-digit keypad PIN, rotate codes, or authorize family and team members.",
      },
    ],
    [isVi]
  );

  const visualScale = SIZE_VISUAL_SCALE[activeSizeGuide?.id] || SIZE_VISUAL_SCALE.small;

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="about" />

      <main className="flex-1">
        {/* ================================================================
            SECTION 1: FULL-BLEED OBSIDIAN MONOLITH HERO (THREE KNIGHT)
            ================================================================ */}
        <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-12 lg:gap-12 lg:py-20">
            {/* Left Column (7 cols): Architectural Statement + Chamfered CTAs */}
            <div className="lg:col-span-7">
              <h1 className="font-display text-3xl font-black tracking-[-0.03em] leading-[1.08] text-white sm:text-4xl lg:text-[3.1rem]">
                {isVi
                  ? "Three Knight — Thuê ô kho tự quản số hóa 100%, mở khóa PIN 24/7."
                  : "Three Knight — 100% digital self-storage, unlocked by PIN 24/7."}
              </h1>

              <p className="mt-5 max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-[15px]">
                {isVi
                  ? "Nền tảng kho tự quản hiện đại dành cho hộ gia đình và doanh nghiệp tại Việt Nam. So sánh trực diện diện tích, chế độ bảo quản và giá thuê minh bạch theo tháng — đặt kho trực tuyến hoàn toàn không cần qua quầy."
                  : "Modern self-storage engineered for urban households and SME merchants in Vietnam. Compare real dimensions, preservation tiers, and transparent monthly VND rates — reserve completely online with zero counter friction."}
              </p>

              {/* Primary & Secondary CTAs */}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to="/units"
                  className="inline-flex h-12 items-center justify-center gap-2 bastion-chamfer-sm bg-[#2563EB] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#3B82F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#18181B]"
                >
                  <span>{isVi ? "Khám phá ô kho trống" : "Browse Available Units"}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  onClick={scrollToSizeGuide}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-zinc-700 bg-[#09090B] px-5 text-sm font-semibold text-zinc-100 transition-colors hover:border-zinc-500 hover:bg-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#18181B] cursor-pointer"
                >
                  <Ruler className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                  <span>{isVi ? "Xem hướng dẫn kích thước" : "Explore Size Guide"}</span>
                </button>
              </div>

              {/* 3-Pillar Operational Commitments Strip */}
              <div className="mt-10 grid grid-cols-1 gap-3 border-t border-zinc-800 pt-6 text-xs font-medium text-zinc-300 sm:grid-cols-3">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3B82F6]" aria-hidden="true" />
                  <span>{isVi ? "Thanh toán VietQR tức thì" : "Instant VietQR Payment"}</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3B82F6]" aria-hidden="true" />
                  <span>{isVi ? "Check-in mã QR Gate Pass" : "QR Gate Pass Check-In"}</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3B82F6]" aria-hidden="true" />
                  <span>{isVi ? "Mở khóa mã PIN 6 số 24/7" : "24/7 6-Digit Personal PIN"}</span>
                </span>
              </div>
            </div>

            {/* Right Column (5 cols): Chamfered Bastion Smart-Access Console */}
            <div className="lg:col-span-5">
              <div className="bastion-chamfer-tr border border-zinc-800 bg-[#09090B] p-5 sm:p-6">
                {/* 3-Pillar Architectural Top Accent echoing BrandLogo geometry */}
                <div className="mb-5 grid grid-cols-12 gap-1.5" aria-hidden="true">
                  <div className="col-span-4 h-1 bg-zinc-700" />
                  <div className="col-span-4 h-1 bg-[#3B82F6]" />
                  <div className="col-span-4 h-1 bg-zinc-700" />
                </div>

                {/* Top Console Status Bar */}
                <div className="flex items-center justify-between gap-3 border-b border-zinc-800 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                    <span className="text-xs font-semibold text-zinc-200">
                      {isVi ? "Hệ thống đặt kho trực tuyến" : "Online Self-Service Active"}
                    </span>
                  </div>
                  <span className="rounded-xs border border-[#3B82F6]/40 bg-[#2563EB]/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#93C5FD]">
                    {isVi ? "KHÔNG CHÌA 24/7" : "24/7 KEYLESS"}
                  </span>
                </div>

                {/* Hardware-Inspired 6-Digit PIN & QR Pass Readout */}
                <div className="mt-5 rounded-md border border-zinc-800 bg-[#121216] p-4">
                  <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <KeyRound className="h-3.5 w-3.5 text-[#3B82F6]" aria-hidden="true" />
                      {isVi ? "Mã PIN mở khóa cá nhân" : "Personal Access PIN"}
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-emerald-400">
                      {isVi ? "ĐANG BẢO VỆ" : "ENCRYPTED"}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-6 gap-2" aria-hidden="true">
                    {["4", "8", "2", "9", "0", "6"].map((digit, idx) => (
                      <div
                        key={idx}
                        className="flex h-11 items-center justify-center rounded-sm border border-zinc-700 bg-[#09090B] font-mono text-sm font-bold text-white tabular-nums"
                      >
                        {idx < 2 ? digit : "•"}
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-zinc-800 pt-3 text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <QrCode className="h-3.5 w-3.5 text-zinc-300" aria-hidden="true" />
                      {isVi
                        ? "Hỗ trợ QR Gate Pass & Người ủy quyền"
                        : "QR Gate Pass & Authorized Members"}
                    </span>
                  </div>
                </div>

                {/* Real-Time API Inventory Strip */}
                <div className="mt-4 grid grid-cols-2 divide-x divide-zinc-800 rounded-md border border-zinc-800 bg-[#121216] tabular-nums">
                  <div className="p-3.5">
                    <div className="text-[11px] font-medium text-zinc-400">
                      {isVi ? "Ô kho đang trống" : "Available now"}
                    </div>
                    <div className="mt-1 font-display text-2xl font-extrabold text-white">
                      {loading ? "—" : liveHeroSummary.unitCount}
                      <span className="ml-1.5 font-sans text-xs font-medium text-zinc-400">
                        {isVi ? "ô kho" : "units"}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      {loading
                        ? isVi
                          ? "Đang đồng bộ..."
                          : "Syncing..."
                        : isVi
                          ? `Tại ${liveHeroSummary.branchCount} cơ sở hoạt động`
                          : `Across ${liveHeroSummary.branchCount} active branches`}
                    </div>
                  </div>

                  <div className="p-3.5">
                    <div className="text-[11px] font-medium text-zinc-400">
                      {isVi ? "Giá thuê chỉ từ" : "Rates starting from"}
                    </div>
                    <div className="mt-1 font-mono text-lg font-bold text-white sm:text-xl">
                      {loading || liveHeroSummary.minRate == null
                        ? "—"
                        : formatCurrency(liveHeroSummary.minRate)}
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-400">
                      {isVi ? "/ tháng · Thanh toán VietQR" : "/ month · VietQR billing"}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6">
          {/* ================================================================
              SECTION 2: ARCHITECTURAL PRESERVATION & SECURITY MATRIX
              ================================================================ */}
          <section id="solutions" className="scroll-mt-20 py-14 sm:py-16">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                  {isVi
                    ? "Giải pháp bảo quản chuyên biệt & An ninh số hóa"
                    : "Specialized Preservation & Digital Security"}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {isVi
                    ? "Từ tủ khóa cá nhân đến kho đông sâu và phòng kiểm soát nhiệt độ — mọi ô kho tại Three Knight đều vận hành trên một hệ thống khóa PIN và quản trị hợp đồng đồng nhất."
                    : "From personal dry lockers to sub-zero freeze and dual climate control — every Three Knight unit runs on one unified keyless PIN and agreement lifecycle."}
                </p>
              </div>
              <Link
                to="/units"
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-4 text-xs font-semibold text-zinc-950 transition-colors hover:border-zinc-950 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100 dark:hover:border-zinc-500"
              >
                <span>{isVi ? "Xem toàn bộ danh mục" : "View Full Catalog"}</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {/* Unified Architectural Sheet: Top Security Split + 3-Pillar Preservation Row */}
            <div className="mt-8 overflow-hidden rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]">
              {/* Top Row: Unified Keyless PIN & Authorized Access Split */}
              <div className="grid grid-cols-1 divide-y divide-[#D4D7DF] border-b border-[#D4D7DF] lg:grid-cols-12 lg:divide-x lg:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800">
                <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-7">
                  <div>
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-[#18181B] text-[#3B82F6] dark:bg-[#2563EB]/15 dark:text-[#60A5FA]">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 font-display text-xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
                      {isVi
                        ? "Kiểm soát ra vào bằng mã PIN 6 số & Phân quyền người thân"
                        : "6-Digit Personal PIN & Authorized Member Access"}
                    </h3>
                    <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {isVi
                        ? "Mở cổng và ô kho 24/7 bằng mã PIN riêng trên điện thoại. Thêm hoặc thu hồi quyền truy cập cho người thân, nhân viên kho bất cứ lúc nào và theo dõi lịch sử ra vào minh bạch."
                        : "Unlock facility gates and your unit 24/7 from your phone. Add or revoke authorized family members or staff anytime with full access audit visibility."}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E6EC] pt-4 text-xs dark:border-zinc-800">
                    <span className="text-zinc-600 dark:text-zinc-400">
                      {isVi
                        ? "Biên bản bàn giao & nghiệm thu lưu trữ trực tiếp trên tài khoản khách hàng."
                        : "Digital handover & move-out inspection reports stored directly on your account."}
                    </span>
                    <Link
                      to="/access-control"
                      className="inline-flex items-center gap-1 font-semibold text-[#2563EB] transition-colors hover:text-[#1D4ED8] dark:text-[#60A5FA] dark:hover:text-[#93C5FD]"
                    >
                      <span>{isVi ? "Quản lý mã PIN" : "Manage PIN Access"}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                <div className="flex flex-col justify-center gap-4 bg-[#18181B] p-6 text-zinc-200 sm:p-8 lg:col-span-5">
                  <div className="flex items-start gap-3">
                    <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6]" aria-hidden="true" />
                    <div>
                      <div className="text-xs font-bold text-white">
                        {isVi ? "Đổi mã PIN 6 số trực tuyến" : "Instant 6-digit PIN rotation"}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
                        {isVi
                          ? "Cập nhật mã khóa ngay trên cổng khách hàng khi thay đổi nhân sự."
                          : "Rotate access credentials instantly from your portal."}
                      </p>
                    </div>
                  </div>
                  <div className="h-px bg-zinc-800" />
                  <div className="flex items-start gap-3">
                    <Users className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                    <div>
                      <div className="text-xs font-bold text-white">
                        {isVi ? "Ủy quyền người thân / nhân viên" : "Share access with members"}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
                        {isVi
                          ? "Quản lý danh sách người được phép ra vào từng ô kho riêng biệt."
                          : "Manage authorized personnel independently per rented unit."}
                      </p>
                    </div>
                  </div>
                  <div className="h-px bg-zinc-800" />
                  <div className="flex items-start gap-3">
                    <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-zinc-300" aria-hidden="true" />
                    <div>
                      <div className="text-xs font-bold text-white">
                        {isVi ? "QR Gate Pass khi nhận & trả kho" : "QR Gate Pass check-in"}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
                        {isVi
                          ? "Xác thực tại cổng trong vài giây cùng biên bản kiểm định điện tử."
                          : "Fast on-site verification backed by digital handover records."}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Row: 3-Pillar Preservation Tiers */}
              <div className="grid grid-cols-1 divide-y divide-[#D4D7DF] md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-zinc-800">
                {/* Pillar 1: Ambient Dry Storage */}
                <div className="flex flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#D4D7DF] bg-[#F4F5F8] text-zinc-950 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100">
                        <Package className="h-4.5 w-4.5" aria-hidden="true" />
                      </div>
                      <span className="rounded-xs border border-[#D4D7DF] bg-[#F4F5F8] px-2 py-0.5 font-mono text-[10px] font-bold text-zinc-700 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300">
                        {isVi ? "TIÊU CHUẨN" : "AMBIENT"}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-base font-bold tracking-tight text-zinc-950 dark:text-white">
                      {isVi ? "Kho hàng khô tiêu chuẩn" : "Ambient Dry Storage"}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {isVi
                        ? "Không gian khô ráo, sạch sẽ cho đồ nội thất khi sửa nhà, hồ sơ doanh nghiệp và hàng hóa thương mại điện tử."
                        : "Clean, dry units built for home renovations, household furniture, archive documents, and e-commerce stock."}
                    </p>
                  </div>
                  <Link
                    to="/units?category=dry"
                    className="mt-5 inline-flex items-center gap-1 self-start text-xs font-semibold text-zinc-950 transition-colors hover:text-[#2563EB] dark:text-zinc-100 dark:hover:text-[#60A5FA]"
                  >
                    <span>{isVi ? "Xem các ô kho khô" : "Browse dry units"}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {/* Pillar 2: Cold & Sub-Zero Freeze */}
                <div className="flex flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/15 dark:text-[#60A5FA]">
                        <Snowflake className="h-4.5 w-4.5" aria-hidden="true" />
                      </div>
                      <span className="rounded-xs border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-mono text-[10px] font-bold text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/15 dark:text-[#93C5FD]">
                        {isVi ? "MÁT / ĐÔNG SÂU" : "CHILLED / FREEZE"}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-base font-bold tracking-tight text-zinc-950 dark:text-white">
                      {isVi
                        ? "Kho lạnh & Đông sâu thủy hải sản"
                        : "Cold & Sub-Zero Freeze Storage"}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {isVi
                        ? "Hỗ trợ dòng kho mát và kho đông sâu chuyên dụng cho thực phẩm tươi sống, thủy hải sản và hàng chuỗi lạnh quy mô vừa và nhỏ."
                        : "Dedicated chilled and sub-zero freeze chambers designed for seafood, fresh goods, and SME cold-chain inventory."}
                    </p>
                  </div>
                  <Link
                    to="/units?category=cold"
                    className="mt-5 inline-flex items-center gap-1 self-start text-xs font-semibold text-[#2563EB] transition-colors hover:text-[#1D4ED8] dark:text-[#60A5FA] dark:hover:text-[#93C5FD]"
                  >
                    <span>{isVi ? "Xem kho lạnh / đông sâu" : "Browse cold & freeze units"}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {/* Pillar 3: Heated 22°C–26°C & Dual Climate */}
                <div className="flex flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <Thermometer className="h-4.5 w-4.5" aria-hidden="true" />
                      </div>
                      <span className="rounded-xs border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {isVi ? "22°C–26°C / ĐIỀU HÒA" : "22°C–26°C / CLIMATE"}
                      </span>
                    </div>
                    <h3 className="mt-4 font-display text-base font-bold tracking-tight text-zinc-950 dark:text-white">
                      {isVi
                        ? "Kho sưởi ấm (22°C–26°C) & Kiểm soát nhiệt độ kép"
                        : "Heated (22°C–26°C) & Dual Climate Control"}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {isVi
                        ? "Ổn định nhiệt độ và chống ẩm mốc tối ưu cho thiết bị điện tử, nhạc cụ gỗ, tác phẩm nghệ thuật và hàng giá trị cao."
                        : "Stabilized temperature and humidity protection for electronics, wooden instruments, artwork, and high-value stock."}
                    </p>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Link
                      to="/units?category=warm"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-950 transition-colors hover:text-[#2563EB] dark:text-zinc-100 dark:hover:text-[#60A5FA]"
                    >
                      <span>{isVi ? "Xem kho sưởi ấm" : "Browse heated units"}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/units?category=climate"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 transition-colors hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
                    >
                      <span>{isVi ? "Xem kho kiểm soát nhiệt độ" : "Browse climate units"}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ================================================================
              SECTION 3: 3-STEP ONLINE MOVE-IN & INTERACTIVE BLUEPRINT SIZE GUIDE
              ================================================================ */}
          <section
            id="size-guide"
            className="scroll-mt-20 space-y-12 border-t border-[#D4D7DF] py-14 sm:py-16 dark:border-zinc-800"
          >
            {/* Part A: 3-Step Sequential Move-In Process */}
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                {isVi ? "Quy trình thuê kho trực tuyến 3 bước" : "3-Step Digital Move-In Process"}
              </h2>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                {isVi
                  ? "Mọi đơn đặt kho đều khởi tạo trực tuyến minh bạch — sẵn sàng nhận kho ngay khi đến cơ sở."
                  : "Every reservation starts online with clear pricing — ready for smooth on-site handover."}
              </p>

              <div className="mt-7 grid grid-cols-1 divide-y divide-[#D4D7DF] overflow-hidden rounded-lg border border-[#D4D7DF] bg-white md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#121216]">
                {moveInSteps.map(({ num, Icon, title, desc }) => (
                  <div key={num} className="p-6 sm:p-7">
                    <div className="flex items-center justify-between">
                      <div className="flex h-10 w-10 items-center justify-center rounded-md border border-[#D4D7DF] bg-[#F4F5F8] text-zinc-950 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="font-mono text-2xl font-bold tracking-tight text-[#2563EB] dark:text-[#3B82F6]">
                        0{num}
                      </span>
                    </div>
                    <h3 className="mt-5 font-display text-base font-bold text-zinc-950 dark:text-white">
                      {title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Part B: Interactive Blueprint Size Guide */}
            {activeSizeGuide && (
              <div className="overflow-hidden rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]">
                <div className="border-b border-[#D4D7DF] bg-[#F4F5F8] p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#18181B]">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <h2 className="font-display text-xl font-extrabold tracking-tight text-zinc-950 sm:text-2xl dark:text-white">
                        {isVi
                          ? "Bảng tra cứu kích thước & sức chứa ô kho"
                          : "Interactive Storage Size Guide"}
                      </h2>
                      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                        {isVi
                          ? "Chọn mức diện tích để xem kích thước thực tế, sức chứa tham khảo và mở thẳng danh sách ô kho tương ứng."
                          : "Select a floor area to inspect dimensions, typical fit, and open matching available units."}
                      </p>
                    </div>

                    {/* Segmented Size Tabs */}
                    <div className="flex flex-wrap gap-1.5" role="tablist">
                      {sizeGuideTabs.map((tab) => {
                        const isSelected = tab.id === activeSizeGuide.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            onClick={() => setActiveSizeTab(tab.id)}
                            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3.5 font-mono text-xs font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                              isSelected
                                ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB] dark:text-white"
                                : "border-[#D4D7DF] bg-white text-zinc-700 hover:border-zinc-400 hover:text-zinc-950 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-300 dark:hover:bg-zinc-800"
                            }`}
                          >
                            <span>{tab.area}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Size Details + Proportional Architectural Blueprint Visualizer */}
                <div className="grid grid-cols-1 gap-6 p-5 sm:p-7 lg:grid-cols-12 lg:items-center">
                  <div className="space-y-4 lg:col-span-7">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-display text-xl font-bold tracking-tight text-zinc-950 dark:text-white">
                        {isVi ? activeSizeGuide.titleVi : activeSizeGuide.title}
                      </h3>
                      <span className="rounded-sm border border-[#D4D7DF] bg-[#F4F5F8] px-2.5 py-0.5 font-mono text-xs font-bold text-zinc-800 tabular-nums dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200">
                        {activeSizeGuide.dimensions}
                      </span>
                    </div>

                    <p className="max-w-2xl text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {isVi ? activeSizeGuide.descVi : activeSizeGuide.desc}
                    </p>

                    <div className="rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3.5 text-xs dark:border-zinc-800 dark:bg-[#18181B]">
                      <span className="font-bold text-zinc-950 dark:text-zinc-100">
                        {isVi ? "Sức chứa tham khảo: " : "Recommended capacity: "}
                      </span>
                      <span className="text-zinc-700 dark:text-zinc-300">
                        {isVi ? activeSizeGuide.capacityVi : activeSizeGuide.capacityEn}
                      </span>
                    </div>

                    <Link
                      to={`/units?size=${encodeURIComponent(activeSizeGuide.id)}`}
                      className="inline-flex h-10 items-center gap-2 bastion-chamfer-sm bg-[#18181B] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:text-white dark:hover:bg-[#3B82F6]"
                    >
                      <span>
                        {isVi
                          ? `Xem ô kho cỡ ${activeSizeGuide.area}`
                          : `Browse ${activeSizeGuide.area} Units`}
                      </span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>

                  {/* Proportional Blueprint Scale Visualizer (authentic measuring tool) */}
                  <div className="lg:col-span-5">
                    <div className="bastion-blueprint relative flex h-60 flex-col items-center justify-center rounded-md border border-[#D4D7DF] p-4 dark:border-zinc-800">
                      <div className="relative flex h-40 w-full max-w-[260px] items-end justify-start rounded-xs border border-dashed border-[#9CA3AF] bg-white/70 p-2 dark:border-zinc-600 dark:bg-[#09090B]/70">
                        <div
                          style={{
                            width: `${visualScale.wPct}%`,
                            height: `${visualScale.hPct}%`,
                          }}
                          className="flex flex-col items-center justify-center border-2 border-[#2563EB] bg-[#2563EB]/15 text-center transition-all duration-300 dark:border-[#3B82F6] dark:bg-[#3B82F6]/20"
                        >
                          <span className="font-mono text-xs font-extrabold text-[#1D4ED8] tabular-nums dark:text-[#93C5FD]">
                            {activeSizeGuide.area}
                          </span>
                        </div>
                        <span className="pointer-events-none absolute right-2 top-1.5 font-mono text-[10px] font-semibold text-zinc-600 dark:text-zinc-400">
                          {isVi ? "Tỷ lệ so với 16 m²" : "Scale vs 16 m² bay"}
                        </span>
                      </div>
                      <div className="mt-3 font-mono text-[11px] font-bold text-zinc-700 tabular-nums dark:text-zinc-300">
                        {visualScale.grid} ({activeSizeGuide.area})
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* ================================================================
              SECTION 4: LIVE FACILITY BRANCH NETWORK (THREE KNIGHT)
              ================================================================ */}
          {!loading && filteredFacilities.length > 0 && (
            <section
              id="facilities"
              className="scroll-mt-20 border-t border-[#D4D7DF] py-14 sm:py-16 dark:border-zinc-800"
            >
              <div className="max-w-2xl">
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                  {isVi ? "Hệ thống cơ sở kho Three Knight" : "Three Knight Facility Network"}
                </h2>
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                  {isVi
                    ? "Chọn cơ sở gần bạn nhất để mở ngay danh sách các ô kho đang sẵn sàng cho thuê."
                    : "Pick the nearest facility to jump directly to available storage units at that branch."}
                </p>
              </div>

              <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredFacilities.map((facility) => {
                  const isAvailable = (facility.availableCount ?? 0) > 0;
                  return (
                    <article
                      key={facility.id}
                      className="flex flex-col justify-between rounded-lg border border-[#D4D7DF] bg-white p-5 transition-colors hover:border-[#18181B] dark:border-zinc-800 dark:bg-[#121216] dark:hover:border-zinc-600"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#D4D7DF] bg-[#F4F5F8] text-zinc-900 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100">
                              <Building2 className="h-4 w-4" aria-hidden="true" />
                            </div>
                            <div>
                              <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                                {facility.name}
                              </h3>
                              {facility.badge && (
                                <span className="font-mono text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                                  {facility.badge}
                                </span>
                              )}
                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                              isAvailable
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/80 dark:bg-emerald-950/70 dark:text-emerald-300"
                                : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/80 dark:bg-amber-950/70 dark:text-amber-300"
                            }`}
                          >
                            {isAvailable
                              ? isVi
                                ? `Còn ${facility.availableCount} ô`
                                : `${facility.availableCount} open`
                              : isVi
                                ? "Hết chỗ"
                                : "Full"}
                          </span>
                        </div>

                        {facility.address && (
                          <p className="mt-3.5 flex items-start gap-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                            <MapPin
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500"
                              aria-hidden="true"
                            />
                            <span>{facility.address}</span>
                          </p>
                        )}

                        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                          <Clock
                            className="h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500"
                            aria-hidden="true"
                          />
                          <span>
                            {isVi ? "Giờ mở cửa: " : "Hours: "}
                            {facility.openingHours}
                          </span>
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#E4E6EC] pt-3.5 dark:border-zinc-800">
                        <div className="tabular-nums">
                          <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                            {isVi ? "Giá từ" : "Starting from"}
                          </div>
                          <div className="font-mono text-sm font-bold text-zinc-950 dark:text-white">
                            {facility.fromValue != null
                              ? `${formatCurrency(facility.fromValue)}/${isVi ? "th" : "mo"}`
                              : "—"}
                          </div>
                        </div>

                        {isAvailable ? (
                          <Link
                            to={`/units?facility=${encodeURIComponent(facility.locationId)}`}
                            className="inline-flex h-9 items-center gap-1 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-3 text-xs font-semibold text-zinc-950 transition-colors hover:border-[#18181B] hover:bg-[#18181B] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:border-[#3B82F6] dark:hover:bg-[#2563EB]"
                          >
                            <span>{isVi ? "Xem ô kho" : "View Units"}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        ) : (
                          <span className="inline-flex h-9 items-center rounded-md border border-[#E4E6EC] bg-[#F4F5F8] px-3 text-xs font-semibold text-zinc-400 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-500">
                            {isVi ? "Hết ô trống" : "No Units"}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
