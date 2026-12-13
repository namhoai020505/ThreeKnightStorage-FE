import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState } from "react";
import managerTicketService from "../api/managerTicketService";
import managerUserService from "../api/managerUserService";

function getStaffId(s) {
  if (!s) return "";
  return s.employeeId ?? s.userId ?? s.id ?? s.employeeUserId ?? "";
}

function getStaffName(s, isVi = true) {
  if (!s) return "";
  return s.fullName || s.name || s.employeeName || s.employeeCode || (isVi ? `Nhân viên #${getStaffId(s)}` : `Staff #${getStaffId(s)}`);
}

export default function AssignStaffModal({
  ticket, facilityId, isOpen, onClose, onSuccess }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [staffList, setStaffList] = useState([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen || !facilityId) return;
    let active = true;
    setLoadingStaff(true);
    setError("");

    managerUserService
      .getStaffs(facilityId)
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setStaffList(list);
        if (list.length > 0) {
          // Preselect first active staff or first staff in list
          const firstActive = list.find((s) => s.isActive !== false && s.employmentStatus !== "terminated");
          const defaultStaff = firstActive || list[0];
          if (defaultStaff) {
            setSelectedStaffId(String(getStaffId(defaultStaff)));
          }
        }
      })
      .catch((err) => {
        if (active) setError(err.message || tr("Không thể tải danh sách nhân viên.", "Unable to load staff list."));
      })
      .finally(() => {
        if (active) setLoadingStaff(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, facilityId]);

  if (!isOpen || !ticket) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    const numericStaffId = Number(selectedStaffId);
    if (!selectedStaffId || isNaN(numericStaffId) || numericStaffId <= 0) {
      setError(tr("Vui lòng chọn một nhân viên hợp lệ.", "Please select a valid staff member."));
      return;
    }

    setSubmitting(true);
    setError("");

    const chosenStaff = staffList.find((s) => String(getStaffId(s)) === String(selectedStaffId));
    const staffName = getStaffName(chosenStaff, isVi);

    try {
      const result = await managerTicketService.assignStaff(ticket.id, {
        employeeId: numericStaffId,
        staffId: numericStaffId,
        notes: notes.trim(),
        facilityId: facilityId || ticket.facilityId,
        ticket,
        staffName,
      });

      if (onSuccess) {
        onSuccess(result || {
          assignedEmployeeId: numericStaffId,
          assignedEmployeeName: staffName,
          notes: notes.trim(),
        });
      }
      onClose();
    } catch (err) {
      setError(err.message || tr("Không thể phân công nhân viên.", "Unable to assign staff member."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-staff-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
        {/* Obsidian Header */}
        <div className="flex items-start justify-between border-b border-zinc-800 bg-[#18181B] px-6 py-4 text-white">
          <div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-[#3B82F6]">
                assignment_ind
              </span>
              <h2 id="assign-staff-title" className="font-display text-base font-bold text-white">
                {t("tickets.assign_staff_title", "Giao việc cho Staff xử lý")}
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              {tr("Ticket:", "Ticket:")} <strong className="font-mono tabular-nums text-zinc-200">{ticket.ticketNo || `#${ticket.id}`}</strong>
              {ticket.unitCode && ` · ${tr("Kho", "Unit")} ${ticket.unitCode}`}
              {ticket.subject && ` · ${ticket.subject}`}
            </p>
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

        <form onSubmit={handleSubmit} className="text-xs">
          <div className="p-6 space-y-4">
            {/* Chọn nhân viên */}
            <div>
              <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-1">
                {tr("Chọn nhân viên cùng cơ sở *", "Select Facility Staff *")}
              </label>
              {loadingStaff ? (
                <p className="text-zinc-400 italic">{t("common.loading", tr("Đang tải...", "Loading..."))}</p>
              ) : staffList.length === 0 ? (
                <p className="text-amber-700 dark:text-amber-400 italic">{t("staff.no_active_staff", tr("Cơ sở này chưa có nhân viên nào trong hệ thống.", "No staff found for this facility."))}</p>
              ) : (
                <SelectDropdown
                  required
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] p-2.5 text-xs text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6]"
                >
                  {staffList.map((staff) => {
                    const sid = getStaffId(staff);
                    return (
                      <option key={sid} value={sid}>
                        {getStaffName(staff, isVi)} ({staff.assignmentRole || staff.position || tr("Nhân viên", "Staff")}) {staff.isActive === false ? tr("· [Ngưng hoạt động]", "· [Inactive]") : ""}
                      </option>
                    );
                  })}
                </SelectDropdown>
              )}
            </div>

            {/* Hướng dẫn giao việc */}
            <div>
              <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-1">
                {tr("Ghi chú chỉ đạo / Hướng dẫn xử lý:", "Dispatch Instructions / Notes:")}
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={tr(
                  "VD: Kiểm tra tình trạng ổ khóa, lau dọn khu vực kho hoặc báo cáo nếu phát hiện hư hại nặng...",
                  "e.g. Inspect lock condition, clean unit area, or report if severe damage is found..."
                )}
                className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] p-2.5 text-xs text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] focus:bg-white dark:focus:bg-[#121216]"
              />
            </div>

            {error && (
              <div role="alert" className="rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-2.5 text-rose-700 dark:text-rose-300 font-semibold">
                {error}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] px-6 py-3.5">
            <button
              id="btn-cancel-assign-staff"
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3.5 py-1.5 font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              {t("common.cancel", tr("Hủy", "Cancel"))}
            </button>
            <button
              id="btn-confirm-assign-staff"
              type="submit"
              disabled={submitting || !selectedStaffId || staffList.length === 0}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-1.5 font-bold transition disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">send</span>
              <span>{submitting ? tr("Đang giao việc...", "Assigning...") : tr("Xác nhận giao việc", "Confirm Assignment")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
