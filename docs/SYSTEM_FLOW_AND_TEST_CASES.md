# Tài Liệu Review Luồng Nghiệp Vụ & Bộ Test Case Toàn Hệ Thống (`FE-A` + `FE-B`)

> **Hệ thống:** Three Knight — Smart Self-Storage Management System  
> **Mục đích:** Tài liệu chuẩn để demo, review end-to-end toàn bộ 8 luồng nghiệp vụ chính trên Frontend và đối chiếu rõ phần việc giữa **`FE-A`** (Management / Operations / Admin / Shifts / AI UI) và **`FE-B`** (Customer / Staff / Notification / Stored Items / Check-in Coverage / Claim Intake).

---

## 1. Tổng Quan Phân Quyền 5 Vai Trò & Bản Đồ Hệ Thống

### 1.1. Sơ Đồ Luồng Tương Tác Tổng Thể (5 Actors)

```mermaid
flowchart LR
    Admin["System Administrator<br/>(IAM, 5 Roles, Scope, Audit)"]
    Ops["Business Operations Manager<br/>(Policies, Limits, Pricing, Reports,<br/>Shifts, Compensation Final & Payout)"]
    Mgr["Facility Manager<br/>(Scoped Pricing, Transfer Approve,<br/>Shift Swaps, Peak Hours, Claim Assess)"]
    Staff["Facility Staff<br/>(QR Check-in, Inspections,<br/>Stored Items Verify, Shift Swap, Claim Report)"]
    Cust["Storage Customer<br/>(Book Online, VietQR, PIN/QR,<br/>Inventory, Transfer, Tickets, Claim)"]

    Admin -->|"Cấp quyền & gán cơ sở"| Ops
    Admin -->|"Gán phạm vi cơ sở"| Mgr
    Admin -->|"Gán phạm vi cơ sở"| Staff
    Ops -->|"Khung giá, Phí, Transfer Limits, Ca trực"| Mgr
    Mgr -->|"Phân ca, Duyệt đổi ca, Giao ticket"| Staff
    Cust -->|"Đặt kho, Check-in, Chuyển kho, Ticket, Claim"| Staff
    Staff -->|"Bàn giao, Xác minh đồ, Biên bản sự cố"| Mgr
    Mgr -->|"Đề xuất bồi thường"| Ops
    Ops -.->|"Audit chỉ đọc"| Admin
```

### 1.2. Ma Trận Phân Quyền & Chủ Sở Hữu FE (`FE-A` / `FE-B`)

| Luồng nghiệp vụ | Customer | Staff | Facility Manager | Operations Manager | System Admin | Chủ sở hữu |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: |
| **Flow 1:** Khám phá, Báo giá & Đặt chỗ Online (VietQR) | **X** | | | | | `FE-B` |
| **Flow 2:** Check-in, Bàn giao & Hỗ trợ Check-in khẩn (G6) | **X** | **X** | **X** *(nhận alert)* | | | `FE-B` |
| **Flow 3:** Quản lý Kho đang thuê, Hàng lưu kho (G4) & Chuyển kho (G1) | **X** | **X** *(xác minh)* | **X** *(nguồn duyệt)* | | | `FE-B` + `FE-A` |
| **Flow 4:** Chính sách, Transfer Limits động, Giá, Phí, KM & Báo cáo | | | **X** *(giá cơ sở)* | **X** *(toàn chuỗi)* | | `FE-A` |
| **Flow 5:** Cơ sở, Phân ca đa cơ sở, Đổi ca 1-1 (G5) & Giờ cao điểm (G7) | | **X** *(đổi ca)* | **X** *(duyệt đổi ca)* | **X** *(xếp ca/peak)* | | `FE-A` |
| **Flow 6:** Gia hạn, Trả kho (Check-out), Hoàn cọc & Quá hạn | **X** | **X** | **X** | | | `FE-B` + `FE-A` |
| **Flow 7:** Support Ticket & Bồi thường hàng hóa 5 Role (G3 — Option A) | **X** | **X** | **X** *(đánh giá)* | **X** *(duyệt & chi)* | **X** *(chỉ đọc)* | `FE-B` + `FE-A` |
| **Flow 8:** Admin IAM, Audit Logs, Thông báo SignalR & Trợ lý AI | **X** *(Notif/AI)* | **X** *(Notif)* | **X** *(Notif)* | **X** *(Notif)* | **X** *(IAM/Notif)* | `FE-A` + `FE-B` |

### 1.3. Danh Sách 7 Tài Khoản Demo *(Mật khẩu chung: `1`)*

