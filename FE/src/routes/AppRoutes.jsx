import { lazy, Suspense } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import ThreeKnightAiChatbot from "../components/ThreeKnightAiChatbot";
import CustomerLayouts from "../layouts/CustomerLayouts";
import StaffLayouts from "../layouts/StaffLayouts";
import AdminLayouts from "../layouts/AdminLayouts";
import RequireAuth from "../components/RequireAuth";
import {
  STAFF_ROLES,
  MANAGER_ROLES,
  OPERATIONS_ROLES,
  ADMIN_ROLES,
  CUSTOMER_ROLES,
  getDefaultRouteForUser,
} from "../constants/roles";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../hooks/useAuth";

// Eagerly loaded critical guest routes for instant response
import CustomerHome from "../pages/CustomerHome";
import AuthScene from "../pages/AuthScene";

// Lazy-loaded customer routes (code-split on demand)
const AboutPage = lazy(() => import("../pages/AboutPage"));
const CustomerStorageDetail = lazy(() => import("../pages/CustomerStorageDetail"));
const CustomerVouchersPage = lazy(() => import("../pages/CustomerVouchersPage"));
const CustomerBilling = lazy(() => import("../pages/CustomerBilling"));
const Profile = lazy(() => import("../pages/Profile"));
const CustomerPaymentCheckout = lazy(() => import("../pages/CustomerPaymentCheckout"));
const NotFoundPage = lazy(() => import("../pages/NotFoundPage"));
const CustomerReservationDetail = lazy(() => import("../pages/CustomerReservationDetail"));
const CustomerAccessControl = lazy(() => import("../pages/CustomerAccessControl"));
const CustomerStoragePass = lazy(() => import("../pages/CustomerStoragePass"));
const CustomerSupport = lazy(() => import("../pages/CustomerSupport"));
const CustomerMyUnits = lazy(() => import("../pages/CustomerMyUnits"));
const NotificationsPage = lazy(() => import("../pages/NotificationsPage"));
const CustomerCompensationClaims = lazy(() => import("../pages/CustomerCompensationClaims"));

// Lazy-loaded staff portal
const StaffDashboard = lazy(() => import("../pages/StaffDashboard"));
const StaffInspectionsPage = lazy(() => import("../pages/StaffInspectionsPage"));

// Lazy-loaded facility manager portal
const ManagerUnits = lazy(() => import("../pages/ManagerUnits"));
const ManagerDashboard = lazy(() => import("../pages/ManagerDashboard"));
const ManagerTransferRequests = lazy(() => import("../pages/ManagerTransferRequests"));
const ManagerShifts = lazy(() => import("../pages/ManagerShifts"));
const ManagerChargeProposals = lazy(() => import("../pages/ManagerChargeProposals"));
const ManagerRefundApprovals = lazy(() => import("../pages/ManagerRefundApprovals"));
const ManagerAgreements = lazy(() => import("../pages/ManagerAgreements"));
const ManagerAgreementDetailPage = lazy(() => import("../pages/ManagerAgreementDetailPage"));
const ManagerDelinquentCases = lazy(() => import("../pages/ManagerDelinquentCases"));
const ManagerFacilityUsersPage = lazy(() => import("../pages/ManagerFacilityUsersPage"));
const ManagerTicketsPage = lazy(() => import("../pages/ManagerTicketsPage"));
const ManagerExpiringContractsPage = lazy(() => import("../pages/ManagerExpiringContractsPage"));
const ManagerPricingPage = lazy(() => import("../pages/ManagerPricingPage"));
const ManagerCompensationClaims = lazy(() => import("../pages/ManagerCompensationClaims"));

// Lazy-loaded business operations portal
const AdminDashboard = lazy(() => import("../pages/AdminDashboard"));
const AdminCrudPage = lazy(() => import("../pages/AdminCrudPage"));
const OperationsPoliciesPage = lazy(() => import("../pages/OperationsPoliciesPage"));
const OperationsPricingPage = lazy(() => import("../pages/OperationsPricingPage"));
const OperationsPromotionsPage = lazy(() => import("../pages/OperationsPromotionsPage"));
const OperationsReportsPage = lazy(() => import("../pages/OperationsReportsPage"));
const OperationsCompensationClaims = lazy(() => import("../pages/OperationsCompensationClaims"));

