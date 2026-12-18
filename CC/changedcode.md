# Nhật Ký Thay Đổi Code Frontend (`FE-B` — Roadmap Integration)

> Tài liệu ghi lại chi tiết các file đã thêm/sửa khi triển khai theo [FE_MASTER_INTEGRATION_ROADMAP.md](../../SelfStorageSystem-BE/docs/FE_MASTER_INTEGRATION_ROADMAP.md) để tiện theo dõi, review và sử dụng lại sau này.

---

## Wave 1 (Bước 1): Notification Core (`FE-B`)

### 1. Constants & API Client
- **`FE/src/constants/notificationConstants.js` *(mới)*:**
  - Khai báo `NOTIFICATION_ENDPOINTS` (`/v1/notifications`, `unread-count`, `read`, `read-all`) và `NOTIFICATION_PAGINATION` (`DEFAULT_PAGE_SIZE = 20`, `BELL_PREVIEW_SIZE = 8`).
  - Mapping các `templateCode` (Flow 1–7 + `urgent_check_in_assistance_facility`) sang category, icon, màu badge qua `getNotificationMeta(templateCode)`.
  - Hàm `resolveNotificationTarget(item, userRoles)` ánh xạ deep-link điều hướng theo role khi click vào thông báo.
  - Hàm `formatRelativeTime(value, lang)` format thời gian tương đối (`Intl.RelativeTimeFormat`).
- **`FE/src/services/api/notificationApi.js` *(mới)*:**
  - Cung cấp 4 method: `getNotifications({ pageNumber, pageSize, unreadOnly, templateCode })`, `getUnreadCount()`, `markAsRead(id)`, `markAllAsRead()`.

### 2. Context & UI Components
- **`FE/src/context/NotificationContext.jsx` *(mới)*:**
  - Tự động tải `getUnreadCount()` + trang đầu Inbox khi `user` đăng nhập.
  - Lắng nghe SignalR `NotificationReceived` / `ReceiveNotification` từ `SignalRContext` để gọi `refreshInbox()` đồng bộ ID thật từ DB.
  - Hỗ trợ `markAsRead` (optimistic update + rollback nếu lỗi) và `markAllAsRead`.
- **`FE/src/components/NotificationBell.jsx` *(mới)*:**
  - Nút chuông + badge số lượng chưa đọc (`99+` nếu `> 99`), dropdown tối đa 8 thông báo mới nhất, đóng khi click ngoài hoặc bấm `Escape`, highlight tag ngày áp dụng (`validFrom`) cho `price_rate_updated`/`fee_rule_updated` và tag chuyển cơ sở.
- **`FE/src/pages/NotificationsPage.jsx` *(mới)*:**
  - Trang Inbox đầy đủ tại `/notifications`: lọc theo danh mục (`payment`, `transfer`, `pricing`, `support`, `rental`, `overdue`), lọc chỉ chưa đọc, đánh dấu đọc tất cả, phân trang và điều hướng deep-link khi click.

### 3. Tích hợp vào App & Topbar
- **`FE/src/App.jsx`:** Bọc `<NotificationProvider>` bên trong `<SignalRProvider>`.
- **`FE/src/components/Header.jsx`:** Gắn `{user && <NotificationBell />}` cạnh `LanguageSwitcher` (phủ Customer + Staff).
- **`FE/src/components/AdminTopbar.jsx`:** Gắn `<NotificationBell />` cạnh `LanguageSwitcher` (phủ Manager + Admin/Operations).
- **`FE/src/routes/AppRoutes.jsx`:** Đăng ký lazy route `/notifications` trong nhóm `<RequireAuth />` cho mọi vai trò đã đăng nhập.

---

## Wave 2 (Bước 2): G1 Customer Transfer Fee & G4 Stored Items

### 1. Tầng API Client

#### `FE/src/services/api/rentalApi.js` & `FE/src/api/customerRentalService.js`
- **Thêm `acceptTransferFees(transferId, accepted = true)`:**
  - Gọi `POST /v1/rentals/transfers/${transferId}/accept-fees` với body `{ accepted }`.
  - Dùng khi khách hàng chưa tích đồng ý báo giá lúc tạo yêu cầu (`acceptFeeQuote: false`), hoặc cần xác nhận mức phí sau khi tạo đơn chuyển kho.
- **Thêm `getStoredItemHistory(agreementId, itemId)`:**
  - Gọi `GET /v1/rentals/${agreementId}/items/history` (tùy chọn query `itemId`).
  - Trả về mảng lịch sử bất biến (`CREATE`, `UPDATE`, `DELETE`, `VERIFY`) cho hợp đồng của khách hàng.

#### `FE/src/services/api/staffRentalApi.js`
- **Thêm `getAgreementStoredItems(agreementId)`:**
  - Gọi `GET /staff/agreements/${agreementId}/items`.
- **Thêm `getAgreementStoredItemHistory(agreementId, itemId)`:**
  - Gọi `GET /staff/agreements/${agreementId}/items/history` (tùy chọn query `itemId`).
- **Thêm `verifyStoredItem(agreementId, itemId, payload = {})`:**
  - Gọi `POST /staff/agreements/${agreementId}/items/${itemId}/verify` với `{ inspectionId?, verificationNote? }`.
  - Lưu ý: `apiClient` đã cấu hình sẵn prefix `/api` trong `baseURL`, nên đường dẫn tương đối bắt đầu từ `/staff/...` khớp với `StaffController` (`[Route("api/staff")]`) bên BE.

---

### 2. G1 — Luồng Báo Giá & Đồng Thuận Phí Chuyển Kho (Customer)

#### `FE/src/components/UnitTransferRequest.jsx`
- **Báo giá tách dòng ở màn Preview (`transfer/preview`):**
  - Thêm helper `getDisplayFeeLines(source)` để render từ `feeLines[]` (hoặc fallback sang `diffRentAmount`, `diffDepositAmount`, `processingFee`, `cleaningFee`, `shippingFee`).
  - Hiển thị badge `"Đã bao gồm vệ sinh cơ bản trong hợp đồng (0 đ)"` khi `cleaningFeePolicyStatus === "included_in_contract"`.
  - Hiển thị ghi chú rõ phí vận chuyển là `0 đ` (khách tự vận chuyển).
  - Thêm helper `mapTransferError(err, fallback)` để giải thích rõ các lỗi `422` từ BE (`TransferProcessingFeeNotConfigured`, `CleaningPolicyNotConfigured`, `CleaningFeeNotConfigured`, `TargetFacilityRateNotFound`, lỗi nợ quá hạn).
- **Đồng thuận báo giá & State Machine kết quả (`result`):**
  - Thêm state `acceptFeeQuote` (mặc định `true`) với checkbox trước nút gửi yêu cầu; có thể bỏ chọn để gửi nháp (`acceptFeeQuote: false`) rồi xác nhận sau.
  - Phân tách 3 trạng thái sau khi tạo yêu cầu:
    1. `status === "pending"` và `totalAmount > 0 && !result.customerAcceptedAt`: hiện khối **"Cần khách hàng chấp thuận mức phí chuyển kho"** kèm bảng phí tách dòng và nút **"Chấp thuận báo giá"** gọi `rentalService.acceptTransferFees(result.id, true)`.
    2. `status === "pending"` và đã chấp thuận phí (hoặc đơn miễn phí `0 đ`): hiện trạng thái chờ **Quản lý cơ sở nguồn** phê duyệt & gán ô kho mới (chưa hiện nút thanh toán VietQR/PayOS).
    3. `status === "pending_payment"`: hiển thị VietQR / nút **Thanh toán qua PayOS** và thời gian giữ chỗ `holdUntil` (nếu có).

