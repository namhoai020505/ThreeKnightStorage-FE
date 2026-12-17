import { useAuth } from "../context/AuthContext";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { useLanguage } from "../context/LanguageContext";
import { ADMIN_ROLES, MANAGER_ROLES, OPERATIONS_ROLES, STAFF_ROLES, hasAnyRole } from "../constants/roles";

/**
 * Hook thống nhất shell dữ liệu cho 3 cổng Quản trị độc lập:
 * - System Administrator (SYS-ADMIN): Users, 5 Roles, Data Scope, Audit & Login Logs.
 * - Business Operations Manager (SYS-OPS): Overview, Facilities, Policies, Pricing, Promotions, Reports.
 * - Facility Manager (FACILITY): Vận hành điểm kho được gán & đề xuất điều chỉnh biểu giá trình Operations duyệt.
 */
export function useManagementShell() {
  const { user, logout } = useAuth();
  const { activeFacility, loading: facilityLoading, pendingTransferCount, pendingTransfers } = useManagerFacility();
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";

  const userRoles = (user?.roles || []).map((r) => String(r || "").toLowerCase());
  const isAdmin = hasAnyRole(userRoles, ADMIN_ROLES);
  const isOperations = hasAnyRole(userRoles, OPERATIONS_ROLES);
  const isManager = hasAnyRole(userRoles, MANAGER_ROLES);
  const isStaff = hasAnyRole(userRoles, STAFF_ROLES);

  const roleLabel = isAdmin
    ? t("nav.system_admin_group", "System Administrator")
    : isOperations
    ? t("nav.business_operations_manager", "Business Operations Manager")
    : isManager
    ? t("nav.manager_ops", "Facility Manager")
    : isStaff
    ? t("nav.facility_staff", "Facility Staff")
    : t("nav.customer", "Customer");

  const profile = {
    name: user?.fullName || user?.email?.split("@")[0] || "Administrator",
    email: user?.email || "",
    avatarUrl: user?.avatarUrl || null,
    role: roleLabel,
    roles: user?.roles || [],
    isAdmin,
    isOperations,
    isManager,
  };

  const activeHub = facilityLoading
    ? t("common.loading", isVi ? "Đang tải cơ sở..." : "Loading facility...")
    : isAdmin
    ? isVi
      ? "Định danh & Phân quyền (IAM)"
      : "Identity & Access (IAM)"
    : isOperations
    ? isVi
      ? "Toàn hệ thống cơ sở"
      : "All Facilities (System-Wide)"
    : activeFacility
    ? `${activeFacility.code} — ${activeFacility.name}`
    : isVi
    ? "Tất cả cơ sở"
    : "All Facilities";

  const statusBanner = {
    label: isAdmin
      ? t("nav.admin_console", isVi ? "Quản trị hệ thống" : "System Admin")
      : isOperations
      ? t("nav.business_operations", isVi ? "Điều hành kinh doanh" : "Business Operations")
      : t("nav.manager_ops", isVi ? "Quản lý cơ sở" : "Facility Manager"),
    detail: "TLS 1.3 • Online",
  };

  // 1. System Administrator Governance Group (IAM & Security ONLY)
  const adminGroupGovernance = {
    id: "admin-governance",
    label: t("nav.system_admin_group", "System Administration"),
    badge: "SYS-ADMIN",
    items: [
      { id: "admin-users", label: t("nav.users_roles", "Users & Roles"), icon: "manage_accounts", to: "/admin-users" },
      { id: "admin-audit-log", label: t("nav.audit_login_logs", "Audit & Login Logs"), icon: "history", to: "/admin-audit-log" },
      { id: "admin-compensation-claims", label: t("nav.compensation_audit", "Compensation Audit"), icon: "gavel", to: "/admin-compensation-claims" },
    ],
  };

  // 2. Business Operations Manager Console Group (System-Wide Operations)
  const operationsGroupConsole = {
    id: "operations-console",
    label: t("nav.operations_console", "BUSINESS OPERATIONS"),
    badge: "SYS-OPS",
    items: [
      { id: "ops-overview", label: t("nav.ops_overview", "Operations Overview"), to: "/ops-overview" },
      { id: "ops-facilities", label: t("nav.facilities", "Facilities Management"), to: "/ops-facilities" },
      { id: "ops-policies", label: t("nav.rental_policies", "Rental Policies"), to: "/ops-policies" },
      { id: "ops-pricing", label: t("nav.ops_pricing", "Rates, Approvals & Fees"), to: "/ops-pricing" },
      { id: "ops-promotions", label: t("nav.promotions", "Promotions & Fee Waivers"), to: "/ops-promotions" },
      { id: "ops-reports", label: t("nav.system_reports", "System Reports & Export"), to: "/ops-reports" },
      { id: "ops-shifts", label: t("nav.shifts", "Shift Scheduling"), to: "/manager-shifts" },
      { id: "ops-compensation-claims", label: t("nav.compensation_claims", "Incident Compensation"), to: "/ops-compensation-claims" },
    ],
  };

  // 3. Facility Manager Operations Group
  const managerGroupOperations = {
    id: "manager-operations",
    label: t("nav.operations_group", "OPERATIONS"),
    badge: "FACILITY",
    items: [
      { id: "manager-dashboard", label: t("nav.dashboard", "Dashboard"), to: "/manager-dashboard" },
      { id: "manager-units", label: t("nav.units_layout", "Units & Layout"), to: "/manager-units" },
      {
        id: "manager-transfer-requests",
        label: t("nav.transfers", "Transfers"),
        to: "/manager-transfer-requests",
        badge: pendingTransferCount > 0 ? pendingTransferCount : undefined,
      },
      { id: "manager-shifts", label: t("nav.shifts", "Shifts"), to: "/manager-shifts" },
      { id: "manager-tickets", label: t("nav.tickets", "Tickets"), to: "/manager-tickets" },
      { id: "manager-expiring-contracts", label: t("nav.expiring_moveout", "Expiring & Move-out"), to: "/manager-expiring-contracts" },
      { id: "manager-users", label: t("nav.staff_customers", "Staff & Customers"), to: "/manager-users" },
    ],
  };

  // 4. Facility Manager Finance Group
  const managerGroupFinance = {
    id: "manager-finance",
    label: t("nav.finance_group", "FINANCE"),
    badge: "FACILITY",
    items: [
      { id: "manager-pricing", label: t("nav.facility_pricing", "Facility Pricing"), to: "/manager-pricing" },
      { id: "manager-charge-proposals", label: t("nav.fee_approvals", "Fee Approvals"), to: "/manager-charge-proposals" },
      { id: "manager-refund-approvals", label: t("nav.refund_approvals", "Refund Approvals"), to: "/manager-refund-approvals" },
      { id: "manager-compensation-claims", label: t("nav.compensation_claims", "Incident Compensation"), to: "/manager-compensation-claims" },
      { id: "manager-agreements", label: t("nav.agreements", "Agreements"), to: "/manager-agreements" },
      { id: "manager-delinquent-cases", label: t("nav.overdue", "Renewals & Overdue"), to: "/manager-delinquent-cases" },
    ],
  };

  let sidebarNav = [];
  if (isAdmin) {
    sidebarNav = [adminGroupGovernance];
  } else if (isOperations) {
    sidebarNav = [operationsGroupConsole];
  } else {
    sidebarNav = [managerGroupOperations, managerGroupFinance];
  }

  const sidebarFooter = { version: "v2.5-RBAC" };
  const sidebarSectionBadge = isAdmin
    ? { label: t("nav.admin_console", isVi ? "Quản trị hệ thống" : "Admin Console"), tag: "SYS-ADMIN" }
    : isOperations
    ? { label: t("nav.business_operations", isVi ? "Điều hành kinh doanh" : "Business Operations"), tag: "SYS-OPS" }
    : { label: t("nav.manager_ops", isVi ? "Quản lý cơ sở" : "Manager Console"), tag: "FACILITY" };
  const sidebarNetworkStatus = { label: isVi ? "Bảo mật hệ thống" : "System Security", detail: "TLS 1.3 • AES-256" };

  return {
    user,
    logout,
    isAdmin,
    isOperations,
    isManager,
    profile,
    activeHub,
    statusBanner,
    sidebarNav,
    sidebarFooter,
    sidebarSectionBadge,
    sidebarNetworkStatus,
    pendingTransferCount,
    pendingTransfers,
  };
}
