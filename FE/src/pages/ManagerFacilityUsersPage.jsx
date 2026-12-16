import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useState, useEffect, useMemo, useRef, useCallback, useId } from "react";
import { Link } from "react-router-dom";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import managerUserService from "../api/managerUserService";
import managerService from "../api/managerCoreService";
import PAGINATION from "../constants/pagination";
import { formatVnd } from "../lib/utils";
import {
  STAFF_POSITION_OPTIONS,
  enrichFacilityCustomers,
  filterFacilityCustomers,
  filterFacilityStaff,
  formatStaffPositionLabel,
  isManagerRole,
  resolveStaffIsActive,
  resolveStaffPositionValue,
  summarizeFacilityUsers,
} from "../utils/facilityUsersUtils";

function getCustomerStatusBadge(status, isVi) {
  switch (status) {
    case "overdue":
      return {
        label: isVi ? "Quá hạn" : "Overdue",
        dot: "bg-[#DC2626] dark:bg-[#F87171] animate-pulse",
        pill: "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] dark:border-red-800 dark:bg-red-950/60 dark:text-[#FDA4AF]",
      };
    case "active":
      return {
        label: isVi ? "Đang thuê" : "Active",
        dot: "bg-[#4F46E5] dark:bg-[#818CF8]",
        pill: "border-[#C7D2FE] bg-[#EEF2FF] text-[#4338CA] dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-[#A5B4FC]",
      };
    case "reserved":
      return {
        label: isVi ? "Đã đặt chỗ" : "Reserved",
        dot: "bg-[#D97706] dark:bg-[#FBBF24]",
        pill: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] dark:border-amber-800 dark:bg-amber-950/60 dark:text-[#FCD34D]",
      };
    case "moved_out":
      return {
        label: isVi ? "Đã trả kho" : "Moved Out",
        dot: "bg-zinc-400 dark:bg-zinc-500",
        pill: "border-[#D4D7DF] bg-[#F4F5F8] text-zinc-600 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-400",
      };
    default:
      return {
        label: isVi ? "Chưa thuê" : "No Rental",
        dot: "bg-zinc-400 dark:bg-zinc-500",
        pill: "border-[#D4D7DF] bg-[#F4F5F8] text-zinc-600 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-400",
      };
  }
}

