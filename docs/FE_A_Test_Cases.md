# Bộ Test Case `FE-A` — Ánh Xạ Theo 7 Main Flows & Admin Security

> **Đối chiếu tài liệu:** [`FlowProject/README.md`](./README.md) & [`docs/FE_MASTER_INTEGRATION_ROADMAP.md`](../docs/FE_MASTER_INTEGRATION_ROADMAP.md)  
> **Phạm vi:** Toàn bộ tính năng thuộc `FE-A` (RBAC 5 Role Core, Console Admin / Business Operations / Facility Manager, Shared Shifts & Shift Swap 1-1, Peak Access Hours, Transfer Requests phía Manager, Compensation Claims phía Manager/Operations/Admin và AI Chatbot UI).

---

## 0. Điều Kiện Tiên Quyết & Tài Khoản Test

1. **Database:** Đã chạy `DB/ThreeKnightStorage_SQLServer_CleanInstall.sql` và `DB/Setup_Deploy_Seed_V2.sql` *(hoặc `DB/Setup_Deploy_Seed.sql` cho giá test `1.000đ – 2.000đ`)*.
2. **Server:** BE chạy tại `http://localhost:51283`, FE chạy tại `http://localhost:5173`.
3. **Tiêu chuẩn kiểm tra chung:** Mở DevTools (**Network + Console**) — **0 lỗi HTTP `403` bất thường**, **0 lỗi JS runtime**.

| Email | Mật khẩu | Role (`code`) | Phạm vi |
| :--- | :-: | :--- | :--- |
| `admin@gmail.com` | `1` | `system_administrator` | IAM: Users, 5 Roles, Staff Assignments, Audit & Login Logs, Compensation Audit (Read-only) |
| `operations@gmail.com` | `1` | `business_operations_manager` | Toàn hệ thống: Overview, Facilities, Policies, Transfer Limits, Pricing, Promotions, Reports, Peak Hours, Shifts, Compensation Final Approve & Payout |
| `manager@gmail.com` | `1` | `facility_manager` | Cơ sở Thủ Đức (`HCM-TD`) |
| `manager1@gmail.com` | `1` | `facility_manager` | Cơ sở Cầu Giấy (`HN-CG`) |
| `staff@gmail.com` | `1` | `facility_staff` | Nhân viên Thủ Đức (test đổi ca 1-1) |
| `staff1@gmail.com` | `1` | `facility_staff` | Nhân viên Cầu Giấy |
| `customer@gmail.com` | `1` | `storage_customer` | Khách hàng (kiểm chứng tác động từ FE-A & AI Chatbot) |

---

## Bảng Ánh Xạ Wave `FE-A` ↔ Main Flows (`FlowProject/README.md`)

| Main Flow trong `FlowProject/README.md` | Hạng mục `FE-A` tương ứng | Wave |
| :--- | :--- | :---: |
| **Admin & Security** | RBAC 5 role, 3 console độc lập (`SYS-ADMIN` / `SYS-OPS` / `FACILITY`), Route Guards, Admin IAM, Audit & Login Logs, Admin Compensation Audit (chỉ đọc) | Wave 1 & 4 |
| **Flow 3: Rented Unit Management** *(Chuyển kho)* | Manager cơ sở nguồn duyệt/từ chối yêu cầu chuyển kho có snapshot phí & ràng buộc `customerAcceptedAt` (Group 1) | Wave 2 |
| **Flow 4: Business Rules, Fee & Revenue** | `/ops-overview`, `/ops-facilities`, `/ops-policies` + Dynamic Transfer Limits, `/ops-pricing` (PriceRange / FacilityRate / FeeRule), `/ops-promotions`, `/ops-reports` (+ CSV UTF-8 BOM), `/manager-pricing` | Wave 1 & 2 |
| **Flow 5: Facility Storage & Staff** | `/manager-shifts` dùng chung `Operations` + `Manager`, Giờ cao điểm 6 khung 4h (`PeakAccessHoursPanel` — Group 7), Đổi ca ngang 1-1 Staff ↔ Peer → Manager (Group 5) | Wave 3 |
| **Flow 7: Support & Issue** *(Bồi thường & Trợ lý AI)* | Compensation Claims (Group 3 — Option A): Manager đánh giá thủ công, Operations duyệt cuối & chi trả UNC, Admin chỉ đọc + AI Chatbot UI chuẩn Architectural Vault | Wave 4 + UI |

