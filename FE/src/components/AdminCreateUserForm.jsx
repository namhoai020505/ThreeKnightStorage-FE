import DatePicker from "@/components/ui/date-picker";
import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useRef, useState } from "react";
import { UserPlus, X, CheckCircle2, AlertTriangle } from "lucide-react";
import adminUserService from "../api/adminUserService";
import { USER_ROLES } from "../constants/roles";

const emptyForm = {
  email: "",
  password: "",
  fullName: "",
  phoneNumber: "",
  role: USER_ROLES.FACILITY_STAFF,
  employeeCode: "",
  hireDate: "",
  initialFacilityId: "",
};

export default function AdminCreateUserForm({
  roles,
  facilities = [],
  onCreated,
  open,
  setOpen,
}) {
  const { t, lang, formatDate, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const getRoleLabel = (code, fallback) => {
    const map = {
      [USER_ROLES.SYSTEM_ADMINISTRATOR]: tr("Quản trị hệ thống", "System Administrator"),
      [USER_ROLES.BUSINESS_OPERATIONS_MANAGER]: tr("Quản lý vận hành", "Business Operations Manager"),
      [USER_ROLES.FACILITY_MANAGER]: tr("Quản lý cơ sở", "Facility Manager"),
      [USER_ROLES.FACILITY_STAFF]: tr("Nhân viên cơ sở", "Facility Staff"),
      [USER_ROLES.CUSTOMER]: tr("Khách hàng", "Customer"),
      [USER_ROLES.LEGACY_CUSTOMER]: tr("Khách hàng", "Customer"),
    };
    return map[String(code || "").toLowerCase()] || fallback || code;
  };

  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const submitting = useRef(false);
  const isEmployee = form.role !== USER_ROLES.CUSTOMER;
  const requiresFacilityScope =
    form.role === USER_ROLES.FACILITY_STAFF || form.role === USER_ROLES.FACILITY_MANAGER;

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    setError("");
    setNotice("");
    if (!form.fullName.trim() || !form.email.trim() || !form.password.trim()) {
      setError(
        tr(
          "Vui lòng nhập đầy đủ họ và tên, email và mật khẩu.",
          "Please provide a valid full name, email, and password."
        )
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError(tr("Địa chỉ email không hợp lệ.", "Please enter a valid email address."));
      return;
    }
    if (form.password.length < 6) {
      setError(tr("Mật khẩu phải có tối thiểu 6 ký tự.", "Password must be at least 6 characters long."));
      return;
    }
    const facilityId =
      !requiresFacilityScope || form.initialFacilityId === ""
        ? null
        : Number(form.initialFacilityId);
    if (requiresFacilityScope && facilityId !== null && (!Number.isSafeInteger(facilityId) || facilityId <= 0)) {
      setError(tr("Mã cơ sở phải là một số nguyên dương.", "Facility ID must be a positive integer."));
      return;
    }
    const payload = {
      email: form.email.trim(),
      password: form.password,
      fullName: form.fullName.trim(),
      role: form.role,
      ...(form.phoneNumber.trim() ? { phoneNumber: form.phoneNumber.trim() } : {}),
      ...(isEmployee && form.employeeCode.trim() ? { employeeCode: form.employeeCode.trim() } : {}),
      ...(isEmployee && form.hireDate ? { hireDate: form.hireDate } : {}),
      ...(requiresFacilityScope && facilityId !== null ? { initialFacilityId: facilityId } : {}),
    };
    submitting.current = true;
    setSaving(true);
    try {
      await adminUserService.createUser(payload);
    } catch (err) {
      setError(err.message || tr("Không thể tạo tài khoản người dùng.", "Failed to create user account."));
      return;
    } finally {
      submitting.current = false;
      setSaving(false);
    }
    setForm({ ...emptyForm });
    if (setOpen) setOpen(false);
    setNotice(
      tr(
        `Đã tạo tài khoản cho ${payload.email} thành công.`,
        `Created user account for ${payload.email} successfully.`
      )
    );
    setTimeout(() => setNotice(""), 4000);
    onCreated();
    window.dispatchEvent(new Event("admin-data-changed"));
  }

  if (!open) {
    if (!notice) return null;
    return (
      <div
        role="status"
        className="mb-5 flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60"
      >
        <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
        <span>{notice}</span>
      </div>
    );
  }

  const baseFields = [
    ["fullName", tr("Họ và tên", "Full Name"), "text", true, "name", tr("Nhập họ và tên...", "Enter full name...")],
    ["email", tr("Email đăng nhập", "Login Email"), "email", true, "off", tr("Nhập email đăng nhập...", "Enter login email...")],
    ["password", tr("Mật khẩu ban đầu", "Initial Password"), "password", true, "new-password", tr("Tối thiểu 6 ký tự...", "At least 6 characters...")],
    ["phoneNumber", tr("Số điện thoại", "Phone Number"), "tel", false, "tel", tr("Nhập số điện thoại...", "Enter phone number...")],
  ];

  return (
    <section className="reference-card mb-6 !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-6">
      <div className="reference-card-heading mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-4">
        <div>
          <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
            {tr("Tạo tài khoản người dùng mới", "Create New User Account")}
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {tr(
              "Cấp tài khoản người dùng cho Quản trị viên, Quản lý vận hành, Quản lý cơ sở, Nhân viên hoặc Khách hàng.",
              "Provision user accounts for Administrators, Operations Managers, Facility Managers, Staff, or Customers."
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (setOpen) setOpen(false);
            setError("");
            setForm({ ...emptyForm });
          }}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
        >
          <X size={13} /> {tr("Hủy", "Cancel")}
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60"
        >
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <div>
            <strong className="block font-bold">{tr("Lỗi tạo tài khoản", "Account Creation Error")}</strong>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      <form onSubmit={submit} noValidate aria-busy={saving}>
        <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {baseFields.map(([key, label, type, required, autoComplete, placeholder]) => (
            <label key={key} className="block">
              <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                {label}
                {required && <span className="text-red-600 dark:text-red-400"> *</span>}
              </span>
              <input
                type={type}
                required={required}
                autoComplete={autoComplete}
                value={form[key]}
                onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 placeholder:!text-zinc-400 dark:placeholder:!text-zinc-500 focus:!border-[#2563EB] dark:focus:!border-[#3B82F6]"
                placeholder={placeholder}
              />
            </label>
          ))}

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              {tr("Vai trò tài khoản", "Account Role")} <span className="text-red-600 dark:text-red-400">*</span>
            </span>
            <SelectDropdown
              required
              value={form.role}
              onChange={(event) => {
                const nextRole = event.target.value;
                const keepFacility =
                  nextRole === USER_ROLES.FACILITY_STAFF || nextRole === USER_ROLES.FACILITY_MANAGER;
                setForm({
                  ...form,
                  role: nextRole,
                  initialFacilityId: keepFacility ? form.initialFacilityId : "",
                });
              }}
              className="w-full"
              triggerClassName="!h-9 !rounded-md !text-xs"
            >
              {(roles || []).map(([value, label]) => (
                <option key={value} value={value}>
                  {getRoleLabel(value, label)}
                </option>
              ))}
            </SelectDropdown>
          </label>

          {isEmployee && (
            <>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Mã nhân viên", "Employee Code")}
                </span>
                <input
                  value={form.employeeCode}
                  onChange={(event) => setForm({ ...form, employeeCode: event.target.value })}
                  className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 placeholder:!text-zinc-400 dark:placeholder:!text-zinc-500 focus:!border-[#2563EB] dark:focus:!border-[#3B82F6]"
                  placeholder={tr("VD: ST-102", "e.g. ST-102")}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Ngày vào làm", "Hire Date")}
                </span>
                <DatePicker
                  value={form.hireDate}
                  onChange={(event) => setForm({ ...form, hireDate: event.target.value })}
                />
              </label>
              {requiresFacilityScope && (
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    {tr("Cơ sở ban đầu (Tùy chọn)", "Initial Facility (Optional)")}
                  </span>
                  {facilities.length > 0 ? (
                    <SelectDropdown
                      value={form.initialFacilityId}
                      onChange={(event) => setForm({ ...form, initialFacilityId: event.target.value })}
                      className="w-full"
                      triggerClassName="!h-9 !rounded-md !text-xs"
                    >
                      <option value="">{tr("-- Phân công sau --", "-- Assign later --")}</option>
                      {facilities.map((fac) => (
                        <option key={fac.id} value={fac.id}>
                          {fac.code} — {fac.name}
                        </option>
                      ))}
                    </SelectDropdown>
                  ) : (
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={form.initialFacilityId}
                      onChange={(event) => setForm({ ...form, initialFacilityId: event.target.value })}
                      className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 placeholder:!text-zinc-400 dark:placeholder:!text-zinc-500"
                      placeholder={tr("Mã cơ sở", "Facility ID")}
                    />
                  )}
                </label>
              )}
            </>
          )}
        </fieldset>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-[#E4E6EC] dark:border-zinc-800 pt-4">
          <button
            type="button"
            onClick={() => {
              if (setOpen) setOpen(false);
              setError("");
              setForm({ ...emptyForm });
            }}
            className="inline-flex items-center justify-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            {tr("Hủy", "Cancel")}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <UserPlus size={15} />
            {saving
              ? tr("Đang tạo tài khoản...", "Creating Account...")
              : tr("Xác nhận & Tạo tài khoản", "Confirm & Create Account")}
          </button>
        </div>
      </form>
    </section>
  );
}
