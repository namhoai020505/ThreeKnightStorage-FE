# Kịch Bản Demo Đồ Án — Three Knight Storage (Hệ Thống Kho Tự Quản Thông Minh 24/7)

> **Mục đích:** Tài liệu hướng dẫn thao tác trực tiếp từng bước (click-by-click) giúp bạn demo mượt mà toàn bộ 8 luồng nghiệp vụ chính, điểm mạnh kỹ thuật/bảo mật và trả lời tự tin các câu hỏi phản biện từ giảng viên.

---

## 0. Checklist Chuẩn Bị Trước Khi Demo (3–5 phút)

### Khởi động hệ thống (Local hoặc Link Deploy)
- **Backend (.NET 8):**
  ```powershell
  dotnet run --project SelfStorageSystem-BE\BE\ThreeKnightStorage\ThreeKnightStorage.csproj
  ```
  - Swagger / API: `http://localhost:51283/swagger`
- **Frontend (React + Vite):**
  ```powershell
  npm --prefix SelfstorageSystem-FE\FE run dev
  ```
  - Web App: `http://localhost:5173`
- **Kiểm tra nhanh bộ Test tự động trước giờ G (có thể show live cho thầy xem):**
  ```powershell
  npm --prefix SelfstorageSystem-FE\FE run test:unit
  ```
  *(Kết quả chuẩn: **29/29 PASS** — kiểm tra Guardrail G6, Điều 6 hợp đồng, RBAC 5 vai trò, CCCD 63 tỉnh/thành, PCCC định kỳ, i18n JSON parity.)*

### Mẹo chia cửa sổ trình duyệt để demo KHÔNG bị đăng xuất/đăng nhập liên tục
Mở sẵn **3 cửa sổ / Profile trình duyệt** (hoặc 1 tab thường + 1 tab ẩn danh):
1. **Cửa sổ 1:** Khách hàng (`Storage Customer`)
2. **Cửa sổ 2:** Nhân viên tại quầy (`Facility Staff`)
3. **Cửa sổ 3:** Quản lý (`Facility Manager` / chuyển sang `Business Operations Manager` & `Admin` khi tới Flow 4 & 8)

---

## 1. Bảng 5 Vai Trò (RBAC) & Tài Khoản Demo

| Vai trò | Email mẫu (Seed) | Mật khẩu | Trang đích mặc định | Phạm vi nghiệp vụ |
| :--- | :--- | :---: | :--- | :--- |
| **Customer** | `customer@gmail.com` | `1` | `/` → `/units` | Tìm kho, đặt thuê, VietQR, xem thẻ QR, đổi/quên PIN, khai báo đồ đạc, gia hạn, trả kho, khiếu nại |
| **Facility Staff** | `staff@gmail.com` | `1` | `/staff-dashboard` | Quét QR & đối chiếu CCCD (KYC), bàn giao kho, kiểm tra PCCC định kỳ, xử lý ticket, nghiệm thu trả kho |
| **Facility Manager** | `manager@gmail.com` | `1` | `/manager-dashboard` | Sơ đồ ô kho, xếp ca trực tuần, giao kiểm tra PCCC định kỳ, duyệt chuyển kho, duyệt phụ phí/hoàn cọc, xử lý nợ quá hạn |
| **Business Ops Manager** | `operations@gmail.com` | `1` | `/ops-overview` | Cấu hình khung giá, chính sách phí/cọc, khuyến mãi/voucher, báo cáo doanh thu & lấp đầy (Occupancy) |
| **System Administrator** | `admin@gmail.com` | `1` | `/admin-users` | Quản lý tài khoản & phân quyền 5 vai trò (IAM), nhật ký kiểm toán (`Audit Log`) & xuất CSV |

> **Dữ liệu CCCD hợp lệ chuẩn Nghị định 137/2015/NĐ-CP để test Đăng ký / Hồ sơ / KYC:**
> - ✅ Hợp lệ: `079200123456` (TP.HCM • Nam • 2000), `001195000001` (Hà Nội • Nữ • 1995), `048304987654` (Đà Nẵng • Nữ • 2004)
> - ❌ Không hợp lệ (để test chặn lỗi): `003200123456` (sai mã tỉnh), `079299123456` (năm sinh tương lai), `079200000000` (cấm 6 số `000000`), `079123456` (chỉ có 9 số)

---

## 2. Kịch Bản Demo Chi Tiết Từng Luồng (Thời lượng gợi ý: 12–15 phút)

