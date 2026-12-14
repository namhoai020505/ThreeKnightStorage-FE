# Master Roadmap, Luồng Nghiệp Vụ & Bộ Test Case Toàn Hệ Thống (`FE-A` + `FE-B`)

> **Hệ thống:** Three Knight — Smart Self-Storage Management System  
> **Phạm vi:** Tài liệu chuẩn tổng hợp **Lộ trình triển khai hoàn chỉnh (Master Roadmap 6 Waves)**, **Kiến trúc phân quyền 5 vai trò & Bản đồ Route**, **8 Luồng nghiệp vụ End-to-End**, **Bộ 40 Test Case thủ công (`TC-01` → `TC-40`)**, **Ma trận Kiểm thử Tự động (Unit + E2E Playwright + CI)** và **Kịch bản Demo 15 phút**.  
> **Phân chia sở hữu:** **`FE-A`** *(Admin IAM, Business Operations, Facility Manager Console, Shared Shifts & Swap 1-1, Peak Hours, Manager Transfer & Compensation, AI Chatbot UI)* và **`FE-B`** *(Customer Portal, Staff Portal, Online Booking/VietQR, Check-in & Coverage G6, Stored Items G4, Claim Intake & Staff Report, SignalR Notifications)*.

---

## 1. Tổng Quan Kiến Trúc, 5 Vai Trò & Bản Đồ Hệ Thống

### 1.1. Stack Công Nghệ & Hạ Tầng Frontend (`FE/`)
- **Core UI & Routing:** React `19.2`, Vite `8.3`, React Router `7.18` (code-splitting `React.lazy` + `Suspense`), Tailwind CSS `4.3`, `lucide-react`, `framer-motion` / `gsap` / `lenis`.
- **Realtime & QR:** `@microsoft/signalr` (`SignalRProvider` + `NotificationProvider`), `qrcode`, `html5-qrcode`.
- **Design System & i18n:** **Bastion Monolith** (`FE/DESIGN.md`, hỗ trợ Light & Night Shift Dark Mode), đa ngôn ngữ tách JSON `src/locales/vi.json` & `src/locales/en.json` kèm helper interpolation.
- **Độ ổn định & Chất lượng:** Global `ErrorBoundary`, `NetworkStatusBanner` (cảnh báo offline), `NotFoundPage` (404 song ngữ), shared validators (CCCD, SĐT, số tiền, file upload), CSV Export chuẩn UTF-8 BOM, Oxlint, Node Unit Tests, Playwright E2E & GitHub Actions CI (`.github/workflows/fe-ci.yml`).

### 1.2. Sơ Đồ Tương Tác Tổng Thể (5 Actors)

```mermaid
flowchart LR
    Admin["System Administrator<br/>(IAM, 5 Roles, Scope, Audit,<br/>Compensation Read-only)"]
    Ops["Business Operations Manager<br/>(Facilities, Policies, Transfer Limits,<br/>Pricing, Promos, Reports, Shifts,<br/>Peak Hours, Claim Final & Payout)"]
    Mgr["Facility Manager<br/>(Scoped Pricing, Transfer Approve,<br/>Shift Swaps, Peak Hours, Refunds,<br/>Delinquency, Claim Assess)"]
    Staff["Facility Staff<br/>(QR Check-in, Move-out Inspections,<br/>Stored Items Verify, Shift Swap 1-1,<br/>Claim Field Report)"]
    Cust["Storage Customer<br/>(Book Online, VietQR, PIN/QR,<br/>Inventory, Transfer, Billing,<br/>Tickets, Claim & Offset Consent)"]

    Admin -->|"Cấp quyền & gán phạm vi cơ sở"| Ops
    Admin -->|"Gán phạm vi cơ sở"| Mgr
    Admin -->|"Gán phạm vi cơ sở"| Staff
    Ops -->|"Khung giá, Phí, Transfer Limits, Ca trực"| Mgr
    Mgr -->|"Phân ca, Duyệt đổi ca 1-1, Giao ticket"| Staff
    Cust -->|"Đặt kho, Check-in, Chuyển kho, Ticket, Claim"| Staff
    Staff -->|"Bàn giao, Xác minh đồ, Biên bản sự cố"| Mgr
    Mgr -->|"Đề xuất bồi thường (Assess)"| Ops
    Ops -.->|"Kiểm toán chỉ đọc (Read-only)"| Admin
```

### 1.3. Phân Quyền 5 Vai Trò, 3 Console Quản Trị & 7 Tài Khoản Demo *(Mật khẩu chung: `1`)*

| Email | Mật khẩu | Role (`code`) | Console / Portal | Route mặc định | Phạm vi & Routes chính |
| :--- | :-: | :--- | :--- | :--- | :--- |
| `admin@gmail.com` | `1` | `system_administrator` | `SYS-ADMIN` *(3 mục)* | `/admin-users` | `/admin-users`, `/admin-users/:id`, `/admin-audit-log`, `/admin-compensation-claims` *(chỉ đọc)* |
| `operations@gmail.com` | `1` | `business_operations_manager` | `SYS-OPS` *(8 mục)* | `/ops-overview` | `/ops-overview`, `/ops-facilities`, `/ops-policies`, `/ops-pricing`, `/ops-promotions`, `/ops-reports`, `/ops-compensation-claims`, `/manager-shifts` *(dùng chung)* |
| `manager@gmail.com` | `1` | `facility_manager` | `FACILITY` (`HCM-TD`) | `/manager-dashboard` | `/manager-dashboard`, `/manager-units`, `/manager-transfer-requests`, `/manager-tickets`, `/manager-expiring-contracts`, `/manager-pricing`, `/manager-charge-proposals`, `/manager-refund-approvals`, `/manager-compensation-claims`, `/manager-agreements`, `/manager-delinquent-cases`, `/manager-users`, `/manager-shifts` |
| `manager1@gmail.com` | `1` | `facility_manager` | `FACILITY` (`HN-CG`) | `/manager-dashboard` | Tương tự `manager@gmail.com`, giới hạn dữ liệu cơ sở Cầu Giấy (`HN-CG`) |
| `staff@gmail.com` | `1` | `facility_staff` | `STAFF` (`HCM-TD`) | `/staff-dashboard` | `/staff-dashboard`, `/staff-shifts`, `/staff-inspections`, `/staff-move-outs` *(đã check-in ca hôm nay)* |
| `staff1@gmail.com` | `1` | `facility_staff` | `STAFF` (`HN-CG`) | `/staff-dashboard` | Nhân viên Cầu Giấy *(đã check-in ca hôm nay)* |
| `customer@gmail.com` | `1` | `storage_customer` | `CUSTOMER` | `/` | `/`, `/units`, `/storage-detail`, `/checkout`, `/reservations/:id`, `/my-units`, `/storage-pass`, `/access-control`, `/billing`, `/compensation-claims`, `/support`, `/notifications`, `/profile` |

> **Chuẩn bị môi trường trước khi chạy / demo:**
> 1. Database: chạy `DB/ThreeKnightStorage_SQLServer_CleanInstall.sql` + `DB/Setup_Deploy_Seed_V2.sql` *(hoặc `DB/Setup_Deploy_Seed.sql` để có giá test `1.000đ – 2.000đ` và HĐ quá hạn mẫu `A-101`)*.
> 2. Backend: chạy API tại `http://localhost:51283`.
> 3. Frontend: `cd FE` → `npm install` → `npm run dev` (`http://localhost:5173` hoặc `http://localhost:5174`).

### 1.4. Ma Trận Phân Quyền 8 Luồng Nghiệp Vụ & Chủ Sở Hữu (`FE-A` / `FE-B`)

