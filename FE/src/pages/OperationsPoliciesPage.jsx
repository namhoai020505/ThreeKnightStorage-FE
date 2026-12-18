import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  History,
  Plus,
  RefreshCw,
  Save,
  ScrollText,
  X,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";
import { useLanguage } from "../context/LanguageContext";
import {
  formatPolicyTypeLabel,
  parsePolicyContentEntries,
} from "../utils/policyFormatUtils";

function getPolicyTypes(isVi) {
  return [
    { value: "", label: isVi ? "Tất cả loại chính sách" : "All policy types" },
    { value: "rental_terms", label: formatPolicyTypeLabel("rental_terms", isVi) },
    { value: "deposit", label: formatPolicyTypeLabel("deposit", isVi) },
    { value: "renewal", label: formatPolicyTypeLabel("renewal", isVi) },
    { value: "cancellation", label: formatPolicyTypeLabel("cancellation", isVi) },
    { value: "move_out", label: formatPolicyTypeLabel("move_out", isVi) },
    { value: "unit_return", label: formatPolicyTypeLabel("unit_return", isVi) },
    { value: "overdue", label: formatPolicyTypeLabel("overdue", isVi) },
    { value: "fee_waiver", label: formatPolicyTypeLabel("fee_waiver", isVi) },
    { value: "transfer", label: formatPolicyTypeLabel("transfer", isVi) },
  ];
}

const POLICY_TEMPLATES = {
  rental_terms: JSON.stringify({ basic_cleaning_included: false, min_rental_months: 1 }, null, 2),
  deposit: JSON.stringify({ deposit_months: 1, refundable: true }, null, 2),
  renewal: JSON.stringify({ auto_renew_notice_days: 7, max_renewal_months: 12 }, null, 2),
  cancellation: JSON.stringify({ free_cancel_hours: 24, refund_percent: 100 }, null, 2),
  move_out: JSON.stringify({ notice_days: 3, broom_swept_required: true }, null, 2),
  unit_return: JSON.stringify({ notice_days: 3, broom_swept_required: true }, null, 2),
  overdue: JSON.stringify(
    {
      grace_days: 0,
      late_fee_from_day: 1,
      suspend_access_from_day: 1,
      default_after_days: 30,
    },
    null,
    2
  ),
  fee_waiver: JSON.stringify({ max_waiver_percent: 20, requires_operations_approval: true }, null, 2),
  transfer: JSON.stringify(
    {
      max_transfers_per_agreement: 2,
      max_transfer_reschedules: 2,
      max_transfer_transit_days: 7,
      transfer_reschedule_cutoff_hours: 24,
    },
    null,
    2
  ),
};

const todayIso = () => new Date().toISOString().slice(0, 10);

