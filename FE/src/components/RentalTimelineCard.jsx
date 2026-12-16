import { useMemo } from "react";
import { useLanguage } from "../context/LanguageContext";
import { buildRentalTimelineModel } from "../utils/rentalTimelineUtils";

const TONE_CLASSES = {
  accent: {
    icon: "text-[#2563EB] dark:text-[#60A5FA]",
    value: "text-[#1D4ED8] dark:text-[#93C5FD]",
    badge: "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/15 dark:text-[#93C5FD]",
    bar: "bg-[#2563EB] dark:bg-[#3B82F6]",
  },
  success: {
    icon: "text-[#059669] dark:text-[#34D399]",
    value: "text-[#065F46] dark:text-[#6EE7B7]",
    badge: "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#6EE7B7]",
    bar: "bg-[#059669] dark:bg-[#34D399]",
  },
  warning: {
    icon: "text-[#D97706] dark:text-[#FBBF24]",
    value: "text-[#92400E] dark:text-[#FCD34D]",
    badge: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] dark:border-amber-800 dark:bg-amber-950/60 dark:text-[#FCD34D]",
    bar: "bg-[#D97706] dark:bg-[#F59E0B]",
  },
  danger: {
    icon: "text-[#DC2626] dark:text-[#F87171]",
    value: "text-[#B91C1C] dark:text-[#FDA4AF]",
    badge: "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] dark:border-red-800 dark:bg-red-950/60 dark:text-[#FDA4AF]",
    bar: "bg-[#DC2626] dark:bg-[#EF4444]",
  },
  neutral: {
    icon: "text-zinc-500 dark:text-zinc-400",
    value: "text-zinc-950 dark:text-zinc-100",
    badge: "border-[#D4D7DF] bg-[#F4F5F8] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    bar: "bg-[#4F46E5] dark:bg-[#6366F1]",
  },
  muted: {
    icon: "text-zinc-400 dark:text-zinc-500",
    value: "text-zinc-600 dark:text-zinc-400",
    badge: "border-[#D4D7DF] bg-[#F4F5F8] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
    bar: "bg-zinc-500 dark:bg-zinc-400",
  },
};

function getTermTone(phase) {
  if (phase === "overdue" || phase === "cancelled") return "danger";
  if (phase === "expiring_soon" || phase === "due_today") return "warning";
  if (phase === "ended") return "success";
  if (phase === "upcoming") return "accent";
  return "accent";
}

export default function RentalTimelineCard({
  source,
  mode = "agreement",
  variant = "full",
  includeSeconds = false,
  loading = false,
  embedded = false,
  title,
  className = "",
}) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";

  const { termSummary, milestones, timeZone } = useMemo(
    () => buildRentalTimelineModel(source, { isVi, mode, includeSeconds }),
    [source, isVi, mode, includeSeconds]
  );

  if (!source) return null;

  const isCompact = variant === "compact";
  const phase = termSummary?.termStatus?.phase || "unknown";
  const termToneKey = getTermTone(phase);
  const termTone = TONE_CLASSES[termToneKey];
  const showProgressBar =
    mode === "agreement" &&
    termSummary?.startDateIso &&
    termSummary?.endDateIso &&
    termSummary?.termStatus?.totalDays != null;

  const heading =
    title ||
    (mode === "reservation"
      ? t("timeline.reservation_section_title", isVi ? "Mốc thời gian đơn đặt chỗ" : "Reservation Timeline")
      : t("timeline.section_title", isVi ? "Mốc thời gian & Thời hạn hợp đồng" : "Contract Timeline & Effective Dates"));

  const wrapperClasses = embedded
    ? `space-y-3.5 ${className}`
    : `rounded-lg border border-[#D4D7DF] bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-[#121216] space-y-4 ${className}`;

  return (
    <section aria-label={heading} className={`page-break-inside-avoid ${wrapperClasses}`}>
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] pb-3 dark:border-zinc-800">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[18px] text-[#2563EB] dark:text-[#3B82F6] shrink-0"
          >
            schedule
          </span>
          <h3 className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-zinc-800 dark:text-zinc-100 truncate">
            {heading}
          </h3>
          {loading && (
            <span
              className="material-symbols-outlined animate-spin text-[14px] text-[#2563EB] dark:text-[#60A5FA]"
              aria-label={t("common.loading", isVi ? "Đang đồng bộ..." : "Syncing...")}
            >
              progress_activity
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {termSummary?.durationLabel && termSummary.durationLabel !== "—" && (
            <span className="inline-flex items-center gap-1 rounded-sm border border-[#D4D7DF] bg-[#F4F5F8] px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-800 tabular-nums dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200">
              <span aria-hidden="true" className="material-symbols-outlined text-[13px] text-zinc-500 dark:text-zinc-400">
                date_range
              </span>
              {termSummary.durationLabel}
            </span>
          )}
          {mode === "agreement" && termSummary?.badgeLabel && (
            <span
              className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${termTone.badge}`}
            >
              {termSummary.badgeLabel}
            </span>
          )}
        </div>
      </div>

      {/* Contract Term Progress Bar (Agreement Mode) */}
      {showProgressBar && (
        <div className="rounded-md border border-[#E4E6EC] bg-[#F4F5F8] p-3 dark:border-zinc-800 dark:bg-[#18181B] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-zinc-600 dark:text-zinc-400">
              {t("timeline.effective_window", isVi ? "Hiệu lực hợp đồng:" : "Effective Term:")}{" "}
              <strong className="font-mono tabular-nums text-zinc-950 dark:text-zinc-100">
                <time dateTime={termSummary.startDateIso}>{termSummary.startDateLabel}</time>
                {" → "}
                <time dateTime={termSummary.endDateIso}>{termSummary.endDateLabel}</time>
              </strong>
            </span>
            <span className="font-mono text-[11px] font-bold text-zinc-700 tabular-nums dark:text-zinc-300">
              {termSummary.termStatus.progressPercent}%
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={termSummary.termStatus.progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t("timeline.term_progress", isVi ? "Tiến độ thời hạn hợp đồng" : "Contract term progress")}
            className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${termTone.bar}`}
              style={{ width: `${termSummary.termStatus.progressPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Milestones Grid */}
      <dl
        className={
          isCompact
            ? "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3"
            : "grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        }
      >
        {milestones.map((item) => {
          const style = TONE_CLASSES[item.tone] || TONE_CLASSES.neutral;
          const displayLabel = item.labelKey ? t(item.labelKey, item.label) : item.label;
          return (
            <div
              key={item.id}
              className="rounded-md border border-[#E4E6EC] bg-[#F4F5F8] p-3 dark:border-zinc-800 dark:bg-[#18181B] space-y-1 min-w-0"
            >
              <dt className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <span aria-hidden="true" className={`material-symbols-outlined text-[14px] shrink-0 ${style.icon}`}>
                  {item.icon}
                </span>
                <span className="truncate">{displayLabel}</span>
              </dt>
              <dd className={`font-mono text-xs font-bold tabular-nums break-words ${style.value}`}>
                {item.dateTime ? <time dateTime={item.dateTime}>{item.value}</time> : item.value}
              </dd>
              {item.subtext && (
                <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums truncate" title={item.subtext}>
                  {item.subtext}
                </p>
              )}
            </div>
          );
        })}
      </dl>

      {/* Timezone Transparency Caption */}
      <p className="flex items-center gap-1.5 text-[10px] text-zinc-500 dark:text-zinc-400">
        <span aria-hidden="true" className="material-symbols-outlined text-[13px]">public</span>
        <span>
          {t("timeline.timezone_note", isVi ? "Múi giờ hiển thị:" : "Displayed timezone:")}{" "}
          <span className="font-mono font-semibold text-zinc-700 dark:text-zinc-300">
            {timeZone}
          </span>
        </span>
      </p>
    </section>
  );
}
