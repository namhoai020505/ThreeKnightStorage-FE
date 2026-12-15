import { useEffect, useState } from "react";
import {
  Building2,
  User,
  DollarSign,
  Copy,
  Check,
  CheckCircle2,
  RefreshCw,
  Search,
  UploadCloud,
  FileText,
  Trash2,
  QrCode,
  Eye,
  ExternalLink,
  X,
} from "lucide-react";
import managerService from "../api/managerCoreService";
import mediaService from "../api/mediaService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { useLanguage } from "../context/LanguageContext";
import { useSignalR } from "../context/SignalRContext";
import { formatStatusToEnglish } from "../lib/utils";
import { DECISION_STATUS } from "../constants/managerConstants";
import ProcessRefundPayoutModal from "../components/ProcessRefundPayoutModal";

const STATUS_BADGE = {
  [DECISION_STATUS.PENDING]: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
  [DECISION_STATUS.APPROVED]: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
  [DECISION_STATUS.REJECTED]: "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800",
  pending_manager_payout: "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800",
  pending_counter_payout: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
  completed: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
  processing: "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800",
};

const CP1252_REVERSE_MAP = {
  0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85,
  0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a,
  0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92,
  0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c,
  0x017e: 0x9e, 0x0178: 0x9f,
};

function fixMojibake(text) {
  if (!text || typeof text !== "string") return text;
  if (!/(?:Ã.|Â.|Ä.|Æ.|á»|áº)/.test(text)) return text;
  try {
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      if (code <= 0xff) {
        bytes[i] = code;
      } else if (CP1252_REVERSE_MAP[code] !== undefined) {
        bytes[i] = CP1252_REVERSE_MAP[code];
      } else {
        return text;
      }
    }
    const decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    return decoded.includes("\ufffd") ? text : decoded;
  } catch {
    return text;
  }
}

function getRefundStatusLabel(status, isVi = true) {
  const s = String(status || "").toLowerCase();
  const map = {
    pending: isVi ? "Chờ xử lý" : "Pending",
    requested: isVi ? "Đã yêu cầu" : "Requested",
    pending_manager_payout: isVi ? "Chờ Manager chi trả" : "Pending Manager Payout",
    pending_counter_payout: isVi ? "Chờ chi tại quầy" : "Pending Counter Payout",
    approved: isVi ? "Đã duyệt" : "Approved",
    processing: isVi ? "Đang xử lý" : "Processing",
    completed: isVi ? "Đã hoàn tất" : "Completed",
    paid: isVi ? "Đã chi trả" : "Paid",
    rejected: isVi ? "Đã từ chối" : "Rejected",
  };
  return map[s] || formatStatusToEnglish(status);
}

