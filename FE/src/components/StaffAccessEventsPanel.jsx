import { useCallback, useEffect, useRef, useState } from "react";
import staffRentalApi from "../services/api/staffRentalApi";
import { useLanguage } from "../context/LanguageContext";

const PAGE_SIZE = 20;
const RESULT_OPTIONS = ["", "success", "denied", "failed"];

const RESULT_STYLES = {
  success: "border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300",
  denied: "border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300",
  failed: "border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300",
};

function formatDateTime(value, isVi) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(isVi ? "vi-VN" : "en-US");
}

export default function StaffAccessEventsPanel({ facilityId = "" }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const formatResultLabel = (value) => {
    switch (String(value || "").toLowerCase()) {
      case "success":
        return tr("Thành công", "Success");
      case "denied":
        return tr("Từ chối", "Denied");
      case "failed":
        return tr("Thất bại", "Failed");
      default:
        return value || "—";
    }
  };
  const [events, setEvents] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const params = { page, pageSize: PAGE_SIZE };
      if (facilityId) params.facilityId = Number(facilityId);
      if (result) params.result = result;
      const data = await staffRentalApi.getAccessEvents(params);
      if (currentRequest !== requestId.current) return;
      setEvents(Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : []);
      setTotalPages(Number(data?.totalPages) || 0);
    } catch (err) {
      if (currentRequest !== requestId.current) return;
      setEvents([]);
      setTotalPages(0);
      setError(err?.message || tr("Không thể tải nhật ký ra vào.", "Unable to load access events."));
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [facilityId, page, result]);

  useEffect(() => {
    load();
    return () => {
      requestId.current++;
    };
  }, [load]);

  useEffect(() => {
    setPage(1);
  }, [facilityId, result]);

  return (
    <section className="mt-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
        <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">{t("staff.access_events", "Nhật ký ra vào")}</h2>
        <div className="flex items-center gap-2">
          <select
            value={result}
            onChange={(event) => setResult(event.target.value)}
            aria-label={t("staff.access_result", "Kết quả")}
            className="h-9 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 outline-none focus:border-[#2563EB]"
          >
            {RESULT_OPTIONS.map((option) => (
              <option key={option || "all"} value={option}>
                {option ? formatResultLabel(option) : t("common.all", tr("Tất cả", "All"))}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="h-9 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-3 text-xs font-semibold text-zinc-800 dark:text-zinc-200 transition-colors hover:bg-zinc-200/60 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
          >
            {loading ? tr("Đang tải...", "Refreshing...") : tr("Làm mới", "Refresh")}
          </button>
        </div>
      </div>

      {loading && <p role="status" className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">{t("common.loading", "Đang tải...")}</p>}
      {error && <p role="alert" className="mt-3 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">{error}</p>}
      {!loading && !error && events.length === 0 && (
        <p className="mt-4 rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
          {t("common.no_data", "Không có dữ liệu")}
        </p>
      )}

      {!error && events.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E4E6EC] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th className="py-2 pr-3 font-bold">{t("table.time", "Thời gian")}</th>
                <th className="py-2 pr-3 font-bold">{t("table.unit", "Ô kho")}</th>
                <th className="py-2 pr-3 font-bold">{t("table.access_point", "Điểm truy cập")}</th>
                <th className="py-2 pr-3 font-bold">{t("table.actor", "Người thực hiện")}</th>
                <th className="py-2 pr-3 font-bold">{t("table.result", "Kết quả")}</th>
                <th className="py-2 font-bold">{t("table.reason", "Lý do")}</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => {
                const key = String(event.result || "").toLowerCase();
                return (
                  <tr key={event.id} className="border-b border-[#E4E6EC]/70 dark:border-zinc-800/70 align-top">
                    <td className="py-2.5 pr-3 whitespace-nowrap font-mono tabular-nums text-zinc-600 dark:text-zinc-400">{formatDateTime(event.occurredAt, isVi)}</td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums font-semibold text-zinc-950 dark:text-zinc-100">
                      {event.unitCode || "—"}
                      {event.agreementNo && <span className="block text-[11px] font-normal text-zinc-500 dark:text-zinc-400">{event.agreementNo}</span>}
                    </td>
                    <td className="py-2.5 pr-3 text-zinc-700 dark:text-zinc-300">{event.accessPointName || "—"}</td>
                    <td className="py-2.5 pr-3 text-zinc-700 dark:text-zinc-300">{event.actorName || "—"}</td>
                    <td className="py-2.5 pr-3">
                      <span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-bold ${RESULT_STYLES[key] || "border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-600 dark:text-zinc-400"}`}>
                        {formatResultLabel(event.result)}
                      </span>
                    </td>
                    <td className="py-2.5 text-zinc-500 dark:text-zinc-400">{event.reason || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-2 text-xs">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={loading || page <= 1}
            className="h-9 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-3 font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
          >
            ‹
          </button>
          <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">{page} / {totalPages}</span>
          <button
            type="button"
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            disabled={loading || page >= totalPages}
            className="h-9 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-3 font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
          >
            ›
          </button>
        </div>
      )}
    </section>
  );
}
