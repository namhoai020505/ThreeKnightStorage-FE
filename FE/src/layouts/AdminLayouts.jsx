import { Suspense, useCallback, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import AdminSidebar from "../components/AdminSidebar";
import AdminTopbar from "../components/AdminTopbar";
import { useManagementShell } from "../hooks/useManagementShell";
import { ManagerFacilityProvider } from "../context/ManagerFacilityContext";
import "../styles/admin.css";
import "../styles/admin-reference.css";
import FacilitySwitcher from "../components/FacilitySwitcher";

function ManagementShell() {
  const {
    profile,
    sidebarNav,
    logout,
  } = useManagementShell();

  const { pathname } = useLocation();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const closeMobileSidebar = useCallback(() => setMobileSidebarOpen(false), []);
  const toggleSidebarCollapsed = useCallback(() => setSidebarCollapsed((prev) => !prev), []);

  // Admin portal uses horizontal topbar reference chrome; Operations & Manager use collapsible left sidebar
  const isAdminView = Boolean(profile?.isAdmin || pathname.startsWith("/admin-"));
  const isOperationsView = Boolean(profile?.isOperations || pathname.startsWith("/ops-"));

  // Khớp item menu đang kích hoạt: chính xác hoặc tiền tố cho các trang chi tiết
  const activeId = sidebarNav
    .flatMap((group) => group.items)
    .find(
      (item) =>
        pathname === item.to ||
        (item.to !== "/ops-overview" &&
          item.to !== "/manager-dashboard" &&
          pathname.startsWith(`${item.to}/`))
    )?.id;

  // Hiển thị FacilitySwitcher cho Facility Manager tại /manager-* và cho Business Operations Manager khi vào /manager-shifts
  const showFacilitySwitcher = Boolean(
    (profile?.isManager && pathname.startsWith("/manager-")) ||
      (profile?.isOperations && pathname.startsWith("/manager-shifts"))
  );

  return (
    <div className={`admin-shell ${isAdminView ? "admin-reference" : ""} relative flex min-h-screen w-full overflow-x-clip bg-[#ECEEF2] dark:bg-[#09090B] text-[#09090B] dark:text-zinc-100`}>
      <AdminSidebar
        navGroups={sidebarNav}
        activeId={activeId}
        isOpen={mobileSidebarOpen}
        onClose={closeMobileSidebar}
        isAdmin={isAdminView}
        isOperations={isOperationsView}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapsed}
      />
      <div className="flex min-w-0 flex-1 flex-col w-full overflow-x-clip">
        <AdminTopbar
          profile={profile}
          navGroups={sidebarNav}
          activeId={activeId}
          pageTitle={sidebarNav.flatMap((group) => group.items).find((item) => item.id === activeId)?.label}
          logout={logout}
          onToggleMobileSidebar={() => setMobileSidebarOpen((prev) => !prev)}
        />
        {showFacilitySwitcher && <FacilitySwitcher />}
        <main id="admin-content" className="admin-content min-w-0 flex-1 w-full overflow-x-clip px-4 py-6 lg:px-8 lg:py-8">
          <Suspense
            fallback={
              <div className="flex min-h-[45vh] w-full items-center justify-center p-8">
                <Loader2 className="h-6 w-6 animate-spin text-[#2563EB] dark:text-[#3B82F6]" aria-hidden="true" />
              </div>
            }
          >
            <div key={pathname} className="tk-page-enter">
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

/**
 * Layout hợp nhất cho 3 giao diện quản trị độc lập (Admin, Business Operations Manager & Facility Manager).
 */
export function AdminLayouts() {
  return (
    <ManagerFacilityProvider>
      <ManagementShell />
    </ManagerFacilityProvider>
  );
}

export default AdminLayouts;
