import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Boxes,
  Building2,
  CalendarClock,
  CircleDollarSign,
  Clock,
  FileText,
  History,
  LayoutDashboard,
  LifeBuoy,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  Scale,
  ScrollText,
  Tag,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../hooks/useAuth";
import { getDefaultRouteForUser } from "../constants/roles";
import { BrandLogo } from "./BrandLogo";

const NAV_ICON_MAP = {
  "admin-users": Users,
  "admin-audit-log": History,
  "admin-compensation-claims": Scale,
  "ops-overview": LayoutDashboard,
  "ops-facilities": Building2,
  "ops-policies": ScrollText,
  "ops-pricing": CircleDollarSign,
  "ops-promotions": Tag,
  "ops-reports": BarChart3,
  "ops-shifts": CalendarClock,
  "ops-compensation-claims": Scale,
  "manager-dashboard": LayoutDashboard,
  "manager-units": Boxes,
  "manager-transfer-requests": ArrowLeftRight,
  "manager-shifts": CalendarClock,
  "manager-tickets": LifeBuoy,
  "manager-expiring-contracts": Clock,
  "manager-users": Users,
  "manager-pricing": CircleDollarSign,
  "manager-charge-proposals": ReceiptText,
  "manager-refund-approvals": CircleDollarSign,
  "manager-compensation-claims": Scale,
  "manager-agreements": FileText,
  "manager-delinquent-cases": AlertTriangle,
};