| Email | Mật khẩu | Role (`code`) | Trang mặc định sau login | Phạm vi |
| :--- | :-: | :--- | :--- | :--- |
| `admin@gmail.com` | `1` | `system_administrator` | `/admin-users` | Chỉ IAM, gán 5 Role, gán cơ sở Staff/Manager, Audit & Login Logs, Compensation Audit (Read-only) |
| `operations@gmail.com` | `1` | `business_operations_manager` | `/ops-overview` | Toàn chuỗi: Facilities, Policies, Transfer Limits, Pricing, Promotions, Reports, Peak Hours, Shifts, Compensation Final & Payout |
| `manager@gmail.com` | `1` | `facility_manager` | `/manager-dashboard` | Cơ sở Thủ Đức (`HCM-TD`) |
| `manager1@gmail.com` | `1` | `facility_manager` | `/manager-dashboard` | Cơ sở Cầu Giấy (`HN-CG`) |
| `staff@gmail.com` | `1` | `facility_staff` | `/staff-dashboard` | Nhân viên Thủ Đức *(đã check-in ca hôm nay)* |
| `staff1@gmail.com` | `1` | `facility_staff` | `/staff-dashboard` | Nhân viên Cầu Giấy *(đã check-in ca hôm nay)* |
| `customer@gmail.com` | `1` | `storage_customer` | `/` | Khách hàng *(có HĐ quá hạn mẫu `A-101` nếu chạy `Setup_Deploy_Seed.sql`)* |

> **Chuẩn bị môi trường trước khi review:** Chạy `DB/ThreeKnightStorage_SQLServer_CleanInstall.sql` + `DB/Setup_Deploy_Seed_V2.sql` *(hoặc `DB/Setup_Deploy_Seed.sql` để có giá test `1.000đ – 2.000đ`)* → chạy BE (`http://localhost:51283`) → chạy FE (`http://localhost:5174`).

---

## 2. Review Chi Tiết Từng Luồng Nghiệp Vụ & Bộ Test Case Đầy Đủ

---

### Flow 1 — Khám Phá, Báo Giá & Đặt Chỗ Trực Tuyến (`FE-B`)

```mermaid
flowchart LR
    A["Khách duyệt /units & /storage-detail"] --> B["Chọn ngày thuê → Check ca trực (G6)"]
    B --> C["Tạo đơn /checkout (Giữ kho 15p)"]
    C --> D["Thanh toán VietQR"]
    D --> E["Nhận Reservation Code + QR Check-in"]
```

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-01** | `FE-B` | Guest / Customer (`/units`, `/storage-detail`) | Lọc ô kho theo cơ sở (`HCM-TD`, `HN-CG`), loại kho (khô/lạnh/sưởi), kích thước và mức giá; bấm xem chi tiết 1 ô kho trống. | Hiển thị đúng giá công bố theo cấu hình của Operations/Manager, thông số kích thước và trạng thái trống theo thời gian thực. |
| **TC-02** | `FE-B` | Customer (`/checkout`) | Chọn ngày bắt đầu nhận kho không có ca trực được phân công (`hasAssignedShiftOnDate === false`) vs ngày có ca trực. | Ngày chưa có ca trực hiện **banner cảnh báo vàng** + khung giờ ca trực dự kiến `shiftsOnDate` (G6); khách vẫn tiếp tục đặt được bình thường. |
| **TC-03** | `FE-B` | Customer (`/checkout` → `/reservations/:id`) | Tạo đơn đặt kho (yêu cầu hồ sơ có đủ SĐT & CCCD), kiểm tra đồng hồ giữ chỗ `15 phút` và hoàn tất thanh toán VietQR. | Đơn chuyển trạng thái đã xác nhận, sinh `Reservation Code` và mã QR bàn giao tại `/reservations/:id`. |
| **TC-04** | `FE-B` | Staff (`/walk-in`, `/staff-walk-in`, `/staff-booking`) | Thử truy cập trực tiếp các đường dẫn đặt chỗ tại quầy (Walk-in Booking). | Tất cả route walk-in tự redirect về `/staff-dashboard` (hệ thống chỉ nhận đặt chỗ trực tuyến). |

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

### Flow 3 — Quản Lý Kho Đang Thuê, Hàng Lưu Kho (G4) & Chuyển Kho Có Thu Phí (G1) (`FE-B` + `FE-A`)