| Luồng nghiệp vụ | Customer | Staff | Facility Manager | Operations Manager | System Admin | Group | Chủ sở hữu |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| **Flow 1:** Khám phá, Báo giá & Đặt chỗ Online (VietQR) | **X** | | | | | `G6` | `FE-B` |
| **Flow 2:** Check-in QR, Bàn giao & Hỗ trợ Check-in khẩn | **X** | **X** | **X** *(alert)* | | | `G6` | `FE-B` |
| **Flow 3:** Kho đang thuê, Hàng lưu kho & Chuyển kho thu phí | **X** | **X** *(verify)* | **X** *(duyệt nguồn)* | | | `G1`, `G4` | `FE-B` + `FE-A` |
| **Flow 4:** Chính sách, Transfer Limits động, Giá, Phí, KM & Báo cáo | | | **X** *(giá cơ sở)* | **X** *(toàn chuỗi)* | | `G1` | `FE-A` |
| **Flow 5:** Phân ca đa cơ sở, Đổi ca 1-1 & Giờ cao điểm | | **X** *(đổi ca)* | **X** *(duyệt đổi ca)* | **X** *(xếp ca/peak)* | | `G5`, `G7` | `FE-A` |
| **Flow 6:** Gia hạn, Trả kho (Check-out), Hoàn cọc & Quá hạn | **X** | **X** | **X** | | | Core | `FE-B` + `FE-A` |
| **Flow 7:** Support Ticket & Bồi thường hàng hóa 5 Role (Option A) | **X** | **X** | **X** *(assess)* | **X** *(final/payout)* | **X** *(read-only)* | `G3` | `FE-B` + `FE-A` |
| **Flow 8:** Admin IAM, Audit Logs, SignalR, AI Assistant & Hardening | **X** *(Notif/AI)* | **X** *(Notif)* | **X** *(Notif)* | **X** *(Notif)* | **X** *(IAM/Notif)* | Core | `FE-A` + `FE-B` |

---

## 2. Master Roadmap Triển Khai Hoàn Chỉnh (6 Waves)

```mermaid
flowchart TD
    W1["Wave 1: Nền tảng Core, RBAC 5 Role,<br/>Admin IAM & Operations Foundation"]
    W2["Wave 2: Đặt chỗ Online (VietQR), Chính sách & Giá động,<br/>Transfer Limits & Chuyển kho thu phí (G1, G6)"]
    W3["Wave 3: Vận hành Kho, Hàng lưu kho (G4),<br/>Phân ca đa cơ sở, Đổi ca 1-1 (G5) & Giờ cao điểm (G7)"]
    W4["Wave 4: Bồi thường hàng hóa 5 Role (G3 - Option A)<br/>& Thông báo Realtime SignalR"]
    W5["Wave 5: Trợ lý AI, Bastion Monolith Redesign,<br/>i18n JSON Song ngữ, Validators, Export CSV & Resilience"]
    W6["Wave 6: Unit Tests, Playwright E2E Suite,<br/>Dark Contrast Audit, GitHub Actions CI & Release"]

    W1 --> W2 --> W3 --> W4 --> W5 --> W6
```

### Wave 1 — Nền Tảng Core, RBAC 5 Role, Admin IAM & Operations Foundation

| Hạng mục | Owner | Routes / Files chính | Chi tiết kỹ thuật & Tiêu chí nghiệm thu (DoD) | Trạng thái |
| :--- | :-: | :--- | :--- | :-: |
| **1.1. Auth, RBAC 5 Role & Route Guards** | `FE-A` | `AppRoutes.jsx`, `RequireAuth.jsx`, `constants/roles.js`, `AuthContext.jsx` | Chuẩn hóa 5 role (`system_administrator`, `business_operations_manager`, `facility_manager`, `facility_staff`, `storage_customer`). `RoleAwareLanding` tự redirect non-customer rời `/`. Tách 3 console độc lập (`SYS-ADMIN` 3 mục / `SYS-OPS` 8 mục / `FACILITY`). Chặn truy cập chéo ngay tại client, **0 lỗi HTTP `403`**. Reset `selectedFacilityId` khi chuyển phiên giữa Operations và Manager. | Hoàn thành |
| **1.2. Admin IAM & Audit Logs** | `FE-A` | `/admin-users`, `/admin-users/:id`, `/admin-audit-log`, `AdminUsers.jsx`, `AdminUserDetail.jsx`, `AdminAuditLog.jsx` | CRUD user cho đủ 5 vai trò; ẩn `InitialFacilityId` với `Admin`/`Operations`; validate mật khẩu `>= 6` ký tự; form gán cơ sở (`AdminStaffAssignmentForm`) chỉ áp dụng `facility_staff`/`facility_manager`; xem 2 tab **Audit Logs** & **Login Histories** (`200 OK`). | Hoàn thành |
| **1.3. Operations Foundation** | `FE-A` | `/ops-overview`, `/ops-facilities`, `/ops-reports`, `AdminDashboard.jsx`, `AdminCrudPage.jsx`, `OperationsReportsPage.jsx`, `operationsApi.js` | Dashboard toàn chuỗi, quản lý danh sách & chi tiết cơ sở (`/v1/operations/facilities`, không có nút thu hồi gán nhân viên của Admin), báo cáo KPI + `facilityPerformance` + `unitTypeBreakdown` + `rentalStatusBreakdown` + Xuất CSV UTF-8 BOM. | Hoàn thành |
| **1.4. Customer Public Catalog & Profile** | `FE-B` | `/`, `/units`, `/storage-detail`, `/profile`, `AboutPage.jsx`, `CustomerHome.jsx`, `CustomerStorageDetail.jsx`, `Profile.jsx` | Trang giới thiệu, tìm kiếm/lọc ô kho theo cơ sở (`HCM-TD`, `HN-CG`), loại kho (khô/lạnh/sưởi), kích thước, giá thực tế; quản lý hồ sơ cá nhân (bắt buộc SĐT & CCCD hợp lệ trước khi đặt kho). | Hoàn thành |

### Wave 2 — Đặt Chỗ Online, Chính Sách Giá Động, Transfer Limits & Chuyển Kho Thu Phí (`G1`, `G6`)

| Hạng mục | Owner | Routes / Files chính | Chi tiết kỹ thuật & Tiêu chí nghiệm thu (DoD) | Trạng thái |
| :--- | :-: | :--- | :--- | :-: |
| **2.1. Online-only Booking & VietQR** | `FE-B` | `/checkout`, `/reservations/:id`, `CustomerPaymentCheckout.jsx`, `CustomerReservationDetail.jsx`, `reservationApi.js`, `paymentApi.js` | Luồng giữ kho `15 phút`, thanh toán VietQR, sinh `Reservation Code` & QR Check-in. Vô hiệu hóa toàn bộ route Walk-in (`/walk-in`, `/walk-in-booking`, `/staff-walk-in`, `/staff-booking` tự redirect `/staff-dashboard`). | Hoàn thành |
| **2.2. Cảnh Báo Ca Trực Ngày Nhận Kho (`G6`)** | `FE-B` | `/checkout`, `/reservations/:id`, `CustomerPaymentCheckout.jsx`, `CustomerReservationDetail.jsx` | Kiểm tra `hasAssignedShiftOnDate`: nếu `false` hiện banner cảnh báo vàng + khung giờ `shiftsOnDate` nhưng vẫn cho đặt. Tách bạch 2 badge: *Lịch trực ngày nhận kho* vs *Hiện có Staff đang trực* (`hasActiveStaffOnShiftNow`). | Hoàn thành |
| **2.3. Chính Sách & Dynamic Transfer Limits** | `FE-A` | `/ops-policies`, `OperationsPoliciesPage.jsx`, `operationsApi.js` | Quản lý Policy Versions (`unit_return`, `fee_waiver`, `transfer`, `content` dạng JSON string) và 4 tham số **Dynamic Transfer Limits** (`2/2/7/24`) qua `GET/PUT /v1/operations/policies/transfer-limits`, ghi audit history và đồng bộ tức thì tới Customer & Manager. | Hoàn thành |
| **2.4. Khung Giá 3 Tầng, Biểu Phí & Khuyến Mãi** | `FE-A` | `/ops-pricing`, `/ops-promotions`, `/manager-pricing`, `OperationsPricingPage.jsx`, `OperationsPromotionsPage.jsx`, `ManagerPricingPage.jsx` | Operations quản trị 3 tab: (1) `PriceRange` 8 loại kho (chặn `min > max`), (2) `FacilityRate` + `bulk-sync`, (3) `FeeRule` (`CROSS_FACILITY_PROCESSING_FEE` + 8 rule `OLD_UNIT_CLEANING_UT_1..8`, `facilityId: null`). Khuyến mãi theo `facility` / `unit_type` / `minimum_months` (`1–12`). Manager chỉ sửa giá trong khung sàn–trần và xem chỉ đọc FeeRules/Policies. | Hoàn thành |
| **2.5. Chuyển Kho Có Thu Phí & Duyệt 1 Phía (`G1`)** | `FE-B` + `FE-A` | `/my-units`, `/manager-transfer-requests`, `CustomerMyUnits.jsx`, `ManagerTransferRequests.jsx` | Khách xem báo giá tách dòng `feeLines` (phí xử lý liên cơ sở + phí vệ sinh kho cũ + chênh lệch thuê/cọc), xử lý lỗi `422` thân thiện, bấm chấp thuận phí (`customerAcceptedAt`). Manager **cơ sở nguồn** chỉ duyệt được sau khi có `customerAcceptedAt`; Manager cơ sở đích chỉ theo dõi; từ chối bắt buộc lý do. | Hoàn thành |

