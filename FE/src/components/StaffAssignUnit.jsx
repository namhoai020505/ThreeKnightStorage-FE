import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import staffCheckInApi from "../services/api/staffCheckInApi";

export default function StaffAssignUnit({ reservationId, facilityId, unitTypeId, currentUnitCode, onAssigned }) {
  const [storageUnitId, setStorageUnitId] = useState("");
  const [reason, setReason] = useState("");
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [availableUnits, setAvailableUnits] = useState([]);
  const [unitsLoading, setUnitsLoading] = useState(Boolean(facilityId));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    if (!facilityId) return undefined;
    setUnitsLoading(true);
    staffCheckInApi
      .getUnits({
        facilityId: Number(facilityId),
        status: "available",
        unitTypeId: unitTypeId ? Number(unitTypeId) : undefined,
      })
      .then((units) => {
        if (active) {
          setAvailableUnits(
            units.filter(
              (u) =>
                String(u.physicalStatus || u.status).toLowerCase() === "available" &&
                (!unitTypeId || Number(u.unitTypeId) === Number(unitTypeId))
            )
          );
        }
      })
      .catch((err) => {
        if (active) setError(err.message || tr("Không thể tải danh sách ô kho trống.", "Unable to load available units."));
      })
      .finally(() => {
        if (active) setUnitsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [facilityId, unitTypeId]);

  async function submit(event) {
    event.preventDefault();
    const unitId = Number(storageUnitId);
    if (!Number.isInteger(unitId) || unitId <= 0) {
      setError(tr("Vui lòng chọn một ô kho hợp lệ.", "Please select a valid unit."));
      return;
    }
    if (lock.current) return;

    lock.current = true;
    setLoading(true);
    setError("");
    try {
      await staffCheckInApi.assignReservationUnit(reservationId, unitId, reason);
      setStorageUnitId("");
      setReason("");
      if (onAssigned) {
        await onAssigned();
      }
    } catch (err) {
      setError(err.message || tr("Không thể đổi ô kho. Vui lòng thử lại.", "Unable to reassign unit. Please try again."));
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-2 text-xs">
      <div className="flex flex-wrap items-end gap-2">
        <label className="font-semibold text-zinc-700 dark:text-zinc-300 flex-1 min-w-[200px]">
          <span className="block mb-1 text-[11px] text-amber-900 dark:text-amber-300 font-bold">
            {currentUnitCode
              ? tr(`Chọn ô kho thay thế cho kho hiện tại (${currentUnitCode}):`, `Select a replacement unit for current unit (${currentUnitCode}):`)
              : tr("Chọn ô kho khả dụng để gán cho đơn đặt:", "Select an available unit to assign:")}
          </span>
          <SelectDropdown
            required
            disabled={unitsLoading || !facilityId}
            value={storageUnitId}
            onChange={(event) => setStorageUnitId(event.target.value)}
            className="mt-0.5 h-10 block w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB]"
          >
            <option value="">
              {unitsLoading ? tr("Đang tải danh sách kho...", "Loading available units...") : tr("-- Chọn ô kho tương đương khả dụng --", "-- Select an equivalent available unit --")}
            </option>
            {availableUnits.map((unit) => (
              <option key={unit.unitId} value={unit.unitId}>
                {tr("Kho", "Unit")} {unit.unitCode} · {unit.unitTypeName || tr("Tiêu chuẩn", "Standard")}
              </option>
            ))}
          </SelectDropdown>
        </label>

        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={tr("Lý do đổi kho (tuỳ chọn)", "Reason for reassignment (optional)")}
          maxLength={255}
          className="h-10 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 text-xs text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
        />

        <button
          type="submit"
          disabled={loading || !facilityId}
          className="h-10 whitespace-nowrap bastion-chamfer-sm bg-amber-600 px-4 font-bold text-white transition-colors hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
        >
          {loading ? t("common.loading", tr("Đang xử lý...", "Processing...")) : tr("Xác nhận đổi kho", "Confirm Reassign")}
        </button>
      </div>
      {error && <p className="mt-1.5 text-[11px] font-semibold text-red-600 dark:text-red-400">{error}</p>}
    </form>
  );
}
