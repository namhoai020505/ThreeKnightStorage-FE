import { useLanguage } from "../context/LanguageContext";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Building2,
  CreditCard,
  User,
  DollarSign,
  Copy,
  Check,
  UploadCloud,
  FileText,
  AlertCircle,
  QrCode,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import { formatVnd } from "../lib/utils";
import managerService from "../api/managerCoreService";
import mediaService from "../api/mediaService";


const BANK_CODE_MAP = {
  "Vietcombank (VCB)": "VCB",
  "Vietcombank": "VCB",
  "Techcombank (TCB)": "TCB",
  "Techcombank": "TCB",
  "MBBank (MB)": "MB",
  "MBBank (Napas 247)": "MB",
  "MBBank": "MB",
  "MB Bank": "MB",
  "MB": "MB",
  "VietinBank (CTG)": "ICB",
  "VietinBank": "ICB",
  "BIDV": "BIDV",
  "ACB": "ACB",
  "VPBank": "VPB",
  "TPBank": "TPB",
  "Sacombank": "STB",
  "Agribank": "VBA",
  "HDBank": "HDB",
  "VIB": "VIB",
  "SHB": "SHB",
  "MSB": "MSB",
  "OCB": "OCB",
  "SeABank": "SEAB",
};

function resolveBankCode(bankName) {
  if (!bankName) return "MB";
  if (BANK_CODE_MAP[bankName]) return BANK_CODE_MAP[bankName];
  const upper = bankName.toUpperCase();
  for (const [key, code] of Object.entries(BANK_CODE_MAP)) {
    if (upper.includes(key.toUpperCase()) || upper.includes(code)) return code;
  }
  return "MB";
}