### Flow 1: Đăng Ký, Xác Thực CCCD & Đặt Thuê Kho Online (2 phút)
- **Tài khoản:** Guest → `customer@gmail.com`
- **Đường dẫn:** `/` → `/register` → `/units` → `/storage-detail` → `/checkout`
- **Các bước thao tác:**
  1. Tại **Trang chủ (`/`)**, giới thiệu nhanh tổng quan, nút chuyển **Sáng / Tối (Night Shift)**, chuyển ngôn ngữ **VIE / ENG** (tách file `vi.json` / `en.json` chuẩn i18n) và **Trợ lý AI Three Knight** góc phải dưới.
  2. Mở **`/register`**: gõ thử CCCD sai (`003200123456`) → hệ thống báo ngay sai mã tỉnh; sửa thành `079200123456` → hiện dòng xanh **`✓ Hợp lệ — TP. Hồ Chí Minh • Nam • Năm sinh 2000`**.
  3. Đăng nhập `customer@gmail.com` (mở DevTools Network tab để chỉ cho thầy thấy mật khẩu được **mã hóa đầu cuối `enc:v2:` ECDH-P256 + AES-256-GCM** trước khi gửi lên server, token trả về là **JWE 5 phần** và CCCD trong `/auth/login` bị che thành `********xxxx`).
  4. Vào **`/units`**: lọc theo Cơ sở, Loại kho (Kho khô / Kho lạnh / Kho kiểm soát nhiệt độ), Diện tích → chọn 1 ô kho trống sang **`/storage-detail`**.
  5. Chọn ngày bắt đầu thuê & thời hạn (1–12 tháng) → xem báo giá tự động (tiền thuê, tiền cọc hoàn lại, khuyến mãi, VAT) + **Lịch ca trực nhân viên (`ShiftCoverageNotice`)** của ngày nhận kho.
  6. *(Nếu tài khoản chưa có SĐT/CCCD)* chỉ cho thầy thấy hệ thống **chặn nút Đặt thuê kho** và yêu cầu cập nhật CCCD 12 số tại `/profile` trước.
  7. Tick đồng ý điều khoản → bấm **Xác nhận thuê kho ngay** → sang **`/checkout`** hiển thị **đồng hồ giữ chỗ 15 phút** + mã **VietQR / PayOS**.
- **Nói với thầy chỗ này:** *"Hệ thống đặt thuê 100% online (route `/walk-in` tạo đơn tại quầy đã khóa cứng), có giữ chỗ chống đặt trùng (concurrency hold 15 phút), và bắt buộc xác thực cấu trúc CCCD 63 tỉnh/thành theo Nghị định 137/2015."*

---

### Flow 2: Check-in Nhận Kho Tại Quầy — Quét QR, Đối Chiếu CCCD & Bàn Giao (2 phút)
- **Tài khoản:** `customer@gmail.com` & `staff@gmail.com`
- **Đường dẫn:** Customer `/storage-pass` | Staff `/staff-dashboard` (tab **Check-in / Tra cứu**)
- **Các bước thao tác:**
  1. Ở cửa sổ **Customer** (`/storage-pass` hoặc `/access-control`): với đơn chưa check-in vật lý, chỉ cho thầy thấy **Chốt chặn bảo mật G6** — **KHÔNG lộ mã PIN mở cửa** trước khi nhân viên xác nhận tại quầy; chỉ hiển thị **Thẻ QR Check-in (`v1...`)** và trạng thái ca trực (nếu ngoài ca có nút **Yêu cầu hỗ trợ check-in khẩn**).
  2. Chuyển sang cửa sổ **Staff** (`/staff-dashboard`): dán hoặc quét mã QR Check-in của khách.
  3. Hệ thống giải mã QR, hiển thị thông tin khách & ô kho, kèm danh sách **Ô kho dự phòng cùng loại** (cho phép đổi ô ngay tại quầy nếu ô ban đầu gặp sự cố).
  4. Bấm **Tiến hành KYC & Bàn giao**: nhập đúng số CCCD 12 số của khách (nếu nhập sai số hoặc hồ sơ khách chưa có CCCD → hệ thống chặn **KYC Block**), tick khớp họ tên, đánh giá tình trạng kho → bấm **Xác nhận Check-in**.
- **Kết quả kỳ vọng:** Hợp đồng chuyển `Active`, tạo Biên bản bàn giao (`HandoverRecord`) và lúc này mã PIN mở khóa 6 số mới được kích hoạt.

---

