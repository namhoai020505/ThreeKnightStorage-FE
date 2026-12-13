import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useState, useEffect, useMemo, useRef } from "react";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import managerUserService from "../api/managerUserService";

const STAFF_POSITION_OPTIONS = [
  { value: "Nhân viên cơ sở (Facility Staff)", vi: "Nhân viên cơ sở", en: "Facility Staff" },
  { value: "Nhân viên bảo trì (Maintenance Staff)", vi: "Nhân viên bảo trì", en: "Maintenance Staff" },
  { value: "Nhân viên vệ sinh (Cleaning Staff)", vi: "Nhân viên vệ sinh", en: "Cleaning Staff" },
  { value: "Nhân viên an ninh (Security Staff)", vi: "Nhân viên an ninh", en: "Security Staff" },
  { value: "Nhân viên kỹ thuật (Technical Staff)", vi: "Nhân viên kỹ thuật", en: "Technical Staff" },
];

export default function ManagerFacilityUsersPage() {
  const { t, translateStatus, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { activeFacility, facilityId } = useManagerFacility();
  const [activeTab, setActiveTab] = useState("staff"); // 'staff' | 'customers'

  // Tab 1: Staff State
  const [staffList, setStaffList] = useState([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [staffSearch, setStaffSearch] = useState("");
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

  // Tab 2: Customers State
  const [customers, setCustomers] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");

  const [toastMsg, setToastMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const requestId = useRef(0);

  const isManagerRole = (role) => {
    const r = (role || "").toLowerCase();
    return r === "facility_manager" || r === "manager" || r.includes("quản lý") || r.includes("manager");
  };

  // Load Staff List (strictly staff only, excludes managers and self)
  const loadStaffs = async () => {
    const cur = ++requestId.current;
    setStaffLoading(true);
    setErrorMsg("");
    try {
      const data = await managerUserService.getStaffs(facilityId);
      if (cur === requestId.current) {
        const raw = Array.isArray(data) ? data : [];
        const staffOnly = raw.filter((s) => !isManagerRole(s.role) && !isManagerRole(s.assignmentRole) && !isManagerRole(s.position));
        setStaffList(staffOnly);
      }
    } catch (err) {
      if (cur === requestId.current) {
        setErrorMsg(err.message || tr("Không thể tải danh sách nhân viên.", "Unable to load facility staff list."));
      }
    } finally {
      if (cur === requestId.current) setStaffLoading(false);
    }
  };

  // Load Customers List
  const loadCustomers = async () => {
    const cur = ++requestId.current;
    setCustomersLoading(true);
    setErrorMsg("");
    try {
      const data = await managerUserService.getFacilityCustomers(facilityId);
      if (cur === requestId.current) {
        setCustomers(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      if (cur === requestId.current) {
        setErrorMsg(err.message || tr("Không thể tải danh sách khách hàng cơ sở.", "Unable to load facility customers."));
      }
    } finally {
      if (cur === requestId.current) setCustomersLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "staff") {
      loadStaffs();
    } else {
      loadCustomers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilityId, activeTab]);

  // Tab 1: Filtered Staff
  const filteredStaffList = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    if (!q) return staffList;
    return staffList.filter(
      (s) =>
        (s.fullName || s.name || "").toLowerCase().includes(q) ||
        (s.email || "").toLowerCase().includes(q) ||
        (s.phoneNumber || "").toLowerCase().includes(q) ||
        (s.position || s.role || "").toLowerCase().includes(q)
    );
  }, [staffList, staffSearch]);

  // Tab 2: Filtered Customers
  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        (c.fullName || "").toLowerCase().includes(q) ||
        (c.phoneNumber || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        (c.unitCode || "").toLowerCase().includes(q) ||
        (c.agreementNo || "").toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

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
    setStaffModalMode("create");
    setErrorMsg("");
  }

  function openEditStaffModal(staff) {
    setSelectedStaff(staff);
    setStaffFormData({
      fullName: staff.fullName || staff.name || "",
      email: staff.email || "",
      phoneNumber: staff.phoneNumber || staff.phone || "",
      position: staff.position || staff.role || STAFF_POSITION_OPTIONS[0].value,
      isActive: staff.isActive ?? true,
    });
    setStaffModalMode("edit");
    setErrorMsg("");
  }

  function closeStaffModal() {
    setStaffModalMode(null);
    setSelectedStaff(null);
    setErrorMsg("");
  }

  async function handleSaveStaff(e) {
    e.preventDefault();

    if (staffModalMode === "create" && (!staffFormData.password || staffFormData.password.trim().length < 6)) {
      setErrorMsg(tr("Mật khẩu ban đầu phải có ít nhất 6 ký tự.", "Initial password must be at least 6 characters."));
      return;
    }

    if (!facilityId || Number(facilityId) <= 0) {
      setErrorMsg(tr("Vui lòng chọn cơ sở quản lý hợp lệ trước khi thao tác.", "Please select a valid facility first."));
      return;
    }

    setStaffSubmitting(true);
    setErrorMsg("");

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
      closeStaffModal();
      loadStaffs();
    } catch (err) {
      setErrorMsg(err.message || tr("Lỗi lưu thông tin nhân viên.", "Failed to save staff information."));
    } finally {
      setStaffSubmitting(false);
    }
  }

  // Toggle Active / Inactive for Staff
  async function handleToggleStaffStatus(staff) {
    const targetStaffId = staff?.userId ?? staff?.id;
    if (!targetStaffId) return;
    const nextStatus = !(staff.isActive ?? true);
    setStatusUpdatingId(targetStaffId);
    setErrorMsg("");

    // Optimistic UI update
    setStaffList((prev) =>
      prev.map((s) => ((s.userId ?? s.id) === targetStaffId ? { ...s, isActive: nextStatus } : s))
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
      // Revert if failed
      setStaffList((prev) =>
        prev.map((s) => ((s.userId ?? s.id) === targetStaffId ? { ...s, isActive: !nextStatus } : s))
      );
      setErrorMsg(err.message || tr("Không thể cập nhật trạng thái nhân viên.", "Unable to update staff status."));
    } finally {
      setStatusUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
            {t("nav.staff_customers", "Nhân sự & Khách hàng")}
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

        {/* Tab switchers */}
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-1 dark:border-zinc-800 dark:bg-[#18181B]">
          <button
            type="button"
            onClick={() => setActiveTab("staff")}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              activeTab === "staff"
                ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                : "border-transparent text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">badge</span>
            <span>{tr("Nhân viên cơ sở", "Facility Staff")} (<span className="font-mono tabular-nums">{staffList.length}</span>)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("customers")}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              activeTab === "customers"
                ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                : "border-transparent text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">group</span>
            <span>{t("nav.customers", tr("Khách hàng", "Customers"))} (<span className="font-mono tabular-nums">{customers.length}</span>)</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div role="status" className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200">
          <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-[18px]">verified</span>
          <span>{toastMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
          <span className="material-symbols-outlined text-rose-600 dark:text-rose-400 text-[18px]">error</span>
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ========================================================
          TAB 1: STAFF MANAGEMENT
          ======================================================== */}
      {activeTab === "staff" && (
        <div className="space-y-4">
          {/* Controls bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D7DF] bg-white p-3.5 dark:border-zinc-800 dark:bg-[#121216]">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <span className="material-symbols-outlined text-zinc-400 text-[18px]">search</span>
              <input
                type="search"
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
                placeholder={tr("Tìm nhân viên theo tên, email, SĐT, vị trí...", "Search staff by name, email, phone, position...")}
                className="w-full text-xs text-zinc-950 dark:text-zinc-100 outline-none bg-transparent placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={loadStaffs}
                disabled={staffLoading}
                className="whitespace-nowrap rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:border-[#18181B] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:border-zinc-500 transition cursor-pointer"
              >
                {staffLoading ? tr("Đang tải...", "Loading...") : tr("Làm mới", "Refresh")}
              </button>
              <button
                type="button"
                onClick={openCreateStaffModal}
                className="inline-flex items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3.5 py-1.5 text-xs font-bold transition cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">person_add</span>
                <span>{t("manager.add_employee", tr("Thêm nhân viên", "Add Staff"))}</span>
              </button>
            </div>
          </div>

          {/* Staff Table */}
          <div className="overflow-x-auto rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]">
            <table className="w-full text-left text-xs text-zinc-700 dark:text-zinc-300">
              <thead className="bg-[#F4F5F8] dark:bg-[#18181B] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-[#D4D7DF] dark:border-zinc-800">
                <tr>
                  <th className="px-4 py-3">{t("manager.staff_name_or_code", "Mã NV / Tên")}</th>
                  <th className="px-4 py-3">{t("common.email", "Email")}</th>
                  <th className="px-4 py-3">{t("common.phone", "Số điện thoại")}</th>
                  <th className="px-4 py-3">{t("common.role", "Chức vụ")}</th>
                  <th className="px-4 py-3 text-center">{t("common.status", "Trạng thái")}</th>
                  <th className="px-4 py-3 text-right">{t("common.actions", "Thao tác")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                {staffLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-500 dark:text-zinc-400 text-xs">
                      {t("manager.loading_staff", "Đang tải danh sách nhân viên...")}
                    </td>
                  </tr>
                ) : filteredStaffList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-500 dark:text-zinc-400 text-xs">
                      {t("manager.no_staff", "Không có nhân viên nào phù hợp.")}
                    </td>
                  </tr>
                ) : (
                  filteredStaffList.map((staff) => {
                    const isActive = staff.isActive ?? true;
                    const currentStaffId = staff?.userId ?? staff?.id;
                    const isUpdating = statusUpdatingId === currentStaffId;

                    return (
                      <tr key={currentStaffId ?? staff.employeeCode} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition">
                        <td className="px-4 py-3 font-semibold text-zinc-950 dark:text-zinc-100">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#D4D7DF] bg-[#F4F5F8] font-display font-bold text-zinc-900 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 text-[11px]">
                              {(staff.fullName || staff.name || "S").charAt(0).toUpperCase()}
                            </span>
                            <div>
                              <div>{staff.fullName || staff.name || tr(`Nhân viên #${currentStaffId}`, `Staff #${currentStaffId}`)}</div>
                              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">ID: {currentStaffId}</span>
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
                            {(() => {
                              const rawPos = staff.position || staff.role || "";
                              const matched = STAFF_POSITION_OPTIONS.find((p) => p.value === rawPos);
                              if (matched) return isVi ? matched.vi : matched.en;
                              return rawPos || tr("Nhân viên cơ sở", "Facility Staff");
                            })()}
                          </span>
                        </td>

                        {/* Toggle Active / Inactive */}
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

                        {/* Action buttons */}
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
      )}

      {/* ========================================================
          TAB 2: FACILITY CUSTOMERS (READ-ONLY)
          ======================================================== */}
      {activeTab === "customers" && (
        <div className="space-y-4">
          {/* Info banner */}
          <div className="rounded-lg border border-[#D4D7DF] bg-[#F4F5F8] dark:border-zinc-800 dark:bg-[#18181B] p-3.5 text-xs text-zinc-900 dark:text-zinc-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-[20px] text-[#2563EB] dark:text-[#3B82F6]">visibility</span>
              <div>
                <p className="font-bold text-zinc-950 dark:text-white">
                  {tr("Danh sách khách hàng đang thuê tại cơ sở", "Facility Renters Directory")}
                </p>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                  {tr(
                    "Tra cứu thông tin liên hệ và tình trạng hợp đồng thuê của từng khách hàng.",
                    "Look up contact details and active rental agreement status for each customer."
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Search bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D7DF] bg-white p-3.5 dark:border-zinc-800 dark:bg-[#121216]">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <span className="material-symbols-outlined text-zinc-400 text-[18px]">search</span>
              <input
                type="search"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder={tr(
                  "Tìm khách hàng theo tên, SĐT, email, mã kho, hợp đồng...",
                  "Search customers by name, phone, email, unit, agreement..."
                )}
                className="w-full text-xs text-zinc-950 dark:text-zinc-100 outline-none bg-transparent placeholder:text-zinc-400 dark:placeholder:text-zinc-500"
              />
            </div>

            <button
              type="button"
              onClick={loadCustomers}
              disabled={customersLoading}
              className="whitespace-nowrap rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:border-[#18181B] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:border-zinc-500 transition cursor-pointer"
            >
              {customersLoading ? tr("Đang tải...", "Loading...") : tr("Làm mới", "Refresh")}
            </button>
          </div>

          {/* Customer Table */}
          <div className="overflow-x-auto rounded-lg border border-[#D4D7DF] bg-white dark:border-zinc-800 dark:bg-[#121216]">
            <table className="w-full text-left text-xs text-zinc-700 dark:text-zinc-300">
              <thead className="bg-[#F4F5F8] dark:bg-[#18181B] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 border-b border-[#D4D7DF] dark:border-zinc-800">
                <tr>
                  <th className="px-4 py-3">{t("manager.customer_name_or_code", "Mã KH / Họ tên")}</th>
                  <th className="px-4 py-3">{t("common.phone", "Số điện thoại")}</th>
                  <th className="px-4 py-3">{t("common.email", "Email")}</th>
                  <th className="px-4 py-3">{t("manager.unit_in_use", "Ô kho sử dụng")}</th>
                  <th className="px-4 py-3">{t("manager.agreements", "Hợp đồng")}</th>
                  <th className="px-4 py-3 text-center">{t("common.status", "Trạng thái")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                {customersLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-500 dark:text-zinc-400 text-xs">
                      {t("manager.loading_customers", "Đang tải danh sách khách hàng...")}
                    </td>
                  </tr>
                ) : filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-zinc-500 dark:text-zinc-400 text-xs">
                      {t("manager.no_customers", "Không có khách hàng nào phù hợp.")}
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((cus, idx) => {
                    const cusId = cus.customerId ?? cus.id ?? idx;
                    const hasActiveRentals = (cus.activeAgreements ?? 0) > 0 || cus.status === "active";
                    return (
                      <tr key={cusId} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition">
                        <td className="px-4 py-3 font-semibold text-zinc-950 dark:text-zinc-100">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#D4D7DF] bg-[#F4F5F8] font-display font-bold text-zinc-800 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 text-[11px]">
                              {(cus.fullName || "K").charAt(0).toUpperCase()}
                            </span>
                            <div>
                              <div>{cus.fullName || tr(`Khách hàng #${cusId}`, `Customer #${cusId}`)}</div>
                              <span className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">{cus.customerCode || `#CUS-${cusId}`}</span>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3 text-zinc-800 dark:text-zinc-200 font-mono tabular-nums font-semibold whitespace-nowrap">
                          {cus.phoneNumber || "—"}
                        </td>

                        <td className="px-4 py-3 text-zinc-600 dark:text-zinc-400 font-mono text-[11px]">
                          {cus.email || "—"}
                        </td>

                        <td className="px-4 py-3">
                          <span className="inline-block whitespace-nowrap rounded-sm border border-[#D4D7DF] bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] px-2 py-0.5 font-mono tabular-nums text-xs font-bold text-zinc-900 dark:text-zinc-100">
                            {cus.unitCode
                              ? tr(`Kho ${cus.unitCode}`, `Unit ${cus.unitCode}`)
                              : cus.activeAgreements > 0
                              ? tr(`${cus.activeAgreements} kho đang thuê`, `${cus.activeAgreements} active unit(s)`)
                              : tr("Chưa có kho", "No unit")}
                          </span>
                        </td>

                        <td className="px-4 py-3 font-mono tabular-nums font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                          {cus.agreementNo ||
                            tr(
                              `${cus.activeAgreements ?? 0} đang hoạt động (${cus.totalAgreements ?? 0} tổng)`,
                              `${cus.activeAgreements ?? 0} active (${cus.totalAgreements ?? 0} total)`
                            )}
                        </td>

                        <td className="px-4 py-3 text-center">
                          <span className={`inline-block whitespace-nowrap rounded-sm border px-2 py-0.5 text-[10px] font-bold ${
                            hasActiveRentals
                              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "border-[#D4D7DF] bg-[#F4F5F8] text-zinc-600 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-400"
                          }`}>
                            {cus.status ? translateStatus(cus.status) : hasActiveRentals ? tr("Đang thuê", "Active") : tr("Đã trả kho", "Moved Out")}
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
      )}

      {/* ========================================================
          MODAL: THÊM / SỬA NHÂN VIÊN
          ======================================================== */}
      {staffModalMode && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md rounded-lg bg-white dark:bg-[#121216] p-6 shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex items-center justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
              <h2 className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
                {staffModalMode === "create" ? t("manager.add_employee", "Thêm nhân viên") : t("manager.edit_employee", "Chỉnh sửa nhân viên")}
              </h2>
              <button
                type="button"
                onClick={closeStaffModal}
                disabled={staffSubmitting}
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

              {/* Checkbox Active */}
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

              {errorMsg && (
                <div role="alert" className="rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-2.5 text-rose-700 dark:text-rose-300 font-semibold">
                  {errorMsg}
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
        </div>
      )}
    </div>
  );
}


