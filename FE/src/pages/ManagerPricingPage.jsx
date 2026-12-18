import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  CircleDollarSign,
  ClipboardList,
  Clock,
  Info,
  Layers,
  Plus,
  RefreshCw,
  ScrollText,
  Send,
  Tag,
  X,
  XCircle,
} from "lucide-react";
import apiClient from "../api/apiClient";
import operationsApi from "../services/api/operationsApi";
import catalogApi from "../services/api/catalogApi";
import { unwrap } from "../services/api/apiResponse";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { useLanguage } from "../context/LanguageContext";
import { RATE_CHANGE_POLICY } from "../constants/pricingConstants";
import { formatVoucherDiscountSummary } from "../utils/voucherUtils";
import {
  formatPolicyTypeLabel,
  parsePolicyContentEntries,
} from "../utils/policyFormatUtils";
import SelectDropdown from "@/components/ui/select-dropdown";

const {
  MIN_REASON_LENGTH,
  MAX_REASON_LENGTH,
} = RATE_CHANGE_POLICY;

const moneyFmt = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const todayIso = () => new Date().toISOString().slice(0, 10);
const tomorrowIso = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

function formatDateTime(val, isVi) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return new Intl.DateTimeFormat(isVi ? "vi-VN" : "en-US", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

function getStatusMeta(status, tr) {
  switch (String(status || "").toLowerCase()) {
    case "pending":
      return {
        label: tr("Chờ duyệt", "Pending"),
        badgeClass:
          "border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300",
      };
    case "approved":
      return {
        label: tr("Đã duyệt & áp dụng", "Approved & Applied"),
        badgeClass:
          "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
      };
    case "rejected":
      return {
        label: tr("Bị từ chối", "Rejected"),
        badgeClass:
          "border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300",
      };
    case "cancelled":
      return {
        label: tr("Đã hủy", "Cancelled"),
        badgeClass:
          "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400",
      };
    default:
      return {
        label: status || "—",
        badgeClass:
          "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400",
      };
  }
}

export default function ManagerPricingPage() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = useCallback((vi, en) => (isVi ? vi : en), [isVi]);
  const { activeFacility, facilityId, loading: facilityLoading } = useManagerFacility();
  const [searchParams, setSearchParams] = useSearchParams();

  const VALID_TABS = ["rates", "requests", "fees", "policies", "promotions"];
  const tabFromQuery = searchParams.get("tab");
  const [activeTab, setActiveTabState] = useState(
    VALID_TABS.includes(tabFromQuery) ? tabFromQuery : "rates"
  );

  useEffect(() => {
    const q = searchParams.get("tab");
    if (q && VALID_TABS.includes(q) && q !== activeTab) {
      setActiveTabState(q);
    }
  }, [searchParams]);

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (tab === "rates") next.delete("tab");
        else next.set("tab", tab);
        return next;
      },
      { replace: true }
    );
  };

  const [unitTypes, setUnitTypes] = useState([]);
  const [rates, setRates] = useState([]);
  const [changeRequests, setChangeRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [fees, setFees] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [transferLimits, setTransferLimits] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [proposalModal, setProposalModal] = useState(null);
  const [savingProposal, setSavingProposal] = useState(false);
  const [modalError, setModalError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    catalogApi.getUnitTypes().then(
      (list) => setUnitTypes(Array.isArray(list) ? list : []),
      () => setUnitTypes([])
    );
  }, []);

  useEffect(() => {
    if (!proposalModal) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [proposalModal]);

  const loadData = useCallback(async () => {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [ratesRes, requestsRes, feesRes, policiesRes, limitsRes, promosRes] = await Promise.all([
        apiClient
          .get(`/manager/facilities/${encodeURIComponent(facilityId)}/pricing/rates`, {
            params: { PageSize: 100 },
          })
          .then((r) => unwrap(r, tr("Không thể tải biểu giá cơ sở.", "Unable to load facility rates."))),
        operationsApi
          .getRateChangeRequests({ FacilityId: facilityId, PageSize: 100 })
          .catch(() => ({ items: [] })),
        apiClient
          .get("/manager/pricing/fees", { params: { PageSize: 100 } })
          .then((r) => unwrap(r, tr("Không thể tải biểu phí hệ thống.", "Unable to load system fee rules."))),
        operationsApi.getPolicies({ PageSize: 100 }),
        operationsApi.getTransferLimits().catch(() => null),
        catalogApi.getAvailablePromotions({ facilityId, includeAll: true }).catch(() => []),
      ]);
      setRates(ratesRes?.items || []);
      setChangeRequests(requestsRes?.items || []);
      setFees(feesRes?.items || []);
      setPolicies(policiesRes?.items || []);
      setTransferLimits(limitsRes);
      setPromotions(Array.isArray(promosRes) ? promosRes : []);
    } catch (err) {
      setError(
        err?.message ||
          tr("Không thể tải dữ liệu bảng giá cơ sở.", "Unable to load facility pricing data.")
      );
    } finally {
      setLoading(false);
    }
  }, [facilityId, facilityLoading, tr]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const pendingRequestsByUnitType = useMemo(() => {
    const map = new Map();
    for (const req of changeRequests) {
      if (String(req.status).toLowerCase() === "pending" && !map.has(req.unitTypeId)) {
        map.set(req.unitTypeId, req);
      }
    }
    return map;
  }, [changeRequests]);

  const pendingCount = useMemo(
    () => changeRequests.filter((r) => String(r.status).toLowerCase() === "pending").length,
    [changeRequests]
  );

  const filteredRequests = useMemo(() => {
    if (!statusFilter) return changeRequests;
    return changeRequests.filter((r) => String(r.status).toLowerCase() === statusFilter);
  }, [changeRequests, statusFilter]);

  const activeRateByUnitType = useMemo(() => {
    const map = new Map();
    for (const r of rates) {
      if (!map.has(r.unitTypeId)) map.set(r.unitTypeId, r);
    }
    return map;
  }, [rates]);

  function openProposalModal(existingRate = null) {
    setModalError("");
    const selectedUtId = existingRate
      ? String(existingRate.unitTypeId)
      : unitTypes[0]?.id
      ? String(unitTypes[0].id)
      : "";
    const current = existingRate || activeRateByUnitType.get(Number(selectedUtId)) || null;
    setProposalModal({
      targetRateId: current?.id || null,
      unitTypeId: selectedUtId,
      proposedMonthlyRate: current ? String(current.monthlyRate) : "",
      proposedDepositAmount: current ? String(current.depositAmount) : "",
      proposedBookingFee: current ? String(current.bookingFee) : "0",
      validFrom: current ? tomorrowIso() : todayIso(),
      validTo: "",
      reason: "",
    });
  }

  async function handleSubmitProposal(e) {
    e.preventDefault();
    if (!proposalModal || !facilityId) return;
    setModalError("");

    const proposedMonthlyRate = Number(proposalModal.proposedMonthlyRate);
    const proposedDepositAmount =
      proposalModal.proposedDepositAmount !== ""
        ? Number(proposalModal.proposedDepositAmount)
        : undefined;
    const proposedBookingFee = Number(proposalModal.proposedBookingFee || 0);
    const trimmedReason = String(proposalModal.reason || "").trim();

    if (!Number.isFinite(proposedMonthlyRate) || proposedMonthlyRate < 0) {
      setModalError(tr("Giá thuê đề xuất phải >= 0.", "Proposed monthly rate must be >= 0."));
      return;
    }
    if (proposalModal.validTo && proposalModal.validTo <= proposalModal.validFrom) {
      setModalError(
        tr(
          "Ngày kết thúc phải lớn hơn ngày bắt đầu hiệu lực.",
          "End date must be later than effective start date."
        )
      );
      return;
    }
    if (trimmedReason.length < MIN_REASON_LENGTH) {
      setModalError(
        tr(
          `Vui lòng nhập đầy đủ lý do đề xuất đổi giá (tối thiểu ${MIN_REASON_LENGTH} ký tự).`,
          `Please provide a detailed justification (at least ${MIN_REASON_LENGTH} characters).`
        )
      );
      return;
    }
    if (trimmedReason.length > MAX_REASON_LENGTH) {
      setModalError(
        tr(
          `Lý do không được vượt quá ${MAX_REASON_LENGTH} ký tự.`,
          `Reason cannot exceed ${MAX_REASON_LENGTH} characters.`
        )
      );
      return;
    }

    setSavingProposal(true);
    try {
      await operationsApi.createRateChangeRequest({
        facilityId: Number(facilityId),
        unitTypeId: Number(proposalModal.unitTypeId),
        ...(proposalModal.targetRateId ? { targetRateId: Number(proposalModal.targetRateId) } : {}),
        proposedMonthlyRate,
        ...(proposedDepositAmount !== undefined ? { proposedDepositAmount } : {}),
        proposedBookingFee,
        validFrom: proposalModal.validFrom,
        validTo: proposalModal.validTo || null,
        reason: trimmedReason,
      });
      setProposalModal(null);
      setActiveTab("requests");
      setNotice(
        tr(
          "Đã gửi đề xuất thay đổi biểu giá thành công. Quản lý vận hành sẽ xem xét và phê duyệt trước khi áp dụng.",
          "Rate change proposal submitted successfully. Business Operations Manager will review and approve before it takes effect."
        )
      );
      loadData();
      setTimeout(() => setNotice(""), 5500);
    } catch (err) {
      setModalError(
        err?.message ||
          tr("Không thể gửi đề xuất thay đổi biểu giá.", "Failed to submit rate change request.")
      );
    } finally {
      setSavingProposal(false);
    }
  }

  async function handleCancelRequest(requestId) {
    setCancellingId(requestId);
    setError("");
    try {
      await operationsApi.cancelRateChangeRequest(requestId, {});
      setNotice(tr("Đã hủy đề xuất thay đổi biểu giá.", "Rate change proposal cancelled."));
      loadData();
      setTimeout(() => setNotice(""), 4000);
    } catch (err) {
      setError(
        err?.message || tr("Không thể hủy đề xuất đổi giá.", "Failed to cancel rate change request.")
      );
    } finally {
      setCancellingId(null);
    }
  }

  const modalCurrentRate = proposalModal
    ? activeRateByUnitType.get(Number(proposalModal.unitTypeId)) || null
    : null;
  const modalProposedNum = Number(proposalModal?.proposedMonthlyRate);
  const modalDelta =
    modalCurrentRate && Number.isFinite(modalProposedNum) && proposalModal?.proposedMonthlyRate !== ""
      ? modalProposedNum - Number(modalCurrentRate.monthlyRate)
      : null;
  const modalDeltaPct =
    modalDelta !== null && Number(modalCurrentRate?.monthlyRate) > 0
      ? Math.round((modalDelta * 10000) / Number(modalCurrentRate.monthlyRate)) / 100
      : null;
  const reasonLen = String(proposalModal?.reason || "").trim().length;

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar flex-wrap gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1>{tr("Bảng giá & Chính sách cơ sở", "Facility Pricing & Policies")}</h1>
            {activeFacility && (
              <span className="reference-pill whitespace-nowrap">
                {activeFacility.code} — {activeFacility.name}
              </span>
            )}
          </div>
          <p className="reference-muted mt-0.5">
            {tr(
              "Theo dõi biểu giá đang áp dụng theo từng loại ô kho và gửi đề xuất điều chỉnh giá kèm lý do đầy đủ cho Quản lý vận hành phê duyệt.",
              "Review active rental rates by unit type and submit justified rate change proposals for Business Operations Manager approval."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions flex-wrap gap-2">
          {(activeTab === "rates" || activeTab === "requests") && facilityId && (
            <button
              type="button"
              onClick={() => openProposalModal(null)}
              className="reference-button-primary whitespace-nowrap"
            >
              <Plus size={15} /> {tr("Đề xuất đổi giá", "Propose Rate Change")}
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={loadData}
            className="reference-refresh"
            title={tr("Làm mới", "Refresh")}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-md bg-emerald-50 dark:bg-emerald-950/50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800"
        >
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

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#D4D7DF] dark:border-zinc-800">
        {[
          ["rates", tr("Biểu giá cơ sở hiện hành", "Active Facility Rates"), Layers, 0],
          ["requests", tr("Đề xuất đổi giá của cơ sở", "Rate Change Proposals"), ClipboardList, pendingCount],
          ["fees", tr("Biểu phí hệ thống (Chỉ đọc)", "System Fee Rules (Read-Only)"), CircleDollarSign, 0],
          ["policies", tr("Chính sách & Giới hạn chuyển kho (Chỉ đọc)", "Policies & Transfer Limits (Read-Only)"), ScrollText, 0],
          ["promotions", tr("Mã giảm giá đang phát hành (Chỉ đọc)", "Active Promotions (Read-Only)"), Tag, promotions.length],
        ].map(([id, label, Icon, badge]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-2 whitespace-nowrap px-4 py-2.5 text-xs font-bold transition border-b-2 -mb-px cursor-pointer ${
              activeTab === id
                ? "border-[#2563EB] text-[#2563EB] dark:border-[#3B82F6] dark:text-[#60A5FA]"
                : "border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            <Icon size={14} />
            <span>{label}</span>
            {badge > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1.5 font-mono text-[10px] font-bold text-white">
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: Active Facility Rates */}
      {activeTab === "rates" && (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-blue-200 dark:border-blue-800/60 bg-blue-50/70 dark:bg-blue-950/30 px-4 py-3 text-xs text-blue-900 dark:text-blue-200">
            <Info size={16} className="text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" />
            <p>
              {tr(
                "Biểu giá thuê theo từng loại ô kho do Quản lý vận hành (Business Operations Manager) ban hành. Nếu cơ sở cần điều chỉnh giá theo tình hình thực tế, vui lòng nhấn “Đề xuất đổi giá” và cung cấp lý do đầy đủ để Quản lý vận hành phê duyệt trước khi áp dụng.",
                "Rental rates per unit type are governed by Business Operations Manager. To adjust rates for local conditions, click “Propose Rate Change” with a detailed justification for Operations approval before it takes effect."
              )}
            </p>
          </div>

          <section className="reference-card reference-table-card">
            <div className="reference-card-heading flex-wrap gap-2">
              <div>
                <h2>{tr("Biểu giá đang áp dụng tại cơ sở", "Active Facility Rates")}</h2>
                <p className="reference-muted">
                  {tr(
                    "Đơn giá thuê tháng, tiền cọc và phí đặt chỗ cho từng loại ô kho tại cơ sở phụ trách.",
                    "Monthly rent, security deposit, and booking fee per unit type at this facility."
                  )}
                </p>
              </div>
              <span className="reference-pill whitespace-nowrap font-mono tabular-nums">
                {rates.length} {tr("biểu giá", "rates")}
              </span>
            </div>

            <div className="reference-table-scroll overflow-x-auto">
              <table className="reference-table reference-table-compact w-full">
                <thead>
                  <tr>
                    <th>{tr("Loại kho", "Unit Type")}</th>
                    <th className="whitespace-nowrap">{tr("Giá / tháng", "Monthly")}</th>
                    <th className="whitespace-nowrap">{tr("Tiền cọc", "Deposit")}</th>
                    <th className="whitespace-nowrap">{tr("Phí đặt chỗ", "Booking Fee")}</th>
                    <th className="whitespace-nowrap">{tr("Hiệu lực", "Validity")}</th>
                    <th className="whitespace-nowrap">{tr("Đề xuất", "Proposal")}</th>
                    <th className="text-right whitespace-nowrap">{tr("Thao tác", "Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr("Đang tải biểu giá cơ sở...", "Loading facility rates...")}
                      </td>
                    </tr>
                  ) : rates.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr(
                          "Cơ sở chưa có biểu giá nào. Nhấn “Đề xuất đổi giá” để gửi đề xuất thiết lập biểu giá mới.",
                          "No rates configured for this facility yet. Click “Propose Rate Change” to request a new rate."
                        )}
                      </td>
                    </tr>
                  ) : (
                    rates.map((rate) => {
                      const pendingReq = pendingRequestsByUnitType.get(rate.unitTypeId);
                      return (
                        <tr key={rate.id}>
                          <td className="reference-cell-wrap min-w-[160px] max-w-[215px] font-semibold text-zinc-950 dark:text-zinc-100">
                            {rate.unitTypeName}
                          </td>
                          <td className="font-mono tabular-nums font-bold text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap">
                            {moneyFmt.format(rate.monthlyRate)}
                          </td>
                          <td className="font-mono tabular-nums whitespace-nowrap">
                            {moneyFmt.format(rate.depositAmount)}
                          </td>
                          <td className="font-mono tabular-nums whitespace-nowrap">
                            {moneyFmt.format(rate.bookingFee)}
                          </td>
                          <td className="font-mono tabular-nums text-[11px] text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                            {rate.validFrom} → {rate.validTo || "∞"}
                          </td>
                          <td>
                            {pendingReq ? (
                              <button
                                type="button"
                                onClick={() => setActiveTab("requests")}
                                className="inline-flex items-center gap-1 rounded-sm border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300 cursor-pointer whitespace-nowrap"
                              >
                                <Clock size={12} />
                                {tr("Chờ duyệt:", "Pending:")} {moneyFmt.format(pendingReq.proposedMonthlyRate)}
                              </button>
                            ) : (
                              <span className="text-xs text-zinc-400">—</span>
                            )}
                          </td>
                          <td className="text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={Boolean(pendingReq)}
                              title={
                                pendingReq
                                  ? tr(
                                      "Đang có đề xuất chờ duyệt cho loại kho này. Vui lòng chờ duyệt hoặc hủy đề xuất cũ.",
                                      "A pending proposal already exists for this unit type."
                                    )
                                  : undefined
                              }
                              onClick={() => openProposalModal(rate)}
                              className="reference-button-secondary whitespace-nowrap !py-1 !px-2.5 !text-[11px] disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {tr("Đề xuất đổi giá", "Propose Change")}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Rate Change Proposals History */}
      {activeTab === "requests" && (
        <section className="reference-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
            <div>
              <h2 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-white">
                {tr("Lịch sử đề xuất điều chỉnh biểu giá", "Rate Change Proposal History")}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {tr(
                  "Theo dõi trạng thái xét duyệt từ Quản lý vận hành. Bạn có thể hủy đề xuất khi còn ở trạng thái Chờ duyệt.",
                  "Track review status from Business Operations Manager. Pending proposals may be cancelled before review."
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                ["", tr("Tất cả", "All")],
                ["pending", tr("Chờ duyệt", "Pending")],
                ["approved", tr("Đã duyệt", "Approved")],
                ["rejected", tr("Bị từ chối", "Rejected")],
                ["cancelled", tr("Đã hủy", "Cancelled")],
              ].map(([st, label]) => (
                <button
                  key={st || "all"}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    statusFilter === st
                      ? "border-[#2563EB] bg-[#2563EB] text-white"
                      : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-600 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {tr("Đang tải danh sách đề xuất...", "Loading proposals...")}
            </p>
          ) : filteredRequests.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {tr(
                  "Chưa có đề xuất điều chỉnh biểu giá nào khớp bộ lọc.",
                  "No rate change proposals match the selected filter."
                )}
              </p>
              <button
                type="button"
                onClick={() => openProposalModal(null)}
                className="reference-button-primary !text-xs"
              >
                <Plus size={14} /> {tr("Tạo đề xuất đổi giá đầu tiên", "Create First Proposal")}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRequests.map((req) => {
                const stMeta = getStatusMeta(req.status, tr);
                const isPending = String(req.status).toLowerCase() === "pending";
                const delta = req.monthlyRateDelta;
                const deltaPct = req.monthlyRateDeltaPercent;
                return (
                  <article
                    key={req.id}
                    className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#FAFBFD] dark:bg-[#18181B] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-zinc-500 dark:text-zinc-400">
                            #{req.id}
                          </span>
                          <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                            {req.unitTypeName}
                          </h3>
                          <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                            ({req.unitTypeCode})
                          </span>
                          <span
                            className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${stMeta.badgeClass}`}
                          >
                            {stMeta.label}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                          {tr("Gửi bởi", "Submitted by")} <strong>{req.requestedByName}</strong> •{" "}
                          {formatDateTime(req.createdAt, isVi)} • {tr("Hiệu lực:", "Effective:")}{" "}
                          <span className="font-mono">
                            {req.validFrom} → {req.validTo || "∞"}
                          </span>
                        </p>
                      </div>

                      {isPending && (
                        <button
                          type="button"
                          disabled={cancellingId === req.id}
                          onClick={() => handleCancelRequest(req.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#121216] px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer whitespace-nowrap disabled:opacity-50"
                        >
                          <XCircle size={13} />
                          {cancellingId === req.id
                            ? tr("Đang hủy...", "Cancelling...")
                            : tr("Hủy đề xuất", "Cancel Proposal")}
                        </button>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3 rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-white dark:bg-[#121216] p-3 text-xs">
                      <div>
                        <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                          {tr("Giá thuê / tháng", "Monthly Rate")}
                        </span>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono tabular-nums">
                          <span className="text-zinc-500 dark:text-zinc-400 line-through">
                            {req.currentMonthlyRate != null
                              ? moneyFmt.format(req.currentMonthlyRate)
                              : tr("Chưa có", "None")}
                          </span>
                          <ArrowRight size={13} className="text-zinc-400" />
                          <strong className="text-[#2563EB] dark:text-[#60A5FA] font-bold">
                            {moneyFmt.format(req.proposedMonthlyRate)}
                          </strong>
                          {delta != null && delta !== 0 && (
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                delta > 0
                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                  : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              }`}
                            >
                              {delta > 0 ? "+" : ""}
                              {moneyFmt.format(delta)}
                              {deltaPct != null ? ` (${delta > 0 ? "+" : ""}${deltaPct}%)` : ""}
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                          {tr("Tiền cọc đề xuất", "Proposed Deposit")}
                        </span>
                        <strong className="mt-1 block font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                          {moneyFmt.format(req.proposedDepositAmount)}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                          {tr("Phí đặt chỗ đề xuất", "Proposed Booking Fee")}
                        </span>
                        <strong className="mt-1 block font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                          {moneyFmt.format(req.proposedBookingFee)}
                        </strong>
                      </div>
                    </div>

                    <div className="rounded-md bg-white dark:bg-[#121216] border border-[#E4E6EC] dark:border-zinc-800 px-3.5 py-2.5 text-xs">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1">
                        {tr("Lý do đề xuất đổi giá", "Justification")}
                      </span>
                      <p className="text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap leading-relaxed">
                        {req.reason}
                      </p>
                    </div>

                    {(req.reviewedByName || req.reviewNote) && (
                      <div
                        className={`rounded-md border px-3.5 py-2.5 text-xs ${
                          String(req.status).toLowerCase() === "rejected"
                            ? "border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200"
                            : "border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200"
                        }`}
                      >
                        <div className="font-semibold">
                          {tr("Phản hồi xét duyệt", "Review Decision")}
                          {req.reviewedByName ? ` — ${req.reviewedByName}` : ""}
                          {req.reviewedAt ? ` (${formatDateTime(req.reviewedAt, isVi)})` : ""}
                        </div>
                        {req.reviewNote && <p className="mt-1 whitespace-pre-wrap">{req.reviewNote}</p>}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: System Fee Rules (Read-Only) */}
      {activeTab === "fees" && (
        <section className="reference-card reference-table-card">
          <div className="reference-card-heading flex-wrap gap-2">
            <div>
              <h2>
                {tr(
                  "Biểu phí Hệ thống (Chỉ đọc — Tra cứu tư vấn khách hàng)",
                  "System Fee Rules (Read-Only — Customer Reference)"
                )}
              </h2>
              <p className="reference-muted">
                {tr(
                  "Biểu phí chuyển cơ sở, vệ sinh kho cũ, quá hạn, hư hỏng do Business Operations Manager quản lý.",
                  "Transfer, cleaning, overdue, and damage fees managed by Business Operations Manager."
                )}
              </p>
            </div>
            <span className="reference-pill whitespace-nowrap font-mono tabular-nums">
              {fees.length} {tr("quy tắc", "rules")}
            </span>
          </div>

          <div className="reference-table-scroll overflow-x-auto">
            <table className="reference-table">
              <thead>
                <tr>
                  <th>{tr("Mã phí", "Fee Code")}</th>
                  <th>{tr("Loại phí", "Fee Type")}</th>
                  <th>{tr("Phạm vi", "Scope")}</th>
                  <th>{tr("Cách tính", "Calculation")}</th>
                  <th>{tr("Giá trị", "Amount / Rate")}</th>
                  <th>{tr("Hiệu lực", "Validity")}</th>
                  <th>{tr("Trạng thái", "Status")}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      {tr("Đang tải biểu phí...", "Loading fee rules...")}
                    </td>
                  </tr>
                ) : fees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      {tr("Chưa có biểu phí nào.", "No fee rules configured yet.")}
                    </td>
                  </tr>
                ) : (
                  fees.map((fee) => (
                    <tr key={fee.id}>
                      <td className="font-mono text-xs font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                        {fee.code}
                      </td>
                      <td>
                        <span className="reference-pill whitespace-nowrap !py-0.5 !px-2 !text-[10px] font-mono">
                          {fee.feeType}
                        </span>
                      </td>
                      <td className="text-xs text-zinc-600 dark:text-zinc-400">
                        {fee.facilityName || tr("Toàn hệ thống", "System-wide")}
                      </td>
                      <td className="font-mono text-xs">{fee.calculationMethod}</td>
                      <td className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                        {fee.calculationMethod === "percentage"
                          ? `${fee.ratePercent ?? 0}%`
                          : moneyFmt.format(fee.amount ?? 0)}
                      </td>
                      <td className="font-mono tabular-nums text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        {fee.validFrom} → {fee.validTo || "∞"}
                      </td>
                      <td>
                        <span className={`reference-status whitespace-nowrap ${fee.isActive ? "active" : "inactive"}`}>
                          {fee.isActive ? tr("Đang áp dụng", "Active") : tr("Ngừng áp dụng", "Inactive")}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 4: Policies & Transfer Limits (Read-Only) */}
      {activeTab === "policies" && (
        <div className="space-y-5">
          {transferLimits && (
            <section className="reference-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ArrowLeftRight size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
                  <h2 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-white">
                    {tr("Giới hạn Chuyển đổi kho hiện hành (Chỉ đọc)", "Active Unit Transfer Limits (Read-Only)")}
                  </h2>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 p-3">
                  <span className="text-zinc-500 dark:text-zinc-400 block">
                    {tr("Chuyển kho tối đa / HĐ", "Max Transfers / Agreement")}
                  </span>
                  <strong className="font-mono tabular-nums text-lg font-bold text-zinc-950 dark:text-white">
                    {transferLimits.maxTransfersPerAgreement} {tr("lần", "times")}
                  </strong>
                </div>
                <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 p-3">
                  <span className="text-zinc-500 dark:text-zinc-400 block">
                    {tr("Đổi lịch tối đa", "Max Reschedules")}
                  </span>
                  <strong className="font-mono tabular-nums text-lg font-bold text-zinc-950 dark:text-white">
                    {transferLimits.maxTransferReschedules} {tr("lần", "times")}
                  </strong>
                </div>
                <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 p-3">
                  <span className="text-zinc-500 dark:text-zinc-400 block">
                    {tr("Ngày trung chuyển tối đa", "Max Transit Window")}
                  </span>
                  <strong className="font-mono tabular-nums text-lg font-bold text-zinc-950 dark:text-white">
                    {transferLimits.maxTransferTransitDays} {tr("ngày", "days")}
                  </strong>
                </div>
                <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 p-3">
                  <span className="text-zinc-500 dark:text-zinc-400 block">
                    {tr("Hạn đổi lịch trước", "Reschedule Cutoff")}
                  </span>
                  <strong className="font-mono tabular-nums text-lg font-bold text-zinc-950 dark:text-white">
                    {transferLimits.transferRescheduleCutoffHours} {tr("giờ", "hours")}
                  </strong>
                </div>
              </div>
            </section>
          )}

          <section className="reference-card reference-table-card">
            <div className="reference-card-heading flex-wrap gap-2">
              <h2>{tr("Chính sách Thuê kho đang áp dụng (Chỉ đọc)", "Active Storage Policies (Read-Only)")}</h2>
              <span className="reference-pill whitespace-nowrap font-mono tabular-nums">
                {policies.length} {tr("phiên bản", "versions")}
              </span>
            </div>
            <div className="reference-table-scroll overflow-x-auto">
              <table className="reference-table">
                <thead>
                  <tr>
                    <th>{tr("Loại chính sách", "Policy Type")}</th>
                    <th>{tr("Phiên bản", "Version")}</th>
                    <th>{tr("Hiệu lực", "Validity")}</th>
                    <th>{tr("Nội dung quy định", "Policy Rules")}</th>
                  </tr>
                </thead>
                <tbody>
                  {policies.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr("Chưa có chính sách nào.", "No policies configured yet.")}
                      </td>
                    </tr>
                  ) : (
                    policies.map((p) => {
                      const entries = parsePolicyContentEntries(p.content, isVi);
                      return (
                        <tr key={p.id}>
                          <td>
                            <span className="reference-pill whitespace-nowrap !py-0.5 !px-2.5 !text-xs font-semibold">
                              {formatPolicyTypeLabel(p.policyType, isVi)}
                            </span>
                          </td>
                          <td className="font-mono font-bold text-zinc-950 dark:text-zinc-100">{p.version}</td>
                          <td className="font-mono tabular-nums text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                            {p.validFrom} → {p.validTo || tr("Không giới hạn", "No end date")}
                          </td>
                          <td>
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
                              <pre className="max-w-lg overflow-x-auto rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 px-2.5 py-1.5 font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
                                {p.content}
                              </pre>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: Active Promotions (Read-Only) */}
      {activeTab === "promotions" && (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200">
            <Tag size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <p>
              {tr(
                "Danh sách các chương trình khuyến mãi do Quản lý Vận hành phát hành. Quản lý cơ sở và nhân viên tham khảo mã, hạn mức và điều kiện để tư vấn hỗ trợ khách thuê và gia hạn kho.",
                "Active promotional campaigns published by Business Operations. Use this reference to assist customers during booking and renewal."
              )}
            </p>
          </div>

          <section className="reference-card !p-0 overflow-hidden !border-[#D4D7DF] dark:!border-zinc-800 !bg-white dark:!bg-[#121216]">
            <div className="overflow-x-auto">
              <table className="reference-table w-full text-left">
                <thead>
                  <tr>
                    <th>{tr("Mã khuyến mãi", "Promo Code")}</th>
                    <th>{tr("Tên chương trình", "Campaign Name")}</th>
                    <th>{tr("Mức ưu đãi", "Discount")}</th>
                    <th>{tr("Hiệu lực", "Validity")}</th>
                    <th>{tr("Lượt còn lại", "Remaining")}</th>
                    <th>{tr("Điều kiện áp dụng", "Rules")}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-xs text-zinc-500">
                        {tr("Đang tải...", "Loading...")}
                      </td>
                    </tr>
                  ) : promotions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-xs text-zinc-500">
                        {tr("Hiện chưa có chương trình khuyến mãi nào đang phát hành.", "No active promotions found.")}
                      </td>
                    </tr>
                  ) : (
                    promotions.map((promo) => (
                      <tr key={promo.promotionId ?? promo.code}>
                        <td>
                          <span className="inline-flex items-center rounded-sm border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 font-mono text-xs font-black tracking-wider text-emerald-800 dark:text-emerald-300">
                            {promo.code}
                          </span>
                        </td>
                        <td>
                          <div className="font-semibold text-zinc-950 dark:text-zinc-100">{promo.name}</div>
                          {promo.description && (
                            <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                              {promo.description}
                            </div>
                          )}
                        </td>
                        <td className="font-mono text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA] whitespace-nowrap">
                          {formatVoucherDiscountSummary(promo, isVi)}
                        </td>
                        <td className="font-mono tabular-nums text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          {formatDateTime(promo.validFrom, isVi)} → {formatDateTime(promo.validTo, isVi)}
                        </td>
                        <td className="font-mono tabular-nums text-xs text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                          {promo.usageLimit != null
                            ? `${Math.max(0, promo.remainingUses ?? 0)} / ${promo.usageLimit}`
                            : tr("Không giới hạn", "Unlimited")}
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            {Array.isArray(promo.rules) && promo.rules.length > 0 ? (
                              promo.rules.map((r, idx) => (
                                <span
                                  key={`${promo.code}-r-${idx}`}
                                  className="inline-flex items-center rounded-xs border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-1.5 py-0.5 text-[10px] font-medium text-zinc-700 dark:text-zinc-300"
                                >
                                  {r.displayLabel || `${r.ruleType}: ${r.ruleValue}`}
                                </span>
                              ))
                            ) : (
                              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                {tr("Áp dụng toàn hệ thống", "System-wide")}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Modal: Submit Rate Change Proposal */}
      {proposalModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          onWheel={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex items-center justify-between border-b border-[#E4E6EC] dark:border-zinc-800 px-6 py-4 shrink-0">
              <div>
                <h3 className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
                  {tr("Gửi đề xuất thay đổi biểu giá", "Submit Rate Change Proposal")}
                </h3>
                <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                  {activeFacility?.code} — {activeFacility?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProposalModal(null)}
                className="rounded-md p-1 text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSubmitProposal}
              className="flex-1 overflow-y-auto overscroll-contain p-6 space-y-3.5"
            >
              {modalError && (
                <div role="alert" className="reference-error">
                  <AlertTriangle size={18} className="shrink-0" />
                  <p>{modalError}</p>
                </div>
              )}

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {tr("Loại kho *", "Unit Type *")}
                </span>
                <SelectDropdown
                  required
                  value={proposalModal.unitTypeId}
                  onChange={(e) => {
                    const nextUtId = e.target.value;
                    const matched = activeRateByUnitType.get(Number(nextUtId)) || null;
                    setProposalModal((prev) => ({
                      ...prev,
                      unitTypeId: nextUtId,
                      targetRateId: matched?.id || null,
                      proposedMonthlyRate: matched ? String(matched.monthlyRate) : prev.proposedMonthlyRate,
                      proposedDepositAmount: matched ? String(matched.depositAmount) : prev.proposedDepositAmount,
                      proposedBookingFee: matched ? String(matched.bookingFee) : prev.proposedBookingFee,
                    }));
                  }}
                  className="reference-select"
                >
                  {unitTypes.map((ut) => (
                    <option key={ut.id} value={ut.id}>
                      {ut.code} — {ut.name}
                    </option>
                  ))}
                </SelectDropdown>
              </label>

              {modalCurrentRate ? (
                <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 px-3.5 py-2.5 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {tr("Giá hiện hành:", "Current active rate:")}
                    </span>
                    <strong className="font-mono tabular-nums text-zinc-950 dark:text-white">
                      {moneyFmt.format(modalCurrentRate.monthlyRate)} / {tr("tháng", "mo")}
                    </strong>
                  </div>
                  {modalDelta !== null && modalDelta !== 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-zinc-500 dark:text-zinc-400">
                        {tr("Chênh lệch đề xuất:", "Proposed change:")}
                      </span>
                      <span
                        className={`font-mono tabular-nums font-bold ${
                          modalDelta > 0
                            ? "text-amber-700 dark:text-amber-400"
                            : "text-emerald-700 dark:text-emerald-400"
                        }`}
                      >
                        {modalDelta > 0 ? "+" : ""}
                        {moneyFmt.format(modalDelta)}
                        {modalDeltaPct !== null ? ` (${modalDelta > 0 ? "+" : ""}${modalDeltaPct}%)` : ""}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-md bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60 px-3.5 py-2 text-xs text-blue-900 dark:text-blue-200">
                  {tr(
                    "Loại kho này chưa có biểu giá tại cơ sở. Đề xuất của bạn sẽ tạo biểu giá mới sau khi Quản lý vận hành duyệt.",
                    "This unit type has no rate at this facility yet. Approval will publish a new rate."
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {tr("Giá tháng đề xuất *", "Proposed Rate *")}
                  </span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={proposalModal.proposedMonthlyRate}
                    onChange={(e) =>
                      setProposalModal({ ...proposalModal, proposedMonthlyRate: e.target.value })
                    }
                    className="reference-input font-mono tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {tr("Tiền cọc", "Deposit")}
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={proposalModal.proposedDepositAmount}
                    onChange={(e) =>
                      setProposalModal({ ...proposalModal, proposedDepositAmount: e.target.value })
                    }
                    className="reference-input font-mono tabular-nums"
                    placeholder={tr("= Giá tháng", "= Monthly rate")}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {tr("Phí đặt chỗ", "Booking Fee")}
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={proposalModal.proposedBookingFee}
                    onChange={(e) =>
                      setProposalModal({ ...proposalModal, proposedBookingFee: e.target.value })
                    }
                    className="reference-input font-mono tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {tr("Áp dụng từ ngày *", "Effective From *")}
                  </span>
                  <input
                    type="date"
                    required
                    value={proposalModal.validFrom}
                    onChange={(e) => setProposalModal({ ...proposalModal, validFrom: e.target.value })}
                    className="reference-input font-mono tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {tr("Đến ngày (tùy chọn)", "Valid To (optional)")}
                  </span>
                  <input
                    type="date"
                    value={proposalModal.validTo}
                    onChange={(e) => setProposalModal({ ...proposalModal, validTo: e.target.value })}
                    className="reference-input font-mono tabular-nums"
                  />
                </label>
              </div>

              <label className="block">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {tr("Lý do đề xuất đổi giá *", "Detailed Justification *")}
                  </span>
                  <span
                    className={`font-mono text-[11px] ${
                      reasonLen < MIN_REASON_LENGTH
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {reasonLen}/{MAX_REASON_LENGTH}
                  </span>
                </div>
                <textarea
                  rows={4}
                  required
                  minLength={MIN_REASON_LENGTH}
                  maxLength={MAX_REASON_LENGTH}
                  value={proposalModal.reason}
                  onChange={(e) => setProposalModal({ ...proposalModal, reason: e.target.value })}
                  className="reference-input w-full resize-y"
                  placeholder={tr(
                    "Trình bày đầy đủ căn cứ: biến động giá thuê mặt bằng, chi phí điện/bảo trì, tỷ lệ lấp đầy hiện tại, giá đối thủ khu vực...",
                    "Provide full justification: facility rent/utility costs, current occupancy rate, local competitor pricing..."
                  )}
                />
                <span className="mt-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                  {tr(
                    `Tối thiểu ${MIN_REASON_LENGTH} ký tự. Giá mới chỉ có hiệu lực sau khi Quản lý vận hành phê duyệt.`,
                    `Minimum ${MIN_REASON_LENGTH} characters. New rate takes effect only after Operations approval.`
                  )}
                </span>
              </label>

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setProposalModal(null)}
                  className="reference-button-secondary whitespace-nowrap"
                >
                  {tr("Hủy", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={savingProposal || reasonLen < MIN_REASON_LENGTH}
                  className="reference-button-primary whitespace-nowrap disabled:opacity-50"
                >
                  <Send size={14} />
                  {savingProposal
                    ? tr("Đang gửi...", "Submitting...")
                    : tr("Gửi đề xuất chờ duyệt", "Submit for Approval")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