### Flow 3: Quản Lý Kho Đang Thuê, Bảo Mật Mã PIN, Khai Báo Đồ Đạc & Kiểm Tra PCCC (3 phút)
- **Tài khoản:** `customer@gmail.com` → `manager@gmail.com` → `staff@gmail.com`
- **Đường dẫn:** `/my-units` → `/access-control` → `/storage-pass` → `/manager-tickets` → `/staff-dashboard`
- **Các bước thao tác:**
  1. **Kho của tôi (`/my-units`):** Show khung ảnh ô kho tràn viền mới chuẩn `Bastion Monolith`, thông tin hợp đồng, số ngày còn lại, nút xem **Biên bản bàn giao**, và bảng 2 tab **Vòng đời hợp đồng (Chuyển ô kho | Trả ô kho)**.
  2. **Mã PIN mở kho (`/access-control`):**
     - Chỉ cho thầy thấy **6 ô PIN luôn ẩn bảo mật (`• • • • • •`)** — không hiển thị văn bản thuần như các app kém bảo mật.
     - Demo nút **Đổi mã PIN** (nhập PIN cũ + PIN mới, chặn mã yếu `123456`, `111111`).
     - Demo luồng **Quên mã PIN? (2 bước)**: Bước 1 xác minh danh tính qua **Mật khẩu tài khoản** (mã hóa `enc:v2:`) hoặc **CCCD 12 số** (đối chiếu trực tiếp `/v1/profile`) → Bước 2 đặt mã PIN 6 số mới.
     - Giới thiệu tab **Thành viên ủy quyền** (nếu nhóm giữ tính năng chia sẻ quyền ra vào) và tab **Thông tin ô kho**.
  3. **Khai báo đồ đạc (`/storage-pass`):** Bấm **+ Thêm** khai báo đồ đạc lưu kho (không cần mở khóa PIN), xem **Lịch sử khai báo** (định dạng kiểm toán dễ đọc), bấm **Khóa cửa** sau khi mở cửa.
  4. **Kiểm tra PCCC & An ninh định kỳ (Manager → Staff):**
     - Đăng nhập **Manager** → vào **`/manager-tickets`** → bấm **"Giao kiểm tra PCCC định kỳ"**.
     - Chọn Chu kỳ (*Định kỳ hàng tuần*), Khu vực (*Toàn bộ điểm kho*), chọn Staff, giữ 6 hạng mục PCCC (Bình CO2, Báo khói, Lối thoát hiểm, Tủ điện, Camera 24/7, Hàng hóa dễ cháy nổ) → bấm **Giao kiểm tra PCCC ngay**.
     - Sang cửa sổ **Staff** (`/staff-dashboard`): nhận nhiệm vụ gắn badge **`PCCC ĐỊNH KỲ`** → bấm **Kiểm tra PCCC & Nộp biên bản** → chấm **`Đạt` / `Cần xử lý`** trên 6 tiêu chí, tải ảnh (tùy chọn) → bấm **Gửi biên bản kiểm tra PCCC**.
     - Quay lại **Manager** → bấm lọc **"PCCC & An ninh định kỳ"** để xem biên bản chấm điểm hoàn chỉnh *(nhấn mạnh: phiếu gắn `[INTERNAL]` nên khách hàng hoàn toàn không thấy trong `/support`)*.

---

### Flow 4: Cấu Hình Giá, Chính Sách, Khuyến Mãi & Báo Cáo Doanh Thu (1.5 phút)
- **Tài khoản:** `operations@gmail.com` (**Business Operations Manager**)
- **Đường dẫn:** `/ops-overview` → `/ops-pricing` → `/ops-policies` → `/ops-promotions` → `/ops-reports`
- **Các bước thao tác:**
  1. **`/ops-pricing`:** Cấu hình khung giá niêm yết theo cơ sở, loại kho, diện tích.
  2. **`/ops-policies`:** Thiết lập chính sách tiền cọc, phí trễ hạn (`late_fee`), quy định hủy/chuyển kho & công bố phiên bản chính sách mới.
  3. **`/ops-promotions`:** Tạo/quản lý mã giảm giá (Voucher/Discount) tự động áp vào `PricingEngine` lúc báo giá cho khách.
  4. **`/ops-reports`:** Xem biểu đồ **Doanh thu**, **Tỷ lệ lấp đầy (Occupancy Rate)** toàn hệ thống và bấm **Xuất CSV** (có UTF-8 BOM mở chuẩn tiếng Việt trong Excel).

---

