import { useState } from "react";
import staffCheckInApi from "../services/api/staffCheckInApi";
import supportService from "../api/customerSupportService";
import { useLanguage } from "../context/LanguageContext";

export default function ReportCheckInIssueModal({ target, isOpen, onClose, onSuccess, isStaff = true }) {
  const { t } = useLanguage();
  const [description, setDescription] = useState("");
  const [selectedPreset, setSelectedPreset] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const PRESET_ISSUES = [
    t("staff_inspections.cleanliness_bad", "Cleanliness / Debris"),
    t("staff_inspections.door_lock_bad", "Door lock / Latch issue"),
    t("status.needs_repair", "Needs Repair"),
    t("checkin.severity_high", "Severe Issue"),
  ];

  if (!isOpen || !target) return null;

  function handleSelectPreset(preset) {
    setSelectedPreset(preset);
    setDescription((prev) => (prev ? `${prev}\n- ${preset}` : preset));
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!description.trim()) {
      setError(t("common.required", "Please enter description"));
      return;
    }

    const facilityId = Number(target.facilityId);
    if (!Number.isFinite(facilityId) || facilityId <= 0) {
      setError("Missing assigned facility ID.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      if (isStaff) {
        const payload = {
          facilityId,
          reservationId: target.reservationId || null,
          agreementId: target.agreementId || null,
          storageUnitId: target.storageUnitId || target.unitId || null,
          unitCode: target.unitCode || "",
          agreementNo: target.agreementNo || target.currentAgreementNo || "",
          customerName: target.customerName || "",
          description: description.trim(),
          priority: "urgent",
        };
        await staffCheckInApi.createTicket(payload);
      } else {
        const payload = {
          facilityId,
          agreementId: target.agreementId || null,
          storageUnitId: target.storageUnitId || null,
          subject: `[Check-in] ${target.unitCode || "Unit"}`,
          category: "unit",
          priority: "urgent",
          description: description.trim(),
        };
        await supportService.createTicket(payload);
      }

      setSuccessMsg(t("checkin.report_sent", "Report submitted"));
      if (onSuccess) {
        onSuccess(target);
      }
      setTimeout(() => {
        setSuccessMsg("");
        onClose();
      }, 1200);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
        err?.response?.data?.errors?.[0] ||
        err.message ||
        t("common.error", "Error submitting report")
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-issue-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-lg rounded-lg bg-white dark:bg-[#18181B] p-6 shadow-2xl border border-[#D4D7DF] dark:border-zinc-800 max-h-[92vh] overflow-y-auto text-zinc-950 dark:text-zinc-100">
        <div className="flex items-start justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400">
              <span className="material-symbols-outlined text-[20px]">report_problem</span>
            </span>
            <div>
              <h2 id="report-issue-modal-title" className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                {t("checkin.title", "Report Check-in Issue")}
              </h2>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="mt-3.5 rounded-md border border-amber-200 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/30 p-3 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-amber-900 dark:text-amber-300 font-semibold">
              {t("common.unit", "Unit")}: <strong className="font-mono tabular-nums text-zinc-950 dark:text-zinc-100 text-sm">{target.unitCode || "—"}</strong>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 font-bold text-rose-700 dark:text-rose-300 text-[10px] uppercase">
              {t("status.urgent", "Urgent")}
            </span>
          </div>
        </div>

        {successMsg && (
          <div className="mt-3 rounded-md border border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/35 p-3 text-xs text-emerald-900 dark:text-emerald-200 font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-[20px]">check_circle</span>
            <span>{successMsg}</span>
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-md border border-rose-300 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/35 p-3 text-xs text-rose-900 dark:text-rose-200 font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-rose-600 dark:text-rose-400 text-[20px]">error</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-3.5 space-y-3.5">
          <div>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_ISSUES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`h-8 rounded-md border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    selectedPreset === preset
                      ? "border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-bold"
                      : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
                  }`}
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wide mb-1">
              {t("common.details", "Details")} *
            </label>
            <textarea
              id="report-issue-description"
              rows={3}
              required
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setError("");
              }}
              placeholder={t("checkin.defect_desc", "Describe issue...")}
              className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] p-3 text-xs text-zinc-950 dark:text-zinc-100 outline-none focus:border-rose-500 focus:bg-white dark:focus:bg-[#18181B]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="h-10 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-4 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              id="btn-submit-report-issue"
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-1.5 bastion-chamfer-sm bg-rose-600 hover:bg-rose-700 px-4 text-xs font-bold text-white transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">send</span>
              <span>{submitting ? t("common.loading", "Sending...") : t("common.submit", "Submit")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
