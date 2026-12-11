import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  XCircle,
} from "lucide-react";
import managerService from "../api/managerCoreService";
import { useLanguage } from "../context/LanguageContext";

function getStatusMeta(status, isVi) {
  const map = {
    pending_peer: {
      label: isVi ? "Chờ đồng nghiệp xác nhận" : "Awaiting Peer Confirmation",
      cls: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800",
    },
    peer_accepted: {
      label: isVi ? "Chờ Manager duyệt" : "Awaiting Manager Approval",
      cls: "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800",
    },
    peer_rejected: {
      label: isVi ? "Đồng nghiệp từ chối" : "Peer Rejected",
      cls: "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-[#D4D7DF] dark:border-zinc-700",
    },
    manager_approved: {
      label: isVi ? "Đã duyệt & Hoán đổi" : "Approved & Swapped",
      cls: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
    },
    manager_rejected: {
      label: isVi ? "Manager từ chối" : "Manager Rejected",
      cls: "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800",
    },
    cancelled: {
      label: isVi ? "Nhân viên tự hủy" : "Cancelled by Staff",
      cls: "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border-[#D4D7DF] dark:border-zinc-700",
    },
  };
  return map[status] || {
    label: status,
    cls: "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-[#D4D7DF] dark:border-zinc-700",
  };
}

function getFilterOptions(isVi) {
  return [
    { value: "peer_accepted", label: isVi ? "Chờ duyệt (Đồng nghiệp đã đồng ý)" : "Pending Approval (Peer Accepted)" },
    { value: "pending_peer", label: isVi ? "Chờ đồng nghiệp" : "Awaiting Peer" },
    { value: "manager_approved", label: isVi ? "Đã duyệt" : "Approved" },
    { value: "manager_rejected", label: isVi ? "Đã từ chối" : "Rejected" },
    { value: "", label: isVi ? "Tất cả" : "All" },
  ];
}

