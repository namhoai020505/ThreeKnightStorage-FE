import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  Headphones,
  Info,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  ReceiptText,
  ShieldAlert,
  User,
  Warehouse,
  X,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import { useSignalR } from "../context/SignalRContext";
import LanguageSwitcher from "./LanguageSwitcher";
import ThemeSwitcher from "./ThemeSwitcher";
import { BrandLogo, BrandMark } from "./BrandLogo";
import NotificationBell from "./NotificationBell";
import {
  ADMIN_ROLES,
  CUSTOMER_ROLES,
  MANAGER_ROLES,
  OPERATIONS_ROLES,
  STAFF_ROLES,
  getDefaultRouteForUser,
  hasAnyRole,
} from "../constants/roles";

export { BrandMark as ThreeKnightMark };

const NAV_DEFINITIONS = [
  { key: "about", labelKey: "nav.about", fallbackVi: "Giới thiệu", fallbackEn: "About", to: "/", style: "soft", icon: Info, isPublic: true },
  { key: "rent", labelKey: "nav.rent", fallbackVi: "Thuê ô kho", fallbackEn: "Rent a Unit", to: "/units", style: "soft", icon: Warehouse, isPublic: true },
  { key: "my-units", labelKey: "nav.my_units", fallbackVi: "Kho của tôi", fallbackEn: "My Units", to: "/my-units", style: "soft", icon: LayoutDashboard, isPublic: false },
  { key: "access", labelKey: "nav.pin_code", fallbackVi: "Mã PIN mở kho", fallbackEn: "PIN Code", to: "/access-control", style: "hard", icon: KeyRound, isPublic: false },
];

const ACTIVE_CLASS = {
  soft: "text-zinc-950 font-semibold dark:text-white after:scale-x-100",
  hard: "text-[#2563EB] font-semibold dark:text-[#60A5FA] after:scale-x-100",
};

const MOBILE_ACTIVE_CLASS = {
  soft: "border border-[#D4D7DF] bg-[#F4F5F8] text-zinc-950 font-semibold dark:border-zinc-700 dark:bg-zinc-900 dark:text-white",
  hard: "border border-[#2563EB]/30 bg-[#EFF6FF] text-[#1D4ED8] font-semibold dark:border-[#3B82F6]/40 dark:bg-[#2563EB]/15 dark:text-[#93C5FD]",
};

