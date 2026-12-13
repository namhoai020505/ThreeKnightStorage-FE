import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  History,
  Package,
  Paperclip,
  ShieldCheck,
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

function resolveIsVi(isVi) {
  if (typeof isVi === "boolean") return isVi;
  if (typeof document !== "undefined") {
    return document.documentElement.lang !== "en";
  }
  return true;
}

export const CLAIM_STATUS_META = {
  submitted: {
    label: "Mới gửi",
    labelEn: "Submitted",
    cls: "bg-zinc-100 text-zinc-700 border-[#D4D7DF] dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  },
  evidence_gathering: {
    label: "Thu thập chứng cứ",
    labelEn: "Evidence Gathering",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800",
  },
  under_assessment: {
    label: "Đang đánh giá",
    labelEn: "Under Assessment",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800",
  },
  awaiting_final_approval: {
    label: "Chờ Operations duyệt cuối",
    labelEn: "Awaiting Final Approval",
    cls: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  },
  escalated: {
    label: "Chuyển cấp xử lý",
    labelEn: "Escalated",
    cls: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  },
  approved: {
    label: "Đã duyệt cuối (chờ chi)",
    labelEn: "Approved (Pending Payout)",
    cls: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] dark:bg-[#2563EB]/15 dark:text-[#93C5FD] dark:border-[#3B82F6]/40",
  },
  rejected: {
    label: "Từ chối",
    labelEn: "Rejected",
    cls: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900",
  },
  partially_settled: {
    label: "Đã chi trả một phần",
    labelEn: "Partially Settled",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  },
  settled: {
    label: "Đã quyết toán xong",
    labelEn: "Settled",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  },
  withdrawn: {
    label: "Khách đã rút đơn",
    labelEn: "Withdrawn",
    cls: "bg-zinc-100 text-zinc-500 border-[#D4D7DF] dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700",
  },
};

export const OFFSET_CONSENT_META = {
  none: {
    label: "Không đề xuất cấn trừ",
    labelEn: "No Offset Proposed",
    cls: "bg-zinc-100 text-zinc-600 border-[#D4D7DF] dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  },
  pending_customer_consent: {
    label: "Chờ khách đồng thuận cấn trừ",
    labelEn: "Pending Customer Consent",
    cls: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  },
  consented: {
    label: "Khách đã đồng ý cấn trừ",
    labelEn: "Customer Consented",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  },
  declined: {
    label: "Khách từ chối cấn trừ",
    labelEn: "Customer Declined",
    cls: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900",
  },
};

export const LIABILITY_LABELS = {
  under_investigation: "Đang xác minh nguyên nhân",
  facility_fault: "Lỗi từ phía cơ sở kho (facility_fault)",
  shared_fault: "Lỗi hỗn hợp hai bên (shared_fault)",
  customer_fault: "Lỗi từ phía khách hàng (customer_fault)",
  third_party_or_external: "Bên thứ ba / Bất khả kháng",
  inconclusive: "Chưa đủ căn cứ kết luận",
};

const LIABILITY_LABELS_EN = {
  under_investigation: "Under Investigation",
  facility_fault: "Facility Fault (facility_fault)",
  shared_fault: "Shared Fault (shared_fault)",
  customer_fault: "Customer Fault (customer_fault)",
  third_party_or_external: "Third Party / Force Majeure",
  inconclusive: "Inconclusive",
};

export function getClaimStatusMeta(status, isVi) {
  const vi = resolveIsVi(isVi);
  const entry = CLAIM_STATUS_META[status];
  if (!entry) {
    return {
      label: status || "—",
      cls: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    };
  }
  return {
    label: vi ? entry.label : entry.labelEn,
    cls: entry.cls,
  };
}

export function getOffsetConsentMeta(status, isVi) {
  const vi = resolveIsVi(isVi);
  const entry = OFFSET_CONSENT_META[status];
  if (!entry) {
    return {
      label: status || (vi ? "Không đề xuất cấn trừ" : "No Offset Proposed"),
      cls: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    };
  }
  return {
    label: vi ? entry.label : entry.labelEn,
    cls: entry.cls,
  };
}

export function getLiabilityLabel(val, isVi) {
  if (!val) return "—";
  const vi = resolveIsVi(isVi);
  return vi ? LIABILITY_LABELS[val] || val : LIABILITY_LABELS_EN[val] || val;
}

export function getLiabilityLabels(isVi) {
  return resolveIsVi(isVi) ? LIABILITY_LABELS : LIABILITY_LABELS_EN;
}

export function formatClaimMoney(val, isVi) {
  const vi = resolveIsVi(isVi);
  const num = Number(val) || 0;
  return vi
    ? `${num.toLocaleString("vi-VN")} đ`
    : `${num.toLocaleString("en-US")} VND`;
}

export function formatMoneyOrEmpty(val, isVi) {
  const vi = resolveIsVi(isVi);
  if (val == null || val === "") return vi ? "Chưa nhập" : "Not entered";
  return formatClaimMoney(val, vi);
}

export function formatClaimDateTime(val, isVi) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  const vi = resolveIsVi(isVi);
  return new Intl.DateTimeFormat(vi ? "vi-VN" : "en-US", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

/**
 * Shared read-only Compensation Claim detail presentation.
 * Strictly displays the 4 financial figures separately (never auto-computes formulas — G3-POLICY-01).
 */
export default function CompensationClaimDetailView({ detail, auditTrail = [] }) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const [showSnapshot, setShowSnapshot] = useState(false);
  const [expandedAuditId, setExpandedAuditId] = useState(null);

  if (!detail) return null;

  const stMeta = getClaimStatusMeta(detail.status, isVi);
  const consentMeta = getOffsetConsentMeta(detail.offsetConsentStatus, isVi);

  const timeline = auditTrail.length > 0 ? auditTrail : detail.auditTrail || [];

  let parsedSnapshot = null;
  if (showSnapshot && detail.storedItemsSnapshotJson) {
    try {
      parsedSnapshot = JSON.stringify(JSON.parse(detail.storedItemsSnapshotJson), null, 2);
    } catch {
      parsedSnapshot = detail.storedItemsSnapshotJson;
    }
  }

  return (
    <div className="space-y-5">
      {/* Header Metadata */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-extrabold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded whitespace-nowrap">
                {detail.claimNo}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${stMeta.cls}`}>
                {stMeta.label}
              </span>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${consentMeta.cls}`}>
                {consentMeta.label}
              </span>
              {detail.hasUnverifiedItems && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/60 px-2.5 py-0.5 text-[10px] font-bold text-amber-900 dark:text-amber-300 whitespace-nowrap">
                  <AlertTriangle size={11} />
                  {tr(
                    `Có ${detail.unverifiedItemsCount} món chưa xác minh (tham khảo)`,
                    `${detail.unverifiedItemsCount} unverified ${detail.unverifiedItemsCount === 1 ? "item" : "items"} (reference)`
                  )}
                </span>
              )}
            </div>
            <h3 className="mt-2 text-base font-bold text-slate-900 dark:text-slate-100">{detail.title}</h3>
          </div>
          <div className="text-right text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            <div>
              {tr("Tạo lúc", "Created")}: {formatClaimDateTime(detail.createdAt, isVi)}
            </div>
            <div>
              {tr("Cập nhật", "Updated")}: {formatClaimDateTime(detail.updatedAt, isVi)}
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70">
          <div>
            <span className="text-slate-400 dark:text-slate-500 block text-[10px] font-bold uppercase">
              {tr("Cơ sở & Ô kho", "Facility & Unit")}
            </span>
            <strong className="text-slate-800 dark:text-slate-100">
              {detail.facilityName || tr(`Cơ sở #${detail.facilityId}`, `Facility #${detail.facilityId}`)}
              {detail.unitCode ? ` • ${tr("Ô", "Unit")} ${detail.unitCode}` : ""}
            </strong>
          </div>
          <div>
            <span className="text-slate-400 dark:text-slate-500 block text-[10px] font-bold uppercase">
              {tr("Khách hàng", "Customer")}
            </span>
            <strong className="text-slate-800 dark:text-slate-100">
              {detail.customerName || tr(`Khách hàng #${detail.customerId}`, `Customer #${detail.customerId}`)}
            </strong>
          </div>
          <div>
            <span className="text-slate-400 dark:text-slate-500 block text-[10px] font-bold uppercase">
              {tr("Hợp đồng & Phiếu hỗ trợ", "Agreement & Ticket")}
            </span>
            <strong className="font-mono text-slate-800 dark:text-slate-100">
              {detail.agreementNo || `#${detail.agreementId}`}
              {detail.ticketNo ? ` / ${detail.ticketNo}` : ""}
            </strong>
          </div>
          <div>
            <span className="text-slate-400 dark:text-slate-500 block text-[10px] font-bold uppercase">
              {tr("Thời điểm sự cố", "Incident Time")}
            </span>
            <strong className="text-slate-800 dark:text-slate-100">
              {formatClaimDateTime(detail.incidentOccurredAt, isVi)}
            </strong>
          </div>
        </div>
      </div>

      {/* 4 Strictly Separated Financial Figures (G3-POLICY-01: NO auto-formula!) */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {tr("1. Khách hàng yêu cầu", "1. Customer Requested")}
          </span>
          <strong className="mt-1 block text-lg font-extrabold text-slate-900 dark:text-slate-100">
            {formatMoneyOrEmpty(detail.requestedAmount, isVi)}
          </strong>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {tr("Số tiền khách tự kê khai (tùy chọn)", "Customer-declared amount (optional)")}
          </span>
        </div>

        <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/30 p-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
            {tr("2. Mức đánh giá thủ công", "2. Manual Assessment")}
          </span>
          <strong className="mt-1 block text-lg font-extrabold text-indigo-950 dark:text-indigo-100">
            {formatMoneyOrEmpty(detail.assessedAmount, isVi)}
          </strong>
          <span className="text-[11px] text-indigo-700 dark:text-indigo-300">
            {detail.assessedByName
              ? tr(`Bởi ${detail.assessedByName}`, `By ${detail.assessedByName}`)
              : tr("Chưa có đánh giá quản lý", "No manager assessment yet")}
          </span>
        </div>

        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/30 p-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            {tr("3. Cấn trừ công nợ", "3. Debt Offset")}
          </span>
          <strong className="mt-1 block text-lg font-extrabold text-amber-950 dark:text-amber-100">
            {detail.offsetAmount != null
              ? formatClaimMoney(detail.offsetAmount, isVi)
              : detail.offsetProposedAmount != null
              ? `${formatClaimMoney(detail.offsetProposedAmount, isVi)} (${tr("đề xuất", "proposed")})`
              : formatClaimMoney(0, isVi)}
          </strong>
          <span className="text-[11px] text-amber-800 dark:text-amber-300">
            {detail.offsetTargetInvoiceNo
              ? tr(`HĐơn: ${detail.offsetTargetInvoiceNo}`, `Invoice: ${detail.offsetTargetInvoiceNo}`)
              : detail.offsetTargetInvoiceId
              ? tr(`Hóa đơn #${detail.offsetTargetInvoiceId}`, `Invoice #${detail.offsetTargetInvoiceId}`)
              : tr("Không gắn hóa đơn", "No linked invoice")}
          </span>
        </div>

        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/30 p-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
            {tr("4. Chi trả thực tế (Tiền mặt/CK)", "4. Actual Payout (Cash/Transfer)")}
          </span>
          <strong className="mt-1 block text-lg font-extrabold text-emerald-950 dark:text-emerald-100">
            {detail.cashPayoutAmount != null
              ? formatClaimMoney(detail.cashPayoutAmount, isVi)
              : tr("Chưa chi", "Not paid")}
          </strong>
          <span
            className="text-[11px] text-emerald-800 dark:text-emerald-300 truncate block"
            title={detail.payoutReference || ""}
          >
            {detail.payoutReference
              ? `${tr("UNC", "Ref")}: ${detail.payoutReference}`
              : tr("Tách biệt hoàn toàn khỏi hoàn tiền (Refunds)", "Strictly separated from Refunds")}
          </span>
        </div>
      </div>

      {/* Incident Description + Staff Field Report + Manager Assessment + Final Decision */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
          <h4 className="font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <FileText size={14} className="text-blue-600 dark:text-blue-400" />
            {tr("Mô tả sự cố & Biên bản hiện trường (Nhân viên)", "Incident Description & Field Report (Staff)")}
          </h4>
          <div>
            <span className="font-semibold text-slate-700 dark:text-slate-300 block">
              {tr("Khách hàng trình bày:", "Customer Statement:")}
            </span>
            <p className="mt-0.5 text-slate-600 dark:text-slate-400 whitespace-pre-wrap leading-relaxed">
              {detail.incidentDescription || "—"}
            </p>
          </div>
          <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5">
            <span className="font-semibold text-slate-700 dark:text-slate-300 block">
              {tr("Biên bản hiện trường nhân viên", "Staff Field Report")}{" "}
              {detail.incidentReportedByName ? `(${detail.incidentReportedByName})` : ""}:
            </span>
            {detail.incidentReportSummary ? (
              <div className="mt-1 space-y-1 text-slate-600 dark:text-slate-400">
                <p className="font-semibold text-slate-900 dark:text-slate-100">{detail.incidentReportSummary}</p>
                {detail.incidentReportDetails && (
                  <p className="whitespace-pre-wrap">{detail.incidentReportDetails}</p>
                )}
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  {tr("Ghi nhận", "Recorded")}:{" "}
                  {formatClaimDateTime(detail.incidentObservedAt || detail.incidentReportedAt, isVi)}
                  {detail.incidentInspectionId
                    ? ` • ${tr("Biên bản kiểm tra", "Inspection Report")} #${detail.incidentInspectionId}`
                    : ""}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-slate-400 dark:text-slate-500 italic">
                {tr("Nhân viên chưa lập biên bản hiện trường.", "No staff field report submitted yet.")}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
          <h4 className="font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
            <ShieldCheck size={14} className="text-indigo-600 dark:text-indigo-400" />
            {tr("Đánh giá Quản lý & Quyết định Vận hành", "Manager Assessment & Operations Decision")}
          </h4>
          <div>
            <span className="font-semibold text-slate-700 dark:text-slate-300 block">
              {tr("Kết luận trách nhiệm & nguyên nhân:", "Liability Finding & Root Cause:")}
            </span>
            {detail.rootCauseSummary || detail.liabilityFinding ? (
              <div className="mt-1 space-y-1 text-slate-600 dark:text-slate-400">
                <span className="inline-block rounded bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 font-semibold text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  {getLiabilityLabel(detail.liabilityFinding, isVi)}
                </span>
                {detail.rootCauseSummary && (
                  <p className="text-slate-900 dark:text-slate-100 font-medium">{detail.rootCauseSummary}</p>
                )}
                {detail.assessmentNotes && <p className="text-slate-600 dark:text-slate-400">{detail.assessmentNotes}</p>}
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  {tr("Đánh giá bởi", "Assessed by")}: {detail.assessedByName || "—"} •{" "}
                  {formatClaimDateTime(detail.assessedAt, isVi)}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-slate-400 dark:text-slate-500 italic">
                {tr("Chưa có đánh giá của Quản lý cơ sở.", "No facility manager assessment yet.")}
              </p>
            )}
          </div>

          {detail.offsetConsentNote && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {tr("Phản hồi cấn trừ của khách:", "Customer Offset Response:")}
              </span>{" "}
              <span className="text-slate-600 dark:text-slate-400">{detail.offsetConsentNote}</span>
              <span className="block text-[11px] text-slate-400 dark:text-slate-500">
                {tr("Lúc", "At")}: {formatClaimDateTime(detail.offsetConsentedAt, isVi)}
              </span>
            </div>
          )}

          {detail.finalDecisionAt && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-2">
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {tr("Quyết định cuối", "Final Decision")} ({detail.finalDecisionRole || "Operations"}):
              </span>{" "}
              <span className="text-slate-600 dark:text-slate-400">{detail.finalDecisionNote || "—"}</span>
              <span className="block text-[11px] text-slate-400 dark:text-slate-500">
                {tr("Lúc", "At")}: {formatClaimDateTime(detail.finalDecisionAt, isVi)}
              </span>
            </div>
          )}

          {detail.payoutPaidAt && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-2">
              <span className="font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                <CheckCircle2 size={13} /> {tr("Chứng từ chi trả / quyết toán:", "Payout / Settlement Proof:")}
              </span>
              <div className="mt-1 text-slate-600 dark:text-slate-400 space-y-0.5">
                <div>
                  {tr("Mã GD / UNC", "Transaction / Voucher Ref")}:{" "}
                  <strong className="font-mono text-slate-900 dark:text-slate-100">
                    {detail.payoutReference || "—"}
                  </strong>
                </div>
                <div>
                  {tr("Thời điểm chi", "Paid At")}: {formatClaimDateTime(detail.payoutPaidAt, isVi)}
                </div>
                {detail.proofDocumentUrl && (
                  <a
                    href={detail.proofDocumentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {tr("Xem chứng từ quyết toán", "View settlement proof")} <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>
          )}

          {detail.withdrawnAt && (
            <div className="border-t border-slate-100 dark:border-slate-800 pt-2 text-slate-500 dark:text-slate-400">
              <strong>
                {tr(
                  `Khách rút đơn lúc ${formatClaimDateTime(detail.withdrawnAt, isVi)}:`,
                  `Customer withdrew at ${formatClaimDateTime(detail.withdrawnAt, isVi)}:`
                )}
              </strong>{" "}
              {detail.withdrawReason || tr("Không ghi lý do", "No reason provided")}
            </div>
          )}
        </div>
      </div>

      {/* Claimed Items + Stored Items Snapshot Viewer */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
            <Package size={14} className="text-blue-600 dark:text-blue-400" />
            <span>
              {tr(
                `Hàng hóa bị ảnh hưởng (${detail.items?.length || 0} dòng)`,
                `Affected Items (${detail.items?.length || 0})`
              )}
            </span>
          </div>
          {detail.storedItemsSnapshotJson && (
            <button
              type="button"
              onClick={() => setShowSnapshot((p) => !p)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer whitespace-nowrap"
            >
              <span>
                {showSnapshot
                  ? tr("Ẩn Snapshot kho đồ", "Hide Inventory Snapshot")
                  : tr("Xem Snapshot kho đồ lúc nộp đơn", "View Submission Inventory Snapshot")}
              </span>
              {showSnapshot ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          )}
        </div>

        {showSnapshot && parsedSnapshot && (
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-900 p-3">
            <pre className="max-h-56 overflow-auto font-mono text-[11px] text-emerald-300">
              {parsedSnapshot}
            </pre>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <th className="px-3 py-2 whitespace-nowrap">{tr("Tên hàng hóa", "Item Name")}</th>
                <th className="px-3 py-2 whitespace-nowrap">{tr("Nguồn", "Source")}</th>
                <th className="px-3 py-2 whitespace-nowrap">{tr("Trạng thái xác minh", "Verification Status")}</th>
                <th className="px-3 py-2 text-right whitespace-nowrap">{tr("SL", "Qty")}</th>
                <th className="px-3 py-2 text-right whitespace-nowrap">{tr("Giá trị khai báo", "Declared Value")}</th>
                <th className="px-3 py-2 text-right whitespace-nowrap">{tr("Khách đề xuất", "Requested")}</th>
                <th className="px-3 py-2">{tr("Mô tả thiệt hại", "Damage Description")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {!detail.items?.length ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400 dark:text-slate-500">
                    {tr("Không có dòng hàng hóa chi tiết.", "No itemized entries recorded.")}
                  </td>
                </tr>
              ) : (
                detail.items.map((item) => {
                  const isVerified =
                    String(item.verificationStatusSnapshot || "").toLowerCase() === "verified";
                  return (
                    <tr key={item.id}>
                      <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100">
                        {item.itemNameSnapshot}
                        {item.categorySnapshot && (
                          <span className="ml-1.5 text-[10px] text-slate-400 dark:text-slate-500">
                            ({item.categorySnapshot})
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {item.itemSource}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold border whitespace-nowrap ${
                            isVerified
                              ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                              : "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                          }`}
                        >
                          {isVerified
                            ? tr("Đã xác minh", "Verified")
                            : item.verificationStatusSnapshot || tr("Chưa xác minh", "Unverified")}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-800 dark:text-slate-200">
                        {item.quantityClaimed}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {item.declaredEstimatedValueSnapshot != null
                          ? formatClaimMoney(item.declaredEstimatedValueSnapshot, isVi)
                          : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {item.requestedItemAmount != null
                          ? formatClaimMoney(item.requestedItemAmount, isVi)
                          : "—"}
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                        {item.damageDescription || "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Evidences */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
          <Paperclip size={14} className="text-blue-600 dark:text-blue-400" />
          <span>
            {tr(
              `Chứng cứ & Tài liệu đính kèm (${detail.evidences?.length || 0})`,
              `Evidence & Attachments (${detail.evidences?.length || 0})`
            )}
          </span>
        </div>
        {!detail.evidences?.length ? (
          <p className="py-5 text-center text-xs text-slate-400 dark:text-slate-500">
            {tr("Chưa có chứng cứ đính kèm.", "No supporting documents attached.")}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {detail.evidences.map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700 dark:text-slate-300">
                      {ev.documentType}
                    </span>
                    <strong className="text-slate-900 dark:text-slate-100">{ev.title}</strong>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">({ev.fileName})</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {tr("Bởi", "By")} {ev.uploadedByName || `${tr("Người dùng", "User")} #${ev.uploadedBy}`} (
                    {ev.uploadedByRole}) • {formatClaimDateTime(ev.createdAt, isVi)}
                    {ev.description ? ` — ${ev.description}` : ""}
                  </div>
                </div>
                <a
                  href={ev.objectUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 whitespace-nowrap"
                >
                  {tr("Mở tệp", "Open file")} <ExternalLink size={12} />
                </a>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit Trail Timeline */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100">
          <span className="inline-flex items-center gap-2">
            <History size={14} className="text-slate-600 dark:text-slate-400" />
            {tr("Nhật ký kiểm toán hồ sơ (Audit Trail)", "Claim Audit Trail")}
          </span>
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {tr(`${timeline.length} sự kiện`, `${timeline.length} ${timeline.length === 1 ? "event" : "events"}`)}
          </span>
        </div>
        {timeline.length === 0 ? (
          <p className="py-5 text-center text-xs text-slate-400 dark:text-slate-500">
            {tr("Chưa có bản ghi kiểm toán.", "No audit records yet.")}
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
            {timeline.map((log) => {
              const isOpen = expandedAuditId === log.auditLogId;
              return (
                <div key={log.auditLogId} className="px-4 py-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] font-bold rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 px-2 py-0.5 whitespace-nowrap">
                        {log.action}
                      </span>
                      <strong className="text-slate-800 dark:text-slate-100">
                        {log.actorName || `${tr("Người dùng", "User")} #${log.actorUserId ?? tr("Hệ thống", "System")}`}
                      </strong>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">
                        ({log.actorRole || "system"})
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatClaimDateTime(log.occurredAt, isVi)}
                      </span>
                      {(log.oldValuesJson || log.newValuesJson) && (
                        <button
                          type="button"
                          onClick={() => setExpandedAuditId(isOpen ? null : log.auditLogId)}
                          className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                        >
                          {isOpen ? tr("Ẩn JSON", "Hide JSON") : tr("Chi tiết", "Details")}
                        </button>
                      )}
                    </div>
                  </div>
                  {isOpen && (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      {log.oldValuesJson && (
                        <pre className="rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 font-mono text-[10px] text-slate-600 dark:text-slate-300 overflow-auto max-h-36">
                          {tr("CŨ", "OLD")}: {log.oldValuesJson}
                        </pre>
                      )}
                      {log.newValuesJson && (
                        <pre className="rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2 font-mono text-[10px] text-slate-800 dark:text-slate-100 overflow-auto max-h-36">
                          {tr("MỚI", "NEW")}: {log.newValuesJson}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