---

## 1. Admin & Security — RBAC 5 Role, Route Guards & IAM *(Wave 1)*

| Mã TC | Tài khoản | Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- | :--- |
| **TC-A01** | `admin@gmail.com` | `/login` → `/admin-users` | Đăng nhập và kiểm tra URL đích, Topbar, tab Network. | Redirect thẳng `/admin-users`. Topbar `SYS-ADMIN` chỉ có đúng **3 mục** (`Users & Roles`, `Audit & Login Logs`, `Compensation Audit`). Không có `FacilitySwitcher`, **0 lỗi `403`** (không polling `transfer-requests`). |
| **TC-A02** | `operations@gmail.com` | `/login` → `/ops-overview` | Đăng nhập và kiểm tra URL đích, Sidebar, tab Network. | Redirect thẳng `/ops-overview`. Sidebar `SYS-OPS` có đủ **8 mục**. Không có `FacilitySwitcher` trên `/ops-overview`, **0 lỗi `403`** (tắt polling `transfer-requests`). |
| **TC-A03** | `manager@gmail.com` | `/login` → `/manager-dashboard` | Đăng nhập và kiểm tra URL đích, `FacilitySwitcher`. | Redirect thẳng `/manager-dashboard`. `FacilitySwitcher` hiện đúng cơ sở `HCM-TD`. **0 lỗi `403`**. |
| **TC-A04** | `operations` → `manager` | `/manager-shifts` → `/manager-dashboard` | Đăng nhập `operations`, vào `/manager-shifts` chọn `HN-CG` (`facilityId=1`), đăng xuất, rồi đăng nhập ngay `manager@gmail.com` (`HCM-TD`). | Tải thẳng `HCM-TD`, **không** nháy cảnh báo `"You do not have manager authority for this facility."`, **0 request `403`** gọi nhầm `facilityId=1`. |
| **TC-A05** | `admin@gmail.com` | `/ops-overview`, `/ops-pricing`, `/manager-shifts` | Gõ trực tiếp các URL không thuộc quyền Admin. | `RequireAuth` chặn sạch (`Quyền truy cập bị giới hạn`), **0 request `403`**. |
| **TC-A06** | `operations@gmail.com` | `/admin-users`, `/admin-audit-log`, `/manager-transfer-requests` | Gõ trực tiếp các URL ngoài quyền Operations. | `RequireAuth` chặn sạch, **0 request `403`**. |
| **TC-A07** | `manager@gmail.com` | `/admin-users`, `/ops-overview`, `/ops-pricing`, `/ops-policies` | Gõ trực tiếp các URL ngoài quyền Manager. | `RequireAuth` chặn sạch, **0 request `403`**. |
| **TC-A08** | `staff@gmail.com` | `/manager-shifts`, `/ops-overview`, `/admin-users` | Gõ trực tiếp các URL quản trị khi đăng nhập Staff. | `RequireAuth` chặn sạch; nhãn role ở topbar hiện đúng `Facility Staff` (không hiện `System Operations`), **0 request `403`**. |
| **TC-A09** | `admin@gmail.com` | `/admin-users` | Lọc theo pill `Business Operations` → mở form **Tạo tài khoản mới** → kiểm tra dropdown Role. | Lọc đúng `operations@gmail.com`; dropdown Role có đủ 5 vai trò gồm `Business Operations Manager`. |
| **TC-A10** | `admin@gmail.com` | `/admin-users` | (a) Chọn Role `Business Operations Manager` / `System Administrator`; (b) Chọn `Facility Staff`, nhập password `1` (< 6 ký tự); (c) Nhập password `>= 6` ký tự và tạo. | (a) Không cho gửi `InitialFacilityId`. (b) BE trả `400 Validation.Failed` yêu cầu mật khẩu tối thiểu 6 ký tự. (c) Tạo tài khoản thành công, hiện trên danh sách. |
| **TC-A11** | `admin@gmail.com` | `/admin-users/:id` | Đổi Role và kiểm tra form gán cơ sở (`AdminStaffAssignmentForm`). | Đổi sang `Business Operations Manager` thành công; form gán cơ sở chỉ áp dụng cho `facility_staff` / `facility_manager`. |
| **TC-A12** | `admin@gmail.com` | `/admin-audit-log` | Xem cả 2 tab **Audit Logs** và **Login Histories**. | Cả 2 tab tải thành công (`200 OK`), hiển thị đầy đủ lịch sử thay đổi và đăng nhập. |