---

### 3. G4 — Khai Báo Hàng Lưu Kho, Lịch Sử, Snapshot & Xác Minh Thực Tế

#### `FE/src/pages/CustomerStoragePass.jsx`
- **Sửa bug UX nhập PIN khi xem danh mục đồ:**
  - Tách khối `Inventory (storedItems)` ra khỏi điều kiện `{isUnitUnlocked ? ...}`, chuyển sang hiển thị trực tiếp theo `selectedRentalId`.
  - Khách hàng có thể xem, thêm, sửa, xóa đồ và xem lịch sử ngay trên trang mà không vô tình kích hoạt `POST .../unlock` (tránh ghi nhầm lượt mở cửa vào `access_events`). Nút mở khóa ô kho bằng PIN vẫn giữ nguyên cho thao tác mở cửa thực tế.
- **Trạng thái xác minh & CRUD:**
  - Thêm cột **Xác minh** hiển thị badge `Đã xác minh bởi {verifiedByName} • {verifiedAt}` (kèm `verificationNote` nếu có) hoặc `Khách tự khai • Chưa xác minh`.
  - Thêm nút **Sửa** mở modal cập nhật vật phẩm (`handleUpdateStoredItem` từ `useAccessControl`), có cảnh báo nếu món đang `verified` thì sau khi lưu sẽ quay về `Chưa xác minh`.
  - Thêm nút **Lịch sử khai báo** mở modal timeline gọi `customerRentalService.getStoredItemHistory(selectedRentalId)`.

#### `FE/src/components/SupportTicketDetail.jsx`
- **Hiển thị Snapshot hàng lưu kho trong chi tiết ticket:**
  - Khi `ticket.storedItemsSnapshot` khác `null`, render khối read-only **"Danh mục tài sản tại thời điểm gửi yêu cầu"** kèm `capturedAt`, `totalItemsCount`, `totalEstimatedValue`, và danh sách từng món (`itemName`, `quantity`, trạng thái `Đã xác minh` / `Chưa xác minh` tại thời điểm tạo ticket).

#### `FE/src/components/StaffAgreementStoredItemsModal.jsx` *(file mới — dùng chung cho Staff & Manager)*
- Modal 2 tab: **Hàng lưu kho** và **Lịch sử khai báo** cho một `agreementId`.
- Cho phép Staff / Facility Manager bấm **"Xác minh món này"** / **"Xác minh lại"**, nhập tùy chọn `inspectionId` và `verificationNote` (tối đa 500 ký tự) để gọi `staffRentalApi.verifyStoredItem(...)`.
- Xử lý rõ lỗi `409 StoredItem.PhysicalInspectionRequired` (nhắc hoàn tất biên bản kiểm tra thực tế trước khi xác minh) và `403 Staff.NotAssignedToFacility`.

#### `FE/src/components/StaffMoveOutTab.jsx`
- Thêm nút **"Hàng lưu kho & Xác minh"** trên mỗi thẻ đơn trả kho để mở `StaffAgreementStoredItemsModal` theo `item.agreementId` và `item.agreementNo`.

#### `FE/src/pages/ManagerAgreementDetailPage.jsx`
- Cập nhật bảng `storedItems` trong chi tiết hợp đồng Manager để hiển thị thêm cột **Xác minh thực tế** (`verificationStatus`, `verifiedByName`, `verifiedAt`, `verificationNote`).
- Thêm nút **"Xem lịch sử & Xác minh"** mở `StaffAgreementStoredItemsModal` và tự gọi `loadDetail()` sau khi xác minh thành công.
- *Lưu ý:* Không chỉnh sửa nội dung Điều 6 (lines 675–694) theo quy ước của roadmap.

---

### 4. Kiểm tra build
- Chạy `npm --prefix SelfstorageSystem-FE\FE run build` (Vite v8.3.0): build thành công (`2795 modules transformed`, `built in 1.42s`, không có lỗi).

---

## Wave 3 (Bước 3): G6 — Check-in Shift Coverage & Hỗ Trợ Khẩn (`FE-B`)

### 1. API Client
- **`FE/src/services/api/catalogApi.js`:** Thêm `getFacilityShiftCoverage(facilityId, date)` gọi `GET /v1/facilities/${facilityId}/shift-coverage`.
- **`FE/src/api/customerSupportService.js`:** Thêm `requestUrgentCheckInAssistance(payload)` gọi `POST /customer/support-tickets/urgent-check-in`.

### 2. Component dùng chung & Tích hợp
- **`FE/src/components/ShiftCoverageNotice.jsx` *(mới)*:**
  - `mode="quote"`: hiện banner vàng khi `hasAssignedShiftOnDate === false`, hoặc danh sách khung giờ trực dự kiến `shiftsOnDate` khi `hasAssignedShiftOnDate === true`.
  - `mode="checkin"`: hiện 2 badge tách bạch (*Lịch trực ngày nhận kho* vs *Hiện có Staff trực*), nút **"Yêu cầu hỗ trợ check-in khẩn"** khi `eligibleForUrgentCheckIn && !hasActiveStaffOnShiftNow`, modal nhập `contactPhone`/`note`, xử lý lỗi `429` (cooldown/quota/already open) & `409` (`StaffCurrentlyOnShift`).
- **Tích hợp vào màn Customer:** `CustomerStorageDetail.jsx` (`mode="quote"`), `CustomerReservationDetail.jsx` (`mode="checkin"`), `CustomerAccessControl.jsx` (`mode="checkin"`), `CustomerStoragePass.jsx` (`mode="checkin"`). Không thêm nút tự check-in hay mở PIN trước check-in.
- **Highlight `[URGENT CHECK-IN]` / `priority === "urgent"`:** Hiển thị badge đỏ **KHẨN • CHECK-IN** trong `ManagerTicketsPage.jsx` và `StaffDashboard.jsx`.

---

## Wave 4 (Bước 4): G3 — Compensation Claim (`FE-B`, Phương án A)

### 1. Shared API Client
- **`FE/src/api/compensationClaimService.js` *(mới — dùng chung cho cả `FE-A` và `FE-B`)*:**
  - Tái sử dụng `mediaService.uploadMultiple` qua helper `uploadClaimEvidenceFiles(files, documentType)`.
  - Đủ 5 nhóm API: Customer (`createClaim`, `getMyClaims`, `getMyClaimDetail`, `addCustomerEvidence`, `respondOffsetConsent`, `withdrawClaim`), Staff (`getStaffClaims`, `getStaffClaimDetail`, `recordIncidentReport`, `addStaffEvidence`), Manager, Operations và Admin Audit.

