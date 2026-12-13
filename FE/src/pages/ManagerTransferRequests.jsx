import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import {
  Bell,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  User,
  Phone,
  FileText,
  Search,
  XCircle,
  ShieldCheck,
  Ticket,
  ReceiptText,
} from "lucide-react";
import managerService from "../api/managerCoreService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { DECISION_STATUS } from "../constants/managerConstants";
import { formatStatusToEnglish } from "../lib/utils";

const moneyFmt = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

function formatDate(value, isVi = true) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(isVi ? "vi-VN" : "en-US");
}

function formatDateTime(value, isVi = true) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(isVi ? "vi-VN" : "en-US", { dateStyle: "short", timeStyle: "short" });
}

function getTransferStatusLabel(status, isVi = true) {
  const s = String(status || "").toLowerCase();
  const map = {
    pending: isVi ? "Chờ duyệt" : "Pending",
    pending_payment: isVi ? "Chờ thanh toán" : "Pending Payment",
    paid: isVi ? "Đã thanh toán" : "Paid",
    approved: isVi ? "Đã duyệt" : "Approved",
    scheduled: isVi ? "Đã lên lịch" : "Scheduled",
    completed: isVi ? "Hoàn tất" : "Completed",
    rejected: isVi ? "Đã từ chối" : "Rejected",
    cancelled: isVi ? "Đã hủy" : "Cancelled",
  };
  return map[s] || formatStatusToEnglish(status);
}

function playNotificationChime() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore audio permission limitations
  }
}

const STATUS_BADGE = {
  [DECISION_STATUS.PENDING]: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
  pending_payment: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
  paid: "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800",
  [DECISION_STATUS.APPROVED]: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
  [DECISION_STATUS.REJECTED]: "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800",
};

