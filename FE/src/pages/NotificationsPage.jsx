import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useNotifications } from "../context/NotificationContext";
import notificationApi from "../services/api/notificationApi";
import {
  ADMIN_ROLES,
  CUSTOMER_ROLES,
  MANAGER_ROLES,
  OPERATIONS_ROLES,
  STAFF_ROLES,
  getDefaultRouteForUser,
  hasAnyRole,
} from "../constants/roles";
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CATEGORY_META,
  NOTIFICATION_PAGINATION,
  formatRelativeTime,
  getNotificationMeta,
  resolveNotificationTarget,
} from "../constants/notificationConstants";

const COLOR_BADGE_MAP = {
  emerald: "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  amber: "border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  rose: "border border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300",
  blue: "border border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/15 dark:text-[#93C5FD]",
  indigo: "border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300",
};

export default function NotificationsPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const { items: contextItems, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const navigate = useNavigate();

  const userRoles = user?.roles || [];
  const isInternalEmployee =
    hasAnyRole(userRoles, [...ADMIN_ROLES, ...OPERATIONS_ROLES, ...MANAGER_ROLES, ...STAFF_ROLES]) &&
    !hasAnyRole(userRoles, CUSTOMER_ROLES);
  const defaultHomeRoute = user ? getDefaultRouteForUser(user) : "/";

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [category, setCategory] = useState(NOTIFICATION_CATEGORIES.ALL);
  const [pageNumber, setPageNumber] = useState(NOTIFICATION_PAGINATION.DEFAULT_PAGE);
  const [pageData, setPageData] = useState({
    items: [],
    totalCount: 0,
    totalPages: 1,
    pageNumber: 1,
    pageSize: NOTIFICATION_PAGINATION.DEFAULT_PAGE_SIZE,
  });
  const [loading, setLoading] = useState(true);

  const loadPage = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationApi.getNotifications({
        pageNumber,
        pageSize: NOTIFICATION_PAGINATION.DEFAULT_PAGE_SIZE,
        unreadOnly: unreadOnly ? true : undefined,
      });
      setPageData(res);
    } finally {
      setLoading(false);
    }
  }, [pageNumber, unreadOnly]);

  useEffect(() => {
    loadPage();
  }, [loadPage, contextItems?.[0]?.id]);

  const filteredItems = useMemo(() => {
    const list = pageData.items || [];
    if (category === NOTIFICATION_CATEGORIES.ALL) return list;
    return list.filter((item) => getNotificationMeta(item.templateCode).category === category);
  }, [pageData.items, category]);

  const handleOpenItem = async (item) => {
    if (!item.isRead) {
      await markAsRead(item.id);
      setPageData((prev) => ({
        ...prev,
        items: prev.items.map((entry) => (entry.id === item.id ? { ...entry, isRead: true } : entry)),
      }));
    }
    navigate(resolveNotificationTarget(item, user?.roles));
  };

  const handleMarkAll = async () => {
    await markAllAsRead();
    setPageData((prev) => ({
      ...prev,
      items: prev.items.map((entry) => ({ ...entry, isRead: true })),
    }));
  };

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="notifications" hideCustomerNav={isInternalEmployee} />

      {/* Full-Width Obsidian Notifications Header Band */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto flex max-w-4xl flex-wrap items-end justify-between gap-4 px-4 py-6 sm:px-6">
          <div className="space-y-2">
            {isInternalEmployee && (
              <Link
                to={defaultHomeRoute}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:text-white"
              >
                {lang === "vi" ? "← Quay về bảng điều khiển" : "← Back to Dashboard"}
              </Link>
            )}
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center bastion-chamfer-sm bg-[#2563EB] text-white">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-black tracking-tight text-white">
                  {t("notifications.inbox_title", "Hộp thư thông báo")}
                </h1>
                <p className="text-xs text-zinc-300">
                  {t("notifications.unread_summary", "Chưa đọc")}:{" "}
                  <strong className="font-mono text-white tabular-nums">{unreadCount}</strong>
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={handleMarkAll}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-zinc-700 bg-[#09090B] px-3.5 py-2 text-xs font-bold text-zinc-100 transition hover:border-[#3B82F6] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] disabled:opacity-40 cursor-pointer disabled:cursor-default"
          >
            <CheckCheck className="h-4 w-4 text-[#3B82F6]" />
            {t("notifications.mark_all_read", "Đánh dấu đã đọc tất cả")}
          </button>
        </div>
      </section>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D7DF] bg-white p-3 dark:border-zinc-800 dark:bg-[#121216]">
          <div className="flex flex-wrap items-center gap-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setCategory(NOTIFICATION_CATEGORIES.ALL)}
              className={`rounded-md border px-3 py-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                category === NOTIFICATION_CATEGORIES.ALL
                  ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                  : "border-transparent text-zinc-600 hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
              }`}
            >
              {t("common.all", "Tất cả")}
            </button>
            {Object.entries(NOTIFICATION_CATEGORY_META).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCategory(key)}
                className={`rounded-md border px-3 py-1.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                  category === key
                    ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                    : "border-transparent text-zinc-600 hover:bg-[#F4F5F8] hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
                }`}
              >
                {lang === "en" ? meta.labelEn || meta.label : meta.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => {
                setUnreadOnly(e.target.checked);
                setPageNumber(1);
              }}
              className="h-4 w-4 rounded border-[#D4D7DF] accent-[#2563EB] focus:ring-[#2563EB]"
            />
            {t("notifications.unread_only", "Chỉ hiện chưa đọc")}
          </label>
        </div>

        <div className="rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216] divide-y divide-[#E4E6EC] dark:divide-zinc-800 overflow-hidden">
          {loading ? (
            <div className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">{t("common.loading", "Đang tải...")}</div>
          ) : filteredItems.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {t("notifications.empty", "Không có thông báo nào phù hợp.")}
            </div>
          ) : (
            filteredItems.map((item) => {
              const meta = getNotificationMeta(item.templateCode);
              const iconClass = COLOR_BADGE_MAP[meta.color] || COLOR_BADGE_MAP.blue;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenItem(item)}
                  className={`w-full text-left px-5 py-4 flex items-start gap-3.5 transition-colors hover:bg-[#F4F5F8] dark:hover:bg-[#18181B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB] cursor-pointer ${
                    !item.isRead ? "bg-[#EFF6FF]/60 dark:bg-[#2563EB]/10" : ""
                  }`}
                >
                  <div className="relative shrink-0 mt-0.5">
                    {!item.isRead && (
                      <span className="absolute -left-2.5 top-3.5 h-2 w-2 rounded-full bg-[#2563EB] dark:bg-[#3B82F6]" />
                    )}
                    <span className={`flex h-9 w-9 items-center justify-center rounded-md ${iconClass}`}>
                      <span className="material-symbols-outlined text-[18px]">{meta.icon}</span>
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className={`text-sm ${!item.isRead ? "font-bold text-zinc-950 dark:text-white" : "font-semibold text-zinc-700 dark:text-zinc-300"}`}>
                        {item.title}
                      </h2>
                      <span className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                        {formatRelativeTime(item.createdAt, lang)}
                      </span>
                    </div>
                    {item.message && (
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{item.message}</p>
                    )}
                    {(item.data?.promoCode || item.data?.scopeLabel) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {item.data?.promoCode && (
                          <span className="inline-flex items-center rounded-xs border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300">
                            {lang === "vi" ? "Mã:" : "Code:"} {item.data.promoCode}
                          </span>
                        )}
                        {item.data?.scopeLabel && (
                          <span className="inline-flex items-center rounded-xs border border-[#D4D7DF] bg-[#F4F5F8] px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300">
                            {item.data.scopeLabel}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {(pageData.totalPages || 1) > 1 && (
          <div className="flex items-center justify-center gap-2 text-xs font-bold">
            <button
              type="button"
              disabled={pageNumber <= 1}
              onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
              className="min-h-[36px] rounded-md border border-[#D4D7DF] bg-white px-3.5 py-1.5 text-zinc-800 hover:border-[#18181B] disabled:opacity-40 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-200 cursor-pointer"
            >
              {t("common.prev", "Trước")}
            </button>
            <span className="font-mono text-zinc-600 tabular-nums dark:text-zinc-400">
              {pageNumber} / {pageData.totalPages}
            </span>
            <button
              type="button"
              disabled={pageNumber >= (pageData.totalPages || 1)}
              onClick={() => setPageNumber((p) => p + 1)}
              className="min-h-[36px] rounded-md border border-[#D4D7DF] bg-white px-3.5 py-1.5 text-zinc-800 hover:border-[#18181B] disabled:opacity-40 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-200 cursor-pointer"
            >
              {t("common.next", "Sau")}
            </button>
          </div>
        )}
      </main>

      {!isInternalEmployee && <Footer />}
    </div>
  );
}
