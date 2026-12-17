# Nhật Ký Lỗi & Lưu Ý Phòng Tránh FE (`ER/errorCode.md`)

> File này ghi lại các lỗi đã gặp hoặc các bẫy kỹ thuật đã phát hiện trong quá trình tích hợp `ThreeKnightStorage-FE` với `ThreeKnightStorage-BE` để quét lại trước khi code các bước tiếp theo, tránh lặp lại sai sót.

---

## 1. `edit_file` thay thế hàng loạt ngoài ý muốn khi `Target` không duy nhất
- **Vị trí:** `FE/src/pages/CustomerStoragePass.jsx` (Wave 2)
- **Nguyên nhân:** Truyền `Target` quá ngắn/chung chung (`    </div>`) vào `edit_file`. Tool sẽ thay thế **toàn bộ** mọi vị trí khớp trong file (đã xảy ra 66 lần thay thế nhầm trong file, phải `git checkout` để làm lại).
- **Cách phòng tránh:**
  - Luôn lấy `Target` đủ dài và duy nhất (bao gồm cả dòng trước/sau hoặc phần kết thúc component `);\n}`).
  - Kiểm tra kỹ số lượng `Made X replacement(s)` trong kết quả trả về của `edit_file`.

---

## 2. Lệch prefix route giữa `/v1/staff/...` và `/staff/...` khi gọi `apiClient`
- **Vị trí:** `FE/src/services/api/staffRentalApi.js` (Wave 2)
- **Nguyên nhân:** `apiClient` (`FE/src/api/apiClient.js`) đã gắn sẵn `/api` trong `baseURL`. Một số endpoint cũ trong `staffRentalApi.js` dùng `/v1/staff/...` (`StaffV1Controller`), nhưng các endpoint `agreements/{agreementId}/items`, `items/history`, `items/{itemId}/verify` trên BE nằm ở `StaffController` với `[Route("api/staff")]` (không có `v1`). Nếu gọi `/v1/staff/agreements/...` sẽ bị `404`.
- **Cách phòng tránh:**
  - Trước khi thêm method API mới ở FE, luôn kiểm tra `[Route(...)]` và `[HttpGet/Post/Put(...)]` trực tiếp trong `ThreeKnightStorage-BE/BE/ThreeKnightStorage/Controllers/`.

---

## 3. Bẫy UX: Bọc `Inventory (storedItems)` trong `{isUnitUnlocked ? ...}`
- **Vị trí:** `FE/src/pages/CustomerStoragePass.jsx` (Wave 2)
- **Nguyên nhân:** Trước đây khối danh mục đồ đạc bị bọc trong điều kiện mở khóa PIN (`isUnitUnlocked`), khiến khách hàng chỉ muốn xem/sửa danh sách đồ ở nhà cũng phải nhập PIN mở khóa và vô tình bắn `POST .../unlock` ghi nhận nhầm lượt ra/vào kho vào `core.access_events` (làm sai lệch thống kê Peak Hours G7).
- **Cách phòng tránh:**
  - Tuyệt đối không gắn luồng xem/quản lý `storedItems` hay các thao tác thông tin với nút mở khóa PIN (`isUnitUnlocked`).
  - Ở Wave 3 (G6), cũng tuyệt đối không tạo nút tự check-in, remote check-in hay mở PIN trước khi Staff check-in tại quầy.

---

## 4. Lệch +7 giờ khi hiển thị khung giờ ca trực (`staff_shifts.startsAt` / `endsAt`)
- **Vị trí:** `FE/src/components/ShiftCoverageNotice.jsx`
- **Nguyên nhân:** Hệ thống phân ca (`ManagerShifts.jsx` và `StaffShiftSchedule.jsx`) lưu giờ bắt đầu/kết thúc ca trực theo dạng giờ mặt đồng hồ với offset `+00:00` (`Date.UTC(year, month - 1, day, startHour, 0)` — ví dụ `Afternoon Shift` `14:00 – 22:00` được lưu thành `2026-12-10T14:00:00+00:00` đến `2026-12-10T22:00:00+00:00`) và đọc lại bằng `timeZone: "UTC"`. Khi `ShiftCoverageNotice.jsx` format bằng `timeZone: "Asia/Ho_Chi_Minh"`, trình duyệt cộng thêm `+7` tiếng biến `14:00 – 22:00` thành `21:00 – 05:00`.
- **Cách phòng tránh:**
  - Với dữ liệu `staff_shifts` (`startsAt`, `endsAt`), luôn trích trực tiếp `HH:mm` trên chuỗi ISO (hoặc format với `timeZone: "UTC"` như `ManagerShifts.jsx` & `StaffShiftSchedule.jsx`), tuyệt đối không truyền `Asia/Ho_Chi_Minh` lần thứ hai.

