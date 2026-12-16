import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Paperclip,
  RefreshCw,
  Save,
  Scale,
  Send,
  Upload,
  X,
} from "lucide-react";
import compensationClaimService from "../api/compensationClaimService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { useLanguage } from "../context/LanguageContext";
import CompensationClaimDetailView, {
  getClaimStatusMeta,
  getOffsetConsentMeta,
  getLiabilityLabels,
  formatClaimDateTime,
  formatMoneyOrEmpty,
} from "../components/CompensationClaimDetailView";
import SelectDropdown from "@/components/ui/select-dropdown";

function getStatusOptions(isVi) {
  return [
    { value: "", label: isVi ? "Tất cả trạng thái" : "All Statuses" },
    { value: "submitted", label: isVi ? "Mới gửi" : "Submitted" },
    { value: "evidence_gathering", label: isVi ? "Thu thập chứng cứ" : "Evidence Gathering" },
    { value: "under_assessment", label: isVi ? "Đang đánh giá" : "Under Assessment" },
    { value: "awaiting_final_approval", label: isVi ? "Chờ Operations duyệt cuối" : "Awaiting Final Approval" },
    { value: "approved", label: isVi ? "Đã duyệt cuối" : "Approved" },
    { value: "partially_settled", label: isVi ? "Chi trả một phần" : "Partially Settled" },
    { value: "settled", label: isVi ? "Đã quyết toán" : "Settled" },
    { value: "rejected", label: isVi ? "Từ chối" : "Rejected" },
    { value: "withdrawn", label: isVi ? "Khách rút đơn" : "Withdrawn" },
  ];
}

function getEvidenceDocTypes(isVi) {
  return [
    { value: "inspection_record", label: isVi ? "Biên bản kiểm tra" : "Inspection Record" },
    { value: "incident_report", label: isVi ? "Biên bản sự cố" : "Incident Report" },
    { value: "photo", label: isVi ? "Ảnh minh chứng" : "Photo Evidence" },
    { value: "receipt", label: isVi ? "Hóa đơn / biên nhận" : "Receipt / Invoice" },
    { value: "other", label: isVi ? "Tài liệu khác" : "Other Document" },
  ];
}

const ASSESSABLE_STATUSES = new Set([
  "submitted",
  "evidence_gathering",
  "under_assessment",
  "awaiting_final_approval",
]);

