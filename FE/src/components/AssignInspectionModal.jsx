import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState } from "react";
import { managerUserService } from "../api/managerUserService";
import managerExpiringContractsService from "../api/managerExpiringContractsService";

function formatAssignErrorMessage(err, isVi = true) {
  if (!err) {
    return isVi
      ? "Không thể phân công kiểm tra kho. Vui lòng thử lại."
      : "Unable to assign unit inspection. Please try again.";
  }
  const msg = typeof err === "string" ? err : err.message || "";
  const lower = msg.toLowerCase();

  if (lower.includes("not assigned to this facility") || lower.includes("staffnotassignedtofacility")) {
    return isVi
      ? "Nhân viên được chọn chưa được gán hoặc đã hết hạn nhiệm vụ tại cơ sở này. Vui lòng chọn nhân viên khác."
      : "The selected staff member is not assigned or no longer active at this facility. Please choose another staff member.";
  }
  if (lower.includes("ck__inspections") || lower.includes("inspections")) {
    return isVi
      ? "Lỗi khởi tạo biên bản nghiệm thu: Không tìm thấy ô kho hợp lệ trên hợp đồng."
      : "Inspection record error: No valid storage unit found on this agreement.";
  }
  if (lower.includes("status transition") || lower.includes("51052")) {
    return isVi
      ? "Hợp đồng đã được phân công hoặc đã hoàn tất thủ tục trước đó."
      : "This agreement was already assigned or completed previously.";
  }
  return msg || (isVi ? "Không thể phân công kiểm tra kho. Vui lòng thử lại." : "Unable to assign unit inspection. Please try again.");
}

function getStaffId(s) {
  if (!s) return "";
  return s.employeeId ?? s.userId ?? s.id ?? s.employeeUserId ?? "";
}

function getStaffName(s, isVi = true) {
  if (!s) return "";
  return s.fullName || s.name || s.employeeName || s.employeeCode || (isVi ? `Nhân viên #${getStaffId(s)}` : `Staff #${getStaffId(s)}`);
}

export default function AssignInspectionModal({

  isOpen,
  onClose,
  onSuccess,
  agreement,
  facilityId,
}) {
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
        const activeStaff = list.filter((s) => s.status === undefined || s.status === "active" || s.isActive !== false);
        setStaffList(activeStaff);
        if (activeStaff.length > 0) {
          const firstId = getStaffId(activeStaff[0]);
          setSelectedStaffId(String(firstId));
        }
      })
      .catch((err) => {
        if (active) setError(err.message || tr("Không thể tải danh sách nhân viên tại cơ sở.", "Unable to load facility staff list."));
      })
      .finally(() => {
        if (active) setLoadingStaff(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, facilityId]);

  useEffect(() => {
    if (isOpen) {
      setError("");
      setNotes("");
    }
  }, [isOpen]);

  if (!isOpen || !agreement) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    const numericStaffId = Number(selectedStaffId);
    if (!selectedStaffId || isNaN(numericStaffId) || numericStaffId <= 0) {
      setError(tr("Vui lòng chọn một nhân viên để phân công nghiệm thu kho.", "Please select a staff member to assign inspection."));
      return;
    }

    setSubmitting(true);
    setError("");

    const chosenStaff = staffList.find(
      (s) => String(getStaffId(s)) === String(selectedStaffId)
    );
    const staffName = getStaffName(chosenStaff, isVi);

    try {
      await managerExpiringContractsService.assignInspection(agreement.id, {
        employeeId: numericStaffId,
        staffId: numericStaffId,
        staffName,
        notes: notes.trim(),
      });

      if (onSuccess) {
        onSuccess();
      }
      onClose();
    } catch (err) {
      setError(formatAssignErrorMessage(err, isVi));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="assign-inspection-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
        {/* Obsidian Header */}
        <div className="flex items-start justify-between border-b border-zinc-800 bg-[#18181B] px-6 py-4 text-white">
          <div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-[#3B82F6]">
                fact_check
              </span>
              <h2 id="assign-inspection-title" className="font-display text-base font-bold text-white">
                {t("modal.assign_inspection_title", "Phân công kiểm tra kho")}
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              {t("modal.assign_inspection_desc", "Chỉ định nhân viên cùng cơ sở thực hiện kiểm tra hiện trạng trả kho.")}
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
            {/* Agreement summary */}
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5 space-y-1.5 text-zinc-800 dark:text-zinc-200">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">{tr("Hợp đồng:", "Agreement:")}</span>
                <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{agreement.agreementNo}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">{tr("Ô kho:", "Unit:")}</span>
                <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{tr("Kho", "Unit")} {agreement.unitCode}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">{tr("Khách hàng:", "Customer:")}</span>
                <span className="font-semibold text-zinc-950 dark:text-zinc-100">{agreement.customerName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-zinc-500 dark:text-zinc-400">{tr("Ngày hết hạn / Trả kho:", "Expiry / Move-out Date:")}</span>
                <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                  {agreement.requestedMoveOutDate || agreement.endDate}
                </span>
              </div>
            </div>

            {/* Chọn Staff */}
            <div>
              <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-1">
                {tr("Chọn nhân viên nghiệm thu kho *", "Select Inspection Staff *")}
              </label>
              {loadingStaff ? (
                <p className="text-zinc-400 italic">{t("common.loading", tr("Đang tải...", "Loading..."))}</p>
              ) : staffList.length === 0 ? (
                <p className="rounded-md border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-2 text-amber-800 dark:text-amber-300">
                  {t("staff.no_active_staff", tr("Không tìm thấy nhân viên đang hoạt động tại cơ sở này.", "No active staff found at this facility."))}
                </p>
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
                        {getStaffName(staff, isVi)} ({staff.assignmentRole || staff.role || tr("Nhân viên", "Staff")}) - {staff.email || staff.phoneNumber || ""}
                      </option>
                    );
                  })}
                </SelectDropdown>
              )}
            </div>

            {/* Hướng dẫn kiểm tra */}
            <div>
              <label className="block text-[11px] font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wider mb-1">
                {tr("Ghi chú & Chỉ dẫn nghiệm thu:", "Inspection Notes & Instructions:")}
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={tr(
                  "VD: Kiểm tra kỹ hiện trạng cửa cuốn, vết ẩm trần, dọn rác và quét dọn kho sạch sẽ...",
                  "e.g. Check shutter door, ceiling moisture, remove trash, and verify clean condition..."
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

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] px-6 py-3.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3.5 py-1.5 font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              {t("common.cancel", tr("Hủy", "Cancel"))}
            </button>
            <button
              type="submit"
              disabled={submitting || !selectedStaffId || staffList.length === 0}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-1.5 font-bold transition disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">assignment_ind</span>
              <span>{submitting ? tr("Đang giao việc...", "Assigning...") : tr("Xác nhận phân công", "Confirm Assignment")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