### Wave 3 — Vận Hành Kho, Check-in/Check-out, Hàng Lưu Kho (`G4`), Phân Ca & Đổi Ca 1-1 (`G5`) & Giờ Cao Điểm (`G7`)

| Hạng mục | Owner | Routes / Files chính | Chi tiết kỹ thuật & Tiêu chí nghiệm thu (DoD) | Trạng thái |
| :--- | :-: | :--- | :--- | :-: |
| **3.1. Check-in QR, Khóa PIN & Hỗ Trợ Khẩn (`G6`)** | `FE-B` | `/reservations/:id`, `/access-control`, `/storage-pass`, `/staff-dashboard`, `/manager-tickets` | Khóa mã PIN 6 số trước khi Staff bàn giao (tuyệt đối không có remote/self check-in). Khi không có Staff trực, khách gửi ticket `[URGENT CHECK-IN]` (chống spam `429` có thời gian chờ), highlight đỏ đầu danh sách ở Manager & Staff. Sau khi Staff quét QR & đồng kiểm → HĐ `Active`, mở khóa PIN. | Hoàn thành |
| **3.2. Quản Lý Hàng Lưu Kho Không Cần PIN (`G4`)** | `FE-B` | `/storage-pass`, `/staff-dashboard`, `/staff-inspections`, `CustomerStoragePass.jsx`, `StaffInspectionsPage.jsx` | Khách truy cập Inventory **không** bị bắt nhập PIN (tránh tạo log `access_events` giả làm nhiễu G7). Tự do thêm/sửa/xóa món đồ (không giới hạn quota), xem `items/history`. Món mới mang badge `unverified`; Staff/Manager chỉ bấm **Xác minh thực tế** → `verified` khi đã có `Inspection completed`. | Hoàn thành |
| **3.3. Gia Hạn, Trả Kho, Hoàn Cọc & Quá Hạn** | `FE-B` + `FE-A` | `/billing`, `/staff-move-outs`, `/manager-expiring-contracts`, `/manager-charge-proposals`, `/manager-refund-approvals`, `/manager-delinquent-cases`, `/manager-agreements/:id` | Cảnh báo đỏ HĐ quá hạn (`AGR-HCM-OVERDUE-01` ô `A-101`) + tạm khóa PIN cho tới khi thanh toán xong. Quy trình Move-out: Khách yêu cầu → Staff kiểm tra & đề xuất phụ phí → Manager duyệt phụ phí & duyệt hoàn cọc kèm ảnh chuyển khoản (tách biệt hoàn toàn khỏi Compensation Claims). | Hoàn thành |
| **3.4. Phân Ca Đa Cơ Sở & Tạo Ca Hàng Loạt** | `FE-A` | `/manager-shifts`, `ManagerShifts.jsx`, `staffShiftService.js` | Trang dùng chung `Operations` & `Manager`: Operations có `FacilitySwitcher` (`HN-CG` ↔ `HCM-TD`), tạo/sửa/bulk-create ca trực tuần, **ẩn** tab `Duyệt đổi ca 1-1`. Manager có đủ 2 tab **Lịch phân ca tuần** và **Duyệt đổi ca 1-1**. | Hoàn thành |
| **3.5. Đổi Ca Ngang 1-1 (`G5`)** | `FE-A` | `/staff-shifts`, `/staff-dashboard`, `/manager-shifts` | Staff thấy badge `My ID: #...`, khóa nút đổi ca nếu ca đã qua / dưới cutoff `12h` kèm tooltip. Luồng 3 bước: Staff A gửi (`pending_peer`, có thể hủy → `cancelled`) → Staff B tab `Nhận được` chấp thuận (`peer_accepted`) / từ chối (`peer_rejected`) → Manager duyệt `peer_accepted` → `manager_approved` & **tự reload Roster**. | Hoàn thành |
| **3.6. Thống Kê Giờ Cao Điểm 6 Khung 4h (`G7`)** | `FE-A` | `/ops-overview`, `/manager-dashboard`, `/manager-shifts`, `PeakAccessHoursPanel` | Biểu đồ cột chồng 6 khung 4h (`00:00-04:00`..`20:00-24:00`), toggle **Ra/vào kho (`Access`)** ↔ **Tại quầy (`Counter`)**, badge múi giờ `per_facility` (Ops) / `Asia/Ho_Chi_Minh` (Manager, không dịch theo browser), 4 cột nhân sự thực tế + cảnh báo thiếu ca + CTA **`Điều chỉnh phân ca`** đi đúng `/manager-shifts?facilityId=...`. | Hoàn thành |

### Wave 4 — Bồi Thường Hàng Hóa 5 Vai Trò (`G3` — Phương Án A) & Thông Báo Realtime SignalR

