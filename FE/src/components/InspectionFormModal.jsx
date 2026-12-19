import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import staffInspectionService from "../api/staffInspectionService";
import staffMoveOutService from "../api/staffMoveOutService";
import staffSupportService from "../api/staffSupportService";
import staffRentalApi from "../services/api/staffRentalApi";
import MediaUpload from "./MediaUpload";
import { collectUniqueMediaUrls, resolveMediaUrl } from "../utils/mediaUrl";

function formatMoney(amount) {
  if (amount == null || isNaN(amount)) return "0 ₫";
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount);
}

function formatInspectionErrorMessage(err, isVi) {
  const tr = (vi, en) => (isVi ? vi : en);
  if (!err) return tr("Đã xảy ra lỗi khi gửi biên bản. Vui lòng thử lại.", "An error occurred while submitting the inspection report. Please try again.");
  const msg = typeof err === "string" ? err : err.message || "";
  const lower = msg.toLowerCase();

  if (lower.includes("condition") || lower.includes("điều kiện")) {
    return tr(
      `Vui lòng kiểm tra tình trạng nghiệm thu kho hoặc tình trạng hư hại của từng hạng mục. Chi tiết: ${msg}`,
      `Please verify the unit inspection condition or each damage item condition. Details: ${msg}`
    );
  }
  if (lower.includes("ck__move_out_request") || lower.includes("finalized")) {
    return tr(
      "Hợp đồng trả kho đã được xử lý hoặc đã hoàn tất biên bản trước đó.",
      "This move-out agreement has already been processed or finalized."
    );
  }
  if (lower.includes("status transition") || lower.includes("51052")) {
    return tr(
      "Trạng thái hợp đồng chưa sẵn sàng chuyển giao (cần hoàn tất thanh toán hoặc chuyển sang trạng thái nghiệm thu).",
      "Agreement status is not ready for handover (payment completion or inspection state required)."
    );
  }
  if (lower.includes("trg_refunds_guard") || lower.includes("refund agreement must match")) {
    return tr(
      "Không tìm thấy thanh toán tiền cọc hợp lệ để tạo lệnh hoàn cọc. Vui lòng liên hệ Quản lý cơ sở.",
      "No valid deposit payment found to generate a refund. Please contact the Facility Manager."
    );
  }
  if (lower.includes("unit_allocations") || lower.includes("ck__unit_allocations")) {
    return tr(
      "Lỗi xung đột phân bổ kho. Hệ thống đã tự động điều chỉnh.",
      "Unit allocation conflict detected. The system has automatically adjusted it."
    );
  }
  return msg || tr("Không thể gửi biên bản kiểm tra. Vui lòng thử lại.", "Unable to submit inspection report. Please try again.");
}

function cleanUnitCode(code) {
  if (!code || code === "N/A") return "—";
  let s = String(code).trim();
  s = s.replace(/^(Unit|Ô kho|Kho)\s*/i, "");
  s = s.replace(/-(PENDING|INSPECT|OCCUPIED|AVAILABLE|CLEANING|MAINTENANCE|RESERVED|RENTED|VACANT).*$/i, "");
  return s.trim() || "—";
}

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

