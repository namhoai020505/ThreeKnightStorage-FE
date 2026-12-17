import { useLanguage } from "../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ShieldCheck, Lock } from "lucide-react";
import adminUserService from "../api/adminUserService";
import { ROLE_OPTIONS as roleOptions, USER_ROLES } from "../constants/roles";

export default function AdminUserRolesForm({
  user, disabled, isSelf = false, onSavingChange, onUpdated }) {
  const { t, lang, formatDate, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const formatDateTime = (value) => {
    if (!value) return "—";
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? "—"
      : formatDate(parsed, { dateStyle: "short", timeStyle: "short" });
  };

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

  const original = (user.roles || []).map((role) => role.code);
  const [selectedRole, setSelectedRole] = useState(original[0] || "storage_customer");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const mounted = useRef(true);
  const changed = !isSelf && (selectedRole !== original[0] || original.length !== 1);
  const options = [
    ...roleOptions,
    ...original
      .filter((code) => !roleOptions.some(([value]) => value === code))
      .map((code) => [code, code]),
  ];

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (disabled || isSelf || submitting.current || !changed || !selectedRole) return;
    submitting.current = true;
    setSaving(true);
    onSavingChange(true);
    setError("");
    try {
      await adminUserService.updateRoles(user.id, [selectedRole]);
    } catch (err) {
      if (mounted.current)
        setError(
          err.status === 404
            ? tr("Không tìm thấy người dùng.", "User not found.")
            : err.message || tr("Không thể cập nhật vai trò.", "Failed to update roles.")
        );
      return;
    } finally {
      submitting.current = false;
      if (mounted.current) {
        setSaving(false);
        onSavingChange(false);
      }
    }
    window.dispatchEvent(new Event("admin-data-changed"));
    if (mounted.current) onUpdated();
  }

  return (
    <section className="reference-card mb-5 !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-5">
      <div className="reference-card-heading mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3.5">
        <div>
          <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
            {tr("Quản lý vai trò & phân quyền hệ thống", "Manage System Roles & Permissions")}
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {tr(
              "Chọn một vai trò phân quyền duy nhất cho tài khoản này.",
              "Select a single system role for this account."
            )}
          </p>
        </div>
      </div>

      {isSelf && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2.5 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs font-medium text-amber-800 dark:text-amber-200"
        >
          <Lock size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            {tr(
              "Bạn không thể tự thay đổi hoặc hạ quyền vai trò Quản trị hệ thống của chính tài khoản đang đăng nhập.",
              "You cannot modify or demote the System Administrator role of your own currently signed-in account."
            )}
          </span>
        </div>
      )}

      {original.length > 1 && (
        <div className="mb-4 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2.5">
          <AlertTriangle size={16} className="shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            {isVi ? (
              <>
                Tài khoản này hiện đang có <strong>nhiều vai trò</strong> ({original.join(", ")}). Vui lòng chọn{" "}
                <strong>1 vai trò duy nhất</strong> bên dưới và bấm <strong>Lưu thay đổi vai trò</strong> để chuẩn hóa.
              </>
            ) : (
              <>
                This account currently has <strong>multiple roles</strong> ({original.join(", ")}). Please select a{" "}
                <strong>single role</strong> below and click <strong>Save Role Changes</strong> to standardize.
              </>
            )}
          </span>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <div>
            <strong className="block font-bold">{tr("Lỗi cập nhật vai trò", "Role Update Error")}</strong>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      <form onSubmit={submit} aria-busy={saving}>
        <fieldset disabled={saving || disabled || isSelf} className={`grid gap-2.5 sm:grid-cols-2 xl:grid-cols-5 ${isSelf ? "opacity-65" : ""}`}>
          <legend className="sr-only">{tr("Vai trò người dùng", "User Roles")}</legend>
          {options.map(([code, label]) => {
            const isSelected = selectedRole === code;
            const assignedRole = (user.roles || []).find((r) => r.code === code);
            return (
              <label
                key={code}
                className={`flex items-start gap-3 p-3.5 rounded-lg border transition-colors cursor-pointer relative ${
                  isSelected
                    ? "bg-[#EFF6FF] dark:bg-[#2563EB]/15 border-[#2563EB] dark:border-[#3B82F6]"
                    : "bg-white dark:bg-[#18181B] border-[#D4D7DF] dark:border-zinc-800 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800/80 hover:border-zinc-400 dark:hover:border-zinc-700"
                }`}
              >
                <input
                  type="radio"
                  name="userRole"
                  value={code}
                  checked={isSelected}
                  onChange={() => setSelectedRole(code)}
                  className="mt-0.5 h-4 w-4 border-[#D4D7DF] dark:border-zinc-600 text-[#2563EB] focus:ring-[#2563EB]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="block text-xs font-bold text-zinc-950 dark:text-zinc-100">
                      {getRoleLabel(code, label)}
                    </span>
                    {isSelected && (
                      <span className="inline-block shrink-0 px-1.5 py-0.5 rounded-sm border border-[#BFDBFE] dark:border-[#3B82F6]/40 text-[9px] font-bold bg-white dark:bg-[#2563EB]/25 text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap">
                        {tr("Đang chọn", "Selected")}
                      </span>
                    )}
                  </div>
                  <span className="block font-mono text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
                    {code}
                  </span>
                  {assignedRole && (
                    <span className="block text-[10px] text-emerald-700 dark:text-emerald-400 font-medium mt-1.5">
                      {tr(
                        `Đã cấp: ${formatDateTime(assignedRole.grantedAt)} bởi ${assignedRole.grantedByEmail || assignedRole.grantedBy || "quản trị viên"}`,
                        `Granted: ${formatDateTime(assignedRole.grantedAt)} by ${assignedRole.grantedByEmail || assignedRole.grantedBy || "administrator"}`
                      )}
                    </span>
                  )}
                </div>
              </label>
            );
          })}
        </fieldset>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3.5">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {changed
              ? tr("Có thay đổi vai trò chưa được lưu.", "Unsaved role modifications pending.")
              : tr("Chưa có thay đổi vai trò nào.", "No role changes pending.")}
          </span>
          <button
            type="submit"
            disabled={saving || disabled || isSelf || !changed}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              changed
                ? "bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                : "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 cursor-not-allowed"
            }`}
          >
            <ShieldCheck size={14} />
            {saving ? tr("Đang lưu...", "Saving...") : tr("Lưu thay đổi vai trò", "Save Role Changes")}
          </button>
        </div>
      </form>
    </section>
  );
}
