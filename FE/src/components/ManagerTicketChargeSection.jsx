import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import managerTicketService from "../api/managerTicketService";
import managerService from "../api/managerCoreService";

function formatCurrency(val, isVi = true) {
  if (val == null || isNaN(val)) return "0 ₫";
  return `${Number(val).toLocaleString(isVi ? "vi-VN" : "en-US")} ₫`;
}

function formatDate(isoStr, isVi = true) {
  if (!isoStr) return "";
  try {
    const d = new Date(isoStr);
    return d.toLocaleString(isVi ? "vi-VN" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return isoStr;
  }
}

export default function ManagerTicketChargeSection({
  ticketId, isClosedOrResolved = false }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [decidingId, setDecidingId] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadProposals = async () => {
    if (!ticketId) return;
    try {
      const list = await managerTicketService.getTicketChargeProposals(ticketId);
      setProposals(Array.isArray(list) ? list : []);
    } catch (err) {
      console.warn("Failed to load charge proposals for ticket:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProposals();
  }, [ticketId]);

  async function handleDecide(proposalId, decision) {
    setError("");
    setNotice("");
    setDecidingId(proposalId);
    try {
      await managerService.decideChargeProposal(proposalId, {
        decision,
        reason:
          decision === "approved"
            ? tr("Manager phê duyệt thu phụ phí theo đề xuất của Staff", "Manager approved staff charge proposal")
            : tr("Manager từ chối đề xuất phụ phí", "Manager rejected charge proposal"),
      });
      setNotice(
        decision === "approved"
          ? tr("Đã duyệt đề xuất phụ phí thành công.", "Charge proposal approved successfully.")
          : tr("Đã từ chối đề xuất phụ phí.", "Charge proposal rejected.")
      );
      setTimeout(() => setNotice(""), 4000);
      await loadProposals();
    } catch (err) {
      setError(err?.message || tr("Không thể thực hiện phê duyệt phụ phí. Vui lòng thử lại.", "Unable to process charge proposal. Please try again."));
    } finally {
      setDecidingId(null);
    }
  }

  if (loading) {
    return (
      <div className="py-2 text-zinc-400 dark:text-zinc-500 text-xs italic text-center">
        {t("common.loading", tr("Đang tải thông tin phụ phí đề xuất...", "Loading charge proposals..."))}
      </div>
    );
  }

  if (proposals.length === 0) {
    return (
      <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3 text-xs text-zinc-600 dark:text-zinc-300 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[17px] text-zinc-400 dark:text-zinc-500">payments</span>
          <span>
            {tr("Phụ phí phát sinh:", "Additional Charges:")}{" "}
            <strong className="text-zinc-900 dark:text-zinc-100">{t("tickets.no_charge_proposals", tr("Không có đề xuất phụ phí", "No charge proposals"))}</strong>
          </span>
        </div>
        <Link
          to="/manager-charge-proposals"
          className="whitespace-nowrap text-[11px] font-semibold text-[#2563EB] dark:text-[#3B82F6] hover:underline"
        >
          {tr("Trang duyệt phụ phí cơ sở →", "Facility Charge Proposals →")}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 pb-1.5">
        <span className="font-display font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[17px] text-amber-600 dark:text-amber-400">receipt_long</span>
          <span>
            {tr(
              `Đề xuất thu phụ phí hư hại / bồi thường (${proposals.length})`,
              `Damage / Compensation Charge Proposals (${proposals.length})`
            )}
          </span>
        </span>
        <Link
          to="/manager-charge-proposals"
          className="whitespace-nowrap text-[11px] font-semibold text-[#2563EB] dark:text-[#3B82F6] hover:underline"
        >
          {tr("Mở trang quản lý phụ phí →", "Open Charge Proposals →")}
        </Link>
      </div>

      {notice && (
        <div className="rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-2 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
          ✓ {notice}
        </div>
      )}
      {error && (
        <div className="rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-2 text-[11px] font-bold text-rose-800 dark:text-rose-200">
          ✕ {error}
        </div>
      )}

      <div className="space-y-2">
        {proposals.map((item) => {
          const status = (item.status || "pending").toLowerCase();
          const isPending = status === "pending";
          const isApproved = status === "approved";
          const isRejected = status === "rejected";

          return (
            <div
              key={item.id}
              className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 p-3 text-xs space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono tabular-nums font-extrabold text-sm text-amber-900 dark:text-amber-300">
                    {formatCurrency(item.amount, isVi)}
                  </span>
                  <span
                    className={`whitespace-nowrap rounded-sm border px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                      isApproved
                        ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                        : isRejected
                        ? "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                        : "bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700"
                    }`}
                  >
                    {isApproved
                      ? tr("Đã duyệt", "Approved")
                      : isRejected
                      ? tr("Từ chối", "Rejected")
                      : tr("Chờ Manager duyệt", "Pending Manager Review")}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-[10px] text-zinc-500 dark:text-zinc-400">
                  {formatDate(item.createdAt, isVi)}
                </span>
              </div>

              <div className="text-zinc-800 dark:text-zinc-200 leading-relaxed bg-white dark:bg-[#121216] p-2.5 rounded-md border border-[#E4E6EC] dark:border-zinc-800">
                <p className="font-semibold text-zinc-950 dark:text-zinc-100">
                  {item.description || item.reason || tr("Đề xuất thu phụ phí hư hại", "Damage charge proposal")}
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 border-t border-[#E4E6EC] dark:border-zinc-800 pt-1">
                  <span>
                    {tr("Đề xuất bởi:", "Proposed by:")}{" "}
                    <strong className="text-zinc-800 dark:text-zinc-200">{item.proposedByStaffName || item.proposedBy || tr("Nhân viên vận hành", "Operations Staff")}</strong>
                  </span>
                  {item.decision && (
                    <span className="italic font-mono tabular-nums">
                      {tr("Quyết định:", "Decision:")}{" "}
                      {item.decision === "approved" ? tr("Đã duyệt", "Approved") : tr("Đã từ chối", "Rejected")} ({formatDate(item.decidedAt, isVi)})
                    </span>
                  )}
                </div>
              </div>

              {/* Action Buttons for Pending Proposals */}
              {isPending && !isClosedOrResolved && (
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={decidingId === item.id}
                    onClick={() => handleDecide(item.id, "approved")}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white transition disabled:opacity-50 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">check</span>
                    <span>{decidingId === item.id ? tr("Đang xử lý...", "Processing...") : tr("Duyệt phụ phí", "Approve Charge")}</span>
                  </button>
                  <button
                    type="button"
                    disabled={decidingId === item.id}
                    onClick={() => handleDecide(item.id, "rejected")}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-rose-300 dark:border-rose-800 bg-white dark:bg-[#121216] hover:bg-rose-50 dark:hover:bg-rose-950/50 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 transition disabled:opacity-50 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">close</span>
                    <span>{tr("Từ chối", "Reject")}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