---

## 2. Flow 4 — Chính Sách, Transfer Limits Động, Bảng Giá, Phí, Khuyến Mãi & Báo Cáo *(Wave 1 & 2)*

| Mã TC | Tài khoản | Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- | :--- |
| **TC-F4-01** | `operations@gmail.com` | `/ops-facilities` | Xem danh sách cơ sở (`HN-CG`, `HCM-TD`) và mở chi tiết 1 cơ sở. | Tải thành công từ `/v1/operations/facilities`. Không có nút thu hồi gán nhân viên (quyền riêng của Admin). |
| **TC-F4-02** | `operations@gmail.com` | `/ops-policies` | Kiểm tra khối **Dynamic Transfer Limits** (`GET /v1/operations/policies/transfer-limits`). | Hiển thị đủ 4 tham số giới hạn (mặc định `2 / 2 / 7 / 24`) và trạng thái nguồn (`app_settings_default` / `database_policy`). |
| **TC-F4-03** | `operations@gmail.com` | `/ops-policies` | Chỉnh `maxTransfersPerAgreement` (vd `2` → `3`), nhập lý do, bấm **Lưu** và F5 lại trang. | `PUT /v1/operations/policies/transfer-limits` trả `200 OK`; sau F5 giữ đúng giá trị mới, ghi nhận lịch sử `versions`/`auditHistory`; bên `/manager-pricing` cũng phản ánh ngay giá trị mới. |
| **TC-F4-04** | `operations@gmail.com` | `/ops-policies` | Xem danh sách Policy Versions (gồm `unit_return`, `fee_waiver`, `transfer`) và tạo 1 phiên bản mới. | `POST /v1/operations/policies` gửi `content` dạng JSON string hợp lệ → lưu thành công, xuất hiện trong bảng. |
| **TC-F4-05** | `operations@gmail.com` | `/ops-pricing` *(Tab 1)* | Kiểm tra 8 loại kho `PriceRange`; thử sửa biên hợp lệ (`min <= max`) vs không hợp lệ (`min > max`). | Lưu hợp lệ thành công; `min > max` bị chặn và báo lỗi rõ ràng. |
| **TC-F4-06** | `operations@gmail.com` | `/ops-pricing` *(Tab 2)* | Chỉnh `FacilityRate` trong khung sàn–trần và kiểm tra **Đồng bộ hàng loạt (`bulk-sync`)**. | Lưu giá trong khung thành công; nhập ngoài khung bị BE từ chối kèm thông báo. |
| **TC-F4-07** | `operations@gmail.com` | `/ops-pricing` *(Tab 3)* | Kiểm tra `CROSS_FACILITY_PROCESSING_FEE`, 8 rule `OLD_UNIT_CLEANING_UT_1..8` (`facilityId: null`) và lịch sử sửa đổi; thử cập nhật 1 mức phí. | Tải đủ toàn bộ rule phí chuyển/vệ sinh; cập nhật qua `/v1/operations/pricing/transfer-processing-fee` & `/cleaning-fees` trả `200 OK` (0 lỗi `403`). |
| **TC-F4-08** | `operations@gmail.com` | `/ops-promotions` | Mở modal tạo khuyến mãi, cấu hình rules (`facility`, `unit_type`, `minimum_months` `1–12`), tạo mới và bật/tắt trạng thái. | Tạo khuyến mãi thành công; bật/tắt `active`/`inactive` cập nhật tức thì trên danh sách. |
| **TC-F4-09** | `operations@gmail.com` | `/ops-reports` | Lọc theo thời gian/cơ sở; kiểm tra KPI, `facilityPerformance`, `unitTypeBreakdown`, `rentalStatusBreakdown`; bấm **Xuất báo cáo CSV**. | Dữ liệu khớp bộ lọc; file `.csv` tải về đúng tên từ `Content-Disposition`, mở bằng Excel hiển thị tiếng Việt chuẩn UTF-8 BOM. |
| **TC-F4-10** | `manager@gmail.com` | `/manager-pricing` *(Tab 1)* | Kiểm tra khung giá sàn–trần và biểu giá `HCM-TD`. Lưu thử 1 giá **trong khung** và 1 giá **ngoài khung**. | Trong khung lưu `200 OK`; ngoài khung bị chặn kèm khoảng giá hợp lệ. |
| **TC-F4-11** | `manager@gmail.com` | `/manager-pricing` *(Tab 2 & 3)* | Mở tab **Biểu phí hệ thống (Chỉ đọc)** và **Chính sách & Giới hạn chuyển kho (Chỉ đọc)**. | Hiển thị đầy đủ rule phí, 4 giới hạn chuyển kho và policy ở chế độ **chỉ đọc** (không có nút ghi). |

