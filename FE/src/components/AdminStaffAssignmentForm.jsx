import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import { Plus, AlertTriangle, X } from "lucide-react";
import adminStaffAssignmentService from "../api/adminStaffAssignmentService";
import adminFacilityService from "../api/adminFacilityService";
import { MANAGER_ROLES, USER_ROLES } from "../constants/roles";

export default function AdminStaffAssignmentForm({
  employee, userRoles, user, disabled, onSavingChange, onCreated, onClose }) {
  const { t, lang, formatDate, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const [facilityId, setFacilityId] = useState("");
  const [facilities, setFacilities] = useState([]);
  const [loadingFacilities, setLoadingFacilities] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    setLoadingFacilities(true);
    adminFacilityService.getFacilities({ PageSize: 50 }).then(
      (res) => {
        if (mounted.current) {
          const list = res?.items || [];
          setFacilities(list);
          if (list.length > 0 && !facilityId) {
            const activeAssignedIds = new Set(
              (employee?.facilityAssignments || [])
                .filter((a) => a.isActive)
                .map((a) => Number(a.facilityId))
            );
            const firstUnassigned = list.find((fac) => !activeAssignedIds.has(Number(fac.id)));
            setFacilityId(String((firstUnassigned || list[0]).id));
          }
        }
      },
      () => {
        if (mounted.current) setFacilities([]);
      }
    ).finally(() => {
      if (mounted.current) setLoadingFacilities(false);
    });

    return () => {
      mounted.current = false;
    };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (disabled || submitting.current) return;
    setError("");
    const parsedFacilityId = Number(facilityId);
    if (!Number.isSafeInteger(parsedFacilityId) || parsedFacilityId <= 0) {
      setError(tr("Vui lòng chọn một cơ sở hợp lệ.", "Please select a valid facility."));
      return;
    }

    // Auto-resolve role based on existing employee roles (default to Staff or Manager)
    const roleList = userRoles || user?.roles || employee?.roles || [];
    const isManager = roleList.some((r) =>
      MANAGER_ROLES.includes(String(r?.code || r?.name || r || "").toLowerCase())
    );
    const targetRole = isManager ? USER_ROLES.FACILITY_MANAGER : USER_ROLES.FACILITY_STAFF;
    const targetEmployeeId = employee?.userId || user?.id;

    submitting.current = true;
    setSaving(true);
    onSavingChange(true);
    let assignment;
    try {
      assignment = await adminStaffAssignmentService.create({
        employeeId: targetEmployeeId,
        facilityId: parsedFacilityId,
        assignmentRole: targetRole,
        startsAt: new Date().toISOString(),
        endsAt: null,
      });
    } catch (err) {
      if (mounted.current)
        setError(err.message || tr("Không thể tạo phân công cơ sở.", "Failed to create facility assignment."));
      return;
    } finally {
      submitting.current = false;
      if (mounted.current) {
        setSaving(false);
        onSavingChange(false);
      }
    }
    window.dispatchEvent(new Event("admin-data-changed"));
    if (mounted.current) {
      onCreated(assignment);
      onClose?.();
    }
  }

  return (
    <div className="mb-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h4 className="font-display text-xs font-bold text-zinc-950 dark:text-zinc-100 flex items-center gap-1.5">
          <Plus size={14} className="text-[#2563EB] dark:text-[#3B82F6]" />
          {tr("Phân công vào cơ sở chi nhánh", "Assign to Facility Branch")}
        </h4>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Đóng", "Close")}
            className="rounded-md p-1 text-zinc-400 hover:bg-white dark:hover:bg-zinc-800 hover:text-zinc-700 dark:hover:text-zinc-200 transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="mb-3 flex items-center gap-2 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle size={15} className="shrink-0" />
          <p className="text-xs">{error}</p>
        </div>
      )}

      <form onSubmit={submit} className="flex flex-col sm:flex-row sm:items-end gap-3">
        <div className="flex-1 w-full">
          <label className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200 mb-1">
            {tr("Chọn cơ sở", "Select Facility")} <span className="text-red-600 dark:text-red-400">*</span>
          </label>
          <SelectDropdown
            value={facilityId}
            disabled={disabled || saving || loadingFacilities}
            onChange={(e) => setFacilityId(e.target.value)}
            className="w-full"
            triggerClassName="!h-9 !rounded-md !text-xs"
          >
            {facilities.length === 0 ? (
              <option value="">
                {loadingFacilities
                  ? tr("Đang tải danh sách cơ sở...", "Loading facilities...")
                  : tr("Không có cơ sở nào", "No facilities available")}
              </option>
            ) : (
              facilities.map((fac) => (
                <option key={fac.id} value={fac.id}>
                  {fac.code} — {fac.name} {fac.city ? `(${fac.city})` : ""}
                </option>
              ))
            )}
          </SelectDropdown>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {onClose && (
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {tr("Hủy", "Cancel")}
            </button>
          )}
          <button
            type="submit"
            disabled={disabled || saving || !facilityId}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Plus size={14} />
            {saving ? tr("Đang phân công...", "Assigning...") : tr("Xác nhận phân công", "Confirm Assignment")}
          </button>
        </div>
      </form>
    </div>
  );
}