export default function ManagerTransferRequests() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { facilityId, loading: facilityLoading, refreshTransferRequests: refreshContextTransfers } = useManagerFacility();
  const [requests, setRequests] = useState([]);
  const [facilityUnitIds, setFacilityUnitIds] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [decidingId, setDecidingId] = useState(null);
  const [decisionDrafts, setDecisionDrafts] = useState({});
  const [filterTab, setFilterTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [lastUpdated, setLastUpdated] = useState(new Date());

  // Toast notification for incoming new requests
  const [incomingAlert, setIncomingAlert] = useState(null);
  const previousPendingIdsRef = useRef(new Set());
  const isInitialLoadRef = useRef(true);

  // Load units of the active facility to distinguish Source Manager vs Destination Manager (1-side approval rule)
  useEffect(() => {
    if (!facilityId) {
      setFacilityUnitIds(null);
      return undefined;
    }
    let active = true;
    managerService
      .getUnits(facilityId)
      .then((units) => {
        if (!active) return;
        const list = Array.isArray(units) ? units : Array.isArray(units?.items) ? units.items : [];
        setFacilityUnitIds(new Set(list.map((u) => Number(u.id))));
      })
      .catch(() => {
        if (active) setFacilityUnitIds(null);
      });
    return () => {
      active = false;
    };
  }, [facilityId]);

  const loadRequests = useCallback(async (silent = false) => {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    if (!silent) setRefreshing(true);
    setError("");
    try {
      const data = await managerService.getTransferRequests(facilityId);
      const list = Array.isArray(data) ? data : [];
      setRequests(list);
      setLastUpdated(new Date());

      const currentPending = list.filter((r) => {
        const s = (r.status || "").toLowerCase();
        return s === "pending" || s === "pending_payment" || s === "paid";
      });

      if (!isInitialLoadRef.current) {
        const prevSet = previousPendingIdsRef.current;
        const brandNew = currentPending.find((r) => !prevSet.has(r.id));
        if (brandNew) {
          setIncomingAlert(brandNew);
          playNotificationChime();
          setTimeout(() => setIncomingAlert(null), 8000);
        }
      }

      previousPendingIdsRef.current = new Set(currentPending.map((r) => r.id));
      isInitialLoadRef.current = false;
    } catch (err) {
      if (!silent) setError(err?.message || tr("Không thể tải danh sách yêu cầu chuyển kho.", "Unable to load transfer requests."));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [facilityId, facilityLoading, isVi]);

  useEffect(() => {
    if (!facilityLoading && !facilityId) {
      setLoading(false);
    } else if (facilityId) {
      loadRequests(false);
    }
  }, [facilityId, facilityLoading, loadRequests]);

  useEffect(() => {
    if (!facilityId) return undefined;
    const interval = setInterval(() => {
      loadRequests(true);
    }, 10000);
    return () => clearInterval(interval);
  }, [facilityId, loadRequests]);

  function updateDraft(id, field, value) {
    setDecisionDrafts((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
  }

  async function decide(request, decision) {
    const draft = decisionDrafts[request.id] || {};
    const notes = (draft.reviewNotes || "").trim();

    if (decision === DECISION_STATUS.REJECTED && !notes) {
      setError(
        tr(
          "Vui lòng nhập lý do từ chối vào ô Ghi chú duyệt / phản hồi trước khi từ chối yêu cầu.",
          "Please enter a rejection reason in the Review Notes field before rejecting this request."
        )
      );
      return;
    }

    const totalPaid = Number(request.totalPaidAmount || 0);
    if (decision === DECISION_STATUS.APPROVED && totalPaid > 0 && !request.customerAcceptedAt) {
      setError(
        tr(
          "Không thể phê duyệt: khách hàng chưa xác nhận đồng thuận báo giá phí chuyển kho.",
          "Cannot approve: the customer has not accepted the transfer fee quote yet."
        )
      );
      return;
    }

    setDecidingId(request.id);
    setError("");
    try {
      await managerService.decideTransferRequest(request.id, {
        decision,
        targetUnitId:
          decision === DECISION_STATUS.APPROVED && draft.targetUnitId
            ? Number(draft.targetUnitId)
            : undefined,
        reviewNotes: notes || undefined,
      });
      setNotice(
        decision === DECISION_STATUS.APPROVED
          ? tr(
              "Đã phê duyệt yêu cầu chuyển kho thành công (đã giữ chỗ ô kho đích & tạo hóa đơn tách dòng).",
              "Transfer request approved (target unit reserved & itemized invoice generated)."
            )
          : tr("Đã từ chối yêu cầu chuyển kho.", "Transfer request rejected.")
      );
      setTimeout(() => setNotice(""), 4500);
      await loadRequests(false);
      if (refreshContextTransfers) refreshContextTransfers();
    } catch (err) {
      setError(err?.message || tr("Không thể xử lý yêu cầu chuyển kho.", "Unable to process transfer request."));
    } finally {
      setDecidingId(null);
    }
  }

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    requests.forEach((r) => {
      const s = (r.status || "").toLowerCase();
      if (s === "pending" || s === "pending_payment" || s === "paid") pending++;
      else if (s === "approved" || s === "scheduled" || s === "completed") approved++;
      else if (s === "rejected" || s === "cancelled") rejected++;
    });
    return { all: requests.length, pending, approved, rejected };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      const s = (r.status || "").toLowerCase();
      const isPending = s === "pending" || s === "pending_payment" || s === "paid";
      const isApproved = s === "approved" || s === "scheduled" || s === "completed";
      const isRejected = s === "rejected" || s === "cancelled";

      if (filterTab === "pending" && !isPending) return false;
      if (filterTab === "approved" && !isApproved) return false;
      if (filterTab === "rejected" && !isRejected) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          (r.customerName || "").toLowerCase().includes(q) ||
          (r.customerPhone || "").toLowerCase().includes(q) ||
          (r.agreementNo || "").toLowerCase().includes(q) ||
          (r.fromUnitCode || "").toLowerCase().includes(q) ||
          (r.toUnitCode || "").toLowerCase().includes(q) ||
          (r.supportTicketNo || "").toLowerCase().includes(q) ||
          (r.requestedUnitTypeName || "").toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [requests, filterTab, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Floating Real-time Notification Toast */}
      {incomingAlert && (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm rounded-lg border border-amber-400 dark:border-amber-700 bg-white dark:bg-[#121216] p-4 shadow-2xl">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-amber-500 text-white">
              <Bell size={18} />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-extrabold text-amber-950 dark:text-amber-300 text-xs">{tr("YÊU CẦU CHUYỂN KHO MỚI!", "NEW TRANSFER REQUEST!")}</span>
                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold">{t("common.just_now", tr("Vừa xong", "Just now"))}</span>
              </div>
              <p className="mt-1 text-xs font-bold text-zinc-900 dark:text-zinc-100">
                {incomingAlert.customerName || tr(`Khách hàng #${incomingAlert.customerId}`, `Customer #${incomingAlert.customerId}`)}
              </p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                {tr("HĐ", "Agmt")} <span className="font-mono font-semibold">{incomingAlert.agreementNo}</span>: {tr("Kho", "Unit")}{" "}
                <span className="font-mono font-bold text-[#2563EB] dark:text-[#3B82F6]">{incomingAlert.fromUnitCode}</span> ➔{" "}
                {incomingAlert.requestedUnitTypeName}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIncomingAlert(null)}
              className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 text-xs font-bold p-1 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-100 tracking-tight">
            {t("manager.transfer_requests", tr("Yêu cầu chuyển kho", "Transfer Requests"))}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {tr(
              "Phê duyệt 1 phía bởi Facility Manager cơ sở nguồn sau khi khách hàng đồng thuận báo giá phí chuyển kho.",
              "Single-side approval by the source Facility Manager once the customer accepts the transfer fee quote."
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400">
            {tr("Tự động làm mới mỗi 10s", "Auto-refresh every 10s")} · {lastUpdated.toLocaleTimeString(isVi ? "vi-VN" : "en-US")}
          </span>
          <button
            type="button"
            onClick={() => loadRequests(false)}
            disabled={refreshing}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={refreshing ? "animate-spin text-[#2563EB] dark:text-[#3B82F6]" : ""} />
            <span>{refreshing ? tr("Đang tải...", "Loading...") : tr("Làm mới", "Refresh")}</span>
          </button>
        </div>
      </div>

      {/* Prominent High-Visibility Notification Banner */}
      {counts.pending > 0 && (
        <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-amber-500 text-white">
              <Bell size={20} />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm font-extrabold text-amber-950 dark:text-amber-200">
                  {isVi
                    ? `Có ${counts.pending} yêu cầu chuyển kho đang chờ xử lý!`
                    : `${counts.pending} transfer request${counts.pending > 1 ? "s" : ""} awaiting action!`}
                </h2>
                <span className="whitespace-nowrap rounded-sm border border-amber-300 dark:border-amber-700 bg-amber-100 dark:bg-amber-900/60 px-2 py-0.5 text-[10px] font-black text-amber-900 dark:text-amber-200 uppercase">
                  {t("manager.action_required", tr("Cần xử lý", "Action Required"))}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-300">
                {tr(
                  "Kiểm tra snapshot phí & trạng thái khách hàng đã đồng thuận phí trước khi duyệt.",
                  "Verify the fee snapshot and customer fee consent before approving."
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFilterTab("pending")}
            className="whitespace-nowrap rounded-md bg-[#18181B] hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3.5 py-1.5 text-xs font-bold text-white transition cursor-pointer"
          >
            {isVi ? `Xem ${counts.pending} yêu cầu chờ duyệt` : `View ${counts.pending} pending`} &rarr;
          </button>
        </div>
      )}

      {/* Action feedback notices */}
      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200">
          <AlertTriangle size={16} className="text-rose-600 dark:text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            ["all", `${tr("Tất cả", "All")} (${counts.all})`],
            ["pending", `${t("status.pending", tr("Chờ duyệt", "Pending"))} (${counts.pending})`],
            ["approved", `${tr("Đã duyệt", "Approved")} (${counts.approved})`],
            ["rejected", `${tr("Đã từ chối", "Rejected")} (${counts.rejected})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterTab(id)}
              className={`whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                filterTab === id
                  ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                  : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-zinc-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px]">
          <Search size={14} className="absolute left-3 top-2.5 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr("Tìm theo tên, HĐ, ticket, mã kho...", "Search by name, agreement, ticket, unit...")}
            className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] pl-8 pr-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
          />
        </div>
      </div>

      {/* Requests List */}
      <div className="grid grid-cols-1 gap-3.5">
        {loading ? (
          <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center text-xs text-zinc-400 dark:text-zinc-500">
            <RefreshCw size={24} className="mx-auto mb-2 animate-spin text-[#2563EB] dark:text-[#3B82F6] opacity-70" />
            <span>{t("manager.transfer_loading", "Đang tải yêu cầu chuyển kho...")}</span>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center text-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-400 mb-3 border border-[#E4E6EC] dark:border-zinc-800">
              <FileText size={24} />
            </div>
            <p className="font-display font-bold text-zinc-700 dark:text-zinc-300 text-sm">
              {t("manager.transfer_no_data", "Không có yêu cầu chuyển kho nào.")}
            </p>
          </div>
        ) : (
          filteredRequests.map((request) => {
            const draft = decisionDrafts[request.id] || {};
            const statusKey = (request.status || "").toLowerCase();
            const isPending = statusKey === "pending";
            const isInProgress = statusKey === "pending" || statusKey === "pending_payment" || statusKey === "paid";

            const totalPaid = Number(request.totalPaidAmount || 0);
            const hasCustomerConsent = Boolean(request.customerAcceptedAt);
            const waitingForConsent = totalPaid > 0 && !hasCustomerConsent;

            const isCrossFacility =
              String(request.transferType || "").toLowerCase().includes("cross") ||
              (request.requestedFacilityId && Number(request.requestedFacilityId) !== Number(facilityId));

            // Source vs Destination detection: if facilityUnitIds is loaded and fromUnitId is NOT in this facility,
            // this facility is the destination branch and MUST wait for the source Facility Manager to approve.
            const isDestinationOnly =
              facilityUnitIds instanceof Set &&
              facilityUnitIds.size > 0 &&
              request.fromUnitId != null &&
              !facilityUnitIds.has(Number(request.fromUnitId));

            return (
              <div
                key={request.id}
                className={`rounded-lg border bg-white dark:bg-[#121216] p-4 transition-colors ${
                  isInProgress
                    ? "border-amber-300 dark:border-amber-800"
                    : "border-[#D4D7DF] dark:border-zinc-800"
                }`}
              >
                {/* Request Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-bold text-xs">
                      <User size={14} />
                    </span>
                    <div>
                      <span className="text-xs font-bold text-zinc-950 dark:text-zinc-100">
                        {request.customerName || tr(`Khách hàng #${request.customerId}`, `Customer #${request.customerId}`)}
                      </span>
                      {request.customerPhone && (
                        <span className="ml-2 inline-flex items-center gap-1 font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
                          <Phone size={11} className="opacity-60" />
                          {request.customerPhone}
                        </span>
                      )}
                    </div>

                    <span
                      className={`whitespace-nowrap rounded-sm px-2 py-0.5 text-[10px] font-bold border ${
                        isCrossFacility
                          ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800"
                          : "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-[#D4D7DF] dark:border-zinc-700"
                      }`}
                    >
                      {isCrossFacility
                        ? tr("Chuyển khác cơ sở", "Cross-Facility")
                        : tr("Chuyển cùng cơ sở", "Same-Facility")}
                    </span>

                    {request.supportTicketNo && (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                        <Ticket size={11} />
                        {request.supportTicketNo}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Customer Fee Consent Badge */}
                    {hasCustomerConsent ? (
                      <span
                        title={tr(
                          `Đồng ý lúc ${formatDateTime(request.customerAcceptedAt, isVi)}`,
                          `Accepted at ${formatDateTime(request.customerAcceptedAt, isVi)}`
                        )}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                      >
                        <ShieldCheck size={11} />
                        {tr("Khách đã đồng ý phí", "Fee Consent Confirmed")}
                      </span>
                    ) : waitingForConsent ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                        <Clock size={11} />
                        {tr("Chờ khách đồng ý phí", "Awaiting Fee Consent")}
                      </span>
                    ) : null}

                    {isPending && !isDestinationOnly && (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 dark:text-amber-300">
                        <Clock size={11} />
                        {t("manager.needs_approval", tr("Cần duyệt", "Needs Approval"))}
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-sm text-[11px] font-bold ${
                        STATUS_BADGE[request.status] || "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-[#D4D7DF] dark:border-zinc-700"
                      }`}
                    >
                      {getTransferStatusLabel(request.status, isVi)}
                    </span>
                  </div>
                </div>

                {/* Transfer Specifications */}
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block mb-0.5">
                      {t("manager.agreements", tr("Hợp đồng thuê", "Rental Agreement"))}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{request.agreementNo}</span>
                  </div>

                  <div className="rounded-md border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 block mb-0.5">
                      {t("manager.transfer_current_to_target", tr("Kho hiện tại ➔ Loại kho yêu cầu", "Current Unit ➔ Requested Type"))}
                    </span>
                    <div className="flex items-center gap-1.5 font-bold text-zinc-950 dark:text-zinc-100">
                      <span className="font-mono bg-white dark:bg-[#121216] px-1.5 py-0.5 rounded-sm border border-indigo-200 dark:border-indigo-800 text-[#2563EB] dark:text-[#3B82F6]">
                        {request.fromUnitCode || `#${request.fromUnitId}`}
                      </span>
                      <ArrowRight size={13} className="text-[#2563EB] dark:text-[#3B82F6]" />
                      <span>{request.requestedUnitTypeName}</span>
                    </div>
                  </div>

                  <div className="rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block mb-0.5">
                      {t("manager.expected_transfer_date", tr("Ngày rời kho / nhận kho", "Move-out / Move-in Date"))}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatDate(request.moveOutDate || request.requestedEffectiveDate, isVi)}
                      {request.moveInDate ? ` → ${formatDate(request.moveInDate, isVi)}` : ""}
                    </span>
                  </div>

                  <div className="rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block mb-0.5">
                      {t("manager.target_unit_suggested", tr("Kho đích chỉ định", "Assigned Target Unit"))}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100">
                      {request.toUnitCode
                        ? tr(`Kho ${request.toUnitCode}`, `Unit ${request.toUnitCode}`)
                        : tr("Chờ manager chỉ định", "Pending manager assignment")}
                    </span>
                  </div>
                </div>

                {/* Group 1: Financial Fee Snapshot Breakdown */}
                <div className="mt-3 rounded-lg border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                      <ReceiptText size={13} className="text-[#2563EB] dark:text-[#3B82F6]" />
                      {tr("Snapshot chi tiết phí chuyển kho (không hồi tố)", "Transfer Fee Snapshot (Non-Retroactive)")}
                    </span>
                    <span className="font-mono tabular-nums text-xs font-extrabold text-[#2563EB] dark:text-[#3B82F6]">
                      {tr("Tổng cần thanh toán:", "Total Due:")} {moneyFmt.format(totalPaid)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                    <div className="rounded-md bg-white dark:bg-[#121216] border border-[#E4E6EC] dark:border-zinc-800 px-2.5 py-1.5">
                      <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">{tr("Chênh lệch tiền thuê", "Rent Difference")}</span>
                      <strong className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">{moneyFmt.format(request.diffRentAmount || 0)}</strong>
                    </div>
                    <div className="rounded-md bg-white dark:bg-[#121216] border border-[#E4E6EC] dark:border-zinc-800 px-2.5 py-1.5">
                      <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">{tr("Chênh lệch tiền cọc", "Deposit Difference")}</span>
                      <strong className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">{moneyFmt.format(request.diffDepositAmount || 0)}</strong>
                    </div>
                    <div className="rounded-md bg-white dark:bg-[#121216] border border-[#E4E6EC] dark:border-zinc-800 px-2.5 py-1.5">
                      <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">{tr("Phí xử lý chuyển CS", "Transfer Processing Fee")}</span>
                      <strong className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">{moneyFmt.format(request.processingFee || 0)}</strong>
                    </div>
                    <div className="rounded-md bg-white dark:bg-[#121216] border border-[#E4E6EC] dark:border-zinc-800 px-2.5 py-1.5">
                      <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">{tr("Phí vệ sinh kho cũ", "Old Unit Cleaning Fee")}</span>
                      <strong className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">{moneyFmt.format(request.cleaningFee || 0)}</strong>
                    </div>
                    <div className="rounded-md bg-white dark:bg-[#121216] border border-[#E4E6EC] dark:border-zinc-800 px-2.5 py-1.5">
                      <span className="text-[10px] text-zinc-500 dark:text-zinc-400 block">{tr("Vận chuyển (Tự túc)", "Moving (Self-arranged)")}</span>
                      <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{moneyFmt.format(request.shippingFee || 0)}</strong>
                    </div>
                  </div>
                </div>

                {/* Transfer Reason */}
                <div className="mt-2.5 rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800 p-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                  <span className="font-bold text-zinc-900 dark:text-zinc-100">{tr("Lý do chuyển kho:", "Transfer Reason:")}</span>{" "}
                  <span>{request.reason || tr("Không ghi rõ", "Not specified")}</span>
                </div>

                {/* Manager Decision Actions (Strictly Source Facility Manager ONLY when status === pending) */}
                {isPending && (
                  isDestinationOnly ? (
                    <div className="mt-3.5 flex items-center gap-2 rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 px-3.5 py-2.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                      <Clock size={15} className="shrink-0 text-indigo-600 dark:text-indigo-400" />
                      <span>
                        {isVi ? (
                          <>
                            Chuyển đến cơ sở này — Chờ <strong>Facility Manager cơ sở nguồn</strong> phê duyệt 1 phía.
                          </>
                        ) : (
                          <>
                            Inbound transfer to this facility — awaiting single-side approval from the <strong>source Facility Manager</strong>.
                          </>
                        )}
                      </span>
                    </div>
                  ) : (
                    <div className="mt-3.5 space-y-2.5 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3">
                      {waitingForConsent && (
                        <div className="flex items-center gap-2 rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-800 dark:text-rose-200">
                          <AlertTriangle size={14} className="shrink-0 text-rose-600 dark:text-rose-400" />
                          <span>
                            {isVi
                              ? `Khách hàng chưa xác nhận đồng ý mức phí (${moneyFmt.format(totalPaid)}). Nút Chấp thuận tạm khóa cho tới khi khách xác nhận.`
                              : `Customer has not accepted the fee (${moneyFmt.format(totalPaid)}) yet. Approve is disabled until confirmed.`}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-end gap-3">
                        <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                          {tr("ID ô kho chỉ định (tùy chọn)", "Target Unit ID (optional)")}
                          <input
                            type="number"
                            placeholder={tr("VD: 105 (hoặc để trống)", "e.g. 105 (or leave blank)")}
                            value={draft.targetUnitId || ""}
                            onChange={(e) => updateDraft(request.id, "targetUnitId", e.target.value)}
                            className="w-44 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 font-mono text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                          />
                        </label>

                        <label className="flex flex-1 min-w-[220px] flex-col gap-1 text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                          {tr("Ghi chú duyệt / Lý do từ chối *", "Review Notes / Rejection Reason *")}
                          <input
                            placeholder={tr(
                              "VD: Đã duyệt chỉ định kho tầng 1 (bắt buộc nếu từ chối)...",
                              "e.g. Approved and assigned floor 1 unit (required if rejecting)..."
                            )}
                            value={draft.reviewNotes || ""}
                            onChange={(e) => updateDraft(request.id, "reviewNotes", e.target.value)}
                            className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                          />
                        </label>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={decidingId === request.id || waitingForConsent}
                            title={
                              waitingForConsent
                                ? tr("Khách hàng chưa đồng ý báo giá phí chuyển kho", "Customer has not accepted the transfer fee quote")
                                : tr("Phê duyệt yêu cầu chuyển kho", "Approve transfer request")
                            }
                            onClick={() => decide(request, DECISION_STATUS.APPROVED)}
                            className="flex items-center gap-1.5 whitespace-nowrap rounded-md bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            <CheckCircle2 size={14} />
                            <span>
                              {decidingId === request.id
                                ? tr("Đang xử lý...", "Processing...")
                                : tr("Chấp thuận", "Approve")}
                            </span>
                          </button>

                          <button
                            type="button"
                            disabled={decidingId === request.id}
                            onClick={() => decide(request, DECISION_STATUS.REJECTED)}
                            className="flex items-center gap-1.5 whitespace-nowrap rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 px-3.5 py-2 text-xs font-bold text-rose-700 dark:text-rose-300 transition disabled:opacity-50 cursor-pointer"
                          >
                            <XCircle size={14} />
                            <span>{tr("Từ chối", "Reject")}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
