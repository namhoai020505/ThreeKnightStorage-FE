import { useLanguage } from "../context/LanguageContext";

export default function EmptyState({
  icon = "inbox",
  title,
  description,
  actionText = null,
  onAction = null,
  className = "",
}) {
  const { t } = useLanguage();
  const displayTitle = title ?? t("common.no_data", "Không có dữ liệu");
  const displayDesc = description ?? t("common.empty_description", "Hiện tại chưa có bản ghi nào để hiển thị.");

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-[#B9BECB] bg-white px-8 py-12 text-center dark:border-zinc-800 dark:bg-[#121216] ${className}`}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center bastion-chamfer-sm bg-[#18181B] text-[#F4F4F5] dark:bg-[#27272A] dark:text-[#3B82F6]">
        <span className="material-symbols-outlined text-[24px]">{icon}</span>
      </div>

      <h4 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">{displayTitle}</h4>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
        {displayDesc}
      </p>

      {actionText && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-[#3B82F6] dark:hover:text-white cursor-pointer"
        >
          <span>{actionText}</span>
        </button>
      )}
    </div>
  );
}
