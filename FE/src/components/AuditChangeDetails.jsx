import { useLanguage } from "../context/LanguageContext";
import { ArrowRight, CheckCircle2, ShieldAlert, UserCheck, RefreshCw, Layers } from "lucide-react";
import "../styles/audit-details.css";

const ENTITY_NAMES = {
  Facility: { vi: "Cơ sở kho", en: "Facility" },
  StorageUnit: { vi: "Ô kho lưu trữ", en: "Storage Unit" },
  User: { vi: "Tài khoản người dùng", en: "User Account" },
  RentalAgreement: { vi: "Hợp đồng thuê kho", en: "Rental Agreement" },
  rental_agreement: { vi: "Hợp đồng thuê kho", en: "Rental Agreement" },
  Reservation: { vi: "Đơn đặt chỗ", en: "Reservation" },
  SupportTicket: { vi: "Yêu cầu hỗ trợ", en: "Support Ticket" },
  StaffFacilityAssignment: { vi: "Phân công nhân sự", en: "Staff Assignment" },
  Invoice: { vi: "Hóa đơn thanh toán", en: "Invoice" },
  Payment: { vi: "Giao dịch thanh toán", en: "Payment" },
  PolicyVersion: { vi: "Chính sách thuê", en: "Policy Version" },
  PriceRange: { vi: "Khung giá (cũ)", en: "Price Range (Legacy)" },
  FacilityRate: { vi: "Biểu giá cơ sở", en: "Facility Rate" },
  FacilityRateChangeRequest: { vi: "Đề xuất đổi giá", en: "Rate Change Request" },
  FeeRule: { vi: "Biểu phí hệ thống", en: "Fee Rule" },
  Promotion: { vi: "Khuyến mãi", en: "Promotion" },
};

const FIELD_LABELS = {
  Value: { vi: "Nội dung ghi nhận", en: "Recorded Value" },
  Status: { vi: "Trạng thái", en: "Status" },
  status: { vi: "Trạng thái", en: "Status" },
  Role: { vi: "Vai trò", en: "Role" },
  Roles: { vi: "Danh sách vai trò", en: "Roles" },
  IsActive: { vi: "Kích hoạt", en: "Active" },
  Email: { vi: "Địa chỉ Email", en: "Email Address" },
  PhoneNumber: { vi: "Số điện thoại", en: "Phone Number" },
  FullName: { vi: "Họ và tên", en: "Full Name" },
  Address: { vi: "Địa chỉ", en: "Address" },
  DepositAmount: { vi: "Tiền cọc", en: "Deposit Amount" },
  deductedDeposit: { vi: "Tiền cọc khấu trừ", en: "Deducted Deposit" },
  MonthlyPrice: { vi: "Đơn giá tháng", en: "Monthly Price" },
  MonthlyRate: { vi: "Đơn giá tháng", en: "Monthly Rate" },
  unitStatus: { vi: "Trạng thái ô kho", en: "Unit Status" },
  auctionProceeds: { vi: "Số tiền thanh lý", en: "Auction Proceeds" },
  settledAmount: { vi: "Số tiền đã tất toán", en: "Settled Amount" },
  remainingDebt: { vi: "Nợ tồn đọng", en: "Remaining Debt" },
  reason: { vi: "Lý do thực hiện", en: "Reason" },
  Reason: { vi: "Lý do thực hiện", en: "Reason" },
  FacilityName: { vi: "Cơ sở kho", en: "Facility Name" },
  FacilityId: { vi: "Mã cơ sở", en: "Facility ID" },
  UnitCode: { vi: "Mã ô kho", en: "Unit Code" },
  StorageUnitId: { vi: "Mã ô kho", en: "Storage Unit ID" },
  AgreementId: { vi: "Mã hợp đồng", en: "Agreement ID" },
  CustomerId: { vi: "Mã khách hàng", en: "Customer ID" },
};

function parsePayload(value) {
  if (value == null || value === "") return { value: undefined };
  if (typeof value !== "string") return { value };
  try {
    return { value: JSON.parse(value) };
  } catch {
    return { value, invalid: true };
  }
}