| Hạng mục | Owner | Routes / Files chính | Chi tiết kỹ thuật & Tiêu chí nghiệm thu (DoD) | Trạng thái |
| :--- | :-: | :--- | :--- | :-: |
| **4.1. Quy Tắc Cứng Pháp Lý & Tài Chính (`G3`)** | `FE-A` + `FE-B` | `compensationClaimService.js`, `ManagerAgreementDetailPage.jsx`, `guardrails.test.mjs` | **G3-POLICY-01:** Tuyệt đối **không** tự cộng/áp trần/tính công thức tiền bồi thường; luôn tách bạch 4 khoản tiền (`1. Yêu cầu`, `2. Đánh giá`, `3. Cấn trừ`, `4. Chi thực tế`). **G3-LEGAL-01:** Bảo toàn nguyên vẹn 100% nội dung **Điều 6** trong chi tiết hợp đồng. Tách biệt hoàn toàn khỏi `Refund Approvals`. | Hoàn thành |
| **4.2. Intake & Biên Bản Hiện Trường** | `FE-B` | `/compensation-claims`, `/staff-dashboard`, `CustomerCompensationClaims.jsx` | Khách tạo đơn chọn cả món `unverified` + thêm món `claim_only`, nhập `requestedAmount` thủ công, bổ sung chứng cứ, rút đơn (`withdraw`), và phản hồi đồng thuận cấn trừ (`offset-consent`). Staff lập biên bản hiện trường + upload chứng cứ (**không** có ô định giá tiền). | Hoàn thành |
| **4.3. Đánh Giá, Duyệt Cuối, Chi Trả & Kiểm Toán** | `FE-A` | `/manager-compensation-claims`, `/ops-compensation-claims`, `/admin-compensation-claims` | **Manager:** cảnh báo `hasUnverifiedItems`, xem `storedItemsSnapshotJson`, nhập thủ công `assessedAmount` & `offsetProposedAmount` (không có nút duyệt cuối/chi trả). **Operations:** chặn duyệt cuối khi `pending_customer_consent`; Trả lại / Từ chối / Duyệt cuối; Ghi nhận chi trả bắt buộc ảnh UNC (`partially_settled` → `settled`, cho phép `0đ` khi cấn trừ 100%). **Admin:** `CHỈ ĐỌC (READ-ONLY)`, đủ 4 khoản tiền + `auditTrail`, **0 nút ghi**. | Hoàn thành |
| **4.4. Thông Báo Realtime SignalR** | `FE-B` | `SignalRContext.jsx`, `NotificationContext.jsx`, `NotificationBell`, `/notifications`, `NotificationsPage.jsx` | Đẩy thông báo realtime không cần F5 cho cả 5 vai trò khi có sự kiện nghiệp vụ (ticket khẩn, đổi chính sách, duyệt transfer, đổi ca, claim...); đánh dấu đã đọc (`read`/`read-all`) bền vững sau F5; deep-link điều hướng đúng route theo role. | Hoàn thành |

### Wave 5 — Trợ Lý AI, Bastion Monolith Redesign, i18n Song Ngữ & Tiện Ích Hoàn Thiện

| Hạng mục | Owner | Routes / Files chính | Chi tiết kỹ thuật & Tiêu chí nghiệm thu (DoD) | Trạng thái |
| :--- | :-: | :--- | :--- | :-: |
| **5.1. Trợ Lý AI Three Knight** | `FE-A` | `ThreeKnightAiChatbot.jsx`, `aiSupportApi.js` | Giao diện phẳng **Architectural Vault / Bastion Monolith** (`#18181B`, khiên hình học, bỏ chibi/manga/thanh nổi FB-Zalo-Phone). Hiển thị dynamic `assistantName` từ BE greeting, cảnh báo hạn mức câu hỏi/ngày (daily quota), hỗ trợ IME tiếng Việt Telex/VNI (`isComposing`), phím `Escape` đóng & trả focus, ẩn launcher khi mở (0 đè trên Mobile `390x844`), reset 2 bước, lỗi mạng có `Thử lại`/`Sửa lại`/`Gửi yêu cầu hỗ trợ`. Tự ẩn trên `/login`, `/register`, `/staff-*`, `/manager-*`, `/ops*`, `/admin*`. | Hoàn thành |
| **5.2. Bastion Monolith Design System** | `FE-A` + `FE-B` | `FE/DESIGN.md`, `index.css`, `GlobalShaderBackground.jsx`, `PageTransition.jsx` | Đồng bộ toàn hệ thống theo phong cách Bastion Monolith, kiểm tra độ tương phản Light & Night Shift Dark Mode trên toàn bộ trang chính. | Hoàn thành |
| **5.3. i18n JSON Song Ngữ (VI/EN)** | `FE-A` + `FE-B` | `src/locales/vi.json`, `src/locales/en.json`, `LanguageContext.jsx` | Tách toàn bộ chuỗi song ngữ ra file JSON chuẩn (thay thế inline ternary), bổ sung helper interpolation `{{var}}`, kiểm soát parity 100% giữa `vi.json` và `en.json` bằng unit test. | Hoàn thành |
| **5.4. Validators, Export CSV, Print & Resilience** | `FE-A` + `FE-B` | `ErrorBoundary.jsx`, `NetworkStatusBanner.jsx`, `NotFoundPage.jsx`, `src/utils/*` | Shared validators cho CCCD, SĐT, số tiền, file upload. Export CSV (UTF-8 BOM) cho **Reports**, **Billing**, **Shift Roster**, **Audit Logs** và **Agreements**; nút **Print** trên chi tiết Reservation. Global `ErrorBoundary`, `NetworkStatusBanner` khi mất mạng, và trang `404` song ngữ. | Hoàn thành |

### Wave 6 — Tự Động Hóa Kiểm Thử, CI/CD & Tiêu Chuẩn Release

| Hạng mục | Owner | Files / Commands | Chi tiết kỹ thuật & Tiêu chí nghiệm thu (DoD) | Trạng thái |
| :--- | :-: | :--- | :--- | :-: |
| **6.1. Node Unit Test Suite (7 suites)** | `FE-A` + `FE-B` | `npm run test:unit` (`FE/tests/unit/*.test.mjs`) | Kiểm thử tự động RBAC/Roles, API Response, Guardrails (`G3-POLICY-01`, `G3-LEGAL-01`), i18n parity & interpolation, Notification constants, Shift time utils, Validation & CSV export. | Hoàn thành |
| **6.2. Playwright E2E Test Suite (5 suites)** | `FE-A` + `FE-B` | `npm run test:e2e*` (`FE/tests/e2e/*.e2e.mjs`) | Kiểm thử End-to-End 8 luồng chính (`flows_1_to_8`), kiểm toán tương phản Dark Mode (`dark_contrast_audit`), CRUD hàng lưu kho (`stored_items_crud`), xếp ca hàng loạt (`manager_shifts_bulk`), hóa đơn & trang 404 (`billing_and_404`). | Hoàn thành |
| **6.3. GitHub Actions CI & Build Gate** | `FE-A` + `FE-B` | `.github/workflows/fe-ci.yml`, `npm run lint`, `npm run build` | Tự động chạy Oxlint, Unit Tests và Vite Production Build trên mỗi PR/push, đảm bảo 0 lỗi build và 0 regression trước khi merge. | Hoàn thành |

---

## 3. Review Chi Tiết 8 Luồng Nghiệp Vụ & Bộ Test Case Đầy Đủ (`TC-01` → `TC-40`)

---

### Flow 1 — Khám Phá, Báo Giá & Đặt Chỗ Trực Tuyến (`FE-B`)

```mermaid
flowchart LR
    A["Khách duyệt /units & /storage-detail"] --> B["Chọn ngày thuê → Check ca trực (G6)"]
    B --> C["Tạo đơn /checkout (Giữ kho 15p)"]
    C --> D["Thanh toán VietQR"]
    D --> E["Nhận Reservation Code + QR Check-in + Print"]
```

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-01** | `FE-B` | Guest / Customer (`/units`, `/storage-detail`) | Lọc ô kho theo cơ sở (`HCM-TD`, `HN-CG`), loại kho (khô/lạnh/sưởi), kích thước và mức giá; bấm xem chi tiết 1 ô kho trống. | Hiển thị đúng giá công bố theo cấu hình Operations/Manager, thông số kích thước và trạng thái trống theo thời gian thực. |
| **TC-02** | `FE-B` | Customer (`/checkout`) | Chọn ngày bắt đầu nhận kho không có ca trực được phân công (`hasAssignedShiftOnDate === false`) vs ngày có ca trực. | Ngày chưa có ca trực hiện **banner cảnh báo vàng** + khung giờ ca trực dự kiến `shiftsOnDate` (G6); khách vẫn tiếp tục đặt được bình thường. |
| **TC-03** | `FE-B` | Customer (`/checkout` → `/reservations/:id`) | Tạo đơn đặt kho (kiểm tra validate hồ sơ SĐT & CCCD), kiểm tra đồng hồ giữ chỗ `15 phút`, hoàn tất thanh toán VietQR và bấm nút **In phiếu đặt chỗ (Print)**. | Đơn chuyển trạng thái đã xác nhận, sinh `Reservation Code` và mã QR bàn giao tại `/reservations/:id`; nút Print mở bản in gọn gàng. |
| **TC-04** | `FE-B` | Staff (`/walk-in`, `/walk-in-booking`, `/staff-walk-in`, `/staff-booking`) | Thử truy cập trực tiếp các đường dẫn đặt chỗ tại quầy (Walk-in Booking). | Tất cả route walk-in tự redirect về `/staff-dashboard` (hệ thống chỉ nhận đặt chỗ trực tuyến). |

