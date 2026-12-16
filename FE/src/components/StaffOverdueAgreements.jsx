import { useLanguage } from "../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import staffAgreementService from "../api/staffAgreementService";
import StaffLockAccess from "./StaffLockAccess";
import { useAuth } from "../context/AuthContext";

function overdueDays(endDate) {
  if (!endDate) return null;
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(end.getTime())) return null;
  return Math.max(0, Math.floor((Date.now() - end.getTime()) / 86400000));
}

export default function StaffOverdueAgreements({ initialFacilityId = "" }) {
  const { t, lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const formatMoney = (value) => (value == null ? "—" : formatCurrency(value));
  const { user } = useAuth();
  const effectiveFacilityId = String(initialFacilityId || user?.facilityId || "");
  const [agreements, setAgreements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  async function load(id = effectiveFacilityId) {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const data = await staffAgreementService.getOverdueAgreements(id);
      if (currentRequest === requestId.current) setAgreements(data);
    } catch (err) {
      if (currentRequest === requestId.current) setError(err.message || tr("Không thể tải danh sách hợp đồng quá hạn.", "Unable to load overdue agreements."));
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  useEffect(() => {
    load(effectiveFacilityId);
    return () => { requestId.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveFacilityId]);

  return (
    <section className="mt-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">{t("nav.overdue", "Gia hạn & Quá hạn")}</h2>
          {!loading && (
            <span className="whitespace-nowrap rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 px-2 py-0.5 text-xs font-bold text-red-700 dark:text-red-300">
              <span className="font-mono tabular-nums">{agreements.length}</span> {tr("hợp đồng", "cases")}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => load(effectiveFacilityId)}
          disabled={loading}
          className="h-9 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-3 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer"
        >
          {loading ? tr("Đang tải...", "Refreshing...") : tr("Làm mới", "Refresh")}
        </button>
      </div>

      {loading && <p role="status" className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">{t("common.loading", "Đang tải...")}</p>}
      {error && <p role="alert" className="mt-3 rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">{t(error, error)}</p>}
      {!loading && !error && agreements.length === 0 && (
        <p className="mt-4 rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
          {t("common.no_data", "Không có dữ liệu")}
        </p>
      )}
      {!loading && !error && agreements.length > 0 && (
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {agreements.map((agreement) => {
            const days = overdueDays(agreement.endDate);
            return (
              <article key={agreement.agreementId} className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50/40 dark:bg-red-950/20 p-3.5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{agreement.agreementNo || `${tr("Hợp đồng", "Agreement")} #${agreement.agreementId}`}</h3>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400">{tr("Ô kho", "Unit")} <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-200">{agreement.unitCode || agreement.storageUnitId}</span></p>
                  </div>
                  <span className="whitespace-nowrap rounded-md border border-red-200 dark:border-red-900 bg-red-100 dark:bg-red-950/70 px-2 py-0.5 font-mono tabular-nums text-[11px] font-bold text-red-700 dark:text-red-300">
                    {days == null ? tr("Quá hạn", "Overdue") : tr(`${days} ngày`, `${days}d`)}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-x-2 gap-y-1 text-xs">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-200 truncate">{agreement.customerName || agreement.customerId}</span>
                  <span className="text-right font-mono tabular-nums text-zinc-500 dark:text-zinc-400">{agreement.customerPhone || "—"}</span>
                  <span className="text-zinc-500 dark:text-zinc-400">{tr("Hết hạn:", "End:")} <span className="font-mono tabular-nums">{agreement.endDate || "—"}</span></span>
                  <span className="text-right font-mono tabular-nums font-bold text-red-700 dark:text-red-400">{formatMoney(agreement.outstandingBalance)}</span>
                </div>
                {days > 1 && !["locked", "suspended", "revoked"].includes(String(agreement.credentialStatus).toLowerCase()) && (
                  <StaffLockAccess agreementId={agreement.agreementId} onLocked={() => load(effectiveFacilityId)} />
                )}
                {days != null && days <= 1 && (
                  <p className="mt-2 border-t border-red-200/60 dark:border-red-900/50 pt-2 text-[11px] text-zinc-600 dark:text-zinc-400">{t("staff.lock_eligible", "Khóa kho sau quá hạn 1 ngày.")}</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