---

## 3. Flow 3 — Duyệt Chuyển Kho 1 Phía & Ràng Buộc Đồng Thuận Phí *(Wave 2 — Group 1)*

| Mã TC | Tài khoản | Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- | :--- |
| **TC-F3-01** | `manager@gmail.com` | `/manager-transfer-requests` | Xem yêu cầu chuyển kho **chưa có `customerAcceptedAt`**. | Hiển thị snapshot `feeLines`, badge **Chờ khách chấp thuận phí**; nút **Duyệt** bị khóa (`disabled`). |
| **TC-F3-02** | `manager@gmail.com` vs `manager1@gmail.com` | `/manager-transfer-requests` | Mở cùng 1 yêu cầu chuyển kho liên cơ sở (`HCM-TD` → `HN-CG`) đã có `customerAcceptedAt`. | Chỉ Manager **cơ sở nguồn** (`HCM-TD`) thấy nút Duyệt/Từ chối khả dụng; Manager **cơ sở đích** (`HN-CG`) chỉ xem theo dõi. |
| **TC-F3-03** | `manager@gmail.com` | `/manager-transfer-requests` | Bấm **Từ chối (Reject)**: thử để trống lý do, sau đó nhập lý do hợp lệ và xác nhận. | Bắt buộc nhập lý do; khi nhập đủ lý do gửi `PUT /api/manager/transfer-requests/{id}/decide` thành công → trạng thái `rejected`. |

---

## 4. Flow 5 — Phân Ca Đa Cơ Sở, Giờ Cao Điểm (G7) & Đổi Ca Ngang 1-1 (G5) *(Wave 3)*