---

## 5. Deep-link thông báo điều hướng sai route RBAC giữa 5 vai trò
- **Vị trí:** `FE/src/constants/notificationConstants.js`
- **Nguyên nhân:** Gộp chung nhánh `else` cho các vai trò nội bộ (`!isCustomer && !isManager`) khiến `facility_staff` bấm thông báo chính sách bị đẩy sang `/ops-policies`, hoặc `system_administrator` bấm thông báo hệ thống bị đẩy sang `/manager-*` — đều bị `RequireAuth` chặn và redirect.
- **Cách phòng tránh:**
  - Mọi hàm điều hướng dùng chung cho toàn hệ thống phải kiểm tra tường minh đủ 5 nhóm role (`ADMIN_ROLES`, `OPERATIONS_ROLES`, `MANAGER_ROLES`, `STAFF_ROLES`, `CUSTOMER_ROLES`) đối chiếu với bảng `allowedRoles` trong `FE/src/routes/AppRoutes.jsx`.

---

## 6. Modal mới có `dark:bg-[#18181B]` ở khung ngoài nhưng thiếu `.dark` cho chữ và ô nhập bên trong
- **Vị trí:** Các modal portal (`StaffAgreementStoredItemsModal.jsx`, `CustomerStoragePass.jsx`, `CustomerCompensationClaims.jsx`, `StaffCompensationClaimsPanel.jsx`)
- **Nguyên nhân:** Khung ngoài modal đổi sang nền tối `#18181B` khi bật Night Shift (`.dark`), nhưng các thẻ `<h3>`, `<label>`, `<input className="bg-white text-slate-900">`, hoặc nút `bg-zinc-900` bên trong vẫn giữ màu chữ tối/nền tối cố định làm mất tương phản.
- **Cách phòng tránh:**
  - Theo `.impeccable/design.json`, mọi modal `createPortal` khi thêm `dark:bg-[#18181B]` bắt buộc kiểm tra đủ 4 thành phần bên trong: tiêu đề (`dark:text-zinc-100`), nhãn phụ (`dark:text-zinc-400`), ô nhập (`dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100`), và nút chính (`dark:bg-zinc-100 dark:text-zinc-900`), đồng thời hỗ trợ phím `Escape` để đóng modal.

---

## 7. Trùng màu chữ sáng trên nút/huy hiệu nền hex sáng khi bật giao diện tối (`.dark`)
- **Vị trí:** `CustomerStoragePass.jsx` (nút `Sao chép`, huy hiệu `Ô kho`), `CustomerBilling.jsx` (thanh tab lọc), `Profile.jsx` (khung `Người liên hệ khẩn cấp`), `FE/src/index.css`
- **Nguyên nhân:**
  1. Dùng nền mã màu hex tùy chỉnh sáng (`bg-[#eef4ff]`, `bg-[#dfe7f5]`, `bg-[#ecfdf3]`, `bg-[#fffcf5]`) kết hợp `dark:text-zinc-100` hoặc `text-[#0b1c30]` (được `index.css` đảo thành `#f4f4f5` trắng trong `.dark`), trong khi mã nền hex đó chưa có `dark:bg-*` hoặc chưa được khai báo trong `index.css` -> chữ trắng nằm trên nền sáng (`CR = 1.00:1`).
  2. Dùng `text-amber-950` / `text-amber-800/80` trên `bg-amber-50` -> `bg-amber-50` được `index.css` chuyển sang nâu sẫm nhưng `text-*-950` trước đó chưa có trong danh sách đảo màu của `index.css` -> chữ sẫm trên nền sẫm (`CR = 1.16:1`).
- **Cách phòng tránh:**
  - Khi gán `dark:text-zinc-100` / `dark:text-white`, bắt buộc phải đi kèm `dark:bg-*` tối tương ứng trên chính phần tử đó.
  - Ưu tiên dùng token chuẩn của hệ thống thiết kế (`bg-zinc-100 dark:bg-zinc-800`) thay vì mã hex lẻ `bg-[#eef4ff]`.

---

