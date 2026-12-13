import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState } from "react";
import managerService from "../api/managerCoreService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { formatStatusToEnglish, formatVnd } from "../lib/utils";
import { DECISION_STATUS } from "../constants/managerConstants";

function formatDateTime(value, isVi = true) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(isVi ? "vi-VN" : "en-US");
}

function getProposalStatusLabel(status, isVi = true) {
  const s = String(status || "").toLowerCase();
  if (s === "pending") return isVi ? "Chờ duyệt" : "Pending";
  if (s === "approved") return isVi ? "Đã duyệt" : "Approved";
  if (s === "rejected") return isVi ? "Đã từ chối" : "Rejected";
  return formatStatusToEnglish(status);
}

const STATUS_BADGE = {
  [DECISION_STATUS.PENDING]: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800",
  [DECISION_STATUS.APPROVED]: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800",
  [DECISION_STATUS.REJECTED]: "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800",
};

function ManagerChargeProposals() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { facilityId, loading: facilityLoading } = useManagerFacility();
  const [proposals, setProposals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [decidingId, setDecidingId] = useState(null);
  const [reasonDrafts, setReasonDrafts] = useState({});

  async function load() {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      setProposals(await managerService.getChargeProposals(facilityId));
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách đề xuất phụ phí.", "Failed to load ancillary charge proposals."));
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!facilityLoading && !facilityId) { setLoading(false); } else if (facilityId) { load(); }
  }, [facilityId, facilityLoading]);

  async function decide(id, decision) {
    setDecidingId(id);
    setError("");
    try {
      const result = await managerService.decideChargeProposal(id, { decision, reason: reasonDrafts[id] || undefined });
      setNotice(
        decision === DECISION_STATUS.APPROVED
          ? tr(
              `Đã phê duyệt đề xuất phụ phí${result?.generatedInvoiceNo ? ` — đã tạo hóa đơn ${result.generatedInvoiceNo}` : ""}.`,
              `Charge proposal approved${result?.generatedInvoiceNo ? ` — invoice ${result.generatedInvoiceNo} created` : ""}.`
            )
          : tr("Đã từ chối đề xuất phụ phí.", "Charge proposal rejected.")
      );
      await load();
    } catch (err) {
      setError(err?.message || tr("Không thể xử lý đề xuất phụ phí.", "Failed to process charge proposal."));
    } finally {
      setDecidingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-100">{t("manager.charge_proposals", tr("Đề xuất phụ phí từ nhân viên", "Staff Charge Proposals"))}</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400"></p>
      </div>

      {notice && (
        <div role="status" className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3">
        {loading ? (
          <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-8 text-center text-xs text-zinc-400 dark:text-zinc-500">
            {t("common.loading", tr("Đang tải...", "Loading..."))}
          </div>
        ) : proposals.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
            {t("common.no_data", tr("Không có dữ liệu", "No data available"))}
          </div>
        ) : (
          proposals.map((proposal) => {
            const isPending = proposal.status === DECISION_STATUS.PENDING;
            return (
              <div key={proposal.id} className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-zinc-950 dark:text-zinc-100">
                    {proposal.customerName}{" "}
                    {proposal.agreementNo && (
                      <span className="font-mono tabular-nums font-normal text-zinc-500 dark:text-zinc-400">
                        • {tr("Hợp đồng", "Agreement")} #{proposal.agreementNo}
                      </span>
                    )}
                  </div>
                  <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-sm text-[11px] font-semibold ${STATUS_BADGE[proposal.status] || "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-[#D4D7DF] dark:border-zinc-700"}`}>
                    {getProposalStatusLabel(proposal.status, isVi)}
                  </span>
                </div>

                <div className="mt-2 text-xs text-zinc-700 dark:text-zinc-300">{proposal.description}</div>

                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span>{tr("Ticket:", "Ticket:")} <span className="font-semibold text-zinc-800 dark:text-zinc-200">{proposal.ticketTitle}</span></span>
                  <span>{tr("Đề xuất bởi:", "Proposed by:")} <span className="font-semibold text-zinc-800 dark:text-zinc-200">{proposal.proposedByStaffName}</span></span>
                  <span className="font-mono tabular-nums">{formatDateTime(proposal.createdAt, isVi)}</span>
                </div>

                <div className="mt-2 font-display font-mono tabular-nums text-sm font-bold text-[#2563EB] dark:text-[#3B82F6]">{formatVnd(proposal.amount)}</div>

                {isPending && (
                  <div className="mt-3 flex flex-wrap items-end gap-2.5 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3">
                    <label className="flex flex-1 min-w-[200px] flex-col gap-1 text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                      {t("common.notes", tr("Ghi chú phê duyệt", "Approval Notes"))}
                      <input
                        placeholder={t("common.notes_placeholder", tr("Ghi chú quyết định...", "Decision notes..."))}
                        value={reasonDrafts[proposal.id] || ""}
                        onChange={(e) => setReasonDrafts((prev) => ({ ...prev, [proposal.id]: e.target.value }))}
                        className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-normal text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                      />
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={decidingId === proposal.id}
                        onClick={() => decide(proposal.id, DECISION_STATUS.APPROVED)}
                        className="whitespace-nowrap rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition disabled:opacity-50 cursor-pointer"
                      >
                        {t("tickets.approve_charge", tr("Duyệt & Xuất hóa đơn", "Approve & Invoice"))}
                      </button>
                      <button
                        type="button"
                        disabled={decidingId === proposal.id}
                        onClick={() => decide(proposal.id, DECISION_STATUS.REJECTED)}
                        className="whitespace-nowrap rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 transition disabled:opacity-50 cursor-pointer"
                      >
                        {tr("Từ chối", "Reject")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default ManagerChargeProposals;
