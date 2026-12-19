import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../context/LanguageContext";
import staffQrService from "../api/staffQrService";
import staffSupportService from "../api/staffSupportService";
import MediaUpload from "./MediaUpload";
import { resolveMediaUrl } from "../utils/mediaUrl";

function getStageMeta(stage, tr) {
  switch (stage) {
    case "awaiting_move_out":
      return {
        label: tr("Chờ dọn đi (Nguồn)", "Awaiting Move-out"),
        cls: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
      };
    case "awaiting_move_in":
      return {
        label: tr("Chờ nhận kho & cấp PIN", "Awaiting Move-in"),
        cls: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300",
      };
    case "in_transit_outbound":
      return {
        label: tr("Đang vận chuyển", "In Transit"),
        cls: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300",
      };
    case "waiting_source_move_out":
      return {
        label: tr("Chờ nguồn xác nhận", "Waiting Source"),
        cls: "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300",
      };
    default:
      return {
        label: tr("Đã hoàn tất", "Completed"),
        cls: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
      };
  }
}

export default function StaffTransferHandoverTab({ facilityId, onTransferCompleted }) {
  const { lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [notes, setNotes] = useState("");
  const [hasDamage, setHasDamage] = useState(false);
  const [damageCost, setDamageCost] = useState("");
  const [photoUrls, setPhotoUrls] = useState([]);
  const [effectiveFeeRules, setEffectiveFeeRules] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type, message, issuedPin, unitCode, chargeProposalId }
  const [copiedPin, setCopiedPin] = useState(false);

  const loadHandovers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await staffQrService.getTransferHandovers(facilityId || undefined);
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách bàn giao chuyển cơ sở.", "Failed to load transfer handovers."));
    } finally {
      setLoading(false);
    }
  }, [facilityId, isVi]);

  useEffect(() => {
    loadHandovers();
  }, [loadHandovers]);

  useEffect(() => {
    staffSupportService
      .getEffectiveFeeRules(facilityId || undefined)
      .then((rows) => setEffectiveFeeRules(Array.isArray(rows) ? rows : []))
      .catch(() => setEffectiveFeeRules([]));
  }, [facilityId]);

  const openPanel = (item) => {
    if (expandedId === item.transferId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(item.transferId);
    setNotes("");
    setHasDamage(false);
    setDamageCost("");
    setPhotoUrls([]);
    setError("");
  };

  const handlePhotoUploaded = (uploaded) => {
    const url = uploaded?.url || (typeof uploaded === "string" ? uploaded : null);
    if (!url) return;
    setPhotoUrls((prev) => (prev.includes(url) ? prev : [...prev, url]));
  };

  const handleConfirmMoveOut = async (item) => {
    if (submitting) return;
    if (hasDamage && (!damageCost || Number(damageCost) <= 0)) {
      setError(tr("Vui lòng nhập số tiền hư hại > 0 đ khi đánh dấu có hư hại.", "Please enter a damage amount > 0 when reporting damage."));
      return;
    }
    setSubmitting(true);
    setError("");
    setFeedback(null);
    try {
      const res = await staffQrService.confirmAction({
        actionType: "transfer_move_out",
        transferRequestId: item.transferId,
        agreementId: item.agreementId,
        notes: notes.trim() || undefined,
        hasDamage,
        damageCost: hasDamage ? Number(damageCost) : null,
        photoUrls,
      });
      setFeedback({
        type: "move_out",
        message: res?.message || tr("Đã xác nhận dọn kho đi thành công.", "Source move-out confirmed."),
        chargeProposalId: res?.chargeProposalId || null,
      });
      setExpandedId(null);
      await loadHandovers();
      onTransferCompleted?.();
    } catch (err) {
      setError(err?.message || tr("Không thể xác nhận dọn kho đi.", "Unable to confirm source move-out."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmMoveIn = async (item) => {
    if (submitting) return;
    setSubmitting(true);
    setError("");
    setFeedback(null);
    try {
      const res = await staffQrService.confirmAction({
        actionType: "transfer_move_in",
        transferRequestId: item.transferId,
        agreementId: item.agreementId,
        unitId: item.toUnitId || undefined,
        notes: notes.trim() || undefined,
        photoUrls,
      });
      setFeedback({
        type: "move_in",
        message: res?.message || tr("Đã bàn giao kho mới và cấp mã PIN thành công.", "Destination move-in completed and PIN issued."),
        issuedPin: res?.issuedPin || null,
        unitCode: item.toUnitCode || `#${item.toUnitId || ""}`,
      });
      setExpandedId(null);
      await loadHandovers();
      onTransferCompleted?.();
    } catch (err) {
      setError(err?.message || tr("Không thể xác nhận nhận kho mới.", "Unable to confirm destination move-in."));
    } finally {
      setSubmitting(false);
    }
  };

  const copyPin = (pin) => {
    if (!pin) return;
    navigator.clipboard?.writeText(pin);
    setCopiedPin(true);
    setTimeout(() => setCopiedPin(false), 2000);
  };

  return (
    <div className="space-y-3.5 text-xs">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-extrabold text-zinc-950 dark:text-white flex items-center gap-1.5 min-w-0">
            <span className="material-symbols-outlined text-[18px] shrink-0 text-[#2563EB] dark:text-[#60A5FA]">local_shipping</span>
            <span className="truncate">{tr("Bàn giao Chuyển cơ sở", "Cross-Facility Handovers")}</span>
          </h3>
          <button
            type="button"
            onClick={loadHandovers}
            disabled={loading}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-2.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[14px]">refresh</span>
            <span>{tr("Làm mới", "Refresh")}</span>
          </button>
        </div>
        <p className="text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          {tr(
            "Nguồn: kiểm tra hiện trạng kho cũ & xác nhận dọn đi. Đích: bàn giao kho mới & cấp mã PIN 6 số.",
            "Source: inspect old unit & confirm move-out. Destination: handover new unit & issue 6-digit PIN."
          )}
        </p>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 text-emerald-950 dark:text-emerald-100 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              <span>{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-emerald-700 dark:text-emerald-300 hover:underline text-[11px] cursor-pointer"
            >
              {tr("Đóng", "Close")}
            </button>
          </div>

          {feedback.issuedPin && (
            <div className="rounded-md border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-[#121216] p-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                  {tr(
                    `Mã PIN 6 số mới cho ô kho ${feedback.unitCode} (cấp trực tiếp cho khách tại quầy):`,
                    `New 6-digit Smart Lock PIN for unit ${feedback.unitCode} (hand directly to customer):`
                  )}
                </p>
                <p className="mt-1 font-mono text-2xl font-black tracking-[0.22em] text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {feedback.issuedPin}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyPin(feedback.issuedPin)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 px-3 text-xs font-bold text-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">{copiedPin ? "check" : "content_copy"}</span>
                <span>{copiedPin ? tr("Đã sao chép", "Copied") : tr("Sao chép PIN", "Copy PIN")}</span>
              </button>
            </div>
          )}

          {feedback.chargeProposalId && (
            <p className="text-[11px] text-amber-800 dark:text-amber-300 font-semibold">
              {tr(
                `Đã gửi đề xuất phụ phí hư hại #${feedback.chargeProposalId} lên Quản lý cơ sở nguồn để phê duyệt.`,
                `Damage charge proposal #${feedback.chargeProposalId} sent to Source Facility Manager for review.`
              )}
            </p>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-md border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-3 text-rose-700 dark:text-rose-300 font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-6 text-center text-zinc-500 dark:text-zinc-400">{tr("Đang tải danh sách bàn giao chuyển cơ sở...", "Loading transfer handovers...")}</p>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8]/50 dark:bg-[#121216] p-6 text-center text-zinc-500 dark:text-zinc-400">
          {tr("Hiện chưa có yêu cầu chuyển cơ sở nào cần bàn giao tại cơ sở này.", "No cross-facility transfer handovers for this facility.")}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const meta = getStageMeta(item.stage, tr);
            const isExpanded = expandedId === item.transferId;
            const canMoveOut = item.stage === "awaiting_move_out";
            const canMoveIn = item.stage === "awaiting_move_in";

            return (
              <article
                key={item.transferId}
                className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8]/40 dark:bg-[#121216] p-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-extrabold text-zinc-950 dark:text-white">#{item.transferId}</span>
                      <span className="font-mono text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 break-all">{item.agreementNo}</span>
                      <span className={`inline-flex items-center whitespace-nowrap rounded-sm border px-2 py-0.5 text-[10px] font-bold ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                      {item.customerName} {item.customerPhone ? `· ${item.customerPhone}` : ""}
                    </p>
                  </div>

                  {(canMoveOut || canMoveIn) && (
                    <button
                      type="button"
                      onClick={() => openPanel(item)}
                      className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2.5 text-[11px] font-bold text-white cursor-pointer transition-colors whitespace-nowrap ${
                        canMoveOut ? "bg-amber-600 hover:bg-amber-700" : "bg-[#2563EB] hover:bg-[#1D4ED8]"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        {isExpanded ? "expand_less" : canMoveOut ? "output" : "input"}
                      </span>
                      <span>
                        {isExpanded
                          ? tr("Thu gọn", "Collapse")
                          : canMoveOut
                          ? tr("Xác nhận dọn đi", "Confirm Move-out")
                          : tr("Bàn giao & Cấp PIN", "Handover & PIN")}
                      </span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-2.5 text-[11px]">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-zinc-500 dark:text-zinc-400 shrink-0">{tr("Kho cũ:", "From:")}</span>
                      <strong className="font-mono text-xs text-zinc-950 dark:text-zinc-100">{item.fromUnitCode}</strong>
                    </div>
                    <p className="text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">{item.sourceFacilityName}</p>
                  </div>
                  <div className="min-w-0 space-y-0.5 sm:border-l sm:border-[#E4E6EC] dark:sm:border-zinc-800 sm:pl-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-zinc-500 dark:text-zinc-400 shrink-0">{tr("Kho mới:", "To:")}</span>
                      <strong className="font-mono text-xs text-[#2563EB] dark:text-[#60A5FA]">{item.toUnitCode || tr("Chờ gán", "Pending")}</strong>
                    </div>
                    <p className="text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                      {item.targetFacilityName}
                    </p>
                    {item.requestedUnitTypeName && (
                      <p className="text-[10px] font-medium text-zinc-400 dark:text-zinc-500">{item.requestedUnitTypeName}</p>
                    )}
                  </div>
                </div>

                {isExpanded && canMoveOut && (
                  <div className="rounded-md border border-amber-200 dark:border-amber-900/70 bg-white dark:bg-[#18181B] p-3.5 space-y-3">
                    <p className="font-bold text-amber-900 dark:text-amber-300">
                      {tr("Bước 1 — Nghiệm thu hiện trạng kho cũ trước khi khách rời cơ sở nguồn", "Step 1 — Inspect Old Unit Before Leaving Source Facility")}
                    </p>

                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-zinc-800 dark:text-zinc-200">
                      <input
                        type="checkbox"
                        checked={hasDamage}
                        onChange={(e) => setHasDamage(e.target.checked)}
                        className="h-4 w-4 rounded accent-amber-600"
                      />
                      <span>{tr("Phát hiện hư hại / mất khóa / vi phạm vệ sinh tại kho cũ (gửi đề xuất phụ phí lên Manager)", "Report old unit damage / broken lock (send charge proposal to Manager)")}</span>
                    </label>

                    {hasDamage && (
                      <div className="space-y-2 rounded-md border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-3">
                        {effectiveFeeRules.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            <span className="self-center text-[11px] font-semibold text-zinc-500">{tr("Chọn nhanh biểu phí:", "Active fees:")}</span>
                            {effectiveFeeRules.map((rule) => (
                              <button
                                key={rule.id}
                                type="button"
                                onClick={() => {
                                  setDamageCost(String(Math.round(Number(rule.amount))));
                                  if (!notes.trim()) setNotes(rule.reason || rule.code);
                                }}
                                className="rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#121216] px-2 py-1 text-[11px] font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-100 cursor-pointer"
                              >
                                + {rule.reason || rule.feeType} ({formatCurrency(Number(rule.amount))})
                              </button>
                            ))}
                          </div>
                        )}
                        <div>
                          <label className="mb-1 block font-semibold text-zinc-700 dark:text-zinc-300">
                            {tr("Số tiền phụ phí hư hại đề xuất (₫) *", "Proposed Damage Fee (VND) *")}
                          </label>
                          <input
                            type="number"
                            min="1000"
                            step="1000"
                            value={damageCost}
                            onChange={(e) => setDamageCost(e.target.value)}
                            placeholder="50000"
                            className="h-9 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 font-mono font-bold text-zinc-950 dark:text-zinc-100"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block font-semibold text-zinc-700 dark:text-zinc-300">
                        {tr("Ghi chú hiện trạng kho cũ", "Old Unit Inspection Notes")}
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={tr("VD: Khách đã dọn sạch đồ, cửa và ổ khóa nguyên vẹn...", "e.g., Unit emptied cleanly, door and lock intact...")}
                        className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] p-2 text-xs text-zinc-950 dark:text-zinc-100"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="block font-semibold text-zinc-700 dark:text-zinc-300">
                        {tr("Ảnh chụp hiện trạng / bằng chứng hư hại kho cũ (khuyến nghị)", "Old Unit Condition / Damage Photos (recommended)")}
                      </span>
                      <MediaUpload
                        label={tr("Tải ảnh hiện trạng kho cũ", "Upload old unit photos")}
                        accept="image/*"
                        multiple
                        disabled={submitting}
                        onUploaded={handlePhotoUploaded}
                      />
                      {photoUrls.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {photoUrls.map((u, i) => (
                            <img key={u} src={resolveMediaUrl(u) || u} alt={`#${i + 1}`} className="h-14 w-14 rounded border object-cover" />
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleConfirmMoveOut(item)}
                      className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-md bg-amber-600 hover:bg-amber-700 px-4 text-xs font-bold text-white cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-[16px]">check_circle</span>
                      <span>{submitting ? tr("Đang xử lý...", "Processing...") : tr("Xác nhận dọn kho đi (Đang vận chuyển)", "Confirm Move-out (In Transit)")}</span>
                    </button>
                  </div>
                )}

                {isExpanded && canMoveIn && (
                  <div className="rounded-md border border-blue-200 dark:border-blue-900/70 bg-white dark:bg-[#18181B] p-3.5 space-y-3">
                    <p className="font-bold text-[#1D4ED8] dark:text-[#60A5FA]">
                      {tr(`Bước 2 — Kiểm tra & Bàn giao ô kho mới ${item.toUnitCode || ""} tại cơ sở đích`, `Step 2 — Inspect & Handover New Unit ${item.toUnitCode || ""} at Destination`)}
                    </p>

                    <div>
                      <label className="mb-1 block font-semibold text-zinc-700 dark:text-zinc-300">
                        {tr("Ghi chú bàn giao kho mới", "New Unit Handover Notes")}
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={tr("VD: Đã bàn giao ô kho sạch sẽ, khóa điện tử hoạt động tốt...", "e.g., Clean unit handed over, smart keypad verified...")}
                        className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] p-2 text-xs text-zinc-950 dark:text-zinc-100"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="block font-semibold text-zinc-700 dark:text-zinc-300">
                        {tr("Ảnh chụp hiện trạng kho mới trước bàn giao (làm mốc đối chiếu khi trả kho)", "Pre-Handover Baseline Photos of New Unit")}
                      </span>
                      <MediaUpload
                        label={tr("Tải ảnh hiện trạng kho mới", "Upload new unit photos")}
                        accept="image/*"
                        multiple
                        disabled={submitting}
                        onUploaded={handlePhotoUploaded}
                      />
                      {photoUrls.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {photoUrls.map((u, i) => (
                            <img key={u} src={resolveMediaUrl(u) || u} alt={`#${i + 1}`} className="h-14 w-14 rounded border object-cover" />
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleConfirmMoveIn(item)}
                      className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-md bg-[#047857] hover:bg-[#065f46] px-4 text-xs font-bold text-white cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-[16px]">vpn_key</span>
                      <span>{submitting ? tr("Đang bàn giao...", "Completing...") : tr("Hoàn tất bàn giao & Cấp mã PIN mới", "Complete Move-in & Issue New PIN")}</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