---

### Flow 2 — Check-in, Bàn Giao & Hỗ Trợ Check-in Khẩn (`FE-B`)

```mermaid
flowchart LR
    A["Khách xem /reservations/:id<br/>(PIN bị khóa trước check-in)"] --> B{"Có Staff trực hiện tại?"}
    B -- "Không (G6)" --> C["Bấm Yêu cầu hỗ trợ check-in khẩn<br/>(Anti-spam 429)"]
    C --> D["Highlight đỏ [URGENT CHECK-IN]<br/>ở Manager & Staff + SignalR Bell"]
    B -- "Có" --> E["Staff quét QR tại /staff-dashboard"]
    E --> F["Đồng kiểm & Hoàn tất bàn giao"]
    F --> G["Hợp đồng Active + Mở khóa mã PIN 6 số"]
```

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-05** | `FE-B` | Customer (`/reservations/:id`, `/access-control`, `/storage-pass`) | Trước khi Staff check-in: kiểm tra trạng thái mã PIN và 2 badge ca trực. | **Mã PIN bị khóa** (tuyệt đối không có nút tự check-in/remote check-in hay mở PIN trước bàn giao). Hiển thị tách bạch 2 badge: *Lịch trực ngày nhận kho* vs *Hiện có Staff đang trực*. |
| **TC-06** | `FE-B` | Customer (`/reservations/:id`) | Khi `hasActiveStaffOnShiftNow === false`, bấm **Yêu cầu hỗ trợ check-in khẩn**, sau đó bấm lại ngay lần 2. | Lần 1 tạo thành công ticket `[URGENT CHECK-IN]` và bắn thông báo cho cơ sở; lần 2 bị chặn chống spam (`429`) với thông báo thời gian chờ rõ ràng. |
| **TC-07** | `FE-B` | Manager (`/manager-tickets`) & Staff (`/staff-dashboard`) | Kiểm tra danh sách ticket sau khi khách gửi yêu cầu check-in khẩn. | Ticket `[URGENT CHECK-IN]` được highlight đỏ nổi bật đầu danh sách để xử lý ưu tiên. |
| **TC-08** | `FE-B` | Staff (`/staff-dashboard` → Tab `Check-in`) | Tra cứu mã đặt chỗ / quét QR của khách, thực hiện kiểm tra tình trạng kho và xác nhận bàn giao. | Hợp đồng chuyển `Active`, ô kho chuyển `Occupied/In-Use`, khách mở được mã PIN 6 số tại `/access-control` và `/storage-pass`. |

---

### Flow 3 — Quản Lý Kho Đang Thuê, Hàng Lưu Kho (`G4`) & Chuyển Kho Có Thu Phí (`G1`) (`FE-B` + `FE-A`)

```mermaid
flowchart LR
    A["Customer /storage-pass<br/>Xem Inventory KHÔNG cần nhập PIN (G4)"] --> B["Thêm / sửa / xóa đồ lưu kho<br/>(badge unverified)"]
    B --> C["Staff / Manager xác minh thực tế<br/>sau Inspection completed → verified"]
    A --> D["Customer yêu cầu Chuyển kho<br/>Xem báo giá feeLines tách dòng (G1)"]
    D --> E["Khách chấp thuận phí<br/>(customerAcceptedAt)"]
    E --> F["Manager CƠ SỞ NGUỒN duyệt 1 phía<br/>/manager-transfer-requests (FE-A)"]
```

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-09** | `FE-B` | Customer (`/storage-pass`) | Truy cập phần **Inventory (Hàng lưu kho)** khi **chưa** nhập mã PIN mở khóa ô kho. | Xem và quản lý được danh sách đồ ngay lập tức, **không** bị bắt nhập PIN (tránh tạo log `access_events` giả làm nhiễu biểu đồ G7). |
| **TC-10** | `FE-B` | Customer (`/storage-pass`) → Staff/Manager | Thêm/sửa/xóa món đồ (không bị giới hạn quota theo loại kho), xem lịch sử `items/history`; đăng nhập Staff/Manager kiểm tra nút **Xác minh thực tế**. | Món mới mang badge `unverified`; xem lịch sử thay đổi đầy đủ; nút **Xác minh thực tế** chỉ khả dụng khi đã có `Inspection completed` → chuyển badge `verified`. |
| **TC-11** | `FE-B` | Customer (`/my-units`) | Khởi tạo yêu cầu chuyển kho (cùng cơ sở hoặc liên cơ sở): xem bảng báo giá tách dòng (`feeLines`: phí xử lý chuyển cơ sở + phí vệ sinh kho cũ + chênh lệch thuê/cọc), gửi yêu cầu và bấm chấp thuận phí (`accept-fees`). | Hiển thị từng dòng phí tách bạch khớp rule của Operations; nếu thiếu fee rule hiển thị lỗi `422` thân thiện; sau khi chấp thuận ghi nhận `customerAcceptedAt`. |
| **TC-12** | `FE-A` | Manager (`/manager-transfer-requests`) | Kiểm tra đơn chuyển kho **chưa** có `customerAcceptedAt`. | Hiển thị đầy đủ snapshot `feeLines`, badge **Chờ khách chấp thuận phí**, nút **Duyệt (Approve)** bị vô hiệu hóa (`disabled`). |
| **TC-13** | `FE-A` | `manager@gmail.com` (nguồn) vs `manager1@gmail.com` (đích) | Mở cùng 1 đơn chuyển kho liên cơ sở (`HCM-TD` → `HN-CG`) đã có `customerAcceptedAt`. | Chỉ Manager **cơ sở nguồn** (`HCM-TD`) thấy nút Duyệt/Từ chối hoạt động; Manager cơ sở đích chỉ xem theo dõi. |
| **TC-14** | `FE-A` | Manager (`/manager-transfer-requests`) | Bấm **Từ chối (Reject)** để trống lý do, sau đó nhập lý do hợp lệ và xác nhận. | Bắt buộc nhập lý do từ chối; xác nhận xong đơn chuyển `rejected`. |

---

### Flow 4 — Chính Sách, Transfer Limits Động, Giá, Phí, Khuyến Mãi & Báo Cáo (`FE-A`)

