import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import SelectDropdown from "@/components/ui/select-dropdown";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import customerRentalService from "../api/customerRentalService";
import customerSupportService from "../api/customerSupportService";
import { parseNonNegativeAmount, validateUploadFiles } from "../utils/validation";
import { useLanguage } from "../context/LanguageContext";
import compensationClaimService, {
  CLAIM_STATUS_LABELS,
  EVIDENCE_DOCUMENT_TYPES,
  OFFSET_CONSENT_LABELS,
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

const OFFSET_CONSENT_EN = {
  none: "No offset proposed",
  pending_customer_consent: "Awaiting customer consent",
  consented: "Customer consented to offset",
  declined: "Customer declined offset (bank payout)",
};

const EVIDENCE_TYPE_EN = {
  photo: "Incident / Goods Photo",
  video: "Video",
  receipt: "Receipt",
  purchase_invoice: "Purchase Invoice",
  incident_report: "Incident Report",
  inspection_record: "Inspection Record",
  offset_consent_proof: "Offset Consent Proof",
  payout_proof: "Payout Proof",
  other: "Other",
};

const WITHDRAWABLE_STATUSES = new Set([
  "submitted",
  "evidence_gathering",
  "under_assessment",
  "awaiting_final_approval",
]);

export default function CustomerCompensationClaims() {
  const { lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const formatMoney = (value) => {
    if (value == null || value === "") return tr("Chưa xác định", "Not specified");
    return formatCurrency(Number(value));
  };
  const getClaimStatusLabel = (status) =>
    isVi ? (CLAIM_STATUS_LABELS[status] || status) : (CLAIM_STATUS_EN[status] || status);
  const getOffsetConsentLabel = (status) =>
    isVi ? (OFFSET_CONSENT_LABELS[status] || status) : (OFFSET_CONSENT_EN[status] || status);
  const getEvidenceTypeLabel = (dt) =>
    isVi ? dt.label : (EVIDENCE_TYPE_EN[dt.value] || dt.label);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedClaim, setSelectedClaim] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Create form state
  const [createOpen, setCreateOpen] = useState(false);
  const [rentals, setRentals] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [storedItems, setStoredItems] = useState([]);
  const [agreementId, setAgreementId] = useState("");
  const [ticketId, setTicketId] = useState("");
  const [title, setTitle] = useState("");
  const [incidentDescription, setIncidentDescription] = useState("");
  const [incidentOccurredAt, setIncidentOccurredAt] = useState("");
  const [requestedAmount, setRequestedAmount] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState({});
  const [itemMetaMap, setItemMetaMap] = useState({});
  const [customItems, setCustomItems] = useState([]);
  const [evidenceType, setEvidenceType] = useState("photo");
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [createError, setCreateError] = useState("");

  // Detail actions state
  const [consentModal, setConsentModal] = useState(null); // { consent: true|false }
  const [consentNote, setConsentNote] = useState("");
  const [consentFiles, setConsentFiles] = useState([]);
  const [consentSaving, setConsentSaving] = useState(false);
  const [consentError, setConsentError] = useState("");

  const [extraEvidenceType, setExtraEvidenceType] = useState("photo");
  const [extraEvidenceFiles, setExtraEvidenceFiles] = useState([]);
  const [extraEvidenceSaving, setExtraEvidenceSaving] = useState(false);

  const [withdrawing, setWithdrawing] = useState(false);

  const loadClaims = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await compensationClaimService.getMyClaims({ pageNumber: 1, pageSize: 50 });
      setClaims(Array.isArray(res?.items) ? res.items : []);
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách hồ sơ bồi thường.", "Unable to load compensation claims."));
    } finally {
      setLoading(false);
    }
  }, [isVi]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  useEffect(() => {
    if (!createOpen && !consentModal) return;
    const handleKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (consentModal && !consentSaving) setConsentModal(null);
      else if (createOpen && !submitting) setCreateOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [createOpen, submitting, consentModal, consentSaving]);

  const openClaimDetail = async (id) => {
    setDetailLoading(true);
    try {
      const detail = await compensationClaimService.getMyClaimDetail(id);
      setSelectedClaim(detail);
    } catch (err) {
      setError(err?.message || tr("Không thể tải chi tiết hồ sơ.", "Unable to load claim details."));
    } finally {
      setDetailLoading(false);
    }
  };

  const openCreateModal = async () => {
    setCreateError("");
    setCreateOpen(true);
    try {
      const [myRentals, myTickets] = await Promise.all([
        customerRentalService.getMyRentals(),
        customerSupportService.getTickets().catch(() => []),
      ]);
      const list = Array.isArray(myRentals) ? myRentals : [];
      setRentals(list);
      setTickets(Array.isArray(myTickets) ? myTickets : []);
      if (list.length > 0 && !agreementId) {
        setAgreementId(String(list[0].agreementId));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!createOpen || !agreementId) {
      setStoredItems([]);
      return;
    }
    customerRentalService
      .getStoredItems(agreementId)
      .then((res) => {
        const list = Array.isArray(res) ? res : (res?.items || []);
        setStoredItems(list);
      })
      .catch(() => setStoredItems([]));
  }, [createOpen, agreementId]);

  const matchingTickets = useMemo(() => {
    if (!agreementId) return tickets;
    return tickets.filter((tk) => !tk.agreementId || String(tk.agreementId) === String(agreementId));
  }, [tickets, agreementId]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!agreementId || !title.trim() || !incidentDescription.trim()) {
      setCreateError(tr("Vui lòng chọn hợp đồng và nhập tiêu đề, mô tả sự cố.", "Please select an agreement and enter a title and incident description."));
      return;
    }
    const parsedRequested = parseNonNegativeAmount(requestedAmount.trim());
    if (!parsedRequested.valid) {
      setCreateError(tr("Số tiền đề xuất phải lớn hơn hoặc bằng 0.", "Requested amount must be non-negative."));
      return;
    }
    const fileCheck = validateUploadFiles(evidenceFiles, { maxFiles: 8 });
    if (!fileCheck.valid) {
      setCreateError(
        fileCheck.code === "TOO_MANY_FILES"
          ? tr(`Chỉ được đính kèm tối đa ${fileCheck.maxFiles} tệp.`, `Maximum ${fileCheck.maxFiles} files allowed.`)
          : fileCheck.code === "FILE_TOO_LARGE"
          ? tr(`Tệp "${fileCheck.fileName}" vượt quá dung lượng 10MB.`, `File "${fileCheck.fileName}" exceeds 10MB limit.`)
          : tr(`Định dạng tệp "${fileCheck.fileName}" không được hỗ trợ.`, `Unsupported file type for "${fileCheck.fileName}".`)
      );
      return;
    }
    setSubmitting(true);
    setCreateError("");
    try {
      const uploadedEvidences = await uploadClaimEvidenceFiles(evidenceFiles, evidenceType);
      const declaredClaimItems = storedItems
        .filter((it) => selectedItemIds[it.id])
        .map((it) => {
          const meta = itemMetaMap[it.id] || {};
          return {
            storedItemId: it.id,
            quantityClaimed: Math.max(1, Number(meta.quantityClaimed || it.quantity || 1)),
            damageDescription: meta.damageDescription || null,
            requestedItemAmount:
              meta.requestedItemAmount !== undefined && meta.requestedItemAmount !== ""
                ? Number(meta.requestedItemAmount)
                : null,
          };
        });

      const extraClaimItems = customItems
        .filter((it) => it.itemName && it.itemName.trim())
        .map((it) => ({
          storedItemId: null,
          itemName: it.itemName.trim(),
          category: it.category || "personal",
          quantityClaimed: Math.max(1, Number(it.quantityClaimed || 1)),
          damageDescription: it.damageDescription || null,
          requestedItemAmount:
            it.requestedItemAmount !== undefined && it.requestedItemAmount !== ""
              ? Number(it.requestedItemAmount)
              : null,
        }));

      const payload = {
        agreementId: Number(agreementId),
        ticketId: ticketId ? Number(ticketId) : null,
        title: title.trim(),
        incidentDescription: incidentDescription.trim(),
        incidentOccurredAt: incidentOccurredAt ? new Date(incidentOccurredAt).toISOString() : null,
        requestedAmount: requestedAmount.trim() !== "" ? Number(requestedAmount) : null,
        currency: "VND",
        items: [...declaredClaimItems, ...extraClaimItems],
        evidences: uploadedEvidences,
      };

      const created = await compensationClaimService.createClaim(payload);
      setCreateOpen(false);
      setTitle("");
      setIncidentDescription("");
      setRequestedAmount("");
      setSelectedItemIds({});
      setCustomItems([]);
      setEvidenceFiles([]);
      await loadClaims();
      if (created?.id) setSelectedClaim(created);
    } catch (err) {
      setCreateError(err?.message || tr("Không thể gửi hồ sơ bồi thường.", "Unable to submit compensation claim."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitConsent = async (e) => {
    e.preventDefault();
    if (!selectedClaim?.id || !consentModal) return;
    setConsentSaving(true);
    setConsentError("");
    try {
      const uploaded = await uploadClaimEvidenceFiles(consentFiles, "offset_consent_proof");
      const updated = await compensationClaimService.respondOffsetConsent(selectedClaim.id, {
        consent: consentModal.consent,
        note: consentNote.trim() || null,
        evidence: uploaded[0] || null,
      });
      setSelectedClaim(updated);
      setConsentModal(null);
      setConsentNote("");
      setConsentFiles([]);
      loadClaims();
    } catch (err) {
      setConsentError(err?.message || tr("Không thể ghi nhận phản hồi đồng thuận.", "Unable to record consent response."));
    } finally {
      setConsentSaving(false);
    }
  };

  const handleUploadExtraEvidence = async (e) => {
    e.preventDefault();
    if (!selectedClaim?.id || extraEvidenceFiles.length === 0) return;
    setExtraEvidenceSaving(true);
    try {
      const uploaded = await uploadClaimEvidenceFiles(extraEvidenceFiles, extraEvidenceType);
      for (const ev of uploaded) {
        await compensationClaimService.addCustomerEvidence(selectedClaim.id, ev);
      }
      setExtraEvidenceFiles([]);
      await openClaimDetail(selectedClaim.id);
    } catch (err) {
      setError(err?.message || tr("Không thể bổ sung chứng cứ.", "Unable to upload additional evidence."));
    } finally {
      setExtraEvidenceSaving(false);
    }
  };

  const handleWithdraw = async () => {
    if (!selectedClaim?.id || withdrawing) return;
    setWithdrawing(true);
    try {
      const updated = await compensationClaimService.withdrawClaim(
        selectedClaim.id,
        tr("Khách hàng chủ động rút đơn", "Customer withdrew claim")
      );
      setSelectedClaim(updated);
      loadClaims();
    } catch (err) {
      setError(err?.message || tr("Không thể rút đơn.", "Unable to withdraw claim."));
    } finally {
      setWithdrawing(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header />

      {/* Full-Width Obsidian Claims Header Band */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4 px-4 py-6 sm:px-6">
          <div>
            <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
              {tr("Yêu cầu bồi thường hàng hóa", "Goods Compensation Claims")}
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-zinc-300">
              {tr(
                "Luồng bồi thường độc lập với Hoàn tiền/Cọc. Hỗ trợ chọn đồ đã khai báo (kể cả chưa xác minh) hoặc bổ sung đồ mới.",
                "Separate workflow from deposit refunds. Select declared items (including unverified items) or add undeclared items."
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#2563EB] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#3B82F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] transition cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">add_circle</span>
            {tr("Gửi yêu cầu bồi thường", "Submit Claim")}
          </button>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[0.95fr_1.35fr] gap-6">
          {/* Left: Claim list */}
          <div className="rounded-lg border border-[#D4D7DF] bg-white p-4 dark:border-zinc-800 dark:bg-[#121216] space-y-3">
            <h2 className="font-display text-sm font-extrabold tracking-tight border-b border-[#E4E6EC] dark:border-zinc-800 pb-2.5 text-zinc-950 dark:text-white">
              {tr(`Hồ sơ của tôi (${claims.length})`, `My Claims (${claims.length})`)}
            </h2>
            {loading ? (
              <p className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">{tr("Đang tải...", "Loading...")}</p>
            ) : claims.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">{tr("Bạn chưa gửi hồ sơ bồi thường nào.", "You have not submitted any compensation claims yet.")}</p>
            ) : (
              <div className="space-y-2">
                {claims.map((claim) => {
                  const isActive = selectedClaim?.id === claim.id;
                  return (
                    <button
                      key={claim.id}
                      type="button"
                      onClick={() => openClaimDetail(claim.id)}
                      className={`w-full text-left rounded-md border p-3.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer space-y-1.5 ${
                        isActive
                          ? "border-[#18181B] bg-[#F4F5F8] dark:border-[#3B82F6] dark:bg-[#2563EB]/15"
                          : "border-[#D4D7DF] bg-white hover:border-[#18181B] hover:bg-[#F4F5F8] dark:border-zinc-800 dark:bg-[#18181B]/60 dark:hover:border-zinc-600"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#2563EB] tabular-nums dark:text-[#60A5FA]">
                          {claim.claimNo || `#${claim.id}`}
                        </span>
                        <span className="whitespace-nowrap rounded-sm border border-[#D4D7DF] bg-white px-2 py-0.5 text-[10px] font-bold text-zinc-700 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-300">
                          {getClaimStatusLabel(claim.status)}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-zinc-950 dark:text-zinc-100 line-clamp-1">{claim.title}</p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {tr("Yêu cầu:", "Requested:")} <strong className="font-mono text-zinc-900 tabular-nums dark:text-zinc-100">{formatMoney(claim.requestedAmount)}</strong>
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Detail */}
          <div className="rounded-lg border border-[#D4D7DF] bg-white p-5 dark:border-zinc-800 dark:bg-[#121216]">
            {detailLoading ? (
              <p className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">{tr("Đang tải chi tiết hồ sơ...", "Loading claim details...")}</p>
            ) : !selectedClaim ? (
              <p className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {tr(
                  "Chọn một hồ sơ ở danh sách bên trái để xem chi tiết 4 khoản tiền, chứng cứ và phản hồi đồng thuận.",
                  "Select a claim from the list on the left to view the 4 amount breakdowns, evidence, and consent responses."
                )}
              </p>
            ) : (
              <div className="space-y-5 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3.5">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#2563EB] tabular-nums dark:text-[#60A5FA]">{selectedClaim.claimNo || `#${selectedClaim.id}`}</span>
                    <h2 className="font-display text-base font-extrabold tracking-tight mt-0.5 text-zinc-950 dark:text-white">{selectedClaim.title}</h2>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {tr("Trạng thái:", "Status:")} <strong className="text-zinc-900 dark:text-zinc-200">{getClaimStatusLabel(selectedClaim.status)}</strong>
                    </p>
                  </div>
                  {WITHDRAWABLE_STATUSES.has(selectedClaim.status) && (
                    <button
                      type="button"
                      disabled={withdrawing}
                      onClick={handleWithdraw}
                      className="min-h-[36px] whitespace-nowrap rounded-md border border-red-200 bg-red-50 px-3 py-1.5 font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70 cursor-pointer"
                    >
                      {withdrawing ? tr("Đang rút...", "Withdrawing...") : tr("Rút đơn", "Withdraw Claim")}
                    </button>
                  )}
                </div>

                {/* 4 separate money cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-[#D4D7DF] rounded-md border border-[#D4D7DF] bg-[#F4F5F8] dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#18181B]">
                  <div className="p-3">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{tr("Số yêu cầu", "Requested")}</span>
                    <strong className="mt-1 block font-mono text-sm tabular-nums text-zinc-950 dark:text-zinc-100">{formatMoney(selectedClaim.requestedAmount)}</strong>
                  </div>
                  <div className="p-3">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{tr("Số đánh giá", "Assessed")}</span>
                    <strong className="mt-1 block font-mono text-sm tabular-nums text-[#2563EB] dark:text-[#60A5FA]">
                      {formatMoney(selectedClaim.assessedAmount)}
                    </strong>
                  </div>
                  <div className="p-3">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{tr("Cấn trừ đồng thuận", "Agreed Offset")}</span>
                    <strong className="mt-1 block font-mono text-sm tabular-nums text-amber-700 dark:text-amber-400">
                      {formatMoney(selectedClaim.offsetAmount ?? selectedClaim.offsetProposedAmount)}
                    </strong>
                  </div>
                  <div className="p-3">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{tr("Chi thực tế", "Cash Payout")}</span>
                    <strong className="mt-1 block font-mono text-sm tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatMoney(selectedClaim.cashPayoutAmount)}
                    </strong>
                  </div>
                </div>

                {/* Offset Consent Banner */}
                {selectedClaim.offsetConsentStatus === "pending_customer_consent" && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100 space-y-2.5">
                    <p className="font-display font-extrabold text-sm">{tr("Cần xác nhận đồng thuận cấn trừ công nợ", "Balance Offset Consent Required")}</p>
                    <p className="text-xs leading-relaxed">
                      {tr("Quản lý cơ sở đề xuất cấn trừ", "The Facility Manager proposed offsetting")}{" "}
                      <strong className="font-mono tabular-nums">{formatMoney(selectedClaim.offsetProposedAmount)}</strong>{" "}
                      {tr("vào hóa đơn", "against invoice")}{" "}
                      <strong className="font-mono tabular-nums">{selectedClaim.offsetTargetInvoiceNo || `#${selectedClaim.offsetTargetInvoiceId}`}</strong>.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setConsentError("");
                          setConsentModal({ consent: true });
                        }}
                        className="min-h-[40px] whitespace-nowrap rounded-md bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        {tr("Đồng ý cấn trừ", "Accept Offset")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConsentError("");
                          setConsentModal({ consent: false });
                        }}
                        className="min-h-[40px] whitespace-nowrap rounded-md border border-red-300 bg-white px-3.5 py-2 font-bold text-red-700 hover:bg-red-50 dark:border-red-800 dark:bg-[#121216] dark:text-red-300 dark:hover:bg-red-950/50 cursor-pointer"
                      >
                        {tr("Từ chối (nhận chuyển khoản)", "Decline (Receive Bank Transfer)")}
                      </button>
                    </div>
                  </div>
                )}

                {selectedClaim.offsetConsentStatus && selectedClaim.offsetConsentStatus !== "none" && (
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                    {tr("Trạng thái đồng thuận cấn trừ:", "Offset consent status:")}{" "}
                    <strong className="text-zinc-900 dark:text-zinc-100">{getOffsetConsentLabel(selectedClaim.offsetConsentStatus)}</strong>
                  </p>
                )}

                {(selectedClaim.status === "partially_settled" || selectedClaim.status === "settled") && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-100 space-y-1">
                    <p className="font-display font-extrabold">{tr("Thông tin chi trả bồi thường", "Payout Information")}</p>
                    <p>{tr("Mã giao dịch / UNC:", "Transaction Ref:")} <strong className="font-mono tabular-nums">{selectedClaim.payoutReference || "—"}</strong></p>
                    {selectedClaim.payoutPaidAt && (
                      <p>{tr("Thời gian chi:", "Paid at:")} <span className="font-mono tabular-nums">{new Date(selectedClaim.payoutPaidAt).toLocaleString(isVi ? "vi-VN" : "en-US")}</span></p>
                    )}
                    {selectedClaim.payoutProofDocumentUrl && (
                      <a
                        href={selectedClaim.payoutProofDocumentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block font-bold text-emerald-700 dark:text-emerald-300 underline"
                      >
                        {tr("Tải chứng từ chi trả →", "Download payout receipt →")}
                      </a>
                    )}
                  </div>
                )}

                <div>
                  <h3 className="font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">{tr("Mô tả sự cố", "Incident Description")}</h3>
                  <p className="rounded-md border border-[#E4E6EC] bg-[#F4F5F8] p-3 text-zinc-800 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-200 whitespace-pre-wrap">
                    {selectedClaim.incidentDescription}
                  </p>
                </div>

                {Array.isArray(selectedClaim.items) && selectedClaim.items.length > 0 && (
                  <div>
                    <h3 className="font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      {tr(`Hàng hóa bị ảnh hưởng (${selectedClaim.items.length})`, `Affected Items (${selectedClaim.items.length})`)}
                    </h3>
                    <div className="space-y-1.5">
                      {selectedClaim.items.map((it, idx) => (
                        <div
                          key={it.id || idx}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-2.5 dark:border-zinc-800 dark:bg-[#18181B]"
                        >
                          <div>
                            <span className="font-bold text-zinc-950 dark:text-zinc-100">{it.itemName}</span>{" "}
                            <span className="font-mono text-zinc-500 tabular-nums dark:text-zinc-400">×{it.quantityClaimed}</span>
                            {it.damageDescription && (
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{it.damageDescription}</p>
                            )}
                          </div>
                          <span className="font-mono font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
                            {it.requestedItemAmount != null ? formatMoney(it.requestedItemAmount) : tr("Chưa định giá", "Not valued")}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {Array.isArray(selectedClaim.evidences) && selectedClaim.evidences.length > 0 && (
                  <div>
                    <h3 className="font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
                      {tr(`Chứng cứ & Tài liệu đính kèm (${selectedClaim.evidences.length})`, `Evidence & Attachments (${selectedClaim.evidences.length})`)}
                    </h3>
                    <div className="space-y-1.5">
                      {selectedClaim.evidences.map((ev, idx) => (
                        <div
                          key={ev.id || idx}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-2.5 dark:border-zinc-800 dark:bg-[#18181B]"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                              {ev.title || ev.fileName || tr(`Tài liệu #${idx + 1}`, `Document #${idx + 1}`)}
                            </span>
                            <span className="ml-2 whitespace-nowrap rounded-sm border border-[#D4D7DF] bg-white px-1.5 py-0.5 text-[10px] font-bold text-zinc-600 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-300">
                              {isVi ? (EVIDENCE_DOCUMENT_TYPES.find((d) => d.value === ev.documentType)?.label || ev.documentType) : (EVIDENCE_TYPE_EN[ev.documentType] || ev.documentType)}
                            </span>
                          </div>
                          {ev.objectUrl && (
                            <a
                              href={ev.objectUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="whitespace-nowrap font-bold text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                            >
                              {tr("Xem tệp →", "View file →")}
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Add extra evidence */}
                <form onSubmit={handleUploadExtraEvidence} className="rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3.5 space-y-2.5 dark:border-zinc-800 dark:bg-[#18181B]">
                  <p className="font-bold text-zinc-950 dark:text-zinc-100">{tr("Bổ sung chứng cứ", "Add Supporting Evidence")}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <SelectDropdown
                      value={extraEvidenceType}
                      onChange={(e) => setExtraEvidenceType(e.target.value)}
                      className="min-w-[200px]"
                    >
                      {EVIDENCE_DOCUMENT_TYPES.map((dt) => (
                        <option key={dt.value} value={dt.value}>{getEvidenceTypeLabel(dt)}</option>
                      ))}
                    </SelectDropdown>
                    <input
                      type="file"
                      multiple
                      onChange={(e) => setExtraEvidenceFiles(Array.from(e.target.files || []))}
                      className="text-xs text-zinc-700 dark:text-zinc-300"
                    />
                    <button
                      type="submit"
                      disabled={extraEvidenceSaving || extraEvidenceFiles.length === 0}
                      className="min-h-[36px] whitespace-nowrap rounded-md bg-[#18181B] px-3.5 py-1.5 font-bold text-white hover:bg-[#2563EB] disabled:opacity-40 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition cursor-pointer"
                    >
                      {extraEvidenceSaving ? tr("Đang tải lên...", "Uploading...") : tr("Tải lên", "Upload")}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </main>

      <Footer />

      {/* Create Claim Modal */}
      {createOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={(e) => e.target === e.currentTarget && !submitting && setCreateOpen(false)}
          >
            <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-lg border border-[#D4D7DF] bg-white p-6 text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100">
              <div className="flex items-start justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3.5">
                <h2 className="font-display text-lg font-extrabold tracking-tight">{tr("Gửi yêu cầu bồi thường hàng hóa", "Submit Goods Compensation Claim")}</h2>
                <button
                  type="button"
                  onClick={() => !submitting && setCreateOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-md text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="mt-4 flex-1 overflow-y-auto space-y-3.5 pr-1 text-xs">
                {createError && (
                  <div className="rounded-md border border-red-200 bg-red-50 p-3 font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                    {createError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-bold block mb-1">{tr("Hợp đồng *", "Agreement *")}</span>
                    <SelectDropdown
                      required
                      value={agreementId}
                      onChange={(e) => setAgreementId(e.target.value)}
                      className="w-full"
                    >
                      <option value="">{tr("-- Chọn hợp đồng --", "-- Select agreement --")}</option>
                      {rentals.map((r) => (
                        <option key={r.agreementId} value={r.agreementId}>
                          {r.agreementNo || `#${r.agreementId}`} • {r.unitCode}
                        </option>
                      ))}
                    </SelectDropdown>
                  </label>

                  <label className="block">
                    <span className="font-bold block mb-1">{tr("Ticket sự cố liên quan (tùy chọn)", "Related Support Ticket (optional)")}</span>
                    <SelectDropdown
                      value={ticketId}
                      onChange={(e) => setTicketId(e.target.value)}
                      className="w-full"
                    >
                      <option value="">{tr("-- Không gắn ticket --", "-- No linked ticket --")}</option>
                      {matchingTickets.map((tk) => (
                        <option key={tk.id} value={tk.id}>
                          {tk.ticketNo} • {tk.subject}
                        </option>
                      ))}
                    </SelectDropdown>
                  </label>
                </div>

                <label className="block">
                  <span className="font-bold">{tr("Tiêu đề sự cố *", "Incident Title *")}</span>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={tr("VD: Hư hỏng hàng hóa do dột mái kho", "e.g., Damaged goods due to roof leak")}
                    className="mt-1 w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2 text-zinc-950 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                  />
                </label>

                <label className="block">
                  <span className="font-bold">{tr("Mô tả chi tiết *", "Detailed Description *")}</span>
                  <textarea
                    required
                    rows="3"
                    value={incidentDescription}
                    onChange={(e) => setIncidentDescription(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2 text-zinc-950 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="font-bold">{tr("Thời điểm phát hiện (tùy chọn)", "Date/Time Discovered (optional)")}</span>
                    <input
                      type="datetime-local"
                      value={incidentOccurredAt}
                      onChange={(e) => setIncidentOccurredAt(e.target.value)}
                      className="mt-1 w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2 font-mono text-zinc-950 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                    />
                  </label>
                  <label className="block">
                    <span className="font-bold">{tr("Số tiền đề xuất thủ công (VNĐ, tùy chọn)", "Requested Amount (VND, optional)")}</span>
                    <input
                      type="number"
                      min="0"
                      value={requestedAmount}
                      onChange={(e) => setRequestedAmount(e.target.value)}
                      placeholder={tr("Để trống nếu chưa tự định giá", "Leave blank if not yet valued")}
                      className="mt-1 w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2 font-mono tabular-nums text-zinc-950 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                    />
                  </label>
                </div>

                {/* Stored items selection (allows unverified) */}
                {storedItems.length > 0 && (
                  <div className="rounded-md border border-[#D4D7DF] bg-[#F4F5F8] dark:border-zinc-800 dark:bg-[#18181B] p-3 space-y-2">
                    <p className="font-bold">{tr("Chọn hàng đã khai báo bị ảnh hưởng (cho phép chọn cả món chưa xác minh)", "Select affected declared items (unverified items allowed)")}</p>
                    <div className="max-h-40 overflow-y-auto space-y-1.5">
                      {storedItems.map((it) => {
                        const checked = Boolean(selectedItemIds[it.id]);
                        return (
                          <div key={it.id} className="rounded-md border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216] p-2.5 space-y-1.5">
                            <label className="flex items-center justify-between gap-2 cursor-pointer">
                              <span className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setSelectedItemIds((prev) => ({ ...prev, [it.id]: e.target.checked }))
                                  }
                                />
                                <span className="font-semibold">{it.itemName} ({tr("SL:", "Qty:")} {it.quantity})</span>
                              </span>
                              <span className={`whitespace-nowrap rounded-sm border px-2 py-0.5 text-[10px] font-bold ${
                                it.verificationStatus === "verified"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                              }`}>
                                {it.verificationStatus === "verified" ? tr("Đã xác minh", "Verified") : tr("Chưa xác minh", "Unverified")}
                              </span>
                            </label>
                            {checked && (
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pl-5">
                                <input
                                  type="number"
                                  min="1"
                                  placeholder={tr("SL hư hỏng", "Damaged qty")}
                                  value={itemMetaMap[it.id]?.quantityClaimed ?? it.quantity}
                                  onChange={(e) =>
                                    setItemMetaMap((prev) => ({
                                      ...prev,
                                      [it.id]: { ...prev[it.id], quantityClaimed: e.target.value },
                                    }))
                                  }
                                  className="rounded-md border border-[#D4D7DF] bg-white px-2 py-1 font-mono tabular-nums text-zinc-950 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                                />
                                <input
                                  type="text"
                                  placeholder={tr("Mô tả hư hỏng", "Damage description")}
                                  value={itemMetaMap[it.id]?.damageDescription ?? ""}
                                  onChange={(e) =>
                                    setItemMetaMap((prev) => ({
                                      ...prev,
                                      [it.id]: { ...prev[it.id], damageDescription: e.target.value },
                                    }))
                                  }
                                  className="rounded-md border border-[#D4D7DF] bg-white px-2 py-1 text-zinc-950 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                                />
                                <input
                                  type="number"
                                  min="0"
                                  placeholder={tr("Giá trị đề xuất", "Requested amount")}
                                  value={itemMetaMap[it.id]?.requestedItemAmount ?? ""}
                                  onChange={(e) =>
                                    setItemMetaMap((prev) => ({
                                      ...prev,
                                      [it.id]: { ...prev[it.id], requestedItemAmount: e.target.value },
                                    }))
                                  }
                                  className="rounded-md border border-[#D4D7DF] bg-white px-2 py-1 font-mono tabular-nums text-zinc-950 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Custom undeclared items */}
                <div className="rounded-md border border-[#D4D7DF] bg-[#F4F5F8] dark:border-zinc-800 dark:bg-[#18181B] p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold">{tr("Đồ vật chưa khai báo trước (tùy chọn)", "Undeclared Items (optional)")}</p>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomItems((prev) => [
                          ...prev,
                          { itemName: "", quantityClaimed: 1, damageDescription: "", requestedItemAmount: "" },
                        ])
                      }
                      className="text-[#2563EB] dark:text-[#60A5FA] font-bold hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {tr("+ Thêm dòng", "+ Add item")}
                    </button>
                  </div>
                  {customItems.map((ci, idx) => (
                    <div key={idx} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        placeholder={tr("Tên đồ vật", "Item name")}
                        value={ci.itemName}
                        onChange={(e) =>
                          setCustomItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, itemName: e.target.value } : row))
                          )
                        }
                        className="rounded-md border border-[#D4D7DF] bg-white px-2 py-1.5 text-zinc-950 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
                      />
                      <input
                        type="number"
                        min="1"
                        placeholder={tr("SL", "Qty")}
                        value={ci.quantityClaimed}
                        onChange={(e) =>
                          setCustomItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, quantityClaimed: e.target.value } : row))
                          )
                        }
                        className="rounded-md border border-[#D4D7DF] bg-white px-2 py-1.5 font-mono tabular-nums text-zinc-950 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
                      />
                      <input
                        type="text"
                        placeholder={tr("Mô tả hư hỏng", "Damage description")}
                        value={ci.damageDescription}
                        onChange={(e) =>
                          setCustomItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, damageDescription: e.target.value } : row))
                          )
                        }
                        className="rounded-md border border-[#D4D7DF] bg-white px-2 py-1.5 text-zinc-950 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder={tr("Giá trị (VNĐ)", "Value (VND)")}
                        value={ci.requestedItemAmount}
                        onChange={(e) =>
                          setCustomItems((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, requestedItemAmount: e.target.value } : row))
                          )
                        }
                        className="rounded-md border border-[#D4D7DF] bg-white px-2 py-1.5 font-mono tabular-nums text-zinc-950 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
                      />
                    </div>
                  ))}
                </div>

                {/* Initial evidence */}
                <div className="rounded-md border border-[#D4D7DF] bg-[#F4F5F8] dark:border-zinc-800 dark:bg-[#18181B] p-3 space-y-2">
                  <p className="font-bold">{tr("Chứng cứ đính kèm (Ảnh / Video / Hóa đơn)", "Supporting Evidence (Photos / Videos / Receipts)")}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <SelectDropdown
                      value={evidenceType}
                      onChange={(e) => setEvidenceType(e.target.value)}
                      className="min-w-[200px]"
                    >
                      {EVIDENCE_DOCUMENT_TYPES.map((dt) => (
                        <option key={dt.value} value={dt.value}>{getEvidenceTypeLabel(dt)}</option>
                      ))}
                    </SelectDropdown>
                    <input
                      type="file"
                      multiple
                      onChange={(e) => setEvidenceFiles(Array.from(e.target.files || []))}
                      className="text-zinc-700 dark:text-zinc-300"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setCreateOpen(false)}
                    className="min-h-[40px] whitespace-nowrap rounded-md border border-[#D4D7DF] bg-white px-4 py-2 font-bold text-zinc-700 hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {tr("Hủy", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[40px] whitespace-nowrap bastion-chamfer-sm bg-[#18181B] px-5 py-2 font-bold text-white hover:bg-[#2563EB] disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition cursor-pointer"
                  >
                    {submitting ? tr("Đang gửi...", "Submitting...") : tr("Gửi yêu cầu", "Submit Claim")}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Offset Consent Modal */}
      {consentModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
            onClick={(e) => e.target === e.currentTarget && !consentSaving && setConsentModal(null)}
          >
            <div className="w-full max-w-md rounded-lg border border-[#D4D7DF] bg-white p-6 text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100 space-y-4 text-xs">
              <h3 className="font-display text-base font-extrabold tracking-tight">
                {consentModal.consent
                  ? tr("Xác nhận đồng ý cấn trừ", "Confirm Balance Offset Agreement")
                  : tr("Từ chối cấn trừ (nhận chuyển khoản)", "Decline Offset (Receive Bank Transfer)")}
              </h3>
              {consentError && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {consentError}
                </div>
              )}
              <form onSubmit={handleSubmitConsent} className="space-y-3">
                <label className="block">
                  <span className="font-bold">{tr("Ghi chú phản hồi (tùy chọn)", "Response Note (optional)")}</span>
                  <textarea
                    rows="3"
                    value={consentNote}
                    onChange={(e) => setConsentNote(e.target.value)}
                    placeholder={tr("Nhập ghi chú xác nhận...", "Enter your confirmation note...")}
                    className="mt-1 w-full rounded-md border border-[#D4D7DF] bg-white px-3 py-2 text-zinc-950 outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                  />
                </label>
                <label className="block">
                  <span className="font-bold">{tr("Biên bản đồng thuận đính kèm (tùy chọn)", "Attach Signed Consent Document (optional)")}</span>
                  <input
                    type="file"
                    onChange={(e) => setConsentFiles(Array.from(e.target.files || []))}
                    className="mt-1 block text-zinc-700 dark:text-zinc-300"
                  />
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConsentModal(null)}
                    className="min-h-[40px] whitespace-nowrap rounded-md border border-[#D4D7DF] bg-white px-4 py-2 font-bold text-zinc-700 hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {tr("Hủy", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={consentSaving}
                    className={`min-h-[40px] whitespace-nowrap rounded-md px-4 py-2 font-bold text-white disabled:opacity-50 cursor-pointer ${
                      consentModal.consent ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700"
                    }`}
                  >
                    {consentSaving ? tr("Đang gửi...", "Submitting...") : tr("Xác nhận", "Confirm")}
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