## 8. Cắt mất ca Chủ Nhật do lệch `toDate` (`UTC+7` vs `Date.UTC`) & giữ `tempShiftId` giả làm lỗi `Tự động xếp ca`
- **Vị trí:** `FE/src/pages/ManagerShifts.jsx`
- **Nguyên nhân:**
  1. Ca trực được lưu theo giờ mặt đồng hồ UTC (`Date.UTC`), trong đó Ca chiều Chủ Nhật kết thúc lúc `22:00Z` và Ca đêm Chủ Nhật kết thúc lúc `Thứ Hai +1d 06:00Z`. Trước đây FE truyền `toDate = sundayLocal.getTime() + 86399999` (`Chủ Nhật 16:59:59.999Z` ở `UTC+7`), còn BE lọc `EndsAt <= toDate`, làm toàn bộ **Ca chiều & Ca đêm Chủ Nhật bị ẩn trên giao diện sau F5** dù vẫn còn trong DB. Khi bấm `Tự động xếp ca`, FE tưởng Chủ Nhật còn trống nên gửi gán lại ca đó -> BE ném `409 Conflict: "Employee is already assigned to this shift."` và rollback toàn bộ transaction.
  2. Khi thêm ca mới trên giao diện, thẻ ca giữ `shiftId: tempShiftId` (`Date.now()`) thay vì cập nhật sang `matchingShift.id` thật từ DB; nếu xóa ca đó ngay không F5 thì lệnh `DELETE` gửi nhầm `tempShiftId` khiến ca thật vẫn còn nằm trong DB và gây xung đột khi bấm `Tự động xếp ca`.
- **Cách phòng tránh:**
  - Khi truy vấn `getShiftRoster` cho một tuần, luôn lấy buffer UTC `[Thứ Hai - 1 ngày 00:00Z, Chủ Nhật + 2 ngày 00:00Z]` rồi lọc hiển thị theo ngày bắt đầu UTC `startsAt.slice(0, 10)`.
  - Mọi thao tác optimistic create phải cập nhật ngay `tempId` sang `id` thật trả về từ Backend, và mọi thao tác batch phải có rollback state trong `catch`.

---

## 9. Trạng thái ô kho & bộ lọc trên giao diện Staff hiển thị `0` toàn bộ và badge chỉ hiện chấm xanh rỗng (`physicalStatus` vs `status`)
- **Vị trí:** `FE/src/pages/StaffDashboard.jsx`, `FE/src/components/StaffFacilityUnits.jsx`, `FE/src/services/api/staffCheckInApi.js`, `FE/src/components/StaffUnitStatus.jsx`
- **Nguyên nhân:**
  1. Endpoint `/api/v1/staff/units` trả về `StaffUnitGridDto` với trường **`physicalStatus`** (không có trường `status`), trong khi `StaffDashboard.jsx` và `StaffFacilityUnits.jsx` vẫn đọc `unit.status` (`undefined`). Hệ quả: mọi bộ đếm trạng thái (`Sẵn sàng`, `Đang thuê`, `Đã giữ chỗ`, `Vệ sinh`, `Bảo trì`) và `occupancyRate` đều bằng **`0`**; bộ lọc không lọc được ô nào; cột `TRẠNG THÁI` gọi `translateStatus(undefined)` trả về chuỗi rỗng `""` và fallback sang màu xanh `available` cho mọi dòng.
  2. Bộ lọc của `StaffFacilityUnits.jsx` thiếu hẳn trạng thái `reserved` (`Đã giữ chỗ`), `pending_inspection` (`Chờ kiểm tra`) và `out_of_service` (`Ngừng hoạt động`), còn `StaffUnitStatus.jsx` gom nhầm `pending_inspection` và `out_of_service` vào nhánh `isAvailable`.
- **Cách phòng tránh:**
  - Luôn chuẩn hóa DTO ô kho ngay tại tầng API (`staffCheckInApi.getUnits` dùng `normalizeStaffUnitRecord`) để đảm bảo cả `physicalStatus` và `status` đều có giá trị chuẩn chữ thường.
  - Dùng duy nhất helper chung `FE/src/utils/staffUnitStatusUtils.js` (`normalizeStaffUnitStatus`, `summarizeStaffUnitStatuses`, `filterStaffUnits`, `STAFF_UNIT_STATUS_META`) cho mọi màn hình Staff, và không bao giờ gọi `translateStatus` mà không có fallback nhãn theo metadata.