export default function ProcessRefundPayoutModal({

  isOpen,
  onClose,
  refund,
  onSuccess,
  initialFile = null,
  initialPreviewUrl = "",
  initialTxRef = "",
  initialNotes = "",
}) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [transactionRef, setTransactionRef] = useState(initialTxRef || "");
  const [notes, setNotes] = useState(initialNotes || "");
  const [selectedFile, setSelectedFile] = useState(initialFile || null);
  const [filePreview, setFilePreview] = useState(initialPreviewUrl || "");

  useEffect(() => {
    if (isOpen) {
      if (initialFile) setSelectedFile(initialFile);
      if (initialPreviewUrl) setFilePreview(initialPreviewUrl);
      if (initialTxRef) setTransactionRef(initialTxRef);
      if (initialNotes) setNotes(initialNotes);
    }
  }, [isOpen, initialFile, initialPreviewUrl, initialTxRef, initialNotes]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!isOpen) return undefined;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !isSubmitting && !isUploading) {
        onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isSubmitting, isUploading, onClose]);

  const [copiedField, setCopiedField] = useState("");

  if (!isOpen || !refund) return null;

  // Extract bank details with resilient fallbacks (including customer submitted bank info)
  let savedBankInfo = null;
  try {
    const key = refund.agreementId || refund.agreementNo;
    if (key) {
      const raw = localStorage.getItem(`refund_bank_info_${key}`);
      if (raw) savedBankInfo = JSON.parse(raw);
    }
  } catch {
    savedBankInfo = null;
  }

  // Parse if reason is JSON
  let reasonBank = null;
  if (refund.reason && typeof refund.reason === 'string' && refund.reason.trim().startsWith('{')) {
    try {
      reasonBank = JSON.parse(refund.reason);
    } catch {}
  }

  const bankName =
    reasonBank?.bank ||
    refund.bankName ||
    refund.customerBankName ||
    savedBankInfo?.bankName ||
    "";
  const bankCode =
    reasonBank?.bankCode ||
    refund.bankCode ||
    savedBankInfo?.bankCode ||
    (bankName ? resolveBankCode(bankName) : "") ||
    "";
  const accountNumber =
    reasonBank?.acc ||
    refund.bankAccountNumber ||
    refund.accountNo ||
    refund.customerAccountNumber ||
    savedBankInfo?.accountNumber ||
    "";
  const accountHolder = (
    reasonBank?.holder ||
    refund.bankAccountHolder ||
    refund.accountHolder ||
    refund.customerName ||
    savedBankInfo?.accountHolder ||
    ""
  ).toUpperCase();

  const refundAmount =
    refund.recommendedRefundAmount ??
    refund.amount ??
    refund.originalDeposit ??
    0;

  const memo = `HOAN COC ${refund.agreementNo || refund.refundId}`;

  // VietQR URL generation
  const cleanBank = bankCode.replace(/\s+/g, "").trim();
  const cleanAcc = accountNumber.replace(/\s+/g, "").trim();
  const vietQrUrl = (cleanBank && cleanAcc)
    ? `https://img.vietqr.io/image/${cleanBank}-${cleanAcc}-compact2.png?amount=${refundAmount}&addInfo=${encodeURIComponent(
        memo
      )}&accountName=${encodeURIComponent(accountHolder)}`
    : "";

  const handleCopy = (text, fieldName) => {
    navigator.clipboard?.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(""), 2000);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setError(tr("Dung lượng file tối đa là 10MB.", "Maximum file size is 10MB."));
      return;
    }

    setSelectedFile(file);
    setError("");

    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => setFilePreview(reader.result);
      reader.readAsDataURL(file);
    } else {
      setFilePreview("");
    }
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setFilePreview("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      let uploadedProofUrl = "";

      // 1. Upload proof file if attached
      if (selectedFile) {
        setIsUploading(true);
        try {
          const uploadRes = await mediaService.upload(selectedFile);
          uploadedProofUrl = uploadRes?.url || "";
        } catch (uploadErr) {
          console.warn("Media upload fallback (offline/demo mode):", uploadErr);
          // If server upload endpoint is not available, proceed with filename note
          uploadedProofUrl = `local://${selectedFile.name}`;
        } finally {
          setIsUploading(false);
        }
      }

      const safeApiProofUrl =
        uploadedProofUrl && !uploadedProofUrl.startsWith("data:")
          ? uploadedProofUrl
          : "";
      const finalProofUrl = safeApiProofUrl || filePreview || "";

      const ref = transactionRef.trim() || `FT${Date.now()}`;
      const finalNote =
        notes.trim() ||
        tr(
          "Quản lý cơ sở xác nhận đã chuyển khoản hoàn cọc cho khách hàng.",
          "Facility Manager confirmed deposit refund bank transfer."
        );

      // 2. Submit refund payout / approval
      const payload = {
        amount: refundAmount,
        transactionRef: ref,
        transactionReference: ref,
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
        transactionRef: transactionRef.trim(),
        proofUrl: finalProofUrl,
        notes: notes.trim(),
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

      if (onSuccess) {
        onSuccess({
          refundId: refund.refundId,
          customerName: refund.customerName,
          amount: refundAmount,
          transactionRef: transactionRef.trim(),
          proofUrl: finalProofUrl,
        });
      }

      onClose();
    } catch (err) {
      setError(err?.message || tr("Không thể hoàn tất hoàn cọc. Vui lòng thử lại.", "Unable to complete refund payout. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      data-lenis-prevent
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting && !isUploading) {
          onClose?.();
        }
      }}
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-black/60 p-4 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div
        data-lenis-prevent
        className="relative flex w-full max-w-2xl max-h-[90dvh] flex-col overflow-hidden rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] shadow-2xl transition-all"
      >
        {/* Obsidian Header (Pinned) */}
        <div className="shrink-0 flex items-center justify-between border-b border-zinc-800 bg-[#18181B] px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                {t("refunds.confirm_payout_title", "Xác nhận đã chuyển khoản hoàn cọc")}
              </h2>
              <p className="text-xs text-zinc-400">
                {tr("Khách hàng:", "Customer:")} <span className="font-semibold text-zinc-200">{refund.customerName}</span> • {tr("Hợp đồng:", "Agreement:")} <span className="font-mono tabular-nums font-semibold text-zinc-200">#{refund.agreementNo || refund.agreementId}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 min-h-0 flex-col">
          <div
            data-lenis-prevent
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-5 space-y-5 bg-white dark:bg-[#121216]"
          >
            {error && (
              <div className="flex items-center gap-2 rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <AlertCircle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Bank Info & VietQR Section */}
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3 border-b border-emerald-200/70 dark:border-emerald-800/60 pb-2">
                <span className="font-display text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <Building2 size={14} /> {t("refunds.bank_details_title", tr("Thông tin tài khoản ngân hàng", "Bank Account Details"))}
                </span>
                <span className="font-mono tabular-nums text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  {tr("Số tiền hoàn:", "Refund Amount:")} {formatVnd(refundAmount)}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                {/* VietQR Preview */}
                <div className="md:col-span-5 flex flex-col items-center justify-center p-2.5 rounded-lg bg-white border border-[#D4D7DF] dark:border-zinc-700 text-center">
                  <div className="relative">
                    <img
                      src={vietQrUrl}
                      alt={tr("VietQR Chuyển khoản hoàn cọc", "VietQR Deposit Refund Transfer")}
                      className="h-44 w-44 object-contain rounded"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                    <div className="hidden mt-2 text-[10px] text-zinc-400 items-center justify-center gap-1">
                      <QrCode size={12} /> {t("refunds.scan_qr_payout", tr("Quét mã để chuyển nhanh", "Scan QR for quick transfer"))}
                    </div>
                  </div>
                  <span className="mt-1.5 text-[11px] font-medium text-zinc-600 flex items-center gap-1">
                    <QrCode size={13} className="text-emerald-600" /> {t("refunds.scan_qr_payout", tr("Quét mã VietQR chuyển khoản", "Scan VietQR to transfer"))}
                  </span>
                </div>

                {/* Account Details Box */}
                <div className="md:col-span-7 space-y-2.5 text-xs">
                  <div className="flex justify-between items-center py-1 border-b border-[#E4E6EC] dark:border-zinc-800">
                    <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <Building2 size={13} className="text-zinc-400" /> {tr("Ngân hàng:", "Bank:")}
                    </span>
                    <span className="font-bold text-zinc-900 dark:text-zinc-100">{bankName}</span>
                  </div>

                  <div className="flex justify-between items-center py-1 border-b border-[#E4E6EC] dark:border-zinc-800">
                    <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <CreditCard size={13} className="text-zinc-400" /> {tr("Số tài khoản:", "Account No:")}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 text-sm">
                        {accountNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(accountNumber, "account")}
                        className="rounded-md p-1 text-zinc-400 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 hover:text-zinc-700 dark:hover:text-zinc-200 transition cursor-pointer"
                        title={tr("Sao chép số tài khoản", "Copy account number")}
                      >
                        {copiedField === "account" ? (
                          <Check size={13} className="text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy size={13} />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-between items-center py-1 border-b border-[#E4E6EC] dark:border-zinc-800">
                    <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <User size={13} className="text-zinc-400" /> {tr("Chủ tài khoản:", "Account Holder:")}
                    </span>
                    <span className="font-bold text-zinc-900 dark:text-zinc-100">{accountHolder}</span>
                  </div>

                  <div className="flex justify-between items-center py-1 border-b border-[#E4E6EC] dark:border-zinc-800">
                    <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                      <DollarSign size={13} className="text-zinc-400" /> {tr("Số tiền cần hoàn:", "Amount Due:")}
                    </span>
                    <span className="font-mono tabular-nums font-extrabold text-emerald-700 dark:text-emerald-400 text-sm">
                      {formatVnd(refundAmount)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center py-1">
                    <span className="text-zinc-500 dark:text-zinc-400">{tr("Nội dung CK:", "Transfer Memo:")}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono tabular-nums text-[11px] text-zinc-800 dark:text-zinc-200 bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-700 px-1.5 py-0.5 rounded-sm font-medium">
                        {memo}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(memo, "memo")}
                        className="rounded-md p-1 text-zinc-400 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 hover:text-zinc-700 dark:hover:text-zinc-200 transition cursor-pointer"
                        title={tr("Sao chép nội dung", "Copy transfer memo")}
                      >
                        {copiedField === "memo" ? (
                          <Check size={13} className="text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy size={13} />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Payout Details Input Form */}
            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1">
                  {tr("Mã giao dịch / Mã tham chiếu ngân hàng (Trace No / FT...)", "Bank Transaction Reference (Trace No / FT...)")}
                </label>
                <input
                  type="text"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  placeholder={tr("VD: FT26010212345678 hoặc MB123456", "e.g. FT26010212345678 or MB123456")}
                  className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-2 font-mono text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1">
                  {t("refunds.payout_notes", tr("Ghi chú chuyển khoản", "Transfer Notes"))}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={tr("Ghi chú xác nhận đã chuyển khoản thành công...", "Notes confirming successful bank transfer...")}
                  className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                />
              </div>

              {/* Upload Proof (UNC / Bill) */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1">
                  {tr("Ảnh chụp màn hình chuyển khoản thành công (UNC / Bill chuyển khoản)", "Transfer Confirmation Receipt (Screenshot / PDF)")}
                </label>

                {!selectedFile ? (
                  <label className="flex flex-col items-center justify-center border border-dashed border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8]/60 dark:bg-[#18181B] rounded-lg p-5 hover:border-[#2563EB] dark:hover:border-[#3B82F6] hover:bg-blue-50/20 dark:hover:bg-blue-950/20 cursor-pointer transition">
                    <UploadCloud size={24} className="text-zinc-400 mb-1.5" />
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                      {t("refunds.upload_proof", tr("Chọn ảnh UNC / Hóa đơn", "Select Transfer Receipt"))}
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      {tr("Hỗ trợ định dạng PNG, JPG, JPEG, PDF (Tối đa 10MB)", "Supports PNG, JPG, JPEG, PDF (Max 10MB)")}
                    </span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText size={18} className="text-[#2563EB] dark:text-[#3B82F6] shrink-0" />
                        <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                          {selectedFile.name}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0">
                          ({(selectedFile.size / 1024).toFixed(1)} KB)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveFile}
                        className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-700 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                        title={tr("Xóa file", "Remove file")}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    {filePreview && (
                      <div className="mt-2.5 overflow-hidden rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216]">
                        <img
                          src={filePreview}
                          alt={tr("Chứng từ chuyển khoản UNC", "Transfer proof receipt")}
                          className="max-h-48 w-full object-contain p-1"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer (Pinned) */}
          <div className="shrink-0 flex flex-wrap items-center justify-end gap-3 border-t border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting || isUploading}
              className="whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition disabled:opacity-50 cursor-pointer"
            >
              {t("common.cancel", tr("Hủy bỏ", "Cancel"))}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploading}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-md bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-bold text-white transition disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  {t("common.loading", tr("Đang xử lý...", "Processing..."))}
                </>
              ) : (
                <>
                  <CheckCircle2 size={15} />
                  {tr("Hoàn tất hoàn cọc", "Complete Refund Payout")}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