// Lazy-loaded system administrator portal
const AdminUsers = lazy(() => import("../pages/AdminUsers"));
const AdminUserDetail = lazy(() => import("../pages/AdminUserDetail"));
const AdminAuditLog = lazy(() => import("../pages/AdminAuditLog"));
const AdminCompensationAudit = lazy(() => import("../pages/AdminCompensationAudit"));

function RouteSuspenseFallback() {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-[50vh] w-full items-center justify-center p-8">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-7 w-7 animate-spin text-[#2563EB] dark:text-[#3B82F6]" aria-hidden="true" />
        <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">{t("common.loading", "Đang tải dữ liệu...")}</span>
      </div>
    </div>
  );
}

// Nhân viên/Quản lý/Điều hành/Admin đã đăng nhập không xem giao diện khách hàng ở "/";
// tự động điều hướng về đúng dashboard theo role. Khách/Customer xem trang Giới thiệu tại "/".
function RoleAwareLanding() {
  const { user, loading } = useAuth();
  if (loading) return <RouteSuspenseFallback />;
  if (user) {
    const dest = getDefaultRouteForUser(user);
    if (dest && dest !== "/") {
      return <Navigate to={dest} replace />;
    }
  }
  return <AboutPage />;
}

const NON_CUSTOMER_CHATBOT_PREFIXES = [
  "/login",
  "/register",
  "/staff-",
  "/walk-in",
  "/manager-",
  "/ops",
  "/admin",
];