export default function AdminSidebar({
  navGroups = [],
  activeId,
  isOpen = false,
  onClose,
  isAdmin = false,
  isOperations = false,
  collapsed = false,
  onToggleCollapse,
}) {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const isVi = lang === "vi";
  const drawerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    drawerRef.current?.querySelector("a, button")?.focus();
    const onKey = (event) => {
      if (event.key === "Escape") onClose?.();
      if (event.key !== "Tab") return;
      const items = drawerRef.current?.querySelectorAll("a, button");
      if (!items?.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      previousFocus?.focus();
    };
  }, [isOpen, onClose]);

  const fallbackHomePath = isAdmin
    ? "/admin-users"
    : isOperations
    ? "/ops-overview"
    : "/manager-dashboard";
  const homePath = user ? getDefaultRouteForUser(user) : fallbackHomePath;

  const roleSubtitle = isAdmin
    ? t("admin.console", "Admin Console")
    : isOperations
    ? isVi
      ? "Điều hành chuỗi kho"
      : "Business Operations"
    : isVi
    ? "Vận hành cơ sở"
    : "Facility Console";

  const roleTag = isAdmin ? "SYS-ADMIN" : isOperations ? "SYS-OPS" : "FACILITY";

  const renderAside = (isCollapsed = false) => (
    <aside className="flex h-screen w-full flex-col border-r border-zinc-800/80 bg-[#09090B] text-zinc-300">
      {/* Brand Header */}
      <div
        className={`flex shrink-0 items-center border-b border-zinc-800/80 py-3.5 ${
          isCollapsed ? "justify-center px-2" : "justify-between gap-2 px-4"
        }`}
      >
        <Link
          to={homePath}
          onClick={onClose}
          title="Three Knight"
          className="group flex min-w-0 items-center rounded-lg no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <BrandLogo
            size="md"
            theme="dark"
            iconOnly={isCollapsed}
            showSubtitleOnMobile
            subtitle={roleSubtitle}
            markClassName="transition-transform duration-200 group-hover:scale-[1.03]"
          />
        </Link>

        {!isCollapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isVi ? "Thu gọn thanh bên" : "Collapse sidebar"}
            title={isVi ? "Thu gọn thanh bên" : "Collapse sidebar"}
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 transition-colors hover:border-zinc-700 hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 lg:inline-flex cursor-pointer"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Expand Button when Collapsed */}
      {isCollapsed && onToggleCollapse && (
        <div className="hidden justify-center border-b border-zinc-800/80 py-2.5 lg:flex">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={isVi ? "Mở rộng thanh bên" : "Expand sidebar"}
            title={isVi ? "Mở rộng thanh bên" : "Expand sidebar"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 transition-colors hover:border-zinc-700 hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Role indicator strip when expanded */}
      {!isCollapsed && (
        <div className="mx-3 mt-3 flex shrink-0 items-center justify-between rounded-md border border-zinc-800 bg-[#121216] px-3 py-2 text-[11px] font-semibold text-zinc-300">
          <span className="truncate">{roleSubtitle}</span>
          <span className="ml-2 shrink-0 rounded-xs border border-[#3B82F6]/35 bg-[#2563EB]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-[#60A5FA]">
            {roleTag}
          </span>
        </div>
      )}

      {/* Navigation list */}
      <nav
        aria-label="Management Navigation"
        className={`flex-1 min-h-0 overflow-y-auto py-3 space-y-4 ${
          isCollapsed ? "px-2" : "px-3"
        }`}
      >
        {navGroups.map((group) => (
          <div key={group.id} className="space-y-1">
            {!isCollapsed && (
              <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = activeId === item.id;
                const Icon = NAV_ICON_MAP[item.id] || LayoutDashboard;
                return (
                  <Link
                    key={item.id}
                    to={item.to || "#"}
                    onClick={onClose}
                    title={isCollapsed ? item.label : undefined}
                    aria-label={isCollapsed ? item.label : undefined}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative flex items-center rounded-md text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
                      isCollapsed
                        ? "justify-center px-2 py-2.5"
                        : "justify-between gap-2.5 px-3 py-2"
                    } ${
                      isActive
                        ? "border border-[#3B82F6]/45 bg-[#18181B] text-white font-semibold"
                        : "border border-transparent text-zinc-400 font-medium hover:bg-[#121216] hover:text-zinc-100"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? "text-[#3B82F6]" : "text-zinc-500"
                        }`}
                        aria-hidden="true"
                      />
                      {!isCollapsed && <span className="truncate text-[13px]">{item.label}</span>}
                    </span>
                    {item.badge != null && item.badge > 0 && (
                      <span
                        className={
                          isCollapsed
                            ? "absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500"
                            : "ml-2 inline-flex items-center justify-center rounded-sm bg-rose-600 px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-white"
                        }
                      >
                        {!isCollapsed && item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Profile link in sidebar footer */}
      <div className={`shrink-0 border-t border-zinc-800/80 ${isCollapsed ? "p-2" : "p-3"}`}>
        <Link
          to="/profile"
          onClick={onClose}
          title={isCollapsed ? t("nav.profile", "Hồ sơ cá nhân") : undefined}
          aria-label={isCollapsed ? t("nav.profile", "Hồ sơ cá nhân") : undefined}
          className={`flex items-center rounded-lg text-xs font-semibold text-zinc-300 transition-colors hover:bg-zinc-900 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            isCollapsed ? "justify-center p-2.5" : "gap-2.5 px-2.5 py-2"
          }`}
        >
          <UserCog className="h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
          {!isCollapsed && <span>{t("nav.profile", "Hồ sơ cá nhân")}</span>}
        </Link>
      </div>
    </aside>
  );

  return (
    <>
      <a className="admin-skip-link" href="#admin-content">
        {isVi ? "Chuyển tới nội dung chính" : "Skip to main content"}
      </a>
      <div
        className={`admin-desktop-sidebar hidden lg:block transition-[width] duration-200 ${
          collapsed ? "!w-[76px]" : ""
        }`}
      >
        {renderAside(collapsed)}
      </div>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation Menu"
          ref={drawerRef}
        >
          <div
            className="absolute inset-0 bg-zinc-950/70 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative h-full w-[280px] max-w-[90vw]">
            {renderAside(false)}
            <button
              type="button"
              className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white cursor-pointer"
              onClick={onClose}
              aria-label={isVi ? "Đóng menu" : "Close menu"}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