| Mã TC | Tài khoản | Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- | :--- |
| **TC-F5-01** | `operations@gmail.com` | `/manager-shifts` | Kiểm tra `FacilitySwitcher`, lịch trực tuần và thanh tab. | `FacilitySwitcher` hiển thị để đổi giữa `HN-CG` / `HCM-TD`; lịch trực tải sạch (`200 OK`); tab **Duyệt đổi ca 1-1** bị **ẨN** (chỉ của Manager); **0 lỗi `403`**. |
| **TC-F5-02** | `manager@gmail.com` | `/manager-shifts` | Chuyển qua lại giữa **Lịch phân ca tuần** và **Duyệt đổi ca 1-1**. | Cả 2 tab tải sạch (`200 OK`, 0 lỗi `403`). |
| **TC-F5-03** | `operations@gmail.com` | `/ops-overview` | Kiểm tra `PeakAccessHoursPanel` (mặc định toàn chuỗi) và đổi toggle **Ra/vào kho** ↔ **Tại quầy**. | Hiển thị biểu đồ cột chồng CSS đủ **6 khung 4h** (`00:00-04:00`..`20:00-24:00`), badge `per_facility`, 4 cột nhân sự thực tế, chuyển mượt giữa `granted`/`denied`/`error` và `checkInCount`/`checkOutCount`. |
| **TC-F5-04** | `manager@gmail.com` | `/manager-dashboard` | Kiểm tra `PeakAccessHoursPanel` cơ sở `HCM-TD` và bấm CTA **`Điều chỉnh phân ca`**. | Badge múi giờ `Asia/Ho_Chi_Minh` (không dịch theo browser); bấm CTA điều hướng sang `/manager-shifts?facilityId=...` đúng cơ sở. |
| **TC-F5-05** | `manager@gmail.com` & `operations@gmail.com` | `/manager-shifts` | Bấm mở/đóng khối thu gọn **Tham khảo giờ cao điểm (30 ngày gần nhất)** và thử đổi cơ sở ở `FacilitySwitcher`. | Mở đủ 6 khung giờ khớp cơ sở đang chọn; đổi cơ sở tự nạp lại dữ liệu. |
| **TC-F5-06** | `staff@gmail.com` | `/staff-shifts` | Mở `/staff-shifts` (hoặc bấm tab **Ca trực & Đổi ca** trên `/staff-dashboard`). | Tab `Ca trực & Đổi ca` mở bản đầy đủ: badge `My ID: #...`, danh sách ca trực (`200`), không trùng lịch thu gọn ở cột phải, khu vực **Yêu cầu đổi ca ngang 1-1** có đủ 2 tab `Nhận được` / `Đã gửi đi` (`200`). |
| **TC-F5-07** | `staff@gmail.com` | `/staff-shifts` | Kiểm tra nút **Đổi ca ngang** ở ca đã qua / dưới cutoff 12h vs ca `scheduled` hợp lệ. | Ca không đủ điều kiện khóa nút + tooltip giải thích; ca hợp lệ mở modal gửi yêu cầu (`targetEmployeeId`, `targetShiftId`, `reason`). |
| **TC-F5-08** | `staff` A → `staff` B → `manager@gmail.com` | `/staff-shifts` → `/manager-shifts` | (1) Staff A gửi đơn đổi ca 1-1 & thử hủy 1 đơn `pending_peer`; (2) Staff B vào tab `Nhận được` thử Từ chối 1 đơn và Chấp thuận 1 đơn; (3) Manager vào tab `Duyệt đổi ca 1-1` duyệt đơn `peer_accepted`. | Hủy → `cancelled`; Peer từ chối → `peer_rejected`; Peer chấp thuận → `peer_accepted`; Manager chỉ duyệt được đơn `peer_accepted` → `manager_approved` và **Shift Roster tự tải lại** với 2 ca đã đổi người. |

---

## 5. Flow 7 — Bồi Thường Hàng Hóa 5 Role (G3 — Phương Án A) & Trợ Lý AI *(Wave 4 + UI)*

> **Bắt buộc bảo toàn:** Không auto-tính/auto-cap tiền bồi thường (`G3-POLICY-01`), tách hẳn khỏi `Refunds`, và không sửa Điều 6 trong `ManagerAgreementDetailPage.jsx` (`G3-LEGAL-01`).

### 5.1. Compensation Claims (`Manager` → `Operations` → `Admin`)