### Flow 5: Quản Lý Hạ Tầng Ô Kho, Xếp Ca Trực & Điều Phối Nhân Sự (2 phút)
- **Tài khoản:** `manager@gmail.com` (**Facility Manager**) & `staff@gmail.com`
- **Đường dẫn:** `/manager-units` → `/manager-shifts` → `/staff-shifts`
- **Các bước thao tác:**
  1. **`/manager-units`:** Xem sơ đồ điểm kho theo trạng thái màu chuẩn (`Available` Xanh lục, `Occupied` Chàm, `Reserved` Vàng hổ phách, `Maintenance` Đỏ/Xám); thử chuyển 1 ô kho sang **Bảo trì (`Under Maintenance`)** để tạm ngừng nhận đặt chỗ.
  2. **`/manager-shifts`:**
     - Demo **Tự động xếp ca** / **Sao chép tuần trước** (đã đồng bộ UTC qua đêm cho ca Chiều/Đêm Chủ Nhật, không trùng ca).
     - Demo **Chọn nhiều ca → Xóa đã chọn** hoặc **Xóa tất cả ca** và nút **Xuất CSV** bảng phân ca tuần.
     - Demo đồng bộ **SignalR** và tab **Duyệt đổi ca 1-1**.
  3. **`/staff-shifts`:** Staff xem lịch trực cá nhân được gán từ Manager.

---

### Flow 6: Gia Hạn, Chuyển Kho, Trả Kho (Check-out), Hoàn Cọc & Xử Lý Quá Hạn (2 phút)
- **Tài khoản:** `customer@gmail.com` → `staff@gmail.com` → `manager@gmail.com`
- **Đường dẫn:** `/my-units` → `/billing` → `/staff-inspections` → `/manager-refund-approvals` → `/manager-delinquent-cases`
- **Các bước thao tác:**
  1. **Gia hạn & Hóa đơn (`/billing`):** Xem hóa đơn định kỳ (BE worker `StorageLifecycleService` tự động tạo nhắc hạn trước `T-7` ngày), thanh toán online hoặc bấm **Xuất CSV** lịch sử hóa đơn.
  2. **Trả kho & Hoàn cọc:**
     - Customer gửi yêu cầu trả kho trên `/my-units` (tab **Trả ô kho**, có ràng buộc ngày tối đa theo ngày hết hạn hợp đồng).
     - Staff vào **`/staff-inspections`** nghiệm thu tình trạng ô kho sau khi khách dọn đồ (nếu có hư hại vượt cọc → tự sinh hóa đơn phạt bù đắp; nếu không → tính số tiền cọc hoàn lại).
     - Manager vào **`/manager-refund-approvals`** phê duyệt hoàn cọc (kèm upload chứng từ chuyển khoản) → ô kho tự động trở về trạng thái `Available`.
  3. **Xử lý quá hạn (`/manager-delinquent-cases`):** Show màn hình quản lý công nợ quá hạn — khi quá thời gian ân hạn (`GraceEndsAt`), hệ thống **tự động chuyển `Overdue`, tính phí phạt hàng ngày và tự khóa mã PIN (`Suspended`)**; khách đăng nhập sẽ thấy banner đỏ cảnh báo khóa PIN kèm nút thanh toán mở khóa ngay.

---

### Flow 7: Hỗ Trợ Sự Cố, Đề Xuất Phụ Phí, Khiếu Nại Bồi Thường & Đánh Giá (2 phút)
- **Tài khoản:** `customer@gmail.com` → `manager@gmail.com` → `staff@gmail.com`
- **Đường dẫn:** `/support` → `/manager-tickets` → `/manager-charge-proposals` → `/compensation-claims`
- **Các bước thao tác:**
  1. **Customer (`/support`):** Tạo ticket sự cố (chọn danh mục: Khóa/PIN, Bảo trì, Thanh toán...) + upload ảnh minh họa → gửi lên hệ thống.
  2. **Manager (`/manager-tickets`):** Nhận thông báo realtime SignalR → bấm **Giao cho Staff** xử lý.
  3. **Staff (`/staff-dashboard`):** Mở ticket → xử lý, phản hồi trực tiếp, hoặc tạo **Đề xuất phụ phí** (VD: thay ổ khóa) → Manager duyệt tại **`/manager-charge-proposals`** để tự xuất hóa đơn → Staff cập nhật **`Resolved`**.
  4. **Customer (`/support`):** Mở lại ticket đã xử lý → bấm **Xác nhận hoàn tất & Đánh giá sao (1–5★) + bình luận**.
  5. *(Điểm cộng nếu thầy hỏi về bồi thường hàng hóa)*: Mở **`/compensation-claims`** (Customer) và **`/manager-compensation-claims`** (Manager) để show quy trình lập biên bản bồi thường tách bạch 4 trường tiền tệ & Điều 6 pháp lý hợp đồng tại `/manager-agreements/:id`.

---