function formatDateTime(iso, isVi) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(isVi ? "vi-VN" : "en-US", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

function formatRange(startIso, endIso, isVi) {
  if (!startIso) return "—";
  const s = new Date(startIso);
  const e = endIso ? new Date(endIso) : null;
  if (Number.isNaN(s.getTime())) return startIso;
  const startStr = formatDateTime(startIso, isVi);
  const endStr =
    e && !Number.isNaN(e.getTime())
      ? e.toLocaleTimeString(isVi ? "vi-VN" : "en-US", { hour: "2-digit", minute: "2-digit" })
      : "";
  return endStr ? `${startStr} – ${endStr}` : startStr;
}

export default function ManagerShiftSwapsTab({ facilityId, onApproved, onPendingCountChange }) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const filterOptions = getFilterOptions(isVi);

  const [statusFilter, setStatusFilter] = useState("peer_accepted");
  const [swaps, setSwaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notesById, setNotesById] = useState({});
  const [decidingId, setDecidingId] = useState(null);

  const loadSwaps = useCallback(async () => {
    if (!facilityId) {
      setSwaps([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [filtered, readyToApprove] = await Promise.all([
        managerService.getFacilityShiftSwaps(facilityId, statusFilter || undefined),
        statusFilter === "peer_accepted"
          ? Promise.resolve(null)
          : managerService.getFacilityShiftSwaps(facilityId, "peer_accepted").catch(() => []),
      ]);
      setSwaps(filtered || []);
      const pendingCount =
        statusFilter === "peer_accepted"
          ? (filtered || []).length
          : (readyToApprove || []).length;
      onPendingCountChange?.(pendingCount);
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách yêu cầu đổi ca 1-1.", "Unable to load 1-1 shift swap requests."));
    } finally {
      setLoading(false);
    }
  }, [facilityId, statusFilter, onPendingCountChange, isVi]);

  useEffect(() => {
    loadSwaps();
  }, [loadSwaps]);

  async function handleDecide(swap, decision) {
    const note = (notesById[swap.id] || "").trim();
    if (decision === "rejected" && !note) {
      setError(tr("Vui lòng nhập ghi chú / lý do trước khi từ chối yêu cầu đổi ca.", "Please enter a note/reason before rejecting this shift swap request."));
      return;
    }

    setDecidingId(swap.id);
    setError("");
    setNotice("");
    try {
      await managerService.decideShiftSwap(swap.id, {
        decision,
        note: note || undefined,
      });
      setNotice(
        decision === "approved"
          ? tr(
              `Đã phê duyệt đổi ca #${swap.id} — lịch phân ca của 2 nhân viên đã được hoán đổi tự động!`,
              `Approved shift swap #${swap.id} — both staff schedules have been swapped automatically!`
            )
          : tr(`Đã từ chối yêu cầu đổi ca #${swap.id}.`, `Rejected shift swap request #${swap.id}.`)
      );
      setTimeout(() => setNotice(""), 4500);
      await loadSwaps();
      if (decision === "approved") {
        onApproved?.();
      }
    } catch (err) {
      setError(err?.message || tr("Không thể xử lý yêu cầu đổi ca.", "Unable to process shift swap request."));
    } finally {
      setDecidingId(null);
    }
  }

  return (
    <section className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-900 dark:text-zinc-100 border border-[#D4D7DF] dark:border-zinc-700">
            <ArrowLeftRight size={17} />
          </span>
          <div>
            <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
              {tr("Duyệt yêu cầu đổi ca ngang 1-1", "1-1 Shift Swap Approvals")}
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {tr(
                "Quy trình 2 cấp: chỉ được duyệt sau khi đồng nghiệp đã chấp thuận. Khi duyệt, lịch 2 ca tự động hoán đổi.",
                "Two-step workflow: approvals require peer acceptance first. Once approved, both shifts swap automatically."
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadSwaps}
          disabled={loading}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? "animate-spin text-[#2563EB] dark:text-[#3B82F6]" : ""} />
          <span>{tr("Làm mới", "Refresh")}</span>
        </button>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {filterOptions.map((opt) => (
          <button
            key={opt.value || "all"}
            type="button"
            onClick={() => setStatusFilter(opt.value)}
            className={`whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
              statusFilter === opt.value
                ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-600 dark:text-zinc-300 hover:bg-white dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-zinc-100"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200">
          <AlertTriangle size={15} className="text-rose-600 dark:text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-xs text-zinc-400 dark:text-zinc-500">
          <RefreshCw size={20} className="mx-auto mb-2 animate-spin text-[#2563EB] dark:text-[#3B82F6]" />
          {tr("Đang tải yêu cầu đổi ca...", "Loading shift swap requests...")}
        </div>
      ) : swaps.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-700 py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
          {tr("Không có yêu cầu đổi ca nào ở trạng thái này.", "No shift swap requests in this status.")}
        </div>
      ) : (
        <div className="space-y-3">
          {swaps.map((swap) => {
            const stKey = String(swap.status || "").toLowerCase();
            const meta = getStatusMeta(stKey, isVi);
            const canApprove = stKey === "peer_accepted";
            const canReject = stKey === "peer_accepted" || stKey === "pending_peer";

            return (
              <div
                key={swap.id}
                className={`rounded-lg border p-4 space-y-3 transition ${
                  canApprove
                    ? "border-indigo-300 dark:border-indigo-800 bg-indigo-50/20 dark:bg-indigo-950/15"
                    : "border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216]"
                }`}
              >
                {/* Header row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums text-xs font-bold text-zinc-600 dark:text-zinc-400">#{swap.id}</span>
                    <span className="font-mono tabular-nums text-xs text-zinc-500 dark:text-zinc-400">
                      {tr("Tạo lúc", "Created at")} {formatDateTime(swap.createdAt, isVi)}
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-sm border px-2 py-0.5 text-[11px] font-bold ${meta.cls}`}
                  >
                    {meta.label}
                  </span>
                </div>

                {/* Swap Pair Visualization: [Staff A: Shift X] ⇄ [Staff B: Shift Y] */}
                <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] items-center">
                  <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-3 text-xs">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{tr("Người gửi yêu cầu", "Requester")}</div>
                    <div className="mt-0.5 font-bold text-zinc-950 dark:text-zinc-100">
                      {swap.requesterEmployeeName}{" "}
                      <span className="font-mono tabular-nums text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
                        ({swap.requesterEmployeeCode || `#${swap.requesterEmployeeId}`})
                      </span>
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-sm border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 text-[11px] font-bold text-indigo-800 dark:text-indigo-300">
                      <span>{swap.requesterShiftName || tr(`Ca #${swap.requesterShiftId}`, `Shift #${swap.requesterShiftId}`)}</span>
                      <span className="font-mono tabular-nums text-[10px] text-indigo-600 dark:text-indigo-400">#{swap.requesterShiftId}</span>
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-[11px] text-zinc-600 dark:text-zinc-400">
                      {formatRange(swap.requesterShiftStartsAt, swap.requesterShiftEndsAt, isVi)}
                    </div>
                  </div>

                  <div className="flex justify-center">
                    <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[#F4F5F8] dark:bg-[#18181B] text-[#2563EB] dark:text-[#3B82F6] border border-[#D4D7DF] dark:border-zinc-700">
                      <ArrowLeftRight size={16} />
                    </span>
                  </div>

                  <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-3 text-xs">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{tr("Đồng nghiệp đổi ngang", "Swap Partner")}</div>
                    <div className="mt-0.5 font-bold text-zinc-950 dark:text-zinc-100">
                      {swap.targetEmployeeName}{" "}
                      <span className="font-mono tabular-nums text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
                        ({swap.targetEmployeeCode || `#${swap.targetEmployeeId}`})
                      </span>
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-sm border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                      <span>{swap.targetShiftName || tr(`Ca #${swap.targetShiftId}`, `Shift #${swap.targetShiftId}`)}</span>
                      <span className="font-mono tabular-nums text-[10px] text-emerald-600 dark:text-emerald-400">#{swap.targetShiftId}</span>
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-[11px] text-zinc-600 dark:text-zinc-400">
                      {formatRange(swap.targetShiftStartsAt, swap.targetShiftEndsAt, isVi)}
                    </div>
                  </div>
                </div>

                {/* Notes / Reasons */}
                <div className="grid gap-2 sm:grid-cols-2 text-xs">
                  <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800 px-3 py-2 text-zinc-700 dark:text-zinc-300">
                    <strong className="text-zinc-950 dark:text-zinc-100">{tr("Lý do xin đổi:", "Swap Reason:")}</strong> {swap.reason || "—"}
                  </div>
                  <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800 px-3 py-2 text-zinc-700 dark:text-zinc-300">
                    <strong className="text-zinc-950 dark:text-zinc-100">{tr("Phản hồi đồng nghiệp:", "Peer Response:")}</strong>{" "}
                    {swap.peerRespondedAt
                      ? `${swap.peerResponseNote || tr("Đã xác nhận", "Confirmed")} (${formatDateTime(swap.peerRespondedAt, isVi)})`
                      : tr("Chưa phản hồi", "No response yet")}
                  </div>
                </div>

                {swap.managerDecisionNote && (
                  <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800 px-3 py-2 text-xs text-zinc-700 dark:text-zinc-300">
                    <strong className="text-zinc-950 dark:text-zinc-100">
                      {tr("Ghi chú Manager", "Manager Note")} ({swap.managerReviewedByName || tr("Quản lý", "Manager")}):
                    </strong>{" "}
                    {swap.managerDecisionNote}
                  </div>
                )}

                {/* Decision Bar */}
                {(canApprove || canReject) && (
                  <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3">
                    <input
                      type="text"
                      value={notesById[swap.id] || ""}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [swap.id]: e.target.value }))
                      }
                      placeholder={
                        canApprove
                          ? tr("Ghi chú duyệt / lý do từ chối...", "Approval note / rejection reason...")
                          : tr("Nhập lý do nếu muốn từ chối sớm...", "Enter reason for early rejection...")
                      }
                      className="flex-1 min-w-[200px] rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                    />

                    {canApprove ? (
                      <button
                        type="button"
                        disabled={decidingId === swap.id}
                        onClick={() => handleDecide(swap, "approved")}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white transition cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 size={14} />
                        <span>
                          {decidingId === swap.id
                            ? tr("Đang xử lý...", "Processing...")
                            : tr("Duyệt & Hoán đổi ca", "Approve & Swap")}
                        </span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                        <Clock size={13} /> {tr("Đang chờ đồng nghiệp xác nhận", "Awaiting peer confirmation")}
                      </span>
                    )}

                    {canReject && (
                      <button
                        type="button"
                        disabled={decidingId === swap.id}
                        onClick={() => handleDecide(swap, "rejected")}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 px-3 py-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 transition cursor-pointer disabled:opacity-50"
                      >
                        <XCircle size={14} />
                        <span>{tr("Từ chối", "Reject")}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