```mermaid
flowchart LR
    A["Customer /storage-pass<br/>Xem Inventory KHÔNG cần nhập PIN (G4)"] --> B["Thêm / sửa danh sách đồ lưu kho<br/>(badge unverified)"]
    B --> C["Staff / Manager xác minh thực tế<br/>sau Inspection completed → verified"]
    A --> D["Customer yêu cầu Chuyển kho<br/>Xem báo giá feeLines tách dòng (G1)"]
    D --> E["Khách chấp thuận phí<br/>(customerAcceptedAt)"]
    E --> F["Manager CƠ SỞ NGUỒN duyệt 1 phía<br/>/manager-transfer-requests (FE-A)"]
```

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-09** | `FE-B` | Customer (`/storage-pass`) | Truy cập phần **Inventory (Hàng lưu kho)** khi **chưa** nhập mã PIN mở khóa ô kho. | Xem và quản lý được danh sách đồ ngay lập tức, **không** bị bắt nhập PIN (tránh tạo log `access_events` giả làm nhiễu biểu đồ G7). |
| **TC-10** | `FE-B` | Customer (`/storage-pass`) → Staff/Manager | Thêm/sửa món đồ (không bị giới hạn quota theo loại kho), xem lịch sử `items/history`; đăng nhập Staff/Manager kiểm tra nút **Xác minh thực tế**. | Món mới mang badge `unverified`; xem lịch sử thay đổi đầy đủ; nút **Xác minh thực tế** chỉ khả dụng khi đã có `Inspection completed` → chuyển badge `verified`. |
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
| **TC-F4-19** | `FE-A` | Operations (`/ops-promotions`) | Mở modal tạo khuyến mãi với rules (`facility`, `unit_type`, `minimum_months` `1–12`), tạo mới và bật/tắt trạng thái. | Tạo khuyến mãi thành công, bật/tắt trạng thái cập nhật ngay trên bảng. |
| **TC-20** | `FE-A` | Operations (`/ops-reports`) | Đổi bộ lọc, xem KPI / `facilityPerformance` / `unitTypeBreakdown` / `rentalStatusBreakdown` và bấm **Xuất báo cáo CSV**. | Dữ liệu khớp bộ lọc; file `.csv` mở bằng Excel hiển thị tiếng Việt có dấu hoàn hảo (UTF-8 BOM). |
| **TC-21** | `FE-A` | Manager (`/manager-pricing`) | Tab 1: lưu thử 1 giá **trong khung** sàn–trần và 1 giá **ngoài khung**. Tab 2 & 3: kiểm tra FeeRules & Policies/Transfer Limits. | Trong khung lưu `200 OK`; ngoài khung bị chặn kèm khoảng giá hợp lệ; Tab 2 & 3 hoàn toàn **chỉ đọc**. |

---

### Flow 5 — Phân Ca Đa Cơ Sở, Giờ Cao Điểm (G7) & Đổi Ca Ngang 1-1 (G5) (`FE-A`)

```mermaid
flowchart LR
    A["PeakAccessHoursPanel (G7)<br/>6 khung 4h: Access vs Counter (Check-in/Out)"] -->|"CTA: Điều chỉnh phân ca"| B["/manager-shifts<br/>(Dùng chung Operations + Manager)"]
    C["Staff A /staff-shifts<br/>Gửi yêu cầu đổi ca 1-1 (G5)"] --> D["Staff B (Đồng nghiệp)<br/>Tab Nhận được: Chấp thuận / Từ chối"]
    D -- "peer_accepted" --> E["Facility Manager<br/>Tab Duyệt đổi ca 1-1 → Tự reload Roster"]
```

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-22** | `FE-A` | Operations (`/manager-shifts`) | Mở trang phân ca, đổi cơ sở trên `FacilitySwitcher` (`HN-CG` ↔ `HCM-TD`), kiểm tra các tab hiện có. | `FacilitySwitcher` hiển thị và đổi cơ sở mượt; lịch phân ca tải sạch (`200 OK`); tab **Duyệt đổi ca 1-1** bị **ẨN** với Operations; **0 lỗi `403`**. |
| **TC-23** | `FE-A` | Operations (`/ops-overview`) & Manager (`/manager-dashboard`, `/manager-shifts`) | Kiểm tra `PeakAccessHoursPanel`: đổi toggle **Ra/vào kho (`Access`)** ↔ **Tại quầy (`Counter`)**, kiểm tra badge múi giờ, bấm CTA **`Điều chỉnh phân ca`** và mở khối thu gọn trên `/manager-shifts`. | Hiển thị biểu đồ cột chồng đủ **6 khung 4h** (`00:00-04:00`..`20:00-24:00`), badge `per_facility` (Ops) / `Asia/Ho_Chi_Minh` (Manager — không dịch theo browser), 4 cột nhân sự thực tế + cảnh báo thiếu ca; bấm CTA đi đúng `/manager-shifts?facilityId=...`. |
| **TC-24** | `FE-A` | Staff (`/staff-shifts`) | Mở `/staff-shifts` (hoặc tab **Ca trực & Đổi ca** trên `/staff-dashboard`). Kiểm tra ca hợp lệ vs ca sát giờ/đã qua. | Hiện badge `My ID: #...`, danh sách ca trực (`200`), ẩn widget lịch thu gọn ở cột phải, khu vực **Yêu cầu đổi ca ngang 1-1** có 2 tab `Nhận được` / `Đã gửi đi`. Ca dưới cutoff 12h/đã qua khóa nút kèm tooltip giải thích. |
| **TC-25** | `FE-A` | Staff A → Staff B → Manager | (1) Staff A tạo yêu cầu đổi ca 1-1 (và thử hủy 1 đơn `pending_peer`); (2) Staff B chấp thuận (`peer_accepted`) / từ chối (`peer_rejected`); (3) Manager vào `/manager-shifts` → tab **Duyệt đổi ca 1-1** duyệt đơn `peer_accepted`. | Chỉ Manager duyệt được đơn `peer_accepted` (không duyệt ngang `pending_peer`); duyệt xong chuyển `manager_approved` và **Shift Roster tự tải lại** với 2 ca đã hoán đổi nhân viên. |