// Central route table: public guest exploration (/ & /units) plus protected routes.
function AppRoutes() {
  const location = useLocation();
  const showCustomerAiChatbot = !NON_CUSTOMER_CHATBOT_PREFIXES.some((prefix) =>
    location.pathname.startsWith(prefix)
  );

  return (
    <>
      <Suspense fallback={<RouteSuspenseFallback />}>
        <Routes location={location}>
          <Route path="/login" element={<AuthScene />} />
          <Route path="/register" element={<AuthScene />} />

          {/* Public customer browsing */}
          <Route element={<CustomerLayouts />}>
            {/* Default root route renders AboutPage directly */}
            <Route path="/" element={<RoleAwareLanding />} />
            <Route path="/units" element={<CustomerHome />} />
            <Route path="/about" element={<Navigate to="/" replace />} />
            <Route path="/intro" element={<Navigate to="/" replace />} />
            <Route path="/home" element={<Navigate to="/units" replace />} />
            <Route path="/vouchers" element={<CustomerVouchersPage />} />
            <Route path="/storage-detail" element={<CustomerStorageDetail />} />
            <Route path="/support" element={<CustomerSupport />} />

            {/* Protected routes: require login (all roles: Customer, Staff, Manager, Operations, Admin) */}
            <Route element={<RequireAuth />}>
              <Route path="/profile" element={<Profile />} />
              <Route path="/my-units" element={<CustomerMyUnits />} />
              <Route path="/my-storages" element={<Navigate to="/my-units" replace />} />
              <Route path="/access-control" element={<CustomerAccessControl />} />
              <Route path="/access-ccontrol" element={<Navigate to="/access-control" replace />} />
              <Route path="/storage-pass" element={<CustomerStoragePass />} />
              <Route path="/storage-management" element={<CustomerStoragePass />} />
              <Route path="/notifications" element={<NotificationsPage />} />
            </Route>
            <Route element={<RequireAuth allowedRoles={CUSTOMER_ROLES} />}>
              <Route path="/checkout" element={<CustomerPaymentCheckout />} />
              <Route path="/reservations/:id" element={<CustomerReservationDetail />} />
              <Route path="/payment" element={<CustomerPaymentCheckout />} />
              <Route path="/billing" element={<CustomerBilling />} />
              <Route path="/compensation-claims" element={<CustomerCompensationClaims />} />
            </Route>
          </Route>

          {/* Protected staff portal */}
          <Route element={<RequireAuth allowedRoles={[...STAFF_ROLES, ...MANAGER_ROLES]} />}>
            <Route element={<StaffLayouts />}>
              <Route path="/staff-dashboard" element={<StaffDashboard />} />
              <Route path="/staff-shifts" element={<StaffDashboard initialTab="shifts" />} />
              <Route path="/staff-support-tickets" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/staff-tickets" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/staff-move-outs" element={<StaffInspectionsPage />} />
              <Route path="/staff-inspections" element={<StaffInspectionsPage />} />
              {/* Đóng/Vô hiệu hóa toàn bộ route dẫn tới trang tạo đơn tại quầy (Walk-in Booking) */}
              <Route path="/walk-in" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/walk-in-booking" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/staff-walk-in" element={<Navigate to="/staff-dashboard" replace />} />
              <Route path="/staff-booking" element={<Navigate to="/staff-dashboard" replace />} />
            </Route>
          </Route>

          {/* Protected management portals: 3 strictly separated role groups sharing shell chrome */}
          <Route element={<AdminLayouts />}>
            {/* Facility Manager console: strictly restricted to Facility Managers */}
            <Route element={<RequireAuth allowedRoles={MANAGER_ROLES} />}>
              <Route path="/manager-dashboard" element={<ManagerDashboard />} />
              <Route path="/manager-units" element={<ManagerUnits />} />
              <Route path="/manager-transfer-requests" element={<ManagerTransferRequests />} />
              <Route path="/manager-tickets" element={<ManagerTicketsPage />} />
              <Route path="/manager-move-outs" element={<ManagerExpiringContractsPage />} />
              <Route path="/manager-expiring-contracts" element={<ManagerExpiringContractsPage />} />
              <Route path="/manager-pricing" element={<ManagerPricingPage />} />
              <Route path="/manager-charge-proposals" element={<ManagerChargeProposals />} />
              <Route path="/manager-refund-approvals" element={<ManagerRefundApprovals />} />
              <Route path="/manager-compensation-claims" element={<ManagerCompensationClaims />} />
              <Route path="/manager-agreements" element={<ManagerAgreements />} />
              <Route path="/manager-agreements/:id" element={<ManagerAgreementDetailPage />} />
              <Route path="/manager-delinquent-cases" element={<ManagerDelinquentCases />} />
              <Route path="/manager-users" element={<ManagerFacilityUsersPage />} />
              <Route path="/manager-facility-users" element={<ManagerFacilityUsersPage />} />
            </Route>

            {/* Shared shift scheduling: accessible to BOTH Business Operations Manager & Facility Manager (NOT Admin) */}
            <Route element={<RequireAuth allowedRoles={[...OPERATIONS_ROLES, ...MANAGER_ROLES]} />}>
              <Route path="/manager-shifts" element={<ManagerShifts />} />
            </Route>

            {/* Business Operations Manager console: strictly restricted to Operations */}
            <Route element={<RequireAuth allowedRoles={OPERATIONS_ROLES} />}>
              <Route path="/ops" element={<Navigate to="/ops-overview" replace />} />
              <Route path="/ops-overview" element={<AdminDashboard />} />
              <Route path="/ops-facilities" element={<AdminCrudPage key="facilities" resource="facilities" />} />
              <Route path="/ops-facilities/:id" element={<AdminCrudPage key="facility-detail" resource="facilities" />} />
              <Route path="/ops-policies" element={<OperationsPoliciesPage />} />
              <Route path="/ops-pricing" element={<OperationsPricingPage />} />
              <Route path="/ops-promotions" element={<OperationsPromotionsPage />} />
              <Route path="/ops-reports" element={<OperationsReportsPage />} />
              <Route path="/ops-compensation-claims" element={<OperationsCompensationClaims />} />
            </Route>

            {/* System Administrator governance portal: IAM, Roles, Data Scope & Audit ONLY */}
            <Route element={<RequireAuth allowedRoles={ADMIN_ROLES} />}>
              <Route path="/admin" element={<Navigate to="/admin-users" replace />} />
              <Route path="/admin-overview" element={<Navigate to="/admin-users" replace />} />
              <Route path="/admin-users" element={<AdminUsers />} />
              <Route path="/admin-users/:id" element={<AdminUserDetail />} />
              <Route path="/admin-audit-log" element={<AdminAuditLog />} />
              <Route path="/admin-compensation-claims" element={<AdminCompensationAudit />} />
            </Route>
          </Route>

          {/* Catch-all 404 fallback */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
      {showCustomerAiChatbot && <ThreeKnightAiChatbot />}
    </>
  );
}

export default AppRoutes;
