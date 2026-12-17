import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lock,
  RefreshCw,
  Scale,
  X,
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import compensationClaimService from "../api/compensationClaimService";
import adminFacilityService from "../api/adminFacilityService";
import CompensationClaimDetailView, {
  CLAIM_STATUS_META,
  OFFSET_CONSENT_META,
} from "../components/CompensationClaimDetailView";

/**
 * System Administrator strictly READ-ONLY audit view for Compensation Claims.
 * Zero mutation buttons — all write actions return 403 for SystemAdministrator.
 * Strictly displays the 4 separate financial figures (never auto-computes or auto-caps — G3-POLICY-01).
 */
export default function AdminCompensationAudit() {
  const { t, lang, formatDate, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const formatDateTime = (val) => {
    if (!val) return "—";
    const parsed = new Date(val);
    return Number.isNaN(parsed.getTime())
      ? String(val)
      : formatDate(parsed, { dateStyle: "short", timeStyle: "short" });
  };

  // Displays exact backend figure without computing or capping (G3-POLICY-01)
  const formatAmountOrEmpty = (val) => {
    if (val == null || val === "") return tr("Chưa nhập", "Not entered");
    return formatCurrency(val);
  };

  const statusOptions = [
    { value: "", label: tr("Tất cả trạng thái", "All Statuses") },
    { value: "submitted", label: tr("Mới gửi", "Submitted") },
    { value: "evidence_gathering", label: tr("Thu thập chứng cứ", "Evidence Gathering") },
    { value: "under_assessment", label: tr("Đang đánh giá", "Under Assessment") },
    { value: "awaiting_final_approval", label: tr("Chờ duyệt cuối", "Awaiting Final Approval") },
    { value: "approved", label: tr("Đã duyệt cuối", "Approved") },
    { value: "partially_settled", label: tr("Chi một phần", "Partially Settled") },
    { value: "settled", label: tr("Đã quyết toán", "Settled") },
    { value: "rejected", label: tr("Từ chối", "Rejected") },
    { value: "withdrawn", label: tr("Khách rút đơn", "Withdrawn") },
  ];

  const getClaimStatusMeta = (status) => {
    const baseCls =
      CLAIM_STATUS_META[status]?.cls || "bg-slate-100 text-slate-700 border-slate-200";
    const labels = {
      submitted: tr("Mới gửi", "Submitted"),
      evidence_gathering: tr("Thu thập chứng cứ", "Evidence Gathering"),
      under_assessment: tr("Đang đánh giá", "Under Assessment"),
      awaiting_final_approval: tr("Chờ duyệt cuối", "Awaiting Final Approval"),
      escalated: tr("Chuyển cấp xử lý", "Escalated"),
      approved: tr("Đã duyệt cuối", "Approved"),
      rejected: tr("Từ chối", "Rejected"),
      partially_settled: tr("Đã chi một phần", "Partially Settled"),
      settled: tr("Đã quyết toán", "Settled"),
      withdrawn: tr("Khách rút đơn", "Withdrawn"),
    };
    return {
      label: labels[status] || status || "—",
      cls: baseCls,
    };
  };

  const getOffsetConsentMeta = (status) => {
    const key = status || "none";
    const baseCls =
      OFFSET_CONSENT_META[key]?.cls || "bg-slate-100 text-slate-600 border-slate-200";
    const labels = {
      none: tr("Không đề xuất cấn trừ", "No Offset Proposed"),
      pending_customer_consent: tr("Chờ khách đồng thuận", "Awaiting Consent"),
      consented: tr("Khách đã đồng ý", "Consented"),
      declined: tr("Khách từ chối", "Declined"),
    };
    return {
      label: labels[key] || key,
      cls: baseCls,
    };
  };

  const [facilities, setFacilities] = useState([]);
  const [filters, setFilters] = useState({
    facilityId: "",
    status: "",
    offsetConsentStatus: "",
    pageNumber: 1,
    pageSize: 20,
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [auditTrail, setAuditTrail] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    adminFacilityService.getFacilities({ PageSize: 100 }).then(
      (res) => setFacilities(res?.items || []),
      () => setFacilities([])
    );
  }, []);

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await compensationClaimService.getAdminClaimsAudit(filters);
      setData(res);
    } catch (err) {
      setError(
        err?.message ||
          tr(
            "Không thể tải danh sách kiểm toán hồ sơ bồi thường.",
            "Failed to load compensation claim audit list."
          )
      );
    } finally {
      setLoading(false);
    }
  }, [filters, isVi]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  async function openDetail(claimId) {
    setSelectedId(claimId);
    setDetail(null);
    setAuditTrail([]);
    setDetailLoading(true);
    setDetailError("");
    try {
      const [det, aud] = await Promise.all([
        compensationClaimService.getAdminClaimDetailAudit(claimId),
        compensationClaimService.getAdminClaimAuditTrail(claimId).catch(() => []),
      ]);
      setDetail(det);
      setAuditTrail(aud);
    } catch (err) {
      setDetailError(
        err?.message ||
          tr(
            "Không thể tải chi tiết kiểm toán hồ sơ.",
            "Failed to load claim audit details."
          )
      );
    } finally {
      setDetailLoading(false);
    }
  }

  const items = data?.items || [];

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
              {tr("Kiểm toán Hồ sơ Bồi thường", "Compensation Claim Audit")}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-sm bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 whitespace-nowrap">
              <Lock size={11} /> {tr("CHỈ ĐỌC", "READ-ONLY")}
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {tr(
              "Tra cứu toàn bộ hồ sơ khiếu nại sự cố cơ sở vật chất, 4 khoản tiền tách bạch, chứng từ hiện trường và lịch sử kiểm toán phục vụ đối soát hệ thống.",
              "Review all facility incident compensation claims, 4 separate financial figures, on-site evidence, and full audit trails for system auditing."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={loadClaims}
            disabled={loading}
            className="reference-refresh !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-600 dark:!text-zinc-300 hover:!bg-[#F4F5F8] dark:hover:!bg-zinc-800 hover:!text-zinc-950 dark:hover:!text-zinc-100"
            aria-label={tr("Làm mới", "Refresh")}
            title={tr("Làm mới", "Refresh")}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {/* Filter Bar */}
      <section className="reference-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filters.facilityId}
            onChange={(e) => setFilters({ ...filters, facilityId: e.target.value, pageNumber: 1 })}
            className="reference-select !w-auto !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
          >
            <option value="">{tr("Tất cả cơ sở", "All Facilities")}</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.code} — {f.name}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value, pageNumber: 1 })}
            className="reference-select !w-auto !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            value={filters.offsetConsentStatus}
            onChange={(e) =>
              setFilters({ ...filters, offsetConsentStatus: e.target.value, pageNumber: 1 })
            }
            className="reference-select !w-auto !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
          >
            <option value="">{tr("Tất cả trạng thái cấn trừ", "All Offset Consent Statuses")}</option>
            <option value="none">{tr("Không đề xuất cấn trừ", "No Offset Proposed")}</option>
            <option value="pending_customer_consent">
              {tr("Chờ khách đồng thuận", "Awaiting Customer Consent")}
            </option>
            <option value="consented">{tr("Khách đã đồng ý", "Customer Consented")}</option>
            <option value="declined">{tr("Khách từ chối", "Customer Declined")}</option>
          </select>
        </div>
      </section>

      {/* Read-Only Audit Table */}
      <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
        <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Scale size={16} className="text-[#2563EB] dark:text-[#3B82F6] shrink-0" />
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
              {tr(
                "Danh mục Hồ sơ Bồi thường (Toàn hệ thống — Chỉ đọc)",
                "Compensation Claims Directory (System-wide — Read-Only)"
              )}
            </h2>
          </div>
          {data && (
            <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
              {tr(`${data.totalCount} hồ sơ`, `${data.totalCount} claims`)}
            </span>
          )}
        </div>

        <div className="reference-table-scroll overflow-x-auto">
          <table className="reference-table w-full [&_th]:!px-2.5 [&_td]:!px-2.5">
            <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
              <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th scope="col" className="whitespace-nowrap">{tr("Mã hồ sơ", "Claim No.")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("Cơ sở & Khách hàng", "Facility & Customer")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("Tiêu đề", "Title")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("1. Yêu cầu", "1. Requested")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("2. Đánh giá", "2. Assessed")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("3. Cấn trừ", "3. Offset")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("4. Chi thực tế", "4. Cash Payout")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                <th scope="col" className="text-right !pr-4 whitespace-nowrap">{tr("Kiểm toán", "Audit")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {tr("Đang tải dữ liệu kiểm toán...", "Loading audit data...")}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {tr(
                      "Chưa có hồ sơ bồi thường nào khớp bộ lọc.",
                      "No compensation claims match the selected filters."
                    )}
                  </td>
                </tr>
              ) : (
                items.map((claim) => {
                  const st = getClaimStatusMeta(claim.status);
                  const oc = getOffsetConsentMeta(claim.offsetConsentStatus);
                  return (
                    <tr key={claim.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                      <td className="whitespace-nowrap">
                        <div className="font-mono text-xs font-bold tabular-nums text-zinc-950 dark:text-zinc-100">
                          {claim.claimNo}
                        </div>
                        <div className="font-mono text-[10px] tabular-nums text-zinc-500 dark:text-zinc-400">
                          {formatDateTime(claim.createdAt)}
                        </div>
                      </td>
                      <td className="text-xs">
                        <div className="font-semibold text-zinc-950 dark:text-zinc-100">
                          {claim.facilityName || tr(`Cơ sở #${claim.facilityId}`, `Facility #${claim.facilityId}`)}
                        </div>
                        <div className="text-zinc-500 dark:text-zinc-400">
                          {claim.customerName || `#${claim.customerId}`}
                        </div>
                      </td>
                      <td
                        className="text-xs max-w-[200px] truncate font-medium text-zinc-800 dark:text-zinc-200"
                        title={claim.title}
                      >
                        {claim.title}
                      </td>
                      <td className="font-mono text-xs tabular-nums font-semibold text-zinc-900 dark:text-zinc-200 whitespace-nowrap">
                        {formatAmountOrEmpty(claim.requestedAmount)}
                      </td>
                      <td className="font-mono text-xs tabular-nums font-semibold text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                        {formatAmountOrEmpty(claim.assessedAmount)}
                      </td>
                      <td className="text-xs whitespace-nowrap">
                        <div className="font-mono tabular-nums font-semibold text-amber-800 dark:text-amber-300">
                          {formatAmountOrEmpty(claim.offsetAmount ?? claim.offsetProposedAmount ?? 0)}
                        </div>
                        <span
                          className={`inline-block mt-0.5 rounded-sm border px-1.5 py-0.5 text-[9px] font-bold whitespace-nowrap ${oc.cls}`}
                        >
                          {oc.label}
                        </span>
                      </td>
                      <td className="font-mono text-xs tabular-nums font-semibold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                        {formatAmountOrEmpty(claim.cashPayoutAmount)}
                      </td>
                      <td className="whitespace-nowrap">
                        <span
                          className={`inline-block rounded-sm border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${st.cls}`}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="text-right pr-6 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openDetail(claim.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#18181B] dark:hover:border-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Eye size={13} /> {tr("Xem kiểm toán", "View Audit")}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {data && data.totalPages > 1 && (
          <div className="reference-pagination flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8]/60 dark:bg-[#18181B]/60">
            <span className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
              {tr(
                `Trang ${data.pageNumber} / ${data.totalPages} (${data.totalCount} hồ sơ)`,
                `Page ${data.pageNumber} / ${data.totalPages} (${data.totalCount} claims)`
              )}
            </span>
            <div className="reference-pagination-buttons">
              <button
                type="button"
                disabled={filters.pageNumber <= 1}
                onClick={() => setFilters({ ...filters, pageNumber: filters.pageNumber - 1 })}
                className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-40"
              >
                <ChevronLeft size={14} /> {tr("Trước", "Previous")}
              </button>
              <button
                type="button"
                disabled={filters.pageNumber >= data.totalPages}
                onClick={() => setFilters({ ...filters, pageNumber: filters.pageNumber + 1 })}
                className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-40"
              >
                {tr("Sau", "Next")} <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Strictly Read-Only Detail & Audit Trail Modal */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-5xl max-h-[92vh] overflow-hidden flex flex-col rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#18181B] text-white border-b border-zinc-800 px-6 py-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-base font-bold text-white">
                  {tr("Chi tiết Kiểm toán Hồ sơ Bồi thường", "Compensation Claim Audit Details")}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-sm bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-200 border border-indigo-400/40 whitespace-nowrap">
                  <Lock size={10} /> {tr("CHỈ ĐỌC", "READ-ONLY")}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label={tr("Đóng", "Close")}
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {detailError && (
                <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
                  <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                  <p>{detailError}</p>
                </div>
              )}

              {detailLoading ? (
                <div className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  <RefreshCw size={22} className="mx-auto mb-2 animate-spin text-[#2563EB] dark:text-[#3B82F6]" />
                  {tr("Đang tải chi tiết kiểm toán...", "Loading audit details...")}
                </div>
              ) : (
                <CompensationClaimDetailView detail={detail} auditTrail={auditTrail} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
