import { useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext";

export default function NetworkStatusBanner() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [justRestored, setJustRestored] = useState(false);

  useEffect(() => {
    let timer;
    const handleOffline = () => {
      clearTimeout(timer);
      setJustRestored(false);
      setIsOnline(false);
    };
    const handleOnline = () => {
      setIsOnline(true);
      setJustRestored(true);
      timer = setTimeout(() => setJustRestored(false), 3500);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  if (isOnline && !justRestored) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-4 left-1/2 z-[9998] -translate-x-1/2 rounded-xl border px-4 py-2 text-xs font-bold shadow-lg backdrop-blur-md transition-all print:hidden ${
        !isOnline
          ? "border-rose-300 bg-rose-50/95 text-rose-800 dark:border-rose-800 dark:bg-rose-950/90 dark:text-rose-200"
          : "border-emerald-300 bg-emerald-50/95 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-200"
      }`}
    >
      <span className="inline-flex items-center gap-2">
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          {!isOnline ? "wifi_off" : "wifi"}
        </span>
        <span>
          {!isOnline
            ? isVi
              ? "Mất kết nối mạng — Vui lòng kiểm tra Wi-Fi / Internet trước khi thao tác."
              : "You are offline — Please check your internet connection."
            : isVi
            ? "Đã khôi phục kết nối mạng."
            : "Internet connection restored."}
        </span>
      </span>
    </div>
  );
}