```mermaid
flowchart LR
    A["Operations /ops-policies<br/>Chỉnh Transfer Limits động & Policy Versions"] --> B["Operations /ops-pricing<br/>PriceRange → FacilityRate → FeeRule (G1)"]
    B --> C["Operations /ops-promotions<br/>Tạo khuyến mãi theo cơ sở/loại kho/số tháng"]
    B --> D["Manager /manager-pricing<br/>Chỉ chỉnh giá trong khung sàn-trần<br/>& xem chỉ đọc FeeRules/Policies"]
    C --> E["Operations /ops-reports<br/>KPI + Breakdown + Export CSV (UTF-8 BOM)"]
```

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-15** | `FE-A` | Operations (`/ops-facilities`) | Xem danh sách cơ sở (`HN-CG`, `HCM-TD`) và mở chi tiết 1 cơ sở. | Tải sạch từ `/v1/operations/facilities` (`200 OK`); **không** có nút thu hồi gán nhân viên (quyền riêng của Admin). |
| **TC-16** | `FE-A` | Operations (`/ops-policies`) | Kiểm tra khối **Dynamic Transfer Limits** (`2/2/7/24`), sửa 1 thông số (vd `maxTransfersPerAgreement`: `2` → `3`), nhập lý do, bấm **Lưu** và F5. | `PUT /v1/operations/policies/transfer-limits` trả `200 OK`; sau F5 giữ đúng giá trị mới + ghi lịch sử `versions`/`auditHistory`; bên Customer & Manager (`/manager-pricing`) cập nhật theo ngay. |
| **TC-17** | `FE-A` | Operations (`/ops-policies`) | Xem danh sách Policy Versions (gồm `unit_return`, `fee_waiver`, `transfer`) và tạo mới 1 phiên bản. | Tạo thành công (`POST /v1/operations/policies`, `content` dạng JSON string hợp lệ). |
| **TC-18** | `FE-A` | Operations (`/ops-pricing`) | Kiểm tra đủ 3 tab: (1) `PriceRange` (8 loại kho, test `min > max`); (2) `FacilityRate` + `bulk-sync`; (3) `FeeRule` (`CROSS_FACILITY_PROCESSING_FEE` + 8 rule `OLD_UNIT_CLEANING_UT_1..8`, `facilityId: null`). | `min > max` bị chặn; cập nhật giá cơ sở và phí chuyển/vệ sinh thành công (`200 OK`, 0 lỗi `403`, lưu đầy đủ lịch sử audit). |
| **TC-19** | `FE-A` | Operations (`/ops-promotions`) | Mở modal tạo khuyến mãi với rules (`facility`, `unit_type`, `minimum_months` `1–12`), tạo mới và bật/tắt trạng thái. | Tạo khuyến mãi thành công, bật/tắt trạng thái cập nhật ngay trên bảng. |
| **TC-20** | `FE-A` | Operations (`/ops-reports`) | Đổi bộ lọc, xem KPI / `facilityPerformance` / `unitTypeBreakdown` / `rentalStatusBreakdown` và bấm **Xuất báo cáo CSV**. | Dữ liệu khớp bộ lọc; file `.csv` mở bằng Excel hiển thị tiếng Việt có dấu hoàn hảo (UTF-8 BOM). |
| **TC-21** | `FE-A` | Manager (`/manager-pricing`) | Tab 1: lưu thử 1 giá **trong khung** sàn–trần và 1 giá **ngoài khung**. Tab 2 & 3: kiểm tra FeeRules & Policies/Transfer Limits. | Trong khung lưu `200 OK`; ngoài khung bị chặn kèm khoảng giá hợp lệ; Tab 2 & 3 hoàn toàn **chỉ đọc**. |

---

### Flow 5 — Phân Ca Đa Cơ Sở, Giờ Cao Điểm (`G7`) & Đổi Ca Ngang 1-1 (`G5`) (`FE-A`)

```mermaid
flowchart LR
    A["PeakAccessHoursPanel (G7)<br/>6 khung 4h: Access vs Counter (Check-in/Out)"] -->|"CTA: Điều chỉnh phân ca"| B["/manager-shifts<br/>(Dùng chung Operations + Manager<br/>+ Bulk Create + Export CSV)"]
    C["Staff A /staff-shifts<br/>Gửi yêu cầu đổi ca 1-1 (G5)"] --> D["Staff B (Đồng nghiệp)<br/>Tab Nhận được: Chấp thuận / Từ chối"]
    D -- "peer_accepted" --> E["Facility Manager<br/>Tab Duyệt đổi ca 1-1 → Tự reload Roster"]
```

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-22** | `FE-A` | Operations (`/manager-shifts`) | Mở trang phân ca, đổi cơ sở trên `FacilitySwitcher` (`HN-CG` ↔ `HCM-TD`), thử tạo ca hàng loạt (bulk) & xuất CSV lịch trực, kiểm tra các tab hiện có. | `FacilitySwitcher` đổi cơ sở mượt; lịch phân ca tải sạch (`200 OK`); xuất CSV lịch trực chuẩn UTF-8 BOM; tab **Duyệt đổi ca 1-1** bị **ẨN** với Operations; **0 lỗi `403`**. |
| **TC-23** | `FE-A` | Operations (`/ops-overview`) & Manager (`/manager-dashboard`, `/manager-shifts`) | Kiểm tra `PeakAccessHoursPanel`: đổi toggle **Ra/vào kho (`Access`)** ↔ **Tại quầy (`Counter`)**, kiểm tra badge múi giờ, bấm CTA **`Điều chỉnh phân ca`** và mở khối thu gọn trên `/manager-shifts`. | Hiển thị biểu đồ cột chồng đủ **6 khung 4h** (`00:00-04:00`..`20:00-24:00`), badge `per_facility` (Ops) / `Asia/Ho_Chi_Minh` (Manager — không dịch theo browser), 4 cột nhân sự thực tế + cảnh báo thiếu ca; bấm CTA đi đúng `/manager-shifts?facilityId=...`. |
| **TC-24** | `FE-A` | Staff (`/staff-shifts`) | Mở `/staff-shifts` (hoặc tab **Ca trực & Đổi ca** trên `/staff-dashboard`). Kiểm tra ca hợp lệ vs ca sát giờ/đã qua. | Hiện badge `My ID: #...`, danh sách ca trực (`200`), ẩn widget lịch thu gọn ở cột phải, khu vực **Yêu cầu đổi ca ngang 1-1** có 2 tab `Nhận được` / `Đã gửi đi`. Ca dưới cutoff 12h/đã qua khóa nút kèm tooltip giải thích. |
| **TC-25** | `FE-A` | Staff A → Staff B → Manager | (1) Staff A tạo yêu cầu đổi ca 1-1 (và thử hủy 1 đơn `pending_peer`); (2) Staff B chấp thuận (`peer_accepted`) / từ chối (`peer_rejected`); (3) Manager vào `/manager-shifts` → tab **Duyệt đổi ca 1-1** duyệt đơn `peer_accepted`. | Chỉ Manager duyệt được đơn `peer_accepted` (không duyệt ngang `pending_peer`); duyệt xong chuyển `manager_approved` và **Shift Roster tự tải lại** với 2 ca đã hoán đổi nhân viên. |

---

### Flow 6 — Gia Hạn, Trả Kho (Check-out), Hoàn Cọc & Xử Lý Quá Hạn (`FE-B` + `FE-A`)

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-26** | `FE-B` | Customer (`/my-units`, `/billing`) | Kiểm tra hợp đồng quá hạn mẫu (`AGR-HCM-OVERDUE-01` ô `A-101`): xem banner cảnh báo đỏ, kiểm tra trạng thái mã PIN, thử bấm **Xuất CSV lịch sử hóa đơn** và thanh toán gia hạn/hóa đơn nợ. | Banner đỏ hiển thị rõ số tiền quá hạn; **mã PIN bị tạm khóa** cho tới khi thanh toán xong; xuất CSV hóa đơn UTF-8 BOM thành công; thanh toán xong tự gia hạn và mở lại PIN. |
| **TC-27** | `FE-B` + `FE-A` | Customer (`/my-units`) → Staff (`/staff-move-outs`) → Manager (`/manager-expiring-contracts`, `/manager-charge-proposals`, `/manager-refund-approvals`, `/manager-agreements`, `/manager-delinquent-cases`) | Khách gửi yêu cầu trả kho → Staff kiểm tra trả kho & đề xuất phụ phí hư hỏng/vệ sinh (nếu có) → Manager duyệt đề xuất phí, duyệt hoàn cọc kèm ảnh chuyển khoản và thử xuất CSV danh sách hợp đồng tại `/manager-agreements`. | Ô kho chuyển trạng thái sạch (`cleaning` → `available`), hoàn cọc/thu nợ cọc âm được đối soát chính xác, tách biệt hoàn toàn với luồng Compensation Claims; xuất CSV hợp đồng đầy đủ tiếng Việt. |