export default function ManagerFacilityUsersPage() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { activeFacility, facilityId, loading: facilityLoading } = useManagerFacility();

  const [activeTab, setActiveTab] = useState("staff"); // 'staff' | 'customers'

  // Unified Directory State (both tabs stay synchronized together)
  const [staffList, setStaffList] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  // Filters per tab
  const [staffSearch, setStaffSearch] = useState("");
  const [staffStatusFilter, setStaffStatusFilter] = useState("all"); // 'all' | 'active' | 'inactive'
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerStatusFilter, setCustomerStatusFilter] = useState("all"); // 'all' | 'active' | 'overdue' | 'reserved' | 'moved_out'

  // Staff Modal State
  const [staffModalMode, setStaffModalMode] = useState(null); // 'create' | 'edit' | null
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [staffFormData, setStaffFormData] = useState({
    fullName: "",
    email: "",
    phoneNumber: "",
    password: "",
    position: STAFF_POSITION_OPTIONS[0].value,
    isActive: true,
  });
  const [staffSubmitting, setStaffSubmitting] = useState(false);
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);
  const [modalErrorMsg, setModalErrorMsg] = useState("");

  const [toastMsg, setToastMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const directoryRequestId = useRef(0);
  const staffTabRef = useRef(null);
  const customersTabRef = useRef(null);
  const staffDialogRef = useRef(null);

  const staffTabId = useId();
  const customersTabId = useId();
  const modalTitleId = useId();

  const loadDirectory = useCallback(async () => {
    if (facilityLoading) return;
    if (!facilityId) {
      setStaffList([]);
      setCustomers([]);
      setDirectoryLoading(false);
      setHasLoadedOnce(true);
      return;
    }

    const cur = ++directoryRequestId.current;
    setDirectoryLoading(true);
    setErrorMsg("");

    const [staffRes, customersRes, agreementsRes] = await Promise.allSettled([
      managerUserService.getStaffs(facilityId),
      managerUserService.getFacilityCustomers(facilityId),
      managerService.getAgreements(facilityId, { pageSize: PAGINATION.MAX_PAGE_SIZE }),
    ]);

    if (cur !== directoryRequestId.current) return;

    const errors = [];

    if (staffRes.status === "fulfilled") {
      const rawStaff = Array.isArray(staffRes.value) ? staffRes.value : [];
      const staffOnly = rawStaff.filter(
        (s) => !isManagerRole(s.role) && !isManagerRole(s.assignmentRole) && !isManagerRole(s.position)
      );
      setStaffList(staffOnly);
    } else {
      errors.push(staffRes.reason?.message || tr("Không thể tải danh sách nhân viên.", "Unable to load facility staff."));
    }

    const facilityAgreements =
      agreementsRes.status === "fulfilled"
        ? Array.isArray(agreementsRes.value?.items)
          ? agreementsRes.value.items
          : Array.isArray(agreementsRes.value)
            ? agreementsRes.value
            : []
        : [];

    if (customersRes.status === "fulfilled") {
      const rawCustomers = Array.isArray(customersRes.value) ? customersRes.value : [];
      setCustomers(enrichFacilityCustomers(rawCustomers, facilityAgreements));
    } else if (facilityAgreements.length > 0) {
      setCustomers(enrichFacilityCustomers([], facilityAgreements));
    } else {
      errors.push(
        customersRes.reason?.message || tr("Không thể tải danh sách khách hàng cơ sở.", "Unable to load facility customers.")
      );
    }

    if (errors.length > 0) {
      setErrorMsg(errors.join(" "));
    }

    setDirectoryLoading(false);
    setHasLoadedOnce(true);
  }, [facilityId, facilityLoading, isVi]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  // Reset tab filters cleanly when switching facilities
  useEffect(() => {
    setStaffSearch("");
    setStaffStatusFilter("all");
    setCustomerSearch("");
    setCustomerStatusFilter("all");
    setHasLoadedOnce(false);
  }, [facilityId]);

  // Native <dialog> synchronization (modern-web-guidance: dialog)
  useEffect(() => {
    const dialog = staffDialogRef.current;
    if (!dialog) return undefined;

    if (staffModalMode && !dialog.open) {
      dialog.showModal();
    } else if (!staffModalMode && dialog.open) {
      dialog.close();
    }

    const handleClose = () => {
      dialog.returnValue = "";
      setStaffModalMode(null);
      setSelectedStaff(null);
      setModalErrorMsg("");
    };

    const handleCancel = (e) => {
      if (staffSubmitting) {
        e.preventDefault();
      }
    };

    dialog.addEventListener("close", handleClose);
    dialog.addEventListener("cancel", handleCancel);
    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("cancel", handleCancel);
    };
  }, [staffModalMode, staffSubmitting]);

  // Derived summaries & filtered lists
  const summary = useMemo(() => summarizeFacilityUsers(staffList, customers), [staffList, customers]);

  const filteredStaffList = useMemo(
    () => filterFacilityStaff(staffList, { search: staffSearch, statusFilter: staffStatusFilter, isVi }),
    [staffList, staffSearch, staffStatusFilter, isVi]
  );

  const filteredCustomers = useMemo(
    () => filterFacilityCustomers(customers, { search: customerSearch, statusFilter: customerStatusFilter }),
    [customers, customerSearch, customerStatusFilter]
  );

  // Keyboard navigation for accessible tablist (selection follows focus — both lists are preloaded)
  const handleTabKeyDown = (e) => {
    const order = [
      { id: "staff", ref: staffTabRef },
      { id: "customers", ref: customersTabRef },
    ];
    const currentIdx = order.findIndex((item) => item.id === activeTab);
    let nextIdx = -1;

    if (e.key === "ArrowRight") nextIdx = (currentIdx + 1) % order.length;
    else if (e.key === "ArrowLeft") nextIdx = (currentIdx - 1 + order.length) % order.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = order.length - 1;

    if (nextIdx >= 0) {
      e.preventDefault();
      const target = order[nextIdx];
      setActiveTab(target.id);
      target.ref.current?.focus();
    }
  };

  // Handlers for Staff Modals
  function openCreateStaffModal() {
    setSelectedStaff(null);
    setStaffFormData({
      fullName: "",
      email: "",
      phoneNumber: "",
      password: "",
      position: STAFF_POSITION_OPTIONS[0].value,
      isActive: true,
    });
    setModalErrorMsg("");
    setStaffModalMode("create");
  }

  function openEditStaffModal(staff) {
    setSelectedStaff(staff);
    setStaffFormData({
      fullName: staff.fullName || staff.name || "",
      email: staff.email || "",
      phoneNumber: staff.phoneNumber || staff.phone || "",
      password: "",
      position: resolveStaffPositionValue(staff.position || staff.assignmentRole || staff.role),
      isActive: resolveStaffIsActive(staff),
    });
    setModalErrorMsg("");
    setStaffModalMode("edit");
  }

  function closeStaffModal() {
    if (staffSubmitting) return;
    if (staffDialogRef.current?.open) {
      staffDialogRef.current.close();
    } else {
      setStaffModalMode(null);
      setSelectedStaff(null);
      setModalErrorMsg("");
    }
  }

  async function handleSaveStaff(e) {
    e.preventDefault();

    if (staffModalMode === "create" && (!staffFormData.password || staffFormData.password.trim().length < 6)) {
      setModalErrorMsg(tr("Mật khẩu ban đầu phải có ít nhất 6 ký tự.", "Initial password must be at least 6 characters."));
      return;
    }

    if (!facilityId || Number(facilityId) <= 0) {
      setModalErrorMsg(tr("Vui lòng chọn cơ sở quản lý hợp lệ trước khi thao tác.", "Please select a valid facility first."));
      return;
    }

    setStaffSubmitting(true);
    setModalErrorMsg("");

    try {
      if (staffModalMode === "create") {
        const payload = {
          ...staffFormData,
          facilityId: Number(facilityId),
          assignmentRole: staffFormData.position || "facility_staff",
        };
        await managerUserService.createStaff(payload);
        setToastMsg(
          tr(
            `Đã thêm nhân viên "${staffFormData.fullName}" thành công.`,
            `Staff member "${staffFormData.fullName}" added successfully.`
          )
        );
      } else if (staffModalMode === "edit" && selectedStaff) {
        const payload = {
          fullName: staffFormData.fullName,
          phoneNumber: staffFormData.phoneNumber,
          position: staffFormData.position,
          assignmentRole: staffFormData.position,
          isActive: staffFormData.isActive,
          facilityId: Number(facilityId),
        };
        const staffId = selectedStaff?.userId ?? selectedStaff?.id;
        await managerUserService.updateStaff(staffId, payload);
        setToastMsg(
          tr(
            `Đã cập nhật thông tin nhân viên "${staffFormData.fullName}".`,
            `Updated staff member "${staffFormData.fullName}".`
          )
        );
      }
      if (staffDialogRef.current?.open) {
        staffDialogRef.current.close();
      } else {
        setStaffModalMode(null);
      }
      await loadDirectory();
    } catch (err) {
      setModalErrorMsg(err.message || tr("Lỗi lưu thông tin nhân viên.", "Failed to save staff information."));
    } finally {
      setStaffSubmitting(false);
    }
  }

  async function handleToggleStaffStatus(staff) {
    const targetStaffId = staff?.userId ?? staff?.id;
    if (!targetStaffId) return;
    const nextStatus = !resolveStaffIsActive(staff);
    setStatusUpdatingId(targetStaffId);
    setErrorMsg("");

    setStaffList((prev) =>
      prev.map((s) =>
        (s.userId ?? s.id) === targetStaffId
          ? { ...s, isActive: nextStatus, userStatus: nextStatus ? "active" : "inactive" }
          : s
      )
    );

    try {
      await managerUserService.updateStaffStatus(targetStaffId, nextStatus);
      const staffDisplayName = staff.fullName || staff.name;
      setToastMsg(
        isVi
          ? `Đã chuyển nhân viên "${staffDisplayName}" sang ${nextStatus ? "Hoạt động" : "Ngừng hoạt động"}.`
          : `Changed staff "${staffDisplayName}" status to ${nextStatus ? "Active" : "Inactive"}.`
      );
    } catch (err) {
      setStaffList((prev) =>
        prev.map((s) =>
          (s.userId ?? s.id) === targetStaffId
            ? { ...s, isActive: !nextStatus, userStatus: !nextStatus ? "active" : "inactive" }
            : s
        )
      );
      setErrorMsg(err.message || tr("Không thể cập nhật trạng thái nhân viên.", "Unable to update staff status."));
    } finally {
      setStatusUpdatingId(null);
    }
  }

  const displayCount = (n) => (!hasLoadedOnce && directoryLoading ? "…" : n);

  const staffFilterOptions = [
    { id: "all", label: tr("Tất cả", "All"), count: summary.totalStaff },
    { id: "active", label: tr("Hoạt động", "Active"), count: summary.activeStaff },
    { id: "inactive", label: tr("Ngừng hoạt động", "Inactive"), count: summary.inactiveStaff },
  ];

  const customerFilterOptions = [
    { id: "all", label: tr("Tất cả", "All"), count: summary.totalCustomers },
    { id: "active", label: tr("Đang thuê", "Active"), count: summary.activeCustomers },
    { id: "overdue", label: tr("Quá hạn", "Overdue"), count: summary.overdueCustomers },
    ...(summary.reservedCustomers > 0
      ? [{ id: "reserved", label: tr("Đã đặt chỗ", "Reserved"), count: summary.reservedCustomers }]
      : []),
    { id: "moved_out", label: tr("Đã trả kho", "Moved Out"), count: summary.movedOutCustomers },
  ];

  return (
    <div className="space-y-5">
      {/* Page Header + Accessible Single-Row Tablist */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
            {t("nav.staff_customers", tr("Nhân sự & Khách hàng", "Staff & Customers"))}
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {tr("Cơ sở quản lý:", "Managed Facility:")}{" "}
            <strong className="text-zinc-900 dark:text-zinc-100">
              {activeFacility?.name
                ? `${activeFacility.name} (${activeFacility.code || `ID: ${facilityId}`})`
                : facilityId
                  ? tr(`Cơ sở #${facilityId}`, `Facility #${facilityId}`)
                  : tr("Tất cả cơ sở", "All Facilities")}
            </strong>
          </p>
        </div>

        {/* Single-row accessible tablist with non-color-only border underline */}
        <div
          role="tablist"
          aria-label={t("manager.directory_tabs_aria", tr("Chuyển danh mục nhân sự và khách hàng", "Switch staff and customer directory"))}
          onKeyDown={handleTabKeyDown}
          className="inline-flex flex-nowrap overflow-x-auto items-center gap-1 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-1 dark:border-zinc-800 dark:bg-[#18181B]"
          {...{ focusgroup: "tablist nomemory" }}
        >
          <button
            ref={staffTabRef}
            id={staffTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === "staff"}
            tabIndex={activeTab === "staff" ? 0 : -1}
            onClick={() => setActiveTab("staff")}
            className={`tk-tab inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
              activeTab === "staff"
                ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
            {...(activeTab === "staff" ? { focusgroupstart: "" } : {})}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">badge</span>
            <span>
              {t("manager.facility_staff_tab", tr("Nhân viên cơ sở", "Facility Staff"))} (
              <span className="font-mono tabular-nums">{displayCount(summary.totalStaff)}</span>)
            </span>
          </button>

          <button
            ref={customersTabRef}
            id={customersTabId}
            type="button"
            role="tab"
            aria-selected={activeTab === "customers"}
            tabIndex={activeTab === "customers" ? 0 : -1}
            onClick={() => setActiveTab("customers")}
            className={`tk-tab inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
              activeTab === "customers"
                ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
            {...(activeTab === "customers" ? { focusgroupstart: "" } : {})}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">group</span>
            <span>
              {t("nav.customers", tr("Khách hàng", "Customers"))} (
              <span className="font-mono tabular-nums">{displayCount(summary.totalCustomers)}</span>)
            </span>
          </button>
        </div>
      </div>

      {/* Synchronized 4-Card KPI Strip (loads both staff & customers upfront so counts never desync) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setActiveTab("staff");
            setStaffStatusFilter("all");
          }}
          className={`rounded-lg border p-3.5 text-left transition cursor-pointer ${
            activeTab === "staff"
              ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#18181B]"
              : "border-[#D4D7DF] bg-white hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#121216] dark:hover:border-zinc-700"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${activeTab === "staff" ? "text-zinc-400" : "text-zinc-500 dark:text-zinc-400"}`}>
              {t("manager.kpi_facility_staff", tr("Nhân viên cơ sở", "Facility Staff"))}
            </span>
            <span className={`material-symbols-outlined text-[18px] ${activeTab === "staff" ? "text-[#3B82F6]" : "text-zinc-400"}`} aria-hidden="true">
              badge
            </span>
          </div>
          <div className={`mt-1.5 font-display font-mono text-2xl font-black tabular-nums ${activeTab === "staff" ? "text-white" : "text-zinc-950 dark:text-zinc-100"}`}>
            {displayCount(summary.totalStaff)}
          </div>
          <p className={`mt-0.5 font-mono text-[11px] tabular-nums ${activeTab === "staff" ? "text-zinc-300" : "text-zinc-500 dark:text-zinc-400"}`}>
            {hasLoadedOnce
              ? tr(`${summary.activeStaff} đang hoạt động`, `${summary.activeStaff} active`)
              : tr("Đang đồng bộ...", "Syncing...")}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("customers");
            setCustomerStatusFilter("all");
          }}
          className={`rounded-lg border p-3.5 text-left transition cursor-pointer ${
            activeTab === "customers" && customerStatusFilter === "all"
              ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#18181B]"
              : "border-[#D4D7DF] bg-white hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#121216] dark:hover:border-zinc-700"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${activeTab === "customers" && customerStatusFilter === "all" ? "text-zinc-400" : "text-zinc-500 dark:text-zinc-400"}`}>
              {t("manager.kpi_total_customers", tr("Tổng khách hàng", "Total Customers"))}
            </span>
            <span className={`material-symbols-outlined text-[18px] ${activeTab === "customers" && customerStatusFilter === "all" ? "text-[#3B82F6]" : "text-zinc-400"}`} aria-hidden="true">
              group
            </span>
          </div>
          <div className={`mt-1.5 font-display font-mono text-2xl font-black tabular-nums ${activeTab === "customers" && customerStatusFilter === "all" ? "text-white" : "text-zinc-950 dark:text-zinc-100"}`}>
            {displayCount(summary.totalCustomers)}
          </div>
          <p className={`mt-0.5 font-mono text-[11px] tabular-nums ${activeTab === "customers" && customerStatusFilter === "all" ? "text-zinc-300" : "text-zinc-500 dark:text-zinc-400"}`}>
            {hasLoadedOnce
              ? tr(`${summary.movedOutCustomers} đã trả kho`, `${summary.movedOutCustomers} moved out`)
              : tr("Đang đồng bộ...", "Syncing...")}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("customers");
            setCustomerStatusFilter("active");
          }}
          className={`rounded-lg border p-3.5 text-left transition cursor-pointer ${
            activeTab === "customers" && customerStatusFilter === "active"
              ? "border-[#4F46E5] bg-[#EEF2FF] dark:border-indigo-500 dark:bg-indigo-950/40"
              : "border-[#D4D7DF] bg-white hover:border-[#4F46E5] dark:border-zinc-800 dark:bg-[#121216] dark:hover:border-indigo-700"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#4338CA] dark:text-[#A5B4FC]">
              {t("manager.kpi_active_renters", tr("Đang thuê kho", "Active Renters"))}
            </span>
            <span className="material-symbols-outlined text-[18px] text-[#4F46E5] dark:text-[#818CF8]" aria-hidden="true">
              inventory_2
            </span>
          </div>
          <div className="mt-1.5 font-display font-mono text-2xl font-black tabular-nums text-[#312E81] dark:text-[#C7D2FE]">
            {displayCount(summary.activeCustomers)}
          </div>
          <p className="mt-0.5 text-[11px] text-indigo-700/80 dark:text-indigo-300/80">
            {tr("Hợp đồng còn hiệu lực", "With active lease")}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab("customers");
            setCustomerStatusFilter("overdue");
          }}
          className={`rounded-lg border p-3.5 text-left transition cursor-pointer ${
            activeTab === "customers" && customerStatusFilter === "overdue"
              ? "border-[#DC2626] bg-[#FEF2F2] dark:border-red-500 dark:bg-red-950/40"
              : summary.overdueCustomers > 0
                ? "border-[#FECACA] bg-[#FEF2F2]/60 hover:border-[#DC2626] dark:border-red-900/60 dark:bg-red-950/20 dark:hover:border-red-700"
                : "border-[#D4D7DF] bg-white hover:border-zinc-400 dark:border-zinc-800 dark:bg-[#121216] dark:hover:border-zinc-700"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${summary.overdueCustomers > 0 ? "text-[#DC2626] dark:text-[#FDA4AF]" : "text-zinc-500 dark:text-zinc-400"}`}>
              {t("manager.kpi_overdue_customers", tr("Quá hạn thanh toán", "Overdue Renters"))}
            </span>
            <span className={`material-symbols-outlined text-[18px] ${summary.overdueCustomers > 0 ? "text-[#DC2626] dark:text-[#F87171]" : "text-zinc-400"}`} aria-hidden="true">
              warning
            </span>
          </div>
          <div className={`mt-1.5 font-display font-mono text-2xl font-black tabular-nums ${summary.overdueCustomers > 0 ? "text-[#B91C1C] dark:text-[#FDA4AF]" : "text-zinc-950 dark:text-zinc-100"}`}>
            {displayCount(summary.overdueCustomers)}
          </div>
          <p className={`mt-0.5 text-[11px] ${summary.overdueCustomers > 0 ? "text-red-700/80 dark:text-red-300/80" : "text-zinc-500 dark:text-zinc-400"}`}>
            {summary.overdueCustomers > 0
              ? tr("Cần kiểm tra công nợ", "Needs debt follow-up")
              : tr("Không có khách quá hạn", "No overdue accounts")}
          </p>
        </button>
      </div>

      {toastMsg && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-[18px]" aria-hidden="true">verified</span>
            <span>{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg("")}
            aria-label={tr("Đóng thông báo", "Dismiss notice")}
            className="rounded p-0.5 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
          <span className="material-symbols-outlined text-rose-600 dark:text-rose-400 text-[18px]" aria-hidden="true">error</span>
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ========================================================
          TAB 1 PANEL: STAFF MANAGEMENT
          ======================================================== */}
      <div role="tabpanel" aria-labelledby={staffTabId} hidden={activeTab !== "staff"}>
        <div className="space-y-4">
          {/* Unified Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D7DF] bg-white p-3.5 dark:border-zinc-800 dark:bg-[#121216]">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
              <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md rounded-md border border-[#E4E6EC] bg-[#F4F5F8] px-3 py-1.5 dark:border-zinc-800 dark:bg-[#18181B]">
                <span className="material-symbols-outlined text-zinc-400 text-[18px]" aria-hidden="true">search</span>
                <input
                  type="search"
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  placeholder={tr("Tìm nhân viên theo tên, mã NV, email, SĐT, vị trí...", "Search staff by name, code, email, phone, role...")}
                  className="w-full text-xs text-zinc-950 dark:text-zinc-100 outline-none bg-transparent placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
                />
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 rounded-md border border-[#E4E6EC] bg-[#F4F5F8] p-0.5 dark:border-zinc-800 dark:bg-[#18181B]">
                {staffFilterOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStaffStatusFilter(opt.id)}
                    className={`rounded px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      staffStatusFilter === opt.id
                        ? "bg-white text-zinc-950 shadow-xs dark:bg-[#27272A] dark:text-white"
                        : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                    }`}
                  >
                    {opt.label}{" "}
                    <span className="font-mono tabular-nums text-[10px] opacity-75">({displayCount(opt.count)})</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={loadDirectory}
                disabled={directoryLoading}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:border-[#18181B] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:border-zinc-500 transition cursor-pointer disabled:opacity-50"
              >
                <span className={`material-symbols-outlined text-[15px] ${directoryLoading ? "animate-spin" : ""}`} aria-hidden="true">
                  refresh
                </span>
                <span>{directoryLoading ? tr("Đang tải...", "Loading...") : tr("Làm mới", "Refresh")}</span>
              </button>
              <button
                type="button"
                onClick={openCreateStaffModal}
                className="inline-flex items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3.5 py-1.5 text-xs font-bold transition cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">person_add</span>
                <span>{t("manager.add_employee", tr("Thêm nhân viên", "Add Staff"))}</span>
              </button>
            </div>
          </div>

          {/* Staff Table */}
          <div className="overflow-x-auto rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]">
            <table className="w-full min-w-[780px] text-left text-xs text-zinc-700 dark:text-zinc-300">
              <thead className="bg-[#F4F5F8] dark:bg-[#18181B] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-[#D4D7DF] dark:border-zinc-800">
                <tr>
                  <th className="px-4 py-3">{t("manager.staff_name_or_code", tr("Mã NV / Họ tên", "Staff Code / Name"))}</th>
                  <th className="px-4 py-3">{t("common.email", "Email")}</th>
                  <th className="px-4 py-3">{t("common.phone", tr("Số điện thoại", "Phone"))}</th>
                  <th className="px-4 py-3">{t("common.role", tr("Chức vụ", "Position"))}</th>
                  <th className="px-4 py-3 text-center">{t("common.status", tr("Trạng thái", "Status"))}</th>
                  <th className="px-4 py-3 text-right">{t("common.actions", tr("Thao tác", "Actions"))}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                {directoryLoading && !hasLoadedOnce ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-500 dark:text-zinc-400 text-xs">
                      {t("manager.loading_staff", tr("Đang tải danh sách nhân viên...", "Loading facility staff..."))}
                    </td>
                  </tr>
                ) : filteredStaffList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-500 dark:text-zinc-400 text-xs">
                      {t("manager.no_staff", tr("Không có nhân viên nào phù hợp.", "No matching staff members found."))}
                    </td>
                  </tr>
                ) : (
                  filteredStaffList.map((staff) => {
                    const isActive = resolveStaffIsActive(staff);
                    const currentStaffId = staff?.userId ?? staff?.id;
                    const isUpdating = statusUpdatingId === currentStaffId;
                    const codeLabel = staff.employeeCode
                      ? `${staff.employeeCode} · ID #${currentStaffId}`
                      : `ID #${currentStaffId}`;

                    return (
                      <tr key={currentStaffId ?? staff.employeeCode} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition">
                        <td className="px-4 py-3 font-semibold text-zinc-950 dark:text-zinc-100">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#D4D7DF] bg-[#F4F5F8] font-display font-bold text-zinc-900 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 text-[11px]">
                              {(staff.fullName || staff.name || "S").charAt(0).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate">{staff.fullName || staff.name || tr(`Nhân viên #${currentStaffId}`, `Staff #${currentStaffId}`)}</div>
                              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">{codeLabel}</span>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400 font-mono text-[11px]">
                          {staff.email || "—"}
                        </td>

                        <td className="px-4 py-3 text-zinc-800 dark:text-zinc-200 font-mono tabular-nums font-semibold whitespace-nowrap">
                          {staff.phoneNumber || staff.phone || "—"}
                        </td>

                        <td className="px-4 py-3">
                          <span className="inline-block whitespace-nowrap rounded-sm border border-[#D4D7DF] bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                            {formatStaffPositionLabel(staff, isVi)}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => handleToggleStaffStatus(staff)}
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                              isActive
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
                                : "bg-[#F4F5F8] text-zinc-600 border-[#D4D7DF] hover:bg-zinc-200/70 dark:bg-[#18181B] dark:text-zinc-400 dark:border-zinc-700"
                            }`}
                            title={tr("Bấm để bật/tắt trạng thái hoạt động", "Click to toggle active status")}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isActive ? "bg-emerald-500" : "bg-zinc-400"
                              }`}
                            />
                            <span>{isUpdating ? "..." : isActive ? tr("Hoạt động", "Active") : tr("Ngừng hoạt động", "Inactive")}</span>
                          </button>
                        </td>

                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openEditStaffModal(staff)}
                            className="whitespace-nowrap rounded-md border border-[#D4D7DF] bg-white px-2.5 py-1 text-xs font-semibold text-zinc-800 hover:border-[#18181B] hover:text-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:border-[#3B82F6] transition cursor-pointer"
                          >
                            {tr("Sửa", "Edit")}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ========================================================
          TAB 2 PANEL: FACILITY CUSTOMERS (ENRICHED & SYNCHRONIZED)
          ======================================================== */}
      <div role="tabpanel" aria-labelledby={customersTabId} hidden={activeTab !== "customers"}>
        <div className="space-y-4">
          {/* Unified Controls Bar (matches Staff tab geometry to prevent layout jump) */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D7DF] bg-white p-3.5 dark:border-zinc-800 dark:bg-[#121216]">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
              <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md rounded-md border border-[#E4E6EC] bg-[#F4F5F8] px-3 py-1.5 dark:border-zinc-800 dark:bg-[#18181B]">
                <span className="material-symbols-outlined text-zinc-400 text-[18px]" aria-hidden="true">search</span>
                <input
                  type="search"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder={tr(
                    "Tìm khách hàng theo tên, mã KH, SĐT, email, mã ô kho, hợp đồng...",
                    "Search customers by name, code, phone, email, unit, agreement..."
                  )}
                  className="w-full text-xs text-zinc-950 dark:text-zinc-100 outline-none bg-transparent placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
                />
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 rounded-md border border-[#E4E6EC] bg-[#F4F5F8] p-0.5 dark:border-zinc-800 dark:bg-[#18181B]">
                {customerFilterOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCustomerStatusFilter(opt.id)}
                    className={`rounded px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      customerStatusFilter === opt.id
                        ? "bg-white text-zinc-950 shadow-xs dark:bg-[#27272A] dark:text-white"
                        : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                    }`}
                  >
                    {opt.label}{" "}
                    <span className="font-mono tabular-nums text-[10px] opacity-75">({displayCount(opt.count)})</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={loadDirectory}
              disabled={directoryLoading}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:border-[#18181B] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:border-zinc-500 transition cursor-pointer disabled:opacity-50"
            >
              <span className={`material-symbols-outlined text-[15px] ${directoryLoading ? "animate-spin" : ""}`} aria-hidden="true">
                refresh
              </span>
              <span>{directoryLoading ? tr("Đang tải...", "Loading...") : tr("Làm mới", "Refresh")}</span>
            </button>
          </div>

          {/* Customer Table (aligned contact column order with Staff table) */}
          <div className="overflow-x-auto rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]">
            <table className="w-full min-w-[880px] text-left text-xs text-zinc-700 dark:text-zinc-300">
              <thead className="bg-[#F4F5F8] dark:bg-[#18181B] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-[#D4D7DF] dark:border-zinc-800">
                <tr>
                  <th className="px-4 py-3">{t("manager.customer_name_or_code", tr("Mã KH / Họ tên", "Customer Code / Name"))}</th>
                  <th className="px-4 py-3">{t("common.email", "Email")}</th>
                  <th className="px-4 py-3">{t("common.phone", tr("Số điện thoại", "Phone"))}</th>
                  <th className="px-4 py-3">{t("manager.unit_in_use", tr("Ô kho sử dụng", "Assigned Units"))}</th>
                  <th className="px-4 py-3">{t("manager.agreements", tr("Hợp đồng thuê", "Agreements"))}</th>
                  <th className="px-4 py-3 text-center">{t("common.status", tr("Trạng thái", "Status"))}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                {directoryLoading && !hasLoadedOnce ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-500 dark:text-zinc-400 text-xs">
                      {t("manager.loading_customers", tr("Đang tải danh sách khách hàng...", "Loading facility customers..."))}
                    </td>
                  </tr>
                ) : filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-500 dark:text-zinc-400 text-xs">
                      {t("manager.no_customers", tr("Không có khách hàng nào phù hợp.", "No matching customers found."))}
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((cus, idx) => {
                    const cusId = cus.customerId ?? cus.id ?? idx;
                    const badge = getCustomerStatusBadge(cus.derivedStatus, isVi);
                    const topAgreements = (cus.agreements || []).slice(0, 2);
                    const remainingAgreements = Math.max(0, (cus.agreements || []).length - topAgreements.length);

                    return (
                      <tr key={cusId} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition">
                        <td className="px-4 py-3 font-semibold text-zinc-950 dark:text-zinc-100">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#D4D7DF] bg-[#F4F5F8] font-display font-bold text-zinc-800 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 text-[11px]">
                              {(cus.fullName || "K").charAt(0).toUpperCase()}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate">{cus.fullName || tr(`Khách hàng #${cusId}`, `Customer #${cusId}`)}</div>
                              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                                {cus.customerCode || `CUS-${cusId}`}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400 font-mono text-[11px]">
                          {cus.email || "—"}
                        </td>

                        <td className="px-4 py-3 text-zinc-800 dark:text-zinc-200 font-mono tabular-nums font-semibold whitespace-nowrap">
                          {cus.phoneNumber || "—"}
                        </td>

                        <td className="px-4 py-3">
                          {cus.activeUnits?.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {cus.activeUnits.map((unitCode) => (
                                <span
                                  key={unitCode}
                                  className="inline-flex items-center rounded-sm border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#1D4ED8] tabular-nums dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/15 dark:text-[#93C5FD]"
                                >
                                  {unitCode}
                                </span>
                              ))}
                            </div>
                          ) : cus.activeAgreements > 0 ? (
                            <span className="inline-block whitespace-nowrap rounded-sm border border-[#D4D7DF] bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] px-2 py-0.5 font-mono tabular-nums text-[11px] font-bold text-zinc-900 dark:text-zinc-100">
                              {tr(`${cus.activeAgreements} kho đang thuê`, `${cus.activeAgreements} active unit(s)`)}
                            </span>
                          ) : (
                            <div className="space-y-0.5">
                              <span className="inline-block whitespace-nowrap rounded-sm border border-[#D4D7DF] bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] px-2 py-0.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                                {tr("Chưa có kho", "No active unit")}
                              </span>
                              {cus.historicalUnits?.length > 0 && (
                                <p className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                                  {tr("Đã từng thuê:", "Past:")} {cus.historicalUnits.slice(0, 3).join(", ")}
                                </p>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 font-mono tabular-nums">
                          <div className="space-y-1">
                            <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
                              {cus.overdueAgreements > 0 ? (
                                <>
                                  <span className="text-[#DC2626] dark:text-[#FDA4AF]">
                                    {tr(`${cus.overdueAgreements} quá hạn`, `${cus.overdueAgreements} overdue`)}
                                  </span>
                                  {" · "}
                                </>
                              ) : null}
                              {tr(
                                `${cus.activeAgreements ?? 0} hiệu lực (${cus.totalAgreements ?? 0} tổng)`,
                                `${cus.activeAgreements ?? 0} active (${cus.totalAgreements ?? 0} total)`
                              )}
                            </div>

                            {topAgreements.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                {topAgreements.map((ag) => (
                                  <Link
                                    key={ag.id}
                                    to={`/manager-agreements/${ag.id}`}
                                    className="inline-flex items-center rounded border border-[#E4E6EC] bg-[#F4F5F8] px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB] hover:border-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-[#60A5FA] dark:hover:border-[#3B82F6] transition"
                                  >
                                    {ag.agreementNo}
                                  </Link>
                                ))}
                                {remainingAgreements > 0 && (
                                  <span className="text-[10px] text-zinc-400 dark:text-zinc-500">+{remainingAgreements}</span>
                                )}
                              </div>
                            )}

                            {cus.outstandingBalance > 0 && (
                              <div className="text-[10px] font-bold text-[#DC2626] dark:text-[#FDA4AF]">
                                {tr("Công nợ:", "Balance:")} {formatVnd(cus.outstandingBalance)}
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border px-2 py-0.5 text-[11px] font-bold ${badge.pill}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
                            <span>{badge.label}</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ========================================================
          NATIVE <dialog> MODAL: THÊM / SỬA NHÂN VIÊN
          ======================================================== */}
      <dialog
        ref={staffDialogRef}
        aria-labelledby={modalTitleId}
        {...{ closedby: "closerequest" }}
        className="tk-modal-dialog m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-[#D4D7DF] bg-white p-0 text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100"
      >
        {staffModalMode && (
          <div className="p-6">
            <div className="flex items-center justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
              <h1 id={modalTitleId} className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
                {staffModalMode === "create"
                  ? t("manager.add_employee", tr("Thêm nhân viên", "Add Staff"))
                  : t("manager.edit_employee", tr("Chỉnh sửa nhân viên", "Edit Staff"))}
              </h1>
              <button
                type="button"
                onClick={closeStaffModal}
                disabled={staffSubmitting}
                aria-label={tr("Đóng hộp thoại", "Close dialog")}
                className="rounded-md p-1 text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 transition cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveStaff} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  {tr("Họ và tên *", "Full Name *")}
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder={tr("Nhập họ và tên nhân viên...", "Enter staff full name...")}
                  value={staffFormData.fullName}
                  onChange={(e) => setStaffFormData({ ...staffFormData, fullName: e.target.value })}
                  className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-2 text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6]"
                />
              </div>

              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  {tr("Email *", "Email *")}
                </label>
                <input
                  type="email"
                  required
                  disabled={staffModalMode === "edit"}
                  placeholder={tr("VD: staff.name@threeknightstorage.vn", "e.g. staff.name@threeknightstorage.vn")}
                  value={staffFormData.email}
                  onChange={(e) => setStaffFormData({ ...staffFormData, email: e.target.value })}
                  className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-2 text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] disabled:bg-[#F4F5F8] dark:disabled:bg-zinc-900 disabled:text-zinc-500"
                />
              </div>

              {staffModalMode === "create" && (
                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    {tr("Mật khẩu ban đầu *", "Initial Password *")}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    placeholder={tr("Tối thiểu 6 ký tự", "Minimum 6 characters")}
                    autoComplete="new-password"
                    value={staffFormData.password}
                    onChange={(e) => setStaffFormData({ ...staffFormData, password: e.target.value })}
                    className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-2 text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6]"
                  />
                  <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {tr("Nhân viên sẽ dùng mật khẩu này để đăng nhập lần đầu.", "Staff will use this password for their first login.")}
                  </p>
                </div>
              )}

              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  {tr("Số điện thoại *", "Phone Number *")}
                </label>
                <input
                  type="tel"
                  required
                  placeholder={tr("VD: 0901234567", "e.g. 0901234567")}
                  value={staffFormData.phoneNumber}
                  onChange={(e) => setStaffFormData({ ...staffFormData, phoneNumber: e.target.value })}
                  className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-2 font-mono tabular-nums text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6]"
                />
              </div>

              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  {tr("Vị trí / Chức vụ *", "Position / Role *")}
                </label>
                <SelectDropdown
                  value={staffFormData.position}
                  onChange={(e) => setStaffFormData({ ...staffFormData, position: e.target.value })}
                  className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-2 text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6]"
                >
                  {STAFF_POSITION_OPTIONS.map((pos) => (
                    <option key={pos.value} value={pos.value}>
                      {isVi ? pos.vi : pos.en}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="staff-active-check"
                  checked={staffFormData.isActive}
                  onChange={(e) => setStaffFormData({ ...staffFormData, isActive: e.target.checked })}
                  className="rounded border-[#D4D7DF] dark:border-zinc-700 text-[#2563EB] focus:ring-[#2563EB]/25"
                />
                <label htmlFor="staff-active-check" className="font-semibold text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  {tr("Kích hoạt trạng thái làm việc", "Activate staff account")}
                </label>
              </div>

              {modalErrorMsg && (
                <div role="alert" className="rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-2.5 text-rose-700 dark:text-rose-300 font-semibold">
                  {modalErrorMsg}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3">
                <button
                  type="button"
                  disabled={staffSubmitting}
                  onClick={closeStaffModal}
                  className="whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3.5 py-1.5 font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer"
                >
                  {tr("Hủy", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={staffSubmitting}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-1.5 font-bold transition disabled:opacity-50 cursor-pointer"
                >
                  <span>
                    {staffSubmitting
                      ? t("common.saving", tr("Đang lưu...", "Saving..."))
                      : staffModalMode === "create"
                        ? t("manager.add_employee", tr("Thêm nhân viên", "Add Staff"))
                        : t("common.save", tr("Lưu thay đổi", "Save Changes"))}
                  </span>
                </button>
              </div>
            </form>
          </div>
        )}
      </dialog>
    </div>
  );
}
