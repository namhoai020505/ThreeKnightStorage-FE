import SelectDropdown from "@/components/ui/select-dropdown";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  Search,
  RefreshCw,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Building2,
} from "lucide-react";
import adminUserService from "../api/adminUserService";
import adminFacilityService from "../api/adminFacilityService";
import adminStaffAssignmentService from "../api/adminStaffAssignmentService";
import AdminCreateUserForm from "../components/AdminCreateUserForm";
import {
  ROLE_OPTIONS as roles,
  USER_STATUS_OPTIONS as statuses,
  USER_ROLES,
  MANAGER_ROLES,
  STAFF_ROLES,
  hasAnyRole,
} from "../constants/roles";
import PAGINATION from "../constants/pagination";

const initialFilters = {
  Search: "",
  Role: "",
  Status: "",
  FacilityId: "",
  PageSize: PAGINATION.DEFAULT_PAGE_SIZE,
};

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const { t, lang, formatDate, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const formatDateTime = (value) => {
    if (!value) return "—";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? "—"
      : formatDate(parsed, { dateStyle: "short", timeStyle: "short" });
  };

  const getRoleLabel = (code) => {
    const normalized = String(code || "").toLowerCase();
    const map = {
      [USER_ROLES.SYSTEM_ADMINISTRATOR]: tr("Quản trị hệ thống", "System Administrator"),
      [USER_ROLES.BUSINESS_OPERATIONS_MANAGER]: tr("Quản lý vận hành", "Business Operations Manager"),
      [USER_ROLES.FACILITY_MANAGER]: tr("Quản lý cơ sở", "Facility Manager"),
      [USER_ROLES.FACILITY_STAFF]: tr("Nhân viên cơ sở", "Facility Staff"),
      [USER_ROLES.CUSTOMER]: tr("Khách hàng", "Customer"),
      [USER_ROLES.LEGACY_CUSTOMER]: tr("Khách hàng", "Customer"),
    };
    return map[normalized] || roles.find(([key]) => key === code)?.[1] || code || "—";
  };

  const getStatusLabel = (status) => {
    const normalized = String(status || "").toLowerCase();
    const map = {
      active: tr("Đang hoạt động", "Active"),
      disabled: tr("Đã vô hiệu hóa", "Disabled"),
      locked: tr("Đã khóa", "Locked"),
    };
    return map[normalized] || statuses.find(([key]) => key === status)?.[1] || status || "—";
  };

  const rolePills = [
    { id: "", label: tr("Tất cả tài khoản", "All Accounts") },
    { id: USER_ROLES.SYSTEM_ADMINISTRATOR, label: tr("Quản trị viên", "Admin") },
    { id: USER_ROLES.BUSINESS_OPERATIONS_MANAGER, label: tr("Vận hành kinh doanh", "Business Operations") },
    { id: USER_ROLES.FACILITY_MANAGER, label: tr("Quản lý cơ sở", "Facility Manager") },
    { id: USER_ROLES.FACILITY_STAFF, label: tr("Nhân viên cơ sở", "Facility Staff") },
    { id: USER_ROLES.CUSTOMER, label: tr("Khách hàng", "Customer") },
  ];

  const statusPills = [
    { id: "", label: tr("Tất cả trạng thái", "All Status") },
    { id: "active", label: tr("Đang hoạt động", "Active") },
    { id: "disabled", label: tr("Đã vô hiệu hóa", "Disabled") },
    { id: "locked", label: tr("Đã khóa", "Locked") },
  ];

  const [filters, setFilters] = useState(initialFilters);
  const [query, setQuery] = useState({ ...initialFilters, PageNumber: 1 });
  const [result, setResult] = useState(null);
  const [facilities, setFacilities] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);
  const [reassigningUserId, setReassigningUserId] = useState(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [searchTerm, setSearchTerm] = useState(initialFilters.Search);

  const loading = result?.query !== query;
  const error = loading ? "" : result?.error;
  const data = loading || error ? null : result?.data;

  // Fetch facilities list for dropdown filter & inline assignment
  useEffect(() => {
    adminFacilityService.getFacilities({ PageSize: 50 }).then(
      (res) => setFacilities(res?.items || []),
      () => setFacilities([])
    );
  }, []);

  // Search input debounce (instant filtering)
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery((prev) =>
        prev.Search === searchTerm.trim()
          ? prev
          : { ...prev, Search: searchTerm.trim(), PageNumber: 1 }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Fetch users list
  useEffect(() => {
    let active = true;
    adminUserService.getUsers(query).then(
      (data) => {
        if (active) setResult({ query, data });
      },
      (err) => {
        if (active)
          setResult({
            query,
            error: err.message || tr("Không thể tải danh sách tài khoản.", "Failed to load user accounts."),
          });
      }
    );
    return () => {
      active = false;
    };
  }, [query]);

  // 1-Click Toggle User Status (Active <-> Disabled)
  async function handleToggleUserStatus(user) {
    if (currentUser && Number(user.id) === Number(currentUser.id)) {
      setActionError(
        tr(
          "Không thể tự vô hiệu hóa tài khoản quản trị đang đăng nhập.",
          "Cannot disable your own active administrator account."
        )
      );
      return;
    }
    const nextStatus = user.status === "active" ? "disabled" : "active";
    setStatusUpdatingId(user.id);
    setActionError("");
    try {
      await adminUserService.updateStatus(user.id, {
        status: nextStatus,
        reason: tr(
          `Quản trị viên chuyển trạng thái sang ${getStatusLabel(nextStatus)}`,
          `Status switched to ${nextStatus} by Administrator`
        ),
      });
      setNotice(
        tr(
          `Tài khoản "${user.fullName || user.email}" hiện đang ở trạng thái ${getStatusLabel(nextStatus)}.`,
          `User "${user.fullName || user.email}" is now ${getStatusLabel(nextStatus)}.`
        )
      );
      setQuery((prev) => ({ ...prev }));
      window.dispatchEvent(new Event("admin-data-changed"));
      setTimeout(() => setNotice(""), 3500);
    } catch (err) {
      setActionError(err.message || tr("Không thể cập nhật trạng thái tài khoản.", "Failed to update user status."));
    } finally {
      setStatusUpdatingId(null);
    }
  }

  // 1-Click Inline Facility Reassignment
  async function handleReassignFacility(user, newFacilityId) {
    if (!newFacilityId) return;
    setReassigningUserId(user.id);
    setActionError("");
    try {
      const isManager = hasAnyRole(user.roles || [], MANAGER_ROLES);
      const assignmentRole = isManager ? USER_ROLES.FACILITY_MANAGER : USER_ROLES.FACILITY_STAFF;
      await adminStaffAssignmentService.create({
        employeeId: user.id,
        facilityId: Number(newFacilityId),
        assignmentRole,
        startsAt: new Date().toISOString(),
      });
      setNotice(
        tr(
          `Đã phân công "${user.fullName || user.email}" vào cơ sở thành công.`,
          `Assigned "${user.fullName || user.email}" to facility branch successfully.`
        )
      );
      setQuery((prev) => ({ ...prev }));
      window.dispatchEvent(new Event("admin-data-changed"));
      setTimeout(() => setNotice(""), 3500);
    } catch (err) {
      setActionError(err.message || tr("Không thể phân công lại cơ sở.", "Failed to reassign facility."));
    } finally {
      setReassigningUserId(null);
    }
  }

  return (
    <div className="reference-dashboard">
      {/* Top Toolbar */}
      <div className="reference-toolbar flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
              {tr("Người dùng & Phân quyền", "Users & Permissions")}
            </h1>
            {data && (
              <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                {tr(`${data.totalCount} tài khoản`, `${data.totalCount} accounts`)}
              </span>
            )}
          </div>
        </div>
        <div className="reference-toolbar-actions flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCreateOpen(!createOpen)}
            className="bastion-chamfer-sm inline-flex items-center gap-1.5 bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
          >
            <UserPlus size={15} /> {tr("Thêm người dùng", "Add User")}
          </button>
          <button
            className="reference-refresh !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-600 dark:!text-zinc-300 hover:!bg-[#F4F5F8] dark:hover:!bg-zinc-800 hover:!text-zinc-950 dark:hover:!text-zinc-100"
            type="button"
            disabled={loading}
            onClick={() => setQuery({ ...query })}
            aria-label={tr("Làm mới dữ liệu", "Refresh data")}
            title={tr("Làm mới dữ liệu", "Refresh data")}
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Notice feedback */}
      {notice && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60"
        >
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Action error feedback */}
      {actionError && (
        <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <div>
            <strong className="block font-bold">{tr("Lỗi thao tác", "Action Error")}</strong>
            <p className="mt-0.5">{actionError}</p>
          </div>
        </div>
      )}

      {/* Form: Create User */}
      <AdminCreateUserForm
        roles={roles}
        facilities={facilities}
        open={createOpen}
        setOpen={setCreateOpen}
        onCreated={() => {
          setFilters(initialFilters);
          setSearchTerm("");
          setQuery({ ...initialFilters, PageNumber: 1 });
        }}
      />

      {/* Quick 1-Click Lazy Filter Bar */}
      <section className="reference-card mb-6 !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-4">
        <div className="flex flex-col gap-3.5">
          {/* Row 1: Instant Search & Real Facility Select & Page Size */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="reference-search min-w-[280px] flex-1 max-w-md !w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-[#F4F5F8] dark:!bg-[#18181B] !shadow-none">
              <Search size={15} strokeWidth={1.75} className="text-zinc-400 dark:text-zinc-500 shrink-0" />
              <input
                type="search"
                placeholder={tr("Tìm tên, email, SĐT...", "Search name, email, phone...")}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full min-w-0 !text-zinc-950 dark:!text-zinc-100 placeholder:!text-zinc-400 dark:placeholder:!text-zinc-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Facility Dropdown with real branch names */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 flex items-center gap-1 whitespace-nowrap">
                  <Building2 size={13} /> {tr("Cơ sở:", "Facility:")}
                </span>
                <SelectDropdown
                  className="min-w-[210px] w-auto"
                  triggerClassName="!h-9 !rounded-md !text-xs"
                  value={query.FacilityId || ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFilters((prev) => ({ ...prev, FacilityId: val }));
                    setQuery((prev) => ({ ...prev, FacilityId: val, PageNumber: 1 }));
                  }}
                >
                  <option value="">{tr("Tất cả cơ sở", "All Facilities")}</option>
                  {facilities.map((fac) => (
                    <option key={fac.id} value={fac.id}>
                      {fac.code} — {fac.name}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              {/* Rows per page */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                  {tr("Hiển thị:", "Rows:")}
                </span>
                <SelectDropdown
                  className="w-28"
                  triggerClassName="!h-9 !rounded-md !text-xs"
                  value={query.PageSize}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setFilters((prev) => ({ ...prev, PageSize: val }));
                    setQuery((prev) => ({ ...prev, PageSize: val, PageNumber: 1 }));
                  }}
                >
                  {[10, 20, 50].map((size) => (
                    <option key={size} value={size}>
                      {tr(`${size} dòng`, `${size} rows`)}
                    </option>
                  ))}
                </SelectDropdown>
              </div>
            </div>
          </div>

          {/* Row 2: 1-Click Interactive Role Pills & Status Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
            {/* Role Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mr-1">
                {tr("Vai trò:", "Role:")}
              </span>
              {rolePills.map((pill) => {
                const isActive = (query.Role || "") === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      setFilters((prev) => ({ ...prev, Role: pill.id }));
                      setQuery((prev) => ({ ...prev, Role: pill.id, PageNumber: 1 }));
                    }}
                    className={`px-3 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "border-[#18181B] bg-[#18181B] text-white font-semibold dark:border-[#3B82F6] dark:bg-[#2563EB]"
                        : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-zinc-100"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {/* Status Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mr-1">
                {tr("Trạng thái:", "Status:")}
              </span>
              {statusPills.map((pill) => {
                const isActive = (query.Status || "") === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      setFilters((prev) => ({ ...prev, Status: pill.id }));
                      setQuery((prev) => ({ ...prev, Status: pill.id, PageNumber: 1 }));
                    }}
                    className={`px-3 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "border-[#18181B] bg-[#18181B] text-white font-semibold dark:border-[#3B82F6] dark:bg-[#2563EB]"
                        : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-zinc-100"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Users Table Card */}
      <section aria-busy={loading} className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
        <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
          <div>
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
              {tr("Danh bạ người dùng", "User Directory")}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {data
                ? tr(
                    `Tổng cộng ${data.totalCount} tài khoản đã đăng ký trong hệ thống.`,
                    `Total ${data.totalCount} accounts registered in the system.`
                  )
                : tr("Đang tải danh bạ...", "Loading directory...")}
            </p>
          </div>
          {data && (
            <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
              {tr(
                `Trang ${data.pageNumber} / ${Math.max(1, data.totalPages)}`,
                `Page ${data.pageNumber} / ${Math.max(1, data.totalPages)}`
              )}
            </span>
          )}
        </div>

        {error && (
          <div role="alert" className="mx-5 my-4 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
            <div>
              <strong className="block font-bold">{tr("Lỗi tải dữ liệu", "Error Loading Data")}</strong>
              <p className="mt-0.5">{error}</p>
              <button
                type="button"
                onClick={() => setQuery({ ...query })}
                className="mt-2 inline-flex items-center rounded-md border border-red-300 dark:border-red-800 bg-white dark:bg-[#18181B] px-3 py-1 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
              >
                {tr("Thử lại", "Retry")}
              </button>
            </div>
          </div>
        )}

        <div className="reference-table-scroll overflow-x-auto">
          <table className="reference-table w-full [&_th]:!px-2 [&_td]:!px-2">
            <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
              <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th scope="col" className="whitespace-nowrap">ID</th>
                <th scope="col" className="whitespace-nowrap">{tr("Họ và tên", "Full Name")}</th>
                <th scope="col" className="whitespace-nowrap">Email</th>
                <th scope="col" className="whitespace-nowrap">{tr("Số điện thoại", "Phone")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("Mã NV", "Emp Code")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("Vai trò", "Roles")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("Cơ sở phân công", "Assigned Facility")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("Đăng nhập gần nhất", "Last Login")}</th>
                <th scope="col" className="text-right !pr-4 whitespace-nowrap">{tr("Thao tác", "Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {tr("Đang tải danh sách người dùng...", "Loading user directory...")}
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center">
                    <div className="admin-empty py-4">
                      <Users size={30} className="mx-auto text-zinc-400 dark:text-zinc-500 mb-2" />
                      <strong className="block font-display text-sm text-zinc-950 dark:text-zinc-100">
                        {tr("Không tìm thấy tài khoản phù hợp", "No matching user accounts")}
                      </strong>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                        {tr("Hãy thử thay đổi từ khóa hoặc bộ lọc tìm kiếm.", "Try adjusting keywords or filter parameters.")}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                data.items.map((user) => {
                  const isStaffOrManager = hasAnyRole(user.roles || [], [...STAFF_ROLES, ...MANAGER_ROLES]);
                  const isSelf = Boolean(currentUser && Number(user.id) === Number(currentUser.id));
                  return (
                    <tr key={user.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                      <td className="whitespace-nowrap">
                        <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">#{user.id}</span>
                      </td>
                      <td>
                        <div className="flex items-center gap-2 max-w-[165px]">
                          <span className="inline-grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[#18181B] dark:bg-zinc-800 border border-zinc-700 font-display text-[11px] font-bold text-white dark:text-zinc-100">
                            {(user.fullName || user.email || "U").charAt(0).toUpperCase()}
                          </span>
                          <Link
                            to={`/admin-users/${encodeURIComponent(user.id)}`}
                            title={user.fullName || ""}
                            className="truncate font-semibold text-zinc-950 dark:text-zinc-100 hover:text-[#2563EB] dark:hover:text-[#60A5FA] hover:underline"
                          >
                            {user.fullName || "—"}
                          </Link>
                        </div>
                      </td>
                      <td className="max-w-[175px]">
                        <span title={user.email} className="block truncate font-mono text-xs text-zinc-700 dark:text-zinc-300">
                          {user.email}
                        </span>
                      </td>
                      <td className="whitespace-nowrap font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                        {user.phoneNumber || "—"}
                      </td>
                      <td className="whitespace-nowrap">
                        {user.employeeCode ? (
                          <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-800 dark:text-zinc-200">
                            {user.employeeCode}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="max-w-[140px]">
                        <span
                          title={user.roles?.map((r) => getRoleLabel(r)).join(", ") || ""}
                          className="inline-block max-w-full truncate rounded-sm border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/40 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 align-middle"
                        >
                          {user.roles?.map((r) => getRoleLabel(r)).join(", ") || "—"}
                        </span>
                      </td>
                      <td className="max-w-[130px]">
                        {isStaffOrManager ? (
                          <div className="flex items-center gap-1.5">
                            {user.assignedFacilityNames?.length || user.assignedFacilityIds?.length ? (
                              <input
                                type="text"
                                readOnly
                                value={
                                  user.assignedFacilityNames?.length
                                    ? user.assignedFacilityNames.join(", ")
                                    : facilities.find((f) => f.id === user.assignedFacilityIds?.[0])
                                    ? `${facilities.find((f) => f.id === user.assignedFacilityIds?.[0]).code} — ${facilities.find((f) => f.id === user.assignedFacilityIds?.[0]).name}`
                                    : "—"
                                }
                                title={user.assignedFacilityNames?.join(", ") || ""}
                                className="w-full max-w-[125px] text-xs bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-700 rounded-md px-2 py-1 text-zinc-700 dark:text-zinc-200 truncate cursor-default select-none focus:outline-none"
                              />
                            ) : (
                              <span className="text-xs text-zinc-400 dark:text-zinc-500">—</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-400 dark:text-zinc-500">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(user)}
                          disabled={statusUpdatingId === user.id || isSelf}
                          title={
                            isSelf
                              ? tr(
                                  "Không thể tự vô hiệu hóa tài khoản quản trị đang đăng nhập",
                                  "Cannot disable your own active administrator account"
                                )
                              : user.status === "active"
                              ? tr("Nhấn để vô hiệu hóa tài khoản", "Click to disable user account")
                              : tr("Nhấn để kích hoạt tài khoản", "Click to activate user account")
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm text-[11px] font-semibold transition-colors border whitespace-nowrap ${
                            isSelf ? "cursor-not-allowed opacity-70" : "cursor-pointer"
                          } ${
                            user.status === "active"
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-950/60"
                              : user.status === "locked"
                              ? "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60 hover:bg-red-100 dark:hover:bg-red-950/60"
                              : "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-[#D4D7DF] dark:border-zinc-700 hover:bg-zinc-200 dark:hover:bg-zinc-700"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              user.status === "active"
                                ? "bg-emerald-500"
                                : user.status === "locked"
                                ? "bg-red-500"
                                : "bg-zinc-400"
                            }`}
                          />
                          {statusUpdatingId === user.id ? (
                            <RefreshCw size={12} className="animate-spin" />
                          ) : (
                            <span>{getStatusLabel(user.status)}</span>
                          )}
                        </button>
                      </td>
                      <td className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                        {formatDateTime(user.lastLoginAt)}
                      </td>
                      <td className="text-right !pr-4 whitespace-nowrap">
                        <Link
                          to={`/admin-users/${encodeURIComponent(user.id)}`}
                          className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#18181B] dark:hover:border-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap"
                        >
                          {tr("Chi tiết", "Details")} <ArrowRight size={12} />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination matching Dashboard */}
        {data && (
          <div className="reference-pagination flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8]/60 dark:bg-[#18181B]/60">
            <span className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
              {data.totalCount === 0
                ? tr("0 tài khoản", "0 accounts")
                : tr(
                    `Đang hiển thị trang ${data.pageNumber} / ${Math.max(1, data.totalPages)} (Tổng ${data.totalCount} tài khoản)`,
                    `Showing page ${data.pageNumber} of ${Math.max(1, data.totalPages)} (Total ${data.totalCount} accounts)`
                  )}
            </span>
            <div className="reference-pagination-buttons">
              <button
                type="button"
                disabled={!data.hasPreviousPage || query.PageNumber <= 1}
                onClick={() => setQuery({ ...query, PageNumber: query.PageNumber - 1 })}
                className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-40"
              >
                <ChevronLeft size={14} /> {tr("Trước", "Previous")}
              </button>
              <button
                type="button"
                disabled={!data.hasNextPage}
                onClick={() => setQuery({ ...query, PageNumber: query.PageNumber + 1 })}
                className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-40"
              >
                {tr("Sau", "Next")} <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