---

### Flow 7 — Support Ticket & Bồi Thường Hàng Hóa 5 Role (`G3` — Phương Án A) (`FE-B` + `FE-A`)

```mermaid
flowchart LR
    C["Customer /compensation-claims (FE-B)<br/>Tạo đơn (unverified / claim_only)<br/>& phản hồi đồng thuận cấn trừ"] --> S["Staff /staff-dashboard (FE-B)<br/>Lập biên bản hiện trường + chứng cứ<br/>(KHÔNG định giá)"]
    S --> M["Manager /manager-compensation-claims (FE-A)<br/>Đánh giá thủ công (KHÔNG duyệt cuối)"]
    M --> O["Operations /ops-compensation-claims (FE-A)<br/>Duyệt cuối / Từ chối / Trả lại<br/>& Ghi nhận chi trả kèm UNC"]
    O -.-> A["Admin /admin-compensation-claims (FE-A)<br/>Kiểm toán CHỈ ĐỌC 4 khoản tiền + Audit Trail"]
```

> ⚠️ **2 quy tắc cứng bắt buộc kiểm tra khi review Flow 7:**
> 1. **G3-POLICY-01:** Tuyệt đối **không** tự cộng/áp trần/tính công thức tiền bồi thường; luôn hiển thị tách bạch 4 khoản tiền (`1. Yêu cầu`, `2. Đánh giá`, `3. Cấn trừ`, `4. Chi thực tế`).
> 2. **G3-LEGAL-01:** Nội dung pháp lý **Điều 6** trong `/manager-agreements/:id` giữ nguyên 100%.

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-28** | `FE-B` | Customer (`/compensation-claims`, `/support`) | Tạo đơn bồi thường chọn cả món `unverified` + thêm món `claim_only`, nhập `requestedAmount` thủ công tùy chọn, bổ sung chứng cứ và thử rút đơn (`withdraw`) trên 1 đơn nháp khác. | Tạo đơn thành công, không chặn món `unverified`; màn chi tiết hiển thị 4 khoản tiền tách bạch. |
| **TC-29** | `FE-B` | Staff (`/staff-dashboard`) | Mở panel bồi thường (`StaffCompensationClaimsPanel`), lập biên bản hiện trường và upload chứng cứ ảnh. | Ghi nhận biên bản thành công; **không** có ô nhập/định giá tiền bồi thường ở vai trò Staff. |
| **TC-30** | `FE-A` | Manager (`/manager-compensation-claims`) | Mở chi tiết hồ sơ, kiểm tra cảnh báo `hasUnverifiedItems` & `storedItemsSnapshotJson`, upload chứng cứ, nhập thủ công `assessedAmount` + `offsetProposedAmount` và gửi đánh giá. | Trang tách biệt hoàn toàn khỏi `Refund Approvals`; **không** có nút Duyệt cuối hay Chi trả; FE không auto-cap số tiền; gửi thành công lên Operations. |
| **TC-31** | `FE-B` + `FE-A` | Operations (`/ops-compensation-claims`) ↔ Customer (`/compensation-claims`) | (a) Khi hồ sơ đang `pending_customer_consent`: kiểm tra nút Duyệt cuối bên Operations; (b) Khách vào phản hồi đồng ý/từ chối cấn trừ (`offset-consent`); (c) Operations thử Trả lại / Từ chối / Duyệt cuối. | (a) Nút Duyệt cuối bị **chặn** kèm cảnh báo rõ; (b) Khách đồng thuận xong thì Operations mở khóa duyệt cuối; (c) Trả lại/Từ chối/Duyệt cuối cập nhật đúng trạng thái & `auditTrail`. |
| **TC-32** | `FE-A` | Operations (`/ops-compensation-claims`) | Ghi nhận chi trả trên hồ sơ `approved`: (a) chưa có ảnh UNC; (b) chi đợt 1 (`partially_settled`); (c) chi đợt 2 (`settled`); (d) cấn trừ 100% (`0đ`). | Bắt buộc upload ảnh UNC khi chi tiền; cộng dồn tiến độ ở thẻ tiền số 4; cho phép `0đ` khi cấn trừ 100%; bên `/manager-refund-approvals` **không** sinh dòng mới. |
| **TC-33** | `FE-A` | Admin (`/admin-compensation-claims`) & Manager (`/manager-agreements/:id`) | (a) Admin mở `/admin-compensation-claims`; (b) Manager mở Điều 6 ở chi tiết hợp đồng. | (a) Hiện badge **`CHỈ ĐỌC (READ-ONLY)`**, đủ 4 cột/thẻ tiền & `auditTrail`, **0 nút ghi/duyệt/chi**. (b) Điều 6 nguyên vẹn (`G3-LEGAL-01`). |

---

### Flow 8 — Admin IAM, Route Guards, SignalR, Trợ Lý AI, i18n & Resilience (`FE-A` + `FE-B`)

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-34** | `FE-A` | 5 Role (đăng nhập lần lượt) | Kiểm tra redirect mặc định, thanh điều hướng 3 console (`SYS-ADMIN` 3 mục / `SYS-OPS` 8 mục / `FACILITY`), và thử gõ URL chéo vai trò + test đổi phiên `operations` (`HN-CG`) → `manager` (`HCM-TD`). | Đúng trang đích từng role, **0 lỗi `403`**, không nháy cảnh báo sai cơ sở khi chuyển từ Operations sang Manager, route chéo bị `RequireAuth` chặn tại client. |
| **TC-35** | `FE-A` | Admin (`/admin-users`, `/admin-audit-log`) | Tạo user mới role `Business Operations Manager` (kiểm tra ẩn `InitialFacilityId` và rule mật khẩu `>= 6` ký tự), gán cơ sở Staff/Manager, xem cả 2 tab Audit Logs & Login Histories và bấm **Xuất CSV Audit Logs**. | Tạo/cập nhật user 5 role hoạt động chuẩn; Audit Logs và Login Histories tải đủ (`200 OK`); file CSV Audit Logs mở chuẩn UTF-8 BOM. |
| **TC-36** | `FE-B` | Cả 5 Role (`Header` / `AdminTopbar` → `/notifications`) | Trigger 1 sự kiện nghiệp vụ (vd đổi chính sách, duyệt transfer, gửi ticket khẩn) → quan sát chuông `NotificationBell` (SignalR), bấm đánh dấu đã đọc (`read` / `read-all`), bấm deep-link và F5 trang. | Chuông cập nhật unread badge realtime không cần F5; đánh dấu đã đọc bền vững sau F5; bấm thông báo dẫn đúng route theo role. |
| **TC-37** | `FE-A` | Guest / Customer (`/` trên Desktop `1440x900` & Mobile `390x844`, Light & Night Shift) | Kiểm tra nút **`Trợ lý AI`** góc phải dưới, mở khung chat, kiểm tra dynamic `assistantName`, thông báo daily quota, gõ tiếng Việt Telex/VNI (`isComposing`), nhấn `Escape`, thử Reset 2 bước và test khi tắt BE. | Giao diện phẳng chuẩn Bastion Monolith (`#18181B`, khiên hình học); ẩn launcher khi mở (**0 đè trên Mobile `390x844`**); `Escape` đóng & trả focus chuẩn; IME tiếng Việt không gửi sớm; lỗi mạng có nút **`Thử lại` / `Sửa lại` / `Gửi yêu cầu hỗ trợ`**. Không hiện trên các route quản trị (`/admin*`, `/ops*`, `/manager-*`, `/staff-*`). |
| **TC-38** | `FE-A` + `FE-B` | Mọi Role (Chuyển đổi `VI` ↔ `EN` & Light ↔ Night Shift) | Chuyển ngôn ngữ `VI` ↔ `EN` trên các màn hình chính (Home, Units, Billing, Manager Dashboard, Ops Pricing) và bật chế độ **Night Shift (Dark Mode)**. | Toàn bộ nhãn dịch đầy đủ từ `vi.json`/`en.json` không lộ key thô hay `{{var}}` chưa nội suy; độ tương phản chữ/nền ở Dark Mode đạt chuẩn đọc rõ. |
| **TC-39** | `FE-A` + `FE-B` | Guest / Customer (`/profile`, `/checkout`, `/compensation-claims`) | Nhập sai định dạng CCCD (không đủ 12 số), SĐT sai đầu số, số tiền âm/không hợp lệ, hoặc upload file sai định dạng/quá dung lượng. | Shared validators chặn ngay trên form với thông báo lỗi rõ ràng song ngữ, không gửi request rác lên BE. |
| **TC-40** | `FE-A` + `FE-B` | Mọi Role (`/duong-dan-khong-ton-tai`, tắt mạng trình duyệt) | (a) Truy cập 1 URL không tồn tại; (b) Bật chế độ Offline trong DevTools Network. | (a) Hiển thị trang **404 NotFoundPage** song ngữ có nút quay về đúng trang chủ theo role; (b) `NetworkStatusBanner` hiện cảnh báo mất kết nối và tự ẩn khi online trở lại. |