export default function AuditChangeDetails({ entry }) {
  const { t, lang, formatDate, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const fieldLabel = (key) => {
    const mapped = FIELD_LABELS[key];
    if (mapped) return isVi ? mapped.vi : mapped.en;
    return key
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/[_-]/g, " ")
      .replace(/\bId\b/g, "ID")
      .replace(/^./, (letter) => letter.toUpperCase());
  };

  const translateRole = (r) => {
    if (!r) return "—";
    const s = String(r).toLowerCase().trim();
    if (s === "storage_customer" || s === "customer") return tr("Khách hàng", "Customer");
    if (s === "facility_staff" || s === "staff") return tr("Nhân viên cơ sở", "Facility Staff");
    if (s === "facility_manager" || s === "manager") return tr("Quản lý cơ sở", "Facility Manager");
    if (s === "business_operations_manager")
      return tr("Quản lý vận hành", "Business Operations Manager");
    if (s === "system_administrator" || s === "admin")
      return tr("Quản trị hệ thống", "System Administrator");
    return r;
  };

  const translateStatus = (st) => {
    if (!st) return "—";
    const s = String(st).toLowerCase().trim();
    if (s.startsWith("active")) return tr("Đang hoạt động", "Active");
    if (s.startsWith("disabled")) return tr("Đã vô hiệu hóa", "Disabled");
    if (s.startsWith("locked")) return tr("Đã khóa", "Locked");
    if (s.startsWith("pending")) return tr("Chờ xử lý", "Pending");
    if (s.startsWith("terminated")) return tr("Đã chấm dứt", "Terminated");
    if (s.startsWith("overdue")) return tr("Quá hạn thanh toán", "Overdue");
    return st;
  };

  const before = parsePayload(entry.oldValues);
  const after = parsePayload(entry.newValues);

  const entityEntry = ENTITY_NAMES[entry.entityType];
  const entityName = entityEntry
    ? isVi
      ? entityEntry.vi
      : entityEntry.en
    : entry.entityType || tr("Bản ghi", "Record");
  const act = String(entry.action || "").toUpperCase();

  // 1. Staff assignment: ASSIGN_STAFF
  const staffMatch =
    typeof entry.newValues === "string" &&
    entry.newValues.match(/Staff:\s*(.*?)\s*\((.*?)\)\s*->\s*Facility:\s*(.*?)\s*\((.*?)\)/i);
  if (act.includes("ASSIGN_STAFF") || staffMatch) {
    const [, name, empId, facility, role] = staffMatch || [
      "",
      tr("Nhân viên", "Staff Member"),
      entry.entityId,
      tr("Cơ sở kho", "Facility"),
      "facility_staff",
    ];
    const roleLabel = translateRole(role);

    return (
      <div className="p-4 bg-[#F4F5F8] dark:bg-[#18181B] border-t border-[#D4D7DF] dark:border-zinc-800">
        <div className="flex items-center gap-2 mb-3">
          <UserCheck size={16} className="text-emerald-600 dark:text-emerald-400" />
          <h4 className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wide">
            {tr("Chi tiết phân công nhân sự vào cơ sở", "Staff Facility Assignment Details")}
          </h4>
        </div>
        <div className="grid gap-3 sm:grid-cols-3 bg-white dark:bg-[#121216] p-3.5 rounded-lg border border-[#D4D7DF] dark:border-zinc-800">
          <div>
            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase">
              {tr("Nhân viên được giao việc", "Assigned Staff")}
            </div>
            <div className="text-sm font-bold text-zinc-950 dark:text-zinc-100 mt-0.5">{name}</div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums mt-0.5">
              {tr("Mã NV:", "Staff ID:")} {empId}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase">
              {tr("Cơ sở tiếp nhận", "Assigned Facility")}
            </div>
            <div className="text-sm font-bold text-zinc-950 dark:text-zinc-100 mt-0.5">{facility}</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase">
              {tr("Vai trò tại cơ sở", "Facility Role")}
            </div>
            <div className="inline-block mt-1 px-2 py-0.5 rounded-sm text-xs font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 whitespace-nowrap">
              {roleLabel}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. Revoke assignment: REVOKE_STAFF_ASSIGNMENT
  if (act.includes("REVOKE")) {
    return (
      <div className="p-4 bg-[#F4F5F8] dark:bg-[#18181B] border-t border-[#D4D7DF] dark:border-zinc-800">
        <div className="flex items-center gap-2 mb-2.5">
          <ShieldAlert size={16} className="text-amber-600 dark:text-amber-400" />
          <h4 className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wide">
            {tr("Thu hồi phân công nhân sự", "Staff Assignment Revoked")}
          </h4>
        </div>
        <div className="bg-white dark:bg-[#121216] p-3.5 rounded-lg border border-[#D4D7DF] dark:border-zinc-800">
          <p className="text-xs text-zinc-700 dark:text-zinc-300">
            {tr(
              "Hệ thống đã thu hồi phân công làm việc và chấm dứt nhiệm vụ của nhân sự tại cơ sở tương ứng.",
              "The system revoked this staff assignment and ended duty at the corresponding facility."
            )}
          </p>
          {entry.oldValues && (
            <div className="mt-2.5 text-xs text-zinc-600 dark:text-zinc-300 bg-[#F4F5F8] dark:bg-[#18181B] p-2.5 rounded-md border border-[#E4E6EC] dark:border-zinc-700 font-mono break-all">
              {tr("Thông tin phân công trước đó:", "Previous assignment details:")} {entry.oldValues}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 3. Role update: UPDATE_ROLES
  if (act.includes("ROLE")) {
    return (
      <div className="p-4 bg-[#F4F5F8] dark:bg-[#18181B] border-t border-[#D4D7DF] dark:border-zinc-800">
        <div className="flex items-center gap-2 mb-2.5">
          <RefreshCw size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
          <h4 className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wide">
            {tr(
              `Thay đổi vai trò người dùng (Mã người dùng: #${entry.entityId})`,
              `User Role Change (User ID: #${entry.entityId})`
            )}
          </h4>
        </div>
        <div className="bg-white dark:bg-[#121216] p-3.5 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 flex flex-wrap items-center gap-3">
          <span className="px-2.5 py-1 rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-700 dark:text-zinc-300 text-xs font-semibold">
            {translateRole(entry.oldValues)}
          </span>
          <ArrowRight size={15} className="text-[#2563EB] dark:text-[#3B82F6] shrink-0" />
          <span className="px-2.5 py-1 rounded-sm bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold border border-indigo-200 dark:border-indigo-800/60">
            {translateRole(entry.newValues)}
          </span>
        </div>
      </div>
    );
  }

  // 4. Status update: UPDATE_STATUS
  if (act.includes("STATUS")) {
    return (
      <div className="p-4 bg-[#F4F5F8] dark:bg-[#18181B] border-t border-[#D4D7DF] dark:border-zinc-800">
        <div className="flex items-center gap-2 mb-2.5">
          <RefreshCw size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
          <h4 className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wide">
            {tr(
              `Thay đổi trạng thái hoạt động (ID: #${entry.entityId})`,
              `Account Status Change (ID: #${entry.entityId})`
            )}
          </h4>
        </div>
        <div className="bg-white dark:bg-[#121216] p-3.5 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 flex flex-wrap items-center gap-3">
          <span className="px-2.5 py-1 rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-700 dark:text-zinc-300 text-xs font-semibold">
            {translateStatus(entry.oldValues)}
          </span>
          <ArrowRight size={15} className="text-[#2563EB] dark:text-[#3B82F6] shrink-0" />
          <span className="px-2.5 py-1 rounded-sm bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200 dark:border-emerald-800/60">
            {translateStatus(entry.newValues)}
          </span>
        </div>
      </div>
    );
  }

  // 5. Agreement liquidation: agreement_liquidated
  if (act.includes("LIQUIDAT")) {
    const details = after.value && typeof after.value === "object" ? after.value : {};
    return (
      <div className="p-4 bg-[#F4F5F8] dark:bg-[#18181B] border-t border-[#D4D7DF] dark:border-zinc-800">
        <div className="flex items-center gap-2 mb-2.5">
          <ShieldAlert size={16} className="text-rose-600 dark:text-rose-400" />
          <h4 className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wide">
            {tr(
              `Chi tiết thanh lý hợp đồng thuê (#${entry.entityId})`,
              `Rental Agreement Liquidation Details (#${entry.entityId})`
            )}
          </h4>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 bg-white dark:bg-[#121216] p-3.5 rounded-lg border border-[#D4D7DF] dark:border-zinc-800">
          {details.reason && (
            <div className="sm:col-span-2 bg-amber-50/80 dark:bg-amber-950/40 p-2.5 rounded-md border border-amber-200 dark:border-amber-800/60">
              <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 uppercase">
                {tr("Lý do thanh lý cưỡng chế", "Liquidation Reason")}
              </div>
              <div className="text-xs font-medium text-amber-950 dark:text-amber-100 mt-0.5">{details.reason}</div>
            </div>
          )}
          <div>
            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase">
              {tr("Trạng thái hợp đồng", "Agreement Status")}
            </div>
            <div className="text-xs font-bold text-rose-600 dark:text-rose-400 mt-0.5">
              {translateStatus(entry.oldValues || "overdue")} → {tr("Đã chấm dứt", "Terminated")}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase">
              {tr("Trạng thái ô kho", "Storage Unit Status")}
            </div>
            <div className="text-xs font-bold text-amber-700 dark:text-amber-300 mt-0.5">
              {tr("Chờ nghiệm thu", "Pending Inspection")}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase">
              {tr("Tiền cọc khấu trừ vi phạm", "Deducted Deposit")}
            </div>
            <div className="font-mono tabular-nums text-xs font-bold text-zinc-950 dark:text-zinc-100 mt-0.5">
              {formatCurrency(details.deductedDeposit || 0)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase">
              {tr("Xử lý tài sản tồn lưu", "Remaining Property Handling")}
            </div>
            <div className="text-xs font-medium text-zinc-700 dark:text-zinc-300 mt-0.5">
              {tr("Niêm phong & tiến hành nghiệm thu kho", "Sealed & scheduled for unit inspection")}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 6. Generic Object / Changed fields table
  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  if (isObj(before.value) || isObj(after.value)) {
    const oldObj = before.value || {};
    const newObj = after.value || {};
    const allKeys = [...new Set([...Object.keys(oldObj), ...Object.keys(newObj)])];
    const changedKeys = allKeys.filter((k) => oldObj[k] !== newObj[k]);

    return (
      <div className="p-4 bg-[#F4F5F8] dark:bg-[#18181B] border-t border-[#D4D7DF] dark:border-zinc-800">
        <div className="flex items-center gap-2 mb-2.5">
          <Layers size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
          <h4 className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wide">
            {tr(
              `Chi tiết các trường thông tin thay đổi (${entityName} #${entry.entityId})`,
              `Changed Field Details (${entityName} #${entry.entityId})`
            )}
          </h4>
        </div>
        <div className="bg-white dark:bg-[#121216] rounded-lg border border-[#D4D7DF] dark:border-zinc-800 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F4F5F8] dark:bg-[#18181B] border-b border-[#D4D7DF] dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 font-semibold uppercase text-[11px] tracking-wider">
              <tr>
                <th className="py-2.5 px-4 w-1/3 whitespace-nowrap">{tr("Trường thông tin", "Field")}</th>
                <th className="py-2.5 px-4 w-1/3 whitespace-nowrap">{tr("Trước thay đổi", "Before")}</th>
                <th className="py-2.5 px-4 w-1/3 whitespace-nowrap">{tr("Sau thay đổi", "After")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
              {changedKeys.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-4 px-4 text-center text-zinc-400 dark:text-zinc-500 italic">
                    {tr("Không có trường thay đổi.", "No field changes recorded.")}
                  </td>
                </tr>
              ) : (
                changedKeys.map((k) => (
                  <tr key={k} className="hover:bg-[#F4F5F8]/60 dark:hover:bg-[#18181B]/60">
                    <td className="py-2 px-4 font-semibold text-zinc-900 dark:text-zinc-200">{fieldLabel(k)}</td>
                    <td className="py-2 px-4 font-mono text-zinc-500 dark:text-zinc-400 break-all">
                      {String(oldObj[k] ?? "—")}
                    </td>
                    <td className="py-2 px-4 font-mono font-bold text-zinc-950 dark:text-zinc-100 break-all">
                      {String(newObj[k] ?? "—")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // 7. Generic Fallback
  return (
    <div className="p-4 bg-[#F4F5F8] dark:bg-[#18181B] border-t border-[#D4D7DF] dark:border-zinc-800">
      <div className="flex items-center gap-2 mb-2.5">
        <CheckCircle2 size={16} className="text-zinc-600 dark:text-zinc-400" />
        <h4 className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wide">
          {tr(
            `Nội dung ghi nhận (${entityName} #${entry.entityId})`,
            `Recorded Details (${entityName} #${entry.entityId})`
          )}
        </h4>
      </div>
      <div className="bg-white dark:bg-[#121216] p-3.5 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200">
        {entry.newValues ? (
          <div className="font-mono break-words">{entry.newValues}</div>
        ) : (
          <div className="text-zinc-400 dark:text-zinc-500 italic">
            {tr("Không có thêm dữ liệu chi tiết cho sự kiện này.", "No additional details recorded for this event.")}
          </div>
        )}
      </div>
    </div>
  );
}