---

### Flow 6 — Gia Hạn, Trả Kho (Check-out), Hoàn Cọc & Xử Lý Quá Hạn (`FE-B` + `FE-A`)

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-26** | `FE-B` | Customer (`/my-units`, `/billing`) | Kiểm tra hợp đồng quá hạn mẫu (`AGR-HCM-OVERDUE-01` ô `A-101`): xem banner cảnh báo đỏ, kiểm tra trạng thái mã PIN và thanh toán gia hạn/hóa đơn nợ. | Banner đỏ hiển thị rõ số tiền quá hạn; **mã PIN bị tạm khóa** cho tới khi thanh toán xong; thanh toán thành công tự gia hạn và mở lại PIN. |
| **TC-27** | `FE-B` + `FE-A` | Customer (`/my-units`) → Staff (`/staff-move-outs`) → Manager (`/manager-expiring-contracts`, `/manager-refund-approvals`, `/manager-delinquent-cases`) | Khách gửi yêu cầu trả kho → Staff kiểm tra trả kho & đề xuất phụ phí hư hỏng/vệ sinh (nếu có) → Manager duyệt đề xuất phí (`/manager-charge-proposals`) và duyệt hoàn cọc kèm ảnh chuyển khoản (`/manager-refund-approvals`). | Ô kho chuyển trạng thái sạch (`cleaning` → `available`), hoàn cọc/thu nợ cọc âm được đối soát chính xác và tách biệt hoàn toàn với luồng Compensation Claims. |

---

### Flow 7 — Support Ticket & Bồi Thường Hàng Hóa 5 Role (G3 — Phương Án A) (`FE-B` + `FE-A`)

```mermaid
flowchart LR
    C["Customer /compensation-claims (FE-B)<br/>Tạo đơn (unverified / claim_only)<br/>& phản hồi đồng thuận cấn trừ"] --> S["Staff /staff-dashboard (FE-B)<br/>Lập biên bản hiện trường + chứng cứ<br/>(KHÔNG định giá)"]
    S --> M["Manager /manager-compensation-claims (FE-A)<br/>Đánh giá thủ công (KHÔNG duyệt cuối)"]
    M --> O["Operations /ops-compensation-claims (FE-A)<br/>Duyệt cuối / Từ chối / Trả lại<br/>& Ghi nhận chi trả kèm UNC"]
    O -.-> A["Admin /admin-compensation-claims (FE-A)<br/>Kiểm toán CHỈ ĐỌC 4 khoản tiền + Audit Trail"]
```

> ⚠️ **2 quy tắc cứng cần kiểm tra khi review Flow 7:**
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

### Flow 8 — Admin IAM, Route Guards, Thông Báo Realtime (SignalR) & Trợ Lý AI (`FE-A` + `FE-B`)