### Flow 8: Phân Quyền 5 Vai Trò (RBAC), Nhật Ký Kiểm Toán & Thông Báo Realtime (1 phút)
- **Tài khoản:** `admin@gmail.com` (**System Administrator**)
- **Đường dẫn:** `/admin-users` → `/admin-audit-log` → `/notifications`
- **Các bước thao tác:**
  1. **`/admin-users`:** Quản lý danh sách người dùng và gán vai trò đơn (`RBAC`).
  2. **`/admin-audit-log`:** Xem nhật ký kiểm toán thao tác hệ thống & lịch sử đăng nhập, bấm **Xuất CSV**.
  3. **Chứng minh chặt chẽ RBAC:** Đang đăng nhập `admin@gmail.com`, thử gõ trực tiếp URL `/ops-overview` hoặc `/manager-units` → `RequireAuth` lập tức chặn lại (Admin chỉ làm quản trị IAM & Audit, không can thiệp giá/vận hành của Ops hay Manager).
  4. **Trang 404 & Thông báo:** Thử gõ URL bất kỳ `/abc-xyz` → hiện trang **404 NotFoundPage** song ngữ với nút quay đúng trang chủ của từng vai trò; mở **`/notifications`** xem hộp thư thông báo realtime.

---

## 3. Bộ Câu Hỏi Giảng Viên Hay Hỏi & Cách Trả Lời Chuẩn (Q&A)

1. **"Làm sao chống 2 khách hàng cùng đặt 1 ô kho tại cùng một thời điểm?"**
   - *Trả lời:* Backend dùng SQL transaction (`UPDLOCK, ROWLOCK, READPAST`) + cơ chế giữ chỗ tạm (`HoldDurationMinutes = 15 phút`) và worker `ReservationHoldExpiryService` tự động nhả kho nếu hết hạn chưa thanh toán; FE lắng nghe SignalR cập nhật trạng thái ô kho realtime.
2. **"Tại sao không thấy nút Hiện mã PIN? Khách quên mã PIN thì sao?"**
   - *Trả lời:* Để đảm bảo bảo mật chuẩn ứng dụng ngân hàng/khóa thông minh, 6 ô mã PIN luôn được ẩn vĩnh viễn (`• • • • • •`), không hiển thị dạng văn bản thuần. Nếu khách quên PIN, dùng luồng **Quên mã PIN (2 bước)**: xác minh lại danh tính bằng **Mật khẩu tài khoản** (mã hóa đầu cuối `enc:v2:`) hoặc **CCCD 12 số** (đối chiếu `/v1/profile`) rồi đặt mã PIN 6 số mới (chặn các mã yếu `123456`, `111111`).
3. **"Bảo mật đăng nhập và CCCD của hệ thống có gì đặc biệt?"**
   - *Trả lời:* (1) Mật khẩu được mã hóa đầu cuối trên trình duyệt bằng **Web Crypto ECDH-P256 + HKDF-SHA256 + AES-256-GCM (`enc:v2:`)** trước khi gửi; (2) Access Token là **JWE 5 phần mã hóa AES-256** nên client không thể decode claim; (3) CCCD bị che (`********8901`) trong response Auth, chỉ trả đủ ở `/v1/profile`; (4) Validate chuẩn cấu trúc **63 mã tỉnh/thành, thế kỷ/giới tính, năm sinh** theo Nghị định 137/2015 cả ở FE và BE, đồng thời chặn đặt kho & chặn Staff check-in nếu khách chưa cập nhật CCCD 12 số.
4. **"Đa ngôn ngữ Anh – Việt làm kiểu gì? Có bị hardcode không?"**
   - *Trả lời:* Hệ thống tách toàn bộ 1.161 key dịch ra 2 file JSON chuẩn `FE/src/locales/vi.json` và `FE/src/locales/en.json`, hỗ trợ nội suy biến `{{var}}` qua `utils/i18n.js`, định dạng ngày/tiền bằng chuẩn `Intl`, và có unit test `i18n.test.mjs` chạy trên GitHub Actions CI để đảm bảo 2 file luôn khớp 100% key.
5. **"Nhóm kiểm thử hệ thống như thế nào?"**
   - *Trả lời:* Có đủ 3 lớp: (1) Backend xUnit tests (`496+` offline tests); (2) Frontend Node Unit Tests (`29/29 PASS` cho guardrails, RBAC, CCCD, PCCC, i18n, shift utils) chạy tự động trên GitHub Actions (`.github/workflows/fe-ci.yml`); (3) Bộ Playwright E2E tự động (`flows_1_to_8.e2e.mjs`, `dark_contrast_audit.e2e.mjs`, `billing_and_404.e2e.mjs`, `manager_shifts_bulk.e2e.mjs`).
