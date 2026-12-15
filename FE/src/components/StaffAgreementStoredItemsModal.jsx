import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import staffRentalApi from "../services/api/staffRentalApi";
import { useLanguage } from "../context/LanguageContext";

function formatStoredItemAuditJson(rawJson, isVi = true) {
  if (!rawJson) return "";
  try {
    const parsed = typeof rawJson === "string" ? JSON.parse(rawJson) : rawJson;
    if (!parsed || typeof parsed !== "object") return String(rawJson);
    const parts = [];
    const name = parsed.itemName ?? parsed.ItemName;
    const qty = parsed.quantity ?? parsed.Quantity;
    const cat = parsed.category ?? parsed.Category;
    const status = parsed.verificationStatus ?? parsed.VerificationStatus;
    const note = parsed.verificationNote ?? parsed.VerificationNote;
    if (name != null) parts.push(`${isVi ? "Tên" : "Name"}: ${name}`);
    if (qty != null) parts.push(`${isVi ? "SL" : "Qty"}: ${qty}`);
    if (cat) parts.push(`${isVi ? "Phân loại" : "Category"}: ${cat}`);
    if (status) {
      parts.push(
        `${isVi ? "Xác minh" : "Verification"}: ${
          status === "verified"
            ? isVi ? "Đã xác minh" : "Verified"
            : isVi ? "Chưa xác minh" : "Unverified"
        }`
      );
    }
    if (note) parts.push(`${isVi ? "Ghi chú" : "Note"}: ${note}`);
    return parts.length > 0 ? parts.join(" · ") : String(rawJson);
  } catch {
    return String(rawJson);
  }
}