### 2. Giao diện Customer & Staff
- **`FE/src/pages/CustomerCompensationClaims.jsx` *(mới, route `/compensation-claims`)*:**
  - Form gửi đơn hỗ trợ chọn món `unverified` từ `stored_items` + thêm món chưa khai báo (`storedItemId: null`), ô `requestedAmount` nhập tay tùy chọn (không tự cộng/áp trần), upload chứng cứ.
  - Chi tiết hồ sơ hiển thị **4 khoản tiền tách bạch** (`requestedAmount`, `assessedAmount`, `offsetAmount`/`offsetProposedAmount`, `cashPayoutAmount`), banner/modal đồng thuận cấn trừ (`offset-consent`), bổ sung chứng cứ, nút rút đơn (`withdraw`), và thông tin chứng từ chi trả.
- **`FE/src/components/StaffCompensationClaimsPanel.jsx` *(mới, tích hợp vào tab mới của `StaffDashboard.jsx`)*:**
  - Lọc danh sách hồ sơ theo trạng thái và lập/cập nhật biên bản hiện trường + upload chứng cứ (không có form định giá).
- **`FE/src/pages/CustomerSupport.jsx` & `FE/src/routes/AppRoutes.jsx`:** Thêm nút điều hướng sang `/compensation-claims` và đăng ký route cho `CUSTOMER_ROLES`.

---

### Kiểm tra build cuối cùng (Wave 1 + 2 + 3 + 4)
- Chạy `npm --prefix SelfstorageSystem-FE\FE run build` (Vite v8.3.0): build thành công, không có lỗi.

---

## Rà Soát & Hoàn Thiện Flow 1 → Flow 8 (`SYSTEM_FLOW_AND_TEST_CASES.md`)

- **Flow 1 (`CustomerPaymentCheckout.jsx`, `CustomerStorageDetail.jsx`):**
  - Gắn `<ShiftCoverageNotice mode="quote" />` vào màn `/checkout` dưới thanh giữ chỗ 15 phút (`TC-02`).
  - Sửa format ngày `resolvedStartDate` trên `/storage-detail` theo ngày local `YYYY-MM-DD` (tránh lùi 1 ngày ở `UTC+7`).
- **Flow 2 (`ManagerTicketsPage.jsx`, `StaffDashboard.jsx`):**
  - Đẩy ticket/task `[URGENT CHECK-IN]` / `priority === "urgent"` lên đầu danh sách và highlight viền/nền đỏ (`TC-07`).
- **Flow 7 (`CustomerCompensationClaims.jsx`):**
  - Bổ sung danh sách hiển thị `selectedClaim.evidences` kèm link mở chứng cứ (`TC-28`).
- **Flow 8 (`notificationConstants.js`):**
  - Bổ sung deep-link cho `policy_version_published_customer` (`/units`) và `policy_version_published_internal` (`/manager-pricing` hoặc `/ops-policies`) (`TC-36`).
- **Xác minh E2E (API + Playwright Edge UI):** `21/21 PASSED` (`0` page runtime error, `0` lỗi `403` từ BE).

---

## Kiểm Toán Toàn Diện UI/UX & Logic Nghiệp Vụ (Flows 1–8)

1. **Sửa lỗi lệch múi giờ +7h ca trực & Stale `initialCoverage` (`FE/src/components/ShiftCoverageNotice.jsx`):**
   - Trích trực tiếp giờ mặt đồng hồ `HH:mm` từ chuỗi ISO `startsAt` / `endsAt` thay vì ép `timeZone: "Asia/Ho_Chi_Minh"` lần thứ hai (`Afternoon Shift` hiển thị đúng `14:00 – 22:00` thay vì `21:00 – 05:00`).
   - Kiểm tra `initialCoverage.date === date` để khi khách đổi ngày trên `/storage-detail` luôn fetch đúng dữ liệu ca trực của ngày mới.
   - Bổ sung song ngữ 100% (`VIE` / `ENG`), phím `Escape` đóng modal Urgent Check-in và đầy đủ class Night Shift `.dark`.
2. **Sửa lỗi phân quyền Deep-Link Thông báo 5 Vai trò (`FE/src/constants/notificationConstants.js` & `FE/src/pages/NotificationsPage.jsx`):**
   - Tách riêng `OPERATIONS_ROLES`, `MANAGER_ROLES`, `STAFF_ROLES`, `ADMIN_ROLES`, `CUSTOMER_ROLES` trong `resolveNotificationTarget` để không bao giờ điều hướng `facility_staff` vào `/ops-policies` hay `system_administrator` vào `/manager-*` (gây chặn bởi `RequireAuth`).
   - Bổ sung deep-link cho thông báo bồi thường (`compensation` / `claim`) cho đủ 5 vai trò.
   - Đồng bộ realtime danh sách trên trang `/notifications` khi nhận sự kiện SignalR mới từ `NotificationContext` (không cần F5) và hỗ trợ nhãn danh mục song ngữ `VIE`/`ENG`.
3. **Tự động cập nhật trạng thái duyệt đổi ô kho (`FE/src/components/UnitTransferRequest.jsx`):**
   - Mở rộng cơ chế polling cho cả trạng thái `pending` (chu kỳ `5000ms` bên cạnh `3000ms` của `pending_payment`) để khách hàng thấy ngay khi Quản lý duyệt hoặc từ chối mà không cần F5.
4. **Định dạng lịch sử kiểm toán dễ đọc & Đồng bộ Night Shift Dark Mode:**
   - **`FE/src/components/StaffAgreementStoredItemsModal.jsx` & `FE/src/pages/CustomerStoragePass.jsx`:** Bổ sung `formatStoredItemAuditJson` chuyển chuỗi JSON thô `oldValuesJson`/`newValuesJson` thành bản tóm tắt dễ đọc (`Tên · SL · Phân loại · Trạng thái · Ghi chú`), bổ sung phím `Escape` đóng modal và hệ màu `.dark` chuẩn `.impeccable/design.json`.
   - **`FE/src/pages/CustomerCompensationClaims.jsx` & `FE/src/components/StaffCompensationClaimsPanel.jsx`:** Bổ sung đầy đủ `.dark` cho toàn bộ input/textarea/card/button trong modal gửi đơn bồi thường, modal đồng thuận cấn trừ và modal lập biên bản hiện trường, kèm hỗ trợ phím `Escape` và `tabular-nums`.
5. **Xóa nút `+ Thêm` màu xanh lá bị trùng chức năng & sửa nhãn nút `Khóa cửa` trên trang `/storage-pass` (`FE/src/pages/CustomerStoragePass.jsx`, `FE/src/locales/translations.js`):**
   - Loại bỏ nút `+ Thêm` (`bg-[#12b76a]`) nằm trong hộp trạng thái `Đang mở cửa`, chỉ giữ lại nút `+ Thêm` duy nhất ở khu vực danh mục vật phẩm `CHI TIẾT / Ô kho` bên dưới.
   - Đổi nhãn nút hành động khóa kho từ khóa trạng thái `access.lock_status_locked` (`"Đã khóa cửa"`) sang khóa hành động mới `access.lock_action` (`"Khóa cửa"` / `"Lock Door"`).
