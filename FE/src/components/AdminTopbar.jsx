import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, ChevronDown, Box, Users, History, Scale, UserCog } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import LanguageSwitcher from "./LanguageSwitcher";
import ThemeSwitcher from "./ThemeSwitcher";
import NotificationBell from "./NotificationBell";
import { BrandLogo } from "./BrandLogo";

const adminNavigation = {
  "admin-users": ["Users & Roles", Users],
  "admin-audit-log": ["Audit & Login Logs", History],
  "admin-compensation-claims": ["Compensation Audit", Scale],
};

export default function AdminTopbar({
  profile, pageTitle, navGroups = [], activeId, onToggleMobileSidebar, logout }) {
  const navigate = useNavigate();
  const { t, lang, formatDate } = useLanguage();
  const isVi = lang === "vi";
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!profileOpen) return;
    const closeOutside = (event) => {
      if (profileOpen && !dropdownRef.current?.contains(event.target)) {
        setProfileOpen(false);
      }
    };
    const closeEscape = (event) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [profileOpen]);

  const initial = (profile?.name || "U").charAt(0).toUpperCase();
  const defaultTitle = profile?.isOperations
    ? isVi
      ? "Cổng Điều hành Kinh doanh"
      : "Business Operations Console"
    : isVi
    ? "Cổng Quản trị Cơ sở"
    : "Management Console";

  return (
    <header className="admin-topbar">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          className="admin-icon-button lg:hidden"
          aria-label={isVi ? "Mở/đóng menu điều hướng" : "Toggle navigation menu"}
        >
          <Menu size={21} />
        </button>
        {profile?.isAdmin ? (
          <Link to="/admin-users" className="reference-brand no-underline">
            <BrandLogo size="sm" subtitle={t("admin.console", "Admin Console")} />
          </Link>
        ) : (
          <div className="flex min-w-0 items-center gap-2.5">
            <h1 className="font-display truncate text-[15px] font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
              {pageTitle || defaultTitle}
            </h1>
            {profile?.isOperations && (
              <span className="hidden rounded-xs border border-[#2563EB]/30 bg-[#EFF6FF] dark:bg-[#2563EB]/15 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#1D4ED8] dark:text-[#60A5FA] dark:border-[#3B82F6]/35 sm:inline-block">
                SYS-OPS
              </span>
            )}
          </div>
        )}
      </div>

      {profile?.isAdmin && (
        <nav className="reference-nav" aria-label={isVi ? "Điều hướng quản trị" : "Admin navigation"}>
          {navGroups.flatMap((group) => group.items).map((item) => {
            const [fallbackLabel, Icon] = adminNavigation[item.id] || [item.label, Box];
            const label = item.label || fallbackLabel;
            return (
              <Link key={item.id} to={item.to} aria-current={activeId === item.id ? "page" : undefined}>
                <Icon size={19} strokeWidth={1.5} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      )}

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        {!profile?.isAdmin && (
          <span className="hidden text-xs font-medium text-slate-500 xl:inline">
            {formatDate(new Date(), { dateStyle: "long" })}
          </span>
        )}

        {/* Central Language Switcher [ VIE | ENG ] */}
        <ThemeSwitcher />
        <LanguageSwitcher className="mx-1" />
        <NotificationBell />

        <div
          className="relative"
          ref={dropdownRef}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setProfileOpen(false);
          }}
        >
          <button
            ref={triggerRef}
            type="button"
            aria-expanded={profileOpen}
            aria-controls="admin-profile-menu"
            onClick={() => setProfileOpen(!profileOpen)}
            className="admin-profile-trigger cursor-pointer"
          >
            <span className="admin-avatar overflow-hidden flex items-center justify-center">
              {profile?.avatarUrl ? (
                <img src={profile.avatarUrl} alt="Avatar" className="h-full w-full object-cover rounded-full" />
              ) : (
                initial
              )}
            </span>
            <span className="hidden text-left sm:block">
              <strong>{profile?.name || (isVi ? "Tài khoản" : "Account")}</strong>
              <small>{profile?.role || (isVi ? "Quản trị viên" : "Administrator")}</small>
            </span>
            <ChevronDown size={14} className="text-slate-400" />
          </button>
          {profileOpen && (
            <div id="admin-profile-menu" className="admin-profile-menu">
              <div className="border-b border-slate-100 dark:border-zinc-800 px-3 py-2.5">
                <strong className="block truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">{profile?.name}</strong>
                <span className="block truncate text-[11px] text-slate-500 dark:text-zinc-400">{profile?.email}</span>
              </div>
              <Link
                to="/profile"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition border-b border-[#E4E6EC] dark:border-zinc-800"
              >
                <UserCog className="h-4 w-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                {t("nav.profile", "Hồ sơ cá nhân")}
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout?.();
                  navigate("/login");
                }}
              >
                {t("nav.sign_out", "Sign out")}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