function formatDateTime(val, isVi) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return new Intl.DateTimeFormat(isVi ? "vi-VN" : "en-US", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

export default function OperationsPoliciesPage() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = useCallback((vi, en) => (isVi ? vi : en), [isVi]);

  const policyTypes = useMemo(() => getPolicyTypes(isVi), [isVi]);

  // 1. Dynamic Transfer Limits state
  const [effectiveOn, setEffectiveOn] = useState(todayIso());
  const [transferLimits, setTransferLimits] = useState(null);
  const [limitsLoading, setLimitsLoading] = useState(true);
  const [limitsError, setLimitsError] = useState("");
  const [limitsNotice, setLimitsNotice] = useState("");
  const [savingLimits, setSavingLimits] = useState(false);

  const [limitsForm, setLimitsForm] = useState({
    maxTransfersPerAgreement: "2",
    maxTransferReschedules: "",
    maxTransferTransitDays: "",
    transferRescheduleCutoffHours: "",
    validFrom: todayIso(),
    validTo: "",
    reason: "",
    notifyCustomers: false,
  });

  // 2. General Policies state
  const [policyFilters, setPolicyFilters] = useState({
    PolicyType: "",
    EffectiveOn: "",
    PageNumber: 1,
    PageSize: 20,
  });
  const [policiesData, setPoliciesData] = useState(null);
  const [policiesLoading, setPoliciesLoading] = useState(true);
  const [policiesError, setPoliciesError] = useState("");
  const [policiesNotice, setPoliciesNotice] = useState("");

  // Publish policy modal (notifyCustomers MUST default to false!)
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [publishForm, setPublishForm] = useState({
    policyType: "rental_terms",
    version: "",
    content: POLICY_TEMPLATES.rental_terms,
    validFrom: todayIso(),
    validTo: "",
    reason: "",
    notifyCustomers: false,
  });

  const loadTransferLimits = useCallback(
    async (dateStr) => {
      setLimitsLoading(true);
      setLimitsError("");
      try {
        const data = await operationsApi.getTransferLimits(dateStr || undefined);
        setTransferLimits(data);
        setLimitsForm((prev) => ({
          ...prev,
          maxTransfersPerAgreement: String(data?.maxTransfersPerAgreement ?? 2),
          maxTransferReschedules: String(data?.maxTransferReschedules ?? ""),
          maxTransferTransitDays: String(data?.maxTransferTransitDays ?? ""),
          transferRescheduleCutoffHours: String(data?.transferRescheduleCutoffHours ?? ""),
        }));
      } catch (err) {
        setLimitsError(
          err?.message ||
            tr("Không thể tải cấu hình giới hạn chuyển kho.", "Failed to load transfer limits configuration.")
        );
      } finally {
        setLimitsLoading(false);
      }
    },
    [tr]
  );

  const loadPolicies = useCallback(async () => {
    setPoliciesLoading(true);
    setPoliciesError("");
    try {
      const data = await operationsApi.getPolicies(policyFilters);
      setPoliciesData(data);
    } catch (err) {
      setPoliciesError(
        err?.message || tr("Không thể tải danh sách chính sách thuê.", "Failed to load rental policies.")
      );
    } finally {
      setPoliciesLoading(false);
    }
  }, [policyFilters, tr]);

  useEffect(() => {
    loadTransferLimits(effectiveOn);
  }, [effectiveOn, loadTransferLimits]);

  useEffect(() => {
    loadPolicies();
  }, [loadPolicies]);

  async function handleSaveTransferLimits(e) {
    e.preventDefault();
    setLimitsError("");
    setLimitsNotice("");

    const maxTransfers = Number(limitsForm.maxTransfersPerAgreement);
    if (!Number.isInteger(maxTransfers) || maxTransfers < 0 || maxTransfers > 100) {
      setLimitsError(
        tr(
          "Số lần chuyển kho tối đa (maxTransfersPerAgreement) phải là số nguyên từ 0 đến 100.",
          "Max transfers per agreement must be an integer between 0 and 100."
        )
      );
      return;
    }
    if (!limitsForm.reason.trim()) {
      setLimitsError(
        tr(
          "Vui lòng nhập lý do cập nhật (bắt buộc để ghi Audit Log).",
          "Please enter an update reason (required for audit logging)."
        )
      );
      return;
    }
    if (limitsForm.validTo && limitsForm.validFrom && limitsForm.validTo <= limitsForm.validFrom) {
      setLimitsError(
        tr(
          "Ngày kết thúc (ValidTo) phải lớn hơn ngày hiệu lực (ValidFrom).",
          "End date (ValidTo) must be later than effective date (ValidFrom)."
        )
      );
      return;
    }

    const payload = {
      maxTransfersPerAgreement: maxTransfers,
      ...(limitsForm.maxTransferReschedules !== ""
        ? { maxTransferReschedules: Number(limitsForm.maxTransferReschedules) }
        : {}),
      ...(limitsForm.maxTransferTransitDays !== ""
        ? { maxTransferTransitDays: Number(limitsForm.maxTransferTransitDays) }
        : {}),
      ...(limitsForm.transferRescheduleCutoffHours !== ""
        ? { transferRescheduleCutoffHours: Number(limitsForm.transferRescheduleCutoffHours) }
        : {}),
      ...(limitsForm.validFrom ? { validFrom: limitsForm.validFrom } : {}),
      ...(limitsForm.validTo ? { validTo: limitsForm.validTo } : {}),
      reason: limitsForm.reason.trim(),
      notifyCustomers: Boolean(limitsForm.notifyCustomers),
    };

    setSavingLimits(true);
    try {
      const updated = await operationsApi.upsertTransferLimits(payload);
      setTransferLimits(updated);
      setLimitsForm((prev) => ({
        ...prev,
        reason: "",
        validTo: "",
        maxTransfersPerAgreement: String(updated?.maxTransfersPerAgreement ?? maxTransfers),
        maxTransferReschedules: String(updated?.maxTransferReschedules ?? prev.maxTransferReschedules),
        maxTransferTransitDays: String(updated?.maxTransferTransitDays ?? prev.maxTransferTransitDays),
        transferRescheduleCutoffHours: String(
          updated?.transferRescheduleCutoffHours ?? prev.transferRescheduleCutoffHours
        ),
      }));
      setLimitsNotice(
        tr(
          "Đã cập nhật giới hạn chuyển kho thành công — áp dụng ngay toàn hệ thống.",
          "Transfer limits updated successfully — applied immediately system-wide."
        )
      );
      loadPolicies();
      setTimeout(() => setLimitsNotice(""), 5000);
    } catch (err) {
      setLimitsError(
        err?.message || tr("Không thể lưu giới hạn chuyển kho.", "Failed to save transfer limits.")
      );
    } finally {
      setSavingLimits(false);
    }
  }

  async function handlePublishPolicy(e) {
    e.preventDefault();
    setPublishError("");
    if (!publishForm.version.trim()) {
      setPublishError(tr("Vui lòng nhập mã phiên bản (vd: 2026.2).", "Please enter a version code (e.g. 2026.2)."));
      return;
    }
    let parsedJson;
    try {
      parsedJson = JSON.parse(publishForm.content);
      if (!parsedJson || typeof parsedJson !== "object" || Array.isArray(parsedJson)) {
        setPublishError(
          tr(
            'Nội dung chính sách phải là JSON object hợp lệ (vd: { "deposit_months": 1 }).',
            'Policy content must be a valid JSON object (e.g. { "deposit_months": 1 }).'
          )
        );
        return;
      }
    } catch {
      setPublishError(
        tr("Nội dung JSON không hợp lệ. Vui lòng kiểm tra lại cú pháp.", "Invalid JSON syntax. Please check your input.")
      );
      return;
    }

    if (publishForm.validTo && publishForm.validFrom && publishForm.validTo <= publishForm.validFrom) {
      setPublishError(
        tr(
          "Ngày hết hiệu lực (ValidTo) phải lớn hơn ngày bắt đầu (ValidFrom).",
          "Expiration date (ValidTo) must be later than start date (ValidFrom)."
        )
      );
      return;
    }

    setPublishing(true);
    try {
      await operationsApi.createPolicy({
        policyType: publishForm.policyType,
        version: publishForm.version.trim(),
        content: JSON.stringify(parsedJson),
        validFrom: publishForm.validFrom,
        validTo: publishForm.validTo || null,
        reason: publishForm.reason.trim() || null,
        notifyCustomers: Boolean(publishForm.notifyCustomers),
      });
      setShowPublishModal(false);
      const publishedType = publishForm.policyType;
      setPublishForm({
        policyType: "rental_terms",
        version: "",
        content: POLICY_TEMPLATES.rental_terms,
        validFrom: todayIso(),
        validTo: "",
        reason: "",
        notifyCustomers: false,
      });
      setPoliciesNotice(
        tr("Đã ban hành phiên bản chính sách mới thành công.", "New policy version published successfully.")
      );
      loadPolicies();
      if (publishedType === "transfer") {
        loadTransferLimits(effectiveOn);
      }
      setTimeout(() => setPoliciesNotice(""), 4500);
    } catch (err) {
      setPublishError(
        err?.message || tr("Không thể ban hành phiên bản chính sách mới.", "Failed to publish new policy version.")
      );
    } finally {
      setPublishing(false);
    }
  }

  const policies = policiesData?.items || [];

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="reference-toolbar flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
              {tr("Chính sách thuê & Giới hạn chuyển kho", "Rental Policies & Transfer Limits")}
            </h1>
            <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-[11px] font-bold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
              SYS-OPS
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {tr(
              "Quản lý giới hạn chuyển kho động và ban hành phiên bản chính sách thuê kho áp dụng toàn chuỗi.",
              "Manage dynamic unit transfer limits and publish network-wide rental policy versions."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPublishError("");
              setShowPublishModal(true);
            }}
            className="bastion-chamfer-sm inline-flex items-center gap-1.5 bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus size={15} /> {tr("Ban hành chính sách mới", "Publish New Policy")}
          </button>
          <button
            type="button"
            onClick={() => {
              loadTransferLimits(effectiveOn);
              loadPolicies();
            }}
            className="reference-refresh !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-600 dark:!text-zinc-300 hover:!bg-[#F4F5F8] dark:hover:!bg-zinc-800 hover:!text-zinc-950 dark:hover:!text-zinc-100"
            title={tr("Làm mới dữ liệu", "Refresh data")}
            aria-label={tr("Làm mới dữ liệu", "Refresh data")}
          >
            <RefreshCw size={15} className={limitsLoading || policiesLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* SECTION 1: Dynamic Transfer Limits */}
      <section className="reference-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#F4F5F8] dark:bg-[#18181B] text-[#2563EB] dark:text-[#3B82F6] border border-[#D4D7DF] dark:border-zinc-700">
              <ArrowLeftRight size={18} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                  {tr(
                    "Cấu hình nhanh: Giới hạn chuyển đổi kho",
                    "Quick Config: Dynamic Transfer Limits"
                  )}
                </h2>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {tr(
                  "Chỉnh trực tiếp giới hạn chuyển kho không cần khởi động lại hệ thống. Đặt 0 để tạm ngưng tính năng chuyển kho toàn hệ thống.",
                  "Update unit transfer limits live without restarting the server. Set to 0 to pause unit transfers system-wide."
                )}
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
            <span>{tr("Hiệu lực tại ngày:", "Effective on:")}</span>
            <input
              type="date"
              value={effectiveOn}
              onChange={(e) => setEffectiveOn(e.target.value)}
              className="reference-input !w-auto !py-1.5 font-mono text-xs !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
            />
          </label>
        </div>

        {limitsNotice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60"
          >
            <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{limitsNotice}</span>
          </div>
        )}
        {limitsError && (
          <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
            <div>
              <strong className="block font-bold">{tr("Lỗi cấu hình giới hạn chuyển kho", "Transfer Limits Configuration Error")}</strong>
              <p className="mt-0.5">{limitsError}</p>
            </div>
          </div>
        )}

        {/* Current Active KPI Cards */}
        {transferLimits && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-[#BFDBFE] dark:border-[#3B82F6]/40 bg-[#EFF6FF] dark:bg-[#2563EB]/15 p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60A5FA]">
                {tr("Chuyển kho tối đa / HĐ", "Max Transfers / Agreement")}
              </span>
              <strong className="mt-1.5 block font-display font-mono tabular-nums text-2xl font-bold text-zinc-950 dark:text-zinc-100">
                {transferLimits.maxTransfersPerAgreement}
                <span className="ml-1 font-sans text-xs font-normal text-zinc-500 dark:text-zinc-400">
                  {tr("lần", "times")}
                </span>
              </strong>
              <span className="text-[11px] text-zinc-600 dark:text-zinc-400">
                {transferLimits.maxTransfersPerAgreement === 0
                  ? tr("Đang tạm ngưng chuyển kho", "Transfers paused")
                  : tr("Đang hoạt động", "Active")}
              </span>
            </div>
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {tr("Đổi lịch tối đa", "Max Reschedules")}
              </span>
              <strong className="mt-1.5 block font-display font-mono tabular-nums text-2xl font-bold text-zinc-950 dark:text-zinc-100">
                {transferLimits.maxTransferReschedules}
                <span className="ml-1 font-sans text-xs font-normal text-zinc-500 dark:text-zinc-400">
                  {tr("lần", "times")}
                </span>
              </strong>
            </div>
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {tr("Ngày trung chuyển tối đa", "Max Transit Days")}
              </span>
              <strong className="mt-1.5 block font-display font-mono tabular-nums text-2xl font-bold text-zinc-950 dark:text-zinc-100">
                {transferLimits.maxTransferTransitDays}
                <span className="ml-1 font-sans text-xs font-normal text-zinc-500 dark:text-zinc-400">
                  {tr("ngày", "days")}
                </span>
              </strong>
            </div>
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {tr("Hạn đổi lịch trước", "Reschedule Cutoff")}
              </span>
              <strong className="mt-1.5 block font-display font-mono tabular-nums text-2xl font-bold text-zinc-950 dark:text-zinc-100">
                {transferLimits.transferRescheduleCutoffHours}
                <span className="ml-1 font-sans text-xs font-normal text-zinc-500 dark:text-zinc-400">
                  {tr("giờ", "hours")}
                </span>
              </strong>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                {tr("Hiệu lực", "Effective")}: {transferLimits.validFrom || tr("Mặc định", "Default")} →{" "}
                {transferLimits.validTo || tr("Không giới hạn", "No end date")}
              </span>
            </div>
          </div>
        )}

        {/* Update Form */}
        <form
          onSubmit={handleSaveTransferLimits}
          noValidate
          className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-4 space-y-4"
        >
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                {tr("Số lần chuyển tối đa / HĐ (0–100)", "Max Transfers / Agreement (0–100)")}{" "}
                <span className="text-red-600 dark:text-red-400">*</span>
              </span>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={limitsForm.maxTransfersPerAgreement}
                onChange={(e) => setLimitsForm({ ...limitsForm, maxTransfersPerAgreement: e.target.value })}
                className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#121216] !text-zinc-950 dark:!text-zinc-100"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                {tr("Số lần đổi lịch (0–50)", "Max Reschedules (0–50)")}
              </span>
              <input
                type="number"
                min={0}
                max={50}
                value={limitsForm.maxTransferReschedules}
                onChange={(e) => setLimitsForm({ ...limitsForm, maxTransferReschedules: e.target.value })}
                className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#121216] !text-zinc-950 dark:!text-zinc-100"
                placeholder={tr("Bỏ trống giữ nguyên", "Leave blank to keep current")}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                {tr("Số ngày trung chuyển (0–90)", "Max Transit Days (0–90)")}
              </span>
              <input
                type="number"
                min={0}
                max={90}
                value={limitsForm.maxTransferTransitDays}
                onChange={(e) => setLimitsForm({ ...limitsForm, maxTransferTransitDays: e.target.value })}
                className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#121216] !text-zinc-950 dark:!text-zinc-100"
                placeholder={tr("Bỏ trống giữ nguyên", "Leave blank to keep current")}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                {tr("Giờ hạn đổi lịch (0–168)", "Reschedule Cutoff Hours (0–168)")}
              </span>
              <input
                type="number"
                min={0}
                max={168}
                value={limitsForm.transferRescheduleCutoffHours}
                onChange={(e) => setLimitsForm({ ...limitsForm, transferRescheduleCutoffHours: e.target.value })}
                className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#121216] !text-zinc-950 dark:!text-zinc-100"
                placeholder={tr("Bỏ trống giữ nguyên", "Leave blank to keep current")}
              />
            </label>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                {tr("Ngày áp dụng", "Effective From")}
              </span>
              <input
                type="date"
                value={limitsForm.validFrom}
                onChange={(e) => setLimitsForm({ ...limitsForm, validFrom: e.target.value })}
                className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#121216] !text-zinc-950 dark:!text-zinc-100"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                {tr("Ngày kết thúc (tùy chọn)", "Effective To (optional)")}
              </span>
              <input
                type="date"
                value={limitsForm.validTo}
                onChange={(e) => setLimitsForm({ ...limitsForm, validTo: e.target.value })}
                className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#121216] !text-zinc-950 dark:!text-zinc-100"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                {tr("Lý do cập nhật", "Update Reason")}{" "}
                <span className="text-red-600 dark:text-red-400">*</span>
              </span>
              <input
                type="text"
                maxLength={255}
                required
                value={limitsForm.reason}
                onChange={(e) => setLimitsForm({ ...limitsForm, reason: e.target.value })}
                className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#121216] !text-zinc-950 dark:!text-zinc-100"
                placeholder={tr(
                  "VD: Tăng giới hạn chuyển kho dịp cao điểm Q4...",
                  "e.g. Increase transfer limit for Q4 peak season..."
                )}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={limitsForm.notifyCustomers}
                onChange={(e) => setLimitsForm({ ...limitsForm, notifyCustomers: e.target.checked })}
                className="h-4 w-4 rounded-sm border-[#D4D7DF] dark:border-zinc-600 text-[#2563EB]"
              />
              <span>
                {tr(
                  "Gửi thông báo tới Khách hàng đang thuê (Quản lý & Nhân viên luôn tự động nhận thông báo nội bộ)",
                  "Notify active rental customers (Managers & Staff always receive internal notifications automatically)"
                )}
              </span>
            </label>

            <button
              type="submit"
              disabled={savingLimits}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Save size={14} />
              <span>
                {savingLimits
                  ? tr("Đang lưu...", "Saving...")
                  : tr("Lưu giới hạn chuyển kho", "Save Transfer Limits")}
              </span>
            </button>
          </div>
        </form>

        {/* Versions & Audit History Split */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 overflow-hidden bg-white dark:bg-[#121216]">
            <div className="bg-[#F4F5F8] dark:bg-[#18181B] px-4 py-2.5 border-b border-[#D4D7DF] dark:border-zinc-800 flex items-center justify-between">
              <span className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100">
                {tr("Lịch sử phiên bản giới hạn chuyển kho", "Transfer Limits Version History")}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                {tr(
                  `${transferLimits?.versions?.length || 0} bản`,
                  `${transferLimits?.versions?.length || 0} versions`
                )}
              </span>
            </div>
            <div className="overflow-x-auto max-h-60">
              <table className="reference-table w-full text-xs">
                <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                  <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th className="whitespace-nowrap">{tr("Phiên bản", "Version")}</th>
                    <th className="whitespace-nowrap">{tr("Hiệu lực", "Effective")}</th>
                    <th className="whitespace-nowrap">
                      {tr("Chuyển / Đổi lịch / Trung chuyển / Hạn", "Max / Resched / Transit / Cutoff")}
                    </th>
                    <th>{tr("Lý do", "Reason")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                  {!transferLimits?.versions?.length ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-zinc-400 dark:text-zinc-500">
                        {tr(
                          "Chưa có phiên bản cập nhật riêng (đang áp dụng cấu hình mặc định).",
                          "No custom transfer limit version yet (using system defaults)."
                        )}
                      </td>
                    </tr>
                  ) : (
                    transferLimits.versions.map((v) => (
                      <tr key={v.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70">
                        <td className="font-mono font-semibold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                          {v.version}
                        </td>
                        <td className="font-mono tabular-nums whitespace-nowrap text-zinc-600 dark:text-zinc-400">
                          {v.validFrom} → {v.validTo || "∞"}
                        </td>
                        <td className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                          {v.maxTransfersPerAgreement} / {v.maxTransferReschedules} / {v.maxTransferTransitDays}d /{" "}
                          {v.transferRescheduleCutoffHours}h
                        </td>
                        <td className="text-zinc-500 dark:text-zinc-400 max-w-[180px] truncate" title={v.reason || ""}>
                          {v.reason || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 overflow-hidden bg-white dark:bg-[#121216]">
            <div className="bg-[#F4F5F8] dark:bg-[#18181B] px-4 py-2.5 border-b border-[#D4D7DF] dark:border-zinc-800 flex items-center justify-between">
              <span className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                <History size={13} /> {tr("Lịch sử thay đổi", "Change History")}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                {tr(
                  `${transferLimits?.auditHistory?.length || 0} bản ghi`,
                  `${transferLimits?.auditHistory?.length || 0} logs`
                )}
              </span>
            </div>
            <div className="overflow-x-auto max-h-60">
              <table className="reference-table w-full text-xs">
                <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                  <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th className="whitespace-nowrap">{tr("Thời gian", "Timestamp")}</th>
                    <th className="whitespace-nowrap">{tr("Người thực hiện", "Actor")}</th>
                    <th className="whitespace-nowrap">{tr("Hành động", "Action")}</th>
                    <th>{tr("Lý do", "Reason")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                  {!transferLimits?.auditHistory?.length ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-zinc-400 dark:text-zinc-500">
                        {tr(
                          "Chưa có bản ghi kiểm toán thay đổi giới hạn chuyển kho.",
                          "No transfer limit audit records yet."
                        )}
                      </td>
                    </tr>
                  ) : (
                    transferLimits.auditHistory.map((log) => (
                      <tr key={log.auditLogId} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70">
                        <td className="font-mono tabular-nums whitespace-nowrap text-zinc-600 dark:text-zinc-400">
                          {formatDateTime(log.occurredAt, isVi)}
                        </td>
                        <td className="font-mono text-zinc-900 dark:text-zinc-200">
                          {log.actorEmail || `#${log.actorUserId ?? "—"}`}
                        </td>
                        <td>
                          <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                            {log.action}
                          </span>
                        </td>
                        <td className="text-zinc-600 dark:text-zinc-400 max-w-[180px] truncate" title={log.reason || ""}>
                          {log.reason || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: General Rental Policies */}
      <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
        <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-700 text-zinc-700 dark:text-zinc-300">
              <ScrollText size={17} />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                {tr("Danh mục Phiên bản Chính sách Thuê", "Rental Policy Versions Directory")}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {tr(
                  "Quản lý tập trung 8 nhóm chính sách: điều khoản, tiền cọc, gia hạn, hủy, trả kho, quá hạn, miễn giảm & chuyển kho.",
                  "Centralized management of 8 policy categories: rental terms, deposit, renewal, cancellation, unit return, overdue, fee waiver & transfer."
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={policyFilters.PolicyType}
              onChange={(e) => setPolicyFilters({ ...policyFilters, PolicyType: e.target.value, PageNumber: 1 })}
              className="reference-select !w-auto !py-1.5 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
            >
              {policyTypes.map((pt) => (
                <option key={pt.value} value={pt.value}>
                  {pt.label}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={policyFilters.EffectiveOn}
              onChange={(e) => setPolicyFilters({ ...policyFilters, EffectiveOn: e.target.value, PageNumber: 1 })}
              className="reference-input !w-auto !py-1.5 font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
              title={tr("Lọc chính sách đang hiệu lực tại ngày", "Filter policies effective on date")}
            />
            {(policyFilters.PolicyType || policyFilters.EffectiveOn) && (
              <button
                type="button"
                onClick={() => setPolicyFilters({ PolicyType: "", EffectiveOn: "", PageNumber: 1, PageSize: 20 })}
                className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                {tr("Xóa lọc", "Clear Filters")}
              </button>
            )}
          </div>
        </div>

        {policiesNotice && (
          <div
            role="status"
            className="mx-5 my-3 flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60"
          >
            <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{policiesNotice}</span>
          </div>
        )}
        {policiesError && (
          <div role="alert" className="mx-5 my-3 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
            <p>{policiesError}</p>
          </div>
        )}

        <div className="reference-table-scroll overflow-x-auto">
          <table className="reference-table w-full [&_th]:!px-2.5 [&_td]:!px-2.5">
            <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
              <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th className="whitespace-nowrap">ID</th>
                <th className="whitespace-nowrap">{tr("Loại chính sách", "Policy Type")}</th>
                <th className="whitespace-nowrap">{tr("Phiên bản", "Version")}</th>
                <th className="whitespace-nowrap">{tr("Hiệu lực", "Effective Window")}</th>
                <th>{tr("Nội dung quy định", "Policy Rules")}</th>
                <th className="whitespace-nowrap">{tr("Ngày tạo", "Created At")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
              {policiesLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {tr("Đang tải danh sách chính sách...", "Loading policies...")}
                  </td>
                </tr>
              ) : policies.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {tr("Chưa có phiên bản chính sách nào khớp bộ lọc.", "No policy versions match the current filters.")}
                  </td>
                </tr>
              ) : (
                policies.map((p) => {
                  const entries = parsePolicyContentEntries(p.content, isVi);
                  return (
                    <tr key={p.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                      <td className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">#{p.id}</td>
                      <td>
                        <span className="inline-flex items-center rounded-sm border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 whitespace-nowrap">
                          {formatPolicyTypeLabel(p.policyType, isVi)}
                        </span>
                      </td>
                      <td className="font-mono font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                        {p.version}
                      </td>
                      <td className="font-mono tabular-nums whitespace-nowrap text-xs text-zinc-700 dark:text-zinc-300">
                        {p.validFrom} → {p.validTo || tr("Không giới hạn", "No end date")}
                      </td>
                      <td className="min-w-[260px]">
                        {entries && entries.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {entries.map((entry) => (
                              <span
                                key={entry.key}
                                className="inline-flex items-center gap-1 rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2 py-0.5 text-[11px] text-zinc-700 dark:text-zinc-300"
                              >
                                <span>{entry.label}:</span>
                                <strong className="font-semibold text-zinc-950 dark:text-white">
                                  {entry.value}
                                </strong>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                            {p.content || "—"}
                          </span>
                        )}
                      </td>
                      <td className="font-mono tabular-nums whitespace-nowrap text-xs text-zinc-500 dark:text-zinc-400">
                        {formatDateTime(p.createdAt, isVi)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal: Publish New Policy Version */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl overflow-hidden rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex items-start justify-between px-6 py-4 bg-[#18181B] text-white border-b border-zinc-800">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  {tr("Ban hành Phiên bản Chính sách mới", "Publish New Policy Version")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                aria-label={tr("Đóng", "Close")}
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6">
              {publishError && (
                <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
                  <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                  <p>{publishError}</p>
                </div>
              )}

              <form onSubmit={handlePublishPolicy} noValidate className="space-y-4">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Loại chính sách", "Policy Type")} <span className="text-red-600 dark:text-red-400">*</span>
                    </span>
                    <select
                      value={publishForm.policyType}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setPublishForm({
                          ...publishForm,
                          policyType: nextType,
                          content: POLICY_TEMPLATES[nextType] || "{}",
                        });
                      }}
                      className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    >
                      {policyTypes
                        .filter((pt) => pt.value)
                        .map((pt) => (
                          <option key={pt.value} value={pt.value}>
                            {pt.label}
                          </option>
                        ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Mã phiên bản", "Version Code")} <span className="text-red-600 dark:text-red-400">*</span>
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={64}
                      value={publishForm.version}
                      onChange={(e) => setPublishForm({ ...publishForm, version: e.target.value })}
                      className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                      placeholder={tr("VD: 2026.2", "e.g. 2026.2")}
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Ngày hiệu lực", "Effective From")}{" "}
                      <span className="text-red-600 dark:text-red-400">*</span>
                    </span>
                    <input
                      type="date"
                      required
                      value={publishForm.validFrom}
                      onChange={(e) => setPublishForm({ ...publishForm, validFrom: e.target.value })}
                      className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Ngày kết thúc (tùy chọn)", "Effective To (optional)")}
                    </span>
                    <input
                      type="date"
                      value={publishForm.validTo}
                      onChange={(e) => setPublishForm({ ...publishForm, validTo: e.target.value })}
                      className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Nội dung cấu hình (JSON)", "Configuration Content (JSON)")} <span className="text-red-600 dark:text-red-400">*</span>
                  </span>
                  <textarea
                    rows={6}
                    required
                    value={publishForm.content}
                    onChange={(e) => setPublishForm({ ...publishForm, content: e.target.value })}
                    className="reference-input w-full !h-auto py-2 font-mono text-xs !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  />
                  {(() => {
                    const preview = parsePolicyContentEntries(publishForm.content, isVi);
                    if (!preview || preview.length === 0) return null;
                    return (
                      <div className="mt-2 rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] px-3 py-2">
                        <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                          {tr("Xem trước hiển thị dễ đọc", "Readable Preview")}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {preview.map((entry) => (
                            <span
                              key={entry.key}
                              className="inline-flex items-center gap-1 rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-2 py-0.5 text-[11px] text-zinc-700 dark:text-zinc-300"
                            >
                              <span>{entry.label}:</span>
                              <strong className="font-semibold text-zinc-950 dark:text-white">{entry.value}</strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Lý do ban hành (tùy chọn)", "Publication Reason (optional)")}
                  </span>
                  <input
                    type="text"
                    maxLength={255}
                    value={publishForm.reason}
                    onChange={(e) => setPublishForm({ ...publishForm, reason: e.target.value })}
                    className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    placeholder={tr(
                      "Mô tả ngắn thay đổi của phiên bản mới...",
                      "Brief description of changes in this version..."
                    )}
                  />
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publishForm.notifyCustomers}
                    onChange={(e) => setPublishForm({ ...publishForm, notifyCustomers: e.target.checked })}
                    className="h-4 w-4 rounded-sm border-[#D4D7DF] dark:border-zinc-600 text-[#2563EB]"
                  />
                  <span>
                    {tr(
                      "Thông báo cho Khách hàng (tùy chọn — chỉ chọn khi cần gửi tới khách; Quản lý & Nhân viên luôn tự động nhận thông báo nội bộ)",
                      "Notify Customers (optional — check only when customer notification is needed; Managers & Staff always receive internal notifications automatically)"
                    )}
                  </span>
                </label>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setShowPublishModal(false)}
                    className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {tr("Hủy", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={publishing}
                    className="inline-flex items-center rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {publishing
                      ? tr("Đang ban hành...", "Publishing...")
                      : tr("Ban hành chính sách", "Publish Policy")}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
