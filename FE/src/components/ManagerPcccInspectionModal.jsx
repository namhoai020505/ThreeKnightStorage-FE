import { useEffect, useState } from "react";
import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import managerTicketService from "../api/managerTicketService";
import {
  PCCC_CHECKLIST_ITEMS,
  PCCC_FREQUENCIES,
  PCCC_ZONES,
  buildPcccTicketPayload,
} from "../constants/pcccInspection";

export default function ManagerPcccInspectionModal({ isOpen, onClose, facilityId, facilityName, onSuccess }) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const [frequency, setFrequency] = useState("weekly");
  const [zone, setZone] = useState("all_facility");
  const [customZone, setCustomZone] = useState("");
  const [priority, setPriority] = useState("high");
  const [assignedStaffId, setAssignedStaffId] = useState("");
  const [selectedIds, setSelectedIds] = useState(() => PCCC_CHECKLIST_ITEMS.map((i) => i.id));
  const [customNotes, setCustomNotes] = useState("");

  const [staffs, setStaffs] = useState([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen || !facilityId) return;
    let active = true;
    setLoadingStaff(true);
    setError("");
    managerTicketService
      .getFacilityStaffs(Number(facilityId))
      .then((list) => {
        if (!active) return;
        const normalized = Array.isArray(list) ? list : [];
        setStaffs(normalized);
        if (normalized.length > 0 && !assignedStaffId) {
          const firstId = normalized[0].employeeId || normalized[0].userId || normalized[0].id;
          if (firstId) setAssignedStaffId(String(firstId));
        }
      })
      .catch(() => {
        if (active) setStaffs([]);
      })
      .finally(() => {
        if (active) setLoadingStaff(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, facilityId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const toggleItem = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (!facilityId) {
      setError(tr("Vui lòng chọn cơ sở trước khi giao nhiệm vụ kiểm tra PCCC.", "Please select a facility first."));
      return;
    }
    if (!assignedStaffId) {
      setError(tr("Vui lòng chọn nhân viên trực phụ trách kiểm tra PCCC.", "Please select a staff member to perform the inspection."));
      return;
    }
    if (selectedIds.length === 0) {
      setError(tr("Vui lòng chọn ít nhất 1 hạng mục kiểm tra PCCC.", "Please select at least 1 inspection item."));
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const payload = buildPcccTicketPayload({
        facilityId,
        frequency,
        zone,
        customZone,
        assignedStaffId,
        priority,
        selectedChecklistIds: selectedIds,
        customNotes,
        isVi,
      });

      const res = await managerTicketService.createTicket(payload);
      onSuccess?.(res);
      onClose();
    } catch (err) {
      setError(
        err?.message ||
          tr(
            "Không thể tạo nhiệm vụ kiểm tra PCCC định kỳ. Vui lòng thử lại.",
            "Unable to schedule periodic fire safety inspection. Please try again."
          )
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pccc-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-[#D4D7DF] bg-white text-[#09090B] shadow-2xl dark:border-zinc-800 dark:bg-[#121216] dark:text-[#F4F4F5]">
        {/* Obsidian Bastion Header */}
        <div className="flex items-start justify-between border-b border-zinc-800 bg-[#18181B] px-5 py-4 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-amber-500/40 bg-amber-500/15 text-amber-400">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                local_fire_department
              </span>
            </div>
            <div>
              <h2 id="pccc-modal-title" className="font-display text-base font-extrabold tracking-tight text-white">
                {tr("Giao kiểm tra PCCC & An ninh định kỳ", "Assign Periodic Fire Safety & Security Audit")}
              </h2>
              <p className="mt-0.5 text-[11px] text-[#A1A1AA]">
                {facilityName || tr(`Cơ sở #${facilityId}`, `Facility #${facilityId}`)} •{" "}
                {tr("Nội bộ cơ sở (ẩn với khách hàng)", "Internal facility task (hidden from customers)")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label={tr("Đóng", "Close")}
            className="rounded-md p-1 text-zinc-400 transition hover:bg-zinc-800 hover:text-white cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-y-auto text-xs">
          <div className="space-y-4 overflow-y-auto p-5">
            {error && (
              <div
                role="alert"
                className="rounded-md border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-semibold text-[#DC2626] dark:border-red-900/60 dark:bg-red-950/40 dark:text-[#FDA4AF]"
              >
                {error}
              </div>
            )}

            {/* Schedule & Priority */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-[#3F3F46] dark:text-[#A1A1AA]">
                  {tr("Chu kỳ kiểm tra *", "Inspection Schedule *")}
                </label>
                <SelectDropdown
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-medium text-[#09090B] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
                >
                  {PCCC_FREQUENCIES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {isVi ? f.vi : f.en}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-[#3F3F46] dark:text-[#A1A1AA]">
                  {tr("Mức độ ưu tiên", "Priority")}
                </label>
                <SelectDropdown
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-medium text-[#09090B] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
                >
                  <option value="normal">{tr("Bình thường", "Normal")}</option>
                  <option value="high">{tr("Ưu tiên cao (PCCC định kỳ)", "High (Routine PCCC)")}</option>
                  <option value="urgent">{tr("Khẩn cấp — Kiểm tra ngay", "Urgent — Inspect Immediately")}</option>
                </SelectDropdown>
              </div>
            </div>

            {/* Area / Zone & Staff Assignment */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-[#3F3F46] dark:text-[#A1A1AA]">
                  {tr("Phạm vi / Khu vực kiểm tra", "Inspection Zone / Area")}
                </label>
                <SelectDropdown
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  className="h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-medium text-[#09090B] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
                >
                  {PCCC_ZONES.map((z) => (
                    <option key={z.id} value={z.id}>
                      {isVi ? z.vi : z.en}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-[#3F3F46] dark:text-[#A1A1AA]">
                  {tr("Giao cho Nhân viên (Staff) *", "Assign to Facility Staff *")}
                </label>
                <SelectDropdown
                  value={assignedStaffId}
                  onChange={(e) => setAssignedStaffId(e.target.value)}
                  disabled={loadingStaff}
                  className="h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-medium text-[#09090B] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
                >
                  <option value="">
                    {loadingStaff
                      ? tr("Đang tải danh sách nhân viên...", "Loading facility staff...")
                      : tr("— Chọn nhân viên phụ trách —", "— Select staff member —")}
                  </option>
                  {staffs.map((s) => {
                    const id = s.employeeId || s.userId || s.id;
                    return (
                      <option key={id} value={id}>
                        {s.fullName} {s.employeeCode ? `(${s.employeeCode})` : ""}
                      </option>
                    );
                  })}
                </SelectDropdown>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-[#3F3F46] dark:text-[#A1A1AA]">
                {tr("Khu vực cụ thể khác (tùy chọn)", "Custom zone / aisle (optional)")}
              </label>
              <input
                type="text"
                value={customZone}
                onChange={(e) => setCustomZone(e.target.value)}
                placeholder={tr("VD: Dãy kho lạnh C-101 → C-110, phòng máy phát...", "e.g., Cold zone C-101 to C-110, generator room...")}
                className="h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 text-xs text-[#09090B] outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
              />
            </div>

            {/* 6-Point PCCC Checklist */}
            <div className="rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3.5 dark:border-zinc-800 dark:bg-[#18181B] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#09090B] dark:text-[#F4F4F5]">
                  {tr("Hạng mục kiểm tra PCCC & An ninh", "Fire Safety & Security Checklist")}
                </span>
                <span className="font-mono text-[11px] font-bold text-[#2563EB] tabular-nums dark:text-[#3B82F6]">
                  {selectedIds.length}/{PCCC_CHECKLIST_ITEMS.length}
                </span>
              </div>

              <div className="space-y-2">
                {PCCC_CHECKLIST_ITEMS.map((item) => {
                  const checked = selectedIds.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className="flex items-start gap-2.5 rounded-md border border-[#E4E6EC] bg-white p-2.5 text-xs text-[#09090B] transition hover:border-[#2563EB]/50 dark:border-zinc-800 dark:bg-[#121216] dark:text-[#F4F4F5] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleItem(item.id)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded-xs accent-[#2563EB]"
                      />
                      <span className="leading-snug">{isVi ? item.vi : item.en}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Custom Notes */}
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-[0.06em] text-[#3F3F46] dark:text-[#A1A1AA]">
                {tr("Ghi chú / Yêu cầu thêm cho nhân viên (tùy chọn)", "Additional instructions for staff (optional)")}
              </label>
              <textarea
                rows={2}
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder={tr(
                  "VD: Chụp ảnh đồng hồ áp suất bình CO2 tầng 1 và gửi biên bản trước 17:00...",
                  "e.g., Capture photos of Floor 1 CO2 pressure gauges and submit report before 17:00..."
                )}
                className="w-full rounded-md border border-[#D4D7DF] bg-white p-2.5 text-xs text-[#09090B] outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#F4F4F5]"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 border-t border-[#E4E6EC] bg-[#F4F5F8] px-5 py-3.5 dark:border-zinc-800 dark:bg-[#18181B] shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="min-h-[40px] rounded-md border border-[#D4D7DF] bg-white px-4 py-2 text-xs font-bold text-[#3F3F46] transition hover:bg-[#ECEEF2] dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-300 dark:hover:bg-[#27272A] cursor-pointer"
            >
              {tr("Hủy bỏ", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={submitting || !assignedStaffId || selectedIds.length === 0}
              className="inline-flex min-h-[40px] items-center gap-1.5 bastion-chamfer-sm bg-[#18181B] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#27272A] disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                local_fire_department
              </span>
              <span>
                {submitting
                  ? tr("Đang giao nhiệm vụ...", "Assigning...")
                  : tr("Giao kiểm tra PCCC ngay", "Assign PCCC Inspection")}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
