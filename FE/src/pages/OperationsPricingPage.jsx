import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  CircleDollarSign,
  History,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Sliders,
  Sparkles,
  X,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";
import catalogApi from "../services/api/catalogApi";
import { useLanguage } from "../context/LanguageContext";

function formatMoney(val, isVi) {
  const num = Number(val) || 0;
  return isVi ? `${num.toLocaleString("vi-VN")} đ` : `${num.toLocaleString("en-US")} VND`;
}

function formatDateTime(val, isVi) {
  if (!val) return "—";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return new Intl.DateTimeFormat(isVi ? "vi-VN" : "en-US", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(d);
}

const todayIso = () => new Date().toISOString().slice(0, 10);

function getFeeTypes(isVi) {
  return [
    { value: "late_fee", label: isVi ? "Phí trễ hạn (late_fee)" : "Late Fee (late_fee)" },
    { value: "damage_fee", label: isVi ? "Phí hư hỏng (damage_fee)" : "Damage Fee (damage_fee)" },
    { value: "lost_key_fee", label: isVi ? "Phí mất chìa/khóa (lost_key_fee)" : "Lost Key/Lock Fee (lost_key_fee)" },
    { value: "maintenance_fee", label: isVi ? "Phí bảo trì (maintenance_fee)" : "Maintenance Fee (maintenance_fee)" },
    { value: "other", label: isVi ? "Phí khác (other)" : "Other Fee (other)" },
  ];
}

function getCalcMethods(isVi) {
  return [
    { value: "flat", label: isVi ? "Cố định (flat)" : "Flat Amount (flat)" },
    { value: "percentage", label: isVi ? "Phần trăm (percentage)" : "Percentage (percentage)" },
    { value: "per_day", label: isVi ? "Theo ngày (per_day)" : "Per Day (per_day)" },
  ];
}

export default function OperationsPricingPage() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = useCallback((vi, en) => (isVi ? vi : en), [isVi]);

  const feeTypes = useMemo(() => getFeeTypes(isVi), [isVi]);
  const calcMethods = useMemo(() => getCalcMethods(isVi), [isVi]);

  const [activeTab, setActiveTab] = useState("ranges"); // "ranges" | "rates" | "fees"
  const [facilities, setFacilities] = useState([]);
  const [unitTypes, setUnitTypes] = useState([]);

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Tab 1: Price Ranges
  const [ranges, setRanges] = useState([]);
  const [rangesLoading, setRangesLoading] = useState(true);
  const [rangeFilterUt, setRangeFilterUt] = useState("");
  const [rangeModal, setRangeModal] = useState(null);
  const [savingRange, setSavingRange] = useState(false);

  // Tab 2: Facility Rates + Bulk Sync
  const [rates, setRates] = useState([]);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [rateFilterFacility, setRateFilterFacility] = useState("");
  const [rateFilterUt, setRateFilterUt] = useState("");
  const [rateModal, setRateModal] = useState(null);
  const [savingRate, setSavingRate] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkFacilityId, setBulkFacilityId] = useState("");
  const [bulkValidFrom, setBulkValidFrom] = useState(todayIso());
  const [bulkValidTo, setBulkValidTo] = useState("");
  const [bulkRows, setBulkRows] = useState([]);
  const [savingBulk, setSavingBulk] = useState(false);

  // Tab 3: Fee Rules + Transfer Processing Fee + Old-Unit Cleaning Fees
  const [transferFeeOverview, setTransferFeeOverview] = useState(null);
  const [feesList, setFeesList] = useState([]);
  const [feesLoading, setFeesLoading] = useState(true);
  const [processingForm, setProcessingForm] = useState({
    amount: "150000",
    validFrom: todayIso(),
    validTo: "",
    reason: "",
    isActive: true,
  });
  const [savingProcessing, setSavingProcessing] = useState(false);

  const [cleaningForm, setCleaningForm] = useState({
    unitTypeId: "",
    amount: "0",
    validFrom: todayIso(),
    validTo: "",
    reason: "",
    isActive: true,
  });
  const [savingCleaning, setSavingCleaning] = useState(false);

  const [feeModal, setFeeModal] = useState(null);
  const [savingFee, setSavingFee] = useState(false);

  // Load reference facilities & unit types
  useEffect(() => {
    Promise.all([
      operationsApi.getFacilities({ PageSize: 100 }).catch(() => ({ items: [] })),
      catalogApi.getUnitTypes().catch(() => []),
    ]).then(([facRes, utList]) => {
      const facs = facRes?.items || [];
      const uts = Array.isArray(utList) ? utList : [];
      setFacilities(facs);
      setUnitTypes(uts);
      if (uts.length > 0) {
        setCleaningForm((prev) => (prev.unitTypeId ? prev : { ...prev, unitTypeId: String(uts[0].id) }));
      }
      if (facs.length > 0) {
        setBulkFacilityId((prev) => prev || String(facs[0].id));
      }
    });
  }, []);

  const showSuccess = (msg) => {
    setError("");
    setNotice(msg);
    setTimeout(() => setNotice(""), 4500);
  };

  // Load Tab 1: Price Ranges
  const loadRanges = useCallback(async () => {
    setRangesLoading(true);
    try {
      const res = await operationsApi.getPriceRanges({
        UnitTypeId: rangeFilterUt || undefined,
        PageSize: 100,
      });
      setRanges(res?.items || []);
    } catch (err) {
      setError(
        err?.message || tr("Không thể tải khung giá sàn–trần.", "Failed to load price ranges.")
      );
    } finally {
      setRangesLoading(false);
    }
  }, [rangeFilterUt, tr]);

  // Load Tab 2: Facility Rates
  const loadRates = useCallback(async () => {
    setRatesLoading(true);
    try {
      const res = await operationsApi.getRates({
        FacilityId: rateFilterFacility || undefined,
        UnitTypeId: rateFilterUt || undefined,
        PageSize: 100,
      });
      setRates(res?.items || []);
    } catch (err) {
      setError(
        err?.message || tr("Không thể tải biểu giá theo cơ sở.", "Failed to load facility rates.")
      );
    } finally {
      setRatesLoading(false);
    }
  }, [rateFilterFacility, rateFilterUt, tr]);

  // Load Tab 3: Fees & Transfer/Cleaning overview
  const loadFees = useCallback(async () => {
    setFeesLoading(true);
    try {
      const [tfRes, feeRes] = await Promise.all([
        operationsApi.getTransferFeeOverview(),
        operationsApi.getFees({ PageSize: 100 }),
      ]);
      setTransferFeeOverview(tfRes);
      setFeesList(feeRes?.items || []);
      const activeProc =
        (tfRes?.processingFees || []).find((f) => f.isActive) || tfRes?.processingFees?.[0];
      if (activeProc && activeProc.amount != null) {
        setProcessingForm((prev) => ({ ...prev, amount: String(activeProc.amount) }));
      }
    } catch (err) {
      setError(err?.message || tr("Không thể tải biểu phí hệ thống.", "Failed to load system fees."));
    } finally {
      setFeesLoading(false);
    }
  }, [tr]);

  useEffect(() => {
    loadRanges();
  }, [loadRanges]);

  useEffect(() => {
    if (activeTab === "rates") loadRates();
  }, [activeTab, loadRates]);

  useEffect(() => {
    if (activeTab === "fees") loadFees();
  }, [activeTab, loadFees]);

  // Map UnitTypeId -> active PriceRange for quick hint on Rates tab
  const priceRangeByUt = useMemo(() => {
    const map = new Map();
    for (const r of ranges) {
      if (!map.has(r.unitTypeId)) map.set(r.unitTypeId, r);
    }
    return map;
  }, [ranges]);

  // --- Handlers: Price Range ---
  async function handleSaveRange(e) {
    e.preventDefault();
    if (!rangeModal) return;
    const min = Number(rangeModal.minMonthlyRate);
    const max = Number(rangeModal.maxMonthlyRate);
    if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min) {
      setError(
        tr(
          "Giá trần (MaxMonthlyRate) phải lớn hơn hoặc bằng Giá sàn (MinMonthlyRate >= 0).",
          "Ceiling rate (MaxMonthlyRate) must be greater than or equal to floor rate (MinMonthlyRate >= 0)."
        )
      );
      return;
    }
    if (rangeModal.validTo && rangeModal.validTo <= rangeModal.validFrom) {
      setError(
        tr(
          "Ngày kết thúc (ValidTo) phải lớn hơn ngày bắt đầu (ValidFrom).",
          "End date (ValidTo) must be later than start date (ValidFrom)."
        )
      );
      return;
    }
    setSavingRange(true);
    setError("");
    try {
      await operationsApi.upsertPriceRange({
        ...(rangeModal.id ? { id: rangeModal.id } : {}),
        unitTypeId: Number(rangeModal.unitTypeId),
        minMonthlyRate: min,
        maxMonthlyRate: max,
        validFrom: rangeModal.validFrom,
        validTo: rangeModal.validTo || null,
        reason: rangeModal.reason?.trim() || null,
      });
      setRangeModal(null);
      showSuccess(tr("Đã lưu khung giá sàn–trần thành công.", "Price range saved successfully."));
      loadRanges();
    } catch (err) {
      setError(err?.message || tr("Không thể lưu khung giá.", "Failed to save price range."));
    } finally {
      setSavingRange(false);
    }
  }

  // --- Handlers: Facility Rate ---
  async function handleSaveRate(e) {
    e.preventDefault();
    if (!rateModal) return;
    const monthly = Number(rateModal.monthlyRate);
    const deposit = rateModal.depositAmount !== "" ? Number(rateModal.depositAmount) : undefined;
    const booking = Number(rateModal.bookingFee || 0);
    if (!Number.isFinite(monthly) || monthly < 0) {
      setError(tr("Giá thuê tháng phải >= 0.", "Monthly rate must be >= 0."));
      return;
    }
    setSavingRate(true);
    setError("");
    try {
      await operationsApi.upsertRate({
        ...(rateModal.id ? { id: rateModal.id } : {}),
        facilityId: Number(rateModal.facilityId),
        unitTypeId: Number(rateModal.unitTypeId),
        monthlyRate: monthly,
        ...(deposit !== undefined ? { depositAmount: deposit } : {}),
        bookingFee: booking,
        validFrom: rateModal.validFrom,
        validTo: rateModal.validTo || null,
      });
      setRateModal(null);
      showSuccess(tr("Đã lưu biểu giá cơ sở thành công.", "Facility rate saved successfully."));
      loadRates();
    } catch (err) {
      setError(
        err?.message ||
          tr(
            "Không thể lưu biểu giá (kiểm tra xem giá có nằm trong khung sàn–trần không).",
            "Failed to save rate (check that the rate falls within the floor–ceiling price range)."
          )
      );
    } finally {
      setSavingRate(false);
    }
  }

  function openBulkSyncModal() {
    const initialRows = unitTypes.map((ut) => {
      const range = priceRangeByUt.get(ut.id);
      const existing = rates.find(
        (r) => String(r.facilityId) === String(bulkFacilityId) && r.unitTypeId === ut.id
      );
      return {
        unitTypeId: ut.id,
        unitTypeCode: ut.code,
        unitTypeName: ut.name,
        monthlyRate: existing ? String(existing.monthlyRate) : range ? String(range.minMonthlyRate) : "",
        depositAmount: existing ? String(existing.depositAmount) : "",
        bookingFee: existing ? String(existing.bookingFee) : "0",
      };
    });
    setBulkRows(initialRows);
    setBulkModalOpen(true);
  }

  async function handleBulkSyncSubmit(e) {
    e.preventDefault();
    const validItems = bulkRows
      .filter((row) => row.monthlyRate !== "" && Number(row.monthlyRate) >= 0)
      .map((row) => ({
        unitTypeId: Number(row.unitTypeId),
        monthlyRate: Number(row.monthlyRate),
        ...(row.depositAmount !== "" ? { depositAmount: Number(row.depositAmount) } : {}),
        bookingFee: Number(row.bookingFee || 0),
      }));
    if (!bulkFacilityId || validItems.length === 0) {
      setError(
        tr(
          "Chọn cơ sở và nhập giá cho ít nhất 1 loại kho.",
          "Select a facility and enter rates for at least 1 unit type."
        )
      );
      return;
    }
    setSavingBulk(true);
    setError("");
    try {
      await operationsApi.bulkSyncRates({
        facilityId: Number(bulkFacilityId),
        validFrom: bulkValidFrom,
        validTo: bulkValidTo || null,
        rates: validItems,
      });
      setBulkModalOpen(false);
      showSuccess(
        tr(
          `Đã đồng bộ hàng loạt ${validItems.length} biểu giá thành công.`,
          `Successfully bulk-synced ${validItems.length} rates.`
        )
      );
      loadRates();
    } catch (err) {
      setError(
        err?.message ||
          tr(
            "Đồng bộ hàng loạt thất bại (kiểm tra khung giá sàn–trần).",
            "Bulk sync failed (check floor–ceiling price ranges)."
          )
      );
    } finally {
      setSavingBulk(false);
    }
  }

  // --- Handlers: Transfer Processing Fee & Old-Unit Cleaning Fee ---
  async function handleSaveProcessingFee(e) {
    e.preventDefault();
    const amount = Number(processingForm.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      setError(
        tr(
          "Phí xử lý chuyển cơ sở phải >= 0 (không khóa trần).",
          "Cross-facility processing fee must be >= 0 (no upper cap)."
        )
      );
      return;
    }
    if (!processingForm.reason.trim()) {
      setError(
        tr(
          "Vui lòng nhập lý do cập nhật phí xử lý chuyển cơ sở (bắt buộc).",
          "Please enter a reason for updating the cross-facility processing fee (required)."
        )
      );
      return;
    }
    setSavingProcessing(true);
    setError("");
    try {
      await operationsApi.upsertTransferProcessingFee({
        amount,
        validFrom: processingForm.validFrom,
        validTo: processingForm.validTo || null,
        reason: processingForm.reason.trim(),
        isActive: Boolean(processingForm.isActive),
      });
      setProcessingForm((prev) => ({ ...prev, reason: "", validTo: "" }));
      showSuccess(
        tr("Đã lưu phí xử lý chuyển cơ sở thành công.", "Cross-facility processing fee saved successfully.")
      );
      loadFees();
    } catch (err) {
      const msg =
        err?.message ||
        tr("Không thể lưu phí xử lý chuyển cơ sở.", "Failed to save cross-facility processing fee.");
      setError(
        err?.status === 409
          ? `${msg} ${tr(
              "(Gợi ý: Quy tắc hiện hành đang được dùng — hãy chọn ngày ValidFrom mới để tạo phiên bản mới.)",
              "(Tip: Current rule is in use — choose a new ValidFrom date to publish a new version.)"
            )}`
          : msg
      );
    } finally {
      setSavingProcessing(false);
    }
  }

  async function handleSaveCleaningFee(e) {
    e.preventDefault();
    const amount = Number(cleaningForm.amount);
    if (!cleaningForm.unitTypeId) {
      setError(tr("Vui lòng chọn loại kho (UnitType).", "Please select a unit type."));
      return;
    }
    if (!Number.isFinite(amount) || amount < 0) {
      setError(tr("Phí vệ sinh kho cũ phải >= 0.", "Old-unit cleaning fee must be >= 0."));
      return;
    }
    if (!cleaningForm.reason.trim()) {
      setError(
        tr(
          "Vui lòng nhập lý do cập nhật phí vệ sinh kho cũ (bắt buộc).",
          "Please enter a reason for updating the old-unit cleaning fee (required)."
        )
      );
      return;
    }
    setSavingCleaning(true);
    setError("");
    try {
      // Pass facilityId: null to apply globally for transfer transactions
      await operationsApi.upsertCleaningFee({
        facilityId: null,
        unitTypeId: Number(cleaningForm.unitTypeId),
        amount,
        validFrom: cleaningForm.validFrom,
        validTo: cleaningForm.validTo || null,
        reason: cleaningForm.reason.trim(),
        isActive: Boolean(cleaningForm.isActive),
      });
      setCleaningForm((prev) => ({ ...prev, reason: "", validTo: "" }));
      showSuccess(
        tr(
          "Đã lưu phí vệ sinh kho cũ toàn hệ thống (facilityId: null) thành công.",
          "System-wide old-unit cleaning fee (facilityId: null) saved successfully."
        )
      );
      loadFees();
    } catch (err) {
      const msg =
        err?.message || tr("Không thể lưu phí vệ sinh kho cũ.", "Failed to save old-unit cleaning fee.");
      setError(
        err?.status === 409
          ? `${msg} ${tr(
              "(Gợi ý: Quy tắc đang được dùng — hãy chọn ValidFrom mới để ban hành phiên bản mới.)",
              "(Tip: Rule is currently in use — choose a new ValidFrom date to publish a new version.)"
            )}`
          : msg
      );
    } finally {
      setSavingCleaning(false);
    }
  }

  // --- Handlers: General Fee Rule ---
  async function handleSaveGeneralFee(e) {
    e.preventDefault();
    if (!feeModal) return;
    setSavingFee(true);
    setError("");
    try {
      let normalizedConditions = feeModal.conditions?.trim() || "{}";
      if (feeModal.feeType === "late_fee" && feeModal.calculationMethod === "percentage") {
        try {
          const parsed = JSON.parse(normalizedConditions);
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && !parsed.base) {
            normalizedConditions = JSON.stringify({ ...parsed, base: "daily_rent" });
          }
        } catch {
          normalizedConditions = JSON.stringify({ base: "daily_rent" });
        }
      }
      await operationsApi.upsertFee({
        ...(feeModal.id ? { id: feeModal.id } : {}),
        facilityId: feeModal.facilityId ? Number(feeModal.facilityId) : null,
        code: feeModal.code.trim().toUpperCase(),
        feeType: feeModal.feeType,
        calculationMethod: feeModal.calculationMethod,
        amount: feeModal.calculationMethod !== "percentage" ? Number(feeModal.amount || 0) : null,
        ratePercent: feeModal.calculationMethod === "percentage" ? Number(feeModal.ratePercent || 0) : null,
        graceDays: Number(feeModal.graceDays || 0),
        conditions: normalizedConditions,
        validFrom: feeModal.validFrom,
        validTo: feeModal.validTo || null,
        isActive: Boolean(feeModal.isActive),
        reason: feeModal.reason?.trim() || null,
      });
      setFeeModal(null);
      showSuccess(tr("Đã lưu quy tắc biểu phí thành công.", "Fee rule saved successfully."));
      loadFees();
    } catch (err) {
      setError(err?.message || tr("Không thể lưu quy tắc biểu phí.", "Failed to save fee rule."));
    } finally {
      setSavingFee(false);
    }
  }

  const selectedRateRange = rateModal ? priceRangeByUt.get(Number(rateModal.unitTypeId)) : null;

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
              {tr("Khung giá, Biểu giá & Phí hệ thống", "Price Ranges, Rates & System Fees")}
            </h1>
            <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-[11px] font-bold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
              SYS-OPS
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {tr(
              "Quản lý khung giá sàn–trần, biểu giá thuê theo cơ sở, phí chuyển cơ sở, phí vệ sinh kho cũ và các biểu phí hệ thống.",
              "Manage floor–ceiling price ranges, facility rental rates, cross-facility transfer fees, old-unit cleaning fees, and system fee rules."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadRanges();
              if (activeTab === "rates") loadRates();
              if (activeTab === "fees") loadFees();
            }}
            className="reference-refresh !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-600 dark:!text-zinc-300 hover:!bg-[#F4F5F8] dark:hover:!bg-zinc-800 hover:!text-zinc-950 dark:hover:!text-zinc-100"
            title={tr("Làm mới", "Refresh")}
            aria-label={tr("Làm mới", "Refresh")}
          >
            <RefreshCw size={15} className={rangesLoading || ratesLoading || feesLoading ? "animate-spin" : ""} />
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

      {/* 3 Tabs Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#D4D7DF] dark:border-zinc-800">
        {[
          ["ranges", tr("1. Khung giá sàn–trần (PriceRange)", "1. Floor–Ceiling Ranges (PriceRange)"), Sliders],
          ["rates", tr("2. Biểu giá theo cơ sở (FacilityRate)", "2. Facility Rates (FacilityRate)"), Layers],
          ["fees", tr("3. Biểu phí hệ thống & Chuyển kho (FeeRule)", "3. System & Transfer Fees (FeeRule)"), CircleDollarSign],
        ].map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setError("");
              setActiveTab(id);
            }}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold transition-colors border-b-2 -mb-px cursor-pointer whitespace-nowrap ${
              activeTab === id
                ? "border-[#18181B] text-zinc-950 dark:border-[#3B82F6] dark:text-[#60A5FA]"
                : "border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200"
            }`}
          >
            <Icon size={14} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Price Ranges */}
      {activeTab === "ranges" && (
        <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
          <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
            <div>
              <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                {tr("Khung giá sàn–trần theo Loại kho", "Floor–Ceiling Price Ranges by Unit Type")}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {tr(
                  "Quản lý cơ sở chỉ được phép đặt giá thuê cơ sở nằm trong khung [Giá sàn – Giá trần] này.",
                  "Facility Managers may only set facility rental rates within these [Floor – Ceiling] bounds."
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={rangeFilterUt}
                onChange={(e) => setRangeFilterUt(e.target.value)}
                className="reference-select !w-auto !py-1.5 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
              >
                <option value="">{tr("Tất cả loại kho", "All unit types")}</option>
                {unitTypes.map((ut) => (
                  <option key={ut.id} value={ut.id}>
                    {ut.code} — {ut.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  setRangeModal({
                    id: null,
                    unitTypeId: unitTypes[0]?.id ? String(unitTypes[0].id) : "",
                    minMonthlyRate: "500000",
                    maxMonthlyRate: "2000000",
                    validFrom: todayIso(),
                    validTo: "",
                    reason: "",
                  })
                }
                className="bastion-chamfer-sm inline-flex items-center gap-1.5 bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus size={14} /> {tr("Thêm khung giá", "Add Price Range")}
              </button>
            </div>
          </div>

          <div className="reference-table-scroll overflow-x-auto">
            <table className="reference-table w-full">
              <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th>{tr("Loại kho", "Unit Type")}</th>
                  <th className="whitespace-nowrap">{tr("Giá sàn / tháng", "Floor / Month")}</th>
                  <th className="whitespace-nowrap">{tr("Giá trần / tháng", "Ceiling / Month")}</th>
                  <th className="whitespace-nowrap">{tr("Hiệu lực", "Effective Window")}</th>
                  <th className="text-right pr-6 whitespace-nowrap">{tr("Thao tác", "Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                {rangesLoading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      {tr("Đang tải khung giá...", "Loading price ranges...")}
                    </td>
                  </tr>
                ) : ranges.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      {tr("Chưa có khung giá sàn–trần nào được cấu hình.", "No price ranges configured yet.")}
                    </td>
                  </tr>
                ) : (
                  ranges.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                      <td>
                        <div className="font-semibold text-zinc-950 dark:text-zinc-100">{r.unitTypeName}</div>
                        <div className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                          {r.unitTypeCode}
                        </div>
                      </td>
                      <td className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {formatMoney(r.minMonthlyRate, isVi)}
                      </td>
                      <td className="font-mono tabular-nums font-bold text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap">
                        {formatMoney(r.maxMonthlyRate, isVi)}
                      </td>
                      <td className="font-mono tabular-nums text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        {r.validFrom} → {r.validTo || tr("Không giới hạn", "No end date")}
                      </td>
                      <td className="text-right pr-6">
                        <button
                          type="button"
                          onClick={() =>
                            setRangeModal({
                              id: r.id,
                              unitTypeId: String(r.unitTypeId),
                              minMonthlyRate: String(r.minMonthlyRate),
                              maxMonthlyRate: String(r.maxMonthlyRate),
                              validFrom: r.validFrom || todayIso(),
                              validTo: r.validTo || "",
                              reason: "",
                            })
                          }
                          className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#18181B] dark:hover:border-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {tr("Chỉnh sửa", "Edit")}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: Facility Rates */}
      {activeTab === "rates" && (
        <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
          <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
            <div>
              <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                {tr("Biểu giá thuê theo Cơ sở", "Facility Rental Rates")}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {tr(
                  "Cấu hình giá thuê tháng, tiền cọc và phí đặt giữ chỗ cho từng cơ sở (bắt buộc nằm trong khung giá sàn–trần).",
                  "Configure monthly rent, security deposit, and booking fees per facility (must fall within PriceRange)."
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={rateFilterFacility}
                onChange={(e) => setRateFilterFacility(e.target.value)}
                className="reference-select !w-auto !py-1.5 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
              >
                <option value="">{tr("Tất cả cơ sở", "All facilities")}</option>
                {facilities.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.code} — {f.name}
                  </option>
                ))}
              </select>
              <select
                value={rateFilterUt}
                onChange={(e) => setRateFilterUt(e.target.value)}
                className="reference-select !w-auto !py-1.5 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
              >
                <option value="">{tr("Tất cả loại kho", "All unit types")}</option>
                {unitTypes.map((ut) => (
                  <option key={ut.id} value={ut.id}>
                    {ut.code} — {ut.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={openBulkSyncModal}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sparkles size={14} /> {tr("Đồng bộ hàng loạt", "Bulk Sync")}
              </button>
              <button
                type="button"
                onClick={() =>
                  setRateModal({
                    id: null,
                    facilityId: facilities[0]?.id ? String(facilities[0].id) : "",
                    unitTypeId: unitTypes[0]?.id ? String(unitTypes[0].id) : "",
                    monthlyRate: "",
                    depositAmount: "",
                    bookingFee: "0",
                    validFrom: todayIso(),
                    validTo: "",
                  })
                }
                className="bastion-chamfer-sm inline-flex items-center gap-1.5 bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus size={14} /> {tr("Thêm biểu giá", "Add Rate")}
              </button>
            </div>
          </div>

          <div className="reference-table-scroll overflow-x-auto">
            <table className="reference-table w-full">
              <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th>{tr("Cơ sở", "Facility")}</th>
                  <th>{tr("Loại kho", "Unit Type")}</th>
                  <th className="whitespace-nowrap">{tr("Giá thuê / tháng", "Monthly Rate")}</th>
                  <th className="whitespace-nowrap">{tr("Khung sàn–trần", "Price Range")}</th>
                  <th className="whitespace-nowrap">{tr("Tiền cọc", "Deposit")}</th>
                  <th className="whitespace-nowrap">{tr("Phí đặt chỗ", "Booking Fee")}</th>
                  <th className="whitespace-nowrap">{tr("Hiệu lực", "Effective")}</th>
                  <th className="text-right pr-6 whitespace-nowrap">{tr("Thao tác", "Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                {ratesLoading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      {tr("Đang tải biểu giá cơ sở...", "Loading facility rates...")}
                    </td>
                  </tr>
                ) : rates.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      {tr("Chưa có biểu giá cơ sở nào khớp bộ lọc.", "No facility rates match the current filters.")}
                    </td>
                  </tr>
                ) : (
                  rates.map((rate) => {
                    const range = priceRangeByUt.get(rate.unitTypeId);
                    return (
                      <tr key={rate.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                        <td className="font-semibold text-zinc-950 dark:text-zinc-100">{rate.facilityName}</td>
                        <td className="text-zinc-700 dark:text-zinc-300">{rate.unitTypeName}</td>
                        <td className="font-mono tabular-nums font-bold text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap">
                          {formatMoney(rate.monthlyRate, isVi)}
                        </td>
                        <td className="font-mono tabular-nums text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                          {range
                            ? `${formatMoney(range.minMonthlyRate, isVi)} – ${formatMoney(range.maxMonthlyRate, isVi)}`
                            : tr("Chưa giới hạn", "Unbounded")}
                        </td>
                        <td className="font-mono tabular-nums text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                          {formatMoney(rate.depositAmount, isVi)}
                        </td>
                        <td className="font-mono tabular-nums text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                          {formatMoney(rate.bookingFee, isVi)}
                        </td>
                        <td className="font-mono tabular-nums text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          {rate.validFrom} → {rate.validTo || "∞"}
                        </td>
                        <td className="text-right pr-6">
                          <button
                            type="button"
                            onClick={() =>
                              setRateModal({
                                id: rate.id,
                                facilityId: String(rate.facilityId),
                                unitTypeId: String(rate.unitTypeId),
                                monthlyRate: String(rate.monthlyRate),
                                depositAmount: String(rate.depositAmount),
                                bookingFee: String(rate.bookingFee),
                                validFrom: rate.validFrom || todayIso(),
                                validTo: rate.validTo || "",
                              })
                            }
                            className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#18181B] dark:hover:border-zinc-500 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {tr("Sửa", "Edit")}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: System Fees + Transfer Processing Fee + Old-Unit Cleaning Fees */}
      {activeTab === "fees" && (
        <div className="space-y-6">
          {/* Sub-section A: Transfer Processing Fee & Old-Unit Cleaning Fees */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Cross-Facility Processing Fee */}
            <section className="reference-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-5 space-y-4">
              <div className="flex items-start gap-2.5 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-700 text-[#2563EB] dark:text-[#3B82F6]">
                  <ArrowLeftRight size={17} />
                </span>
                <div>
                  <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                    {tr(
                      "Phí xử lý chuyển cơ sở (CROSS_FACILITY_PROCESSING_FEE)",
                      "Cross-Facility Transfer Processing Fee (CROSS_FACILITY_PROCESSING_FEE)"
                    )}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {tr(
                      "Áp dụng cố định khi chuyển khác cơ sở (amount >= 0, không khóa trần; bắt buộc nhập lý do).",
                      "Flat fee applied to cross-facility transfers (amount >= 0, no upper cap; reason required)."
                    )}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveProcessingFee} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Số tiền (VNĐ)", "Amount (VND)")} <span className="text-red-600 dark:text-red-400">*</span>
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      required
                      value={processingForm.amount}
                      onChange={(e) => setProcessingForm({ ...processingForm, amount: e.target.value })}
                      className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Hiệu lực từ", "ValidFrom")} *
                    </span>
                    <input
                      type="date"
                      required
                      value={processingForm.validFrom}
                      onChange={(e) => setProcessingForm({ ...processingForm, validFrom: e.target.value })}
                      className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Đến ngày (tùy chọn)", "ValidTo (optional)")}
                    </span>
                    <input
                      type="date"
                      value={processingForm.validTo}
                      onChange={(e) => setProcessingForm({ ...processingForm, validTo: e.target.value })}
                      className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Lý do thay đổi (Audit Log)", "Change Reason (Audit Log)")}{" "}
                    <span className="text-red-600 dark:text-red-400">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    value={processingForm.reason}
                    onChange={(e) => setProcessingForm({ ...processingForm, reason: e.target.value })}
                    className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    placeholder={tr(
                      "VD: Điều chỉnh phí xử lý chuyển kho theo chi phí vận hành...",
                      "e.g. Adjust transfer processing fee to match operating costs..."
                    )}
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={processingForm.isActive}
                      onChange={(e) => setProcessingForm({ ...processingForm, isActive: e.target.checked })}
                      className="h-4 w-4 rounded-sm border-[#D4D7DF] dark:border-zinc-600 text-[#2563EB]"
                    />
                    <span>{tr("Đang kích hoạt", "Active")}</span>
                  </label>
                  <button
                    type="submit"
                    disabled={savingProcessing}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <Save size={13} />
                    {savingProcessing
                      ? tr("Đang lưu...", "Saving...")
                      : tr("Lưu phí chuyển cơ sở", "Save Processing Fee")}
                  </button>
                </div>
              </form>

              <div className="border-t border-[#E4E6EC] dark:border-zinc-800 pt-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block mb-2">
                  {tr("Phiên bản phí xử lý hiện có", "Existing Processing Fee Versions")} (
                  {transferFeeOverview?.processingFees?.length || 0})
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {(transferFeeOverview?.processingFees || []).map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-2 rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800 px-3 py-1.5 text-xs"
                    >
                      <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                        {formatMoney(f.amount || 0, isVi)}
                      </span>
                      <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                        {f.validFrom} → {f.validTo || "∞"}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                          f.isActive
                            ? "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                            : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                        }`}
                      >
                        {f.isActive ? tr("Đang bật", "Active") : tr("Đã tắt", "Inactive")}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Old-Unit Cleaning Fees (Global facilityId: null) */}
            <section className="reference-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-5 space-y-4">
              <div className="flex items-start gap-2.5 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-400">
                  <Sparkles size={17} />
                </span>
                <div>
                  <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                    {tr(
                      "Phí vệ sinh kho cũ theo Loại kho (Hybrid — facilityId: null)",
                      "Old-Unit Cleaning Fee by Unit Type (Hybrid — facilityId: null)"
                    )}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {tr(
                      "Áp dụng toàn hệ thống theo loại kho rời đi (0 đ cho kho khô; thu phí theo loại kho chuyên dụng).",
                      "Applies system-wide by departing unit type (0 VND for dry units; charged for specialized units)."
                    )}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveCleaningFee} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Loại kho cũ (UnitType)", "Departing Unit Type")} <span className="text-red-600 dark:text-red-400">*</span>
                    </span>
                    <select
                      required
                      value={cleaningForm.unitTypeId}
                      onChange={(e) => setCleaningForm({ ...cleaningForm, unitTypeId: e.target.value })}
                      className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
                    >
                      {unitTypes.map((ut) => (
                        <option key={ut.id} value={ut.id}>
                          {ut.code} — {ut.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Phí vệ sinh (VNĐ)", "Cleaning Fee (VND)")} <span className="text-red-600 dark:text-red-400">*</span>
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      required
                      value={cleaningForm.amount}
                      onChange={(e) => setCleaningForm({ ...cleaningForm, amount: e.target.value })}
                      className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Hiệu lực từ", "ValidFrom")} *
                    </span>
                    <input
                      type="date"
                      required
                      value={cleaningForm.validFrom}
                      onChange={(e) => setCleaningForm({ ...cleaningForm, validFrom: e.target.value })}
                      className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Đến ngày (tùy chọn)", "ValidTo (optional)")}
                    </span>
                    <input
                      type="date"
                      value={cleaningForm.validTo}
                      onChange={(e) => setCleaningForm({ ...cleaningForm, validTo: e.target.value })}
                      className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Lý do thay đổi (Audit Log)", "Change Reason (Audit Log)")}{" "}
                    <span className="text-red-600 dark:text-red-400">*</span>
                  </span>
                  <input
                    type="text"
                    required
                    value={cleaningForm.reason}
                    onChange={(e) => setCleaningForm({ ...cleaningForm, reason: e.target.value })}
                    className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    placeholder={tr(
                      "VD: Chuẩn hóa biểu phí vệ sinh kho lạnh...",
                      "e.g. Standardize cold-storage unit cleaning fee..."
                    )}
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cleaningForm.isActive}
                      onChange={(e) => setCleaningForm({ ...cleaningForm, isActive: e.target.checked })}
                      className="h-4 w-4 rounded-sm border-[#D4D7DF] dark:border-zinc-600 text-[#2563EB]"
                    />
                    <span>{tr("Đang kích hoạt", "Active")}</span>
                  </label>
                  <button
                    type="submit"
                    disabled={savingCleaning}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <Save size={13} />
                    {savingCleaning
                      ? tr("Đang lưu...", "Saving...")
                      : tr("Lưu phí vệ sinh", "Save Cleaning Fee")}
                  </button>
                </div>
              </form>

              <div className="border-t border-[#E4E6EC] dark:border-zinc-800 pt-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block mb-2">
                  {tr("Biểu phí vệ sinh theo loại kho", "Cleaning Fees by Unit Type")} (
                  {transferFeeOverview?.cleaningFees?.length || 0})
                </span>
                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {(transferFeeOverview?.cleaningFees || []).map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between gap-2 rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#E4E6EC] dark:border-zinc-800 px-3 py-1.5 text-xs"
                    >
                      <span className="font-mono text-zinc-700 dark:text-zinc-300 truncate">
                        {f.unitTypeName || f.code}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                        {formatMoney(f.amount || 0, isVi)}
                      </span>
                      <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap">{f.validFrom}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* Sub-section B: General Fee Rules Table */}
          <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
            <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                  {tr("Toàn bộ Biểu phí Hệ thống (Fee Rules)", "All System Fee Rules")}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {tr(
                    "Phí quá hạn, hư hỏng, mất chìa khóa, bảo trì và các biểu phí bổ sung.",
                    "Late fees, damage fees, lost key fees, maintenance charges, and other fee rules."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFeeModal({
                    id: null,
                    facilityId: "",
                    code: "",
                    feeType: "late_fee",
                    calculationMethod: "flat",
                    amount: "50000",
                    ratePercent: "",
                    graceDays: "0",
                    conditions: "{}",
                    validFrom: todayIso(),
                    validTo: "",
                    isActive: true,
                    reason: "",
                  })
                }
                className="bastion-chamfer-sm inline-flex items-center gap-1.5 bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus size={14} /> {tr("Thêm biểu phí", "Add Fee Rule")}
              </button>
            </div>

            <div className="reference-table-scroll overflow-x-auto">
              <table className="reference-table w-full">
                <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                  <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th className="whitespace-nowrap">{tr("Mã phí", "Fee Code")}</th>
                    <th className="whitespace-nowrap">{tr("Loại phí", "Fee Type")}</th>
                    <th className="whitespace-nowrap">{tr("Phạm vi", "Scope")}</th>
                    <th className="whitespace-nowrap">{tr("Cách tính", "Method")}</th>
                    <th className="whitespace-nowrap">{tr("Giá trị", "Value")}</th>
                    <th className="whitespace-nowrap">{tr("Ngày ân hạn", "Grace Days")}</th>
                    <th className="whitespace-nowrap">{tr("Hiệu lực", "Effective")}</th>
                    <th className="whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                    <th className="whitespace-nowrap text-right">{tr("Thao tác", "Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                  {feesLoading ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr("Đang tải biểu phí...", "Loading fee rules...")}
                      </td>
                    </tr>
                  ) : feesList.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr("Chưa có biểu phí nào.", "No fee rules configured yet.")}
                      </td>
                    </tr>
                  ) : (
                    feesList.map((fee) => {
                      const isTransferOrCleaning =
                        fee.feeType === "transfer_processing_fee" || fee.feeType === "cleaning_fee";
                      return (
                        <tr key={fee.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                          <td className="font-mono text-xs font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                            {fee.code}
                          </td>
                          <td>
                            <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                              {fee.feeType}
                            </span>
                          </td>
                          <td className="text-xs text-zinc-600 dark:text-zinc-400">
                            {fee.facilityName || tr("Toàn hệ thống", "System-wide")}
                          </td>
                          <td className="font-mono text-xs text-zinc-700 dark:text-zinc-300 whitespace-nowrap">{fee.calculationMethod}</td>
                          <td className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                            {fee.calculationMethod === "percentage"
                              ? `${fee.ratePercent ?? 0}%`
                              : formatMoney(fee.amount ?? 0, isVi)}
                          </td>
                          <td className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300">{fee.graceDays}</td>
                          <td className="font-mono tabular-nums text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                            {fee.validFrom} → {fee.validTo || "∞"}
                          </td>
                          <td>
                            <span
                              className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                                fee.isActive
                                  ? "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                                  : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                              }`}
                            >
                              {fee.isActive ? tr("Đang bật", "Active") : tr("Đã tắt", "Inactive")}
                            </span>
                          </td>
                          <td className="text-right whitespace-nowrap">
                            {isTransferOrCleaning ? (
                              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                                {tr("Chỉnh ở mục trên", "Edit above")}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setFeeModal({
                                    id: fee.id,
                                    facilityId: fee.facilityId ? String(fee.facilityId) : "",
                                    code: fee.code || "",
                                    feeType: fee.feeType || "late_fee",
                                    calculationMethod: fee.calculationMethod || "flat",
                                    amount: fee.amount != null ? String(fee.amount) : "",
                                    ratePercent: fee.ratePercent != null ? String(fee.ratePercent) : "",
                                    graceDays: String(fee.graceDays ?? 0),
                                    conditions: fee.conditions || "{}",
                                    validFrom: fee.validFrom || todayIso(),
                                    validTo: fee.validTo || "",
                                    isActive: Boolean(fee.isActive),
                                    reason: "",
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors cursor-pointer"
                              >
                                <Pencil size={12} />
                                {tr("Sửa", "Edit")}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Sub-section C: Transfer & Cleaning Fee Audit History */}
          <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
            <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <History size={16} className="text-zinc-600 dark:text-zinc-400" />
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                  {tr("Lịch sử kiểm toán thay đổi Biểu phí", "Fee Change Audit History")}
                </h2>
              </div>
              <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                {tr(
                  `${transferFeeOverview?.auditHistory?.length || 0} bản ghi`,
                  `${transferFeeOverview?.auditHistory?.length || 0} records`
                )}
              </span>
            </div>
            <div className="reference-table-scroll overflow-x-auto">
              <table className="reference-table w-full text-xs">
                <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                  <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th className="whitespace-nowrap">{tr("Thời gian", "Timestamp")}</th>
                    <th className="whitespace-nowrap">{tr("Người thực hiện", "Actor")}</th>
                    <th className="whitespace-nowrap">{tr("Hành động", "Action")}</th>
                    <th className="whitespace-nowrap">{tr("Mã quy tắc", "Rule ID")}</th>
                    <th>{tr("Lý do", "Reason")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                  {!transferFeeOverview?.auditHistory?.length ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-zinc-500 dark:text-zinc-400">
                        {tr(
                          "Chưa có lịch sử chỉnh sửa biểu phí chuyển kho/vệ sinh.",
                          "No transfer or cleaning fee audit history yet."
                        )}
                      </td>
                    </tr>
                  ) : (
                    transferFeeOverview.auditHistory.map((log) => (
                      <tr key={log.auditLogId} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                        <td className="font-mono tabular-nums whitespace-nowrap text-zinc-600 dark:text-zinc-400">
                          {formatDateTime(log.occurredAt, isVi)}
                        </td>
                        <td className="font-mono text-zinc-950 dark:text-zinc-100">
                          {log.actorEmail || `#${log.actorUserId ?? "—"}`}
                        </td>
                        <td>
                          <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                            {log.action}
                          </span>
                        </td>
                        <td className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">#{log.entityId}</td>
                        <td className="text-zinc-700 dark:text-zinc-300">{log.reason || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Modal: Upsert Price Range */}
      {rangeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex items-center justify-between px-6 py-4 bg-[#18181B] text-white border-b border-zinc-800">
              <h3 className="font-display text-base font-bold text-white">
                {rangeModal.id
                  ? tr("Cập nhật Khung giá sàn–trần", "Update Price Range")
                  : tr("Thêm Khung giá sàn–trần", "Add Price Range")}
              </h3>
              <button
                type="button"
                onClick={() => setRangeModal(null)}
                aria-label={tr("Đóng", "Close")}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveRange} className="p-6 space-y-3.5">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                  {tr("Loại kho", "Unit Type")} *
                </span>
                <select
                  required
                  value={rangeModal.unitTypeId}
                  onChange={(e) => setRangeModal({ ...rangeModal, unitTypeId: e.target.value })}
                  className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                >
                  {unitTypes.map((ut) => (
                    <option key={ut.id} value={ut.id}>
                      {ut.code} — {ut.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Giá sàn / tháng (VNĐ)", "Floor Rate / Month (VND)")} *
                  </span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={rangeModal.minMonthlyRate}
                    onChange={(e) => setRangeModal({ ...rangeModal, minMonthlyRate: e.target.value })}
                    className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Giá trần / tháng (VNĐ)", "Ceiling Rate / Month (VND)")} *
                  </span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={rangeModal.maxMonthlyRate}
                    onChange={(e) => setRangeModal({ ...rangeModal, maxMonthlyRate: e.target.value })}
                    className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Hiệu lực từ", "ValidFrom")} *
                  </span>
                  <input
                    type="date"
                    required
                    value={rangeModal.validFrom}
                    onChange={(e) => setRangeModal({ ...rangeModal, validFrom: e.target.value })}
                    className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Đến ngày (tùy chọn)", "ValidTo (optional)")}
                  </span>
                  <input
                    type="date"
                    value={rangeModal.validTo}
                    onChange={(e) => setRangeModal({ ...rangeModal, validTo: e.target.value })}
                    className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  />
                </label>
              </div>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                  {tr("Lý do (tùy chọn)", "Reason (optional)")}
                </span>
                <input
                  type="text"
                  value={rangeModal.reason}
                  onChange={(e) => setRangeModal({ ...rangeModal, reason: e.target.value })}
                  className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  placeholder={tr("Ghi chú thay đổi khung giá...", "Notes on price range change...")}
                />
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setRangeModal(null)}
                  className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {tr("Hủy", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={savingRange}
                  className="inline-flex items-center rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {savingRange ? tr("Đang lưu...", "Saving...") : tr("Lưu khung giá", "Save Price Range")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Upsert Facility Rate */}
      {rateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex items-center justify-between px-6 py-4 bg-[#18181B] text-white border-b border-zinc-800">
              <h3 className="font-display text-base font-bold text-white">
                {rateModal.id
                  ? tr("Cập nhật Biểu giá Cơ sở", "Update Facility Rate")
                  : tr("Thêm Biểu giá Cơ sở", "Add Facility Rate")}
              </h3>
              <button
                type="button"
                onClick={() => setRateModal(null)}
                aria-label={tr("Đóng", "Close")}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveRate} className="p-6 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Cơ sở", "Facility")} *
                  </span>
                  <select
                    required
                    value={rateModal.facilityId}
                    onChange={(e) => setRateModal({ ...rateModal, facilityId: e.target.value })}
                    className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  >
                    {facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Loại kho", "Unit Type")} *
                  </span>
                  <select
                    required
                    value={rateModal.unitTypeId}
                    onChange={(e) => setRateModal({ ...rateModal, unitTypeId: e.target.value })}
                    className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  >
                    {unitTypes.map((ut) => (
                      <option key={ut.id} value={ut.id}>
                        {ut.code} — {ut.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {selectedRateRange && (
                <div className="rounded-md bg-[#EFF6FF] dark:bg-[#2563EB]/15 border border-[#BFDBFE] dark:border-[#3B82F6]/40 px-3 py-2 text-xs text-[#1D4ED8] dark:text-[#93C5FD]">
                  {tr("Khung giá hiệu lực:", "Effective price range:")}{" "}
                  <strong className="font-mono tabular-nums">
                    {formatMoney(selectedRateRange.minMonthlyRate, isVi)} –{" "}
                    {formatMoney(selectedRateRange.maxMonthlyRate, isVi)}
                  </strong>
                </div>
              )}
              <div className="grid grid-cols-3 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Giá tháng (VNĐ)", "Monthly Rate (VND)")} *
                  </span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={rateModal.monthlyRate}
                    onChange={(e) => setRateModal({ ...rateModal, monthlyRate: e.target.value })}
                    className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Tiền cọc (tùy chọn)", "Deposit (optional)")}
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={rateModal.depositAmount}
                    onChange={(e) => setRateModal({ ...rateModal, depositAmount: e.target.value })}
                    className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    placeholder={tr("= Giá tháng", "= Monthly rate")}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Phí đặt chỗ", "Booking Fee")}
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={rateModal.bookingFee}
                    onChange={(e) => setRateModal({ ...rateModal, bookingFee: e.target.value })}
                    className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Hiệu lực từ", "ValidFrom")} *
                  </span>
                  <input
                    type="date"
                    required
                    value={rateModal.validFrom}
                    onChange={(e) => setRateModal({ ...rateModal, validFrom: e.target.value })}
                    className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Đến ngày (tùy chọn)", "ValidTo (optional)")}
                  </span>
                  <input
                    type="date"
                    value={rateModal.validTo}
                    onChange={(e) => setRateModal({ ...rateModal, validTo: e.target.value })}
                    className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setRateModal(null)}
                  className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {tr("Hủy", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={savingRate}
                  className="inline-flex items-center rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {savingRate ? tr("Đang lưu...", "Saving...") : tr("Lưu biểu giá", "Save Rate")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Bulk Sync Rates */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex items-center justify-between px-6 py-4 bg-[#18181B] text-white border-b border-zinc-800">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  {tr("Đồng bộ Biểu giá Hàng loạt (Bulk Sync)", "Bulk Sync Facility Rates")}
                </h3>
                <p className="text-xs text-zinc-400 font-mono mt-0.5">
                  POST /api/v1/operations/pricing/rates/bulk-sync
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                aria-label={tr("Đóng", "Close")}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleBulkSyncSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Cơ sở", "Facility")} *
                  </span>
                  <select
                    value={bulkFacilityId}
                    onChange={(e) => setBulkFacilityId(e.target.value)}
                    className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
                  >
                    {facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Hiệu lực từ", "ValidFrom")} *
                  </span>
                  <input
                    type="date"
                    required
                    value={bulkValidFrom}
                    onChange={(e) => setBulkValidFrom(e.target.value)}
                    className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Đến ngày (tùy chọn)", "ValidTo (optional)")}
                  </span>
                  <input
                    type="date"
                    value={bulkValidTo}
                    onChange={(e) => setBulkValidTo(e.target.value)}
                    className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
                  />
                </label>
              </div>

              <div className="overflow-x-auto border border-[#D4D7DF] dark:border-zinc-800 rounded-lg">
                <table className="reference-table w-full text-xs">
                  <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                    <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      <th>{tr("Loại kho", "Unit Type")}</th>
                      <th className="whitespace-nowrap">{tr("Khung sàn–trần", "Price Range")}</th>
                      <th className="whitespace-nowrap">{tr("Giá tháng (VNĐ)", "Monthly Rate (VND)")}</th>
                      <th className="whitespace-nowrap">{tr("Tiền cọc", "Deposit")}</th>
                      <th className="whitespace-nowrap">{tr("Phí giữ chỗ", "Booking Fee")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                    {bulkRows.map((row, idx) => {
                      const range = priceRangeByUt.get(row.unitTypeId);
                      return (
                        <tr key={row.unitTypeId}>
                          <td>
                            <strong className="text-zinc-950 dark:text-zinc-100">{row.unitTypeName}</strong>
                            <div className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                              {row.unitTypeCode}
                            </div>
                          </td>
                          <td className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                            {range
                              ? `${formatMoney(range.minMonthlyRate, isVi)} – ${formatMoney(range.maxMonthlyRate, isVi)}`
                              : "—"}
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              value={row.monthlyRate}
                              onChange={(e) => {
                                const next = [...bulkRows];
                                next[idx] = { ...next[idx], monthlyRate: e.target.value };
                                setBulkRows(next);
                              }}
                              className="reference-input !py-1 font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
                              placeholder={tr("Bỏ trống = bỏ qua", "Blank = skip")}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              value={row.depositAmount}
                              onChange={(e) => {
                                const next = [...bulkRows];
                                next[idx] = { ...next[idx], depositAmount: e.target.value };
                                setBulkRows(next);
                              }}
                              className="reference-input !py-1 font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
                              placeholder={tr("= Giá tháng", "= Monthly rate")}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              value={row.bookingFee}
                              onChange={(e) => {
                                const next = [...bulkRows];
                                next[idx] = { ...next[idx], bookingFee: e.target.value };
                                setBulkRows(next);
                              }}
                              className="reference-input !py-1 font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(false)}
                  className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {tr("Hủy", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={savingBulk}
                  className="inline-flex items-center rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {savingBulk ? tr("Đang đồng bộ...", "Syncing...") : tr("Xác nhận đồng bộ", "Confirm Bulk Sync")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: General Fee Rule */}
      {feeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl overflow-hidden rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex items-center justify-between px-6 py-4 bg-[#18181B] text-white border-b border-zinc-800">
              <h3 className="font-display text-base font-bold text-white">
                {feeModal.id
                  ? tr("Cập nhật Biểu phí Hệ thống", "Update System Fee Rule")
                  : tr("Thêm Biểu phí Hệ thống", "Add System Fee Rule")}
              </h3>
              <button
                type="button"
                onClick={() => setFeeModal(null)}
                aria-label={tr("Đóng", "Close")}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveGeneralFee} className="p-6 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Mã phí (Code)", "Fee Code")} *
                  </span>
                  <input
                    type="text"
                    required
                    value={feeModal.code}
                    onChange={(e) => setFeeModal({ ...feeModal, code: e.target.value })}
                    className="reference-input w-full font-mono uppercase !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    placeholder={tr("VD: LATE_FEE_STANDARD", "e.g. LATE_FEE_STANDARD")}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Loại phí", "Fee Type")} *
                  </span>
                  <select
                    value={feeModal.feeType}
                    onChange={(e) => setFeeModal({ ...feeModal, feeType: e.target.value })}
                    className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  >
                    {feeTypes.map((ft) => (
                      <option key={ft.value} value={ft.value}>
                        {ft.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Cách tính", "Calculation Method")} *
                  </span>
                  <select
                    value={feeModal.calculationMethod}
                    onChange={(e) => setFeeModal({ ...feeModal, calculationMethod: e.target.value })}
                    className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  >
                    {calcMethods.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
                {feeModal.calculationMethod === "percentage" ? (
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Tỷ lệ (%)", "Rate (%)")} *
                    </span>
                    <input
                      type="number"
                      min="0.0001"
                      step="0.01"
                      required
                      value={feeModal.ratePercent}
                      onChange={(e) => setFeeModal({ ...feeModal, ratePercent: e.target.value })}
                      className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>
                ) : (
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Số tiền (VNĐ)", "Amount (VND)")} *
                    </span>
                    <input
                      type="number"
                      min="0"
                      required
                      value={feeModal.amount}
                      onChange={(e) => setFeeModal({ ...feeModal, amount: e.target.value })}
                      className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>
                )}
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Cơ sở (để trống = toàn hệ thống)", "Facility (blank = system-wide)")}
                  </span>
                  <select
                    value={feeModal.facilityId}
                    onChange={(e) => setFeeModal({ ...feeModal, facilityId: e.target.value })}
                    className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  >
                    <option value="">{tr("Toàn hệ thống (Global)", "System-wide (Global)")}</option>
                    {facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.code} — {f.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Số ngày ân hạn (Grace Days)", "Grace Days")}
                  </span>
                  <input
                    type="number"
                    min="0"
                    value={feeModal.graceDays}
                    onChange={(e) => setFeeModal({ ...feeModal, graceDays: e.target.value })}
                    className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Hiệu lực từ", "ValidFrom")} *
                  </span>
                  <input
                    type="date"
                    required
                    value={feeModal.validFrom}
                    onChange={(e) => setFeeModal({ ...feeModal, validFrom: e.target.value })}
                    className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {tr("Đến ngày (tùy chọn)", "ValidTo (optional)")}
                  </span>
                  <input
                    type="date"
                    value={feeModal.validTo}
                    onChange={(e) => setFeeModal({ ...feeModal, validTo: e.target.value })}
                    className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  />
                </label>
              </div>
              {feeModal.feeType === "late_fee" && (
                <div className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {feeModal.calculationMethod === "percentage"
                    ? tr(
                        "Phí trễ hạn theo phần trăm được tính theo % giá thuê ngày (giá tháng / 30). Ví dụ: 150% với hợp đồng 1.000.000đ/tháng = 50.000đ/ngày.",
                        "Percentage late fees are calculated as % of daily rent (monthly rate / 30). Example: 150% on 1,000,000 VND/month = 50,000 VND/day."
                      )
                    : tr(
                        "Phí trễ hạn cố định / theo ngày sẽ tự động cộng đúng số tiền này cho mỗi ngày lịch quá hạn sau số ngày ân hạn (mặc định: 50.000đ/ngày).",
                        "Flat / per-day late fees accrue this exact amount once per overdue calendar day after grace days (default: 50,000 VND/day)."
                      )}
                </div>
              )}
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                  {tr("Lý do (tùy chọn)", "Reason (optional)")}
                </span>
                <input
                  type="text"
                  value={feeModal.reason}
                  onChange={(e) => setFeeModal({ ...feeModal, reason: e.target.value })}
                  className="reference-input w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                />
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(feeModal.isActive)}
                  onChange={(e) => setFeeModal({ ...feeModal, isActive: e.target.checked })}
                  className="h-4 w-4 rounded border-[#D4D7DF] text-[#2563EB] focus:ring-[#2563EB]"
                />
                <span>{tr("Đang kích hoạt biểu phí này", "Keep this fee rule active")}</span>
              </label>
              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setFeeModal(null)}
                  className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {tr("Hủy", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={savingFee}
                  className="inline-flex items-center rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  {savingFee ? tr("Đang lưu...", "Saving...") : tr("Lưu biểu phí", "Save Fee Rule")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
