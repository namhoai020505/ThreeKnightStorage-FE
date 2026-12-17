import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Building2,
  Search,
  RefreshCw,
  Plus,
  Edit3,
  CheckCircle2,
  AlertTriangle,
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  Users,
  MapPin,
  Power,
  Eye,
  Calendar,
  ShieldAlert,
  Box,
  Globe,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";

const FACILITY_TIMEZONE = "Asia/Ho_Chi_Minh";

function getFacilityStatusLabel(status, isVi) {
  const key = String(status || "").toLowerCase();
  const map = isVi
    ? {
        active: "Hoạt động",
        suspended_new_bookings: "Ngưng nhận đặt mới",
        maintenance: "Bảo trì",
        inactive: "Ngừng hoạt động",
      }
    : {
        active: "Active",
        suspended_new_bookings: "Bookings Suspended",
        maintenance: "Maintenance",
        inactive: "Inactive",
      };
  return map[key] || status || "—";
}

function getFacilityStatusOptions(isVi) {
  return [
    {
      value: "active",
      label: (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" />
          <span>{isVi ? "Hoạt động" : "Active"}</span>
        </div>
      ),
    },
    {
      value: "suspended_new_bookings",
      label: (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500 shrink-0" />
          <span>{isVi ? "Ngưng nhận đặt mới" : "Bookings Suspended"}</span>
        </div>
      ),
    },
    {
      value: "maintenance",
      label: (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-500 shrink-0" />
          <span>{isVi ? "Bảo trì" : "Maintenance"}</span>
        </div>
      ),
    },
    {
      value: "inactive",
      label: (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500 shrink-0" />
          <span>{isVi ? "Ngừng hoạt động" : "Inactive"}</span>
        </div>
      ),
    },
  ];
}

const initialFilters = {
  Search: "",
  Status: "",
  City: "",
  PageSize: 10,
};

const initialFormData = {
  code: "",
  name: "",
  addressLine: "",
  ward: "",
  district: "",
  city: "Ho Chi Minh",
  latitude: 10.7769,
  longitude: 106.7009,
  timezone: FACILITY_TIMEZONE,
  openingTime: "07:00:00",
  closingTime: "22:00:00",
  status: "active",
};

