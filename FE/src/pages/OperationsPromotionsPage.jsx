import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Power,
  RefreshCw,
  Search,
  Tag,
  X,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";
import catalogApi from "../services/api/catalogApi";
import { useLanguage } from "../context/LanguageContext";
import { formatPromotionRuleLabel } from "../utils/voucherUtils";

function formatMoney(val, isVi) {
  const num = Number(val) || 0;
  return isVi ? `${num.toLocaleString("vi-VN")} đ` : `${num.toLocaleString("en-US")} VND`;
}

function formatDate(val, isVi) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return new Intl.DateTimeFormat(isVi ? "vi-VN" : "en-US", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

const todayIso = () => new Date().toISOString().slice(0, 10);
const nextMonthIso = () => {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
};

const initialForm = {
  code: "",
  name: "",
  description: "",
  discountType: "percentage",
  discountValue: "10",
  maxDiscountAmount: "",
  usageLimit: "",
  perCustomerLimit: "1",
  validFrom: todayIso(),
  validTo: nextMonthIso(),
  isActive: true,
  ruleFacilityId: "",
  ruleUnitTypeId: "",
  ruleMinimumMonths: "",
};

export default function OperationsPromotionsPage() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = useCallback((vi, en) => (isVi ? vi : en), [isVi]);

  const [filters, setFilters] = useState({
    Search: "",
    DiscountType: "",
    IsActive: "",
    PageNumber: 1,
    PageSize: 20,
  });
  const [searchInput, setSearchInput] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [togglingId, setTogglingId] = useState(null);

  const [facilities, setFacilities] = useState([]);
  const [unitTypes, setUnitTypes] = useState([]);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) =>
        prev.Search === searchInput.trim()
          ? prev
          : { ...prev, Search: searchInput.trim(), PageNumber: 1 }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    Promise.all([
      operationsApi.getFacilities({ PageSize: 100 }).catch(() => ({ items: [] })),
      catalogApi.getUnitTypes().catch(() => []),
    ]).then(([facRes, utList]) => {
      setFacilities(facRes?.items || []);
      setUnitTypes(Array.isArray(utList) ? utList : []);
    });
  }, []);

  const loadPromotions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        PageNumber: filters.PageNumber,
        PageSize: filters.PageSize,
        ...(filters.Search ? { Search: filters.Search } : {}),
        ...(filters.DiscountType ? { DiscountType: filters.DiscountType } : {}),
        ...(filters.IsActive !== "" ? { IsActive: filters.IsActive === "true" } : {}),
      };
      const res = await operationsApi.getPromotions(params);
      setData(res);
    } catch (err) {
      setError(
        err?.message || tr("Không thể tải danh sách khuyến mãi.", "Failed to load promotions list.")
      );
    } finally {
      setLoading(false);
    }
  }, [filters, tr]);

  useEffect(() => {
    loadPromotions();
  }, [loadPromotions]);

  async function handleToggleStatus(promo) {
    setTogglingId(promo.id);
    setError("");
    try {
      await operationsApi.updatePromotionStatus(promo.id, { isActive: !promo.isActive });
      setNotice(
        !promo.isActive
          ? tr(
              `Đã kích hoạt chương trình "${promo.code}" và gửi thông báo tới tất cả Quản lý chi nhánh, Nhân viên và Khách hàng.`,
              `Activated promotion "${promo.code}" and notified all Facility Managers, Staff, and Customers.`
            )
          : tr(`Đã tạm tắt chương trình "${promo.code}".`, `Disabled promotion "${promo.code}".`)
      );
      loadPromotions();
      setTimeout(() => setNotice(""), 3500);
    } catch (err) {
      setError(
        err?.message ||
          tr("Không thể cập nhật trạng thái khuyến mãi.", "Failed to update promotion status.")
      );
    } finally {
      setTogglingId(null);
    }
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    setFormError("");
    if (!form.code.trim() || !form.name.trim()) {
      setFormError(
        tr("Vui lòng nhập mã code và tên chương trình.", "Please enter a promotion code and campaign name.")
      );
      return;
    }
    const discountValue = Number(form.discountValue);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      setFormError(tr("Giá trị giảm giá phải lớn hơn 0.", "Discount value must be greater than 0."));
      return;
    }
    if (form.discountType === "percentage" && discountValue > 100) {
      setFormError(
        tr("Giảm giá theo phần trăm không được vượt quá 100%.", "Percentage discount cannot exceed 100%.")
      );
      return;
    }
    if (form.validTo <= form.validFrom) {
      setFormError(
        tr("Ngày kết thúc phải lớn hơn ngày bắt đầu.", "End date must be later than start date.")
      );
      return;
    }

    const rules = [];
    if (form.ruleFacilityId) {
      rules.push({ ruleType: "facility", operator: "eq", ruleValue: String(form.ruleFacilityId) });
    }
    if (form.ruleUnitTypeId) {
      rules.push({ ruleType: "unit_type", operator: "eq", ruleValue: String(form.ruleUnitTypeId) });
    }
    if (form.ruleMinimumMonths) {
      rules.push({
        ruleType: "minimum_months",
        operator: "gte",
        ruleValue: String(form.ruleMinimumMonths),
      });
    }

    const payload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      discountType: form.discountType,
      discountValue,
      maxDiscountAmount: form.maxDiscountAmount !== "" ? Number(form.maxDiscountAmount) : null,
      usageLimit: form.usageLimit !== "" ? Number(form.usageLimit) : null,
      perCustomerLimit: form.perCustomerLimit !== "" ? Number(form.perCustomerLimit) : null,
      validFrom: `${form.validFrom}T00:00:00+07:00`,
      validTo: `${form.validTo}T23:59:59+07:00`,
      isActive: Boolean(form.isActive),
      rules,
    };

    setSaving(true);
    try {
      await operationsApi.createPromotion(payload);
      setShowCreate(false);
      setForm(initialForm);
      setNotice(
        payload.isActive
          ? tr(
              `Đã tạo chương trình khuyến mãi "${payload.code}" và gửi thông báo tới tất cả Quản lý chi nhánh, Nhân viên và Khách hàng.`,
              `Promotion "${payload.code}" created and broadcast to all Facility Managers, Staff, and Customers.`
            )
          : tr(
              `Đã tạo chương trình khuyến mãi "${payload.code}" ở trạng thái tạm tắt (sẽ tự động gửi thông báo khi kích hoạt).`,
              `Promotion "${payload.code}" created as inactive (notifications will be sent upon activation).`
            )
      );
      loadPromotions();
      setTimeout(() => setNotice(""), 4000);
    } catch (err) {
      setFormError(
        err?.message || tr("Không thể tạo chương trình khuyến mãi.", "Failed to create promotion.")
      );
    } finally {
      setSaving(false);
    }
  }

  const items = data?.items || [];

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Toolbar */}
      <div className="reference-toolbar flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
              {tr("Khuyến mãi & Miễn giảm phí", "Promotions & Fee Waivers")}
            </h1>
            {data && (
              <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                {tr(`${data.totalCount} chương trình`, `${data.totalCount} campaigns`)}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {tr(
              "Tạo mã giảm giá, chương trình ưu đãi dài hạn và bật/tắt áp dụng toàn chuỗi hoặc theo cơ sở.",
              "Create promo codes, long-term discount campaigns, and toggle availability network-wide or per facility."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setFormError("");
              setShowCreate(true);
            }}
            className="bastion-chamfer-sm inline-flex items-center gap-1.5 bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus size={15} /> {tr("Tạo khuyến mãi mới", "New Promotion")}
          </button>
          <button
            type="button"
            onClick={loadPromotions}
            disabled={loading}
            className="reference-refresh !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-600 dark:!text-zinc-300 hover:!bg-[#F4F5F8] dark:hover:!bg-zinc-800 hover:!text-zinc-950 dark:hover:!text-zinc-100"
            title={tr("Làm mới", "Refresh")}
            aria-label={tr("Làm mới", "Refresh")}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60"
        >
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {/* Filter Bar */}
      <section className="reference-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="reference-search min-w-[240px] flex-1 max-w-sm !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-[#F4F5F8] dark:!bg-[#18181B] !shadow-none">
            <Search size={15} className="text-zinc-400 dark:text-zinc-500 shrink-0" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={tr(
                "Tìm theo mã code hoặc tên chương trình...",
                "Search by promo code or campaign name..."
              )}
              className="!text-zinc-950 dark:!text-zinc-100 placeholder:!text-zinc-400 dark:placeholder:!text-zinc-500"
            />
          </div>

          <select
            value={filters.DiscountType}
            onChange={(e) => setFilters({ ...filters, DiscountType: e.target.value, PageNumber: 1 })}
            className="reference-select !w-auto !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
          >
            <option value="">{tr("Tất cả loại giảm", "All discount types")}</option>
            <option value="percentage">{tr("Phần trăm (%)", "Percentage (%)")}</option>
            <option value="fixed">{tr("Số tiền cố định (VNĐ)", "Fixed amount (VND)")}</option>
          </select>

          <select
            value={filters.IsActive}
            onChange={(e) => setFilters({ ...filters, IsActive: e.target.value, PageNumber: 1 })}
            className="reference-select !w-auto !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
          >
            <option value="">{tr("Tất cả trạng thái", "All statuses")}</option>
            <option value="true">{tr("Đang bật", "Active")}</option>
            <option value="false">{tr("Đã tắt", "Inactive")}</option>
          </select>
        </div>
      </section>

      {/* Table */}
      <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
        <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Tag size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
              {tr("Danh sách chương trình khuyến mãi", "Promotions Directory")}
            </h2>
          </div>
          {data && (
            <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
              {tr(
                `Trang ${data.pageNumber} / ${Math.max(1, data.totalPages)}`,
                `Page ${data.pageNumber} / ${Math.max(1, data.totalPages)}`
              )}
            </span>
          )}
        </div>

        <div className="reference-table-scroll overflow-x-auto">
          <table className="reference-table w-full [&_th]:!px-2.5 [&_td]:!px-2.5">
            <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
              <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th className="whitespace-nowrap">{tr("Mã Code", "Promo Code")}</th>
                <th>{tr("Tên chương trình", "Campaign Name")}</th>
                <th className="whitespace-nowrap">{tr("Mức giảm", "Discount")}</th>
                <th className="whitespace-nowrap">{tr("Giới hạn lượt", "Usage Limits")}</th>
                <th>{tr("Điều kiện áp dụng", "Eligibility Rules")}</th>
                <th className="whitespace-nowrap">{tr("Thời gian hiệu lực", "Validity Period")}</th>
                <th className="whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                <th className="text-right pr-6 whitespace-nowrap">{tr("Thao tác", "Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {tr("Đang tải danh sách khuyến mãi...", "Loading promotions...")}
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    {tr("Chưa có chương trình khuyến mãi nào.", "No promotions found.")}
                  </td>
                </tr>
              ) : (
                items.map((promo) => (
                  <tr key={promo.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                    <td>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-sm bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 whitespace-nowrap">
                        {promo.code}
                      </span>
                    </td>
                    <td>
                      <div className="font-semibold text-zinc-950 dark:text-zinc-100">{promo.name}</div>
                      {promo.description && (
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400 max-w-xs truncate">
                          {promo.description}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap">
                      <strong className="font-mono tabular-nums text-zinc-950 dark:text-zinc-100">
                        {promo.discountType === "percentage"
                          ? `${promo.discountValue}%`
                          : promo.discountType === "free_days"
                          ? tr(`Tặng ${promo.discountValue} ngày`, `+${promo.discountValue} free days`)
                          : formatMoney(promo.discountValue, isVi)}
                      </strong>
                      {promo.maxDiscountAmount != null && (
                        <div className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400">
                          {tr("Tối đa", "Max")} {formatMoney(promo.maxDiscountAmount, isVi)}
                        </div>
                      )}
                    </td>
                    <td className="font-mono tabular-nums text-xs text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                      <div>
                        {tr("Tổng", "Total")}: {promo.usageLimit ?? tr("Không giới hạn", "Unlimited")}
                      </div>
                      <div className="text-zinc-500 dark:text-zinc-400">
                        {tr("Mỗi khách", "Per customer")}: {promo.perCustomerLimit ?? "∞"}
                      </div>
                    </td>
                    <td>
                      {!promo.rules?.length ? (
                        <span className="text-xs text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
                          {tr("Toàn hệ thống", "System-wide")}
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {promo.rules.map((r) => (
                            <span
                              key={r.id || `${r.ruleType}-${r.ruleValue}`}
                              className="rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 whitespace-nowrap"
                            >
                              {formatPromotionRuleLabel(r, { facilities, unitTypes, isVi })}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="font-mono tabular-nums text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                      <div>{formatDate(promo.validFrom, isVi)}</div>
                      <div className="text-zinc-400 dark:text-zinc-500">
                        → {formatDate(promo.validTo, isVi)}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                          promo.isActive
                            ? "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                            : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                        }`}
                      >
                        {promo.isActive ? tr("Đang bật", "Active") : tr("Đã tắt", "Inactive")}
                      </span>
                    </td>
                    <td className="text-right pr-6">
                      <button
                        type="button"
                        disabled={togglingId === promo.id}
                        onClick={() => handleToggleStatus(promo)}
                        className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#18181B] dark:hover:border-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                      >
                        <Power size={12} />
                        {togglingId === promo.id
                          ? "..."
                          : promo.isActive
                          ? tr("Tắt", "Disable")
                          : tr("Bật", "Enable")}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal: Create Promotion */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl overflow-hidden rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex items-start justify-between px-6 py-4 bg-[#18181B] text-white border-b border-zinc-800">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  {tr("Tạo Chương trình Khuyến mãi / Voucher", "Create Promotion / Voucher")}
                </h3>
                <p className="text-xs text-zinc-400 font-mono mt-0.5">
                  POST /api/v1/operations/promotions
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                aria-label={tr("Đóng", "Close")}
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6">
              {formError && (
                <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
                  <AlertTriangle size={18} className="shrink-0 mt-0.5" />
                  <p>{formError}</p>
                </div>
              )}

              <form onSubmit={handleCreateSubmit} noValidate className="space-y-4">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Mã khuyến mãi (Code)", "Promo Code")} <span className="text-red-600 dark:text-red-400">*</span>
                    </span>
                    <input
                      type="text"
                      required
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value })}
                      className="reference-input w-full font-mono uppercase !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                      placeholder={tr("VD: SUMMER2026", "e.g. SUMMER2026")}
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Tên chương trình", "Campaign Name")} <span className="text-red-600 dark:text-red-400">*</span>
                    </span>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                      placeholder={tr("VD: Ưu đãi thuê kho mùa hè 10%", "e.g. 10% Summer Storage Promo")}
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Loại giảm giá", "Discount Type")}
                    </span>
                    <select
                      value={form.discountType}
                      onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                      className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    >
                      <option value="percentage">{tr("Phần trăm (%)", "Percentage (%)")}</option>
                      <option value="fixed">{tr("Số tiền cố định (VNĐ)", "Fixed amount (VND)")}</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Giá trị giảm", "Discount Value")} (
                      {form.discountType === "percentage" ? "%" : tr("VNĐ", "VND")}){" "}
                      <span className="text-red-600 dark:text-red-400">*</span>
                    </span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      max={form.discountType === "percentage" ? "100" : undefined}
                      required
                      value={form.discountValue}
                      onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                      className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Giảm tối đa (VNĐ — tùy chọn)", "Max Discount (VND — optional)")}
                    </span>
                    <input
                      type="number"
                      min="1"
                      value={form.maxDiscountAmount}
                      onChange={(e) => setForm({ ...form, maxDiscountAmount: e.target.value })}
                      className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                      placeholder={tr("Bỏ trống nếu không giới hạn", "Leave blank for no cap")}
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                        {tr("Tổng lượt dùng", "Total Uses")}
                      </span>
                      <input
                        type="number"
                        min="1"
                        value={form.usageLimit}
                        onChange={(e) => setForm({ ...form, usageLimit: e.target.value })}
                        className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                        placeholder="∞"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                        {tr("Lượt / khách", "Per Customer")}
                      </span>
                      <input
                        type="number"
                        min="1"
                        value={form.perCustomerLimit}
                        onChange={(e) => setForm({ ...form, perCustomerLimit: e.target.value })}
                        className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                        placeholder="1"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Từ ngày", "Valid From")} <span className="text-red-600 dark:text-red-400">*</span>
                    </span>
                    <input
                      type="date"
                      required
                      value={form.validFrom}
                      onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
                      className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Đến ngày", "Valid To")} <span className="text-red-600 dark:text-red-400">*</span>
                    </span>
                    <input
                      type="date"
                      required
                      value={form.validTo}
                      onChange={(e) => setForm({ ...form, validTo: e.target.value })}
                      className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Mô tả", "Description")}
                  </span>
                  <input
                    type="text"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    placeholder={tr("Ghi chú phạm vi chương trình...", "Notes on campaign scope...")}
                  />
                </label>

                {/* Optional Rules */}
                <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5 space-y-3">
                  <span className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100 block">
                    {tr("Điều kiện áp dụng tùy chọn (Rules)", "Optional Eligibility Rules")}
                  </span>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                        {tr("Cơ sở cụ thể", "Specific Facility")}
                      </span>
                      <select
                        value={form.ruleFacilityId}
                        onChange={(e) => setForm({ ...form, ruleFacilityId: e.target.value })}
                        className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#121216] !text-zinc-950 dark:!text-zinc-100 text-xs"
                      >
                        <option value="">{tr("Tất cả cơ sở", "All facilities")}</option>
                        {facilities.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.code} — {f.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                        {tr("Loại kho cụ thể", "Specific Unit Type")}
                      </span>
                      <select
                        value={form.ruleUnitTypeId}
                        onChange={(e) => setForm({ ...form, ruleUnitTypeId: e.target.value })}
                        className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#121216] !text-zinc-950 dark:!text-zinc-100 text-xs"
                      >
                        <option value="">{tr("Tất cả loại kho", "All unit types")}</option>
                        {unitTypes.map((ut) => (
                          <option key={ut.id} value={ut.id}>
                            {ut.code} — {ut.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
                        {tr("Số tháng thuê tối thiểu (1–12)", "Minimum Rental Months (1–12)")}
                      </span>
                      <input
                        type="number"
                        min="1"
                        max="12"
                        value={form.ruleMinimumMonths}
                        onChange={(e) => setForm({ ...form, ruleMinimumMonths: e.target.value })}
                        className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#121216] !text-zinc-950 dark:!text-zinc-100 text-xs"
                        placeholder={tr("VD: 3", "e.g. 3")}
                      />
                    </label>
                  </div>
                </div>

                {form.isActive && (
                  <div className="flex items-start gap-2 rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2.5 text-[11px] text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>
                      {tr(
                        "Hệ thống sẽ tự động gửi thông báo tức thì tới toàn bộ Quản lý chi nhánh, Nhân viên và Khách hàng ngay sau khi tạo mã ở trạng thái hoạt động.",
                        "All Facility Managers, Staff, and Customers will be notified immediately once this active promotion is created."
                      )}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {tr("Hủy", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {saving ? tr("Đang tạo...", "Creating...") : tr("Tạo khuyến mãi", "Create Promotion")}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
