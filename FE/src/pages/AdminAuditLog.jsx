import DatePicker from "@/components/ui/date-picker";
import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { Fragment, useEffect, useState } from "react";
import {
  History,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  ShieldAlert,
  LogIn,
  Download,
} from "lucide-react";
import AuditChangeDetails from "../components/AuditChangeDetails";
import adminAuditLogService from "../api/adminAuditLogService";
import { isValidDateRange } from "../lib/validators";
import PAGINATION from "../constants/pagination";
import { downloadCsvFile } from "../utils/csvExport";

const defaults = {
  EntityType: "",
  EntityId: "",
  Action: "",
  ActorUserId: "",
  SearchKeyword: "",
  FromDate: "",
  ToDate: "",
  PageSize: PAGINATION.TABLE_PAGE_SIZE,
};

const loginDefaults = {
  AttemptedEmail: "",
  Result: "",
  IsSuspiciousOnly: false,
  PageSize: PAGINATION.TABLE_PAGE_SIZE,
};

export default function AdminAuditLog() {
  const { t, lang, formatDate, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const formatDateTime = (value) => {
    if (!value) return "—";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? "—"
      : formatDate(parsed, { dateStyle: "short", timeStyle: "medium" });
  };

  const entityOptions = [
    { value: "", label: tr("Tất cả đối tượng", "All Entities") },
    { value: "Facility", label: tr("Cơ sở kho", "Facility") },
    { value: "StorageUnit", label: tr("Ô kho lưu trữ", "Storage Unit") },
    { value: "User", label: tr("Tài khoản người dùng", "User Account") },
    { value: "StaffFacilityAssignment", label: tr("Phân công nhân sự", "Staff Assignment") },
    { value: "PolicyVersion", label: tr("Chính sách thuê", "Policy Version") },
    { value: "FacilityRate", label: tr("Biểu giá cơ sở", "Facility Rate") },
    { value: "FacilityRateChangeRequest", label: tr("Đề xuất đổi giá", "Rate Change Request") },
    { value: "PriceRange", label: tr("Khung giá (cũ)", "Price Range (Legacy)") },
    { value: "FeeRule", label: tr("Biểu phí hệ thống", "Fee Rule") },
    { value: "Promotion", label: tr("Khuyến mãi", "Promotion") },
    { value: "RentalAgreement", label: tr("Hợp đồng thuê", "Rental Agreement") },
    { value: "Reservation", label: tr("Đơn đặt chỗ", "Reservation") },
    { value: "SupportTicket", label: tr("Yêu cầu hỗ trợ", "Support Ticket") },
    { value: "Invoice", label: tr("Hóa đơn", "Invoice") },
    { value: "Payment", label: tr("Giao dịch thanh toán", "Payment") },
  ];

  const actionOptions = [
    { value: "", label: tr("Tất cả hành động", "All Actions") },
    { value: "Create", label: tr("Tạo mới", "Create") },
    { value: "Update", label: tr("Cập nhật", "Update") },
    { value: "Update_Status", label: tr("Đổi trạng thái", "Update Status") },
    { value: "Update_Roles", label: tr("Phân quyền / Đổi vai trò", "Update Roles") },
    { value: "Assign_Staff", label: tr("Phân công nhân viên", "Assign Staff") },
    { value: "Revoke_Staff_Assignment", label: tr("Thu hồi phân công", "Revoke Assignment") },
    { value: "Delete", label: tr("Xóa dữ liệu", "Delete") },
  ];

  const loginResultOptions = [
    { value: "", label: tr("Tất cả kết quả", "All Results") },
    { value: "succeeded", label: tr("Thành công", "Succeeded") },
    { value: "failed", label: tr("Thất bại", "Failed") },
    { value: "locked", label: tr("Bị khóa", "Locked") },
    { value: "blocked", label: tr("Bị chặn", "Blocked") },
  ];

  const getEntityLabel = (entityType) => {
    if (!entityType) return "—";
    const found = entityOptions.find(
      (opt) => opt.value && opt.value.toLowerCase() === String(entityType).toLowerCase()
    );
    return found ? found.label : entityType;
  };

  const getActionLabel = (action) => {
    if (!action) return "—";
    const upper = String(action).toUpperCase();
    const map = {
      ASSIGN_STAFF: tr("Phân công NV", "Assign Staff"),
      REVOKE_STAFF_ASSIGNMENT: tr("Thu hồi phân công", "Revoke Assignment"),
      UPDATE_ROLES: tr("Đổi vai trò", "Update Roles"),
      UPDATE_STATUS: tr("Đổi trạng thái", "Update Status"),
      CREATE: tr("Tạo mới", "Create"),
      UPDATE: tr("Cập nhật", "Update"),
      DELETE: tr("Xóa", "Delete"),
    };
    return map[upper] || action;
  };

  const getActorRoleLabel = (role) => {
    if (!role) return "—";
    const lower = String(role).toLowerCase();
    const map = {
      system_administrator: tr("Quản trị hệ thống", "System Administrator"),
      business_operations_manager: tr("Quản lý vận hành", "Business Operations Manager"),
      facility_manager: tr("Quản lý cơ sở", "Facility Manager"),
      facility_staff: tr("Nhân viên cơ sở", "Facility Staff"),
      storage_customer: tr("Khách hàng", "Customer"),
      customer: tr("Khách hàng", "Customer"),
      system: tr("Hệ thống", "System"),
    };
    return map[lower] || role;
  };

  const getLoginResultLabel = (res) => {
    if (!res) return "—";
    const lower = String(res).toLowerCase();
    const map = {
      succeeded: tr("Thành công", "Succeeded"),
      failed: tr("Thất bại", "Failed"),
      locked: tr("Bị khóa", "Locked"),
      blocked: tr("Bị chặn", "Blocked"),
    };
    return map[lower] || res;
  };

  const [activeTab, setActiveTab] = useState("audit"); // "audit" | "logins"

  // Audit logs state
  const [filters, setFilters] = useState(defaults);
  const [query, setQuery] = useState({ ...defaults, PageNumber: 1 });
  const [result, setResult] = useState(null);
  const [validation, setValidation] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [showDates, setShowDates] = useState(false);

  // Login histories state
  const [loginFilters, setLoginFilters] = useState(loginDefaults);
  const [loginQuery, setLoginQuery] = useState({ ...loginDefaults, PageNumber: 1 });
  const [loginResult, setLoginResult] = useState(null);

  const loading = result?.query !== query;
  const error = loading ? "" : result?.error;
  const data = loading || error ? null : result?.data;

  const loginLoading = loginResult?.query !== loginQuery;
  const loginError = loginLoading ? "" : loginResult?.error;
  const loginData = loginLoading || loginError ? null : loginResult?.data;

  useEffect(() => {
    if (activeTab !== "audit") return undefined;
    let active = true;
    adminAuditLogService.getLogs(query).then(
      (res) => {
        if (active) setResult({ query, data: res });
      },
      (err) => {
        if (active)
          setResult({
            query,
            error: err.message || tr("Không thể tải nhật ký kiểm toán.", "Failed to load audit logs."),
          });
      }
    );
    return () => {
      active = false;
    };
  }, [activeTab, query]);

  useEffect(() => {
    if (activeTab !== "logins") return undefined;
    let active = true;
    const apiParams = {
      PageNumber: loginQuery.PageNumber,
      PageSize: loginQuery.PageSize,
      ...(loginQuery.AttemptedEmail ? { AttemptedEmail: loginQuery.AttemptedEmail } : {}),
      ...(loginQuery.Result ? { Result: loginQuery.Result } : {}),
      ...(loginQuery.IsSuspiciousOnly ? { IsSuspiciousOnly: true } : {}),
    };
    adminAuditLogService.getLoginHistories(apiParams).then(
      (res) => {
        if (active) setLoginResult({ query: loginQuery, data: res });
      },
      (err) => {
        if (active)
          setLoginResult({
            query: loginQuery,
            error: err.message || tr("Không thể tải lịch sử đăng nhập.", "Failed to load login histories."),
          });
      }
    );
    return () => {
      active = false;
    };
  }, [activeTab, loginQuery]);

  function apply(event) {
    if (event) event.preventDefault();
    setValidation("");
    const next = { ...filters, PageNumber: 1 };

    const kw = (next.SearchKeyword || "").trim();
    if (kw) {
      next.SearchKeyword = kw;
      if (/^\d+$/.test(kw)) {
        next.EntityId = kw;
        next.ActorUserId = kw;
      } else {
        next.EntityId = kw;
        next.ActorUserId = "";
      }
    } else {
      next.SearchKeyword = "";
      next.EntityId = "";
      next.ActorUserId = "";
    }

    for (const key of ["FromDate", "ToDate"]) {
      if (!next[key]) continue;
      const date = new Date(next[key]);
      if (Number.isNaN(date.getTime())) {
        setValidation(tr("Ngày giờ nhập vào không hợp lệ.", "Invalid date and time entered."));
        return;
      }
      next[key] = date.toISOString();
    }
    if (!isValidDateRange(next.FromDate, next.ToDate)) {
      setValidation(
        tr(
          "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.",
          "End date must be later than or equal to start date."
        )
      );
      return;
    }

    setExpanded(null);
    setQuery(next);
  }

  function applyLoginFilters(event) {
    if (event) event.preventDefault();
    setLoginQuery({
      ...loginFilters,
      AttemptedEmail: (loginFilters.AttemptedEmail || "").trim(),
      PageNumber: 1,
    });
  }

  function changePage(page) {
    setExpanded(null);
    setQuery({ ...query, PageNumber: page });
  }

  const isCurrentLoading = activeTab === "audit" ? loading : loginLoading;

  return (
    <div className="reference-dashboard max-w-7xl mx-auto">
      {/* Top Toolbar */}
      <div className="reference-toolbar mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
              {tr("Nhật ký kiểm toán & Đăng nhập", "Audit & Login Logs")}
            </h1>
            {activeTab === "audit" && data && (
              <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                {tr(`${data.totalCount} sự kiện đã ghi nhận`, `${data.totalCount} events recorded`)}
              </span>
            )}
            {activeTab === "logins" && loginData?.histories && (
              <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                {tr(
                  `${loginData.histories.totalCount} lượt đăng nhập`,
                  `${loginData.histories.totalCount} login attempts`
                )}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {tr(
              "Dấu vết kiểm toán toàn hệ thống cho các thay đổi dữ liệu, sự kiện bảo mật và giám sát lịch sử đăng nhập.",
              "System-wide audit trail for data mutations, security events, and login history monitoring."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isCurrentLoading || (activeTab === "audit" ? !(data?.items?.length) : !(loginData?.histories?.items?.length))}
            onClick={() => {
              if (activeTab === "audit") {
                const items = data?.items || [];
                const headers = isVi
                  ? ["ID", "Thời gian", "Hành động", "Đối tượng", "Mã đối tượng", "Người thực hiện", "Vai trò"]
                  : ["ID", "Timestamp", "Action", "Entity", "Entity ID", "Actor", "Role"];
                const rows = items.map((it) => [
                  it.id,
                  it.occurredAt || it.createdAt || "",
                  it.action || "",
                  it.entityType || "",
                  it.entityId || "",
                  it.actorName || it.actorEmail || it.actorUserId || "",
                  it.actorRole || "",
                ]);
                downloadCsvFile(`audit-logs-${new Date().toISOString().slice(0, 10)}`, headers, rows);
              } else {
                const items = loginData?.histories?.items || [];
                const headers = isVi
                  ? ["ID", "Thời gian", "Email", "Kết quả", "IP", "Lý do"]
                  : ["ID", "Timestamp", "Email", "Outcome", "IP", "Reason"];
                const rows = items.map((it) => [
                  it.id,
                  it.attemptedAt || it.createdAt || "",
                  it.attemptedEmail || "",
                  it.isSuccess ? "Success" : "Failed",
                  it.ipAddress || "",
                  it.failureReason || "",
                ]);
                downloadCsvFile(`login-histories-${new Date().toISOString().slice(0, 10)}`, headers, rows);
              }
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 text-xs font-bold text-zinc-800 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 disabled:opacity-40 cursor-pointer"
          >
            <Download size={14} />
            <span>{t("common.export_csv")}</span>
          </button>
          <button
            className="reference-refresh !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-600 dark:!text-zinc-300 hover:!bg-[#F4F5F8] dark:hover:!bg-zinc-800 hover:!text-zinc-950 dark:hover:!text-zinc-100"
            type="button"
            disabled={isCurrentLoading}
            onClick={() => {
              if (activeTab === "audit") {
                setExpanded(null);
                setQuery({ ...query });
              } else {
                setLoginQuery({ ...loginQuery });
              }
            }}
            aria-label={tr("Làm mới nhật ký", "Refresh logs")}
            title={tr("Làm mới nhật ký", "Refresh logs")}
          >
            <RefreshCw size={15} className={isCurrentLoading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Tab Switcher: Audit Logs vs Login Histories */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#D4D7DF] dark:border-zinc-800 mb-5">
        <button
          type="button"
          onClick={() => setActiveTab("audit")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition-colors border-b-2 -mb-px cursor-pointer whitespace-nowrap ${
            activeTab === "audit"
              ? "border-[#18181B] text-zinc-950 dark:border-[#3B82F6] dark:text-[#60A5FA]"
              : "border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
          }`}
        >
          <History size={14} />
          <span>{tr("Nhật ký kiểm toán", "Audit Logs")}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("logins")}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition-colors border-b-2 -mb-px cursor-pointer whitespace-nowrap ${
            activeTab === "logins"
              ? "border-[#18181B] text-zinc-950 dark:border-[#3B82F6] dark:text-[#60A5FA]"
              : "border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
          }`}
        >
          <LogIn size={14} />
          <span>{tr("Nhật ký đăng nhập", "Login Histories")}</span>
          {loginData?.summary?.suspiciousAttemptsCount > 0 && (
            <span className="rounded-sm border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/60 px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-red-700 dark:text-red-300 whitespace-nowrap">
              {tr(
                `${loginData.summary.suspiciousAttemptsCount} cảnh báo`,
                `${loginData.summary.suspiciousAttemptsCount} alerts`
              )}
            </span>
          )}
        </button>
      </div>

      {activeTab === "audit" && (
        <>
          {/* Streamlined 1-Row Horizontal Filter Bar */}
          <form onSubmit={apply} className="reference-card mb-5 !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Smart Search ID / Actor */}
              <div className="relative min-w-[200px] flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                <input
                  value={filters.SearchKeyword}
                  onChange={(e) => setFilters({ ...filters, SearchKeyword: e.target.value })}
                  placeholder={tr("Tìm theo mã, người thực hiện hoặc từ khóa...", "Search ID, actor, or keyword...")}
                  className="reference-input w-full !pl-9 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-[#F4F5F8] dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 placeholder:!text-zinc-400 dark:placeholder:!text-zinc-500 text-xs"
                />
              </div>

              {/* Entity Type Dropdown */}
              <div className="w-52">
                <SelectDropdown
                  value={filters.EntityType}
                  onChange={(e) => setFilters({ ...filters, EntityType: e.target.value })}
                  className="reference-select !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
                >
                  {entityOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              {/* Action Dropdown */}
              <div className="w-52">
                <SelectDropdown
                  value={filters.Action}
                  onChange={(e) => setFilters({ ...filters, Action: e.target.value })}
                  className="reference-select !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
                >
                  {actionOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              {/* Date Toggle */}
              <button
                type="button"
                onClick={() => setShowDates((p) => !p)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  showDates || filters.FromDate || filters.ToDate
                    ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                    : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-700 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800"
                }`}
              >
                <Filter size={13} />
                <span>{tr("Thời gian", "Date Range")}</span>
              </button>

              {/* Action Buttons */}
              <div className="flex items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    setFilters(defaults);
                    setValidation("");
                    setExpanded(null);
                    setQuery({ ...defaults, PageNumber: 1 });
                  }}
                  className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {tr("Đặt lại", "Reset")}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center rounded-md bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {tr("Áp dụng", "Apply")}
                </button>
              </div>
            </div>

            {/* Expandable Date Filters */}
            {showDates && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3">
                <div>
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {tr("Từ ngày", "From Date")}
                  </span>
                  <DatePicker
                    value={filters.FromDate}
                    onChange={(e) => setFilters({ ...filters, FromDate: e.target.value })}
                  />
                </div>
                <div>
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    {tr("Đến ngày", "To Date")}
                  </span>
                  <DatePicker
                    value={filters.ToDate}
                    onChange={(e) => setFilters({ ...filters, ToDate: e.target.value })}
                  />
                </div>
              </div>
            )}

            {validation && (
              <p role="alert" className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">
                {validation}
              </p>
            )}
          </form>

          {/* Audit Log Table Card */}
          <section aria-busy={loading} className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
            <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                  {tr("Nhật ký hoạt động hệ thống", "System Activity Log")}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {data
                    ? tr(
                        `Hiển thị trang ${data.pageNumber} / ${Math.max(1, data.totalPages)} (Tổng số ${data.totalCount} sự kiện)`,
                        `Showing page ${data.pageNumber} of ${Math.max(1, data.totalPages)} (Total ${data.totalCount} events)`
                      )
                    : tr("Đang tải dữ liệu nhật ký...", "Loading audit logs...")}
                </p>
              </div>
            </div>

            {error && (
              <div role="alert" className="mx-5 my-4 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-bold">{tr("Lỗi tải sự kiện kiểm toán", "Error Loading Audit Events")}</strong>
                  <p className="mt-0.5">{error}</p>
                </div>
              </div>
            )}

            <div className="reference-table-scroll overflow-x-auto">
              <table className="reference-table w-full">
                <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                  <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th scope="col" className="whitespace-nowrap">{tr("Mã sự kiện", "Event ID")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Thời gian", "Timestamp")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Người thực hiện", "Actor")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Vai trò", "Role")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Đối tượng", "Entity")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Mã ĐT", "Entity ID")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Hành động", "Action")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Địa chỉ IP", "IP Address")}</th>
                    <th scope="col" className="text-right pr-6 whitespace-nowrap">{tr("Chi tiết", "Details")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                  {loading ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr("Đang tải danh sách nhật ký...", "Loading audit log entries...")}
                      </td>
                    </tr>
                  ) : !data || data.items.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center">
                        <div className="admin-empty py-4">
                          <History size={30} className="mx-auto text-zinc-400 dark:text-zinc-500 mb-2" />
                          <strong className="block font-display text-sm text-zinc-950 dark:text-zinc-100">
                            {tr("Không tìm thấy sự kiện nhật ký nào", "No audit log events found")}
                          </strong>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                            {tr(
                              "Không có hoạt động nào phù hợp với điều kiện lọc đã chọn.",
                              "No activity matches the selected filter criteria."
                            )}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    data.items.map((entry) => {
                      const actLower = String(entry.action || "").toLowerCase();
                      const actionStyle = actLower.includes("create")
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60"
                        : actLower.includes("delete") || actLower.includes("revoke")
                        ? "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60"
                        : "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60";

                      return (
                        <Fragment key={entry.id}>
                          <tr className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                            <td className="whitespace-nowrap">
                              <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">#{entry.id}</span>
                            </td>
                            <td className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                              {formatDateTime(entry.occurredAt)}
                            </td>
                            <td>
                              <div className="font-semibold text-zinc-950 dark:text-zinc-100">
                                {entry.actorEmail || tr("Hệ thống", "System")}
                              </div>
                              <div className="text-[10px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums">
                                ID: {entry.actorUserId ?? "—"}
                              </div>
                            </td>
                            <td className="whitespace-nowrap">
                              <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2 py-0.5 text-[10px] font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                                {getActorRoleLabel(entry.actorRole)}
                              </span>
                            </td>
                            <td className="whitespace-nowrap">
                              <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                                {getEntityLabel(entry.entityType)}
                              </span>
                            </td>
                            <td className="whitespace-nowrap">
                              <span className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                                {entry.entityId || "—"}
                              </span>
                            </td>
                            <td className="whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-sm border text-[11px] font-semibold whitespace-nowrap ${actionStyle}`}
                              >
                                {getActionLabel(entry.action)}
                              </span>
                            </td>
                            <td className="whitespace-nowrap">
                              <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                                {entry.ipAddress === "::1" || entry.ipAddress === "127.0.0.1"
                                  ? tr("Nội bộ", "Localhost")
                                  : entry.ipAddress || "—"}
                              </span>
                            </td>
                            <td className="text-right pr-6 whitespace-nowrap">
                              <button
                                type="button"
                                aria-expanded={expanded === entry.id}
                                aria-controls={`audit-detail-${entry.id}`}
                                onClick={() => setExpanded(expanded === entry.id ? null : entry.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#18181B] dark:hover:border-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                              >
                                {expanded === entry.id ? (
                                  <>
                                    {tr("Thu gọn", "Collapse")} <ChevronUp size={12} />
                                  </>
                                ) : (
                                  <>
                                    {tr("Chi tiết", "Details")} <ChevronDown size={12} />
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                          {expanded === entry.id && (
                            <tr id={`audit-detail-${entry.id}`}>
                              <td colSpan={9} className="!p-0 border-b border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B]">
                                <AuditChangeDetails entry={entry} />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {data && data.totalPages > 1 && (
              <div className="reference-pagination flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8]/60 dark:bg-[#18181B]/60">
                <span className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                  {isVi ? (
                    <>
                      Trang <strong>{data.pageNumber}</strong> / <strong>{data.totalPages}</strong> ({data.totalCount} sự kiện)
                    </>
                  ) : (
                    <>
                      Page <strong>{data.pageNumber}</strong> / <strong>{data.totalPages}</strong> ({data.totalCount} events)
                    </>
                  )}
                </span>
                <div className="reference-pagination-buttons">
                  <button
                    type="button"
                    disabled={data.pageNumber <= 1 || loading}
                    onClick={() => changePage(data.pageNumber - 1)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-40"
                  >
                    <ChevronLeft size={14} /> {tr("Trước", "Previous")}
                  </button>
                  <button
                    type="button"
                    disabled={data.pageNumber >= data.totalPages || loading}
                    onClick={() => changePage(data.pageNumber + 1)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-40"
                  >
                    {tr("Sau", "Next")} <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {activeTab === "logins" && (
        <>
          {/* Security Summary Strip */}
          {loginData?.summary && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-5">
              <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {tr("Tổng lượt đăng nhập", "Total Logins")}
                </span>
                <strong className="mt-1.5 block font-display font-mono tabular-nums text-2xl font-bold text-zinc-950 dark:text-zinc-100">
                  {loginData.summary.totalAttempts}
                </strong>
              </div>
              <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  {tr("Thành công", "Succeeded")}
                </span>
                <strong className="mt-1.5 block font-display font-mono tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                  {loginData.summary.succeededAttempts}
                </strong>
              </div>
              <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  {tr("Thất bại / Khóa", "Failed / Locked")}
                </span>
                <strong className="mt-1.5 block font-display font-mono tabular-nums text-2xl font-bold text-amber-700 dark:text-amber-300">
                  {(loginData.summary.failedAttempts || 0) + (loginData.summary.lockedAttempts || 0)}
                </strong>
              </div>
              <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-red-700 dark:text-red-400 flex items-center gap-1">
                  <ShieldAlert size={13} /> {tr("Đáng ngờ", "Suspicious")}
                </span>
                <strong className="mt-1.5 block font-display font-mono tabular-nums text-2xl font-bold text-red-700 dark:text-red-300">
                  {loginData.summary.suspiciousAttemptsCount}
                </strong>
              </div>
            </div>
          )}

          {/* Login Histories Filter Bar */}
          <form onSubmit={applyLoginFilters} className="reference-card mb-5 !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px] flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
                <input
                  value={loginFilters.AttemptedEmail}
                  onChange={(e) => setLoginFilters({ ...loginFilters, AttemptedEmail: e.target.value })}
                  placeholder={tr("Tìm theo email đăng nhập...", "Search by login email...")}
                  className="reference-input w-full !pl-9 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-[#F4F5F8] dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 placeholder:!text-zinc-400 dark:placeholder:!text-zinc-500 text-xs"
                />
              </div>

              <div className="w-52">
                <SelectDropdown
                  value={loginFilters.Result}
                  onChange={(e) => setLoginFilters({ ...loginFilters, Result: e.target.value })}
                  className="reference-select !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
                >
                  {loginResultOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </SelectDropdown>
              </div>

              <label className="inline-flex items-center gap-2 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={loginFilters.IsSuspiciousOnly}
                  onChange={(e) =>
                    setLoginFilters({ ...loginFilters, IsSuspiciousOnly: e.target.checked })
                  }
                  className="h-3.5 w-3.5 rounded-sm border-[#D4D7DF] text-[#2563EB]"
                />
                <span>{tr("Chỉ hiện cảnh báo đáng ngờ", "Suspicious alerts only")}</span>
              </label>

              <div className="flex items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    setLoginFilters(loginDefaults);
                    setLoginQuery({ ...loginDefaults, PageNumber: 1 });
                  }}
                  className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {tr("Đặt lại", "Reset")}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center rounded-md bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {tr("Áp dụng", "Apply")}
                </button>
              </div>
            </div>
          </form>

          {/* Login Histories Table */}
          <section aria-busy={loginLoading} className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
            <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                  {tr("Lịch sử đăng nhập & Cảnh báo bảo mật", "Login History & Security Alerts")}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {loginData?.histories
                    ? tr(
                        `Trang ${loginData.histories.pageNumber} / ${Math.max(1, loginData.histories.totalPages)} (Tổng ${loginData.histories.totalCount} bản ghi)`,
                        `Page ${loginData.histories.pageNumber} of ${Math.max(1, loginData.histories.totalPages)} (Total ${loginData.histories.totalCount} records)`
                      )
                    : tr("Đang tải nhật ký đăng nhập...", "Loading login histories...")}
                </p>
              </div>
            </div>

            {loginError && (
              <div role="alert" className="mx-5 my-4 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
                <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-bold">{tr("Lỗi tải lịch sử đăng nhập", "Error Loading Login Histories")}</strong>
                  <p className="mt-0.5">{loginError}</p>
                </div>
              </div>
            )}

            <div className="reference-table-scroll overflow-x-auto">
              <table className="reference-table w-full">
                <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                  <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th scope="col" className="whitespace-nowrap">{tr("Thời gian", "Timestamp")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Email đăng nhập", "Login Email")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Kết quả", "Result")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Địa chỉ IP", "IP Address")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Cảnh báo", "Alert")}</th>
                    <th scope="col" className="whitespace-nowrap">{tr("Lý do", "Reason")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                  {loginLoading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr("Đang tải lịch sử đăng nhập...", "Loading login history...")}
                      </td>
                    </tr>
                  ) : !loginData?.histories?.items?.length ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr("Không có dữ liệu lịch sử đăng nhập phù hợp.", "No matching login history records.")}
                      </td>
                    </tr>
                  ) : (
                    loginData.histories.items.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                        <td className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          {formatDateTime(item.occurredAt)}
                        </td>
                        <td>
                          <span className="font-mono text-xs font-semibold text-zinc-950 dark:text-zinc-100">
                            {item.attemptedEmail || "—"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                              item.result === "succeeded"
                                ? "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                                : "border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300"
                            }`}
                          >
                            {getLoginResultLabel(item.result)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap">
                          <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                            {item.ipAddress === "::1" || item.ipAddress === "127.0.0.1"
                              ? tr("Nội bộ", "Localhost")
                              : item.ipAddress || "—"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                              item.isSuspicious
                                ? "border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300"
                                : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                            }`}
                          >
                            {item.isSuspicious ? tr("Đáng ngờ", "Suspicious") : tr("Bình thường", "Normal")}
                          </span>
                        </td>
                        <td className="text-xs text-zinc-500 dark:text-zinc-400">
                          {item.suspiciousReason || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {loginData?.histories && loginData.histories.totalPages > 1 && (
              <div className="reference-pagination flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8]/60 dark:bg-[#18181B]/60">
                <span className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                  {isVi ? (
                    <>
                      Trang <strong>{loginData.histories.pageNumber}</strong> /{" "}
                      <strong>{loginData.histories.totalPages}</strong> ({loginData.histories.totalCount} bản ghi)
                    </>
                  ) : (
                    <>
                      Page <strong>{loginData.histories.pageNumber}</strong> /{" "}
                      <strong>{loginData.histories.totalPages}</strong> ({loginData.histories.totalCount} records)
                    </>
                  )}
                </span>
                <div className="reference-pagination-buttons">
                  <button
                    type="button"
                    disabled={loginData.histories.pageNumber <= 1 || loginLoading}
                    onClick={() => setLoginQuery({ ...loginQuery, PageNumber: loginQuery.PageNumber - 1 })}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-40"
                  >
                    <ChevronLeft size={14} /> {tr("Trước", "Previous")}
                  </button>
                  <button
                    type="button"
                    disabled={loginData.histories.pageNumber >= loginData.histories.totalPages || loginLoading}
                    onClick={() => setLoginQuery({ ...loginQuery, PageNumber: loginQuery.PageNumber + 1 })}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-40"
                  >
                    {tr("Sau", "Next")} <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