function formatDate(val, isVi) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(isVi ? "vi-VN" : "en-US", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

export default function AdminCrudPage() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = useCallback((vi, en) => (isVi ? vi : en), [isVi]);

  const { id: paramFacilityId } = useParams();
  const navigate = useNavigate();

  const facilityStatusOptions = useMemo(() => getFacilityStatusOptions(isVi), [isVi]);

  const [query, setQuery] = useState({ ...initialFilters, PageNumber: 1 });
  const [result, setResult] = useState(null);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [statusTogglingId, setStatusTogglingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState(initialFilters.Search);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery((prev) =>
        prev.Search === searchTerm.trim() ? prev : { ...prev, Search: searchTerm.trim(), PageNumber: 1 }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Form modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingFacility, setEditingFacility] = useState(null);
  const [formData, setFormData] = useState(initialFormData);
  const [submitting, setSubmitting] = useState(false);

  // Detail modal state (GET /api/admin/facilities/{id})
  const [activeFacilityId, setActiveFacilityId] = useState(null);
  const selectedFacilityId = activeFacilityId ?? (paramFacilityId || null);
  const [facilityDetail, setFacilityDetail] = useState(null);
  const [detailError, setDetailError] = useState("");
  const loadingDetail =
    Boolean(selectedFacilityId) &&
    !detailError &&
    (!facilityDetail || String(facilityDetail.id) !== String(selectedFacilityId));

  // Status change modal state (PUT /api/admin/facilities/{id}/status)
  const [statusModalFacility, setStatusModalFacility] = useState(null);
  const [targetStatus, setTargetStatus] = useState("active");
  const [statusReason, setStatusReason] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  function closeDetailModal() {
    setActiveFacilityId(null);
    setFacilityDetail(null);
    setDetailError("");
    if (paramFacilityId) {
      navigate("/ops-facilities", { replace: true });
    }
  }

  const loading = result?.query !== query;
  const error = actionError || (loading ? "" : result?.error);
  const data = loading || result?.error ? null : result?.data;
  const facilities = data?.items || [];

  const loadData = useCallback(() => {
    let active = true;
    operationsApi.getFacilities(query).then(
      (resData) => {
        if (active) setResult({ query, data: resData });
      },
      (err) => {
        if (active)
          setResult({
            query,
            error: err.message || tr("Không thể tải danh sách cơ sở.", "Failed to load facilities list."),
          });
      }
    );
    return () => {
      active = false;
    };
  }, [query, tr]);

  useEffect(() => {
    return loadData();
  }, [loadData]);

  // Load facility details when selectedFacilityId changes
  const fetchFacilityDetail = useCallback(
    (id) => {
      if (!id) return;
      setDetailError("");
      setFacilityDetail(null);
      operationsApi.getFacilityDetail(id).then(
        (res) => {
          setFacilityDetail(res);
        },
        (err) => {
          setDetailError(
            err.message || tr("Không thể tải chi tiết cơ sở.", "Failed to load facility details.")
          );
        }
      );
    },
    [tr]
  );

  useEffect(() => {
    if (!selectedFacilityId) return;
    let active = true;
    operationsApi.getFacilityDetail(selectedFacilityId).then(
      (res) => {
        if (active) {
          setFacilityDetail(res);
          setDetailError("");
        }
      },
      (err) => {
        if (active) {
          setDetailError(
            err.message || tr("Không thể tải chi tiết cơ sở.", "Failed to load facility details.")
          );
        }
      }
    );
    return () => {
      active = false;
    };
  }, [selectedFacilityId, tr]);

  async function handleQuickToggleStatus(facility) {
    const currentStatus = String(facility.status || "").toLowerCase();
    const nextStatus = currentStatus === "active" ? "inactive" : "active";
    setStatusTogglingId(facility.id);
    setActionError("");
    try {
      await operationsApi.updateFacilityStatus(facility.id, {
        status: nextStatus,
        reason: `Status switched to ${nextStatus} by Business Operations Manager`,
      });
      setNotice(
        tr(
          `Cơ sở "${facility.name}" đã chuyển sang trạng thái ${getFacilityStatusLabel(nextStatus, true)}.`,
          `Facility "${facility.name}" is now ${getFacilityStatusLabel(nextStatus, false).toUpperCase()}.`
        )
      );
      loadData();
      if (selectedFacilityId === facility.id) {
        fetchFacilityDetail(facility.id);
      }
      window.dispatchEvent(new Event("admin-data-changed"));
      setTimeout(() => setNotice(""), 3500);
    } catch (err) {
      setActionError(
        err.message || tr("Không thể cập nhật trạng thái cơ sở.", "Failed to update facility status.")
      );
    } finally {
      setStatusTogglingId(null);
    }
  }

  function openCreateModal() {
    setEditingFacility(null);
    setFormData(initialFormData);
    setActionError("");
    setIsFormOpen(true);
  }

  async function openEditModal(facility) {
    setActionError("");
    setIsFormOpen(true);
    setEditingFacility(facility);

    // Initial fill from available item
    setFormData({
      code: facility.code || "",
      name: facility.name || "",
      addressLine: facility.addressLine || "",
      ward: facility.ward || "",
      district: facility.district || "",
      city: facility.city || "",
      latitude: facility.latitude ?? 10.7769,
      longitude: facility.longitude ?? 106.7009,
      timezone: facility.timezone || FACILITY_TIMEZONE,
      openingTime: facility.openingTime ? facility.openingTime.slice(0, 8) : "07:00:00",
      closingTime: facility.closingTime ? facility.closingTime.slice(0, 8) : "22:00:00",
      status: String(facility.status || "active").toLowerCase(),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });

    // Fetch full facility details to ensure ward, coordinates and timezone are strictly accurate
    if (facility.id) {
      try {
        const full = await operationsApi.getFacilityDetail(facility.id);
        if (full) {
          setEditingFacility(full);
          setFormData({
            code: full.code || "",
            name: full.name || "",
            addressLine: full.addressLine || "",
            ward: full.ward || "",
            district: full.district || "",
            city: full.city || "",
            latitude: full.latitude ?? 10.7769,
            longitude: full.longitude ?? 106.7009,
            timezone: full.timezone || FACILITY_TIMEZONE,
            openingTime: full.openingTime ? full.openingTime.slice(0, 8) : "07:00:00",
            closingTime: full.closingTime ? full.closingTime.slice(0, 8) : "22:00:00",
            status: String(full.status || "active").toLowerCase(),
          });
        }
      } catch {
        // Fallback to initial row item
      }
    }
  }

  async function handleFormSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setActionError("");

    const payload = {
      code: formData.code.trim(),
      name: formData.name.trim(),
      addressLine: formData.addressLine.trim(),
      ward: formData.ward?.trim() || undefined,
      district: formData.district?.trim() || undefined,
      city: formData.city.trim(),
      latitude: formData.latitude !== "" && formData.latitude != null ? Number(formData.latitude) : null,
      longitude: formData.longitude !== "" && formData.longitude != null ? Number(formData.longitude) : null,
      timezone: formData.timezone || FACILITY_TIMEZONE,
      openingTime: formData.openingTime || undefined,
      closingTime: formData.closingTime || undefined,
      status: formData.status,
    };

    try {
      if (editingFacility) {
        const updated = await operationsApi.updateFacility(editingFacility.id, payload);
        setNotice(
          tr(
            `Đã cập nhật cơ sở "${payload.name}" thành công.`,
            `Facility "${payload.name}" updated successfully.`
          )
        );
        if (selectedFacilityId === editingFacility.id && updated) {
          setFacilityDetail(updated);
        }
      } else {
        await operationsApi.createFacility(payload);
        setNotice(
          tr(
            `Đã tạo cơ sở "${payload.name}" thành công.`,
            `Facility "${payload.name}" created successfully.`
          )
        );
      }
      setIsFormOpen(false);
      setEditingFacility(null);
      setFormData(initialFormData);
      loadData();
      if (selectedFacilityId) {
        fetchFacilityDetail(selectedFacilityId);
      }
      window.dispatchEvent(new Event("admin-data-changed"));
      setTimeout(() => setNotice(""), 4000);
    } catch (err) {
      setActionError(
        err.message || tr("Không thể lưu thông tin cơ sở.", "Failed to save facility details.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  function openStatusModal(facility) {
    setStatusModalFacility(facility);
    setTargetStatus(
      facility.status === "active"
        ? "maintenance"
        : facility.status === "maintenance"
        ? "inactive"
        : "active"
    );
    setStatusReason("");
    setActionError("");
  }

  async function handleStatusSubmit(e) {
    e.preventDefault();
    if (!statusModalFacility) return;
    setUpdatingStatus(true);
    setActionError("");

    try {
      const updated = await operationsApi.updateFacilityStatus(statusModalFacility.id, {
        status: targetStatus,
        reason: statusReason.trim() || undefined,
      });
      setNotice(
        tr(
          `Đã cập nhật trạng thái "${statusModalFacility.name}" sang ${getFacilityStatusLabel(targetStatus, true)}.`,
          `Status of "${statusModalFacility.name}" updated to ${getFacilityStatusLabel(targetStatus, false).toUpperCase()}.`
        )
      );
      setStatusModalFacility(null);
      loadData();
      if (selectedFacilityId === statusModalFacility.id && updated) {
        setFacilityDetail(updated);
      }
      window.dispatchEvent(new Event("admin-data-changed"));
      setTimeout(() => setNotice(""), 4000);
    } catch (err) {
      setActionError(
        err.message || tr("Không thể cập nhật trạng thái cơ sở.", "Failed to update facility status.")
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  // Staff facility assignments are managed exclusively by System Administrator under /admin-users/:id.

  return (
    <div className="reference-dashboard max-w-7xl mx-auto">
      {/* Top Toolbar matching AdminDashboard */}
      <div className="reference-toolbar flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
              {tr("Quản lý cơ sở", "Facility Management")}
            </h1>
            <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
              {data
                ? tr(`${data.totalCount} cơ sở`, `${data.totalCount} Facilities`)
                : tr("Mạng lưới cơ sở", "Network Hubs")}
            </span>
          </div>
        </div>
        <div className="reference-toolbar-actions flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateModal}
            className="bastion-chamfer-sm inline-flex items-center gap-1.5 bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus size={15} /> {tr("Thêm cơ sở", "Add Facility")}
          </button>
          <button
            className="reference-refresh !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-600 dark:!text-zinc-300 hover:!bg-[#F4F5F8] dark:hover:!bg-zinc-800 hover:!text-zinc-950 dark:hover:!text-zinc-100"
            type="button"
            disabled={loading}
            onClick={() => {
              setActionError("");
              loadData();
            }}
            aria-label={tr("Làm mới dữ liệu", "Refresh data")}
            title={tr("Làm mới dữ liệu", "Refresh data")}
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* Notice feedback */}
      {notice && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800/60"
        >
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Error feedback */}
      {error && (
        <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <div>
            <strong className="block font-bold">{tr("Lỗi", "Error")}</strong>
            <p className="mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Add / Edit Form Card */}
      {isFormOpen && (
        <section className="reference-card mb-6 !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-6">
          <div className="reference-card-heading mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                {editingFacility
                  ? tr("Chỉnh sửa cơ sở", "Edit Facility")
                  : tr("Thêm cơ sở mới", "Add New Facility")}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {editingFacility
                  ? tr(
                      `Cập nhật cấu hình và thông số vận hành cho ${editingFacility.name}.`,
                      `Update configuration and operational parameters for ${editingFacility.name}.`
                    )
                  : tr(
                      "Đăng ký chi nhánh kho tự quản mới vào mạng lưới vận hành.",
                      "Register a new self-storage branch location into the network."
                    )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false);
                setEditingFacility(null);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <X size={13} /> {tr("Hủy", "Cancel")}
            </button>
          </div>

          <form onSubmit={handleFormSubmit}>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Mã cơ sở", "Facility Code")} <span className="text-red-600 dark:text-red-400">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  placeholder={tr("VD: SGP-01", "e.g. SGP-01")}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Tên cơ sở", "Facility Name")} <span className="text-red-600 dark:text-red-400">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  placeholder={tr("VD: Saigon Hub 1", "e.g. Saigon Hub 1")}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Địa chỉ", "Address Line")} <span className="text-red-600 dark:text-red-400">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={formData.addressLine}
                  onChange={(e) => setFormData({ ...formData, addressLine: e.target.value })}
                  className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  placeholder={tr("VD: 123 Nguyễn Văn Linh", "e.g. 123 Nguyen Van Linh")}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Phường / Xã", "Ward")}
                </span>
                <input
                  type="text"
                  value={formData.ward}
                  onChange={(e) => setFormData({ ...formData, ward: e.target.value })}
                  className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  placeholder={tr("VD: Phường Tân Phong", "e.g. Tan Phong Ward")}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Quận / Huyện", "District")}
                </span>
                <input
                  type="text"
                  value={formData.district}
                  onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                  className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  placeholder={tr("VD: Quận 7", "e.g. District 7")}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Thành phố", "City")} <span className="text-red-600 dark:text-red-400">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  placeholder={tr("VD: Hồ Chí Minh", "e.g. Ho Chi Minh")}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Vĩ độ", "Latitude")}
                </span>
                <input
                  type="number"
                  step="any"
                  value={formData.latitude}
                  onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                  className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  placeholder="10.7769"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Kinh độ", "Longitude")}
                </span>
                <input
                  type="number"
                  step="any"
                  value={formData.longitude}
                  onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                  className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  placeholder="106.7009"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Giờ mở cửa", "Opening Time")}
                </span>
                <input
                  type="time"
                  step="1"
                  value={formData.openingTime}
                  onChange={(e) => setFormData({ ...formData, openingTime: e.target.value })}
                  className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Giờ đóng cửa", "Closing Time")}
                </span>
                <input
                  type="time"
                  step="1"
                  value={formData.closingTime}
                  onChange={(e) => setFormData({ ...formData, closingTime: e.target.value })}
                  className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Múi giờ", "Timezone")}
                </span>
                <input
                  type="text"
                  value={formData.timezone}
                  onChange={(e) => setFormData({ ...formData, timezone: e.target.value })}
                  className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  placeholder="Asia/Ho_Chi_Minh"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Trạng thái cơ sở", "Facility Status")} <span className="text-red-600 dark:text-red-400">*</span>
                </span>
                <SelectDropdown
                  value={formData.status}
                  options={facilityStatusOptions}
                  onChange={(e) => setFormData({ ...formData, status: e.target?.value ?? e })}
                  className="w-full"
                />
              </label>
            </div>

            <div className="mt-5 flex items-center justify-end gap-3 border-t border-[#E4E6EC] dark:border-zinc-800 pt-4">
              <button
                type="button"
                onClick={() => {
                  setIsFormOpen(false);
                  setEditingFacility(null);
                }}
                className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                {tr("Hủy", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                {submitting
                  ? tr("Đang lưu...", "Saving...")
                  : editingFacility
                  ? tr("Lưu thay đổi", "Save Changes")
                  : tr("Tạo cơ sở", "Create Facility")}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Quick 1-Click Filter Bar */}
      <section className="reference-card mb-6 !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Instant Search */}
          <div className="reference-search min-w-[260px] max-w-sm flex-1 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-[#F4F5F8] dark:!bg-[#18181B] !shadow-none">
            <Search size={15} strokeWidth={1.75} className="text-zinc-400 dark:text-zinc-500 shrink-0" />
            <input
              type="search"
              placeholder={tr("Tìm nhanh mã, tên, địa chỉ...", "Instant search code, name, address...")}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="!text-zinc-950 dark:!text-zinc-100 placeholder:!text-zinc-400 dark:placeholder:!text-zinc-500"
            />
          </div>

          {/* 1-Click Filter Pills */}
          <div className="flex flex-wrap items-center gap-3">
            {/* City Pills */}
            <div className="flex flex-wrap items-center gap-1 bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800 p-1 rounded-md">
              {[
                ["", tr("Tất cả thành phố", "All Cities")],
                ["Ho Chi Minh", tr("TP. Hồ Chí Minh", "Ho Chi Minh City")],
                ["Ha Noi", tr("Hà Nội", "Ha Noi")],
              ].map(([val, label]) => {
                const isActive = (query.City || "") === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setQuery((prev) => ({ ...prev, City: val, PageNumber: 1 }));
                    }}
                    className={`px-3 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "border-[#18181B] bg-[#18181B] text-white font-semibold dark:border-[#3B82F6] dark:bg-[#2563EB]"
                        : "border-transparent text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-white/70 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Status Pills */}
            <div className="flex flex-wrap items-center gap-1 bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800 p-1 rounded-md">
              {[
                ["", tr("Tất cả trạng thái", "All Status")],
                ["active", tr("Hoạt động", "Active")],
                ["suspended_new_bookings", tr("Ngưng nhận đặt mới", "Suspended")],
                ["maintenance", tr("Bảo trì", "Maintenance")],
                ["inactive", tr("Ngừng hoạt động", "Inactive")],
              ].map(([val, label]) => {
                const isActive = (query.Status || "") === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setQuery((prev) => ({ ...prev, Status: val, PageNumber: 1 }));
                    }}
                    className={`px-3 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? "border-[#18181B] bg-[#18181B] text-white font-semibold dark:border-[#3B82F6] dark:bg-[#2563EB]"
                        : "border-transparent text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white hover:bg-white/70 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Facilities Directory Table */}
      <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
        <div className="reference-card-heading border-b border-[#E4E6EC] dark:border-zinc-800">
          <div>
            <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
              {tr("Danh mục cơ sở", "Facilities Directory")}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {tr(
                "Tổng quan chi nhánh, giờ mở cửa, sức chứa và nhân sự đang trực.",
                "Overview of branch locations, operating hours, capacity, and active staffing."
              )}
            </p>
          </div>
          <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
            {data
              ? tr(`Hiển thị ${facilities.length} / ${data.totalCount}`, `${facilities.length} of ${data.totalCount} shown`)
              : tr("Đang tải...", "Loading...")}
          </span>
        </div>

        <div className="reference-table-scroll overflow-x-auto">
          <table className="reference-table reference-table-compact w-full">
            <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
              <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <th scope="col" className="whitespace-nowrap">{tr("Mã", "Code")}</th>
                <th scope="col">{tr("Tên cơ sở", "Facility Name")}</th>
                <th scope="col">{tr("Địa chỉ", "Location")}</th>
                <th scope="col" className="whitespace-nowrap" title={tr("Giờ mở cửa", "Operating Hours")}>
                  {tr("Giờ mở", "Hours")}
                </th>
                <th scope="col" className="text-center whitespace-nowrap">{tr("Ô kho", "Units")}</th>
                <th scope="col" className="text-center whitespace-nowrap">{tr("Nhân sự", "Staff")}</th>
                <th scope="col" className="whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                <th scope="col" className="text-right whitespace-nowrap">
                  {tr("Thao tác", "Actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    <div className="inline-flex items-center gap-2">
                      <RefreshCw size={15} className="animate-spin text-[#2563EB] dark:text-[#3B82F6]" />
                      <span>{tr("Đang tải danh sách cơ sở...", "Loading facilities from server...")}</span>
                    </div>
                  </td>
                </tr>
              ) : facilities.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <div className="admin-empty py-4">
                      <Building2 size={32} className="mx-auto text-zinc-300 dark:text-zinc-600 mb-2" />
                      <strong className="block font-display text-sm text-zinc-950 dark:text-zinc-100">
                        {query.Search || query.Status || query.City
                          ? tr("Không tìm thấy cơ sở phù hợp", "No matching facilities found")
                          : tr("Chưa có cơ sở nào được đăng ký", "No facilities registered")}
                      </strong>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                        {query.Search || query.Status || query.City
                          ? tr(
                              "Thử thay đổi từ khóa tìm kiếm hoặc xóa bộ lọc trạng thái.",
                              "Try adjusting search terms or clearing status filters."
                            )
                          : tr(
                              "Nhấn 'Thêm cơ sở' để đăng ký chi nhánh đầu tiên.",
                              "Click 'Add Facility' to register the first branch location."
                            )}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                facilities.map((facility) => {
                  const statusKey = String(facility.status || "").toLowerCase();
                  return (
                    <tr key={facility.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                      <td>
                        <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                          {facility.code || "—"}
                        </span>
                      </td>
                      <td className="reference-cell-wrap min-w-[160px] max-w-[205px]">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-700 text-zinc-700 dark:text-zinc-300">
                            <Building2 size={14} strokeWidth={1.75} />
                          </span>
                          <strong className="text-xs font-semibold text-zinc-950 dark:text-zinc-100 leading-snug">
                            {facility.name}
                          </strong>
                        </div>
                      </td>
                      <td className="reference-cell-wrap min-w-[130px] max-w-[175px]">
                        <div className="text-xs text-zinc-900 dark:text-zinc-200 leading-snug">
                          <span className="flex items-start gap-1 font-medium">
                            <MapPin size={12} className="text-zinc-400 shrink-0 mt-0.5" />
                            <span>{facility.addressLine || "—"}</span>
                          </span>
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block pl-4">
                            {[facility.ward, facility.district, facility.city].filter(Boolean).join(", ") || "—"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="flex items-center gap-1 font-mono text-[11px] tabular-nums text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          <Clock size={12} className="shrink-0" />
                          {facility.openingTime && facility.closingTime
                            ? `${facility.openingTime.slice(0, 5)} - ${facility.closingTime.slice(0, 5)}`
                            : tr("Tiêu chuẩn", "Standard")}
                        </span>
                      </td>
                      <td className="text-center">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums font-semibold text-zinc-800 dark:text-zinc-200 bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-700 px-1.5 py-0.5 rounded-sm whitespace-nowrap">
                          <Box size={11} />
                          {facility.totalUnits ?? 0}
                        </span>
                      </td>
                      <td className="text-center">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/60 px-1.5 py-0.5 rounded-sm whitespace-nowrap">
                          <Users size={11} />
                          {facility.activeStaffCount ?? 0}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleQuickToggleStatus(facility)}
                          disabled={statusTogglingId === facility.id}
                          title={tr(
                            `Nhấn để bật/tắt nhanh giữa Hoạt động và Ngừng hoạt động (hiện tại: ${getFacilityStatusLabel(statusKey, true)})`,
                            `Click to switch between Active and Inactive (currently ${getFacilityStatusLabel(statusKey, false)})`
                          )}
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm text-[11px] font-semibold transition-colors cursor-pointer border whitespace-nowrap ${
                            statusKey === "active"
                              ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                              : statusKey === "maintenance" || statusKey === "suspended_new_bookings"
                              ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                              : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800/60 hover:bg-red-100 dark:hover:bg-red-900/50"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              statusKey === "active"
                                ? "bg-emerald-500"
                                : statusKey === "maintenance" || statusKey === "suspended_new_bookings"
                                ? "bg-amber-500"
                                : "bg-red-500"
                            }`}
                          />
                          {statusTogglingId === facility.id ? (
                            <RefreshCw size={12} className="animate-spin" />
                          ) : (
                            <span>{getFacilityStatusLabel(statusKey, isVi)}</span>
                          )}
                        </button>
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setActiveFacilityId(facility.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#18181B] dark:hover:border-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                            title={tr("Xem chi tiết & thống kê cơ sở", "View facility details & stats")}
                          >
                            <Eye size={12} /> {tr("Chi tiết", "Details")}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(facility)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:border-[#60A5FA] dark:hover:text-[#60A5FA] transition-colors cursor-pointer whitespace-nowrap"
                            title={tr("Chỉnh sửa cấu hình cơ sở", "Edit facility configuration")}
                          >
                            <Edit3 size={12} /> {tr("Sửa", "Edit")}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && (
          <div className="reference-pagination border-t border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8]/60 dark:bg-[#18181B]/60">
            <span className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
              {data.totalCount === 0
                ? tr("0 cơ sở", "0 facilities")
                : tr(
                    `Trang ${data.pageNumber} / ${Math.max(1, data.totalPages)} (Tổng ${data.totalCount} cơ sở)`,
                    `Showing page ${data.pageNumber} of ${Math.max(1, data.totalPages)} (Total ${data.totalCount} facilities)`
                  )}
            </span>
            <div className="reference-pagination-buttons">
              <button
                type="button"
                disabled={!data.hasPreviousPage || query.PageNumber <= 1}
                onClick={() => setQuery({ ...query, PageNumber: query.PageNumber - 1 })}
                className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-40"
              >
                <ChevronLeft size={14} /> {tr("Trước", "Previous")}
              </button>
              <button
                type="button"
                disabled={!data.hasNextPage}
                onClick={() => setQuery({ ...query, PageNumber: query.PageNumber + 1 })}
                className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-40"
              >
                {tr("Sau", "Next")} <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Facility Details Modal */}
      {selectedFacilityId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="relative w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            {/* Obsidian Header */}
            <div className="flex items-start justify-between px-6 py-4 bg-[#18181B] text-white border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-zinc-800 border border-zinc-700 text-zinc-100">
                  <Building2 size={20} />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-white">
                      {facilityDetail?.name || tr("Chi tiết cơ sở", "Facility Details")}
                    </h2>
                    {facilityDetail?.code && (
                      <span className="font-mono text-xs px-2 py-0.5 rounded-sm bg-zinc-800 border border-zinc-700 font-semibold text-zinc-200">
                        {facilityDetail.code}
                      </span>
                    )}
                    {facilityDetail?.status && (
                      <span
                        className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${
                          facilityDetail.status === "active"
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                            : facilityDetail.status === "maintenance" || facilityDetail.status === "suspended_new_bookings"
                            ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                            : "border-red-500/40 bg-red-500/15 text-red-300"
                        }`}
                      >
                        {getFacilityStatusLabel(facilityDetail.status, isVi)}
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-xs tabular-nums text-zinc-400 mt-0.5">
                    {tr("Mã chi nhánh", "Branch ID")}: #{selectedFacilityId} • {tr("Tạo lúc", "Created")}{" "}
                    {formatDate(facilityDetail?.createdAt, isVi)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeDetailModal}
                aria-label={tr("Đóng", "Close")}
                className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {loadingDetail ? (
                <div className="py-16 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  <RefreshCw size={24} className="animate-spin text-[#2563EB] dark:text-[#3B82F6] mx-auto mb-2" />
                  <span>{tr("Đang tải hồ sơ vận hành cơ sở...", "Loading full facility operational profile...")}</span>
                </div>
              ) : detailError ? (
                <div className="py-12 text-center text-xs text-red-600 dark:text-red-400">
                  <ShieldAlert size={28} className="mx-auto mb-2 text-red-500" />
                  <p className="font-semibold">{detailError}</p>
                  <button
                    type="button"
                    onClick={() => fetchFacilityDetail(selectedFacilityId)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 whitespace-nowrap"
                  >
                    <RefreshCw size={13} /> {tr("Thử lại", "Retry")}
                  </button>
                </div>
              ) : facilityDetail ? (
                <div className="space-y-6">
                  {/* Location & Operational Parameters */}
                  <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="p-3.5 rounded-lg bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800">
                      <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block mb-1">
                        {tr("Địa chỉ đầy đủ", "Full Address")}
                      </span>
                      <p className="text-xs font-medium text-zinc-950 dark:text-zinc-100">
                        {[
                          facilityDetail.addressLine,
                          facilityDetail.ward,
                          facilityDetail.district,
                          facilityDetail.city,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-lg bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800">
                      <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block mb-1">
                        {tr("Giờ hoạt động", "Operating Hours")}
                      </span>
                      <p className="font-mono text-xs tabular-nums font-medium text-zinc-950 dark:text-zinc-100 flex items-center gap-1.5">
                        <Clock size={13} className="text-zinc-500 dark:text-zinc-400" />
                        {facilityDetail.openingTime && facilityDetail.closingTime
                          ? `${facilityDetail.openingTime.slice(0, 5)} - ${facilityDetail.closingTime.slice(0, 5)}`
                          : tr("Tiêu chuẩn (24/7)", "Standard (24/7)")}
                      </p>
                      <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 mt-0.5 block">
                        {tr("Múi giờ", "Timezone")}: {facilityDetail.timezone || FACILITY_TIMEZONE}
                      </span>
                    </div>

                    <div className="p-3.5 rounded-lg bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800">
                      <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block mb-1">
                        {tr("Tọa độ", "Coordinates")}
                      </span>
                      <p className="text-xs font-mono tabular-nums text-zinc-950 dark:text-zinc-100 flex items-center gap-1">
                        <Globe size={13} className="text-zinc-500 dark:text-zinc-400" />
                        {facilityDetail.latitude != null ? facilityDetail.latitude.toFixed(4) : "0.0000"},{" "}
                        {facilityDetail.longitude != null ? facilityDetail.longitude.toFixed(4) : "0.0000"}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-lg bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800">
                      <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block mb-1">
                        {tr("Cập nhật cuối", "Last Updated")}
                      </span>
                      <p className="font-mono text-xs tabular-nums font-medium text-zinc-950 dark:text-zinc-100 flex items-center gap-1.5">
                        <Calendar size={13} className="text-zinc-500 dark:text-zinc-400" />
                        {formatDate(facilityDetail.updatedAt, isVi)}
                      </p>
                    </div>
                  </div>

                  {/* Unit Statistics Section */}
                  <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-display text-xs font-bold text-zinc-950 dark:text-zinc-100 uppercase tracking-wider">
                        {tr("Thống kê & Công suất ô kho", "Unit Statistics & Capacity")}
                      </h3>
                      <span className="font-mono text-xs tabular-nums font-semibold text-zinc-950 dark:text-zinc-100">
                        {tr("Lấp đầy", "Occupancy")}: {facilityDetail.unitStats?.occupancyRate ?? 0}%
                      </span>
                    </div>

                    {/* Occupancy bar */}
                    <div className="h-2 w-full overflow-hidden rounded-sm bg-[#D4D7DF] dark:bg-zinc-800 mb-4 flex">
                      <div
                        className="bg-[#2563EB] dark:bg-[#3B82F6] transition-all duration-300"
                        style={{
                          width: `${Math.min(100, facilityDetail.unitStats?.occupancyRate || 0)}%`,
                        }}
                        title={`${tr("Đang thuê", "Occupied")}: ${facilityDetail.unitStats?.occupancyRate || 0}%`}
                      />
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                      <div className="rounded-md bg-white dark:bg-[#121216] p-3 border border-[#D4D7DF] dark:border-zinc-800">
                        <span className="text-[10px] uppercase font-bold text-zinc-500 dark:text-zinc-400 block">
                          {tr("Tổng số", "Total")}
                        </span>
                        <strong className="font-display font-mono tabular-nums text-base font-bold text-zinc-950 dark:text-zinc-100">
                          {facilityDetail.unitStats?.totalUnits ?? 0}
                        </strong>
                      </div>
                      <div className="rounded-md bg-emerald-50 dark:bg-emerald-950/30 p-3 border border-emerald-200 dark:border-emerald-900/60">
                        <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400 block">
                          {tr("Còn trống", "Available")}
                        </span>
                        <strong className="font-display font-mono tabular-nums text-base font-bold text-emerald-800 dark:text-emerald-200">
                          {facilityDetail.unitStats?.available ?? 0}
                        </strong>
                      </div>
                      <div className="rounded-md bg-amber-50 dark:bg-amber-950/30 p-3 border border-amber-200 dark:border-amber-900/60">
                        <span className="text-[10px] uppercase font-bold text-amber-700 dark:text-amber-400 block">
                          {tr("Đã đặt chỗ", "Reserved")}
                        </span>
                        <strong className="font-display font-mono tabular-nums text-base font-bold text-amber-800 dark:text-amber-200">
                          {facilityDetail.unitStats?.reserved ?? 0}
                        </strong>
                      </div>
                      <div className="rounded-md bg-indigo-50 dark:bg-indigo-950/30 p-3 border border-indigo-200 dark:border-indigo-900/60">
                        <span className="text-[10px] uppercase font-bold text-indigo-700 dark:text-indigo-400 block">
                          {tr("Đang thuê", "Occupied")}
                        </span>
                        <strong className="font-display font-mono tabular-nums text-base font-bold text-indigo-900 dark:text-indigo-200">
                          {facilityDetail.unitStats?.occupied ?? 0}
                        </strong>
                      </div>
                      <div className="rounded-md bg-red-50 dark:bg-red-950/30 p-3 border border-red-200 dark:border-red-900/60">
                        <span className="text-[10px] uppercase font-bold text-red-700 dark:text-red-400 block">
                          {tr("Bảo trì", "Maintenance")}
                        </span>
                        <strong className="font-display font-mono tabular-nums text-base font-bold text-red-800 dark:text-red-200">
                          {facilityDetail.unitStats?.maintenance ?? 0}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Assigned Staff Section */}
                  <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-5">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Users size={15} className="text-zinc-600 dark:text-zinc-400" />
                        <h3 className="font-display text-xs font-bold text-zinc-950 dark:text-zinc-100 uppercase tracking-wider">
                          {tr("Nhân sự được phân công", "Assigned Staff")} ({facilityDetail.assignedStaff?.length || 0})
                        </h3>
                      </div>
                    </div>

                    {!facilityDetail.assignedStaff || facilityDetail.assignedStaff.length === 0 ? (
                      <div className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        <p>
                          {tr(
                            "Chưa có nhân sự nào được phân công cho chi nhánh này.",
                            "No staff members currently assigned to this facility branch."
                          )}
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E4E6EC] dark:divide-zinc-800 overflow-hidden rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216]">
                        {facilityDetail.assignedStaff.map((staff) => (
                          <div
                            key={staff.id}
                            className="flex items-center justify-between p-3.5 hover:bg-[#F4F5F8]/60 dark:hover:bg-[#18181B]/60 transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#18181B] dark:bg-zinc-800 border border-zinc-700 text-white font-display font-bold text-xs shrink-0">
                                {(staff.employeeName || "S")[0].toUpperCase()}
                              </span>
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <strong className="text-xs font-bold text-zinc-950 dark:text-zinc-100">
                                    {staff.employeeName}
                                  </strong>
                                  <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                                    ({staff.employeeCode})
                                  </span>
                                  <span
                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-sm border whitespace-nowrap ${
                                      staff.isActive
                                        ? "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                                        : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                                    }`}
                                  >
                                    {staff.isActive ? tr("Hoạt động", "Active") : tr("Ngừng hoạt động", "Inactive")}
                                  </span>
                                </div>
                                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                                  {tr("Vai trò", "Role")}:{" "}
                                  <span className="font-medium text-zinc-800 dark:text-zinc-300">
                                    {staff.assignmentRole}
                                  </span>{" "}
                                  • {tr("Phân công bởi", "Assigned by")} {staff.assignedByEmail || "Admin"}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400 hidden sm:inline whitespace-nowrap">
                                {tr("Từ", "Since")} {formatDate(staff.startsAt, isVi)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Modal Footer */}
                  <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-[#E4E6EC] dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => {
                        const fac = facilityDetail;
                        openStatusModal(fac);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Power size={14} /> {tr("Đổi trạng thái", "Change Status")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const fac = facilityDetail;
                        closeDetailModal();
                        openEditModal(fac);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Edit3 size={14} /> {tr("Chỉnh sửa thông tin", "Edit Information")}
                    </button>
                    <button
                      type="button"
                      onClick={closeDetailModal}
                      className="inline-flex items-center rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {tr("Đóng", "Close")}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Status Change Modal */}
      {statusModalFacility && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="relative w-full max-w-md overflow-hidden rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex items-start justify-between px-5 py-4 bg-[#18181B] text-white border-b border-zinc-800">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-400">
                  <Power size={18} />
                </span>
                <div>
                  <h3 className="font-display text-sm font-bold text-white">
                    {tr("Cập nhật trạng thái vận hành", "Update Operational Status")}
                  </h3>
                  <p className="font-mono text-xs text-zinc-400">
                    {statusModalFacility.name} ({statusModalFacility.code})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStatusModalFacility(null)}
                aria-label={tr("Đóng", "Close")}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleStatusSubmit} className="p-5 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Trạng thái mục tiêu", "Target Status")} <span className="text-red-600 dark:text-red-400">*</span>
                </span>
                <SelectDropdown
                  value={targetStatus}
                  options={facilityStatusOptions}
                  onChange={(e) => setTargetStatus(e.target?.value ?? e)}
                  className="w-full"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {tr("Lý do (tùy chọn)", "Reason (Optional)")}
                </span>
                <textarea
                  rows={3}
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  className="reference-input w-full !h-auto py-2 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  placeholder={tr(
                    "Nhập lý do (VD: Bảo trì định kỳ, hoàn tất cải tạo, tạm đóng chi nhánh)...",
                    "Enter justification (e.g. Scheduled facility maintenance, renovation completed, branch closed)..."
                  )}
                />
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E4E6EC] dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setStatusModalFacility(null)}
                  className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3.5 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {tr("Hủy", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={updatingStatus}
                  className="inline-flex items-center rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {updatingStatus
                    ? tr("Đang cập nhật...", "Updating...")
                    : tr("Xác nhận cập nhật", "Confirm Update")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