| Mã TC | Owner | Role & Route | Các bước thực hiện | Kết quả kỳ vọng |
| :--- | :-: | :--- | :--- | :--- |
| **TC-34** | `FE-A` | 5 Role (đăng nhập lần lượt) | Kiểm tra redirect mặc định, thanh điều hướng 3 console (`SYS-ADMIN` 3 mục / `SYS-OPS` 8 mục / `FACILITY`), và thử gõ URL chéo vai trò + test đổi phiên `operations` (`HN-CG`) → `manager` (`HCM-TD`). | Đúng trang đích từng role, **0 lỗi `403`**, không nháy cảnh báo sai cơ sở khi chuyển từ Operations sang Manager, route chéo bị `RequireAuth` chặn tại client. |
| **TC-35** | `FE-A` | Admin (`/admin-users`, `/admin-audit-log`) | Tạo user mới role `Business Operations Manager` (kiểm tra ẩn `InitialFacilityId` và rule mật khẩu `>= 6` ký tự), gán cơ sở Staff/Manager, xem cả 2 tab Audit Logs & Login Histories. | Tạo/cập nhật user 5 role hoạt động chuẩn; Audit Logs và Login Histories tải đủ (`200 OK`). |
| **TC-36** | `FE-B` | Cả 5 Role (`Header` / `AdminTopbar` → `/notifications`) | Trigger 1 sự kiện nghiệp vụ (vd đổi chính sách, duyệt transfer, gửi ticket khẩn) → quan sát chuông `NotificationBell` (SignalR), bấm đánh dấu đã đọc (`read` / `read-all`), bấm deep-link và F5 trang. | Chuông cập nhật unread badge realtime không cần F5; đánh dấu đã đọc bền vững sau F5; bấm thông báo dẫn đúng route theo role. |
| **TC-37** | `FE-A` | Guest / Customer (`/` trên Desktop `1440x900` & Mobile `390x844`, Light & Night Shift) | Kiểm tra nút **`Trợ lý AI`** góc phải dưới, mở khung chat, kiểm tra gợi ý/chân trang Hotline-Zalo-Gửi hỗ trợ, gõ tiếng Việt Telex/VNI (`isComposing`), nhấn `Escape`, thử Reset 2 bước và test khi tắt BE. | Giao diện phẳng chuẩn Architectural Vault (`#18181B`, khiên hình học, không còn chibi/manga/thanh nổi FB-Zalo-Phone); ẩn launcher khi mở (**0 đè trên Mobile `390x844`**); `Escape` đóng & trả focus chuẩn; IME tiếng Việt không gửi sớm; lỗi mạng có nút **`Thử lại` / `Sửa lại` / `Gửi yêu cầu hỗ trợ`**. |

---

## 3. Checklist Demo Nhanh 15 Phút Cho Reviewer (Đi Trọn 5 Role)

1. **`admin@gmail.com` / `1`:** Mở `/admin-users` (tạo thử user `Business Operations Manager` mật khẩu `>=6` ký tự) → `/admin-audit-log` (2 tab) → `/admin-compensation-claims` (`CHỈ ĐỌC`) → thử gõ `/ops-overview` & `/manager-shifts` (bị chặn, 0 lỗi `403`).
2. **`operations@gmail.com` / `1`:** Mở `/ops-overview` (KPI + `PeakAccessHoursPanel` 6 khung 4h) → `/ops-policies` (chỉnh Transfer Limits động) → `/ops-pricing` (3 tab + phí chuyển/vệ sinh `facilityId: null`) → `/ops-reports` (tải CSV mở Excel tiếng Việt) → `/manager-shifts` (đổi `HN-CG`/`HCM-TD`, ẩn tab duyệt đổi ca) → `/ops-compensation-claims` (duyệt cuối & chi trả UNC).
3. **`manager@gmail.com` / `1`:** Mở `/manager-dashboard` (`HCM-TD` + Peak Hours + CTA `Điều chỉnh phân ca`) → `/manager-pricing` (sửa giá trong khung + 2 tab chỉ đọc) → `/manager-transfer-requests` (duyệt 1 phía sau `customerAcceptedAt`) → `/manager-shifts` (2 tab Roster & Duyệt đổi ca 1-1) → `/manager-compensation-claims` (đánh giá thủ công, tách riêng `Refunds`).
4. **`staff@gmail.com` / `1`:** Mở `/staff-dashboard` (Check-in QR, xác minh `stored_items`, lập biên bản hiện trường Claim không định giá) → `/staff-shifts` (tab `Ca trực & Đổi ca`, tạo/nhận lời mời đổi ca 1-1).
5. **`customer@gmail.com` / `1`:** Mở `/` (test Trợ lý AI Desktop & Mobile `390x844` + `Escape`) → `/units` & `/checkout` (cảnh báo ca trực G6) → `/storage-pass` (xem Inventory **không** bắt nhập PIN) → `/my-units` (HĐ quá hạn `A-101` + báo giá phí chuyển kho) → `/compensation-claims` (tạo đơn + đồng thuận cấn trừ) → `/notifications` (SignalR + F5).
