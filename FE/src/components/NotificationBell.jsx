import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useNotifications } from "../context/NotificationContext";
import {
  NOTIFICATION_PAGINATION,
  formatRelativeTime,
  getNotificationMeta,
  resolveNotificationTarget,
} from "../constants/notificationConstants";

const COLOR_BADGE_MAP = {
  emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  rose: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
  blue: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
  indigo: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
};

export default function NotificationBell() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { items, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  if (!user) return null;

  const previewItems = items.slice(0, NOTIFICATION_PAGINATION.BELL_PREVIEW_SIZE);
  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount);

  const handleItemClick = async (item) => {
    if (!item.isRead) {
      await markAsRead(item.id);
    }
    setOpen(false);
    navigate(resolveNotificationTarget(item, user?.roles));
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("notifications.title", "Thông báo")}
        className="relative flex h-9 w-9 items-center justify-center rounded-md border border-[#D4D7DF] bg-white text-zinc-700 transition-colors hover:border-[#B9BECB] hover:bg-[#F4F5F8] hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-200 dark:hover:border-zinc-700 dark:hover:bg-zinc-900 dark:focus-visible:ring-offset-[#09090B] cursor-pointer"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex min-w-[18px] h-[18px] items-center justify-center rounded-sm bg-[#DC2626] px-1 font-mono text-[10px] font-bold tabular-nums text-white">
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="fixed inset-x-3 top-[68px] z-[80] max-w-[calc(100vw-24px)] rounded-lg border border-[#D4D7DF] bg-white shadow-[0_16px_40px_rgba(9,9,11,0.16)] dark:border-zinc-800 dark:bg-[#18181B] dark:shadow-[0_16px_40px_rgba(0,0,0,0.68)] overflow-hidden sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[380px] sm:max-w-none"
        >
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {t("notifications.title", "Thông báo")}
              </span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                  {unreadCount}
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={unreadCount === 0}
              onClick={() => markAllAsRead()}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 disabled:opacity-40 dark:text-blue-400 cursor-pointer disabled:cursor-default"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {t("notifications.mark_all_read", "Đánh dấu đã đọc tất cả")}
            </button>
          </div>

          <div className="max-h-[380px] overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800">
            {previewItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {t("notifications.empty", "Chưa có thông báo nào.")}
              </div>
            ) : (
              previewItems.map((item) => {
                const meta = getNotificationMeta(item.templateCode);
                const iconClass = COLOR_BADGE_MAP[meta.color] || COLOR_BADGE_MAP.blue;
                const isPricingUpdate =
                  item.templateCode === "price_rate_updated" || item.templateCode === "fee_rule_updated";
                const isIncomingTransfer = String(item.templateCode || "").startsWith("incoming_cross_facility_transfer_");

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/70 cursor-pointer ${
                      !item.isRead ? "bg-blue-50/50 dark:bg-blue-950/20" : ""
                    }`}
                  >
                    <div className="relative shrink-0 mt-0.5">
                      {!item.isRead && (
                        <span className="absolute -left-2 top-3 h-1.5 w-1.5 rounded-full bg-blue-600" />
                      )}
                      <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${iconClass}`}>
                        <span className="material-symbols-outlined text-[17px]">{meta.icon}</span>
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className={`text-xs leading-snug ${!item.isRead ? "font-bold text-zinc-900 dark:text-zinc-100" : "font-semibold text-zinc-700 dark:text-zinc-300"}`}>
                          {item.title}
                        </p>
                      </div>
                      {item.message && (
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                          {item.message}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
                          {formatRelativeTime(item.createdAt, lang)}
                        </span>
                        {isPricingUpdate && item.data?.validFrom && (
                          <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            {lang === "vi" ? "Hiệu lực:" : "Effective:"} {item.data.validFrom}
                          </span>
                        )}
                        {item.data?.promoCode && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            {lang === "vi" ? "Mã:" : "Code:"} {item.data.promoCode}
                          </span>
                        )}
                        {item.data?.scopeLabel && (
                          <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                            {item.data.scopeLabel}
                          </span>
                        )}
                        {isIncomingTransfer && (
                          <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                            {lang === "vi" ? "Chuyển cơ sở" : "Facility Transfer"}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/80 px-4 py-2.5 text-center">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate("/notifications");
              }}
              className="text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
            >
              {t("notifications.view_all", "Xem tất cả thông báo")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
