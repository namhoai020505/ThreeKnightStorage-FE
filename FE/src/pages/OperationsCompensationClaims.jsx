import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  RefreshCw,
  RotateCcw,
  Scale,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import compensationClaimService from "../api/compensationClaimService";
import operationsApi from "../services/api/operationsApi";
import CompensationClaimDetailView, {
  getClaimStatusMeta,
  getOffsetConsentMeta,
  formatClaimDateTime,
  formatMoneyOrEmpty,
} from "../components/CompensationClaimDetailView";
import { useLanguage } from "../context/LanguageContext";

function getStatusPills(isVi) {
  return [
    { value: "awaiting_final_approval", label: isVi ? "Chờ duyệt cuối" : "Awaiting Final Approval" },
    { value: "approved", label: isVi ? "Đã duyệt (Chờ chi)" : "Approved (Pending Payout)" },
    { value: "partially_settled", label: isVi ? "Chi một phần" : "Partially Settled" },
    { value: "settled", label: isVi ? "Đã quyết toán" : "Settled" },
    { value: "rejected", label: isVi ? "Từ chối" : "Rejected" },
    { value: "", label: isVi ? "Tất cả" : "All" },
  ];
}

export default function OperationsCompensationClaims() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = useCallback((vi, en) => (isVi ? vi : en), [isVi]);

  const statusPills = useMemo(() => getStatusPills(isVi), [isVi]);

  const [facilities, setFacilities] = useState([]);
  const [filters, setFilters] = useState({
    facilityId: "",
    status: "awaiting_final_approval",
    offsetConsentStatus: "",
    pageNumber: 1,
    pageSize: 20,
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Selected claim modal
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [auditTrail, setAuditTrail] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  // Final Decision form
  const [decisionNote, setDecisionNote] = useState("");
  const [deciding, setDeciding] = useState(false);

  // Payout form (NO auto-calculation of cashPayoutAmount — G3-POLICY-01!)
  const [payoutForm, setPayoutForm] = useState({
    cashPayoutAmount: "",
    payoutReference: "",
    paidAt: new Date().toISOString().slice(0, 16),
    proofDocumentUrl: "",
    markAsSettled: true,
    note: "",
    uploadedEvidence: null,
  });
  const [uploadingProof, setUploadingProof] = useState(false);
  const [recordingPayout, setRecordingPayout] = useState(false);

  useEffect(() => {
    operationsApi.getFacilities({ PageSize: 100 }).then(
      (res) => setFacilities(res?.items || []),
      () => setFacilities([])
    );
  }, []);

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await compensationClaimService.getOperationsClaims(filters);
      setData(res);
    } catch (err) {
      setError(
        err?.message ||
          tr(
            "Không thể tải danh sách hồ sơ bồi thường toàn chuỗi.",
            "Failed to load network-wide compensation claims."
          )
      );
    } finally {
      setLoading(false);
    }
  }, [filters, tr]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  const loadDetail = useCallback(
    async (claimId) => {
      if (!claimId) return;
      setDetailLoading(true);
      setDetailError("");
      try {
        const [det, aud] = await Promise.all([
          compensationClaimService.getOperationsClaimDetail(claimId),
          compensationClaimService.getOperationsClaimAudit(claimId).catch(() => []),
        ]);
        setDetail(det);
        setAuditTrail(aud);
        setDecisionNote("");
        // NEVER auto-compute or prefill cashPayoutAmount (G3-POLICY-01)
        setPayoutForm({
          cashPayoutAmount: "",
          payoutReference: "",
          paidAt: new Date().toISOString().slice(0, 16),
          proofDocumentUrl: det.proofDocumentUrl || "",
          markAsSettled: true,
          note: "",
          uploadedEvidence: null,
        });
      } catch (err) {
        setDetailError(
          err?.message ||
            tr("Không thể tải chi tiết hồ sơ bồi thường.", "Failed to load compensation claim details.")
        );
      } finally {
        setDetailLoading(false);
      }
    },
    [tr]
  );

  function openDetail(id) {
    setSelectedId(id);
    setDetail(null);
    setAuditTrail([]);
    loadDetail(id);
  }

  async function handleFinalDecision(decision) {
    if (!detail) return;
    setDetailError("");

    if (
      (decision === "rejected" || decision === "return_for_reassessment") &&
      !decisionNote.trim()
    ) {
      setDetailError(
        tr(
          "Bắt buộc nhập lý do / ghi chú khi từ chối hoặc trả lại đánh giá lại.",
          "A reason / note is required when rejecting or returning for reassessment."
        )
      );
      return;
    }

    if (
      decision === "approved" &&
      detail.offsetConsentStatus === "pending_customer_consent"
    ) {
      setDetailError(
        tr(
          "Chưa thể phê duyệt cuối vì khách hàng chưa xác nhận đồng ý/từ chối đề xuất cấn trừ.",
          "Cannot grant final approval while customer offset consent is still pending."
        )
      );
      return;
    }

    setDeciding(true);
    try {
      const updated = await compensationClaimService.decideFinalClaim(detail.id, {
        decision,
        note: decisionNote.trim() || null,
      });
      setDetail(updated);
      const labelMap = isVi
        ? {
            approved: "đã phê duyệt cuối",
            rejected: "đã từ chối",
            return_for_reassessment: "đã trả về Quản lý cơ sở đánh giá lại",
          }
        : {
            approved: "received final approval",
            rejected: "was rejected",
            return_for_reassessment: "was returned to Facility Manager for reassessment",
          };
      setNotice(
        isVi
          ? `Hồ sơ ${updated.claimNo} ${labelMap[decision] || "đã cập nhật"}.`
          : `Claim ${updated.claimNo} ${labelMap[decision] || "was updated"}.`
      );
      setTimeout(() => setNotice(""), 4500);
      loadClaims();
      loadDetail(detail.id);
    } catch (err) {
      setDetailError(
        err?.message ||
          tr("Không thể thực hiện quyết định cuối cùng.", "Failed to submit final decision.")
      );
    } finally {
      setDeciding(false);
    }
  }

  async function handleUploadPayoutProof(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingProof(true);
    setDetailError("");
    try {
      const uploaded = await compensationClaimService.uploadEvidenceFile(file);
      setPayoutForm((prev) => ({
        ...prev,
        proofDocumentUrl: uploaded.objectUrl,
        uploadedEvidence: {
          documentType: "payout_proof",
          title: tr(`Chứng từ chi trả — ${file.name}`, `Payout Proof — ${file.name}`),
          fileName: uploaded.fileName,
          mimeType: uploaded.mimeType,
          objectUrl: uploaded.objectUrl,
          fileSizeBytes: uploaded.fileSizeBytes,
        },
      }));
    } catch (err) {
      setDetailError(
        err?.message || tr("Không thể tải lên chứng từ UNC.", "Failed to upload payout proof document.")
      );
    } finally {
      setUploadingProof(false);
    }
  }

  async function handleRecordPayout(e) {
    e.preventDefault();
    if (!detail) return;
    setDetailError("");

    if (payoutForm.cashPayoutAmount === "") {
      setDetailError(
        tr(
          "Vui lòng nhập số tiền chi trả thực tế (nhập 0 nếu quyết toán cấn trừ 100%).",
          "Please enter the actual cash payout amount (enter 0 if 100% settled via offset)."
        )
      );
      return;
    }
    const amount = Number(payoutForm.cashPayoutAmount);
    if (!Number.isFinite(amount) || amount < 0) {
      setDetailError(tr("Số tiền chi trả phải >= 0.", "Cash payout amount must be >= 0."));
      return;
    }
    if (amount > 0 && !payoutForm.payoutReference.trim()) {
      setDetailError(
        tr(
          "Bắt buộc nhập mã giao dịch / số chứng từ UNC khi số tiền chi > 0.",
          "Transaction reference / bank voucher number is required when payout amount > 0."
        )
      );
      return;
    }
    if (!payoutForm.proofDocumentUrl.trim() && !payoutForm.uploadedEvidence) {
      setDetailError(
        tr(
          "Bắt buộc đính kèm chứng từ chi trả / quyết toán (UNC).",
          "A payout / settlement proof document is required."
        )
      );
      return;
    }

    const payload = {
      cashPayoutAmount: amount,
      payoutReference: payoutForm.payoutReference.trim() || null,
      paidAt: payoutForm.paidAt ? new Date(payoutForm.paidAt).toISOString() : new Date().toISOString(),
      proofDocumentUrl: payoutForm.proofDocumentUrl.trim() || null,
      markAsSettled: Boolean(payoutForm.markAsSettled),
      note: payoutForm.note.trim() || null,
      ...(payoutForm.uploadedEvidence ? { evidence: payoutForm.uploadedEvidence } : {}),
    };

    setRecordingPayout(true);
    try {
      const updated = await compensationClaimService.recordPayout(detail.id, payload);
      setDetail(updated);
      setNotice(
        payoutForm.markAsSettled
          ? tr(
              `Đã ghi nhận chi trả và quyết toán hoàn tất hồ sơ ${updated.claimNo} (settled).`,
              `Payout recorded and claim ${updated.claimNo} marked as fully settled.`
            )
          : tr(
              `Đã ghi nhận chi trả đợt hiện tại cho hồ sơ ${updated.claimNo} (partially_settled).`,
              `Partial payout recorded for claim ${updated.claimNo} (partially_settled).`
            )
      );
      setTimeout(() => setNotice(""), 5000);
      loadClaims();
      loadDetail(detail.id);
    } catch (err) {
      setDetailError(
        err?.message || tr("Không thể ghi nhận chi trả bồi thường.", "Failed to record compensation payout.")
      );
    } finally {
      setRecordingPayout(false);
    }
  }

  const items = data?.items || [];
  const statusLower = String(detail?.status || "").toLowerCase();
  const canDecideFinal = statusLower === "awaiting_final_approval" || statusLower === "escalated";
  const canRecordPayout = statusLower === "approved" || statusLower === "partially_settled";
  const blockedByPendingConsent = detail?.offsetConsentStatus === "pending_customer_consent";

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
              {tr(
                "Duyệt cuối & Chi trả Bồi thường sự cố",
                "Final Approval & Incident Compensation Payouts"
              )}
            </h1>
            <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-[11px] font-bold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
              SYS-OPS
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {tr(
              "Phê duyệt tài chính độc lập toàn chuỗi cho các hồ sơ bồi thường sự cố cơ sở vật chất (Điều 6.1) và ghi nhận chi trả kèm chứng từ UNC (tách biệt với Hoàn tiền).",
              "Independent network-wide financial approval for facility incident compensation claims (Clause 6.1) and payout recording with payment proof (strictly separated from Refunds)."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={loadClaims}
            disabled={loading}
            className="reference-refresh !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-600 dark:!text-zinc-300 hover:!bg-[#F4F5F8] dark:hover:!bg-zinc-800 hover:!text-zinc-950 dark:hover:!text-zinc-100"
            title={tr("Làm mới", "Refresh")}
            aria-label={tr("Làm mới", "Refresh")}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60"
        >
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {/* Filters */}
      <section className="reference-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {statusPills.map((pill) => (
            <button
              key={pill.value || "all"}
              type="button"
              onClick={() => setFilters({ ...filters, status: pill.value, pageNumber: 1 })}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filters.status === pill.value
                  ? "!border-[#18181B] !bg-[#18181B] !text-white dark:!border-[#3B82F6] dark:!bg-[#2563EB] dark:!text-white"
                  : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
          <select
            value={filters.facilityId}
            onChange={(e) => setFilters({ ...filters, facilityId: e.target.value, pageNumber: 1 })}
            className="reference-select !w-auto !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
          >
            <option value="">{tr("Tất cả cơ sở (Toàn hệ thống)", "All Facilities (System-wide)")}</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.code} — {f.name}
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
            <option value="">{tr("Tất cả trạng thái cấn trừ", "All offset consent statuses")}</option>
            <option value="none">{tr("Không đề xuất cấn trừ", "No offset proposed")}</option>
            <option value="pending_customer_consent">
              {tr("Chờ khách đồng thuận", "Pending customer consent")}
            </option>
            <option value="consented">{tr("Khách đã đồng ý", "Customer consented")}</option>
            <option value="declined">{tr("Khách từ chối", "Customer declined")}</option>
          </select>
        </div>
      </section>

      {/* Claims Table */}
      <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
        <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Scale size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
              {tr("Hàng đợi Hồ sơ Bồi thường Toàn hệ thống", "System-Wide Compensation Claims Queue")}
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
                <th className="whitespace-nowrap">{tr("Mã hồ sơ", "Claim No.")}</th>
                <th>{tr("Cơ sở & Khách hàng", "Facility & Customer")}</th>
                <th>{tr("Tiêu đề", "Title")}</th>
                <th className="whitespace-nowrap">{tr("Đánh giá / Cấn trừ / Đã chi", "Assessed / Offset / Paid")}</th>
                <th className="whitespace-nowrap">{tr("Đồng thuận cấn trừ", "Offset Consent")}</th>
                <th className="whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                <th className="text-right pr-6 whitespace-nowrap">{tr("Thao tác", "Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {tr("Đang tải danh sách hồ sơ bồi thường...", "Loading compensation claims...")}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {tr("Không có hồ sơ nào khớp bộ lọc hiện tại.", "No claims match the current filters.")}
                  </td>
                </tr>
              ) : (
                items.map((claim) => {
                  const st = getClaimStatusMeta(claim.status, isVi);
                  const oc = getOffsetConsentMeta(claim.offsetConsentStatus, isVi);
                  return (
                    <tr key={claim.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                      <td className="whitespace-nowrap">
                        <div className="font-mono text-xs font-bold tabular-nums text-[#2563EB] dark:text-[#60A5FA]">
                          {claim.claimNo}
                        </div>
                        <div className="font-mono text-[10px] tabular-nums text-zinc-500 dark:text-zinc-400">
                          {formatClaimDateTime(claim.createdAt, isVi)}
                        </div>
                      </td>
                      <td className="text-xs">
                        <div className="font-semibold text-zinc-950 dark:text-zinc-100">
                          {claim.facilityName || tr(`Cơ sở #${claim.facilityId}`, `Facility #${claim.facilityId}`)}
                        </div>
                        <div className="text-zinc-500 dark:text-zinc-400">
                          {claim.customerName || `#${claim.customerId}`} • <span className="font-mono">{claim.agreementNo || `#${claim.agreementId}`}</span>
                        </div>
                      </td>
                      <td>
                        <div className="font-semibold text-zinc-950 dark:text-zinc-100 max-w-xs truncate">
                          {claim.title}
                        </div>
                        {claim.hasUnverifiedItems && (
                          <span className="inline-block mt-0.5 rounded-sm border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap">
                            {tr(
                              `${claim.unverifiedItemsCount} món chưa xác minh`,
                              `${claim.unverifiedItemsCount} unverified`
                            )}
                          </span>
                        )}
                      </td>
                      <td className="text-xs space-y-0.5 whitespace-nowrap">
                        <div>
                          {tr("ĐG", "Assessed")}:{" "}
                          <strong className="font-mono tabular-nums text-indigo-700 dark:text-indigo-400">
                            {formatMoneyOrEmpty(claim.assessedAmount, isVi)}
                          </strong>
                        </div>
                        <div>
                          {tr("Cấn trừ", "Offset")}:{" "}
                          <strong className="font-mono tabular-nums text-zinc-900 dark:text-zinc-200">
                            {formatMoneyOrEmpty(claim.offsetAmount ?? claim.offsetProposedAmount ?? 0, isVi)}
                          </strong>
                        </div>
                        <div>
                          {tr("Đã chi", "Paid")}:{" "}
                          <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                            {formatMoneyOrEmpty(claim.cashPayoutAmount, isVi)}
                          </strong>
                        </div>
                      </td>
                      <td>
                        <span
                          className={`inline-block rounded-sm border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${oc.cls}`}
                        >
                          {oc.label}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`inline-block rounded-sm border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${st.cls}`}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="text-right pr-6">
                        <button
                          type="button"
                          onClick={() => openDetail(claim.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#18181B] dark:hover:border-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Eye size={13} /> {tr("Xử lý", "Review")}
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

      {/* Detail + Final Decision + Payout Modal */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-5xl max-h-[92vh] overflow-hidden flex flex-col rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex items-start justify-between px-6 py-4 bg-[#18181B] text-white border-b border-zinc-800">
              <div>
                <h2 className="font-display text-base font-bold text-white">
                  {tr(
                    "Phê duyệt cuối & Ghi nhận Chi trả Bồi thường (Vận hành)",
                    "Final Approval & Compensation Payout Recording (Operations)"
                  )}
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {tr(
                    "Sổ cái bồi thường tách biệt hoàn toàn khỏi Hoàn tiền (Refunds); nhập số tiền chi trả thủ công kèm chứng từ UNC.",
                    "Compensation ledger is strictly separated from Refunds; enter payout amount manually with payment proof."
                  )}
                </p>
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
                  {tr("Đang tải chi tiết hồ sơ...", "Loading claim details...")}
                </div>
              ) : detail ? (
                <>
                  <CompensationClaimDetailView detail={detail} auditTrail={auditTrail} />

                  {/* Panel 1: Final Decision (when awaiting_final_approval / escalated) */}
                  {canDecideFinal && (
                    <div className="rounded-lg border border-amber-300 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 p-5 space-y-4">
                      <div>
                        <h3 className="font-display text-sm font-bold text-amber-950 dark:text-amber-200">
                          {tr("Quyết định Tài chính Cuối cùng (Final Decision)", "Final Financial Decision")}
                        </h3>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 font-mono mt-0.5">
                          PUT /api/v1/operations/compensation-claims/{detail.id}/final-decision
                        </p>
                      </div>

                      {blockedByPendingConsent && (
                        <div className="flex items-center gap-2 rounded-md border border-red-300 dark:border-red-800/70 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-semibold text-red-800 dark:text-red-200">
                          <AlertTriangle size={15} className="shrink-0 text-red-600 dark:text-red-400" />
                          <span>
                            {tr(
                              "Nút Phê duyệt cuối đang bị khóa vì khách hàng chưa xác nhận đồng ý/từ chối đề xuất cấn trừ (pending_customer_consent). Bạn vẫn có thể Trả đánh giá lại hoặc Từ chối.",
                              "Final Approve is locked while customer offset consent is still pending (pending_customer_consent). You can still Return for Reassessment or Reject."
                            )}
                          </span>
                        </div>
                      )}

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                          {tr(
                            "Ghi chú quyết định (bắt buộc nếu Từ chối hoặc Trả đánh giá lại)",
                            "Decision Note (required for Reject or Return for Reassessment)"
                          )}
                        </span>
                        <textarea
                          rows={2}
                          value={decisionNote}
                          onChange={(e) => setDecisionNote(e.target.value)}
                          className="reference-input w-full !h-auto py-2 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                          placeholder={tr(
                            "Nhập căn cứ phê duyệt, lý do từ chối hoặc yêu cầu đánh giá bổ sung...",
                            "Enter approval rationale, rejection reason, or reassessment instructions..."
                          )}
                        />
                      </label>

                      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-amber-200/80 dark:border-amber-800/60">
                        <button
                          type="button"
                          disabled={deciding}
                          onClick={() => handleFinalDecision("return_for_reassessment")}
                          className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 px-3.5 py-2 text-xs font-bold text-amber-900 dark:text-amber-200 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          <RotateCcw size={14} />
                          <span>{tr("Trả đánh giá lại", "Return for Reassessment")}</span>
                        </button>

                        <button
                          type="button"
                          disabled={deciding}
                          onClick={() => handleFinalDecision("rejected")}
                          className="inline-flex items-center gap-1.5 rounded-md border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/50 px-3.5 py-2 text-xs font-bold text-red-700 dark:text-red-300 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          <XCircle size={14} />
                          <span>{tr("Từ chối", "Reject")}</span>
                        </button>

                        <button
                          type="button"
                          disabled={deciding || blockedByPendingConsent}
                          title={
                            blockedByPendingConsent
                              ? tr("Chờ khách xác nhận đồng thuận cấn trừ", "Waiting for customer offset consent")
                              : tr("Phê duyệt cuối hồ sơ bồi thường", "Grant final approval for this claim")
                          }
                          onClick={() => handleFinalDecision("approved")}
                          className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          <CheckCircle2 size={14} />
                          <span>
                            {deciding
                              ? tr("Đang xử lý...", "Processing...")
                              : tr("Phê duyệt cuối", "Final Approve")}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Panel 2: Record Payout (when approved / partially_settled) */}
                  {canRecordPayout && (
                    <form
                      onSubmit={handleRecordPayout}
                      className="rounded-lg border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/35 dark:bg-emerald-950/20 p-5 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-sm font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                            <Banknote size={16} className="text-emerald-700 dark:text-emerald-400" />
                            {tr(
                              "Ghi nhận Chi trả Bồi thường & Chứng từ UNC",
                              "Record Compensation Payout & Payment Proof"
                            )}
                          </h3>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                            {tr(
                              "Hỗ trợ chi 1 lần, chi nhiều đợt (partially_settled → settled), hoặc chi 0 đ nếu cấn trừ 100%.",
                              "Supports single payout, partial tranches (partially_settled → settled), or 0 VND if 100% settled by debt offset."
                            )}
                          </p>
                        </div>
                      </div>

                      {/* Read-only reconciliation reference (NEVER auto-fills cashPayoutAmount!) */}
                      <div className="rounded-md bg-white dark:bg-[#18181B] border border-emerald-200 dark:border-emerald-800/70 p-3 text-xs text-zinc-700 dark:text-zinc-300 space-y-1">
                        <div>
                          <strong>{tr("Đối chiếu tham khảo (chỉ đọc):", "Reference Summary (read-only):")}</strong>{" "}
                          {tr("Mức đánh giá đã duyệt:", "Approved assessment:")}{" "}
                          <strong className="font-mono tabular-nums">{formatMoneyOrEmpty(detail.assessedAmount, isVi)}</strong> ·{" "}
                          {tr("Cấn trừ đã đồng thuận:", "Consented offset:")}{" "}
                          <strong className="font-mono tabular-nums">{formatMoneyOrEmpty(detail.offsetAmount ?? 0, isVi)}</strong> ·{" "}
                          {tr("Đã chi lũy kế trước đó:", "Previously paid:")}{" "}
                          <strong className="font-mono tabular-nums">{formatMoneyOrEmpty(detail.cashPayoutAmount ?? 0, isVi)}</strong>.
                        </div>
                        <div className="text-[11px] text-amber-800 dark:text-amber-300">
                          {tr(
                            "Lưu ý sổ cái: Khoản chi bồi thường lưu độc lập khỏi core.refunds và khoản cấn trừ đồng thuận chưa tự động cập nhật core.invoices.paid_amount.",
                            "Ledger note: Compensation payouts are stored independently from core.refunds, and consented offsets do not automatically mutate core.invoices.paid_amount."
                          )}
                        </div>
                      </div>

                      <div className="grid gap-3.5 sm:grid-cols-3">
                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                            {tr("Số tiền chi đợt này (VNĐ)", "Payout Amount This Tranche (VND)")}{" "}
                            <span className="text-red-600 dark:text-red-400">*</span>
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="1000"
                            required
                            value={payoutForm.cashPayoutAmount}
                            onChange={(e) =>
                              setPayoutForm({ ...payoutForm, cashPayoutAmount: e.target.value })
                            }
                            className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                            placeholder={tr(
                              "Nhập thủ công (0 nếu cấn trừ 100%)",
                              "Enter manually (0 if 100% offset)"
                            )}
                          />
                        </label>

                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                            {tr("Mã GD / Số UNC (bắt buộc nếu > 0)", "Transaction / Voucher Ref (required if > 0)")}
                          </span>
                          <input
                            type="text"
                            value={payoutForm.payoutReference}
                            onChange={(e) =>
                              setPayoutForm({ ...payoutForm, payoutReference: e.target.value })
                            }
                            className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                            placeholder={tr("VD: VCB-UNC-20261208-01", "e.g. VCB-UNC-20261208-01")}
                          />
                        </label>

                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                            {tr("Thời điểm chi trả", "Payment Date & Time")}
                          </span>
                          <input
                            type="datetime-local"
                            value={payoutForm.paidAt}
                            onChange={(e) =>
                              setPayoutForm({ ...payoutForm, paidAt: e.target.value })
                            }
                            className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                          />
                        </label>
                      </div>

                      <div className="grid gap-3.5 sm:grid-cols-2 items-end">
                        <label className="block">
                          <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                            {tr(
                              "Đường dẫn chứng từ UNC (hoặc tải tệp bên cạnh)",
                              "Payment Proof URL (or upload file)"
                            )}{" "}
                            <span className="text-red-600 dark:text-red-400">*</span>
                          </span>
                          <input
                            type="text"
                            value={payoutForm.proofDocumentUrl}
                            onChange={(e) =>
                              setPayoutForm({ ...payoutForm, proofDocumentUrl: e.target.value })
                            }
                            className="reference-input w-full font-mono text-xs !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                            placeholder={tr(
                              "/uploads/payouts/unc-01.pdf hoặc https://...",
                              "/uploads/payouts/voucher-01.pdf or https://..."
                            )}
                          />
                        </label>

                        <div>
                          <label className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-[#18181B] hover:bg-emerald-50 dark:hover:bg-emerald-950/50 px-3.5 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 transition-colors cursor-pointer whitespace-nowrap">
                            <Upload size={14} />
                            <span>
                              {uploadingProof
                                ? tr("Đang tải lên chứng từ...", "Uploading proof...")
                                : payoutForm.uploadedEvidence
                                ? tr(
                                    `Đã tải: ${payoutForm.uploadedEvidence.fileName}`,
                                    `Uploaded: ${payoutForm.uploadedEvidence.fileName}`
                                  )
                                : tr("Tải lên ảnh / PDF Ủy nhiệm chi", "Upload Payment Proof (Image / PDF)")}
                            </span>
                            <input
                              type="file"
                              className="hidden"
                              disabled={uploadingProof}
                              onChange={handleUploadPayoutProof}
                            />
                          </label>
                        </div>
                      </div>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                          {tr("Ghi chú đợt chi trả", "Payout Note")}
                        </span>
                        <input
                          type="text"
                          value={payoutForm.note}
                          onChange={(e) => setPayoutForm({ ...payoutForm, note: e.target.value })}
                          className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                          placeholder={tr(
                            "VD: Chuyển khoản bồi thường đợt 1 / đợt quyết toán cuối...",
                            "e.g. Tranche 1 wire transfer / final settlement..."
                          )}
                        />
                      </label>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-emerald-200/80 dark:border-emerald-800/60">
                        <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={payoutForm.markAsSettled}
                            onChange={(e) =>
                              setPayoutForm({ ...payoutForm, markAsSettled: e.target.checked })
                            }
                            className="h-4 w-4 rounded-sm border-[#D4D7DF] dark:border-zinc-600 text-emerald-600"
                          />
                          <span>
                            {tr(
                              "Đánh dấu đã quyết toán hoàn tất (settled) — bỏ chọn nếu chi nhiều đợt",
                              "Mark as fully settled (settled) — uncheck for partial tranches"
                            )}
                          </span>
                        </label>

                        <button
                          type="submit"
                          disabled={recordingPayout || uploadingProof}
                          className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          <Banknote size={14} />
                          <span>
                            {recordingPayout
                              ? tr("Đang ghi nhận...", "Recording...")
                              : tr("Ghi nhận chi trả bồi thường", "Record Compensation Payout")}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