6. **Sửa toàn diện lỗi trùng màu chữ sáng trên nền nút/thẻ sáng khi bật giao diện tối (Night Shift `.dark`) trên toàn bộ phân hệ Customer:**
   - **`FE/src/index.css`:** Bổ sung mapping Night Shift cho các mã nền hex pastel chưa được chuyển đổi (`bg-[#eef4ff]`, `bg-[#dfe7f5]`, `bg-[#e2eaf8]`, `bg-[#ecfdf3]`, `bg-[#f0fdf4]`, `bg-[#fffcf5]`, `bg-[#fef0c7]`, `bg-[#fff1f1]`, `bg-[#fff5f5]`, `bg-[#fee4e2]`, `bg-[#fbfbfd]`, `bg-[#fffbfa]`), viền pastel tương ứng, trạng thái hover sáng (`hover:bg-[#eef4ff]`, `hover:bg-[#dce8ff]`, `hover:bg-[#f0f5ff]`, `hover:bg-[#f0fbf5]`) và toàn bộ chữ đậm `text-*-950` / `text-amber-800/*` / mã chữ semantic hex.
   - **`FE/src/pages/CustomerStoragePass.jsx`:** Bổ sung `dark:bg-zinc-800 dark:text-zinc-100` cho nút `Sao chép`, huy hiệu `Ô kho`, huy hiệu trong modal Mở khóa PIN & Khai báo đồ đạc, nút `Quay lại`, thẻ `Đã vào ca` / `Đang mở cửa` và huy hiệu `THẺ MỞ KHO & PIN`.
   - **`FE/src/pages/CustomerBilling.jsx` & `FE/src/pages/CustomerSupport.jsx`:** Bổ sung style `.dark` rõ tương phản cho thanh tab lọc hóa đơn (`Tất cả / Đã thanh toán / Cần xử lý / Hết hạn`), huy hiệu đếm số lượng, thanh tab lọc ticket hỗ trợ, trạng thái `assigned` và nút `Chi tiết`.
   - **`FE/src/pages/Profile.jsx` & `FE/src/pages/CustomerCompensationClaims.jsx`:** Sửa độ tương phản khung `Người liên hệ khẩn cấp` (`text-amber-950` / `text-amber-800/80` trên nền tối) và các banner đồng thuận cấn trừ / chi trả bồi thường.
7. **Sửa triệt để lỗi `"Employee is already assigned to this shift."` và mất dữ liệu sau F5 khi bấm `Tự động xếp ca` / `Sao chép tuần trước` (`FE/src/pages/ManagerShifts.jsx`):**
   - Sửa khoảng truy vấn `getShiftRoster` sang mốc UTC có buffer qua đêm (`buildRosterUtcFetchRange`) và lọc theo `weekDayKeySet.has(startsAtUtcDate)` để các ca **Chiều & Đêm Chủ Nhật** (`EndsAt = 22:00Z` và `EndsAt = Thứ Hai +1d 06:00Z`) không bị Backend `EndsAt <= toDate` cắt mất sau khi F5.
   - Đồng bộ lại danh sách phân ca thực tế từ DB trước khi chạy `handleAutoFillWeek` / `handleCopyPreviousWeek`, kiểm tra trùng khung giờ thực `[startsAtMs, endsAtMs)` (kể cả ca 24h / ca cả ngày / ca qua đêm giáp tuần) và loại trừ cặp `(shiftId, employeeId)` đã tồn tại.
   - Thay ngay `tempShiftId` tạm bằng `matchingShift.id` thật từ DB sau khi gán ca đơn lẻ và tự động xếp ca (để xóa ca ngay lập tức không bị lệch ID), đồng thời bổ sung rollback state khi API báo lỗi.
