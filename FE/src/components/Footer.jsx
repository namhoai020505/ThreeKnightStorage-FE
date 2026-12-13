import { Link } from "react-router-dom";
import { ArrowUpRight, KeyRound, Mail, Phone, QrCode } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { SOCIAL_LINKS } from "../constants/contactLinks";
import { BrandLogo } from "./BrandLogo";

export function FacebookIcon({ className = "h-4 w-4" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M13.5 21v-7.6h2.55l.4-3H13.5V8.48c0-.87.24-1.46 1.49-1.46h1.59V4.33c-.28-.04-1.22-.12-2.32-.12-2.3 0-3.87 1.4-3.87 3.98v2.21H7.8v3h2.59V21h3.11z" />
    </svg>
  );
}

export function ZaloIcon({ className = "h-5 w-5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 3C6.8 3 2.75 6.66 2.75 11.2c0 2.48 1.22 4.71 3.16 6.21l-.78 2.95a.5.5 0 0 0 .68.58l3.33-1.42c.9.25 1.86.38 2.86.38 5.2 0 9.25-3.66 9.25-8.2S17.2 3 12 3Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M7.8 9.2h3.45l-3.45 4.6h3.55"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="15.2" cy="11.5" r="2.05" stroke="currentColor" strokeWidth="1.65" />
    </svg>
  );
}

