import React from "react";
import { Globe } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

export default function LanguageSwitcher({ className = "" }) {
  const { lang, setLang } = useLanguage();
  const isVi = lang === "vi";

  return (
    <div
      className={`inline-flex h-9 items-center gap-0.5 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-1 text-xs font-semibold transition-colors dark:border-zinc-800 dark:bg-[#121216] ${className}`}
      role="group"
      aria-label={isVi ? "Chọn ngôn ngữ" : "Language selector"}
    >
      <div className="hidden items-center px-1.5 text-zinc-500 dark:text-zinc-400 sm:flex" aria-hidden="true">
        <Globe className="h-3.5 w-3.5" />
      </div>

      <button
        type="button"
        onClick={() => setLang("vi")}
        aria-pressed={lang === "vi"}
        className={`inline-flex h-7 items-center rounded-sm px-2 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
          lang === "vi"
            ? "bg-[#18181B] text-white dark:bg-[#2563EB] dark:text-white"
            : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
        }`}
        title="Tiếng Việt"
      >
        VIE
      </button>

      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className={`inline-flex h-7 items-center rounded-sm px-2 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
          lang === "en"
            ? "bg-[#18181B] text-white dark:bg-[#2563EB] dark:text-white"
            : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
        }`}
        title="English"
      >
        ENG
      </button>
    </div>
  );
}