8. **Cải tiến UX xếp ca & đồng bộ SignalR trên [ManagerShifts.jsx](file:///D:/Study/KY_7/SWP/SelfstorageSystem-FE/FE/src/pages/ManagerShifts.jsx):**
   - Sửa nhãn nút `"Hủy cọ"` thành **`"Hủy chọn"`** (`tr("Hủy chọn", "Cancel")`).
   - Bổ sung chế độ **`Chọn nhiều ca`** (chọn từng ca hoặc **`Chọn tất cả tuần`**, xem số ca đang chọn, bấm **`Xóa đã chọn (N)`**) và nút **`Xóa tất cả ca`** trong tuần kèm modal xác nhận + hỗ trợ phím `Escape`, gọi `batchSaveShiftAssignments` (`assignmentsToDelete`).
   - Kết nối `useSignalR()` (`joinFacility(facilityId)` + lắng nghe `NotificationReceived` / `ReceiveNotification`) để tự động làm mới bảng phân ca khi có thông báo liên quan đến ca trực/đổi ca.

---

## Nhánh `feat/fe-redesign-autotest` (Bộ kiểm thử tự động & Tiện ích vận hành FE)

1. **Tách Pure Utilities & Tiện ích dùng chung (`FE/src/utils/`):**
   - `FE/src/utils/shiftTimeUtils.js`: Tách chuẩn hóa giờ mặt đồng hồ ca trực (`extractWallClockTime`, `formatShiftWindow`, `formatShiftName`), buffer UTC qua đêm (`buildRosterUtcFetchRange`), khung giờ qua đêm/24h (`getPresetUtcIntervalMs`), kiểm tra trùng giờ (`intervalsOverlap`) và `formatLocalDateKey`; tái sử dụng tại `ShiftCoverageNotice.jsx` và `ManagerShifts.jsx`.
   - `FE/src/utils/validation.js`: Validate CCCD 12 số, SĐT Việt Nam, số tiền không âm và dung lượng/MIME tệp tải lên.
   - `FE/src/utils/csvExport.js`: Xuất file CSV có UTF-8 BOM (`\uFEFF`) hiển thị chuẩn tiếng Việt trong Excel (`escapeCsvCell`, `buildCsvContent`, `downloadCsvFile`).
2. **Xây dựng Bộ Unit Test chuẩn Node (`FE/tests/unit/`, 19 test cases):**
   - `roles.test.mjs`, `notificationConstants.test.mjs`, `shiftTimeUtils.test.mjs`, `validationAndExport.test.mjs`, `guardrails.test.mjs` (kiểm tra chốt chặn G6, G3-POLICY-01, G3-LEGAL-01).
   - Bổ sung script `test`, `test:unit`, `test:e2e`, `test:e2e:contrast` vào `FE/package.json` và tài liệu `FE/tests/README.md`.
3. **Đưa Bộ Playwright E2E Suite chính thức vào Repo (`FE/tests/e2e/`):**
   - `flows_1_to_8.e2e.mjs` (21 hạng mục API + UI trên cả 5 vai trò cho Flows 1–8).
   - `dark_contrast_audit.e2e.mjs` (kiểm tra tự động độ tương phản Night Shift `.dark` trên toàn bộ phân hệ Customer).
4. **Global `ErrorBoundary` & Nút `Xuất CSV`:**
   - `FE/src/components/ErrorBoundary.jsx` bọc toàn bộ ứng dụng tại `FE/src/App.jsx` (chống crash màn hình trắng, song ngữ `VIE/ENG`, hỗ trợ `.dark`).
   - Thêm nút `Xuất CSV` trên `CustomerBilling.jsx` (lịch sử hóa đơn) và `ManagerShifts.jsx` (bảng phân ca tuần).
5. **Hoàn thiện tích hợp Validation, Export/Print, 404/Offline & GitHub CI (`feat/fe-redesign-autotest` đợt 2):**
   - **Form Validation (`Profile.jsx`, `CustomerCompensationClaims.jsx`, `StaffCompensationClaimsPanel.jsx`):** Tích hợp `isValidVietnamCccd`, `isValidVietnamPhone`, `parseNonNegativeAmount`, `validateUploadFiles` kiểm tra SĐT chính/khẩn cấp, CCCD 12 số và giới hạn dung lượng/MIME tệp tải lên.
   - **Mở rộng Xuất CSV & In phiếu (`AdminAuditLog.jsx`, `ManagerAgreements.jsx`, `CustomerReservationDetail.jsx`):** Thêm nút `Xuất CSV` cho Nhật ký kiểm toán/Đăng nhập và Danh sách hợp đồng; thêm nút `In phiếu` (`window.print()`) trên chi tiết đặt chỗ.
   - **Trang `NotFoundPage` (404) & `NetworkStatusBanner`:** Bổ sung `FE/src/pages/NotFoundPage.jsx` cho route `*` (thay vì nhảy thẳng về `/`) và `FE/src/components/NetworkStatusBanner.jsx` cảnh báo mất/khôi phục kết nối mạng.
   - **Mở rộng Test & CI:** Bổ sung `apiResponse.test.mjs` (nâng tổng Unit Test lên `23` cases), 3 bộ Playwright E2E tương tác thật (`stored_items_crud.e2e.mjs`, `manager_shifts_bulk.e2e.mjs`, `billing_and_404.e2e.mjs`) và workflow GitHub Actions `.github/workflows/fe-ci.yml`.

6. **Chuẩn hóa kiến trúc i18n tách file JSON (`vi.json` / `en.json`) & hỗ trợ Interpolation (`{{var}}`)**:
   - Tách `FE/src/locales/translations.js` (2.300+ dòng JS) thành 2 resource bundle độc lập `FE/src/locales/vi.json` và `FE/src/locales/en.json` (1.161 keys đồng bộ 1-1), giữ `translations.js` làm module re-export tương thích ngược.
   - Tạo `FE/src/utils/i18n.js` (`interpolate`, `translateKey`) và nâng cấp `LanguageContext.jsx` hỗ trợ truyền biến `t("validation.too_many_files", { maxFiles: 8 })` song song với fallback cũ.
   - Thay thế các chuỗi ternary inline (`isVi ? ... : ...` / `tr(...)`) bằng key `t(...)` chuẩn trong `NotFoundPage.jsx`, `NetworkStatusBanner.jsx`, `Profile.jsx`, `CustomerCompensationClaims.jsx`, `StaffCompensationClaimsPanel.jsx`, `AdminAuditLog.jsx`, `ManagerAgreements.jsx`, và `CustomerReservationDetail.jsx`.
   - Thêm bộ unit test `FE/tests/unit/i18n.test.mjs` kiểm tra tự động độ khớp 100% giữa `vi.json` và `en.json`, interpolation `{{param}}`, và fallback (nâng tổng số unit test lên **26/26 PASS**).

7. **Xóa lại nút `+ Thêm` màu xanh lá cây trùng chức năng sau khi merge giao diện (`FE/src/pages/CustomerStoragePass.jsx`):**
   - Loại bỏ nút `+ Thêm` (`bg-emerald-600`) bị khôi phục lại trong khung `Đang mở cửa` sau khi merge nhánh redesign, giữ duy nhất nút `Khóa cửa` ở khung trạng thái và nút `+ Thêm` chính ở bảng vật phẩm bên dưới.

8. **Thiết kế lại toàn diện 2 trang Customer chuẩn `Bastion Monolith` (`FE/DESIGN.md`, `FE/PRODUCT.md`):**
   - **`FE/src/pages/CustomerMyUnits.jsx` (`/my-units`):**
     - Thay `CoverflowCarousel` lọt thỏm trong khung trắng bằng **khung ảnh ô kho bung full tràn viền 100%** (`h-[250px] sm:h-[320px] w-full object-cover`, `fetchPriority="high"`), gắn liền thanh điều khiển đơn sắc (`Thẻ ra vào QR`, `Mã PIN mở kho`, `Biên bản bàn giao`, `Báo cáo sự cố`, cùng nút ngữ cảnh `Gia hạn` / `Thanh toán hóa đơn tháng`).
     - Bố cục lại thành 2 cột `7 / 5`: cột trái hiển thị `UnitInformation` + các cảnh báo tài chính/hoàn cọc; cột phải gom `UnitTransferRequest` và `MoveOutRequest` vào bảng **Vòng đời hợp đồng** 2 tab gọn gàng (`Chuyển ô kho` | `Trả ô kho`).
     - Tuân thủ tuyệt đối `Status-Only Chroma Rule` (Occupied Indigo, Reserved Amber, Overdue Crimson, Available Emerald) và WCAG AA trên Dark Mode (`dark_contrast_audit.e2e.mjs`: **0 total issue(s)**).
   - **`FE/src/pages/CustomerAccessControl.jsx` (`/access-control`):**
     - Thay khung `AccessUnitGallery` cũ bằng dải **chuyển ô kho 1 chạm** tích hợp ngay trong Obsidian Header Band (tuân thủ `Atmosphere Boundary Rule`).
     - Thiết kế lại cột trái thành **Module bàn phím 6 ô tách biệt** + dải ảnh ô kho gọn, cột phải thành **Bảng điều khiển 2 tab** (`Thành viên ủy quyền` kèm badge đếm số người | `Thông tin ô kho`).
     - Chuyển modal Đổi PIN sang phần tử `<dialog>` native (`showModal()`, `overscroll-behavior: contain`, hỗ trợ `Esc` & click ngoài).

9. **Siết chặt quy tắc CCCD 12 số & chặn lỗ hổng KYC trên Frontend:**
   - **`FE/src/pages/CustomerStorageDetail.jsx`:** Chặn nút đặt thuê kho khi tài khoản khách chưa có SĐT hợp lệ hoặc chưa cập nhật CCCD đủ 12 chữ số (`isValidVietnamCccd` & `isValidVietnamPhone`), hiển thị cảnh báo **Reserved Amber** kèm nút dẫn thẳng sang `/profile`.
   - **`FE/src/hooks/useRegister.js`:** Đồng bộ validate đăng ký sang đúng 12 chữ số (`isValidVietnamCccd`) và chuẩn SĐT Việt Nam (`isValidVietnamPhone`) thay vì regex cũ `9–12` số.
   - **`FE/src/components/StaffReservationLookup.jsx`:** Hiển thị cảnh báo đỏ **KYC Block** và chặn submit check-in nếu đơn quét QR có tài khoản khách chưa đăng ký CCCD trên hệ thống (ngăn nhập 12 số ngẫu nhiên), đồng thời bắt buộc đúng 12 chữ số khi chọn giấy tờ `CCCD / CMND`.

10. **Luồng Quên mã PIN bảo mật 2 bước & Ẩn vĩnh viễn mã PIN thuần (`FE/src/hooks/useAccessControl.js`, `FE/src/pages/CustomerAccessControl.jsx`):**
    - Bổ sung `handleResetPin(newPin)` gọi `PUT /v1/rentals/{agreementId}/pin` với `{ newPin }` sau khi hoàn tất xác minh danh tính.
    - Thêm hộp thoại **Quên mã PIN (2 bước)**: Bước 1 xác minh chủ hợp đồng qua **Mật khẩu tài khoản** (`authApi.login`) hoặc **Số CCCD 12 chữ số đã đăng ký** (cho tài khoản Google OAuth); Bước 2 đặt mã PIN 6 số mới + xác nhận (chặn mã yếu `123456`, `111111`...).
    - **Ẩn vĩnh viễn 6 ô mã PIN (`• • • • • •`)**, xóa bỏ hoàn toàn nút `Hiện PIN` và `Sao chép` dạng văn bản thuần, giữ 2 nút bảo mật chuẩn **Đổi mã PIN** và **Quên mã PIN?**.

11. **Đồng bộ bảo mật Auth (`enc:v2:` ECDH-P256 / JWE / Masked CCCD) & Chuẩn hóa Validation CCCD 63 tỉnh/thành theo BE PR #18–#21:**
    - Merge sạch `origin/main` (`039c68b`) vào nhánh hiện tại, tích hợp `FE/src/utils/authCrypto.js` (mã hóa mật khẩu đầu cuối `enc:v2:` ECDH-P256 + HKDF-SHA256 + AES-256-GCM) và các bản vá move-out/refund mới nhất.
    - Tạo `FE/src/utils/cccdValidator.js` (63 mã tỉnh/thành theo Nghị định 137/2015/NĐ-CP & Thông tư 07/2016/TT-BCA: `[XXX][Y][ZZ][NNNNNN]`, kiểm tra mã tỉnh, thế kỷ/giới tính, năm sinh `1900..hiện tại`, cấm `000000`, kèm helper `isMaskedIdentityNumber` & `hasRegisteredIdentityNumber`) và re-export qua `FE/src/utils/validation.js`.
    - Áp dụng `validateVietnamCccd` kèm gợi ý nhận diện trực tiếp (`✓ Hợp lệ — Tỉnh/TP • Giới tính • Năm sinh`) tại `AuthScene.jsx` (Đăng ký), `useRegister.js`, `Profile.jsx` và `StaffReservationLookup.jsx`.
    - Khắc phục 2 điểm tương thích với response `identityNumber` đã bị BE che (`********8901`) trong `AuthUserDto`:
      - `CustomerStorageDetail.jsx`: chuyển sang `hasRegisteredIdentityNumber(user.identityNumber)` để không chặn nhầm khách hàng đã có CCCD.
      - `CustomerAccessControl.jsx`: khi xác minh Quên mã PIN bằng CCCD, gọi `authApi.getProfile()` để đối chiếu số CCCD đầy đủ từ `/v1/profile`.
    - Bổ sung unit test cho toàn bộ ma trận QA CCCD 63 tỉnh/thành và masked CCCD tại `FE/tests/unit/validationAndExport.test.mjs` (**27/27 PASS**).

12. **Bổ sung luồng Kiểm tra PCCC & An ninh định kỳ (Manager giao việc -> Staff kiểm tra checklist & nộp biên bản):**
    - **`FE/src/constants/pcccInspection.js`:** Khai báo bộ 6 hạng mục kiểm tra PCCC & An ninh tiêu chuẩn (bình chữa cháy CO2/bột, đầu báo khói/báo cháy, lối thoát hiểm/EXIT, tủ điện tổng, camera/khóa cổng 24/7, khu vực ô kho không chứa chất cháy nổ), chu kỳ kiểm tra (`daily`, `weekly`, `monthly`, `adhoc`) và helper tạo payload `[INTERNAL] [PCCC]` (tận dụng bộ lọc `!Subject.StartsWith("[INTERNAL]")` của BE để ẩn tuyệt đối với khách hàng).
    - **`FE/src/components/ManagerPcccInspectionModal.jsx` & `FE/src/pages/ManagerTicketsPage.jsx`:** Thêm nút **"Giao kiểm tra PCCC định kỳ"** + modal chọn chu kỳ, khu vực, nhân viên phụ trách và checklist 6 hạng mục gửi thẳng `POST /api/manager/tickets`, kèm tab lọc **"PCCC & An ninh định kỳ"** và badge nhận diện riêng.
    - **`FE/src/components/StaffAssignedTicketModal.jsx` & `FE/src/pages/StaffDashboard.jsx`:** Tự động nhận diện nhiệm vụ PCCC định kỳ, hiển thị badge **`PCCC ĐỊNH KỲ`**, cung cấp bảng chấm điểm tương tác 6 tiêu chí (**`Đạt`** / **`Cần xử lý`**) + tải ảnh hiện trường và xuất biên bản chuẩn hóa gửi về cho Quản lý.
    - Thêm unit test `FE/tests/unit/pcccInspection.test.mjs` (**29/29 PASS**).

13. **Đồng bộ xử lý Hợp đồng quá hạn nghiêm trọng (`defaulted` > 30 ngày) & Mở khóa cấu hình Biểu phí trễ hạn 50.000đ/ngày cho BOM (17/12/2026):**
    - **`FE/src/pages/CustomerMyUnits.jsx`:**
      - Tách biệt trạng thái `defaulted` (> 30 ngày quá hạn) khỏi `overdue` thông thường với badge cảnh báo **`Quá hạn >30 ngày / Chờ thanh lý`**.
      - Ẩn nút **Gia hạn** và không đưa hợp đồng `defaulted` vào tab *Gia hạn hợp đồng*; hiển thị banner cảnh báo đỏ và khung hành động dẫn sang **Xem hóa đơn công nợ** (`/billing`) hoặc **Liên hệ quản lý cơ sở** (`/support`) thay cho form chuyển kho/trả kho tự phục vụ.
    - **`FE/src/components/RentalRenewal.jsx`:** Bổ sung kiểm tra chặn dự phòng trong hàm `submit` để không gọi API gia hạn nếu hợp đồng đang ở trạng thái `defaulted`.
    - **`FE/src/pages/OperationsPricingPage.jsx`:**
      - Bổ sung cột **Thao tác** kèm nút **Sửa** trực tiếp trên bảng biểu phí chung giúp Business Operations Manager (BOM) cập nhật ngay quy tắc `LATE_FEE_DAILY_DEFAULT` (50.000đ/ngày) hoặc các biểu phí khác theo `id`.
      - Thêm chú thích công thức tính phí phạt (`flat` / `per_day` cố định mỗi ngày so với `percentage` tính theo `% giá thuê ngày = giá tháng / 30`), tự động gắn `"base": "daily_rent"` khi chọn `percentage`, và thêm checkbox bật/tắt `isActive` trong modal biểu phí.
    - **`FE/src/pages/OperationsPoliciesPage.jsx`:** Cập nhật template JSON mặc định của chính sách `overdue` sang đúng bộ khóa BE đọc (`grace_days: 0`, `late_fee_from_day: 1`, `suspend_access_from_day: 1`, `default_after_days: 30`).
    - Kiểm chứng: `npm run test:unit` (**46/46 PASS**), `npm run build` (**PASS**).

14. **Khắc phục triệt để trạng thái ô kho, bộ đếm & bộ lọc trên giao diện Staff (`StaffDashboard`, `StaffFacilityUnits`, `StaffUnitStatus` — 17/12/2026):**
    - **`FE/src/utils/staffUnitStatusUtils.js`:** Tạo module chuẩn hóa chung (`normalizeStaffUnitStatus`, `normalizeStaffUnitRecord`, `summarizeStaffUnitStatuses`, `filterStaffUnits`, `STAFF_UNIT_STATUS_META`) hỗ trợ đủ 7 trạng thái BE (`available`, `occupied`, `reserved`, `pending_inspection`, `cleaning`, `maintenance`, `out_of_service`) và map từ `physicalStatus` (DTO v1) lẫn các alias cũ (`vacant`, `rented`, `under_maintenance`, `damaged`, `under_inspection`).
    - **`FE/src/services/api/staffCheckInApi.js`:** Chuẩn hóa toàn bộ bản ghi trả về từ `GET /v1/staff/units` qua `normalizeStaffUnitRecord` để đồng bộ cả `physicalStatus` và `status`.
    - **`FE/src/components/StaffFacilityUnits.jsx`:** Sửa lỗi badge chỉ hiện chấm xanh rỗng và bộ đếm `0`, bổ sung đủ bộ lọc (`Tất cả`, `Sẵn sàng`, `Đang thuê`, `Đã giữ chỗ`, `Chờ kiểm tra`, `Vệ sinh`, `Bảo trì`, và `Ngừng hoạt động` khi có), nới rộng cột `TRẠNG THÁI` tránh cắt chữ, và đồng bộ ngược trạng thái mới về `StaffDashboard`.
    - **`FE/src/pages/StaffDashboard.jsx`:** Sửa toàn bộ bộ đếm KPI / bảng mặt bằng bên phải (`summarizeStaffUnitStatuses`), biến các ô đếm thành nút bấm lọc nhanh nhảy thẳng vào tab **Ô kho** theo đúng trạng thái, hiển thị thêm pill `Chờ kiểm tra` / `Ngừng hoạt động` khi phát sinh.
    - **`FE/src/components/StaffUnitStatus.jsx` & `FE/src/locales/{vi,en}.json`:** Tách xử lý riêng cho `pending_inspection` và `out_of_service` thay vì rơi vào nhánh `available`, bổ sung key `status.out_of_service`.
    - Bổ sung unit test `FE/tests/unit/staffUnitStatusUtils.test.mjs` (**51/51 PASS**), `npm run build` (**PASS**).

15. **Nâng cấp modal Đổi ngang ca trực 1-1 sang Dropdown chọn đồng nghiệp cùng cơ sở (17/12/2026):**
    - **`FE/src/api/staffShiftService.js`:** Bổ sung `getSwapCandidates(requesterShiftId, { sameDayOnly })` gọi endpoint BE mới `GET /api/staff/shift-swaps/candidates` để lấy danh sách đồng nghiệp cùng cơ sở đang có ca trực hợp lệ (đã lọc trùng giờ, cắt mốc 12h, và không dính yêu cầu đổi ca đang mở).
    - **`FE/src/components/StaffShiftSchedule.jsx`:** Thay thế 2 ô nhập tay số ID (`ID đồng nghiệp`, `ID ca trực`) bằng **dropdown chọn đồng nghiệp & ca trực trong cùng ngày** (`Tên đồng nghiệp (Mã NV) — Tên ca (HH:mm – HH:mm)`), kèm hộp xem trước đồng nghiệp đã chọn, nút tùy chọn **"Mở rộng sang các ngày khác"** nếu trong ngày không có ca phù hợp, và tự động chọn sẵn nếu chỉ có 1 lựa chọn khả dụng.

16. **Trang Kho mã giảm giá cho Khách hàng (`/vouchers`), Dropdown chọn mã khi Thuê & Gia hạn kho, và sửa lỗi logic Promotion ở BE:**
    - **BE — Endpoint mới & Sửa lỗi logic mã giảm giá:**
      - `ThreeKnightStorage.Contracts/Customer/Facilities/PricingQuoteDtos.cs`, `ICustomerCatalogService.cs`, `FacilitiesV1Controller.cs`, `CustomerCatalogService.cs`: Bổ sung endpoint công khai/cá nhân hóa `GET /api/v1/promotions/available` (`facilityId`, `unitTypeId`, `durationMonths`, `includeAll`), tự động lọc quyền riêng tư mã cá nhân (`DOWNGRADE-*`), tính số lượt còn lại toàn hệ thống & của từng khách, đánh giá đầy đủ `PromotionRules` và trả về `displayLabel`/`ineligibleReason` tiếng Việt.
      - `PricingEngine.cs` & `CustomerCatalogService.cs`: Chuẩn hóa so khớp mã giảm giá không phân biệt chữ hoa/thường (`Trim().ToUpperInvariant()`).
      - `CustomerRentalService.Flow3And6V1.cs`, `CustomerRentalService.cs`, `CustomerPaymentService.cs`, `CustomerRentalExtensionDtos.cs`: Khi gia hạn hợp đồng có dùng mã giảm giá, BE kiểm tra đầy đủ `PromotionRules` (`facility`, `unit_type`, `minimum_months`, `minimum_amount`, `new_customer`), hỗ trợ loại `free_days`, ghi nhận `PromotionRedemption` (`InvoiceId`, `Reserved` → `Applied` khi thanh toán thành công / `Released` khi hủy hoặc thay thế hóa đơn gia hạn), và trả thêm `DiscountAmount` + `AppliedPromotionCode` trong `RenewAgreementResponseDto`.
    - **FE — Trang `/vouchers`, Dropdown chọn mã khi Thuê kho & Gia hạn:**
      - `FE/src/utils/voucherUtils.js`: Helper định dạng giá trị badge (`-15%`, `-200K`, `+7 ngày`), tóm tắt ưu đãi song ngữ, option dropdown kèm lý do không đủ điều kiện, phân loại bucket (`eligible`, `expiring_soon`, `upcoming`, `expired`, `exhausted`, `ineligible`), lọc & lưu chuyển mã chờ áp dụng qua query/sessionStorage.
      - `FE/src/services/api/catalogApi.js`: Thêm `getAvailablePromotions(params)`.
      - `FE/src/pages/CustomerVouchersPage.jsx` + `AppRoutes.jsx` + `Header.jsx` + `notificationConstants.js`: Thêm trang `/vouchers` (gắn trên thanh điều hướng khách hàng, menu di động, menu tài khoản và điều hướng khi bấm thông báo `promotion_launched`) hiển thị KPI tổng quan, tab lọc, tìm kiếm, thẻ mã dạng ticket có nút sao chép 1 chạm, điều kiện áp dụng, hạn mức lượt dùng và nút **"Thuê kho & Áp mã này"**.
      - `FE/src/pages/CustomerHome.jsx`: Hiển thị banner mã giảm giá đang chọn từ `/vouchers` và tự động chuyển tiếp `?promo=` sang trang đặt kho `/storage-detail`.
      - `FE/src/hooks/useStorageDetail.js` & `FE/src/pages/CustomerStorageDetail.jsx`: Tích hợp khối **Mã giảm giá / Ưu đãi** ngay trong bảng tóm tắt đơn thuê gồm dropdown chọn mã khả dụng (kèm disable + lý do cho mã chưa đủ điều kiện), ô nhập tay chữ hoa, thẻ xanh hiển thị rõ mã đã áp dụng & số tiền tiết kiệm + nút **"Gỡ mã"**; khắc phục lỗi cũ xóa trắng báo giá khi nhập mã không hợp lệ bằng cách tách riêng `voucherError` và fallback về báo giá gốc.
      - `FE/src/components/RentalRenewal.jsx`: Thêm dropdown chọn mã giảm giá + ô nhập tay khi gia hạn hợp đồng, tự động cập nhật điều kiện theo số tháng gia hạn, gửi `promotionCode` lên API và hiển thị rõ mã giảm giá + số tiền được khấu trừ trong kết quả hóa đơn gia hạn.
      - `FE/src/locales/vi.json`, `FE/src/locales/en.json`, `FE/tests/unit/voucherUtils.test.mjs`, `FE/tests/unit/notificationConstants.test.mjs`: Bổ sung bộ khóa i18n đồng bộ Anh-Việt và 6 unit test mới cho `voucherUtils` + test định tuyến thông báo khuyến mãi.

17. **Tự động gửi thông báo (DB + SignalR real-time) cho tất cả Quản lý chi nhánh, Nhân viên và Khách hàng khi tạo / kích hoạt mã giảm giá:**
    - **BE — Bật broadcast toàn hệ thống & hoàn thiện nội dung thông báo khuyến mãi:**
      - `ThreeKnightStorage.Application/Settings/NotificationSettings.cs` & `ThreeKnightStorage/appsettings.Example.json`: Bật mặc định `NotifyCustomersOnPromotionLaunched = true`, bổ sung `ScopePromotionNotificationsToFacilityCustomersOnly = false` (để mọi khách hàng đang hoạt động đều nhận được thông báo ưu đãi mới, kể cả khi mã áp dụng theo chi nhánh để khách mới biết và đặt thuê), cập nhật mẫu thông báo `promotion_launched` và `promotion_launched_internal` kèm `{ScopeLabel}`.
      - `ThreeKnightStorage.Infrastructure/Services/BusinessOperationsService.cs`: Cập nhật `NotifyPromotionLaunchedAsync` hỗ trợ định dạng đầy đủ cả `free_days` (`"tặng X ngày thuê miễn phí"`), đính kèm tên cơ sở áp dụng (`scopeLabel` / `"Toàn hệ thống"`) trong payload và gửi đồng thời cho toàn bộ Khách hàng + toàn bộ Quản lý cơ sở & Nhân viên.
      - `ThreeKnightStorage.Infrastructure/Services/NotificationService.cs`: Mở rộng `DispatchToRolesAsync` hợp nhất cả `UserRoles` lẫn `StaffFacilityAssignments` đang hiệu lực để không bỏ sót bất kỳ Quản lý chi nhánh hay Nhân viên nào.
    - **FE — Hiển thị badge mã giảm giá trong chuông thông báo, tab xem mã cho Quản lý cơ sở và phản hồi tạo mã của BOM:**
      - `FE/src/constants/notificationConstants.js`: Thêm metadata `promotion_launched_internal` màu xanh ngọc (`emerald`) và điều hướng Quản lý cơ sở khi bấm thông báo tới `/manager-pricing?tab=promotions`.
      - `FE/src/components/NotificationBell.jsx` & `FE/src/pages/NotificationsPage.jsx`: Hiển thị nổi bật badge `Mã: {promoCode}` và phạm vi `{scopeLabel}` ngay trong danh sách chuông thông báo & hộp thư.
      - `FE/src/pages/ManagerPricingPage.jsx`: Bổ sung tab chỉ đọc **"Mã giảm giá đang phát hành"** (hỗ trợ mở trực tiếp qua `?tab=promotions`) để Quản lý chi nhánh bấm vào thông báo là xem ngay mã, mức giảm, lượt còn lại và điều kiện tư vấn khách.
      - `FE/src/pages/OperationsPromotionsPage.jsx` & `FE/src/utils/voucherUtils.js`: Hiển thị ghi chú & thông báo xác nhận sau khi tạo/kích hoạt mã giảm giá đã gửi thông báo tới tất cả Quản lý chi nhánh, Nhân viên và Khách hàng; định dạng lại cột **Điều kiện áp dụng** từ chuỗi thô (`minimum_months gte 1`, `facility eq 1`, `unit_type eq 2`) sang nhãn dễ đọc song ngữ (`Thuê tối thiểu 1 tháng`, `Cơ sở: ...`, `Loại kho: ...`).
      - `FE/src/components/Header.jsx`: Xóa thanh banner vàng toàn chiều ngang (`liveNotice`) nhảy dưới thanh Header mỗi khi nhận SignalR `NotificationReceived` để giao diện Staff/Customer gọn gàng hơn (vẫn giữ đồng bộ `refreshUser`, Chuông thông báo `NotificationBell` trên Topbar, Toast góc dưới phải và `NetworkStatusBanner`).

18. **Chuyển đổi hiển thị Loại chính sách & Nội dung JSON chính sách thuê sang dạng dễ đọc song ngữ:**
    - `FE/src/utils/policyFormatUtils.js`: Bổ sung `formatPolicyTypeLabel` và `parsePolicyContentEntries` chuyển đổi toàn bộ 9 nhóm chính sách (`rental_terms`, `deposit`, `cancellation`, `renewal`, `move_out`, `unit_return`, `overdue`, `fee_waiver`, `transfer`) và các khóa JSON kỹ thuật sang nhãn tiếng Việt/Anh rõ ràng kèm đơn vị (`ngày`, `tháng`, `giờ`, `%`, `Có/Không`, `Bắt buộc`).
    - `FE/src/pages/OperationsPoliciesPage.jsx` & `FE/src/pages/ManagerPricingPage.jsx`: Hiển thị tên loại chính sách tiếng Việt/Anh và danh sách thẻ quy định trực quan thay cho JSON cuộn ngang thô (không hiển thị JSON gốc trong bảng), gỡ bỏ nhãn vàng kỹ thuật `Mặc định RentalSettings (app_settings_default)` và chuẩn hóa các nhãn kỹ thuật (`ValidFrom`, `ValidTo`, `Audit Log`, `policy transfer trong DB`) sang tiếng Việt/Anh tự nhiên, kèm khung *"Xem trước hiển thị dễ đọc"* trong modal ban hành chính sách mới.
    - `FE/tests/unit/policyFormatUtils.test.mjs`: Bổ sung 3 unit test kiểm thử đầy đủ chuyển đổi chính sách & JSON.
