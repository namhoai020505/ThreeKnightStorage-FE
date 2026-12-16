import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { validateUploadFiles } from "../utils/validation";
import compensationClaimService, {
  CLAIM_STATUS_LABELS,
  uploadClaimEvidenceFiles,
} from "../api/compensationClaimService";

const CLAIM_STATUS_EN = {
  submitted: "Submitted",
  evidence_gathering: "Evidence Gathering",
  under_assessment: "Under Assessment",
  awaiting_final_approval: "Awaiting Final Approval",
  escalated: "Escalated",
  approved: "Approved",
  rejected: "Rejected",
  partially_settled: "Partially Settled",
  settled: "Settled",
  withdrawn: "Withdrawn",
};

export default function StaffCompensationClaimsPanel() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const getClaimStatusLabel = (status) =>
    isVi ? (CLAIM_STATUS_LABELS[status] || status) : (CLAIM_STATUS_EN[status] || status);
  const [claims, setClaims] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [reportClaim, setReportClaim] = useState(null);
  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");
  const [observedAt, setObservedAt] = useState("");
  const [inspectionId, setInspectionId] = useState("");
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await compensationClaimService.getStaffClaims({
        status: statusFilter || undefined,
        pageNumber: 1,
        pageSize: 50,
      });
      setClaims(Array.isArray(res?.items) ? res.items : []);
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách hồ sơ bồi thường.", "Unable to load compensation claims."));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, isVi]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  useEffect(() => {
    if (!reportClaim) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !saving) setReportClaim(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [reportClaim, saving]);

  const openReportModal = (claim) => {
    setReportClaim(claim);
    setSummary("");
    setDetails("");
    setObservedAt("");
    setInspectionId("");
    setFiles([]);
    setSaveError("");
  };

  const handleSaveReport = async (e) => {
    e.preventDefault();
    if (!reportClaim?.id || !summary.trim()) {
      setSaveError(tr("Vui lòng nhập tóm tắt biên bản hiện trường.", "Please enter an incident report summary."));
      return;
    }
    const fileCheck = validateUploadFiles(files, { maxFiles: 8 });
    if (!fileCheck.valid) {
      setSaveError(
        fileCheck.code === "TOO_MANY_FILES"
          ? t("validation.too_many_files", { maxFiles: fileCheck.maxFiles })
          : fileCheck.code === "FILE_TOO_LARGE"
          ? t("validation.file_too_large", { fileName: fileCheck.fileName })
          : t("validation.unsupported_file_type", { fileName: fileCheck.fileName })
      );
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const evidences = await uploadClaimEvidenceFiles(files, "incident_report");
      await compensationClaimService.recordIncidentReport(reportClaim.id, {
        summary: summary.trim(),
        details: details.trim() || null,
        observedAt: observedAt ? new Date(observedAt).toISOString() : null,
        inspectionId: inspectionId.trim() ? Number(inspectionId.trim()) : null,
        evidences,
      });
      setReportClaim(null);
      await loadClaims();
    } catch (err) {
      setSaveError(err?.message || tr("Không thể lưu biên bản hiện trường.", "Unable to save incident report."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
            {tr("Hồ sơ bồi thường sự cố cơ sở (Biên bản hiện trường)", "Facility Incident Compensation Claims (Field Reports)")}
          </h3>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {tr(
              "Nhân viên ghi nhận biên bản kiểm tra hiện trạng cơ sở vật chất (dột mái, rò rỉ nước, điện/điều hòa, PCCC...) và đính kèm chứng cứ; không định giá hay duyệt bồi thường.",
              "Staff record on-site facility infrastructure inspection reports (roof leaks, plumbing, electrical/HVAC, fire safety) and attach evidence; valuation and approval are handled by management."
            )}
          </p>
        </div>
        <SelectDropdown
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-w-[200px]"
        >
          <option value="">{tr("Tất cả trạng thái", "All statuses")}</option>
          {Object.keys(CLAIM_STATUS_LABELS).map((k) => (
            <option key={k} value={k}>{getClaimStatusLabel(k)}</option>
          ))}
        </SelectDropdown>
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-rose-700 font-semibold dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">{error}</div>
      )}

      {loading ? (
        <p className="py-8 text-center text-zinc-500 dark:text-zinc-400">
          {tr("Đang tải danh sách...", "Loading claims...")}
        </p>
      ) : claims.length === 0 ? (
        <p className="py-8 text-center text-zinc-500 dark:text-zinc-400 border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] rounded-lg">
          {tr("Không có hồ sơ bồi thường nào thuộc cơ sở của bạn.", "No compensation claims found for your facility.")}
        </p>
      ) : (
        <div className="space-y-2.5">
          {claims.map((claim) => (
            <div
              key={claim.id}
              className="rounded-lg border border-[#D4D7DF] bg-white p-4 flex flex-wrap items-center justify-between gap-3 dark:border-zinc-800 dark:bg-[#121216]"
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono tabular-nums font-bold text-[#2563EB] dark:text-blue-400">{claim.claimNo || `#${claim.id}`}</span>
                  <span className="whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2 py-0.5 text-[10px] font-bold text-zinc-700 dark:text-zinc-300">
                    {getClaimStatusLabel(claim.status)}
                  </span>
                </div>
                <p className="font-bold text-zinc-950 dark:text-zinc-100">{claim.title}</p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 line-clamp-2">{claim.incidentDescription}</p>
              </div>
              <button
                type="button"
                onClick={() => openReportModal(claim)}
                className="h-10 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] px-3.5 text-xs font-bold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer"
              >
                {tr("Lập / cập nhật biên bản hiện trường", "Record / Update Incident Report")}
              </button>
            </div>
          ))}
        </div>
      )}

      {reportClaim &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
            onClick={(e) => e.target === e.currentTarget && !saving && setReportClaim(null)}
          >
            <div className="w-full max-w-lg rounded-lg border border-[#D4D7DF] bg-white p-6 text-zinc-950 shadow-xl dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-100 space-y-4 text-xs">
              <div className="flex items-start justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                    {tr("Biên bản hiện trường", "On-site Incident Report")}
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span className="font-mono tabular-nums">{reportClaim.claimNo || `#${reportClaim.id}`}</span> · {reportClaim.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !saving && setReportClaim(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>

              {saveError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 p-3 font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
                  {saveError}
                </div>
              )}

              <form onSubmit={handleSaveReport} className="space-y-3">
                <label className="block">
                  <span className="font-bold text-zinc-700 dark:text-zinc-300">
                    {tr("Tóm tắt hiện trường *", "Incident Summary *")}
                  </span>
                  <input
                    type="text"
                    required
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder={tr("VD: Xác nhận khớp nối ống thoát nước trần bị rò rỉ", "e.g., Confirmed leaking ceiling drain pipe joint")}
                    className="mt-1 h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 text-zinc-950 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
                  />
                </label>
                <label className="block">
                  <span className="font-bold text-zinc-700 dark:text-zinc-300">
                    {tr("Chi tiết ghi nhận", "Detailed Observations")}
                  </span>
                  <textarea
                    rows="3"
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder={tr("Mô tả biện pháp xử lý ban đầu, tình trạng hàng hóa...", "Describe initial mitigation steps, observed item condition...")}
                    className="mt-1 w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2 text-zinc-950 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="font-bold text-zinc-700 dark:text-zinc-300">
                      {tr("Thời điểm kiểm tra", "Observed At")}
                    </span>
                    <input
                      type="datetime-local"
                      value={observedAt}
                      onChange={(e) => setObservedAt(e.target.value)}
                      className="mt-1 h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 font-mono tabular-nums text-zinc-950 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
                    />
                  </label>
                  <label className="block">
                    <span className="font-bold text-zinc-700 dark:text-zinc-300">
                      {tr("Mã kiểm tra (tùy chọn)", "Inspection ID (optional)")}
                    </span>
                    <input
                      type="number"
                      min="1"
                      value={inspectionId}
                      onChange={(e) => setInspectionId(e.target.value)}
                      className="mt-1 h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 font-mono tabular-nums text-zinc-950 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="font-bold text-zinc-700 dark:text-zinc-300">
                    {tr("Đính kèm ảnh / PDF biên bản", "Attach Photos / PDF Report")}
                  </span>
                  <input
                    type="file"
                    multiple
                    onChange={(e) => setFiles(Array.from(e.target.files || []))}
                    className="mt-1 block text-zinc-700 dark:text-zinc-300"
                  />
                </label>
                <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E6EC] dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setReportClaim(null)}
                    className="h-10 whitespace-nowrap rounded-md border border-[#D4D7DF] px-4 font-bold text-zinc-700 hover:bg-[#F4F5F8] dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {tr("Hủy", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-10 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] px-4 font-bold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {saving ? tr("Đang lưu...", "Saving...") : tr("Lưu biên bản", "Save Report")}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