// Architectural 4-column footer aligned with Three Knight Light (#FFFFFF/#FAFAFA) & Night Shift (#09090B) tokens.
function Footer() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const year = Math.max(2026, new Date().getFullYear());

  const quickLinks = [
    { to: "/", label: isVi ? "Giới thiệu" : "About Three Knight" },
    { to: "/units", label: isVi ? "Thuê ô kho" : "Rent a Unit" },
    { to: "/#size-guide", label: isVi ? "Hướng dẫn kích thước" : "Size Guide" },
    { to: "/support", label: t("auth.help_center", isVi ? "Trung tâm trợ giúp" : "Help Center") },
  ];

  const storageSolutions = [
    {
      to: "/units?category=dry",
      label: isVi ? "Kho hàng khô tiêu chuẩn" : "Ambient Dry Storage",
    },
    {
      to: "/units?category=cold",
      label: isVi ? "Kho lạnh & Đông sâu" : "Cold & Sub-Zero Freeze",
    },
    {
      to: "/units?category=warm",
      label: isVi ? "Kho sưởi ấm 22°C–26°C" : "Heated Storage (22°C–26°C)",
    },
    {
      to: "/units?category=climate",
      label: isVi ? "Kho kiểm soát nhiệt độ" : "Climate-Controlled Storage",
    },
  ];

  return (
    <footer className="border-t-2 border-[#2563EB] bg-[#09090B] text-zinc-400">
      {/* Main Architectural Obsidian Footer Grid */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12 lg:gap-10">
          {/* Column 1 (5 cols): Brand Identity + Direct Hotline Module */}
          <div className="space-y-6 lg:col-span-5">
            <Link
              to="/"
              className="inline-flex rounded-md transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B]"
            >
              <BrandLogo
                size="md"
                theme="dark"
                subtitle={isVi ? "Kho tự quản thông minh" : "Smart Self-Storage"}
              />
            </Link>

            <p className="max-w-md text-xs leading-relaxed text-zinc-400">
              {isVi
                ? "Hệ thống kho tự quản số hóa 100% — đặt kho trực tuyến, thanh toán VietQR tức thì và chủ động mở khóa bằng mã PIN cá nhân 24/7."
                : "100% digital self-storage — reserve units online, settle instantly via VietQR, and unlock anytime with your private 24/7 PIN code."}
            </p>

            {/* Machined Hotline & Support Console */}
            <div className="bastion-chamfer-tr border border-zinc-800 bg-[#121216] p-4">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                <span>{isVi ? "Hotline hỗ trợ 24/7" : "24/7 Support Hotline"}</span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold normal-case tracking-normal text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  {isVi ? "Trực tuyến" : "Active"}
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap items-baseline gap-x-4 gap-y-1.5 font-mono tabular-nums">
                <a
                  href={SOCIAL_LINKS.hotlinePrimaryTel}
                  className="inline-flex items-center gap-2 text-base font-bold tracking-tight text-white transition-colors hover:text-[#60A5FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-xs"
                >
                  <Phone className="h-4 w-4 text-[#3B82F6]" aria-hidden="true" />
                  <span>{SOCIAL_LINKS.hotlinePrimary}</span>
                </a>

                <span className="text-zinc-700" aria-hidden="true">
                  /
                </span>

                <a
                  href={SOCIAL_LINKS.hotlineDirectTel}
                  className="text-xs font-semibold text-zinc-300 transition-colors hover:text-[#60A5FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-xs"
                >
                  {SOCIAL_LINKS.hotlineDirect}
                </a>
              </div>

              <a
                href={`mailto:${SOCIAL_LINKS.email}`}
                className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-xs"
              >
                <Mail className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
                <span>{SOCIAL_LINKS.email}</span>
              </a>
            </div>
          </div>

          {/* Column 2 (2 cols): Quick Links */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-zinc-100">
              {isVi ? "Liên kết nhanh" : "Quick Links"}
            </h3>
            <ul className="mt-4 space-y-2.5">
              {quickLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="group inline-flex items-center gap-1 text-xs font-medium text-zinc-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-xs"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-[#3B82F6] opacity-0 -translate-x-0.5 transition-all group-hover:translate-x-0 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3 (3 cols): Storage Solutions */}
          <div className="lg:col-span-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-zinc-100">
              {isVi ? "Giải pháp lưu trữ" : "Storage Solutions"}
            </h3>
            <ul className="mt-4 space-y-2.5">
              {storageSolutions.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="group inline-flex items-center gap-1 text-xs font-medium text-zinc-400 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded-xs"
                  >
                    <span>{item.label}</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 text-[#3B82F6] opacity-0 -translate-x-0.5 transition-all group-hover:translate-x-0 group-hover:opacity-100"
                      aria-hidden="true"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4 (2 cols): Social Channels & Operational Trust Badges */}
          <div className="lg:col-span-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-zinc-100">
              {isVi ? "Kết nối & Vận hành" : "Connect & Trust"}
            </h3>

            <div className="mt-4 flex items-center gap-2">
              <a
                href={SOCIAL_LINKS.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={isVi ? "Kết nối Facebook Three Knight" : "Three Knight on Facebook"}
                title="Facebook"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-zinc-800 bg-[#18181B] text-zinc-300 transition-colors hover:border-[#1877F2] hover:bg-[#1877F2] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1877F2] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B]"
              >
                <FacebookIcon className="h-4.5 w-4.5" />
              </a>

              <a
                href={SOCIAL_LINKS.zalo}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={isVi ? "Nhắn tin Zalo Three Knight" : "Chat with Three Knight on Zalo"}
                title="Zalo"
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-zinc-800 bg-[#18181B] text-zinc-300 transition-colors hover:border-[#0068FF] hover:bg-[#0068FF] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0068FF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B]"
              >
                <ZaloIcon className="h-5 w-5" />
              </a>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <div className="inline-flex items-center gap-2 rounded-md border border-[#3B82F6]/30 bg-[#2563EB]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#93C5FD]">
                <QrCode className="h-3.5 w-3.5 shrink-0 text-[#60A5FA]" aria-hidden="true" />
                <span>{isVi ? "Hỗ trợ VietQR" : "VietQR Ready"}</span>
              </div>

              <div className="inline-flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-950/60 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300">
                <KeyRound className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>{isVi ? "Mở PIN 24/7" : "24/7 PIN Keyless"}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal & Copyright Bar */}
      <div className="border-t border-zinc-800/90 bg-[#050507]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-4 text-xs text-zinc-500 sm:flex-row sm:px-6 sm:pr-44">
          <p className="text-center sm:text-left">
            © {year} <span className="font-semibold text-zinc-200">Three Knight</span>.{" "}
            {t("auth.all_rights_reserved", isVi ? "Bảo lưu mọi quyền." : "All rights reserved.")}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
            <Link
              to="/support?topic=terms"
              className="rounded-xs font-medium text-zinc-400 transition-colors hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              {t("auth.terms_service", isVi ? "Điều khoản dịch vụ" : "Terms of Service")}
            </Link>
            <span className="text-zinc-700" aria-hidden="true">
              •
            </span>
            <Link
              to="/support?topic=privacy"
              className="rounded-xs font-medium text-zinc-400 transition-colors hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6]"
            >
              {t("auth.privacy_policy", isVi ? "Chính sách bảo mật" : "Privacy Policy")}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