export default function InspectionFormModal({ inspection, submitMode, isOpen, onClose, onSuccess }) {
  const { t, formatCurrency, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const formatMoney = (amount) => formatCurrency(Number(amount || 0));
  const [effectiveFeeRules, setEffectiveFeeRules] = useState([]);
  const deposit = Number(
    inspection?.depositAmount ??
    inspection?.deposit ??
    inspection?.securityDeposit ??
    0
  );

  const [hasDamage, setHasDamage] = useState(false);
  const [damageItems, setDamageItems] = useState(() => [
    {
      itemName: "",
      cost: "",
      condition: "damaged",
      notes: "",
    },
  ]);
  const [manualDamageCost, setManualDamageCost] = useState("");
  const [evidenceUrls, setEvidenceUrls] = useState([]);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [handoverBaseline, setHandoverBaseline] = useState(() => inspection?.handoverBaseline || null);
  const [baselineLoading, setBaselineLoading] = useState(false);
  const [zoomedPhoto, setZoomedPhoto] = useState(null);

  useEffect(() => {
    if (!isOpen || !inspection) return undefined;
    let active = true;

    if (inspection.handoverBaseline) {
      setHandoverBaseline(inspection.handoverBaseline);
      setBaselineLoading(false);
      return undefined;
    }

    if (!inspection.agreementId) {
      setHandoverBaseline(null);
      setBaselineLoading(false);
      return undefined;
    }

    setBaselineLoading(true);
    staffRentalApi
      .getAgreementHandoverComparison(inspection.agreementId)
      .then((res) => {
        if (active) setHandoverBaseline(res?.checkInInspection || null);
      })
      .catch(() => {
        if (active) setHandoverBaseline(null);
      })
      .finally(() => {
        if (active) setBaselineLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, inspection]);

  useEffect(() => {
    if (!isOpen || !inspection) return undefined;
    let active = true;
    staffSupportService
      .getEffectiveFeeRules(inspection?.facilityId)
      .then((rows) => {
        if (!active) return;
        const today = todayLocalIso();
        const effectiveOnly = (Array.isArray(rows) ? rows : []).filter((r) => {
          const from = String(r?.validFrom || "").slice(0, 10);
          const to = r?.validTo ? String(r.validTo).slice(0, 10) : null;
          return from && from <= today && (!to || to > today) && Number(r?.amount) > 0;
        });
        setEffectiveFeeRules(effectiveOnly);
      })
      .catch(() => {
        if (active) setEffectiveFeeRules([]);
      });
    return () => {
      active = false;
    };
  }, [isOpen, inspection?.facilityId]);

  const effectiveDamagePresets = useMemo(
    () =>
      effectiveFeeRules.map((rule) => {
        const baseLabel = getIncidentFeeTypeLabel(rule.feeType, isVi);
        const ruleReason = rule.reason ? String(rule.reason).trim() : "";
        return {
          id: rule.id,
          itemName: ruleReason ? `${baseLabel} — ${ruleReason}` : baseLabel,
          cost: String(Math.round(Number(rule.amount))),
          condition: "damaged",
          notes: ruleReason || "",
        };
      }),
    [effectiveFeeRules, isVi]
  );

  const baselinePhotoUrls = useMemo(
    () =>
      collectUniqueMediaUrls(
        handoverBaseline?.photoUrls,
        (handoverBaseline?.items || []).map((it) => it?.photoUrl)
      ),
    [handoverBaseline]
  );

  // Tính tổng chi phí hư hại
  const calculatedDamageCost = useMemo(() => {
    if (!hasDamage) return 0;
    if (manualDamageCost !== "" && !isNaN(Number(manualDamageCost))) {
      return Math.max(0, Number(manualDamageCost));
    }
    return damageItems.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);
  }, [hasDamage, manualDamageCost, damageItems]);

  // Box tính toán thời gian thực
  const calculation = useMemo(() => {
    if (!hasDamage) {
      return {
        hasDamage: false,
        damageCost: 0,
        refundAmount: deposit,
        penaltyAmount: 0,
        isOverDeposit: false,
      };
    }

    const damage = calculatedDamageCost;
    if (damage <= deposit) {
      return {
        hasDamage: true,
        damageCost: damage,
        refundAmount: deposit - damage,
        penaltyAmount: 0,
        isOverDeposit: false,
      };
    }

    // Khi DamageCost > Deposit
    return {
      hasDamage: true,
      damageCost: damage,
      refundAmount: 0,
      penaltyAmount: damage - deposit,
      isOverDeposit: true,
    };
  }, [hasDamage, calculatedDamageCost, deposit]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        if (zoomedPhoto) {
          setZoomedPhoto(null);
        } else if (!submitting) {
          onClose?.();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, submitting, onClose, zoomedPhoto]);

  if (!isOpen || !inspection) return null;

  function handleAddPresetItem(preset) {
    setDamageItems((prev) => {
      if (prev.length === 1 && !String(prev[0]?.itemName || "").trim() && !String(prev[0]?.cost || "").trim()) {
        return [{ itemName: preset.itemName, cost: preset.cost, condition: preset.condition, notes: preset.notes }];
      }
      return [...prev, { itemName: preset.itemName, cost: preset.cost, condition: preset.condition, notes: preset.notes }];
    });
    setManualDamageCost(""); // reset manual override when modifying items list
  }

  function handleAddItem() {
    setDamageItems((prev) => [
      ...prev,
      { itemName: "", cost: "", condition: "damaged", notes: "" },
    ]);
    setManualDamageCost("");
  }

  function handleRemoveItem(index) {
    setDamageItems((prev) => prev.filter((_, i) => i !== index));
    setManualDamageCost("");
  }

  function handleUpdateItem(index, key, val) {
    setDamageItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [key]: val } : item))
    );
    setManualDamageCost("");
  }

  function handleAddPhoto(uploaded) {
    const url = uploaded?.url || (typeof uploaded === "string" ? uploaded : null);
    if (!url) return;
    setEvidenceUrls((prev) => [...prev, url]);
  }

  function handleRemovePhoto(index) {
    setEvidenceUrls((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (hasDamage && calculation.damageCost > 0 && damageItems.length === 0 && !manualDamageCost) {
      setError(tr("Vui lòng ghi rõ hạng mục hư hỏng hoặc nhập tổng chi phí đền bù.", "Please specify damage items or enter the total damage cost."));
      return;
    }

    if (hasDamage) {
      const invalidItem = damageItems.find((it) => !it.itemName?.trim());
      if (invalidItem) {
        setError(tr("Vui lòng nhập tên cụ thể cho tất cả các hạng mục hư hỏng (VD: Hỏng ổ khóa, Vệ sinh rác...).", "Please enter a name for all damage items (e.g., Broken lock, Trash cleanup...)."));
        return;
      }
      if (evidenceUrls.length === 0) {
        setError(
          tr(
            "Bắt buộc chụp và tải lên tối thiểu 1 ảnh hiện trường làm bằng chứng khi ghi nhận hư hại / cần vệ sinh lúc trả kho.",
            "At least 1 on-site photo is required as evidence when reporting damage or cleaning charges at move-out."
          )
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const hasManualOverride = manualDamageCost !== "" && !isNaN(Number(manualDamageCost));
      const resolvedDamageItems = hasDamage
        ? hasManualOverride
          ? [
              {
                itemName:
                  damageItems.map((it) => it.itemName?.trim()).filter(Boolean).join(", ") ||
                  tr("Chi phí hư hại tổng hợp", "Combined damage charges"),
                cost: Number(calculation.damageCost || 0),
                chargeAmount: Number(calculation.damageCost || 0),
                notes: notes.trim() || damageItems.map((it) => it.notes?.trim()).filter(Boolean).join("; "),
                condition: "damaged",
                photoUrl: evidenceUrls[0] || null,
              },
            ]
          : damageItems.map((item, idx) => ({
              itemName: item.itemName.trim(),
              cost: Number(item.cost || 0),
              chargeAmount: Number(item.cost || 0),
              notes: item.notes?.trim() || "",
              condition: item.condition === "missing" ? "missing" : "damaged",
              photoUrl: evidenceUrls[idx] || evidenceUrls[0] || null,
            }))
        : [];

      const payload = {
        hasDamage,
        overallCondition: hasDamage ? "Damaged" : "Good",
        condition: hasDamage ? "damaged" : "good",
        damageCost: Number(calculation.damageCost || 0),
        refundAmount: Number(calculation.refundAmount || 0),
        penaltyAmount: Number(calculation.penaltyAmount || 0),
        notes: notes.trim(),
        summary: notes.trim() || (hasDamage ? tr("Kho có hư hại / cần xử lý", "Unit has damage / requires attention") : tr("Kho sạch sẽ, không hư hại", "Unit is clean and undamaged")),
        damageItems: resolvedDamageItems,
        damageItemNames: hasDamage
          ? resolvedDamageItems.map((item) => item.itemName).filter(Boolean)
          : [],
        evidenceUrls,
        photoUrls: evidenceUrls,
        moveOutRequestId: inspection.moveOutRequestId ?? null,
        agreementId: inspection.agreementId ?? null,
      };

      const useMoveOutEndpoint =
        submitMode === "moveout" ||
        (Boolean(inspection.moveOutRequestId) && inspection.hasExistingInspection === false);

      const result = useMoveOutEndpoint
        ? await staffMoveOutService.inspect(inspection.moveOutRequestId ?? inspection.id, payload)
        : await staffInspectionService.submitInspection(inspection.id, payload);
      if (onSuccess) {
        const res = result || payload;
        const normalizedDamage = Number(res.totalDamageCharges ?? res.damageCost ?? payload.damageCost ?? 0);
        const normalizedPenalty = Number(res.extraPenalty ?? res.penaltyAmount ?? payload.penaltyAmount ?? 0);
        const normalizedRefund = Number(res.refundAmount ?? payload.refundAmount ?? 0);
        onSuccess({
          ...res,
          damageCost: normalizedDamage,
          totalDamageCharges: normalizedDamage,
          extraPenalty: normalizedPenalty,
          penaltyAmount: normalizedPenalty,
          refundAmount: normalizedRefund,
          hasDamage: normalizedDamage > 0 || Boolean(payload.hasDamage),
        });
      }
      onClose();
    } catch (err) {
      setError(formatInspectionErrorMessage(err, isVi));
    } finally {
      setSubmitting(false);
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspection-modal-title"
      data-lenis-prevent
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) {
          onClose?.();
        }
      }}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs overflow-hidden"
    >
      <div
        data-lenis-prevent
        className="relative flex w-full max-w-2xl max-h-[90dvh] flex-col overflow-hidden rounded-lg bg-white dark:bg-[#18181B] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800 text-zinc-950 dark:text-zinc-100"
      >
        {/* Header (Pinned) */}
        <div className="shrink-0 px-6 pt-5 pb-3 border-b border-[#E4E6EC] dark:border-zinc-800 bg-white dark:bg-[#18181B]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[24px] text-zinc-950 dark:text-zinc-100">
                  fact_check
                </span>
                <h2 id="inspection-modal-title" className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                  {tr("Biên bản kiểm tra trả kho · Ô kho", "Move-out Inspection Report · Unit")}{" "}
                  <span className="font-mono tabular-nums">{cleanUnitCode(inspection.unitCode && inspection.unitCode !== "N/A" ? inspection.unitCode : (inspection.storageUnitCode || "—"))}</span>
                </h2>
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {tr("Hợp đồng", "Agreement")}: <strong className="font-mono tabular-nums text-zinc-800 dark:text-zinc-200">{inspection.agreementNo || `#${inspection.id}`}</strong>
                {inspection.customerName && ` · ${tr("Khách hàng", "Customer")}: ${inspection.customerName}`}
                {inspection.customerPhone && <> (<span className="font-mono tabular-nums">{inspection.customerPhone}</span>)</>}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>

          {/* Thông tin tiền cọc ban đầu */}
          <div className="mt-3 flex items-center justify-between rounded-md bg-[#F4F5F8] dark:bg-[#121216] p-3 text-xs border border-[#E4E6EC] dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-zinc-500 dark:text-zinc-400">lock</span>
              <span className="text-zinc-600 dark:text-zinc-400 font-medium">{tr("Tiền đặt cọc ban đầu:", "Initial security deposit:")}</span>
            </div>
            <span className="font-mono tabular-nums text-sm font-extrabold text-zinc-950 dark:text-zinc-100">
              {formatMoney(deposit)}
            </span>
          </div>

          {/* Thông tin tài khoản ngân hàng nhận hoàn cọc của khách (để Staff đối chiếu, Manager duyệt & chuyển khoản) */}
          {(() => {
            let bank = null;
            if (inspection.bankName || inspection.bankAccountNo || inspection.bankAccountHolder) {
              bank = {
                bankName: inspection.bankName || "",
                accountNo: inspection.bankAccountNo || "",
                accountHolder: inspection.bankAccountHolder || "",
              };
            } else if (typeof inspection.reason === "string" && inspection.reason.trim()) {
              let str = inspection.reason.trim();
              if (str.includes('\\"')) str = str.replace(/\\"/g, '"');
              if (str.startsWith("{") && str.endsWith("}")) {
                try {
                  const p = JSON.parse(str);
                  if (p.bank || p.acc || p.holder) {
                    bank = { bankName: p.bank || "", accountNo: p.acc || "", accountHolder: p.holder || "" };
                  }
                } catch {
                  // ignore
                }
              } else if (str.includes("BANK:") || str.includes("ACC:")) {
                const parts = str.split("|");
                bank = {
                  bankName: parts.find((p) => p.startsWith("BANK:"))?.replace("BANK:", "").trim() || "",
                  accountNo: parts.find((p) => p.startsWith("ACC:"))?.replace("ACC:", "").trim() || "",
                  accountHolder: parts.find((p) => p.startsWith("NAME:"))?.replace("NAME:", "").trim() || "",
                };
              }
            }
            if (!bank) return null;
            return (
              <div className="mt-2 rounded-md border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/60 dark:bg-emerald-950/25 px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                  <span className="material-symbols-outlined text-[16px]">account_balance</span>
                  <span>{tr("TK nhận hoàn cọc (gửi Quản lý duyệt & CK):", "Refund Bank Account (for Manager payout):")}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-zinc-800 dark:text-zinc-200">
                  {bank.bankName && <strong>{bank.bankName}</strong>}
                  {bank.accountNo && (
                    <span className="font-mono tabular-nums font-bold bg-white dark:bg-[#121216] px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-800 text-zinc-950 dark:text-zinc-100">
                      {bank.accountNo}
                    </span>
                  )}
                  {bank.accountHolder && <span className="font-semibold">{bank.accountHolder}</span>}
                </div>
              </div>
            );
          })()}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 min-h-0 flex-col">
          {/* Scrollable Body */}
          <div
            data-lenis-prevent
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-4 space-y-4"
          >
          {/* ĐỐI CHIẾU ẢNH HIỆN TRẠNG TRƯỚC BÀN GIAO (BEFORE-HANDOVER BASELINE) */}
          <div className="rounded-lg border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/45 dark:bg-indigo-950/20 p-4 text-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-display font-bold uppercase tracking-wide text-indigo-950 dark:text-indigo-200">
                <span className="material-symbols-outlined text-[17px] text-[#2563EB] dark:text-[#60A5FA]">compare</span>
                <span>{tr("Đối chiếu ảnh hiện trạng trước bàn giao (Check-in)", "Pre-Handover Condition Baseline (Check-in)")}</span>
              </div>
              {handoverBaseline?.inspectedAt && (
                <span className="font-mono text-[11px] tabular-nums text-indigo-700 dark:text-indigo-300">
                  {new Date(handoverBaseline.inspectedAt).toLocaleString(isVi ? "vi-VN" : "en-US")}
                </span>
              )}
            </div>

            {baselineLoading ? (
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {tr("Đang tải ảnh hiện trạng bàn giao gốc...", "Loading pre-handover baseline photos...")}
              </p>
            ) : baselinePhotoUrls.length > 0 ? (
              <>
                {(handoverBaseline?.summary || handoverBaseline?.inspectedByName) && (
                  <p className="text-[11px] text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    {handoverBaseline.inspectedByName && (
                      <strong className="text-zinc-950 dark:text-zinc-100">{handoverBaseline.inspectedByName}: </strong>
                    )}
                    {handoverBaseline.summary || tr("Ảnh chụp ô kho trống trước khi bàn giao cho khách.", "Empty unit baseline photos captured prior to handover.")}
                  </p>
                )}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {baselinePhotoUrls.map((rawUrl, idx) => {
                    const src = resolveMediaUrl(rawUrl) || rawUrl;
                    return (
                      <button
                        key={rawUrl}
                        type="button"
                        onClick={() => setZoomedPhoto({ src, label: tr(`Ảnh bàn giao gốc #${idx + 1}`, `Baseline photo #${idx + 1}`) })}
                        className="group relative aspect-[4/3] overflow-hidden rounded-md border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-[#121216] cursor-zoom-in"
                      >
                        <img
                          src={src}
                          alt={tr(`Ảnh bàn giao gốc #${idx + 1}`, `Pre-handover photo #${idx + 1}`)}
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                        <span className="absolute bottom-1 left-1 rounded-sm bg-black/70 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          #{idx + 1}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400 italic">
                {tr(
                  "Hợp đồng này chưa có ảnh hiện trạng trước bàn giao (hợp đồng check-in trước khi áp dụng quy chuẩn ảnh bàn giao).",
                  "No pre-handover baseline photos found for this agreement (legacy check-in)."
                )}
              </p>
            )}
          </div>

          {/* Toggle: Kho có bị hư hại / bẩn không? */}
          <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4 space-y-2">
            <label className="block font-display text-xs font-bold text-zinc-950 dark:text-zinc-100 uppercase tracking-wide">
              {tr("Hiện trạng nghiệm thu: Kho có bị hư hại / bẩn không? *", "Inspection Condition: Is the unit damaged or dirty? *")}
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
              {/* Option: Không hư hại */}
              <button
                type="button"
                onClick={() => {
                  setHasDamage(false);
                  setManualDamageCost("");
                }}
                className={`flex h-11 items-center justify-center gap-2 rounded-md px-3 border text-xs font-bold transition-colors cursor-pointer ${
                  !hasDamage
                    ? "border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/40"
                    : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-600 dark:text-zinc-400 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800"
                }`}
              >
                <span className="material-symbols-outlined text-[18px] text-emerald-600 dark:text-emerald-400">
                  check_circle
                </span>
                <span>{tr("Không (Kho nguyên vẹn & sạch)", "No (Clean & intact)")}</span>
              </button>

              {/* Option: Có hư hại / bẩn */}
              <button
                type="button"
                onClick={() => setHasDamage(true)}
                className={`flex h-11 items-center justify-center gap-2 rounded-md px-3 border text-xs font-bold transition-colors cursor-pointer ${
                  hasDamage
                    ? "border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 ring-1 ring-amber-500/40"
                    : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-600 dark:text-zinc-400 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800"
                }`}
              >
                <span className="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-400">
                  warning
                </span>
                <span>{tr("Có (Bị bẩn hoặc có hư hại)", "Yes (Dirty or damaged)")}</span>
              </button>
            </div>
          </div>

          {/* TRƯỜNG HỢP 1: NẾU KHÔNG CÓ HƯ HẠI */}
          {!hasDamage && (
            <div className="rounded-lg border border-emerald-300 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/25 p-4 text-xs space-y-2">
              <div className="flex items-center gap-2 font-display font-bold text-emerald-800 dark:text-emerald-300 text-sm">
                <span className="material-symbols-outlined text-[20px] text-emerald-600 dark:text-emerald-400">verified</span>
                <span>{t("staff_inspections.intact_refund", tr("Kho nguyên vẹn: Hoàn trả 100% cọc", "Intact unit: 100% deposit refund"))}</span>
              </div>
              <p className="text-emerald-950 dark:text-emerald-200/90">
                {tr("Kho đạt tiêu chuẩn sạch sẽ, không có hư hại. Hoàn trả 100% cọc.", "Unit meets cleanliness standards with no damage. 100% deposit will be refunded.")}
              </p>
              <div className="flex items-center justify-between border-t border-emerald-200 dark:border-emerald-900/60 pt-2 font-semibold">
                <span className="text-zinc-600 dark:text-zinc-400">{tr("Chi phí hư hại:", "Damage cost:")}</span>
                <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-bold">{formatMoney(0)}</span>
              </div>
              <div className="flex items-center justify-between font-bold text-sm">
                <span className="text-zinc-900 dark:text-zinc-100">{tr("Số tiền hoàn cọc cho khách:", "Deposit refund to customer:")}</span>
                <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-extrabold">{formatMoney(deposit)} (100%)</span>
              </div>
              <div className="border-t border-emerald-200 dark:border-emerald-900/60 pt-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-300">
                    {tr(`Ảnh chụp hiện trạng trả kho (tùy chọn · ${evidenceUrls.length})`, `Return condition photos (optional · ${evidenceUrls.length})`)}
                  </span>
                </div>
                <MediaUpload
                  label={tr("Tải ảnh xác nhận kho sạch (tùy chọn)", "Upload clean return photos (optional)")}
                  accept="image/*"
                  multiple
                  disabled={submitting}
                  onUploaded={handleAddPhoto}
                />
                {evidenceUrls.length > 0 && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {evidenceUrls.map((rawUrl, i) => {
                      const src = resolveMediaUrl(rawUrl) || rawUrl;
                      return (
                        <div
                          key={rawUrl}
                          className="group relative aspect-square overflow-hidden rounded-md border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#121216]"
                        >
                          <img
                            src={src}
                            onClick={() => setZoomedPhoto({ src, label: tr(`Ảnh trả kho #${i + 1}`, `Return photo #${i + 1}`) })}
                            alt={tr(`Ảnh trả kho #${i + 1}`, `Return photo #${i + 1}`)}
                            className="h-full w-full object-cover cursor-zoom-in"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(i)}
                            className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                            title={tr("Xóa ảnh", "Remove photo")}
                          >
                            <span className="material-symbols-outlined text-[13px]">close</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TRƯỜNG HỢP 2: NẾU CÓ HƯ HẠI / BẨN */}
          {hasDamage && (
            <div className="space-y-4 rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/40 dark:bg-amber-950/20 p-4">
              <div className="flex items-center justify-between">
                <label className="font-display text-xs font-bold text-amber-950 dark:text-amber-300 uppercase tracking-wide flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-amber-600 dark:text-amber-400">handyman</span>
                  {t("staff_inspections.damage_list", "Danh sách hạng mục hư hại")}
                </label>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">add_circle</span>
                  {t("common.add_item", "Thêm hạng mục")}
                </button>
              </div>

              {/* Preset buttons nhanh từ Biểu phí hệ thống đang có hiệu lực hôm nay */}
              {effectiveDamagePresets.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  <span className="text-zinc-500 dark:text-zinc-400 font-semibold self-center mr-1">
                    {tr("Biểu phí đang áp dụng:", "Active fee schedule:")}
                  </span>
                  {effectiveDamagePresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleAddPresetItem(preset)}
                      className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-2.5 py-1 text-zinc-700 dark:text-zinc-300 hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
                    >
                      + {preset.itemName} ({formatMoney(Number(preset.cost))})
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {tr(
                    "Chưa có biểu phí hư hại / mất khóa nào đang trong thời gian hiệu lực hôm nay. Bạn có thể nhập thủ công hạng mục và chi phí bên dưới.",
                    "No damage/lock fee rules are currently effective today. You can enter items and costs manually below."
                  )}
                </p>
              )}

              {/* Danh sách các hạng mục */}
              <div className="space-y-2.5">
                {damageItems.map((item, index) => (
                  <div
                    key={index}
                    className="rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-3 text-xs space-y-2"
                  >
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800 font-mono tabular-nums text-[10px] font-bold text-zinc-600 dark:text-zinc-400">
                        {index + 1}
                      </span>
                      <input
                        type="text"
                        required
                        placeholder={tr("Tên hạng mục hư hỏng (VD: Vệ sinh rác, Cửa cuốn móp...)", "Damage item name (e.g., Trash cleanup, Dented door...)")}
                        value={item.itemName}
                        onChange={(e) => handleUpdateItem(index, "itemName", e.target.value)}
                        className="h-9 flex-1 min-w-[160px] rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 text-xs text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB]"
                      />
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          required
                          min="0"
                          step="any"
                          placeholder={tr("Chi phí", "Cost")}
                          value={item.cost}
                          onChange={(e) => handleUpdateItem(index, "cost", e.target.value)}
                          className="h-9 w-28 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 font-mono tabular-nums text-xs font-bold text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] text-right"
                        />
                        <span className="text-zinc-500 dark:text-zinc-400 font-mono text-[11px] font-semibold">₫</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        className="text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors p-1 cursor-pointer"
                        title={tr("Xóa hạng mục", "Remove item")}
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#E4E6EC] dark:border-zinc-800 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-zinc-600 dark:text-zinc-400">{tr("Tình trạng hư hại:", "Damage condition:")}</span>
                        <SelectDropdown
                          value={item.condition || "damaged"}
                          onChange={(e) => handleUpdateItem(index, "condition", e.target.value)}
                          className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-amber-50/70 dark:bg-amber-950/40 px-2 py-1 text-[11px] font-semibold text-amber-900 dark:text-amber-300 focus:border-[#2563EB] focus:outline-none"
                        >
                          <option value="damaged">{t("tickets.category_damage", tr("Hư hỏng / Cần sửa chữa", "Damaged / Needs repair"))}</option>
                          <option value="dirty">{t("modal.inspection_dirty", tr("Bẩn / Cần dọn vệ sinh", "Dirty / Needs cleaning"))}</option>
                          <option value="broken">{t("modal.inspection_broken", tr("Gãy vỡ / Cần thay mới", "Broken / Needs replacement"))}</option>
                          <option value="missing">{t("modal.inspection_missing", tr("Mất phụ kiện / Thiếu khóa", "Missing accessories / lock"))}</option>
                        </SelectDropdown>
                      </div>
                      <span className="text-zinc-400 italic">{tr("Mặc định: Hư hỏng", "Default: Damaged")}</span>
                    </div>

                    <input
                      type="text"
                      placeholder={tr("Ghi chú chi tiết mức độ hư hại (tùy chọn)...", "Detailed damage notes (optional)...")}
                      value={item.notes || ""}
                      onChange={(e) => handleUpdateItem(index, "notes", e.target.value)}
                      className="h-9 w-full rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 text-[11px] text-zinc-800 dark:text-zinc-200 outline-none focus:border-[#2563EB]"
                    />
                  </div>
                ))}
              </div>

              {/* Tổng chi phí hư hại DamageCost */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 dark:border-amber-900/60 pt-2.5">
                <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  {tr("Tổng chi phí đền bù / dọn dẹp:", "Total damage / cleaning cost:")}
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder={tr("Tùy chỉnh tổng phí...", "Override total cost...")}
                    value={manualDamageCost !== "" ? manualDamageCost : calculatedDamageCost}
                    onChange={(e) => setManualDamageCost(e.target.value)}
                    className="h-10 w-36 rounded-md border border-amber-300 dark:border-amber-800 bg-white dark:bg-[#121216] px-3 font-mono tabular-nums text-xs font-extrabold text-amber-900 dark:text-amber-300 outline-none focus:border-[#2563EB] text-right"
                  />
                  <span className="font-mono text-xs font-bold text-amber-900 dark:text-amber-300">VND</span>
                </div>
              </div>

              {/* Upload ảnh hiện trường nghiệm thu (BẮT BUỘC khi có hư hại) */}
              <div className="border-t border-amber-200 dark:border-amber-900/60 pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wide">
                    {tr(`Ảnh chụp hiện trường hư hại / rác tồn (${evidenceUrls.length})`, `On-site damage / debris photos (${evidenceUrls.length})`)}{" "}
                    <span className="text-rose-600 dark:text-rose-400">*</span>
                  </label>
                  <span
                    className={`rounded-sm border px-2 py-0.5 text-[10px] font-bold ${
                      evidenceUrls.length > 0
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                        : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                    }`}
                  >
                    {evidenceUrls.length > 0
                      ? tr("Đã đủ bằng chứng", "Evidence attached")
                      : tr("Bắt buộc tối thiểu 1 ảnh", "Min 1 photo required")}
                  </span>
                </div>
                <p className="mb-2 text-[11px] text-amber-900/80 dark:text-amber-300/80">
                  {tr(
                    "Mọi biên bản ghi nhận hư hại khi trả kho phải đính kèm ảnh hiện trường đối chiếu với ảnh trước bàn giao để làm căn cứ báo cáo & khấu trừ cọc.",
                    "Any move-out report recording damage must include on-site photos for reporting and deposit deduction verification."
                  )}
                </p>
                <MediaUpload
                  label={tr("Tải lên ảnh bằng chứng hiện trường *", "Upload on-site evidence photos *")}
                  accept="image/*"
                  multiple
                  dropzone
                  disabled={submitting}
                  onUploaded={handleAddPhoto}
                />
                {evidenceUrls.length > 0 && (
                  <div className="mt-2.5 grid grid-cols-4 gap-2">
                    {evidenceUrls.map((rawUrl, i) => {
                      const src = resolveMediaUrl(rawUrl) || rawUrl;
                      return (
                        <div
                          key={rawUrl}
                          className="group relative aspect-square overflow-hidden rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216]"
                        >
                          <img
                            src={src}
                            onClick={() => setZoomedPhoto({ src, label: tr(`Ảnh bằng chứng hư hại #${i + 1}`, `Damage evidence #${i + 1}`) })}
                            alt={tr(`Ảnh bằng chứng ${i + 1}`, `Evidence ${i + 1}`)}
                            className="h-full w-full object-cover cursor-zoom-in"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(i)}
                            className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                            title={tr("Xóa ảnh", "Remove photo")}
                          >
                            <span className="material-symbols-outlined text-[13px]">close</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BOX TÍNH TOÁN THỜI GIAN THỰC (REAL-TIME CALCULATION BOX) */}
          <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-4 text-xs space-y-2">
            <div className="flex items-center justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-2">
              <span className="font-display font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 text-[11px] flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-zinc-500 dark:text-zinc-400">calculate</span>
                {tr("Bảng tính quyết toán thời gian thực", "Real-time Settlement Summary")}
              </span>
            </div>

            <div className="space-y-1.5 pt-1 text-zinc-700 dark:text-zinc-300">
              <div className="flex justify-between">
                <span>{tr("Tiền cọc của khách hàng:", "Customer deposit:")}</span>
                <span className="font-mono tabular-nums font-semibold text-zinc-950 dark:text-zinc-100">{formatMoney(deposit)}</span>
              </div>
              <div className="flex justify-between">
                <span>{tr("Chi phí khấu trừ hư hại:", "Damage deduction:")}</span>
                <span className="font-mono tabular-nums font-semibold text-rose-600 dark:text-rose-400">- {formatMoney(calculation.damageCost)}</span>
              </div>
            </div>

            {/* TRƯỜNG HỢP 1: DamageCost <= Deposit */}
            {!calculation.isOverDeposit && (
              <div className="mt-2 rounded-md bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900 p-3 text-emerald-950 dark:text-emerald-200 space-y-1">
                <div className="flex items-center justify-between text-sm font-bold">
                  <span className="text-emerald-900 dark:text-emerald-300">{tr("Số tiền hoàn cọc cho khách:", "Deposit refund to customer:")}</span>
                  <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400 text-base">{formatMoney(calculation.refundAmount)}</span>
                </div>
                <p className="flex items-start gap-1.5 text-[11px] text-emerald-800 dark:text-emerald-300/90">
                  <span className="material-symbols-outlined text-[14px] text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">check_circle</span>
                  <span>
                    {calculation.damageCost === 0
                      ? tr("Kho sạch sẽ: Hoàn trả 100% tiền đặt cọc cho khách hàng.", "Clean unit: 100% security deposit refunded to customer.")
                      : tr(
                          `Tiền cọc đủ bù đắp thiệt hại. Hoàn lại ${formatMoney(calculation.refundAmount)} sau khi trừ ${formatMoney(calculation.damageCost)} tiền sửa chữa.`,
                          `Deposit covers the damages. Refund ${formatMoney(calculation.refundAmount)} after deducting ${formatMoney(calculation.damageCost)}.`
                        )}
                  </span>
                </p>
              </div>
            )}

            {/* TRƯỜNG HỢP 2: DamageCost > Deposit (CẢNH BÁO ĐỎ) */}
            {calculation.isOverDeposit && (
              <div className="mt-2 rounded-md bg-rose-50 dark:bg-rose-950/35 border-2 border-rose-500 dark:border-rose-700 p-3.5 text-rose-950 dark:text-rose-200 space-y-2 animate-in fade-in">
                <div className="flex items-center gap-2 font-display font-extrabold text-rose-800 dark:text-rose-300 text-sm">
                  <span className="material-symbols-outlined text-rose-600 dark:text-rose-400 text-[22px]">error</span>
                  <span>{t("modal.inspection_warning_exceed", tr("Chi phí hư hại vượt quá tiền cọc!", "Damage cost exceeds the security deposit!"))}</span>
                </div>

                <div className="rounded-md bg-rose-100/80 dark:bg-rose-950/70 p-2.5 font-mono tabular-nums font-bold text-rose-900 dark:text-rose-200 text-xs">
                  {tr(
                    `Thu 100% cọc + Tạo hóa đơn phạt thu thêm = ${formatMoney(calculation.penaltyAmount)}`,
                    `Forfeit 100% deposit + Issue penalty invoice = ${formatMoney(calculation.penaltyAmount)}`
                  )}
                </div>

                <div className="space-y-1 text-[11px] text-rose-900 dark:text-rose-200/90 leading-relaxed">
                  <p>
                    · <strong>{tr("Khấu trừ tiền cọc:", "Deposit deduction:")}</strong>{" "}
                    {tr("Giữ lại toàn bộ", "Retain full")}{" "}
                    <strong className="font-mono tabular-nums">{formatMoney(deposit)}</strong> ({tr(`${formatMoney(0)} hoàn lại`, `${formatMoney(0)} refunded`)}).
                  </p>
                  <p>
                    · <strong>{t("billing.extra_fee", tr("Thu thêm", "Extra charge"))}:</strong>{" "}
                    {t("modal.inspection_auto_invoice", tr("Hệ thống sẽ tạo hóa đơn thu thêm phụ phí bồi thường.", "The system will generate an additional penalty invoice."))}{" "}
                    <strong className="font-mono tabular-nums">{formatMoney(calculation.penaltyAmount)}</strong>
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Ghi chú chung */}
          <div>
            <label className="block font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wide mb-1">
              {tr("Ghi chú biên bản nghiệm thu:", "Inspection report notes:")}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={tr("Nhập ghi chú nghiệm thu kho, tình trạng bàn giao chìa khóa/khoá mã số...", "Enter inspection notes, key/digital lock handover status...")}
              className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] p-2.5 text-xs text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] focus:bg-white dark:focus:bg-[#18181B]"
            />
          </div>

            {error && (
              <div role="alert" className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}
          </div>

          {/* Footer Buttons (Pinned) */}
          <div className="shrink-0 flex items-center justify-end gap-2.5 border-t border-[#E4E6EC] dark:border-zinc-800 bg-white dark:bg-[#18181B] px-6 py-3.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-10 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-4 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              {t("common.cancel", tr("Hủy", "Cancel"))}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm px-4 text-xs font-bold text-white transition-colors disabled:opacity-50 cursor-pointer ${
                calculation.isOverDeposit
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "bg-[#047857] hover:bg-[#065f46]"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">check_circle</span>
              <span>
                {submitting
                  ? tr("Đang lưu biên bản...", "Saving report...")
                  : calculation.isOverDeposit
                  ? tr("Xác nhận & Xuất hóa đơn phạt", "Confirm & Issue Penalty Invoice")
                  : tr("Lưu nghiệm thu & Gửi Quản lý duyệt hoàn cọc", "Save Inspection & Send Refund to Manager")}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Fullscreen Photo Comparison Lightbox */}
      {zoomedPhoto && (
        <div
          onClick={() => setZoomedPhoto(null)}
          className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90dvh] max-w-4xl overflow-hidden rounded-lg border border-zinc-700 bg-[#121216] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-4 py-2.5 text-xs text-zinc-200">
              <span className="font-semibold">{zoomedPhoto.label}</span>
              <button
                type="button"
                onClick={() => setZoomedPhoto(null)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <img
              src={zoomedPhoto.src}
              alt={zoomedPhoto.label}
              className="max-h-[80dvh] w-auto max-w-full object-contain mx-auto"
            />
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}