---

## 4. Bản Đồ Kiểm Thử Tự Động & CI/CD (`FE/tests/` & `.github/workflows/fe-ci.yml`)

Chạy trong thư mục `FE/`:

| Loại kiểm thử | Lệnh chạy | Tệp kiểm thử | Phạm vi bao phủ |
| :--- | :--- | :--- | :--- |
| **Lint (Oxlint)** | `npm run lint` | `.oxlintrc.json` | Kiểm tra lỗi cú pháp, biến thừa, hooks và quy chuẩn code toàn dự án. |
| **Production Build** | `npm run build` | `vite.config.js` | Đảm bảo bundle Vite 8 build sạch không lỗi import/syntax. |
| **Unit Tests (All)** | `npm run test:unit` | `tests/unit/roles.test.mjs`<br/>`tests/unit/apiResponse.test.mjs`<br/>`tests/unit/guardrails.test.mjs`<br/>`tests/unit/i18n.test.mjs`<br/>`tests/unit/notificationConstants.test.mjs`<br/>`tests/unit/shiftTimeUtils.test.mjs`<br/>`tests/unit/validationAndExport.test.mjs` | RBAC 5 role & default routes; chuẩn hóa API response; guardrails `G3-POLICY-01` & `G3-LEGAL-01`; parity 100% giữa `vi.json`/`en.json` & interpolation; hằng số thông báo; tính giờ/cutoff ca trực; validators CCCD/SĐT/tiền/file & CSV UTF-8 BOM. |
| **E2E Flows 1–8** | `npm run test:e2e` | `tests/e2e/flows_1_to_8.e2e.mjs` | Kiểm thử luồng end-to-end xuyên suốt 5 vai trò trên trình duyệt Playwright. |
| **E2E Dark Contrast** | `npm run test:e2e:contrast` | `tests/e2e/dark_contrast_audit.e2e.mjs` | Kiểm toán độ tương phản màu sắc ở chế độ Night Shift (Dark Mode). |
| **E2E Stored Items** | `npm run test:e2e:items` | `tests/e2e/stored_items_crud.e2e.mjs` | Kiểm thử CRUD hàng lưu kho không cần PIN (`G4`) và lịch sử thay đổi. |
| **E2E Bulk Shifts** | `npm run test:e2e:shifts` | `tests/e2e/manager_shifts_bulk.e2e.mjs` | Kiểm thử tạo ca hàng loạt và phân ca đa cơ sở trên `/manager-shifts`. |
| **E2E Billing & 404** | `npm run test:e2e:billing` | `tests/e2e/billing_and_404.e2e.mjs` | Kiểm thử trang Billing, CSV export và trang 404 song ngữ. |

---

## 5. Kịch Bản Demo Nhanh 15 Phút Cho Reviewer (Đi Trọn 5 Vai Trò)

1. **`admin@gmail.com` / `1` *(2 phút)*:**  
   Mở `/admin-users` (tạo thử user `Business Operations Manager` mật khẩu `>= 6` ký tự) → `/admin-audit-log` (2 tab + xuất CSV) → `/admin-compensation-claims` (`CHỈ ĐỌC`) → thử gõ `/ops-overview` & `/manager-shifts` (bị `RequireAuth` chặn sạch, **0 lỗi `403`**).
2. **`operations@gmail.com` / `1` *(4 phút)*:**  
   Mở `/ops-overview` (KPI + `PeakAccessHoursPanel` 6 khung 4h) → `/ops-policies` (chỉnh Transfer Limits động `2/2/7/24`) → `/ops-pricing` (3 tab + phí chuyển/vệ sinh `facilityId: null`) → `/ops-reports` (tải CSV mở Excel tiếng Việt) → `/manager-shifts` (đổi `HN-CG`/`HCM-TD`, ẩn tab duyệt đổi ca) → `/ops-compensation-claims` (duyệt cuối & chi trả UNC).
3. **`manager@gmail.com` / `1` *(3 phút)*:**  
   Mở `/manager-dashboard` (`HCM-TD` + Peak Hours + CTA `Điều chỉnh phân ca`) → `/manager-pricing` (sửa giá trong khung + 2 tab chỉ đọc) → `/manager-transfer-requests` (duyệt 1 phía sau `customerAcceptedAt`) → `/manager-shifts` (2 tab Roster & Duyệt đổi ca 1-1) → `/manager-compensation-claims` (đánh giá thủ công, tách riêng `Refunds`) → kiểm tra **Điều 6** ở `/manager-agreements/:id`.
4. **`staff@gmail.com` / `1` *(2 phút)*:**  
   Mở `/staff-dashboard` (Check-in QR, xác minh `stored_items`, lập biên bản hiện trường Claim không định giá) → `/staff-shifts` (tab `Ca trực & Đổi ca`, tạo/nhận lời mời đổi ca 1-1) → thử gõ `/walk-in` (tự redirect về `/staff-dashboard`).
5. **`customer@gmail.com` / `1` *(4 phút)*:**  
   Mở `/` (test Trợ lý AI Desktop & Mobile `390x844` + `Escape` + đổi `VI`/`EN` & Night Shift) → `/units` & `/checkout` (cảnh báo ca trực `G6`) → `/storage-pass` (xem Inventory **không** bắt nhập PIN `G4`) → `/my-units` & `/billing` (HĐ quá hạn `A-101`, xuất CSV hóa đơn, báo giá phí chuyển kho `G1`) → `/compensation-claims` (tạo đơn + đồng thuận cấn trừ `G3`) → `/notifications` (SignalR + F5).

---

## 6. Tiêu Chí Nghiệm Thu Tổng Thể (Definition of Done)

- [ ] **0 lỗi HTTP `403`** bất thường và **0 lỗi JS runtime** trên DevTools Console/Network xuyên suốt 5 vai trò.
- [ ] `npm run lint`, `npm run test:unit` và `npm run build` đều **PASS 100%** (khớp GitHub Actions `fe-ci.yml`).
- [ ] Đảm bảo đủ 2 quy tắc bất biến của Flow 7: **`G3-POLICY-01`** (không auto-tính/auto-cap, luôn tách 4 khoản tiền) và **`G3-LEGAL-01`** (Điều 6 hợp đồng nguyên vẹn 100%).
- [ ] Toàn bộ 40 Test Case (`TC-01` → `TC-40`) và 5 bộ Playwright E2E đạt yêu cầu trước khi bàn giao/demo.