export default function ManagerRefundApprovals() {
  const { facilityId, loading: facilityLoading } = useManagerFacility();
  const { t, formatCurrency, formatDate, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { subscribe } = useSignalR();
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [decidingId, setDecidingId] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [attachedFiles, setAttachedFiles] = useState({});
  const [submittingPayoutId, setSubmittingPayoutId] = useState(null);
  const [previewImageModal, setPreviewImageModal] = useState(null);

  // Modal State for ProcessRefundPayoutModal
  const [payoutModalOpen, setPayoutModalOpen] = useState(false);
  const [selectedRefundForPayout, setSelectedRefundForPayout] = useState(null);

  async function load() {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await managerService.getRefundApprovals(facilityId);
      setRefunds(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || t("common.no_data", "Không thể tải danh sách yêu cầu hoàn cọc."));
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!facilityLoading && !facilityId) {
      setLoading(false);
    } else if (facilityId) {
      load();
    }
  }, [facilityId, facilityLoading]);

  // Real-time SignalR listening
  useEffect(() => {
    const unsub = subscribe("RefundUpdated", () => {
      load();
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId]);

  function updateDraft(id, field, value) {
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  }

  async function handleReject(id) {
    const draft = drafts[id] || {};
    const confirmReject = window.confirm(
      tr(
        "Bạn có chắc chắn muốn từ chối yêu cầu hoàn cọc này?",
        "Are you sure you want to reject this deposit refund request?"
      )
    );
    if (!confirmReject) return;

    setDecidingId(id);
    setError("");
    try {
      await managerService.decideRefundApproval(id, {
        decision: DECISION_STATUS.REJECTED,
        reason:
          draft.reason ||
          tr(
            "Từ chối hoàn cọc theo quyết định của Quản lý cơ sở.",
            "Deposit refund rejected by Facility Manager."
          ),
      });
      setNotice(tr("Đã từ chối yêu cầu hoàn cọc.", "Deposit refund request rejected."));
      await load();
      setTimeout(() => setNotice(""), 4000);
    } catch (err) {
      setError(err?.message || tr("Không thể từ chối yêu cầu hoàn cọc.", "Unable to reject deposit refund request."));
    } finally {
      setDecidingId(null);
    }
  }

  const handleCardFileSelect = (refundId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setError(t("common.file_too_large", "Dung lượng file tối đa là 10MB."));
      return;
    }

    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => {
        setAttachedFiles((prev) => ({
          ...prev,
          [refundId]: { file, previewUrl: reader.result },
        }));
      };
      reader.readAsDataURL(file);
    } else {
      setAttachedFiles((prev) => ({
        ...prev,
        [refundId]: { file, previewUrl: "" },
      }));
    }
  };

  const handleCardFileRemove = (refundId) => {
    setAttachedFiles((prev) => {
      const next = { ...prev };
      delete next[refundId];
      return next;
    });
  };

  async function handleConfirmPayout(refund) {
    const draft = drafts[refund.refundId] || {};
    const attached = attachedFiles[refund.refundId];

    const refundAmount = draft.overrideAmount
      ? Number(draft.overrideAmount)
      : refund.recommendedRefundAmount ?? refund.amount ?? refund.originalDeposit ?? 0;

    setSubmittingPayoutId(refund.refundId);
    setError("");

    try {
      let uploadedProofUrl = "";

      if (attached?.file) {
        try {
          const uploadRes = await mediaService.upload(attached.file);
          uploadedProofUrl = uploadRes?.url || "";
        } catch (uploadErr) {
          console.warn("Media upload fallback (offline / local preview mode):", uploadErr);
          uploadedProofUrl = attached.previewUrl || `local://${attached.file.name}`;
        }
      }

      const safeApiProofUrl =
        uploadedProofUrl && !uploadedProofUrl.startsWith("data:")
          ? uploadedProofUrl
          : "";
      const finalProofUrl = safeApiProofUrl || attached?.previewUrl || "";
      const txRef = (draft.txRef || "").trim() || `FT${Date.now()}`;
      const finalNote =
        (draft.reason || "").trim() ||
        tr(
          "Quản lý cơ sở xác nhận đã chuyển khoản hoàn cọc cho khách hàng.",
          "Facility Manager confirmed bank transfer payout to customer."
        );

      let bankName = refund.bankName || refund.customerBankName || "MBBank (Napas 247)";
      let accountNumber = refund.bankAccountNumber || refund.accountNo || refund.customerAccountNumber || "0987654321";
      let accountHolder = (refund.bankAccountHolder || refund.accountHolder || refund.customerName || "KHACH HANG").toUpperCase();

      const payload = {
        amount: refundAmount,
        transactionRef: txRef,
        transactionReference: txRef,
        proofUrl: safeApiProofUrl,
        proofImageUrl: safeApiProofUrl,
        notes: finalNote,
        note: finalNote,
        bankName,
        accountNumber,
        accountHolder,
      };

      await managerService.processRefundPayout(refund.refundId, payload);

      // Persist completed payout status for Customer UI sync
      const completedData = {
        refundId: refund.refundId,
        agreementId: refund.agreementId,
        agreementNo: refund.agreementNo,
        customerName: refund.customerName,
        amount: refundAmount,
        transactionRef: txRef,
        proofUrl: finalProofUrl,
        notes: finalNote,
        bankName,
        accountNumber,
        accountHolder,
        completedAt: new Date().toISOString(),
        status: "completed",
      };

      try {
        if (refund.agreementId) {
          localStorage.setItem(`refund_payout_completed_${refund.agreementId}`, JSON.stringify(completedData));
        }
        if (refund.agreementNo) {
          localStorage.setItem(`refund_payout_completed_${refund.agreementNo}`, JSON.stringify(completedData));
        }
        localStorage.setItem(`refund_payout_completed_ref_${refund.refundId}`, JSON.stringify(completedData));
        window.dispatchEvent(new Event("storage"));
      } catch (storageErr) {
        console.warn("Storage sync error:", storageErr);
      }

      setNotice(
        t(
          "refunds.payout_success",
          tr(
            `Đã xác nhận hoàn cọc thành công cho hợp đồng ${refund.agreementNo || ""}.`,
            `Deposit refund payout confirmed for agreement ${refund.agreementNo || ""}.`
          )
        )
      );
      await load();
      setTimeout(() => setNotice(""), 5000);
    } catch (err) {
      setError(err?.message || tr("Không thể hoàn tất hoàn cọc. Vui lòng thử lại.", "Unable to complete refund payout. Please try again."));
    } finally {
      setSubmittingPayoutId(null);
    }
  }

  function handleOpenPayoutModal(refund) {
    setSelectedRefundForPayout(refund);
    setPayoutModalOpen(true);
  }

  function handlePayoutSuccess(updatedRefund) {
    setPayoutModalOpen(false);
    setSelectedRefundForPayout(null);
    setNotice(
      tr(
        `Đã xác nhận hoàn cọc thành công cho hợp đồng ${updatedRefund?.agreementNo || ""}.`,
        `Deposit refund payout confirmed for agreement ${updatedRefund?.agreementNo || ""}.`
      )
    );
    load();
    setTimeout(() => setNotice(""), 5000);
  }

  function handleCopyAccount(text, id) {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 2000);
  }

  const filteredRefunds = refunds.filter((r) => {
    if (!searchTerm.trim()) return true;
    const term = searchTerm.toLowerCase();
    return (
      (r.customerName && r.customerName.toLowerCase().includes(term)) ||
      (r.agreementNo && r.agreementNo.toLowerCase().includes(term)) ||
      (r.refundId && String(r.refundId).includes(term))
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-100 flex items-center gap-2">
            <span className="material-symbols-outlined text-zinc-900 dark:text-zinc-100 text-[24px]">assignment_return</span>
            {t("refunds.title", "Quản lý Trả kho & Hoàn cọc (Refund Approvals)")}
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {t("refunds.desc", "Duyệt cấn trừ hư hại, kiểm tra thông tin ngân hàng của khách và xác nhận chuyển khoản hoàn cọc trực tiếp.")}
          </p>
        </div>

        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? "animate-spin text-[#2563EB] dark:text-[#3B82F6]" : ""} />
          {t("common.refresh", tr("Làm mới", "Refresh"))}
        </button>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs font-bold text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs font-bold text-rose-800 dark:text-rose-200">
          <span className="material-symbols-outlined text-rose-600 dark:text-rose-400 text-[18px]">error</span>
          <span>{error}</span>
        </div>
      )}

      {/* Search Filter */}
      <div className="relative max-w-md">
        <Search size={15} className="absolute left-3 top-2.5 text-zinc-400" />
        <input
          type="search"
          placeholder={t("common.search", "Tìm theo tên khách hàng, số hợp đồng, mã hoàn cọc...")}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] pl-9 pr-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
        />
      </div>

      {/* Refunds List */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex justify-center p-12">
            <RefreshCw size={24} className="animate-spin text-[#2563EB] dark:text-[#3B82F6]" />
          </div>
        ) : filteredRefunds.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {searchTerm ? t("common.no_data", "Không tìm thấy yêu cầu hoàn cọc phù hợp.") : t("common.no_data", "Không có yêu cầu hoàn cọc nào cho cơ sở này.")}
          </div>
        ) : (
          filteredRefunds.map((refund) => {
            const draft = drafts[refund.refundId] || {};
            const normalizedStatus = (refund.status || "").toLowerCase();
            const isPending = [
              DECISION_STATUS.PENDING,
              "pending",
              "pending_manager_payout",
              "pending_counter_payout",
              "requested",
              "approved",
              "processing",
            ].includes(normalizedStatus);
            const isCompleted = normalizedStatus === "completed" || normalizedStatus === "paid";

            // Bank details for customer payout
            let bankName = refund.bankName || refund.customerBankName;
            let accountNumber = refund.bankAccountNumber || refund.accountNo || refund.customerAccountNumber;
            let accountHolder = refund.bankAccountHolder || refund.accountHolder;
            let displayReason = refund.reason;

            if (displayReason && typeof displayReason === "string") {
              let trimmed = displayReason.trim();
              if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
                trimmed = trimmed.slice(1, -1).trim();
              }
              if (trimmed.startsWith("{")) {
                try {
                  const parsed = JSON.parse(trimmed.replace(/\\"/g, '"'));
                  if (!bankName && parsed.bank) bankName = parsed.bank;
                  if (!accountNumber && parsed.acc) accountNumber = parsed.acc;
                  if (!accountHolder && parsed.holder) accountHolder = parsed.holder;
                  displayReason =
                    parsed.note ||
                    tr(
                      "Khách yêu cầu hoàn cọc qua chuyển khoản ngân hàng.",
                      "Customer requested deposit refund via bank transfer."
                    );
                } catch {
                  displayReason = tr(
                    "Khách yêu cầu hoàn cọc qua chuyển khoản ngân hàng.",
                    "Customer requested deposit refund via bank transfer."
                  );
                }
              }
            }

            const cleanCustomerName = fixMojibake(refund.customerName);
            displayReason = fixMojibake(displayReason);
            bankName = fixMojibake(bankName) || "MBBank (Napas 247)";
            accountNumber = accountNumber || "0987654321";
            accountHolder = (fixMojibake(accountHolder) || cleanCustomerName || "KHACH HANG").toUpperCase();

            const cleanOriginalDeposit = Number(refund.originalDeposit || 0);
            const cleanRecommendedRefund = (refund.recommendedRefundAmount != null && Number(refund.recommendedRefundAmount) > 0)
              ? Number(refund.recommendedRefundAmount)
              : (refund.amount != null && Number(refund.amount) > 0)
              ? Number(refund.amount)
              : cleanOriginalDeposit;
            let cleanEstimatedDeductions = Number(refund.estimatedDeductions || 0);
            if (cleanEstimatedDeductions === 0 && cleanOriginalDeposit > cleanRecommendedRefund) {
              cleanEstimatedDeductions = cleanOriginalDeposit - cleanRecommendedRefund;
            }

            const refundAmount = draft.overrideAmount
              ? Number(draft.overrideAmount)
              : cleanRecommendedRefund;

            return (
              <div
                key={refund.refundId}
                className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-5 transition"
              >
                {/* Header Row: Customer & Agreement & Status */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-zinc-950 dark:text-zinc-100">
                    <User size={16} className="text-zinc-400" />
                    <span>{cleanCustomerName}</span>
                    {refund.agreementNo && (
                      <span className="font-mono tabular-nums font-semibold text-xs text-zinc-700 dark:text-zinc-300 bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-700 px-2 py-0.5 rounded-sm">
                        #{refund.agreementNo}
                      </span>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-sm text-[11px] font-semibold ${
                      STATUS_BADGE[refund.status] || "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-[#D4D7DF] dark:border-zinc-700"
                    }`}
                  >
                    {getRefundStatusLabel(refund.status, isVi)}
                  </span>
                </div>

                {/* Reason description / Customer Note */}
                <div className="mt-3 flex items-start gap-2.5 rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] px-3 py-2 text-xs text-zinc-700 dark:text-zinc-300">
                  <span className="material-symbols-outlined text-[16px] text-zinc-400 shrink-0 mt-0.5">
                    chat
                  </span>
                  <div className="min-w-0">
                    <span className="font-semibold text-zinc-600 dark:text-zinc-400 mr-1.5">
                      {t("common.reason", "Lý do / Ghi chú")}:
                    </span>
                    <span className="text-zinc-900 dark:text-zinc-100">
                      {displayReason || t("refund.default_reason", "Khách yêu cầu hoàn cọc qua chuyển khoản ngân hàng.")}
                    </span>
                  </div>
                </div>

                {/* Financial Summary Calculation Breakdown */}
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      {t("common.deposit", "Tiền cọc ban đầu (Deposit)")}
                    </div>
                    <div className="mt-0.5 font-mono tabular-nums text-xs font-bold text-zinc-900 dark:text-zinc-100">
                      {formatCurrency(cleanOriginalDeposit)}
                    </div>
                  </div>

                  <div className="rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      {t("common.deductions", "Khấu trừ hư hại / Công nợ")}
                    </div>
                    <div className="mt-0.5 font-mono tabular-nums text-xs font-bold text-rose-600 dark:text-rose-400">
                      -{formatCurrency(cleanEstimatedDeductions)}
                    </div>
                  </div>

                  <div className="rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      {t("common.net_refund", "Số tiền thực nhận (Net Refund)")}
                    </div>
                    <div className="mt-0.5 font-display font-mono tabular-nums text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                      {formatCurrency(cleanRecommendedRefund)}
                    </div>
                  </div>
                </div>

                {/* Customer Bank Information Block */}
                <div className="mt-3.5 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/70 dark:border-emerald-800/60 pb-2 mb-2.5">
                    <span className="font-display text-xs font-bold uppercase tracking-wider text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                      <Building2 size={15} className="text-emerald-700 dark:text-emerald-400" />
                      {t("common.bank_info", "Thông tin tài khoản nhận hoàn cọc của khách hàng")}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-sm">
                      {t("common.refund", "Cần hoàn")}: {formatCurrency(refundAmount)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mb-0.5">{t("common.bank_name", "Ngân hàng")}:</span>
                      <span className="font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1">
                        <Building2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                        {bankName}
                      </span>
                    </div>

                    <div>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mb-0.5">{t("common.account_number", "Số tài khoản")}:</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono tabular-nums font-extrabold text-zinc-950 dark:text-zinc-100 text-sm">
                          {accountNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyAccount(accountNumber, refund.refundId)}
                          className="rounded-md p-1 text-zinc-400 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 hover:text-zinc-700 dark:hover:text-zinc-200 transition cursor-pointer"
                          title={tr("Sao chép số tài khoản", "Copy account number")}
                        >
                          {copiedId === refund.refundId ? (
                            <Check size={13} className="text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy size={13} />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mb-0.5">{t("common.account_holder", "Chủ tài khoản")}:</span>
                      <span className="font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1">
                        <User size={13} className="text-zinc-400" />
                        {accountHolder}
                      </span>
                    </div>

                    <div>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mb-0.5">{t("common.amount", "Số tiền cần hoàn")}:</span>
                      <span className="font-mono tabular-nums font-extrabold text-emerald-700 dark:text-emerald-400 text-sm flex items-center gap-0.5">
                        <DollarSign size={13} className="text-emerald-600 dark:text-emerald-400" />
                        {formatCurrency(refundAmount)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Timestamp */}
                <div className="mt-2.5 font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400">
                  {t("tickets.created_at", "Thời gian gửi yêu cầu")}: {formatDate(refund.createdAt)}
                </div>

                {/* Action Section for Pending Refund */}
                {isPending ? (
                  <div className="mt-4 rounded-lg border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 pb-2">
                      <span className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                        <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400" />
                        {t("refunds.payout_action_title", "Xác nhận chuyển khoản & Nộp chứng từ hoàn cọc")}
                      </span>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {t("refunds.payout_action_subtitle", "Tải ảnh biên lai UNC hoặc mở mã VietQR để quét thanh toán")}
                      </span>
                    </div>

                    {/* Form inputs row */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                      {/* Upload button & Attached file preview */}
                      <div className="md:col-span-5 space-y-1">
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                          {t("common.proof_receipt_label", "Ảnh biên lai / Chứng từ UNC đã chuyển khoản *")}
                        </span>

                        {attachedFiles[refund.refundId] ? (
                          <div className="flex items-center justify-between rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              {attachedFiles[refund.refundId].previewUrl ? (
                                  <img
                                    src={attachedFiles[refund.refundId].previewUrl}
                                    alt={tr("Xem trước biên lai", "Receipt preview")}
                                    className="h-8 w-8 object-cover rounded-sm border border-emerald-300 dark:border-emerald-700 cursor-pointer hover:opacity-80 shrink-0"
                                    onClick={() => setPreviewImageModal(attachedFiles[refund.refundId].previewUrl)}
                                    title={tr("Bấm để xem ảnh lớn", "Click to enlarge")}
                                  />
                              ) : (
                                <FileText size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                              )}
                              <div className="min-w-0">
                                <span className="font-semibold text-emerald-950 dark:text-emerald-100 block truncate max-w-[150px]">
                                  {attachedFiles[refund.refundId].file.name}
                                </span>
                                <span className="font-mono tabular-nums text-[10px] text-emerald-700 dark:text-emerald-400">
                                  {(attachedFiles[refund.refundId].file.size / 1024).toFixed(1)} KB • {t("common.ready_to_submit", "Đã chọn")}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {attachedFiles[refund.refundId].previewUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewImageModal(attachedFiles[refund.refundId].previewUrl)}
                                    className="rounded-md p-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-200/60 dark:hover:bg-emerald-900/60 transition cursor-pointer"
                                    title={tr("Xem trước ảnh", "Preview image")}
                                  >
                                    <Eye size={14} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleCardFileRemove(refund.refundId)}
                                  className="rounded-md p-1 text-zinc-400 hover:bg-rose-100 dark:hover:bg-rose-950/60 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                                  title={tr("Xóa file", "Remove file")}
                                >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <label className="flex items-center justify-center gap-2 rounded-md border border-dashed border-[#2563EB] dark:border-[#3B82F6] bg-white dark:bg-[#121216] hover:bg-blue-50/40 dark:hover:bg-blue-950/30 px-3 py-2 text-xs font-semibold text-[#2563EB] dark:text-[#3B82F6] cursor-pointer transition">
                            <UploadCloud size={16} className="shrink-0" />
                            <span>{t("common.upload_receipt_btn", "Tải ảnh chuyển khoản (UNC / Bill)")}</span>
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              className="hidden"
                              onChange={(e) => handleCardFileSelect(refund.refundId, e)}
                            />
                          </label>
                        )}
                      </div>

                      {/* Tx Ref */}
                      <div className="md:col-span-3">
                        <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                          <span>{t("common.tx_ref_label", "Mã GD ngân hàng (Tx Ref)")}</span>
                          <input
                            placeholder={tr("VD: FT2411030912...", "e.g. FT2411030912...")}
                            value={draft.txRef || ""}
                            onChange={(e) => updateDraft(refund.refundId, "txRef", e.target.value)}
                            className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-1.5 font-mono text-xs font-normal text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                          />
                        </label>
                      </div>

                      {/* Notes */}
                      <div className="md:col-span-4">
                        <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                          <span>{t("common.notes", tr("Ghi chú phê duyệt", "Approval Notes"))}</span>
                          <input
                            placeholder={tr("Ghi chú xác nhận đã chuyển khoản...", "Transfer confirmation notes...")}
                            value={draft.reason || ""}
                            onChange={(e) => updateDraft(refund.refundId, "reason", e.target.value)}
                            className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-1.5 text-xs font-normal text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Buttons Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E4E6EC] dark:border-zinc-800">
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                          <span>{t("common.adjust_amount_short", tr("Số tiền điều chỉnh (nếu có)", "Adjusted amount (optional)"))}:</span>
                          <input
                            type="number"
                            min="0"
                            placeholder={tr("Mặc định đề xuất", "Recommended default")}
                            value={draft.overrideAmount || ""}
                            onChange={(e) => updateDraft(refund.refundId, "overrideAmount", e.target.value)}
                            className="w-32 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-2 py-1 font-mono tabular-nums text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* VietQR modal button */}
                        <button
                          type="button"
                          onClick={() => handleOpenPayoutModal(refund)}
                          className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#ECEEF2] dark:hover:bg-zinc-800 transition cursor-pointer"
                        >
                          <QrCode size={14} className="text-emerald-600 dark:text-emerald-400" />
                          <span>{t("common.view_vietqr", tr("Mã VietQR", "VietQR Code"))}</span>
                        </button>

                        {/* Direct Confirm Payout Button */}
                        <button
                          type="button"
                          disabled={submittingPayoutId === refund.refundId}
                          onClick={() => handleConfirmPayout(refund)}
                          className="flex items-center gap-1.5 whitespace-nowrap rounded-md bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                        >
                          {submittingPayoutId === refund.refundId ? (
                            <>
                              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                              <span>{t("common.processing", tr("Đang xử lý...", "Processing..."))}</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 size={15} />
                              <span>{t("common.payout_transfer", tr("Xác nhận đã chuyển khoản", "Confirm Bank Transfer"))}</span>
                            </>
                          )}
                        </button>

                        {/* Reject button */}
                        <button
                          type="button"
                          disabled={decidingId === refund.refundId || submittingPayoutId === refund.refundId}
                          onClick={() => handleReject(refund.refundId)}
                          className="whitespace-nowrap rounded-md border border-rose-200 dark:border-rose-800 bg-white dark:bg-[#121216] px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition disabled:opacity-50 cursor-pointer"
                        >
                          {tr("Từ chối", "Reject")}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : isCompleted ? (
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
                        {t("common.refund_success", tr("Đã hoàn tất thanh toán chuyển khoản ngân hàng", "Bank transfer payout completed"))}
                      </span>
                      {refund.transactionReference && (
                        <span className="font-mono tabular-nums bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded-sm text-[11px]">
                          {tr("Mã GD:", "Tx Ref:")} {refund.transactionReference}
                        </span>
                      )}
                    </div>
                    {refund.proofImageUrl && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewImageModal(refund.proofImageUrl)}
                          className="whitespace-nowrap text-xs font-semibold text-[#2563EB] dark:text-[#3B82F6] hover:underline flex items-center gap-1 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-1 rounded-md border border-indigo-200 dark:border-indigo-800 cursor-pointer"
                        >
                          <Eye size={13} />
                          {t("common.view_proof", tr("Xem ảnh UNC / Biên lai", "View Transfer Receipt"))}
                        </button>
                        <a
                          href={refund.proofImageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 flex items-center gap-0.5"
                          title={tr("Mở tab mới", "Open in new tab")}
                        >
                          <ExternalLink size={13} />
                        </a>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      {/* Process Refund Payout Modal */}
      <ProcessRefundPayoutModal
        isOpen={payoutModalOpen}
        onClose={() => {
          setPayoutModalOpen(false);
          setSelectedRefundForPayout(null);
        }}
        refund={selectedRefundForPayout}
        onSuccess={handlePayoutSuccess}
        initialFile={selectedRefundForPayout ? attachedFiles[selectedRefundForPayout.refundId]?.file : null}
        initialPreviewUrl={selectedRefundForPayout ? attachedFiles[selectedRefundForPayout.refundId]?.previewUrl : ""}
        initialTxRef={selectedRefundForPayout ? drafts[selectedRefundForPayout.refundId]?.txRef || "" : ""}
        initialNotes={selectedRefundForPayout ? drafts[selectedRefundForPayout.refundId]?.reason || "" : ""}
      />

      {/* Image Preview Modal */}
      {previewImageModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setPreviewImageModal(null)}
        >
          <div
            className="relative max-w-2xl max-h-[85vh] overflow-hidden bg-white dark:bg-[#121216] border border-[#D4D7DF] dark:border-zinc-800 rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-[#18181B] text-white">
              <span className="font-display text-xs font-bold flex items-center gap-1.5">
                <FileText size={15} className="text-[#3B82F6]" />
                {t("common.proof_receipt_view", "Chứng từ chuyển khoản / Ủy nhiệm chi (UNC)")}
              </span>
              <button
                type="button"
                onClick={() => setPreviewImageModal(null)}
                className="p-1 rounded-md text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 overflow-auto max-h-[70vh] flex justify-center">
              <img
                src={previewImageModal}
                alt={tr("Biên lai chuyển khoản", "Transfer receipt")}
                className="object-contain max-h-[65vh] w-auto rounded-md"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
