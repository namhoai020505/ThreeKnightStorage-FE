import { useLanguage } from "../context/LanguageContext";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import staffSupportService from "../api/staffSupportService";
import mediaService from "../api/mediaService";

function todayLocalIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getIncidentFeeTypeLabel(feeType, isVi) {
  switch (String(feeType || "").toLowerCase()) {
    case "lost_key_fee":
      return isVi ? "Phí mất chìa / ổ khóa" : "Lost Key / Lock Fee";
    case "damage_fee":
      return isVi ? "Phí hư hỏng" : "Damage Fee";
    case "maintenance_fee":
      return isVi ? "Phí bảo trì" : "Maintenance Fee";
    default:
      return isVi ? "Phụ phí sự cố" : "Incident Fee";
  }
}

function formatDateVi(iso) {
  if (!iso) return "";
  const parts = String(iso).slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function StaffTicketCharge({ ticketId, facilityId, onChargeProposed, onProposed }) {
  const { t, lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const fieldId = useId();
  const lock = useRef(false);
  const [feeRules, setFeeRules] = useState([]);
  const [feeRulesLoading, setFeeRulesLoading] = useState(true);
  const [selectedFeeRuleId, setSelectedFeeRuleId] = useState("");
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [charge, setCharge] = useState(null);

  useEffect(() => {
    let active = true;
    setFeeRulesLoading(true);
    staffSupportService
      .getEffectiveFeeRules(facilityId)
      .then((rows) => {
        if (!active) return;
        const today = todayLocalIso();
        // Chỉ hiển thị các biểu phí thực sự đang trong thời gian áp dụng hôm nay (không hiện biểu phí tương lai / hết hạn)
        const effectiveOnly = (Array.isArray(rows) ? rows : []).filter((r) => {
          const from = String(r?.validFrom || "").slice(0, 10);
          const to = r?.validTo ? String(r.validTo).slice(0, 10) : null;
          return from && from <= today && (!to || to > today) && Number(r?.amount) > 0;
        });
        setFeeRules(effectiveOnly);
      })
      .catch(() => {
        if (active) setFeeRules([]);
      })
      .finally(() => {
        if (active) setFeeRulesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [facilityId]);

  const selectedFeeRule = useMemo(
    () => feeRules.find((r) => String(r.id) === String(selectedFeeRuleId)) || null,
    [feeRules, selectedFeeRuleId]
  );

  function handleSelectFeeRule(nextId) {
    setSelectedFeeRuleId(nextId);
    if (!nextId) return;
    const rule = feeRules.find((r) => String(r.id) === String(nextId));
    if (!rule) return;

    const baseLabel = getIncidentFeeTypeLabel(rule.feeType, isVi);
    const ruleReason = rule.reason ? String(rule.reason).trim() : "";
    setAmount(String(Math.round(Number(rule.amount))));
    setReason(ruleReason ? `${baseLabel} — ${ruleReason}` : baseLabel);
    if (!description.trim() && ruleReason) {
      setDescription(ruleReason);
    }
    setError("");
  }

  async function handlePhotoFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError("");
    try {
      const res = await mediaService.upload(file);
      if (res?.url) {
        setPhotoUrl(res.url);
      }
    } catch (err) {
      setError(err.message || tr("Tải ảnh bằng chứng thất bại.", "Failed to upload evidence photo."));
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (lock.current) return;
    setError("");
    const numericAmount = Number(amount);
    if (!amount.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError(tr("Vui lòng nhập số tiền phụ phí hợp lệ lớn hơn 0 đ.", "Please enter a valid charge amount greater than 0."));
      return;
    }
    if (!reason.trim() && !description.trim()) {
      setError(tr("Vui lòng nhập lý do hoặc mô tả chi tiết cho khoản phụ phí đề xuất.", "Please enter a reason or detailed description for the proposed charge."));
      return;
    }

    lock.current = true;
    setSubmitting(true);
    setCharge(null);
    try {
      const result = await staffSupportService.proposeCharge(ticketId, {
        amount: numericAmount,
        reason: reason.trim() || description.trim(),
        description: description.trim() || reason.trim(),
        photoUrl: photoUrl.trim() || undefined,
        chargeType: selectedFeeRule?.feeType || undefined,
        feeRuleId: selectedFeeRule ? selectedFeeRule.id : undefined,
      });
      const createdProposal = result || {
        amount: numericAmount,
        description: description.trim() || reason.trim(),
        status: "pending",
      };
      setCharge(createdProposal);
      setSelectedFeeRuleId("");
      setReason("");
      setDescription("");
      setAmount("");
      setPhotoUrl("");
      onChargeProposed?.(createdProposal);
      onProposed?.(createdProposal);
    } catch (err) {
      setError(err.message || tr("Không thể gửi đề xuất phụ phí. Vui lòng thử lại.", "Unable to submit charge proposal. Please try again."));
    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  }

  return (
    <section className="mt-3 rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/40 dark:bg-amber-950/25 p-4 text-xs">
      <div className="flex items-center gap-1.5 font-display font-bold text-amber-900 dark:text-amber-300 mb-1">
        <span className="material-symbols-outlined text-amber-700 dark:text-amber-400 text-[18px]">receipt_long</span>
        <span>{tr("Đề xuất thu phụ phí / Bồi thường", "Propose Extra Charge / Damage Fee")}</span>
      </div>
      <p className="text-[11px] text-amber-800 dark:text-amber-200/80 mb-3">
        {tr(
          "Gửi đề xuất thu phụ phí phát sinh (khách làm hỏng ổ khóa, trầy xước, xả rác...) để Quản lý cơ sở xem xét phê duyệt.",
          "Submit an incidental charge proposal (broken lock, scratches, trash cleanup, etc.) for Facility Manager review and approval."
        )}
      </p>

      <form onSubmit={handleSubmit} aria-busy={submitting} className="space-y-3">
        <fieldset disabled={submitting} className="space-y-3">
          {/* Chọn nhanh từ Biểu phí hệ thống đang có hiệu lực hôm nay */}
          <div>
            <label htmlFor={`${fieldId}-fee-rule`} className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {tr("Chọn nhanh từ Biểu phí hệ thống đang áp dụng", "Quick-select from Currently Effective Fee Schedule")}
            </label>
            {feeRulesLoading ? (
              <div className="flex h-10 items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white/80 dark:bg-[#121216] px-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                {tr("Đang tải biểu phí đang áp dụng hôm nay...", "Loading effective fee rules...")}
              </div>
            ) : feeRules.length > 0 ? (
              <>
                <select
                  id={`${fieldId}-fee-rule`}
                  value={selectedFeeRuleId}
                  onChange={(e) => handleSelectFeeRule(e.target.value)}
                  className="h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 text-xs font-semibold text-zinc-950 dark:text-zinc-100 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none"
                >
                  <option value="">
                    {tr("— Nhập thủ công / Không chọn biểu phí mẫu —", "— Manual entry / Custom amount —")}
                  </option>
                  {feeRules.map((rule) => {
                    const typeLabel = getIncidentFeeTypeLabel(rule.feeType, isVi);
                    const scopeLabel = rule.facilityName
                      ? rule.facilityName
                      : tr("Toàn hệ thống", "System-wide");
                    const reasonPart = rule.reason ? ` (${rule.reason})` : "";
                    return (
                      <option key={rule.id} value={String(rule.id)}>
                        {`${typeLabel}${reasonPart} — ${formatCurrency(Number(rule.amount))} · ${scopeLabel}`}
                      </option>
                    );
                  })}
                </select>
                {selectedFeeRule && (
                  <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                    <span className="material-symbols-outlined text-[14px] text-emerald-600 dark:text-emerald-400">verified</span>
                    <span>
                      {tr("Đang áp dụng từ", "Effective from")}{" "}
                      <strong className="font-mono tabular-nums">{formatDateVi(selectedFeeRule.validFrom)}</strong>
                      {selectedFeeRule.validTo ? (
                        <>
                          {" "}
                          {tr("đến", "to")}{" "}
                          <strong className="font-mono tabular-nums">{formatDateVi(selectedFeeRule.validTo)}</strong>
                        </>
                      ) : null}
                      {" · "}
                      {tr("Mức chuẩn", "Standard rate")}{" "}
                      <strong className="font-mono tabular-nums">{formatCurrency(Number(selectedFeeRule.amount))}</strong>
                      {amount.trim() && Number(amount) !== Number(selectedFeeRule.amount)
                        ? ` (${tr("đã chỉnh sửa thủ công", "manually adjusted")})`
                        : ` (${tr("có thể sửa tay số tiền nếu cần", "editable if actual cost differs")})`}
                    </span>
                  </p>
                )}
              </>
            ) : (
              <p className="rounded-md border border-dashed border-amber-300 dark:border-amber-800/70 bg-white/70 dark:bg-[#121216]/70 px-3 py-2 text-[11px] text-zinc-600 dark:text-zinc-400">
                {tr(
                  "Hiện chưa có biểu phí sự cố (mất chìa/ổ khóa, hư hỏng, bảo trì) nào đang trong thời gian hiệu lực hôm nay. Các mức phí hẹn ngày tương lai sẽ tự động hiện khi đến ngày áp dụng; bạn có thể nhập số tiền thủ công bên dưới.",
                  "No incident fee rules (lost key/lock, damage, maintenance) are currently effective today. Scheduled future fees will appear automatically once effective; you may enter a manual amount below."
                )}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${fieldId}-amount`} className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {tr("Số tiền phụ phí đề xuất (₫) *", "Proposed Charge Amount (VND) *")}
              </label>
              <input
                id={`${fieldId}-amount`}
                type="number"
                min="1000"
                step="1000"
                required
                placeholder={tr("Ví dụ: 200000", "e.g., 200000")}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 font-mono tabular-nums text-xs font-bold text-zinc-950 dark:text-zinc-100 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor={`${fieldId}-reason`} className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                {tr("Lý do / Phân loại hư hại *", "Reason / Damage Category *")}
              </label>
              <input
                id={`${fieldId}-reason`}
                type="text"
                required
                placeholder={tr("Ví dụ: Hỏng ổ khóa cửa cuốn, xả rác tồn...", "e.g., Broken roller door lock, leftover trash...")}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 text-xs text-zinc-950 dark:text-zinc-100 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor={`${fieldId}-desc`} className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {tr("Mô tả chi tiết nguyên nhân & hiện trạng *", "Detailed Cause & Condition Description *")}
            </label>
            <textarea
              id={`${fieldId}-desc`}
              rows={2}
              required
              placeholder={tr("Ghi rõ chi tiết hư hại do khách hàng gây ra và căn cứ tính phí...", "Describe customer-caused damage and basis for the fee...")}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] p-2.5 text-xs text-zinc-950 dark:text-zinc-100 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none resize-none"
            />
          </div>

          <div>
            <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">{tr("Ảnh bằng chứng hiện trường (tùy chọn)", "On-site Evidence Photo (optional)")}</span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 cursor-pointer transition-colors">
                <span className="material-symbols-outlined text-[16px] text-[#2563EB] dark:text-blue-400">upload_file</span>
                <span>{uploadingPhoto ? tr("Đang tải ảnh...", "Uploading...") : tr("Chọn ảnh chụp hiện trường", "Choose Evidence Photo")}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingPhoto}
                  onChange={handlePhotoFileChange}
                  className="hidden"
                />
              </label>
              {photoUrl && (
                <div className="flex items-center gap-2">
                  <img src={photoUrl} alt={tr("Bằng chứng", "Evidence")} className="h-8 w-8 rounded-md object-cover border border-[#D4D7DF] dark:border-zinc-700" />
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                    <span className="material-symbols-outlined text-[14px]">check_circle</span>
                    <span>{tr("Đã tải ảnh lên", "Uploaded")}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setPhotoUrl("")}
                    className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    {t("common.delete", tr("Xóa", "Delete"))}
                  </button>
                </div>
              )}
            </div>
          </div>

          {error && <p className="text-rose-600 dark:text-rose-400 text-[11px] font-semibold">{error}</p>}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || !amount.trim() || !reason.trim()}
              className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-amber-600 hover:bg-amber-700 px-4 text-xs font-bold text-white transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">send</span>
              <span>{submitting ? tr("Đang gửi đề xuất...", "Submitting...") : tr("Nộp đề xuất phụ phí cho Manager duyệt", "Submit Charge Proposal for Approval")}</span>
            </button>
          </div>
        </fieldset>
      </form>

      {charge && (
        <div className="mt-3 rounded-md border border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-950 dark:text-emerald-200 space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
            <span className="material-symbols-outlined text-[17px] text-emerald-600 dark:text-emerald-400">check_circle</span>
            <span>{t("tickets.charge_sent", tr("Đã gửi đề xuất thu phụ phí thành công!", "Charge proposal submitted successfully!"))}</span>
          </div>
          <p className="text-[11px] text-emerald-900 dark:text-emerald-200/90">
            {tr("Số tiền đề xuất:", "Proposed amount:")} <strong className="font-mono tabular-nums">{formatCurrency(charge.amount)}</strong>. {tr("Trạng thái:", "Status:")}{" "}
            <em>{t("tickets.pending_manager_approval", tr("Chờ Quản lý phê duyệt", "Pending Manager approval"))}</em>.
          </p>
        </div>
      )}
    </section>
  );
}
