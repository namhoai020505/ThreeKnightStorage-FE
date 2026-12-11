import { useLanguage } from "../context/LanguageContext";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import managerService from "../api/managerCoreService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { FacilityBarActions } from "../components/FacilitySwitcher";
import PeakAccessHoursPanel from "../components/PeakAccessHoursPanel";
import { formatVnd } from "../lib/utils";

export default function ManagerDashboard() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { facilityId, loading: facilityLoading } = useManagerFacility();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await managerService.getDashboard(facilityId);
      setData(res);
    } catch (err) {
      setError(err?.message || tr("Không thể tải bảng điều khiển cơ sở.", "Unable to load facility dashboard."));
    } finally {
      setLoading(false);
    }
  }, [facilityId, facilityLoading]);

  useEffect(() => {
    if (!facilityLoading && !facilityId) {
      setLoading(false);
    } else if (facilityId) {
      loadDashboard();
    }
  }, [facilityId, facilityLoading, loadDashboard]);

  const stats = {
    totalUnits: data?.totalUnits ?? 0,
    occupiedUnits: data?.occupiedUnits ?? 0,
    availableUnits: data?.availableUnits ?? 0,
    reservedUnits: data?.reservedUnits ?? 0,
    maintenanceUnits: data?.maintenanceUnits ?? 0,
    occupancyRate: data?.occupancyRate ?? (
      data?.totalUnits ? Math.round(((data?.occupiedUnits || 0) / data.totalUnits) * 100) : 0
    ),
    thisMonthRevenue: data?.thisMonthRevenue ?? 0,
    totalOutstandingDebt: data?.totalOutstandingDebt ?? 0,
    openTicketsCount: data?.openTicketsCount ?? 0,
    urgentTicketsCount: data?.urgentTicketsCount ?? 0,
    dailySchedule: {
      todayCheckInsCount: data?.dailySchedule?.todayCheckInsCount ?? 0,
      todayCheckOutsCount: data?.dailySchedule?.todayCheckOutsCount ?? 0,
      todayInspectionsCount: data?.dailySchedule?.todayInspectionsCount ?? 0,
    },
  };

  return (
    <div className="space-y-4">
      {/* Top Facility Bar Action: Refresh button placed in FacilitySwitcher */}
      <FacilityBarActions>
        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading || facilityLoading || !facilityId}
          className="whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition disabled:opacity-50 cursor-pointer"
        >
          {loading ? t("common.loading", tr("Đang tải...", "Loading...")) : t("common.refresh", tr("Làm mới", "Refresh"))}
        </button>
      </FacilityBarActions>

      {/* Error Banner */}
      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-800 dark:text-rose-200">
          <p className="font-semibold">{error}</p>
          <button type="button" onClick={loadDashboard} className="mt-1 font-bold underline hover:no-underline cursor-pointer">
            {t("common.retry", tr("Thử lại", "Retry"))}
          </button>
        </div>
      )}

      {/* Loading state */}
      {loading && !data && (
        <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] py-12 text-center text-xs text-zinc-400 dark:text-zinc-500">
          {t("common.loading", "Đang tải dữ liệu...")}
        </div>
      )}

      {/* Main Content */}
      {(!loading || data) && (
        <>
          {/* Top 4 Key KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* {t("manager.occupancy_rate", "Tỷ lệ lấp đầy")} — Featured Obsidian Anchor KPI */}
            <div className="rounded-lg border border-zinc-800 bg-[#18181B] p-4 text-white">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                {t("manager.occupancy_rate", "Tỷ lệ lấp đầy")}
              </div>
              <div className="mt-2 font-display font-mono tabular-nums text-2xl font-bold text-[#3B82F6]">
                {Number(stats.occupancyRate || 0).toFixed(1)}%
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-zinc-400 font-mono tabular-nums">
                <span>{t("status.occupied", "Đang thuê")}: {stats.occupiedUnits} / {stats.totalUnits}</span>
                <span className="font-semibold text-emerald-400">{t("status.available", "Trống")}: {stats.availableUnits}</span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-[#2563EB]"
                  style={{ width: `${Math.min(100, Math.max(0, stats.occupancyRate))}%` }}
                />
              </div>
            </div>

            {/* This {t("manager.month_revenue", "Doanh thu kỳ này")} */}
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t("manager.month_revenue", "Doanh thu kỳ này")}
              </div>
              <div className="mt-2 font-display font-mono tabular-nums text-2xl font-bold text-zinc-950 dark:text-zinc-100">
                {formatVnd(stats.thisMonthRevenue)}
              </div>
              
            </div>

            {/* Outstanding Debt */}
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t("manager.overdue_debt", "Nợ cước quá hạn")}
              </div>
              <div className="mt-2 font-display font-mono tabular-nums text-2xl font-bold text-rose-600 dark:text-rose-400">
                {formatVnd(stats.totalOutstandingDebt)}
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>{t("manager.action_required", "Cần xử lý")}</span>
                <Link to="/manager-delinquent-cases" className="font-semibold text-rose-600 dark:text-rose-400 hover:underline">
                  {t("common.view", "Xem lại")} &rarr;
                </Link>
              </div>
            </div>

            {/* Open / Urgent Tickets */}
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                {t("manager.open_tickets", "Sự cố đang mở")}
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display font-mono tabular-nums text-2xl font-bold text-zinc-950 dark:text-zinc-100">{stats.openTicketsCount}</span>
                {stats.urgentTicketsCount > 0 && (
                  <span className="rounded-sm bg-rose-50 dark:bg-rose-950/50 px-1.5 py-0.5 font-mono tabular-nums text-xs font-semibold text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                    {stats.urgentTicketsCount} {t("tickets.urgent", "Khẩn cấp")}
                  </span>
                )}
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>{t("staff.tasks", "Nhiệm vụ")}</span>
                <Link to="/manager-tickets" className="font-semibold text-[#2563EB] dark:text-[#3B82F6] hover:underline">
                  {t("common.view", "Xem")} &rarr;
                </Link>
              </div>
            </div>
          </div>

          {/* Row 2: Today's Daily Schedule & Inventory Overview */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Today's Operational Schedule */}
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4">
              <div className="flex items-center justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
                <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">{t("manager.today_schedule", "Lịch trình hôm nay")}</h2>
                <span className="rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2 py-0.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  {t("common.realtime", "Trực tiếp")}
                </span>
              </div>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3">
                  <div>
                    <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{t("manager.expected_checkin", "Khách nhận kho")}</div>
                    
                  </div>
                  <div className="font-display font-mono tabular-nums text-xl font-bold text-zinc-950 dark:text-zinc-100">
                    {stats.dailySchedule.todayCheckInsCount}
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3">
                  <div>
                    <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{tr("Khách trả kho", "Check-out")}</div>
                  </div>
                  <div className="font-display font-mono tabular-nums text-xl font-bold text-zinc-950 dark:text-zinc-100">
                    {stats.dailySchedule.todayCheckOutsCount}
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3">
                  <div>
                    <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{t("manager.unit_inspections", tr("Kiểm tra ô kho", "Unit Inspections"))}</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">{tr("Bảo trì & đánh giá hiện trạng", "Maintenance & condition review")}</div>
                  </div>
                  <div className="font-display font-mono tabular-nums text-xl font-bold text-zinc-950 dark:text-zinc-100">
                    {stats.dailySchedule.todayInspectionsCount}
                  </div>
                </div>
              </div>

              <div className="mt-4 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3">
                <Link
                  to="/manager-tickets"
                  className="block text-center text-xs font-semibold text-[#2563EB] dark:text-[#3B82F6] hover:underline"
                >
                  {tr("Xem sự cố & nhiệm vụ cơ sở", "View Facility Tickets & Tasks")} &rarr;
                </Link>
              </div>
            </div>

            {/* Inventory Distribution */}
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
                <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">{tr("Phân bổ trạng thái ô kho", "Unit Status Distribution")}</h2>
                <Link to="/manager-units" className="whitespace-nowrap text-xs font-semibold text-[#2563EB] dark:text-[#3B82F6] hover:underline">
                  {tr("Ô kho & Mặt bằng", "Units & Layout")} &rarr;
                </Link>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                <div className="rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3 text-center">
                  <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">{tr("Tổng cộng", "Total")}</div>
                  <div className="mt-1 font-display font-mono tabular-nums text-xl font-bold text-zinc-950 dark:text-zinc-100">{stats.totalUnits}</div>
                  <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">{tr("Tất cả ô kho", "All Units")}</div>
                </div>
                <div className="rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 p-3 text-center">
                  <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">{tr("Đang thuê", "Occupied")}</div>
                  <div className="mt-1 font-display font-mono tabular-nums text-xl font-bold text-indigo-900 dark:text-indigo-200">{stats.occupiedUnits}</div>
                  <div className="mt-0.5 text-[11px] text-indigo-600 dark:text-indigo-400">{tr("Đang hoạt động", "Active")}</div>
                </div>
                <div className="rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 p-3 text-center">
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">{tr("Khả dụng", "Available")}</div>
                  <div className="mt-1 font-display font-mono tabular-nums text-xl font-bold text-emerald-900 dark:text-emerald-200">{stats.availableUnits}</div>
                  <div className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">{tr("Sẵn sàng", "Ready")}</div>
                </div>
                <div className="rounded-md border border-amber-200 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 p-3 text-center">
                  <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">{tr("Đã đặt trước", "Reserved")}</div>
                  <div className="mt-1 font-display font-mono tabular-nums text-xl font-bold text-amber-900 dark:text-amber-200">{stats.reservedUnits}</div>
                  <div className="mt-0.5 text-[11px] text-amber-600 dark:text-amber-400">{tr("Chờ nhận", "Pending")}</div>
                </div>
                <div className="rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/30 p-3 text-center">
                  <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">{tr("Bảo trì", "Maintenance")}</div>
                  <div className="mt-1 font-display font-mono tabular-nums text-xl font-bold text-rose-900 dark:text-rose-200">{stats.maintenanceUnits}</div>
                  <div className="mt-0.5 text-[11px] text-rose-600 dark:text-rose-400">{tr("Sửa chữa", "Repair")}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Row 3: Group 7 Peak Access Hours & Staffing Coverage */}
          <PeakAccessHoursPanel
            mode="manager"
            defaultFacilityId={facilityId}
            showShiftCta={true}
            title={tr("Giờ cao điểm truy cập & Đối chiếu nhân sự trực", "Peak Access Hours & Staffing Coverage")}
          />
        </>
      )}
    </div>
  );
}
