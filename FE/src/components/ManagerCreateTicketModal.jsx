import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useState, useEffect } from "react";
import managerTicketService from "../api/managerTicketService";
import staffFacilityService from "../api/staffFacilityService";

function getCategories(isVi) {
  return [
    { value: "incident", label: isVi ? "Sự cố thiết bị / Khẩn cấp" : "Equipment Incident / Emergency" },
    { value: "maintenance", label: isVi ? "Bảo trì / Sửa chữa kho" : "Unit Maintenance / Repair" },
    { value: "cleaning", label: isVi ? "Dọn dẹp / Vệ sinh ô kho" : "Unit Cleaning / Sanitation" },
    { value: "access", label: isVi ? "Kiểm soát truy cập / Ổ khóa" : "Access Control / Lock" },
  ];
}

function getPriorities(isVi) {
  return [
    { value: "normal", label: isVi ? "Bình thường" : "Normal" },
    { value: "high", label: isVi ? "Ưu tiên cao" : "High" },
    { value: "urgent", label: isVi ? "Khẩn cấp — Cần xử lý ngay" : "Urgent — Immediate Action" },
  ];
}

export default function ManagerCreateTicketModal({
  isOpen, onClose, facilityId, onSuccess }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const categories = getCategories(isVi);
  const priorities = getPriorities(isVi);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("incident");
  const [priority, setPriority] = useState("normal");
  const [storageUnitId, setStorageUnitId] = useState("");
  const [assignToStaffId, setAssignToStaffId] = useState("");

  const [units, setUnits] = useState([]);
  const [staffs, setStaffs] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen || !facilityId) return;

    let active = true;
    setLoadingOptions(true);

    Promise.allSettled([
      staffFacilityService.getUnits(Number(facilityId)),
      managerTicketService.getFacilityStaffs(Number(facilityId)),
    ]).then(([unitsRes, staffsRes]) => {
      if (!active) return;
      if (unitsRes.status === "fulfilled" && Array.isArray(unitsRes.value)) {
        setUnits(unitsRes.value);
      }
      if (staffsRes.status === "fulfilled" && Array.isArray(staffsRes.value)) {
        setStaffs(staffsRes.value);
      }
      setLoadingOptions(false);
    });

    return () => {
      active = false;
    };
  }, [isOpen, facilityId]);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!subject.trim()) {
      setError(tr("Vui lòng nhập tiêu đề sự cố.", "Please enter a ticket subject."));
      return;
    }
    if (!description.trim()) {
      setError(tr("Vui lòng nhập mô tả chi tiết sự cố.", "Please enter a detailed incident description."));
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const payload = {
        facilityId: Number(facilityId),
        subject: subject.trim(),
        description: description.trim(),
        category,
        priority,
        storageUnitId: storageUnitId ? Number(storageUnitId) : null,
        assignToStaffId: assignToStaffId ? Number(assignToStaffId) : null,
      };

      const result = await managerTicketService.createTicket(payload);
      onSuccess?.(result);
      onClose();
    } catch (err) {
      setError(err?.message || tr("Không thể tạo Ticket sự cố. Vui lòng thử lại.", "Unable to create ticket. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800 max-h-[92vh] flex flex-col">
        {/* Obsidian Header */}
        <div className="flex items-start justify-between border-b border-zinc-800 bg-[#18181B] px-6 py-4 text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[22px] text-[#3B82F6]">
              add_task
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-white">{t("tickets.create_ticket_title", "Tạo mới Ticket sự cố cơ sở")}</h2>
              <p className="text-xs text-zinc-400">
                
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-y-auto text-xs">
          <div className="p-6 space-y-3.5 overflow-y-auto">
            {error && (
              <div className="rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3 text-xs font-semibold text-rose-800 dark:text-rose-200">
                {error}
              </div>
            )}

            {/* Tiêu đề */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1">
                {tr("Tiêu đề sự cố / Công việc *", "Incident / Task Title *")}
              </label>
              <input
                type="text"
                required
                placeholder={tr(
                  "Ví dụ: Kẹt ray cửa cuốn ô kho A-102, Hỏng đèn chiếu sáng...",
                  "e.g. Jammed shutter track on unit A-102, broken lighting..."
                )}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] p-2.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
              />
            </div>

            {/* Phân loại & Mức độ ưu tiên */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1">
                  {t("table.category", tr("Phân loại công việc", "Category"))}
                </label>
                <SelectDropdown
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] p-2.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1">
                  {t("table.priority", tr("Mức độ ưu tiên", "Priority"))}
                </label>
                <SelectDropdown
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] p-2.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
                >
                  {priorities.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </SelectDropdown>
              </div>
            </div>

            {/* Ô kho liên quan */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1">
                {tr("Ô kho liên quan (tùy chọn)", "Related Storage Unit (optional)")}
              </label>
              <SelectDropdown
                value={storageUnitId}
                onChange={(e) => setStorageUnitId(e.target.value)}
                className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] p-2.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
              >
                <option value="">{tr("— Sự cố chung cơ sở / Không gắn ô kho —", "— General facility issue / No unit —")}</option>
                {units.map((u) => (
                  <option key={u.unitId || u.id} value={u.unitId || u.id}>
                    {u.unitCode} ({u.status || u.physicalStatus})
                  </option>
                ))}
              </SelectDropdown>
            </div>

            {/* Giao việc cho Staff */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1">
                {tr("Giao việc ngay cho Nhân viên (tùy chọn)", "Assign to Staff Immediately (optional)")}
              </label>
              <SelectDropdown
                value={assignToStaffId}
                onChange={(e) => setAssignToStaffId(e.target.value)}
                className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] p-2.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none"
              >
                <option value="">{tr("— Để vào hàng đợi (Chờ phân công sau) —", "— Keep in queue (Assign later) —")}</option>
                {staffs.map((s) => (
                  <option key={s.employeeId || s.id} value={s.employeeId || s.id}>
                    {s.fullName || s.name} ({tr("NV Vận hành", "Operations Staff")})
                  </option>
                ))}
              </SelectDropdown>
              <span className="mt-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                {isVi ? (
                  <>
                    * Nếu chọn nhân viên, ticket sẽ tự động chuyển sang <strong>{t("tickets.assigned_staff", "Đã giao Staff")}</strong> và đẩy thông báo xuống bảng việc của nhân viên.
                  </>
                ) : (
                  <>
                    * If a staff member is selected, the ticket moves to <strong>{t("tickets.assigned_staff", "Assigned to Staff")}</strong> and notifies their task queue.
                  </>
                )}
              </span>
            </div>

            {/* Mô tả chi tiết */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1">
                {tr("Mô tả chi tiết sự cố / Yêu cầu xử lý *", "Detailed Incident / Task Description *")}
              </label>
              <textarea
                rows={3}
                required
                placeholder={tr(
                  "Ghi rõ chi tiết tình trạng sự cố, vị trí cụ thể, và hướng dẫn nhân viên...",
                  "Describe the issue, exact location, and instructions for staff..."
                )}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] p-2.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:outline-none resize-none"
              />
            </div>
          </div>

          {/* Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 px-6 py-3.5 border-t border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] shrink-0">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 cursor-pointer transition"
            >
              {tr("Hủy", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={submitting || !subject.trim() || !description.trim()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-2 text-xs font-bold transition disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">save</span>
              <span>{submitting ? tr("Đang lưu...", "Saving...") : tr("Xác nhận tạo Ticket", "Create Ticket")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
