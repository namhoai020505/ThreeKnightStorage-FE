import { useLanguage } from "../context/LanguageContext";
import { useState } from "react";
import staffFacilityService from "../api/staffFacilityService";
import { useAuth } from "../context/AuthContext";
import { normalizeStaffUnitStatus } from "../utils/staffUnitStatusUtils";

export default function StaffUnitStatus({ unit, onUpdated }) {
  const { t, lang, translateStatus } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { user } = useAuth();
  const currentStatus = normalizeStaffUnitStatus(unit);
  const isOccupiedOrReserved = currentStatus === "occupied" || currentStatus === "reserved";
  const isPendingInspection = currentStatus === "pending_inspection";
  const isOutOfService = currentStatus === "out_of_service";
  const isCleaning = currentStatus === "cleaning";
  const isMaintenance = currentStatus === "maintenance";
  const isAvailable =
    currentStatus === "available" ||
    (!isOccupiedOrReserved && !isPendingInspection && !isOutOfService && !isCleaning && !isMaintenance);

  const [loadingAction, setLoadingAction] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Input state for transitions that require reasons
  const [promptTargetStatus, setPromptTargetStatus] = useState(null);
  const [reasonInput, setReasonInput] = useState("");

  // Parse task ownership lock info from unit.notes
  // Note format: [LOCKED_BY:{userId}:{userName}] {reason}
  const rawNotes = String(unit.notes || "").trim();
  let lockOwnerId = null;
  let lockOwnerName = "";
  let lockReason = rawNotes;

  if (rawNotes.startsWith("[LOCKED_BY:")) {
    const endBracket = rawNotes.indexOf("]");
    if (endBracket > 11) {
      const inner = rawNotes.slice(11, endBracket);
      const colonIdx = inner.indexOf(":");
      if (colonIdx >= 0) {
        lockOwnerId = inner.slice(0, colonIdx);
        lockOwnerName = inner.slice(colonIdx + 1);
      } else {
        lockOwnerId = inner;
      }
      lockReason = rawNotes.slice(endBracket + 1).trim();
    }
  }

  const currentUserId = user?.id || user?.userId || user?.employeeId;
  const isManager = Boolean(
    user?.role?.includes("manager") ||
    user?.role?.includes("admin") ||
    user?.roles?.some((r) => r.toLowerCase().includes("manager") || r.toLowerCase().includes("admin"))
  );

  const isOwner = Boolean(
    !lockOwnerId ||
    String(lockOwnerId) === String(currentUserId) ||
    isManager
  );

  async function executeStatusChange(nextStatus, reasonText = "") {
    const targetUnitId = unit.unitId || unit.id;
    const targetFacilityId = unit.facilityId;
    if (!targetFacilityId || !targetUnitId) {
      setError(tr("Thiếu mã cơ sở hoặc mã ô kho.", "Facility ID and Unit ID are required."));
      return;
    }

    setLoadingAction(nextStatus);
    setError("");
    setNotice("");

    try {
      await staffFacilityService.updatePhysicalStatus(targetFacilityId, targetUnitId, {
        physicalStatus: nextStatus,
        notes: reasonText,
        reason: reasonText,
      });

      const updatedNotes =
        nextStatus === "available"
          ? null
          : `[LOCKED_BY:${currentUserId}:${user?.fullName || "Staff"}] ${reasonText}`.trim();

      onUpdated?.({
        ...unit,
        status: nextStatus,
        physicalStatus: nextStatus,
        notes: updatedNotes,
      });

      setPromptTargetStatus(null);
      setReasonInput("");
      const nextStatusLabel = translateStatus ? translateStatus(nextStatus) : nextStatus.toUpperCase();
      setNotice(
        tr(
          `Đã chuyển trạng thái kho sang ${nextStatusLabel} thành công.`,
          `Unit status updated to ${nextStatusLabel} successfully.`
        )
      );
      setTimeout(() => setNotice(""), 4000);
    } catch (err) {
      setError(err?.message || tr("Không thể cập nhật trạng thái kho.", "Unable to update unit status."));
    } finally {
      setLoadingAction(null);
    }
  }

  function handleInitiateTransition(targetStatus) {
    setError("");
    if (targetStatus === "available") {
      executeStatusChange("available", "");
    } else {
      setPromptTargetStatus(targetStatus);
      setReasonInput("");
    }
  }

  function handleConfirmPrompt(e) {
    e.preventDefault();
    if (!reasonInput.trim()) {
      setError(tr("Vui lòng nhập lý do/ghi chú (bắt buộc).", "Please enter a reason/note (required)."));
      return;
    }
    executeStatusChange(promptTargetStatus, reasonInput.trim());
  }

  return (
    <div className="text-xs space-y-3">
      {/* Cảnh báo khi kho đang có khách thuê / giữ chỗ */}
      {isOccupiedOrReserved && (
        <div className="rounded-md border border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-950 dark:text-amber-200 space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
            <span className="material-symbols-outlined text-[18px] text-amber-700 dark:text-amber-400">lock</span>
            <span>
              {tr("Kho đang được thuê/giữ chỗ", "Unit is currently occupied/reserved")} ({currentStatus === "occupied" ? tr("Đang thuê", "Occupied") : tr("Đã giữ chỗ", "Reserved")})
            </span>
          </div>
          <p className="text-amber-800 dark:text-amber-200/90 leading-relaxed">
            {tr("Kho đang được thuê/giữ chỗ. Vui lòng xử lý qua luồng", "This unit is currently rented or reserved. Please handle via the")}{" "}
            <strong>{tr("Check-in", "Check-in")}</strong> {tr("hoặc", "or")} <strong>{tr("Trả kho", "Move-out")}</strong>.
          </p>
        </div>
      )}

      {/* Hiển thị Task Ownership Lock khi kho đang Cleaning hoặc Maintenance */}
      {(isCleaning || isMaintenance) && (
        <div className={`rounded-md border p-3.5 text-xs space-y-1.5 ${
          isCleaning ? "border-amber-300 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30" : "border-rose-300 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30"
        }`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold">
              <span className={`material-symbols-outlined text-[17px] ${isCleaning ? "text-amber-700 dark:text-amber-400" : "text-rose-700 dark:text-rose-400"}`}>
                lock
              </span>
              <span className={isCleaning ? "text-amber-950 dark:text-amber-200" : "text-rose-950 dark:text-rose-200"}>
                {tr("Đang xử lý bởi:", "Being handled by:")} <strong>{lockOwnerName || tr("Nhân viên vận hành", "Operations Staff")}</strong>
              </span>
            </div>
            <span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase border ${
              isCleaning ? "bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-800" : "bg-rose-100 dark:bg-rose-950/70 text-rose-900 dark:text-rose-300 border-rose-300 dark:border-rose-800"
            }`}>
              {isCleaning ? tr("Vệ sinh", "Cleaning") : tr("Bảo trì", "Maintenance")}
            </span>
          </div>

          <div className="text-zinc-700 dark:text-zinc-300 text-[11px] pt-1.5 border-t border-[#E4E6EC] dark:border-zinc-800">
            <span className="font-semibold text-zinc-900 dark:text-zinc-100">{tr("Lý do:", "Reason:")}</span>{" "}
            <span>{lockReason || tr("Đang bảo trì/vệ sinh theo phân công", "Scheduled maintenance/cleaning")}</span>
          </div>

          {/* Nếu người đang đăng nhập KHÔNG PHẢI là người giữ khóa */}
          {!isOwner && (
            <div className="mt-2 flex items-start gap-1.5 rounded-md bg-rose-100/80 dark:bg-rose-950/60 p-2 text-[11px] font-semibold text-rose-900 dark:text-rose-200 border border-rose-200 dark:border-rose-900">
              <span className="material-symbols-outlined text-[15px] text-rose-700 dark:text-rose-400 shrink-0 mt-0.5">block</span>
              <span>
                {tr(
                  `Bạn không phải là người đang phụ trách kho này (và không phải Quản lý). Chỉ người đang giữ khóa (${lockOwnerName}) hoặc Quản lý cơ sở mới có quyền cập nhật trạng thái.`,
                  `You are not the assigned handler (nor a Manager). Only the current lock holder (${lockOwnerName}) or Facility Manager can update this status.`
                )}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Cảnh báo khi kho đang chờ nghiệm thu sau trả kho / thanh lý */}
      {isPendingInspection && (
        <div className="rounded-md border border-sky-300 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/30 p-3.5 text-xs text-sky-950 dark:text-sky-200 space-y-2">
          <div className="flex items-center gap-1.5 font-bold text-sky-900 dark:text-sky-300">
            <span className="material-symbols-outlined text-[18px] text-sky-700 dark:text-sky-400">fact_check</span>
            <span>{tr("Ô kho đang chờ kiểm tra / nghiệm thu", "Unit is pending inspection")}</span>
          </div>
          <p className="text-sky-800 dark:text-sky-200/90 leading-relaxed">
            {tr(
              "Ô kho vừa kết thúc trả kho hoặc thanh lý. Vui lòng hoàn tất biên bản kiểm tra ở tab Trả kho, hoặc chuyển sang Vệ sinh / Bảo trì / Sẵn sàng sau khi xác nhận hiện trạng.",
              "This unit recently completed move-out or liquidation. Complete the inspection in the Move-out tab, or move it to Cleaning / Maintenance / Available after verifying physical condition."
            )}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={loadingAction != null}
              onClick={() => handleInitiateTransition("available")}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#047857] hover:bg-[#065f46] text-white px-3 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[15px]">check_circle</span>
              <span>{tr("Xác nhận Đạt (Sẵn sàng)", "Pass Inspection (Set Available)")}</span>
            </button>
            <button
              type="button"
              disabled={loadingAction != null}
              onClick={() => handleInitiateTransition("cleaning")}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-900 dark:text-amber-300 px-3 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[15px]">cleaning_services</span>
              <span>{tr("Chuyển sang Vệ sinh", "Move to Cleaning")}</span>
            </button>
            <button
              type="button"
              disabled={loadingAction != null}
              onClick={() => handleInitiateTransition("maintenance")}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-900 dark:text-rose-300 px-3 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[15px]">build</span>
              <span>{tr("Chuyển Bảo trì", "Move to Maintenance")}</span>
            </button>
          </div>
        </div>
      )}

      {/* Cảnh báo khi kho đang ngừng hoạt động */}
      {isOutOfService && (
        <div className="rounded-md border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900/60 p-3.5 text-xs text-zinc-800 dark:text-zinc-200 space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-zinc-950 dark:text-zinc-100">
            <span className="material-symbols-outlined text-[18px] text-zinc-600 dark:text-zinc-400">block</span>
            <span>{tr("Ô kho đang ngừng hoạt động (Out of Service)", "Unit is Out of Service")}</span>
          </div>
          <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
            {tr(
              "Ô kho hiện đã bị Quản lý cơ sở tạm ngưng khai thác. Liên hệ Quản lý cơ sở để mở lại trạng thái vận hành.",
              "This storage unit has been taken out of service by the Facility Manager. Contact your Facility Manager to reopen it."
            )}
          </p>
        </div>
      )}

      {/* Các nút chuyển tiếp trạng thái hợp lệ */}
      {!isOccupiedOrReserved && !isPendingInspection && !isOutOfService && (
        <div>
          {/* TRƯỜNG HỢP 1: Kho đang Available -> Có thể chọn Cleaning hoặc Maintenance (bắt buộc nhập lý do) */}
          {isAvailable && (
            <div className="space-y-2">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {tr("Thao tác chuyển trạng thái (Cần nhập lý do)", "Status transition actions (Reason required)")}
              </span>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={loadingAction != null}
                  onClick={() => handleInitiateTransition("cleaning")}
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-900 dark:text-amber-300 px-3.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px] text-amber-700 dark:text-amber-400">cleaning_services</span>
                  <span>{tr("Dọn dẹp ngắn hạn", "Short-term Cleaning")}</span>
                </button>

                <button
                  type="button"
                  disabled={loadingAction != null}
                  onClick={() => handleInitiateTransition("maintenance")}
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-rose-900 dark:text-rose-300 px-3.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px] text-rose-700 dark:text-rose-400">build</span>
                  <span>{tr("Sửa chữa / Bảo trì", "Repair / Maintenance")}</span>
                </button>
              </div>
            </div>
          )}

          {/* TRƯỜNG HỢP 2: Kho đang Cleaning -> Người giữ khóa có thể: Hoàn tất dọn dẹp (Về Available) HOẶC Phát hiện hư hỏng (Chuyển sang Maintenance) */}
          {isCleaning && isOwner && (
            <div className="space-y-2">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {tr("Bước tiếp theo của người phụ trách:", "Next action for assigned handler:")}
              </span>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={loadingAction != null}
                  onClick={() => handleInitiateTransition("available")}
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#047857] hover:bg-[#065f46] text-white px-3.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px]">check_circle</span>
                  <span>{tr("Hoàn tất dọn dẹp (Sẵn sàng)", "Complete Cleaning (Set Available)")}</span>
                </button>

                <button
                  type="button"
                  disabled={loadingAction != null}
                  onClick={() => handleInitiateTransition("maintenance")}
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-rose-900 dark:text-rose-300 px-3.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px] text-rose-700 dark:text-rose-400">build</span>
                  <span>{tr("Phát hiện hư hỏng (Chuyển Bảo trì)", "Damage Found (Move to Maintenance)")}</span>
                </button>
              </div>
            </div>
          )}

          {/* TRƯỜNG HỢP 3: Kho đang Maintenance -> Người giữ khóa có thể: Hoàn tất bảo trì (Về Available) HOẶC Chuyển sang Dọn dẹp (Cleaning) */}
          {isMaintenance && isOwner && (
            <div className="space-y-2">
              <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {tr("Bước tiếp theo của người phụ trách:", "Next action for assigned handler:")}
              </span>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={loadingAction != null}
                  onClick={() => handleInitiateTransition("available")}
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#047857] hover:bg-[#065f46] text-white px-3.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px]">check_circle</span>
                  <span>{tr("Hoàn tất bảo trì (Sẵn sàng)", "Complete Maintenance (Set Available)")}</span>
                </button>

                <button
                  type="button"
                  disabled={loadingAction != null}
                  onClick={() => handleInitiateTransition("cleaning")}
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-amber-900 dark:text-amber-300 px-3.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[16px] text-amber-700 dark:text-amber-400">cleaning_services</span>
                  <span>{tr("Chuyển sang Dọn dẹp", "Move to Cleaning")}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Form nhập lý do / ghi chú bắt buộc trước khi chuyển trạng thái */}
      {promptTargetStatus && (
        <form onSubmit={handleConfirmPrompt} className="mt-3 rounded-md border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/25 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-indigo-950 dark:text-indigo-200 text-xs flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-[#2563EB] dark:text-blue-400">edit_note</span>
              <span>
                {tr(
                  `Nhập lý do chuyển sang ${translateStatus ? translateStatus(promptTargetStatus) : promptTargetStatus.toUpperCase()} (Bắt buộc):`,
                  `Enter reason for switching to ${translateStatus ? translateStatus(promptTargetStatus) : promptTargetStatus.toUpperCase()} (Required):`
                )}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setPromptTargetStatus(null)}
              className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 text-xs cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[14px]">close</span>
              <span>{t("common.cancel", tr("Hủy", "Cancel"))}</span>
            </button>
          </div>

          <textarea
            required
            rows={2}
            value={reasonInput}
            onChange={(e) => setReasonInput(e.target.value)}
            placeholder={
              promptTargetStatus === "cleaning"
                ? tr("VD: Sàn nhà bị bụi bẩn, có rác thải cần quét dọn...", "e.g., Dusty floor, leftover packaging debris to sweep...")
                : tr("VD: Cửa cuốn bị kẹt, đèn chiếu sáng bị cháy cần thay...", "e.g., Roller door jammed, light bulb burned out...")
            }
            className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] p-2.5 text-xs text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPromptTargetStatus(null)}
              className="h-9 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
            >
              {tr("Hủy bỏ", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={loadingAction != null || !reasonInput.trim()}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <span>{loadingAction ? tr("Đang lưu...", "Saving...") : tr("Xác nhận & Giữ khóa", "Confirm & Lock Task")}</span>
            </button>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-md bg-rose-50 dark:bg-rose-950/40 p-2.5 text-[11px] font-semibold text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-md bg-emerald-50 dark:bg-emerald-950/40 p-2.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-900">
          {notice}
        </p>
      )}
    </div>
  );
}