export default function StaffAgreementStoredItemsModal({
  open,
  agreementId,
  agreementNo,
  onClose,
  onVerified,
}) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [tab, setTab] = useState("items");
  const [items, setItems] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [verifyingItem, setVerifyingItem] = useState(null);
  const [inspectionId, setInspectionId] = useState("");
  const [verificationNote, setVerificationNote] = useState("");
  const [verifySubmitting, setVerifySubmitting] = useState(false);
  const [verifyError, setVerifyError] = useState("");

  useEffect(() => {
    if (!open || !agreementId) return;
    let active = true;
    setLoading(true);
    setError("");
    setVerifyingItem(null);

    Promise.all([
      staffRentalApi.getAgreementStoredItems(agreementId),
      staffRentalApi.getAgreementStoredItemHistory(agreementId),
    ])
      .then(([itemsRes, historyRes]) => {
        if (!active) return;
        const list = Array.isArray(itemsRes) ? itemsRes : (itemsRes?.items || []);
        setItems(list);
        setHistory(Array.isArray(historyRes) ? historyRes : []);
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 403 || String(err?.code || "").includes("NotAssignedToFacility")) {
          setError(tr("Bạn không có quyền truy cập hàng lưu kho của cơ sở này.", "You do not have permission to access stored items for this facility."));
        } else {
          setError(err?.message || tr("Không thể tải danh mục hàng lưu kho.", "Unable to load stored items."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, agreementId]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !verifySubmitting) {
        if (verifyingItem) setVerifyingItem(null);
        else onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, verifySubmitting, verifyingItem, onClose]);

  if (!open) return null;

  const openVerifyForm = (item) => {
    setVerifyingItem(item);
    setInspectionId("");
    setVerificationNote(item.verificationNote || "");
    setVerifyError("");
  };

  const handleVerifySubmit = async (e) => {
    e.preventDefault();
    if (!verifyingItem || verifySubmitting) return;
    if (verificationNote.length > 500) {
      setVerifyError(tr("Ghi chú xác minh tối đa 500 ký tự.", "Verification note must be 500 characters or fewer."));
      return;
    }

    setVerifySubmitting(true);
    setVerifyError("");
    try {
      const payload = {
        verificationNote: verificationNote.trim() || null,
      };
      if (inspectionId.trim()) {
        payload.inspectionId = Number(inspectionId.trim());
      }
      const updated = await staffRentalApi.verifyStoredItem(agreementId, verifyingItem.id, payload);
      setItems((prev) => prev.map((entry) => (entry.id === updated.id ? updated : entry)));
      const refreshedHistory = await staffRentalApi.getAgreementStoredItemHistory(agreementId).catch(() => null);
      if (Array.isArray(refreshedHistory)) setHistory(refreshedHistory);
      setVerifyingItem(null);
      if (onVerified) onVerified(updated);
    } catch (err) {
      const code = String(err?.code || err?.errorCode || err?.message || "");
      if (err?.status === 409 || code.includes("PhysicalInspectionRequired")) {
        setVerifyError(
          tr(
            "Hợp đồng chưa có biên bản kiểm tra thực tế hoàn tất. Vui lòng hoàn tất kiểm tra bàn giao/hiện trường trước khi xác minh món đồ.",
            "This agreement has no completed physical inspection report yet. Please complete a handover/on-site inspection before verifying stored items."
          )
        );
      } else if (err?.status === 403 || code.includes("NotAssignedToFacility")) {
        setVerifyError(tr("Bạn không có quyền xác minh hàng lưu kho của cơ sở này.", "You do not have permission to verify stored items for this facility."));
      } else {
        setVerifyError(err?.message || tr("Không thể xác minh món đồ.", "Unable to verify stored item."));
      }
    } finally {
      setVerifySubmitting(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      data-lenis-prevent
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-hidden"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        data-lenis-prevent
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-lg border border-[#D4D7DF] bg-white p-6 text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-100"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
          <div>
            <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
              {tr("Hàng lưu kho & Xác minh thực tế", "Stored Items & Physical Verification")}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {tr("Hợp đồng:", "Agreement:")}{" "}
              <span className="font-mono tabular-nums font-semibold text-zinc-800 dark:text-zinc-200">
                {agreementNo || `#${agreementId}`}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-500 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-md bg-[#F4F5F8] dark:bg-[#121216] p-1 border border-[#E4E6EC] dark:border-zinc-800 w-fit text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab("items")}
            className={`h-9 whitespace-nowrap rounded-md px-3 cursor-pointer transition-colors ${
              tab === "items"
                ? "bg-[#2563EB] text-white"
                : "text-zinc-600 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
            }`}
          >
            {tr(`Hàng lưu kho (${items.length})`, `Stored Items (${items.length})`)}
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`h-9 whitespace-nowrap rounded-md px-3 cursor-pointer transition-colors ${
              tab === "history"
                ? "bg-[#2563EB] text-white"
                : "text-zinc-600 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
            }`}
          >
            {tr(`Lịch sử khai báo (${history.length})`, `Declaration History (${history.length})`)}
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
          {loading ? (
            <p className="py-10 text-center text-zinc-500 dark:text-zinc-400">
              {tr("Đang tải dữ liệu...", "Loading data...")}
            </p>
          ) : error ? (
            <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-rose-700 font-medium dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">{error}</div>
          ) : tab === "items" ? (
            <>
              {verifyingItem && (
                <form
                  onSubmit={handleVerifySubmit}
                  className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-4 space-y-3 dark:border-indigo-900/60 dark:bg-indigo-950/25"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display font-bold text-zinc-950 dark:text-zinc-100">
                      {tr("Xác minh món:", "Verify item:")} {verifyingItem.itemName} ({tr("SL:", "Qty:")} <span className="font-mono tabular-nums">{verifyingItem.quantity}</span>)
                    </p>
                    <button
                      type="button"
                      onClick={() => setVerifyingItem(null)}
                      className="text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100 font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {tr("Đóng", "Close")}
                    </button>
                  </div>
                  {verifyError && (
                    <div className="rounded-md border border-rose-200 bg-rose-50 p-2.5 text-rose-700 font-medium dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
                      {verifyError}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="block">
                      <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                        {tr("Mã biên bản kiểm tra (tùy chọn)", "Inspection ID (optional)")}
                      </span>
                      <input
                        type="number"
                        min="1"
                        value={inspectionId}
                        onChange={(e) => setInspectionId(e.target.value)}
                        placeholder={tr("Mặc định biên bản mới nhất", "Defaults to latest inspection")}
                        className="mt-1 h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-2.5 font-mono tabular-nums text-xs text-zinc-950 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
                      />
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                        {tr("Ghi chú xác minh", "Verification note")} (<span className="font-mono tabular-nums">{verificationNote.length}/500</span>)
                      </span>
                      <input
                        type="text"
                        maxLength={500}
                        value={verificationNote}
                        onChange={(e) => setVerificationNote(e.target.value)}
                        placeholder={tr(
                          "VD: Đã đối chiếu bên ngoài 01 két sắt khóa kín; không kiểm đếm bên trong.",
                          "e.g., Externally verified 01 sealed safe box; interior not opened."
                        )}
                        className="mt-1 h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-2.5 text-xs text-zinc-950 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
                      />
                    </label>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setVerifyingItem(null)}
                      className="h-10 whitespace-nowrap rounded-md border border-[#D4D7DF] bg-white px-3.5 font-semibold text-zinc-700 hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                    >
                      {tr("Hủy", "Cancel")}
                    </button>
                    <button
                      type="submit"
                      disabled={verifySubmitting}
                      className="h-10 whitespace-nowrap bastion-chamfer-sm bg-[#047857] hover:bg-[#065f46] text-white px-4 font-bold disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {verifySubmitting ? tr("Đang xác minh...", "Verifying...") : tr("Xác nhận đã kiểm tra", "Confirm Verified")}
                    </button>
                  </div>
                </form>
              )}

              {items.length === 0 ? (
                <p className="py-10 text-center text-zinc-500 dark:text-zinc-400">
                  {tr("Hợp đồng chưa có hàng lưu kho nào được khai báo.", "No stored items declared for this agreement yet.")}
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[#D4D7DF] dark:border-zinc-800">
                  <table className="w-full min-w-[520px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E4E6EC] bg-[#F4F5F8] text-[11px] font-bold text-zinc-500 dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-400">
                        <th className="px-3 py-2">{tr("Tên vật phẩm", "Item Name")}</th>
                        <th className="px-3 py-2 text-center">{tr("SL", "Qty")}</th>
                        <th className="px-3 py-2">{tr("Trạng thái xác minh", "Verification Status")}</th>
                        <th className="px-3 py-2 text-right">{tr("Thao tác", "Action")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                      {items.map((item) => {
                        const isVerified = item.verificationStatus === "verified";
                        return (
                          <tr key={item.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#121216]/70">
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-zinc-950 dark:text-zinc-100">{item.itemName}</div>
                              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">{item.category || tr("Chung", "General")}</div>
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono font-bold tabular-nums text-zinc-900 dark:text-zinc-200">{item.quantity}</td>
                            <td className="px-3 py-2.5">
                              {isVerified ? (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                                    {tr("Đã xác minh", "Verified")} · {item.verifiedByName || tr("Nhân viên", "Staff")}
                                    {item.verifiedAt ? <span className="font-mono tabular-nums"> ({new Date(item.verifiedAt).toLocaleString(isVi ? "vi-VN" : "en-US")})</span> : ""}
                                  </span>
                                  {item.verificationNote && (
                                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 italic">{item.verificationNote}</p>
                                  )}
                                </div>
                              ) : (
                                <span className="inline-flex items-center whitespace-nowrap rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                                  {tr("Chưa xác minh", "Unverified")}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => openVerifyForm(item)}
                                className="h-8 whitespace-nowrap rounded-md border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition-colors cursor-pointer"
                              >
                                {isVerified ? tr("Xác minh lại", "Re-verify") : tr("Xác minh món này", "Verify Item")}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : history.length === 0 ? (
            <p className="py-10 text-center text-zinc-500 dark:text-zinc-400">
              {tr("Chưa có lịch sử thay đổi.", "No change history yet.")}
            </p>
          ) : (
            <div className="space-y-2.5">
              {history.map((entry) => (
                <div key={entry.auditLogId} className="rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3 space-y-1 dark:border-zinc-800 dark:bg-[#121216]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-zinc-950 dark:text-zinc-100">
                      <span className="rounded-md bg-[#18181B] text-white px-1.5 py-0.5 font-mono text-[10px] dark:bg-[#2563EB]">{entry.action}</span>
                      <span>{entry.actorName || `${tr("Người dùng", "User")} #${entry.actorUserId}`}</span>
                      <span className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400">({entry.actorRole})</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {entry.occurredAt ? new Date(entry.occurredAt).toLocaleString(isVi ? "vi-VN" : "en-US") : ""}
                    </span>
                  </div>
                  {entry.oldValuesJson && (
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 break-words">
                      <strong className="text-zinc-900 dark:text-zinc-200">{tr("Trước:", "Before:")}</strong>{" "}
                      {formatStoredItemAuditJson(entry.oldValuesJson, isVi)}
                    </p>
                  )}
                  {entry.newValuesJson && (
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 break-words">
                      <strong className="text-zinc-900 dark:text-zinc-200">{tr("Sau:", "After:")}</strong>{" "}
                      {formatStoredItemAuditJson(entry.newValuesJson, isVi)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