// Shared top navigation bar used by customer and staff portals.
function Header({ active, showUserBadge = true, hideCustomerNav = false }) {
  const { user, logout, refreshUser } = useAuth();
  const { t, lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const label = (vi, en) => (isVi ? vi : en);
  const { subscribe } = useSignalR();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const resolvedActive =
    active ||
    (pathname === "/"
      ? "about"
      : pathname === "/units" || pathname.startsWith("/storage-detail")
      ? "rent"
      : pathname.startsWith("/my-units")
      ? "my-units"
      : pathname.startsWith("/access-control")
      ? "access"
      : pathname.startsWith("/support")
      ? "support"
      : undefined);

  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [liveNotice, setLiveNotice] = useState(null);
  const profileMenuRef = useRef(null);

  useEffect(() => {
    if (!user) return undefined;
    const unsub = subscribe("NotificationReceived", (payload) => {
      refreshUser?.();
      if (payload?.title || payload?.message) {
        setLiveNotice({
          title: payload.title || (isVi ? "Thông báo mới" : "New Notification"),
          message: payload.message || "",
        });
      }
    });
    return () => unsub();
  }, [user, subscribe, refreshUser, isVi]);

  // Close profile menu or mobile drawer on Escape or outside click
  useEffect(() => {
    if (!menuOpen && !mobileMenuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };

    const handleClickOutside = (event) => {
      if (menuOpen && profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [menuOpen, mobileMenuOpen]);

  const handleLogout = () => {
    setMenuOpen(false);
    setMobileMenuOpen(false);
    logout();
    navigate("/login");
  };

  const userRoles = user?.roles || [];
  const isAdmin = hasAnyRole(userRoles, ADMIN_ROLES);
  const isOperations = hasAnyRole(userRoles, OPERATIONS_ROLES);
  const isManager = hasAnyRole(userRoles, MANAGER_ROLES);
  const isStaff = hasAnyRole(userRoles, STAFF_ROLES);
  const isInternalRole = isAdmin || isOperations || isManager || isStaff;
  const isCustomerOnly = Boolean(user) && hasAnyRole(userRoles, CUSTOMER_ROLES) && !isInternalRole;
  const shouldHideCustomerNav = hideCustomerNav || (isInternalRole && (active === "ops" || active === "staff"));

  const brandHomeRoute = user ? getDefaultRouteForUser(user) : "/";
  const brandSubtitle = shouldHideCustomerNav
    ? isAdmin
      ? label("Quản trị hệ thống", "Admin Console")
      : isOperations
      ? label("Điều hành chuỗi kho", "Business Operations")
      : isManager
      ? label("Vận hành cơ sở", "Facility Console")
      : label("Cổng vận hành nhân viên", "Staff Portal")
    : label("Kho tự quản thông minh", "Smart Self-Storage");

  const handleProtectedNav = (e, item) => {
    setMobileMenuOpen(false);
    if (!item.isPublic && !user) {
      e.preventDefault();
      navigate("/login", { state: { from: { pathname: item.to } } });
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#D4D7DF] bg-white transition-colors dark:border-zinc-800 dark:bg-[#09090B]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        {/* Left: Mobile drawer button + Three Knight Brand */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
          {!shouldHideCustomerNav && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-customer-nav"
              aria-label={
                mobileMenuOpen
                  ? label("Đóng menu điều hướng", "Close navigation menu")
                  : label("Mở menu điều hướng", "Open navigation menu")
              }
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#D4D7DF] bg-[#F4F5F8] text-zinc-950 transition-colors hover:border-[#B9BECB] hover:bg-zinc-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100 dark:hover:bg-zinc-800 dark:focus-visible:ring-offset-[#09090B] lg:hidden cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          )}

          <Link
            to={brandHomeRoute}
            className="group flex min-w-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#09090B]"
          >
            <span className="inline-flex sm:hidden">
              <BrandLogo
                size="sm"
                subtitle={brandSubtitle}
                markClassName="transition-transform duration-200 group-hover:scale-[1.03]"
              />
            </span>
            <span className="hidden sm:inline-flex">
              <BrandLogo
                size="md"
                subtitle={brandSubtitle}
                markClassName="transition-transform duration-200 group-hover:scale-[1.03]"
              />
            </span>
          </Link>
        </div>

        {/* Center: Desktop Customer Navigation — Architectural Bottom-Rail Indicators */}
        {!shouldHideCustomerNav && (
          <nav
            aria-label={label("Điều hướng chính", "Primary navigation")}
            className="hidden h-full items-stretch gap-1 lg:flex"
          >
            {NAV_DEFINITIONS.map((item) => {
              const navLabel = t(item.labelKey, isVi ? item.fallbackVi : item.fallbackEn);
              const isActive = item.key === resolvedActive;
              const Icon = item.icon;
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  aria-current={isActive ? "page" : undefined}
                  onClick={(e) => handleProtectedNav(e, item)}
                  className={`relative inline-flex items-center gap-1.5 px-3.5 text-[13px] transition-colors after:absolute after:inset-x-2 after:bottom-0 after:h-[3px] after:origin-center after:bg-[#2563EB] after:transition-transform after:duration-200 dark:after:bg-[#3B82F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB] ${
                    isActive
                      ? ACTIVE_CLASS[item.style]
                      : "font-medium text-zinc-600 after:scale-x-0 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
                  }`}
                >
                  {item.style === "hard" && (
                    <Icon
                      className={`h-3.5 w-3.5 ${
                        isActive ? "text-[#2563EB] dark:text-[#60A5FA]" : "text-zinc-500 dark:text-zinc-400"
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span>{navLabel}</span>
                </Link>
              );
            })}
          </nav>
        )}

        {/* Right: Support + Theme + Language + High-Contrast Auth / Profile */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 text-xs font-semibold">
          {!shouldHideCustomerNav && (
            <Link
              to="/support"
              aria-current={resolvedActive === "support" ? "page" : undefined}
              className={`hidden h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#09090B] lg:inline-flex ${
                resolvedActive === "support"
                  ? "border border-[#D4D7DF] bg-[#F4F5F8] font-semibold text-zinc-950 dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                  : "font-medium text-zinc-600 hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
              }`}
            >
              <Headphones className="h-4 w-4" aria-hidden="true" />
              <span>{t("nav.support", "Support")}</span>
            </Link>
          )}

          <ThemeSwitcher />
          <div className="hidden sm:flex">
            <LanguageSwitcher />
          </div>
          {user && <NotificationBell />}

          {user ? (
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={label("Mở menu tài khoản", "Open account menu")}
                className="flex h-9 items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white py-1 pl-1 pr-2 text-zinc-950 transition-colors hover:border-[#B9BECB] hover:bg-[#F4F5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100 dark:hover:border-zinc-700 dark:hover:bg-zinc-900 dark:focus-visible:ring-offset-[#09090B] sm:gap-2 sm:pr-2.5 cursor-pointer"
              >
                <div className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-sm bg-[#18181B] font-display text-xs font-bold text-white dark:bg-[#2563EB] dark:text-white">
                  {user.avatarUrl ? (
                    <img src={user.avatarUrl} alt={user.fullName || "Avatar"} className="h-full w-full object-cover" />
                  ) : (
                    (user.fullName || user.email || "U").charAt(0).toUpperCase()
                  )}
                </div>
                {showUserBadge && (
                  <div className="hidden text-left leading-tight lg:block">
                    <div className="max-w-[130px] truncate text-xs font-semibold text-zinc-950 dark:text-zinc-100">
                      {user.fullName || user.email?.split("@")[0]}
                    </div>
                  </div>
                )}
                <ChevronDown className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-50 mt-2 w-60 rounded-lg border border-[#D4D7DF] bg-white p-1.5 shadow-[0_16px_36px_rgba(9,9,11,0.14)] dark:border-zinc-800 dark:bg-[#18181B] dark:shadow-[0_16px_36px_rgba(0,0,0,0.68)]"
                >
                  <div className="border-b border-[#E4E6EC] px-3 py-2.5 dark:border-zinc-800">
                    <div className="truncate text-xs font-bold text-zinc-950 dark:text-white">
                      {user.fullName || label("Tài khoản", "Account")}
                    </div>
                    <div className="truncate text-[11px] font-normal text-zinc-600 dark:text-zinc-400">
                      {user.email}
                    </div>
                  </div>

                  {/* Mobile Language Switcher inside account menu (< 640px) */}
                  <div className="flex items-center justify-between gap-2 border-b border-[#E4E6EC] px-3 py-2 sm:hidden dark:border-zinc-800">
                    <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                      {label("Ngôn ngữ", "Language")}
                    </span>
                    <LanguageSwitcher />
                  </div>

                  <div className="border-b border-[#E4E6EC] py-1 dark:border-zinc-800">
                    <Link
                      role="menuitem"
                      to="/profile"
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                    >
                      <User className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                      <span>{t("nav.profile", label("Hồ sơ cá nhân", "Profile"))}</span>
                    </Link>

                    {isCustomerOnly && (
                      <>
                        <Link
                          role="menuitem"
                          to="/my-units"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                        >
                          <Warehouse className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                          <span>{t("nav.my_units", "My Units")}</span>
                        </Link>
                        <Link
                          role="menuitem"
                          to="/access-control"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                        >
                          <KeyRound className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                          <span>{t("nav.pin_code", "PIN Code")}</span>
                        </Link>
                        <Link
                          role="menuitem"
                          to="/billing"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                        >
                          <ReceiptText className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                          <span>{t("nav.billing", "Invoices & Payments")}</span>
                        </Link>
                        <Link
                          role="menuitem"
                          to="/support"
                          onClick={() => setMenuOpen(false)}
                          className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                        >
                          <Headphones className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                          <span>{t("nav.support", "Support")}</span>
                        </Link>
                      </>
                    )}

                    {hasAnyRole(user?.roles || [], ADMIN_ROLES) && (
                      <Link
                        role="menuitem"
                        to="/admin-users"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                      >
                        <LayoutDashboard className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                        <span>{t("nav.admin_console", "System Admin")}</span>
                      </Link>
                    )}

                    {hasAnyRole(user?.roles || [], OPERATIONS_ROLES) && (
                      <Link
                        role="menuitem"
                        to="/ops-overview"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                      >
                        <LayoutDashboard className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                        <span>{t("nav.business_operations", "Business Operations")}</span>
                      </Link>
                    )}

                    {isManager && (
                      <Link
                        role="menuitem"
                        to="/manager-dashboard"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                      >
                        <LayoutDashboard className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                        <span>{t("nav.manager_ops", "Facility Operations")}</span>
                      </Link>
                    )}

                    {isStaff && !isAdmin && !isOperations && !isManager && (
                      <Link
                        role="menuitem"
                        to="/staff-dashboard"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                      >
                        <LayoutDashboard className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                        <span>{t("nav.staff_portal", label("Bàn làm việc nhân viên", "Staff Dashboard"))}</span>
                      </Link>
                    )}
                  </div>

                  <button
                    role="menuitem"
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>{t("nav.sign_out", "Sign out")}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Link
                to="/login"
                className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-semibold text-zinc-950 transition-colors hover:border-[#B9BECB] hover:bg-[#F4F5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100 dark:hover:border-zinc-600 dark:hover:bg-zinc-800 dark:focus-visible:ring-offset-[#09090B] sm:px-3.5"
              >
                {t("nav.sign_in", "Sign in")}
              </Link>
              <Link
                to="/register"
                className="hidden h-9 items-center justify-center whitespace-nowrap bastion-chamfer-sm bg-[#18181B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:bg-[#2563EB] dark:text-white dark:hover:bg-[#3B82F6] dark:focus-visible:ring-offset-[#09090B] sm:inline-flex"
              >
                {t("nav.register", "Register")}
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer (< 1024px) */}
      {!shouldHideCustomerNav && mobileMenuOpen && (
        <nav
          id="mobile-customer-nav"
          aria-label={label("Menu di động", "Mobile navigation")}
          className="border-t border-[#D4D7DF] bg-white px-4 py-3 shadow-[0_16px_36px_rgba(9,9,11,0.12)] dark:border-zinc-800 dark:bg-[#09090B] lg:hidden"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {NAV_DEFINITIONS.map((item) => {
              const Icon = item.icon;
              const isActive = item.key === resolvedActive;
              return (
                <Link
                  key={item.key}
                  to={item.to}
                  aria-current={isActive ? "page" : undefined}
                  onClick={(e) => handleProtectedNav(e, item)}
                  className={`flex min-h-11 items-center gap-3 rounded-md px-3.5 py-2.5 text-sm transition-colors ${
                    isActive
                      ? MOBILE_ACTIVE_CLASS[item.style]
                      : "font-medium text-zinc-700 hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t(item.labelKey, isVi ? item.fallbackVi : item.fallbackEn)}</span>
                </Link>
              );
            })}

            <Link
              to="/support"
              aria-current={resolvedActive === "support" ? "page" : undefined}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex min-h-11 items-center gap-3 rounded-md px-3.5 py-2.5 text-sm transition-colors ${
                resolvedActive === "support"
                  ? MOBILE_ACTIVE_CLASS.soft
                  : "font-medium text-zinc-700 hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-white"
              }`}
            >
              <Headphones className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t("nav.support", "Support")}</span>
            </Link>

            {isCustomerOnly && (
              <Link
                to="/billing"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-11 items-center gap-3 rounded-md px-3.5 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-white"
              >
                <ReceiptText className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t("nav.billing", "Invoices & Payments")}</span>
              </Link>
            )}

            {/* Mobile Language & Auth Controls (< 640px) */}
            <div className="mt-2 flex flex-col gap-2.5 border-t border-[#E4E6EC] pt-3 sm:hidden dark:border-zinc-800">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                  {label("Ngôn ngữ", "Language")}
                </span>
                <LanguageSwitcher />
              </div>

              {!user && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-10 items-center justify-center rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-semibold text-zinc-950 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
                  >
                    {t("nav.sign_in", "Sign in")}
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-h-10 items-center justify-center bastion-chamfer-sm bg-[#18181B] px-3 text-xs font-semibold text-white dark:bg-[#2563EB]"
                  >
                    {t("nav.register", "Register")}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </nav>
      )}

      {/* Bilingual Alert 1: Missing Phone / CCCD for Google OAuth customers */}
      {isCustomerOnly && (!user?.phoneNumber || !user?.identityNumber) && (
        <div
          role="alert"
          className="border-t border-amber-300 bg-amber-50 px-4 py-2.5 text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-100"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              <span>
                {isVi ? (
                  <>
                    Tài khoản của bạn chưa cập nhật đầy đủ <strong>Số điện thoại</strong> và{" "}
                    <strong>Số CCCD</strong>. Vui lòng hoàn tất để đặt kho và check-in.
                  </>
                ) : (
                  <>
                    Your account is missing a verified <strong>Phone Number</strong> and{" "}
                    <strong>National ID (CCCD)</strong>. Please update them to book and check in.
                  </>
                )}
              </span>
            </div>
            <Link
              to="/profile"
              className="rounded-lg bg-amber-700 px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-900 dark:bg-amber-400 dark:text-zinc-950 dark:hover:bg-amber-300"
            >
              {label("Cập nhật ngay", "Update Now")}
            </Link>
          </div>
        </div>
      )}

      {/* Bilingual Alert 2: Overdue Rent Debt -> PIN Suspended */}
      {isCustomerOnly && user?.hasOverdueRentDebt && (
        <div
          role="alert"
          className="border-t border-rose-700 bg-rose-600 px-4 py-2.5 text-white dark:bg-rose-700"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <div className="flex items-center gap-2 tabular-nums">
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isVi ? (
                  <>
                    <strong>CẢNH BÁO QUÁ HẠN:</strong> Bạn có {user.overdueAgreementCount || 1} hợp đồng quá hạn (
                    <strong>{formatCurrency(user.totalOverdueRentAmount || 0)}</strong>). Mã PIN mở kho đang bị tạm khóa — vui lòng thanh toán để mở lại kho.
                  </>
                ) : (
                  <>
                    <strong>OVERDUE ALERT:</strong> You have {user.overdueAgreementCount || 1} overdue agreement(s) (
                    <strong>{formatCurrency(user.totalOverdueRentAmount || 0)}</strong>). Unit PIN access is temporarily locked — settle now to restore access.
                  </>
                )}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to="/my-units"
                className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-bold text-rose-700 transition-colors hover:bg-rose-50"
              >
                {label("Gia hạn / Thanh toán ngay", "Pay / Renew Now")}
              </Link>
              <Link
                to="/billing"
                className="rounded-lg border border-white/50 px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-rose-700"
              >
                {label("Xem hóa đơn", "View Invoices")}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Bilingual Alert 3: Negative Deposit Settlement Debt */}
      {isCustomerOnly && user?.hasNegativeDepositDebt && (
        <div
          role="alert"
          className="border-t border-red-700 bg-red-600 px-4 py-2.5 text-white dark:bg-red-700"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <div className="flex items-center gap-2 tabular-nums">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isVi ? (
                  <>
                    <strong>CẢNH BÁO CÔNG NỢ:</strong> Tiền cọc sau nghiệm thu trả kho đang bị âm{" "}
                    <strong>{formatCurrency(user.totalNegativeDebtAmount || 0)}</strong>. Vui lòng thanh toán để tất toán hợp đồng.
                  </>
                ) : (
                  <>
                    <strong>BALANCE DUE:</strong> Your post-inspection deposit balance is negative by{" "}
                    <strong>{formatCurrency(user.totalNegativeDebtAmount || 0)}</strong>. Please settle via VietQR to close your agreement.
                  </>
                )}
              </span>
            </div>
            <Link
              to="/billing"
              className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-bold text-red-700 transition-colors hover:bg-red-50"
            >
              {label("Thanh toán VietQR ngay", "Pay via VietQR")}
            </Link>
          </div>
        </div>
      )}

      {/* Bilingual Alert 4: SignalR Real-Time Notice */}
      {liveNotice && (
        <div
          role="status"
          className="border-t border-amber-300 bg-amber-50 px-4 py-2.5 text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-100"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              <span>
                <strong className="font-bold">{liveNotice.title}</strong>
                {liveNotice.message ? ` — ${liveNotice.message}` : ""}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to={isCustomerOnly ? "/billing" : "/notifications"}
                onClick={() => setLiveNotice(null)}
                className="rounded-lg bg-amber-700 px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-amber-800 dark:bg-amber-400 dark:text-zinc-950 dark:hover:bg-amber-300"
              >
                {isCustomerOnly ? label("Xem hóa đơn", "View Invoices") : label("Xem thông báo", "View Notifications")}
              </Link>
              <button
                type="button"
                onClick={() => setLiveNotice(null)}
                className="rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-amber-900 transition-colors hover:bg-amber-200/70 dark:text-amber-200 dark:hover:bg-amber-900/60 cursor-pointer"
              >
                {label("Đóng", "Dismiss")}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export default Header;