export default function ManagerCompensationClaims() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const statusOptions = getStatusOptions(isVi);
  const evidenceDocTypes = getEvidenceDocTypes(isVi);
  const liabilityLabels = getLiabilityLabels(isVi);
  const { activeFacility, facilityId, loading: facilityLoading } = useManagerFacility();
  const [filters, setFilters] = useState({
    status: "",
    offsetConsentStatus: "",
    pageNumber: 1,
    pageSize: 20,
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Selected claim detail drawer/modal
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [auditTrail, setAuditTrail] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  // Manual Assessment Form (NO auto-formula — G3-POLICY-01; NO final approval — Option A SoD)
  const [assessmentForm, setAssessmentForm] = useState({
    rootCauseSummary: "",
    liabilityFinding: "under_investigation",
    assessmentNotes: "",
    assessedAmount: "",
    offsetProposedAmount: "",
    offsetTargetInvoiceId: "",
    proofDocumentUrl: "",
  });
  const [savingAssessment, setSavingAssessment] = useState(false);

  // Add manager evidence inline
  const [evidenceTitle, setEvidenceTitle] = useState("");
  const [evidenceDocType, setEvidenceDocType] = useState("inspection_record");
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  const loadClaims = useCallback(async () => {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await compensationClaimService.getManagerFacilityClaims(facilityId, filters);
      setData(res);
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách hồ sơ bồi thường.", "Unable to load compensation claims."));
    } finally {
      setLoading(false);
    }
  }, [facilityId, facilityLoading, filters, isVi]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  const loadClaimDetail = useCallback(async (claimId) => {
    if (!claimId) return;
    setDetailLoading(true);
    setDetailError("");
    try {
      const [det, aud] = await Promise.all([
        compensationClaimService.getManagerClaimDetail(claimId),
        compensationClaimService.getManagerClaimAudit(claimId).catch(() => []),
      ]);
      setDetail(det);
      setAuditTrail(aud);
      setAssessmentForm({
        rootCauseSummary: det.rootCauseSummary || "",
        liabilityFinding: det.liabilityFinding || "under_investigation",
        assessmentNotes: det.assessmentNotes || "",
        assessedAmount: det.assessedAmount != null ? String(det.assessedAmount) : "",
        offsetProposedAmount:
          det.offsetProposedAmount != null ? String(det.offsetProposedAmount) : "",
        offsetTargetInvoiceId:
          det.offsetTargetInvoiceId != null ? String(det.offsetTargetInvoiceId) : "",
        proofDocumentUrl: det.proofDocumentUrl || "",
      });
    } catch (err) {
      setDetailError(err?.message || tr("Không thể tải chi tiết hồ sơ bồi thường.", "Unable to load claim details."));
    } finally {
      setDetailLoading(false);
    }
  }, [isVi]);

  function openDetail(id) {
    setSelectedId(id);
    setDetail(null);
    setAuditTrail([]);
    loadClaimDetail(id);
  }

  async function handleSaveAssessment(readyForFinalApproval) {
    if (!detail) return;
    setDetailError("");
    if (!assessmentForm.rootCauseSummary.trim()) {
      setDetailError(tr("Vui lòng nhập tóm tắt nguyên nhân gốc rễ.", "Please enter a root cause summary."));
      return;
    }
    if (readyForFinalApproval && assessmentForm.assessedAmount === "") {
      setDetailError(
        tr(
          "Vui lòng nhập mức đánh giá thủ công trước khi gửi Operations duyệt cuối.",
          "Please enter a manual assessed amount before submitting for final approval."
        )
      );
      return;
    }

    const payload = {
      rootCauseSummary: assessmentForm.rootCauseSummary.trim(),
      liabilityFinding: assessmentForm.liabilityFinding,
      assessmentNotes: assessmentForm.assessmentNotes.trim() || null,
      assessedAmount:
        assessmentForm.assessedAmount !== "" ? Number(assessmentForm.assessedAmount) : null,
      offsetProposedAmount:
        assessmentForm.offsetProposedAmount !== ""
          ? Number(assessmentForm.offsetProposedAmount)
          : null,
      offsetTargetInvoiceId:
        assessmentForm.offsetTargetInvoiceId !== ""
          ? Number(assessmentForm.offsetTargetInvoiceId)
          : null,
      readyForFinalApproval,
      proofDocumentUrl: assessmentForm.proofDocumentUrl.trim() || null,
    };

    setSavingAssessment(true);
    try {
      const updated = await compensationClaimService.assessClaim(detail.id, payload);
      setDetail(updated);
      setNotice(
        readyForFinalApproval
          ? tr(
              `Đã gửi hồ sơ ${updated.claimNo} sang Business Operations Manager duyệt cuối.`,
              `Submitted claim ${updated.claimNo} to Business Operations Manager for final approval.`
            )
          : tr(
              `Đã lưu nháp đánh giá cho hồ sơ ${updated.claimNo}.`,
              `Saved draft assessment for claim ${updated.claimNo}.`
            )
      );
      setTimeout(() => setNotice(""), 4500);
      loadClaims();
      loadClaimDetail(detail.id);
    } catch (err) {
      setDetailError(err?.message || tr("Không thể lưu đánh giá hồ sơ bồi thường.", "Unable to save claim assessment."));
    } finally {
      setSavingAssessment(false);
    }
  }

  async function handleUploadManagerEvidence(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !detail) return;
    setUploadingEvidence(true);
    setDetailError("");
    try {
      const uploaded = await compensationClaimService.uploadEvidenceFile(file);
      await compensationClaimService.addManagerEvidence(detail.id, {
        documentType: evidenceDocType,
        title: evidenceTitle.trim() || file.name,
        fileName: uploaded.fileName,
        mimeType: uploaded.mimeType,
        objectUrl: uploaded.objectUrl,
        fileSizeBytes: uploaded.fileSizeBytes,
      });
      setEvidenceTitle("");
      setNotice(tr("Đã đính kèm tài liệu chứng cứ vào hồ sơ.", "Evidence document attached to claim."));
      setTimeout(() => setNotice(""), 3500);
      loadClaimDetail(detail.id);
    } catch (err) {
      setDetailError(err?.message || tr("Không thể tải lên chứng cứ.", "Unable to upload evidence file."));
    } finally {
      setUploadingEvidence(false);
    }
  }

  const items = data?.items || [];
  const canAssess = detail && ASSESSABLE_STATUSES.has(String(detail.status || "").toLowerCase());

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar flex-wrap gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1>{tr("Khiếu nại & Bồi thường sự cố cơ sở", "Facility Incident Compensation Claims")}</h1>
            {activeFacility && (
              <span className="reference-pill whitespace-nowrap">
                {activeFacility.code} — {activeFacility.name}
              </span>
            )}
          </div>
          <p className="reference-muted mt-0.5">
            {tr(
              "Xác minh nguyên nhân sự cố cơ sở vật chất (Điều 6.1) & đề xuất thẩm định thủ công; Business Operations Manager duyệt cuối & chi trả độc lập (tách biệt với Hoàn tiền cọc).",
              "Verify facility infrastructure incident root cause (Clause 6.1) & submit manual assessment; Business Operations Manager handles independent final approval & settlement (separated from deposit refunds)."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions">
          <button
            type="button"
            onClick={loadClaims}
            disabled={loading}
            className="reference-refresh"
            title={tr("Làm mới", "Refresh")}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-md bg-emerald-50 dark:bg-emerald-950/50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800">
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="reference-error">
          <AlertTriangle size={18} className="shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Filter Bar */}
      <section className="reference-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SelectDropdown
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value, pageNumber: 1 })}
            className="reference-select !w-auto text-xs"
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </SelectDropdown>

          <SelectDropdown
            value={filters.offsetConsentStatus}
            onChange={(e) =>
              setFilters({ ...filters, offsetConsentStatus: e.target.value, pageNumber: 1 })
            }
            className="reference-select !w-auto text-xs"
          >
            <option value="">{tr("Tất cả trạng thái cấn trừ", "All Offset Consent Statuses")}</option>
            <option value="none">{tr("Không đề xuất cấn trừ", "No Offset Proposed")}</option>
            <option value="pending_customer_consent">{tr("Chờ khách đồng thuận", "Pending Customer Consent")}</option>
            <option value="consented">{tr("Khách đã đồng ý", "Customer Consented")}</option>
            <option value="declined">{tr("Khách từ chối", "Customer Declined")}</option>
          </SelectDropdown>
        </div>
      </section>

      {/* Claims Table */}
      <section className="reference-card reference-table-card">
        <div className="reference-card-heading flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Scale size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
            <h2>{tr("Danh sách yêu cầu bồi thường tại cơ sở", "Facility Compensation Claims")}</h2>
          </div>
          {data && <span className="reference-pill whitespace-nowrap font-mono tabular-nums">{data.totalCount} {tr("hồ sơ", "claims")}</span>}
        </div>

        <div className="reference-table-scroll overflow-x-auto">
          <table className="reference-table">
            <thead>
              <tr>
                <th>{tr("Mã hồ sơ", "Claim #")}</th>
                <th>{tr("Tiêu đề & Hợp đồng", "Title & Agreement")}</th>
                <th>{tr("Khách hàng", "Customer")}</th>
                <th>{tr("Món hàng", "Items")}</th>
                <th>{tr("Yêu cầu / Đánh giá", "Requested / Assessed")}</th>
                <th>{tr("Đồng thuận cấn trừ", "Offset Consent")}</th>
                <th>{tr("Trạng thái", "Status")}</th>
                <th className="text-right pr-6">{tr("Thao tác", "Actions")}</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {tr("Đang tải danh sách hồ sơ bồi thường...", "Loading compensation claims...")}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {tr("Chưa có hồ sơ bồi thường nào tại cơ sở này.", "No compensation claims for this facility yet.")}
                  </td>
                </tr>
              ) : (
                items.map((claim) => {
                  const st = getClaimStatusMeta(claim.status, isVi);
                  const oc = getOffsetConsentMeta(claim.offsetConsentStatus, isVi);
                  return (
                    <tr key={claim.id}>
                      <td className="whitespace-nowrap">
                        <div className="font-mono text-xs font-bold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">{claim.claimNo}</div>
                        <div className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums">{formatClaimDateTime(claim.createdAt, isVi)}</div>
                      </td>
                      <td>
                        <div className="font-semibold text-zinc-950 dark:text-zinc-100 max-w-xs truncate">{claim.title}</div>
                        <div className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {claim.agreementNo || tr(`HĐ #${claim.agreementId}`, `Agmt #${claim.agreementId}`)}
                          {claim.unitCode ? ` • ${tr("Ô", "Unit")} ${claim.unitCode}` : ""}
                        </div>
                      </td>
                      <td className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                        {claim.customerName || `#${claim.customerId}`}
                      </td>
                      <td className="text-xs whitespace-nowrap font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                        <div>
                          {claim.itemCount} {tr("món", "items")} • {claim.evidenceCount} {tr("chứng cứ", "files")}
                        </div>
                        {claim.hasUnverifiedItems && (
                          <span className="inline-block mt-0.5 rounded-sm border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            {claim.unverifiedItemsCount} {tr("chưa xác minh", "unverified")}
                          </span>
                        )}
                      </td>
                      <td className="text-xs whitespace-nowrap font-mono tabular-nums">
                        <div className="text-zinc-700 dark:text-zinc-300">
                          {tr("YC:", "Req:")} <strong className="text-zinc-950 dark:text-zinc-100">{formatMoneyOrEmpty(claim.requestedAmount, isVi)}</strong>
                        </div>
                        <div className="text-[#2563EB] dark:text-[#60A5FA]">
                          {tr("ĐG:", "Assessed:")} <strong>{formatMoneyOrEmpty(claim.assessedAmount, isVi)}</strong>
                        </div>
                      </td>
                      <td>
                        <span className={`inline-block whitespace-nowrap rounded-sm border px-2 py-0.5 text-[10px] font-bold ${oc.cls}`}>
                          {oc.label}
                        </span>
                      </td>
                      <td>
                        <span className={`inline-block whitespace-nowrap rounded-sm border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="text-right pr-6">
                        <button
                          type="button"
                          onClick={() => openDetail(claim.id)}
                          className="reference-button-secondary whitespace-nowrap !py-1 !px-2.5 !text-[11px]"
                        >
                          <Eye size={13} /> {tr("Xem & Đánh giá", "Review & Assess")}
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
          <div className="reference-pagination flex-wrap gap-2">
            <span className="font-mono tabular-nums">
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
                className="reference-button-secondary whitespace-nowrap !py-1 !px-2.5 text-xs"
              >
                <ChevronLeft size={14} /> {tr("Trước", "Prev")}
              </button>
              <button
                type="button"
                disabled={filters.pageNumber >= data.totalPages}
                onClick={() => setFilters({ ...filters, pageNumber: filters.pageNumber + 1 })}
                className="reference-button-secondary whitespace-nowrap !py-1 !px-2.5 text-xs"
              >
                {tr("Sau", "Next")} <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Detail & Manual Assessment Modal */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-lg bg-white dark:bg-[#121216] p-6 shadow-2xl border border-[#D4D7DF] dark:border-zinc-800 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-3.5">
              <div>
                <h2 className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
                  {tr("Chi tiết & Đánh giá Hồ sơ Bồi thường", "Compensation Claim Detail & Assessment")}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {tr(
                    "Nhập đánh giá thủ công & gửi sang Business Operations Manager duyệt cuối (không tự tính/áp trần công thức).",
                    "Enter manual assessment & submit to Business Operations Manager for final approval (no auto-formula or auto-cap)."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-md p-1.5 text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {detailError && (
              <div role="alert" className="reference-error">
                <AlertTriangle size={18} className="shrink-0" />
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

                {/* Upload Additional Manager Evidence */}
                {canAssess && (
                  <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-4 space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                      <Paperclip size={14} className="text-[#2563EB] dark:text-[#3B82F6]" />
                      {tr("Bổ sung tài liệu / chứng cứ thẩm định (Manager)", "Attach Investigation Evidence (Manager)")}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <SelectDropdown
                        value={evidenceDocType}
                        onChange={(e) => setEvidenceDocType(e.target.value)}
                        className="reference-select !w-auto text-xs"
                      >
                        {evidenceDocTypes.map((dt) => (
                          <option key={dt.value} value={dt.value}>
                            {dt.label}
                          </option>
                        ))}
                      </SelectDropdown>
                      <input
                        type="text"
                        value={evidenceTitle}
                        onChange={(e) => setEvidenceTitle(e.target.value)}
                        placeholder={tr("Tiêu đề tài liệu (tùy chọn)...", "Document title (optional)...")}
                        className="reference-input flex-1 min-w-[200px] text-xs"
                      />
                      <label className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#2563EB]/30 bg-[#2563EB]/10 hover:bg-[#2563EB]/15 px-3 py-2 text-xs font-bold text-[#2563EB] dark:border-[#3B82F6]/40 dark:bg-[#3B82F6]/15 dark:text-[#60A5FA] cursor-pointer transition">
                        <Upload size={13} />
                        <span>{uploadingEvidence ? tr("Đang tải lên...", "Uploading...") : tr("Tải tệp đính kèm", "Upload File")}</span>
                        <input
                          type="file"
                          className="hidden"
                          disabled={uploadingEvidence}
                          onChange={handleUploadManagerEvidence}
                        />
                      </label>
                    </div>
                  </div>
                )}

                {/* Manual Assessment Form — NO Final Approve / Reject / Payout buttons */}
                {canAssess ? (
                  <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] p-5 space-y-4">
                    <div>
                      <h3 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-white">
                        {tr("Biểu mẫu Xác minh Nguyên nhân & Đánh giá Thủ công", "Root Cause Investigation & Manual Assessment Form")}
                      </h3>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                        {tr(
                          "Lưu ý Separation of Duties (Phương án A): Facility Manager chỉ lập đánh giá và đề xuất, không duyệt tài chính cuối hoặc chi trả.",
                          "Separation of Duties (Option A): Facility Manager only investigates and proposes an assessment; final financial approval and payout are handled independently."
                        )}
                      </p>
                    </div>

                    {detail.offsetConsentStatus === "consented" && (
                      <div className="flex items-center gap-2 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-2.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                        <AlertTriangle size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
                        <span>
                          {tr(
                            "Khách hàng đã đồng ý cấn trừ trước đó. Thay đổi Số tiền đánh giá, Đề xuất cấn trừ hoặc Hóa đơn đích sẽ tự động đặt lại đồng thuận cấn trừ của khách về trạng thái chờ xác nhận lại.",
                            "The customer previously consented to an invoice offset. Changing the assessed amount, proposed offset, or target invoice will reset customer consent to pending."
                          )}
                        </span>
                      </div>
                    )}

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <label className="block sm:col-span-2">
                        <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          {tr("Tóm tắt nguyên nhân gốc rễ", "Root Cause Summary")} <span className="text-rose-500">*</span>
                        </span>
                        <input
                          type="text"
                          required
                          value={assessmentForm.rootCauseSummary}
                          onChange={(e) =>
                            setAssessmentForm({ ...assessmentForm, rootCauseSummary: e.target.value })
                          }
                          className="reference-input"
                          placeholder={tr(
                            "VD: Khớp nối ống nước xuống cấp do chậm bảo trì định kỳ...",
                            "e.g. Deteriorated pipe joint due to overdue maintenance..."
                          )}
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          {tr("Kết luận trách nhiệm", "Liability Finding")} <span className="text-rose-500">*</span>
                        </span>
                        <SelectDropdown
                          value={assessmentForm.liabilityFinding}
                          onChange={(e) =>
                            setAssessmentForm({ ...assessmentForm, liabilityFinding: e.target.value })
                          }
                          className="reference-select"
                        >
                          {Object.entries(liabilityLabels).map(([val, lbl]) => (
                            <option key={val} value={val}>
                              {lbl}
                            </option>
                          ))}
                        </SelectDropdown>
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          {tr(
                            "Mức đánh giá thủ công (VNĐ — bắt buộc khi gửi duyệt cuối)",
                            "Manual Assessed Amount (VND — required for final approval)"
                          )}
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={assessmentForm.assessedAmount}
                          onChange={(e) =>
                            setAssessmentForm({ ...assessmentForm, assessedAmount: e.target.value })
                          }
                          className="reference-input font-mono tabular-nums"
                          placeholder={tr("Nhập thủ công (không tự tính công thức)", "Enter manually (no auto-formula)")}
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          {tr("Đề xuất cấn trừ công nợ (VNĐ — tùy chọn)", "Proposed Invoice Offset (VND — optional)")}
                        </span>
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={assessmentForm.offsetProposedAmount}
                          onChange={(e) =>
                            setAssessmentForm({
                              ...assessmentForm,
                              offsetProposedAmount: e.target.value,
                            })
                          }
                          className="reference-input font-mono tabular-nums"
                          placeholder={tr("Để trống nếu không đề xuất cấn trừ", "Leave blank if no offset is proposed")}
                        />
                      </label>

                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          {tr("ID Hóa đơn đích cấn trừ (tùy chọn)", "Target Offset Invoice ID (optional)")}
                        </span>
                        <input
                          type="number"
                          min="1"
                          value={assessmentForm.offsetTargetInvoiceId}
                          onChange={(e) =>
                            setAssessmentForm({
                              ...assessmentForm,
                              offsetTargetInvoiceId: e.target.value,
                            })
                          }
                          className="reference-input font-mono tabular-nums"
                          placeholder={tr("VD: 900", "e.g. 900")}
                        />
                      </label>

                      <label className="block sm:col-span-2">
                        <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          {tr("Ghi chú đánh giá chi tiết", "Detailed Assessment Notes")}
                        </span>
                        <textarea
                          rows={3}
                          value={assessmentForm.assessmentNotes}
                          onChange={(e) =>
                            setAssessmentForm({ ...assessmentForm, assessmentNotes: e.target.value })
                          }
                          className="reference-input !h-auto py-2"
                          placeholder={tr(
                            "Đối chiếu hiện trường, chứng từ hóa đơn và đề xuất phương án...",
                            "Cross-check field inspection, receipts, and recommended resolution..."
                          )}
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-[#D4D7DF] dark:border-zinc-700">
                      <button
                        type="button"
                        disabled={savingAssessment}
                        onClick={() => handleSaveAssessment(false)}
                        className="reference-button-secondary whitespace-nowrap"
                      >
                        <Save size={14} />
                        <span>{savingAssessment ? tr("Đang lưu...", "Saving...") : tr("Lưu nháp đánh giá", "Save Draft")}</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingAssessment}
                        onClick={() => handleSaveAssessment(true)}
                        className="reference-button-primary whitespace-nowrap"
                      >
                        <Send size={14} />
                        <span>
                          {savingAssessment
                            ? tr("Đang gửi...", "Submitting...")
                            : tr("Gửi Business Operations duyệt cuối", "Submit for Final Approval")}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {isVi ? (
                      <>Hồ sơ đang ở trạng thái <strong>{getClaimStatusMeta(detail.status, true).label}</strong> — không còn trong giai đoạn đánh giá của Facility Manager.</>
                    ) : (
                      <>Claim is currently <strong>{getClaimStatusMeta(detail.status, false).label}</strong> — no longer in the Facility Manager assessment stage.</>
                    )}
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