| Mã TC | Tài khoản | Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- | :--- |
| **TC-F7-01** | `manager@gmail.com` | `/manager-compensation-claims` | Kiểm tra danh sách và mở chi tiết 1 hồ sơ bồi thường (so sánh với `/manager-refund-approvals`). | Tách biệt hoàn toàn khỏi Refunds; chỉ hiện hồ sơ `HCM-TD`; hiển thị 4 thẻ tiền tách bạch, cảnh báo `hasUnverifiedItems`, xem `storedItemsSnapshotJson`, chứng cứ, biên bản Staff và `auditTrail` UTF-8. **Không** có nút Duyệt cuối hay Ghi nhận chi trả. |
| **TC-F7-02** | `manager@gmail.com` | `/manager-compensation-claims` | Upload chứng cứ, nhập thủ công `assessedAmount`, `offsetProposedAmount` và gửi đánh giá (`readyForFinalApproval`). | Upload thành công; FE không tự tính/áp trần số tiền nhập; gửi đánh giá thành công lên hàng chờ Operations. |
| **TC-F7-03** | `operations@gmail.com` | `/ops-compensation-claims` | Lọc theo cơ sở / trạng thái / `offsetConsentStatus`. Mở hồ sơ đang `pending_customer_consent`. | Lọc mượt toàn hệ thống; nút **Duyệt cuối** bị **chặn** kèm cảnh báo rõ khi khách chưa đồng thuận cấn trừ. |
| **TC-F7-04** | `operations@gmail.com` | `/ops-compensation-claims` | Thử 3 quyết định trên hồ sơ đủ điều kiện: **Trả đánh giá lại**, **Từ chối**, **Duyệt cuối**. | Trả lại → quay về Manager kèm lý do; Từ chối → `rejected` (bắt buộc lý do); Duyệt cuối → `approved` (nhập thủ công, không auto-cap). |
| **TC-F7-05** | `operations@gmail.com` | `/ops-compensation-claims` | Ghi nhận chi trả trên hồ sơ `approved`: (a) chưa có ảnh UNC; (b) chi đợt 1 (`partially_settled`); (c) chi đợt 2 (`settled`); (d) cấn trừ 100% (`0đ`). | (a) Bắt buộc chứng từ UNC khi chi tiền; (b) & (c) cộng dồn tiến độ chi thực tế ở thẻ số 4; (d) cho phép ghi nhận `0đ` khi cấn trừ 100%; bên `/manager-refund-approvals` **không** sinh dòng mới. |
| **TC-F7-06** | `admin@gmail.com` | `/admin-compensation-claims` | Xem danh sách và chi tiết hồ sơ bồi thường. | Hiện rõ badge **`CHỈ ĐỌC (READ-ONLY)`**, đủ 4 cột/thẻ tiền tách bạch & `auditTrail`; **0 nút ghi/duyệt/chi trả/upload**. |
| **TC-F7-07** | `manager@gmail.com` | `/manager-agreements/:id` | Cuộn tới **Điều 6** trên trang chi tiết hợp đồng. | Nội dung pháp lý Điều 6 nguyên vẹn 100% (`G3-LEGAL-01`). |

### 5.2. Giao Diện Trợ Lý AI Three Knight (`feat/fe-ai-customer-support`)

| Mã TC | Thiết bị / Chế độ | Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :--- | :--- | :--- | :--- |
| **TC-AI-01** | Desktop `1440x900` (Light & Night Shift) | `/` | Quan sát góc phải dưới khi đóng và khi bấm mở **`Trợ lý AI`**. | Không còn linh vật chibi, không bong bóng manga, không còn thanh nổi FB/Zalo/Phone. Nút `#18181B` nằm gọn góc phải dưới (`right-6 bottom-6`); khi mở nút launcher ẩn sạch, header phẳng `#18181B` **`Trợ lý Three Knight`**, tối đa 3 câu hỏi gợi ý, thanh cuộn ở đầu lời chào, nhấn `Escape` đóng & trả focus chuẩn. |
| **TC-AI-02** | Mobile `390x844` | `/` | Mở chatbot trên màn hình mobile. | Launcher biến mất khi mở (**0 đè lên ô nhập**); tiêu đề không cắt cụt; `<textarea>`, nút Gửi `40x40px` và thanh **`0789 472 868` · `Zalo` · `Gửi hỗ trợ` · `0/1000`** vừa gọn khung hình (`100dvh`). |
| **TC-AI-03** | Desktop & Mobile | `/` | (a) Gõ tiếng Việt Telex/VNI nhấn `Enter` lúc chọn dấu (`isComposing`); (b) Bấm Reset; (c) Tắt BE rồi mở/gửi tin. | (a) Không gửi sớm câu dở dang, `<textarea>` không mất focus khi chờ AI. (b) Hiện xác nhận 2 bước (`Xóa chat` / `Hủy`). (c) Hiện `role="alert"` có nút **`Thử lại`**, **`Sửa lại`** và **`Gửi yêu cầu hỗ trợ`**. |
