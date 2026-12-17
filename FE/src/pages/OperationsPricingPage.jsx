import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  History,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import operationsApi from "../services/api/operationsApi";
import catalogApi from "../services/api/catalogApi";
import { useLanguage } from "../context/LanguageContext";
import { RATE_CHANGE_POLICY } from "../constants/pricingConstants";

const {
  MIN_REJECT_NOTE_LENGTH,
  MAX_REVIEW_NOTE_LENGTH,
} = RATE_CHANGE_POLICY;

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

const todayIso = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

function getFeeLifecycleMeta(fee, today, isVi) {
  if (!fee?.isActive) {
    return {
      key: "inactive",
      label: isVi ? "Tạm ngưng" : "Inactive",
      badgeClass:
        "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400",
    };
  }
  if (fee.validTo && fee.validTo <= today) {
    return {
      key: "expired",
      label: isVi ? "Đã hết hạn" : "Expired",
      badgeClass:
        "border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800/80 text-zinc-500 dark:text-zinc-400",
    };
  }
  if (fee.validFrom && fee.validFrom > today) {
    return {
      key: "scheduled",
      label: isVi ? "Sắp áp dụng" : "Scheduled",
      badgeClass:
        "border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
    };
  }
  return {
    key: "active",
    label: isVi ? "Đang áp dụng" : "Active",
    badgeClass:
      "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
  };
}

function getFeeTypes(isVi) {
  return [
    { value: "late_fee", label: isVi ? "Phí trễ hạn" : "Late Fee" },
    { value: "transfer_processing_fee", label: isVi ? "Phí chuyển cơ sở" : "Facility Transfer Fee" },
    { value: "cleaning_fee", label: isVi ? "Phí vệ sinh kho cũ" : "Unit Cleaning Fee" },
    { value: "damage_fee", label: isVi ? "Phí hư hỏng" : "Damage Fee" },
    { value: "lost_key_fee", label: isVi ? "Phí mất chìa / ổ khóa" : "Lost Key / Lock Fee" },
    { value: "maintenance_fee", label: isVi ? "Phí bảo trì" : "Maintenance Fee" },
    { value: "other", label: isVi ? "Phí khác" : "Other Fee" },
  ];
}

function getFeeTypeMeta(feeType, isVi) {
  switch (String(feeType || "").toLowerCase()) {
    case "late_fee":
      return {
        label: isVi ? "Phí trễ hạn" : "Late Fee",
        badgeClass:
          "border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300",
      };
    case "transfer_processing_fee":
      return {
        label: isVi ? "Phí chuyển cơ sở" : "Facility Transfer Fee",
        badgeClass:
          "border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300",
      };
    case "cleaning_fee":
      return {
        label: isVi ? "Phí vệ sinh kho cũ" : "Unit Cleaning Fee",
        badgeClass:
          "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
      };
    case "damage_fee":
      return {
        label: isVi ? "Phí hư hỏng" : "Damage Fee",
        badgeClass:
          "border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300",
      };
    case "lost_key_fee":
      return {
        label: isVi ? "Phí mất chìa / ổ khóa" : "Lost Key / Lock Fee",
        badgeClass:
          "border-orange-200 dark:border-orange-800/60 bg-orange-50 dark:bg-orange-950/40 text-orange-800 dark:text-orange-300",
      };
    case "maintenance_fee":
      return {
        label: isVi ? "Phí bảo trì" : "Maintenance Fee",
        badgeClass:
          "border-indigo-200 dark:border-indigo-800/60 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300",
      };
    default:
      return {
        label: isVi ? "Phí khác" : "Other Fee",
        badgeClass:
          "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300",
      };
  }
}

function getLateFeeCalcMethods(isVi) {
  return [
    { value: "per_day", label: isVi ? "Cố định mỗi ngày (VNĐ/ngày)" : "Fixed per Day (VND/day)" },
    { value: "percentage", label: isVi ? "Theo % giá thuê ngày" : "% of Daily Rent" },
  ];
}

function resolveFeeUnitType(fee, unitTypes) {
  let unitTypeId = fee?.unitTypeId ? Number(fee.unitTypeId) : null;
  if (!unitTypeId && fee?.conditions) {
    try {
      const parsed = JSON.parse(fee.conditions);
      if (parsed && parsed.unitTypeId) unitTypeId = Number(parsed.unitTypeId);
    } catch {
      // ignore malformed JSON
    }
  }
  if (!unitTypeId && fee?.code) {
    const match = String(fee.code).match(/OLD_UNIT_CLEANING_UT_(\d+)/i);
    if (match) unitTypeId = Number(match[1]);
  }
  const matched = unitTypeId ? unitTypes.find((ut) => Number(ut.id) === unitTypeId) : null;
  return {
    unitTypeId: unitTypeId || null,
    unitTypeName: fee?.unitTypeName || matched?.name || null,
  };
}

function extractFeeReason(fee) {
  if (fee?.reason && String(fee.reason).trim()) return String(fee.reason).trim();
  if (fee?.conditions) {
    try {
      const parsed = JSON.parse(fee.conditions);
      if (parsed && typeof parsed.reason === "string" && parsed.reason.trim()) {
        return parsed.reason.trim();
      }
    } catch {
      // ignore malformed JSON
    }
  }
  return "";
}

function generateFeeCode(feeType, facilityId, facilities, validFrom, existingFees) {
  const prefixMap = {
    late_fee: "LATE_FEE",
    damage_fee: "DAMAGE_FEE",
    lost_key_fee: "LOST_KEY_FEE",
    maintenance_fee: "MAINTENANCE_FEE",
    other: "OTHER_FEE",
  };
  const prefix = prefixMap[feeType] || "FEE_RULE";
  const fac = facilityId ? facilities.find((f) => String(f.id) === String(facilityId)) : null;
  const scopePart = fac?.code
    ? String(fac.code).replace(/[^A-Za-z0-9]+/g, "_").toUpperCase()
    : "GLOBAL";
  const baseCode = `${prefix}_${scopePart}`;
  const facIdNum = facilityId ? Number(facilityId) : null;
  const hasConflict = (candidate) =>
    existingFees.some(
      (f) =>
        String(f.code || "").toUpperCase() === candidate &&
        (f.facilityId ?? null) === facIdNum &&
        (!f.validTo || validFrom < f.validTo)
    );
  if (!hasConflict(baseCode)) return baseCode;
  const datePart = String(validFrom || todayIso()).replace(/-/g, "");
  const datedCode = `${baseCode}_${datePart}`;
  if (!hasConflict(datedCode)) return datedCode;
  let seq = 2;
  while (hasConflict(`${datedCode}_${seq}`)) seq += 1;
  return `${datedCode}_${seq}`;
}

function getAuditActionLabel(action, isVi) {
  const key = String(action || "").toUpperCase();
  if (key.includes("CREATE") || key.includes("INSERT")) return isVi ? "Tạo mới" : "Created";
  if (key.includes("UPDATE") || key.includes("UPSERT")) return isVi ? "Cập nhật" : "Updated";
  if (key.includes("DELETE") || key.includes("REMOVE")) return isVi ? "Xóa" : "Deleted";
  return action || "—";
}

function getRequestStatusMeta(status, tr) {
  switch (String(status || "").toLowerCase()) {
    case "pending":
      return {
        label: tr("Chờ duyệt", "Pending"),
        badgeClass:
          "border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300",
      };
    case "approved":
      return {
        label: tr("Đã duyệt & áp dụng", "Approved & Applied"),
        badgeClass:
          "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
      };
    case "rejected":
      return {
        label: tr("Đã từ chối", "Rejected"),
        badgeClass:
          "border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300",
      };
    case "cancelled":
      return {
        label: tr("Quản lý đã hủy", "Cancelled"),
        badgeClass:
          "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400",
      };
    default:
      return {
        label: status || "—",
        badgeClass:
          "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400",
      };
  }
}

export default function OperationsPricingPage() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = useCallback((vi, en) => (isVi ? vi : en), [isVi]);

  const feeTypes = useMemo(() => getFeeTypes(isVi), [isVi]);
  const lateFeeCalcMethods = useMemo(() => getLateFeeCalcMethods(isVi), [isVi]);

  const [activeTab, setActiveTab] = useState("rates"); // "rates" | "approvals" | "fees"
  const [facilities, setFacilities] = useState([]);
  const [unitTypes, setUnitTypes] = useState([]);

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");

  // Tab 1: Facility Rates + Bulk Sync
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

  // Tab 2: Rate Change Approval Queue
  const [changeRequests, setChangeRequests] = useState([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsEndpointUnavailable, setRequestsEndpointUnavailable] = useState(false);
  const [reqFilterStatus, setReqFilterStatus] = useState("");
  const [reqFilterFacility, setReqFilterFacility] = useState("");
  const [pendingTotal, setPendingTotal] = useState(0);
  const [reviewModal, setReviewModal] = useState(null); // { mode: "approve" | "reject", item, reviewNote }
  const [submittingReview, setSubmittingReview] = useState(false);

  // Tab 3: Unified System Fees & Surcharges
  const [transferFeeOverview, setTransferFeeOverview] = useState(null);
  const [feesList, setFeesList] = useState([]);
  const [feesLoading, setFeesLoading] = useState(true);
  const [feeCategoryFilter, setFeeCategoryFilter] = useState("");
  const [showExpiredFees, setShowExpiredFees] = useState(false);
  const [feeModal, setFeeModal] = useState(null);
  const [savingFee, setSavingFee] = useState(false);

  const anyModalOpen = Boolean(rateModal || reviewModal || bulkModalOpen || feeModal);
  useEffect(() => {
    if (!anyModalOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [anyModalOpen]);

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

  // Load Tab 1: Facility Rates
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

  // Load Tab 2: Rate Change Requests + global pending badge count
  const loadChangeRequests = useCallback(async () => {
    setRequestsLoading(true);
    try {
      const [listRes, pendingRes] = await Promise.all([
        operationsApi.getRateChangeRequests({
          FacilityId: reqFilterFacility || undefined,
          Status: reqFilterStatus || undefined,
          PageSize: 100,
        }),
        operationsApi
          .getRateChangeRequests({ Status: "pending", PageSize: 1 })
          .catch(() => ({ totalCount: 0 })),
      ]);
      setRequestsEndpointUnavailable(false);
      setChangeRequests(listRes?.items || []);
      setPendingTotal(pendingRes?.totalCount ?? 0);
    } catch (err) {
      const status = err?.status ?? err?.response?.status;
      if (status === 404) {
        setRequestsEndpointUnavailable(true);
        setChangeRequests([]);
        setPendingTotal(0);
      } else {
        setError(
          err?.message ||
            tr("Không thể tải danh sách đề xuất đổi giá.", "Failed to load rate change requests.")
        );
      }
    } finally {
      setRequestsLoading(false);
    }
  }, [reqFilterFacility, reqFilterStatus, tr]);

  // Load Tab 3: Unified Fees & Change History
  const loadFees = useCallback(async () => {
    setFeesLoading(true);
    try {
      const [tfRes, feeRes] = await Promise.all([
        operationsApi.getTransferFeeOverview(),
        operationsApi.getFees({ PageSize: 100 }),
      ]);
      setTransferFeeOverview(tfRes);
      setFeesList(feeRes?.items || []);
    } catch (err) {
      setError(err?.message || tr("Không thể tải danh sách biểu phí.", "Failed to load system fees."));
    } finally {
      setFeesLoading(false);
    }
  }, [tr]);

  const currentBusinessDate = todayIso();

  const categoryMatchedFees = useMemo(() => {
    if (!feeCategoryFilter) return feesList;
    if (feeCategoryFilter === "incident") {
      return feesList.filter((f) =>
        ["damage_fee", "lost_key_fee", "maintenance_fee"].includes(String(f.feeType || "").toLowerCase())
      );
    }
    return feesList.filter((f) => String(f.feeType || "").toLowerCase() === feeCategoryFilter);
  }, [feesList, feeCategoryFilter]);

  const expiredFeesCount = useMemo(
    () =>
      categoryMatchedFees.filter(
        (f) => f.isActive && Boolean(f.validTo && f.validTo <= currentBusinessDate)
      ).length,
    [categoryMatchedFees, currentBusinessDate]
  );

  const filteredFeesList = useMemo(() => {
    if (showExpiredFees) return categoryMatchedFees;
    return categoryMatchedFees.filter(
      (f) => !(f.isActive && f.validTo && f.validTo <= currentBusinessDate)
    );
  }, [categoryMatchedFees, showExpiredFees, currentBusinessDate]);

  useEffect(() => {
    loadRates();
  }, [loadRates]);

  useEffect(() => {
    loadChangeRequests();
  }, [loadChangeRequests]);

  useEffect(() => {
    if (activeTab === "fees") loadFees();
  }, [activeTab, loadFees]);

  // --- Handlers: Facility Rate ---
  async function handleSaveRate(e) {
    e.preventDefault();
    if (!rateModal) return;
    const monthly = Number(rateModal.monthlyRate);
    const deposit = rateModal.depositAmount !== "" ? Number(rateModal.depositAmount) : undefined;
    const booking = Number(rateModal.bookingFee || 0);
    if (!Number.isFinite(monthly) || monthly < 0) {
      setModalError(tr("Giá thuê tháng phải >= 0.", "Monthly rate must be >= 0."));
      return;
    }
    if (rateModal.validTo && rateModal.validTo <= rateModal.validFrom) {
      setModalError(
        tr(
          "Ngày kết thúc phải sau ngày bắt đầu hiệu lực.",
          "End date must be later than the effective start date."
        )
      );
      return;
    }
    setSavingRate(true);
    setModalError("");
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
      setModalError("");
      showSuccess(tr("Đã lưu biểu giá cơ sở thành công.", "Facility rate saved successfully."));
      loadRates();
    } catch (err) {
      setModalError(err?.message || tr("Không thể lưu biểu giá cơ sở.", "Failed to save facility rate."));
    } finally {
      setSavingRate(false);
    }
  }

  function openBulkSyncModal() {
    const initialRows = unitTypes.map((ut) => {
      const existing = rates.find(
        (r) => String(r.facilityId) === String(bulkFacilityId) && r.unitTypeId === ut.id
      );
      return {
        unitTypeId: ut.id,
        unitTypeCode: ut.code,
        unitTypeName: ut.name,
        monthlyRate: existing ? String(existing.monthlyRate) : "",
        depositAmount: existing ? String(existing.depositAmount) : "",
        bookingFee: existing ? String(existing.bookingFee) : "0",
      };
    });
    setModalError("");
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
      setModalError(
        tr(
          "Chọn cơ sở và nhập giá cho ít nhất 1 loại kho.",
          "Select a facility and enter rates for at least 1 unit type."
        )
      );
      return;
    }
    setSavingBulk(true);
    setModalError("");
    setError("");
    try {
      await operationsApi.bulkSyncRates({
        facilityId: Number(bulkFacilityId),
        validFrom: bulkValidFrom,
        validTo: bulkValidTo || null,
        rates: validItems,
      });
      setBulkModalOpen(false);
      setModalError("");
      showSuccess(
        tr(
          `Đã đồng bộ hàng loạt ${validItems.length} biểu giá thành công.`,
          `Successfully bulk-synced ${validItems.length} rates.`
        )
      );
      loadRates();
    } catch (err) {
      setModalError(
        err?.message || tr("Đồng bộ hàng loạt biểu giá thất bại.", "Bulk rate synchronization failed.")
      );
    } finally {
      setSavingBulk(false);
    }
  }

  // --- Handlers: Approve / Reject Rate Change Request ---
  async function handleConfirmReview(e) {
    e.preventDefault();
    if (!reviewModal) return;
    const { mode, item, reviewNote, effectiveValidFrom } = reviewModal;
    const trimmed = String(reviewNote || "").trim();

    if (mode === "approve" && !effectiveValidFrom) {
      setModalError(tr("Vui lòng chọn ngày áp dụng chính thức.", "Please select an effective start date."));
      return;
    }
    if (mode === "approve" && item.validTo && effectiveValidFrom >= item.validTo) {
      setModalError(
        tr(
          "Ngày áp dụng phải trước ngày kết thúc của đề xuất.",
          "Effective start date must be earlier than the proposal's end date."
        )
      );
      return;
    }
    if (mode === "reject" && trimmed.length < MIN_REJECT_NOTE_LENGTH) {
      setModalError(
        tr(
          `Vui lòng nhập lý do từ chối (tối thiểu ${MIN_REJECT_NOTE_LENGTH} ký tự).`,
          `Please provide a rejection reason (at least ${MIN_REJECT_NOTE_LENGTH} characters).`
        )
      );
      return;
    }
    if (trimmed.length > MAX_REVIEW_NOTE_LENGTH) {
      setModalError(
        tr(
          `Ghi chú không được vượt quá ${MAX_REVIEW_NOTE_LENGTH} ký tự.`,
          `Note cannot exceed ${MAX_REVIEW_NOTE_LENGTH} characters.`
        )
      );
      return;
    }

    setSubmittingReview(true);
    setModalError("");
    setError("");
    try {
      if (mode === "approve") {
        await operationsApi.approveRateChangeRequest(item.id, {
          reviewNote: trimmed || null,
          effectiveValidFrom: effectiveValidFrom || undefined,
        });
        showSuccess(
          tr(
            `Đã duyệt đề xuất #${item.id} và áp dụng giá mới cho ${item.unitTypeName} tại ${item.facilityName}.`,
            `Approved proposal #${item.id} and applied new rate for ${item.unitTypeName} at ${item.facilityName}.`
          )
        );
      } else {
        await operationsApi.rejectRateChangeRequest(item.id, {
          reviewNote: trimmed,
        });
        showSuccess(
          tr(
            `Đã từ chối đề xuất #${item.id}. Biểu giá hiện hành giữ nguyên.`,
            `Rejected proposal #${item.id}. Active rate remains unchanged.`
          )
        );
      }
      setReviewModal(null);
      setModalError("");
      await Promise.all([loadChangeRequests(), loadRates()]);
    } catch (err) {
      setModalError(
        err?.message ||
          tr("Không thể xử lý phê duyệt đề xuất đổi giá.", "Failed to process rate change review.")
      );
    } finally {
      setSubmittingReview(false);
    }
  }

  // --- Handlers: Unified System Fees & Surcharges ---
  function openAddFeeModal(defaultType = "late_fee") {
    setModalError("");
    setFeeModal({
      id: null,
      facilityId: "",
      unitTypeId: unitTypes[0]?.id ? String(unitTypes[0].id) : "",
      code: "",
      feeType: defaultType,
      calculationMethod: defaultType === "late_fee" ? "per_day" : "flat",
      amount: defaultType === "late_fee" ? "50000" : "",
      ratePercent: "",
      graceDays: defaultType === "late_fee" ? "3" : "0",
      conditions: "{}",
      validFrom: todayIso(),
      validTo: "",
      isActive: true,
      reason: "",
      originalAmount: null,
      originalValidFrom: null,
      originalValidTo: null,
      originalIsActive: true,
      originalReason: "",
    });
  }

  function openEditFeeModal(fee) {
    setModalError("");
    const type = String(fee.feeType || "other").toLowerCase();
    const isTransferOrCleaning = type === "transfer_processing_fee" || type === "cleaning_fee";
    const resolvedUt = resolveFeeUnitType(fee, unitTypes);
    const alreadyEffective = Boolean(fee.validFrom && fee.validFrom < todayIso());
    const existingReason = extractFeeReason(fee);
    const normalizedMethod =
      type === "late_fee"
        ? String(fee.calculationMethod || "per_day").toLowerCase() === "percentage"
          ? "percentage"
          : "per_day"
        : "flat";
    setFeeModal({
      id: fee.id,
      facilityId: fee.facilityId ? String(fee.facilityId) : "",
      unitTypeId: resolvedUt.unitTypeId ? String(resolvedUt.unitTypeId) : unitTypes[0]?.id ? String(unitTypes[0].id) : "",
      code: fee.code || "",
      feeType: type,
      calculationMethod: normalizedMethod,
      amount: fee.amount != null ? String(fee.amount) : "",
      ratePercent: fee.ratePercent != null ? String(fee.ratePercent) : "",
      graceDays: String(fee.graceDays ?? 0),
      conditions: fee.conditions || "{}",
      validFrom: isTransferOrCleaning && alreadyEffective ? todayIso() : fee.validFrom || todayIso(),
      validTo: fee.validTo || "",
      isActive: Boolean(fee.isActive),
      reason: isTransferOrCleaning ? "" : existingReason,
      originalAmount: fee.amount != null ? Number(fee.amount) : null,
      originalValidFrom: fee.validFrom || null,
      originalValidTo: fee.validTo || null,
      originalIsActive: Boolean(fee.isActive),
      originalReason: existingReason,
    });
  }

  async function handleSaveGeneralFee(e) {
    e.preventDefault();
    if (!feeModal) return;
    setModalError("");

    const type = String(feeModal.feeType || "other").toLowerCase();
    const isTransferFee = type === "transfer_processing_fee";
    const isCleaningFee = type === "cleaning_fee";
    const isLateFee = type === "late_fee";
    const method = isLateFee ? feeModal.calculationMethod : "flat";

    if (feeModal.validTo && feeModal.validFrom && feeModal.validTo <= feeModal.validFrom) {
      setModalError(
        tr(
          "Ngày kết thúc phải sau ngày bắt đầu hiệu lực.",
          "End date must be later than the effective start date."
        )
      );
      return;
    }

    if (method === "percentage") {
      const pct = Number(feeModal.ratePercent);
      if (!Number.isFinite(pct) || pct <= 0) {
        setModalError(tr("Tỷ lệ phần trăm phải lớn hơn 0.", "Percentage rate must be greater than 0."));
        return;
      }
    } else {
      const amt = Number(feeModal.amount);
      if (feeModal.amount === "" || !Number.isFinite(amt) || amt < 0) {
        setModalError(tr("Vui lòng nhập mức phí hợp lệ (>= 0).", "Please enter a valid fee amount (>= 0)."));
        return;
      }
    }

    if (isCleaningFee && !feeModal.unitTypeId) {
      setModalError(tr("Vui lòng chọn loại kho áp dụng.", "Please select a unit type."));
      return;
    }

    if ((isTransferFee || isCleaningFee) && !feeModal.reason?.trim()) {
      setModalError(
        tr(
          "Vui lòng nhập lý do điều chỉnh cho loại phí này.",
          "Please enter a reason for adjusting this fee."
        )
      );
      return;
    }

    setSavingFee(true);
    setError("");
    try {
      const amountNum = Number(feeModal.amount || 0);
      const reasonText = feeModal.reason?.trim() || "";

      if (isTransferFee || isCleaningFee) {
        const alreadyEffective = Boolean(
          feeModal.id && feeModal.originalValidFrom && feeModal.originalValidFrom < todayIso()
        );
        const coreChanged =
          feeModal.id &&
          (amountNum !== feeModal.originalAmount ||
            Boolean(feeModal.isActive) !== Boolean(feeModal.originalIsActive) ||
            feeModal.validFrom !== feeModal.originalValidFrom);

        if (alreadyEffective && coreChanged) {
          if (feeModal.validFrom <= feeModal.originalValidFrom) {
            setModalError(
              tr(
                "Biểu phí cũ đang có hiệu lực. Vui lòng chọn ngày hiệu lực mới từ hôm nay trở đi.",
                "The current fee is already active. Please select a new effective date starting today or later."
              )
            );
            setSavingFee(false);
            return;
          }
          // Close the open-ended previous version cleanly on the new effective date, then publish the new version
          if (!feeModal.originalValidTo || feeModal.originalValidTo > feeModal.validFrom) {
            const closeReason = feeModal.originalReason?.trim() || reasonText;
            if (isTransferFee) {
              await operationsApi.upsertTransferProcessingFee({
                id: feeModal.id,
                amount: feeModal.originalAmount ?? amountNum,
                validFrom: feeModal.originalValidFrom,
                validTo: feeModal.validFrom,
                reason: closeReason,
                isActive: Boolean(feeModal.originalIsActive),
              });
            } else {
              await operationsApi.upsertCleaningFee({
                id: feeModal.id,
                facilityId: null,
                unitTypeId: Number(feeModal.unitTypeId),
                amount: feeModal.originalAmount ?? amountNum,
                validFrom: feeModal.originalValidFrom,
                validTo: feeModal.validFrom,
                reason: closeReason,
                isActive: Boolean(feeModal.originalIsActive),
              });
            }
          }
          if (isTransferFee) {
            await operationsApi.upsertTransferProcessingFee({
              amount: amountNum,
              validFrom: feeModal.validFrom,
              validTo: feeModal.validTo || null,
              reason: reasonText,
              isActive: Boolean(feeModal.isActive),
            });
          } else {
            await operationsApi.upsertCleaningFee({
              facilityId: null,
              unitTypeId: Number(feeModal.unitTypeId),
              amount: amountNum,
              validFrom: feeModal.validFrom,
              validTo: feeModal.validTo || null,
              reason: reasonText,
              isActive: Boolean(feeModal.isActive),
            });
          }
        } else if (isTransferFee) {
          await operationsApi.upsertTransferProcessingFee({
            ...(feeModal.id ? { id: feeModal.id } : {}),
            amount: amountNum,
            validFrom: feeModal.validFrom,
            validTo: feeModal.validTo || null,
            reason: reasonText,
            isActive: Boolean(feeModal.isActive),
          });
        } else {
          await operationsApi.upsertCleaningFee({
            ...(feeModal.id ? { id: feeModal.id } : {}),
            facilityId: null,
            unitTypeId: Number(feeModal.unitTypeId),
            amount: amountNum,
            validFrom: feeModal.validFrom,
            validTo: feeModal.validTo || null,
            reason: reasonText,
            isActive: Boolean(feeModal.isActive),
          });
        }
      } else {
        let normalizedConditions = feeModal.conditions?.trim() || "{}";
        if (isLateFee && method === "percentage") {
          try {
            const parsed = JSON.parse(normalizedConditions);
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && !parsed.base) {
              normalizedConditions = JSON.stringify({ ...parsed, base: "daily_rent" });
            }
          } catch {
            normalizedConditions = JSON.stringify({ base: "daily_rent" });
          }
        }
        const resolvedCode = feeModal.id
          ? feeModal.code.trim().toUpperCase()
          : generateFeeCode(type, feeModal.facilityId, facilities, feeModal.validFrom, feesList);

        await operationsApi.upsertFee({
          ...(feeModal.id ? { id: feeModal.id } : {}),
          facilityId: feeModal.facilityId ? Number(feeModal.facilityId) : null,
          code: resolvedCode,
          feeType: type,
          calculationMethod: method,
          amount: method !== "percentage" ? amountNum : null,
          ratePercent: method === "percentage" ? Number(feeModal.ratePercent || 0) : null,
          graceDays: isLateFee ? Math.max(0, Number(feeModal.graceDays || 0)) : 0,
          conditions: normalizedConditions,
          validFrom: feeModal.validFrom,
          validTo: feeModal.validTo || null,
          isActive: Boolean(feeModal.isActive),
          reason: reasonText || null,
        });
      }

      setFeeModal(null);
      showSuccess(tr("Đã lưu biểu phí thành công.", "Fee saved successfully."));
      loadFees();
    } catch (err) {
      const status = err?.status ?? err?.response?.status;
      if (status === 409 && (isTransferFee || isCleaningFee)) {
        setModalError(
          tr(
            "Biểu phí hiện tại đã được áp dụng cho yêu cầu chuyển kho trong ngày này. Vui lòng chọn ngày hiệu lực mới muộn hơn (ví dụ ngày mai).",
            "This fee is already linked to a transfer on this date. Please choose a later effective date (such as tomorrow)."
          )
        );
      } else {
        setModalError(err?.message || tr("Không thể lưu biểu phí.", "Failed to save fee."));
      }
    } finally {
      setSavingFee(false);
    }
  }

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-100">
              {tr("Biểu giá thuê, Duyệt đổi giá & Phí hệ thống", "Facility Rates, Approvals & System Fees")}
            </h1>
            <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2.5 py-0.5 font-mono text-[11px] font-bold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
              SYS-OPS
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {tr(
              "Thiết lập trực tiếp biểu giá thuê theo từng loại ô kho, xét duyệt đề xuất đổi giá từ Quản lý cơ sở và quản lý biểu phí hệ thống.",
              "Set rental rates directly by facility and unit type, review rate change proposals from Facility Managers, and manage system fee rules."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              loadRates();
              loadChangeRequests();
              if (activeTab === "fees") loadFees();
            }}
            className="reference-refresh !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-600 dark:!text-zinc-300 hover:!bg-[#F4F5F8] dark:hover:!bg-zinc-800 hover:!text-zinc-950 dark:hover:!text-zinc-100"
            title={tr("Làm mới", "Refresh")}
            aria-label={tr("Làm mới", "Refresh")}
          >
            <RefreshCw
              size={15}
              className={ratesLoading || requestsLoading || feesLoading ? "animate-spin" : ""}
            />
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
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300"
        >
          <AlertTriangle size={18} className="shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {/* 3 Tabs Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#D4D7DF] dark:border-zinc-800">
        {[
          ["rates", tr("1. Biểu giá theo cơ sở", "1. Facility Rates"), Layers, 0],
          ["approvals", tr("2. Duyệt đề xuất đổi giá", "2. Rate Change Approvals"), ClipboardCheck, pendingTotal],
          ["fees", tr("3. Biểu phí & Phụ phí", "3. System Fees & Surcharges"), CircleDollarSign, 0],
        ].map(([id, label, Icon, badge]) => (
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
            {badge > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1.5 font-mono text-[10px] font-bold text-white">
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* TAB 1: Facility Rates */}
      {activeTab === "rates" && (
        <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
          <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
            <div>
              <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                {tr("Biểu giá thuê theo Cơ sở & Loại ô kho", "Facility Rental Rates by Unit Type")}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {tr(
                  "Thiết lập trực tiếp giá thuê tháng, tiền cọc và phí đặt chỗ cho từng loại ô kho tại mỗi cơ sở.",
                  "Configure monthly rent, security deposit, and booking fees directly per facility and unit type."
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={rateFilterFacility}
                onChange={(e) => setRateFilterFacility(e.target.value)}
                className="reference-select !w-auto max-w-[230px] truncate !py-1.5 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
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
                className="reference-select !w-auto max-w-[230px] truncate !py-1.5 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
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
                onClick={() => {
                  setModalError("");
                  setRateModal({
                    id: null,
                    facilityId: facilities[0]?.id ? String(facilities[0].id) : "",
                    unitTypeId: unitTypes[0]?.id ? String(unitTypes[0].id) : "",
                    monthlyRate: "",
                    depositAmount: "",
                    bookingFee: "0",
                    validFrom: todayIso(),
                    validTo: "",
                  });
                }}
                className="bastion-chamfer-sm inline-flex items-center gap-1.5 bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus size={14} /> {tr("Thêm biểu giá", "Add Rate")}
              </button>
            </div>
          </div>

          <div className="reference-table-scroll overflow-x-auto">
            <table className="reference-table reference-table-compact w-full">
              <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th>{tr("Cơ sở", "Facility")}</th>
                  <th>{tr("Loại kho", "Unit Type")}</th>
                  <th className="whitespace-nowrap">{tr("Giá / tháng", "Monthly")}</th>
                  <th className="whitespace-nowrap">{tr("Tiền cọc", "Deposit")}</th>
                  <th className="whitespace-nowrap">{tr("Phí đặt chỗ", "Booking Fee")}</th>
                  <th className="whitespace-nowrap">{tr("Hiệu lực", "Effective")}</th>
                  <th className="text-right whitespace-nowrap">{tr("Thao tác", "Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                {ratesLoading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      {tr("Đang tải biểu giá cơ sở...", "Loading facility rates...")}
                    </td>
                  </tr>
                ) : rates.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      {tr("Chưa có biểu giá cơ sở nào khớp bộ lọc.", "No facility rates match the current filters.")}
                    </td>
                  </tr>
                ) : (
                  rates.map((rate) => (
                    <tr key={rate.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                      <td className="reference-cell-wrap min-w-[155px] max-w-[195px] font-semibold text-zinc-950 dark:text-zinc-100">
                        {rate.facilityName}
                      </td>
                      <td className="reference-cell-wrap min-w-[155px] max-w-[200px] text-zinc-700 dark:text-zinc-300">
                        {rate.unitTypeName}
                      </td>
                      <td className="font-mono tabular-nums font-bold text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap">
                        {formatMoney(rate.monthlyRate, isVi)}
                      </td>
                      <td className="font-mono tabular-nums text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                        {formatMoney(rate.depositAmount, isVi)}
                      </td>
                      <td className="font-mono tabular-nums text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                        {formatMoney(rate.bookingFee, isVi)}
                      </td>
                      <td className="font-mono tabular-nums text-[11px] text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        {rate.validFrom} → {rate.validTo || "∞"}
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setModalError("");
                            setRateModal({
                              id: rate.id,
                              facilityId: String(rate.facilityId),
                              unitTypeId: String(rate.unitTypeId),
                              monthlyRate: String(rate.monthlyRate),
                              depositAmount: String(rate.depositAmount),
                              bookingFee: String(rate.bookingFee),
                              validFrom: rate.validFrom || todayIso(),
                              validTo: rate.validTo || "",
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:border-[#60A5FA] dark:hover:text-[#60A5FA] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Pencil size={11} />
                          {tr("Sửa", "Edit")}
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

      {/* TAB 2: Rate Change Approval Queue */}
      {activeTab === "approvals" && (
        <section className="reference-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3.5">
            <div>
              <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                {tr("Phê duyệt Đề xuất đổi giá từ Quản lý cơ sở", "Facility Manager Rate Change Proposals")}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {tr(
                  "Xem xét đầy đủ lý do của Quản lý cơ sở trước khi phê duyệt. Khi duyệt, biểu giá mới sẽ tự động được áp dụng cho cơ sở.",
                  "Review Facility Managers' full justifications before deciding. Approved proposals immediately apply the new rate."
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={reqFilterFacility}
                onChange={(e) => setReqFilterFacility(e.target.value)}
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
                value={reqFilterStatus}
                onChange={(e) => setReqFilterStatus(e.target.value)}
                className="reference-select !w-auto !py-1.5 !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 text-xs"
              >
                <option value="">{tr("Tất cả trạng thái", "All statuses")}</option>
                <option value="pending">{tr("Chờ duyệt", "Pending")}</option>
                <option value="approved">{tr("Đã duyệt", "Approved")}</option>
                <option value="rejected">{tr("Đã từ chối", "Rejected")}</option>
                <option value="cancelled">{tr("Quản lý đã hủy", "Cancelled")}</option>
              </select>
            </div>
          </div>

          {requestsLoading ? (
            <p className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {tr("Đang tải danh sách đề xuất đổi giá...", "Loading rate change proposals...")}
            </p>
          ) : requestsEndpointUnavailable ? (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-6 text-center text-xs text-amber-800 dark:text-amber-200">
              {tr(
                "Hàng đợi duyệt đề xuất đổi giá chưa được kích hoạt trên máy chủ hiện tại. Bạn vẫn có thể cập nhật biểu giá trực tiếp tại tab Biểu giá theo cơ sở.",
                "The rate change approval queue is not enabled on the current backend server. You can update rates directly in the Facility Rates tab."
              )}
            </div>
          ) : changeRequests.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {tr(
                "Không có đề xuất đổi giá nào khớp bộ lọc hiện tại.",
                "No rate change proposals match the current filter."
              )}
            </p>
          ) : (
            <div className="space-y-3">
              {changeRequests.map((req) => {
                const stMeta = getRequestStatusMeta(req.status, tr);
                const isPending = String(req.status).toLowerCase() === "pending";
                const delta = req.monthlyRateDelta;
                const deltaPct = req.monthlyRateDeltaPercent;
                return (
                  <article
                    key={req.id}
                    className={`rounded-lg border p-4 space-y-3 ${
                      isPending
                        ? "border-amber-300 dark:border-amber-800/70 bg-amber-50/30 dark:bg-amber-950/15"
                        : "border-[#D4D7DF] dark:border-zinc-800 bg-[#FAFBFD] dark:bg-[#18181B]"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-zinc-500 dark:text-zinc-400">
                            #{req.id}
                          </span>
                          <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-800 dark:text-zinc-200">
                            {req.facilityCode}
                          </span>
                          <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-white">
                            {req.facilityName} — {req.unitTypeName}
                          </h3>
                          <span
                            className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${stMeta.badgeClass}`}
                          >
                            {stMeta.label}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                          {tr("Quản lý cơ sở đề xuất:", "Proposed by:")}{" "}
                          <strong className="text-zinc-800 dark:text-zinc-200">{req.requestedByName}</strong> •{" "}
                          {formatDateTime(req.createdAt, isVi)} • {tr("Áp dụng từ:", "Effective:")}{" "}
                          <span className="font-mono">
                            {req.validFrom} → {req.validTo || "∞"}
                          </span>
                        </p>
                      </div>

                      {isPending && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setError("");
                              setModalError("");
                              setReviewModal({
                                mode: "reject",
                                item: req,
                                reviewNote: "",
                                effectiveValidFrom: req.validFrom,
                              });
                            }}
                            className="inline-flex items-center gap-1.5 rounded-md border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#121216] px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <ThumbsDown size={13} /> {tr("Từ chối", "Reject")}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setError("");
                              setModalError("");
                              setReviewModal({
                                mode: "approve",
                                item: req,
                                reviewNote: "",
                                effectiveValidFrom: req.earliestSafeValidFrom || req.validFrom,
                              });
                            }}
                            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <ThumbsUp size={13} /> {tr("Duyệt & Áp dụng", "Approve & Apply")}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3 rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-white dark:bg-[#121216] p-3 text-xs">
                      <div>
                        <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                          {tr("Giá thuê / tháng", "Monthly Rate")}
                        </span>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono tabular-nums">
                          <span className="text-zinc-500 dark:text-zinc-400 line-through">
                            {req.currentMonthlyRate != null
                              ? formatMoney(req.currentMonthlyRate, isVi)
                              : tr("Chưa thiết lập", "Not set")}
                          </span>
                          <ArrowRight size={13} className="text-zinc-400" />
                          <strong className="text-[#2563EB] dark:text-[#60A5FA] font-bold">
                            {formatMoney(req.proposedMonthlyRate, isVi)}
                          </strong>
                          {delta != null && delta !== 0 && (
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                delta > 0
                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                  : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              }`}
                            >
                              {delta > 0 ? "+" : ""}
                              {formatMoney(delta, isVi)}
                              {deltaPct != null ? ` (${delta > 0 ? "+" : ""}${deltaPct}%)` : ""}
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                          {tr("Tiền cọc", "Deposit")}
                        </span>
                        <div className="mt-1 font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                          {req.currentDepositAmount != null && (
                            <span className="text-zinc-400 line-through mr-1.5">
                              {formatMoney(req.currentDepositAmount, isVi)}
                            </span>
                          )}
                          <strong>{formatMoney(req.proposedDepositAmount, isVi)}</strong>
                        </div>
                      </div>
                      <div>
                        <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">
                          {tr("Phí đặt chỗ", "Booking Fee")}
                        </span>
                        <div className="mt-1 font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                          {req.currentBookingFee != null && (
                            <span className="text-zinc-400 line-through mr-1.5">
                              {formatMoney(req.currentBookingFee, isVi)}
                            </span>
                          )}
                          <strong>{formatMoney(req.proposedBookingFee, isVi)}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-md bg-white dark:bg-[#121216] border border-[#E4E6EC] dark:border-zinc-800 px-3.5 py-2.5 text-xs">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1">
                        {tr("Lý do đề xuất của Quản lý cơ sở", "Facility Manager's Justification")}
                      </span>
                      <p className="text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap leading-relaxed">
                        {req.reason}
                      </p>
                    </div>

                    {(req.reviewedByName || req.reviewNote) && (
                      <div
                        className={`rounded-md border px-3.5 py-2.5 text-xs ${
                          String(req.status).toLowerCase() === "rejected"
                            ? "border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-red-900 dark:text-red-200"
                            : "border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200"
                        }`}
                      >
                        <div className="font-semibold">
                          {tr("Kết quả xử lý", "Review Outcome")}
                          {req.reviewedByName ? ` — ${req.reviewedByName}` : ""}
                          {req.reviewedAt ? ` (${formatDateTime(req.reviewedAt, isVi)})` : ""}
                          {req.appliedRateId ? ` • Rate #${req.appliedRateId}` : ""}
                        </div>
                        {req.reviewNote && <p className="mt-1 whitespace-pre-wrap">{req.reviewNote}</p>}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Unified System Fees & Surcharges */}
      {activeTab === "fees" && (
        <div className="space-y-6">
          {/* Unified Fee Rules Table */}
          <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
            <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                  {tr("Danh sách Biểu phí & Phụ phí", "System Fees & Surcharges")}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {tr(
                    "Quản lý tập trung phí trễ hạn, phí chuyển cơ sở, phí vệ sinh kho cũ, phí hư hỏng, mất khóa và các phụ phí khác.",
                    "Manage late fees, facility transfer fees, unit cleaning fees, damage/lock fees, and other surcharges in one place."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openAddFeeModal(feeCategoryFilter && feeCategoryFilter !== "incident" ? feeCategoryFilter : "late_fee")}
                className="bastion-chamfer-sm inline-flex items-center gap-1.5 bg-[#18181B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus size={14} /> {tr("Thêm biểu phí", "Add Fee")}
              </button>
            </div>

            {/* Category filter pills + Expired toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 bg-[#FAFBFD] dark:bg-[#141418] px-5 py-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  ["", tr("Tất cả", "All")],
                  ["late_fee", tr("Phí trễ hạn", "Late Fee")],
                  ["transfer_processing_fee", tr("Chuyển cơ sở", "Transfer Fee")],
                  ["cleaning_fee", tr("Vệ sinh kho cũ", "Cleaning Fee")],
                  ["incident", tr("Hư hỏng, khóa & bảo trì", "Damage, Lock & Maint.")],
                  ["other", tr("Phí khác", "Other")],
                ].map(([cat, label]) => (
                  <button
                    key={cat || "all"}
                    type="button"
                    onClick={() => setFeeCategoryFilter(cat)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      feeCategoryFilter === cat
                        ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#2563EB] dark:bg-[#2563EB]"
                        : "border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] text-zinc-600 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer select-none whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={showExpiredFees}
                  onChange={(e) => setShowExpiredFees(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#D4D7DF] dark:border-zinc-600 text-[#2563EB] focus:ring-[#2563EB]"
                />
                <span>
                  {tr("Hiện đã hết hạn", "Show expired")}
                  {expiredFeesCount > 0 ? ` (${expiredFeesCount})` : ""}
                </span>
              </label>
            </div>

            <div className="reference-table-scroll overflow-x-auto">
              <table className="reference-table reference-table-compact w-full">
                <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                  <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th>{tr("Loại phí", "Fee Type")}</th>
                    <th>{tr("Phạm vi áp dụng", "Applies To")}</th>
                    <th className="whitespace-nowrap">{tr("Mức phí", "Amount")}</th>
                    <th>{tr("Điều kiện", "Details")}</th>
                    <th className="whitespace-nowrap">{tr("Hiệu lực", "Effective")}</th>
                    <th className="whitespace-nowrap">{tr("Trạng thái", "Status")}</th>
                    <th className="whitespace-nowrap text-right">{tr("Thao tác", "Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                  {feesLoading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr("Đang tải danh sách biểu phí...", "Loading fees...")}
                      </td>
                    </tr>
                  ) : filteredFeesList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr("Chưa có biểu phí nào trong nhóm này.", "No fees configured in this category.")}
                      </td>
                    </tr>
                  ) : (
                    filteredFeesList.map((fee) => {
                      const typeKey = String(fee.feeType || "other").toLowerCase();
                      const typeMeta = getFeeTypeMeta(typeKey, isVi);
                      const lifecycle = getFeeLifecycleMeta(fee, currentBusinessDate, isVi);
                      const resolvedUt = typeKey === "cleaning_fee" ? resolveFeeUnitType(fee, unitTypes) : null;
                      const feeNote = extractFeeReason(fee);
                      const isPercentage = String(fee.calculationMethod || "").toLowerCase() === "percentage";

                      const amountDisplay =
                        typeKey === "late_fee"
                          ? isPercentage
                            ? `${fee.ratePercent ?? 0}% ${tr("/ ngày", "/ day")}`
                            : `${formatMoney(fee.amount ?? 0, isVi)} ${tr("/ ngày", "/ day")}`
                          : isPercentage
                          ? `${fee.ratePercent ?? 0}%`
                          : formatMoney(fee.amount ?? 0, isVi);

                      let detailDisplay = tr("Thu cố định theo lần phát sinh", "Fixed charge per occurrence");
                      if (typeKey === "late_fee") {
                        detailDisplay =
                          Number(fee.graceDays || 0) > 0
                            ? tr(`Ân hạn ${fee.graceDays} ngày`, `${fee.graceDays}-day grace period`)
                            : tr("Tính ngay khi quá hạn", "Applies immediately when overdue");
                      } else if (typeKey === "transfer_processing_fee") {
                        detailDisplay = tr("Áp dụng khi chuyển khác cơ sở", "Applied to cross-facility transfers");
                      } else if (typeKey === "cleaning_fee") {
                        detailDisplay =
                          Number(fee.amount || 0) === 0
                            ? tr("Miễn phí vệ sinh khi trả kho", "No cleaning fee on move-out")
                            : tr("Thu cố định khi trả / đổi kho cũ", "Fixed charge on unit move-out");
                      }

                      return (
                        <tr
                          key={fee.id}
                          className={`hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors ${
                            lifecycle.key === "expired" ? "opacity-65" : ""
                          }`}
                        >
                          <td className="reference-cell-wrap min-w-[140px] max-w-[195px]">
                            <span
                              className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${typeMeta.badgeClass}`}
                            >
                              {typeMeta.label}
                            </span>
                            {feeNote && (
                              <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                                {feeNote}
                              </div>
                            )}
                          </td>
                          <td className="reference-cell-wrap min-w-[130px] max-w-[185px] text-xs text-zinc-700 dark:text-zinc-300">
                            {typeKey === "cleaning_fee" && resolvedUt?.unitTypeName ? (
                              <div>
                                <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                  {resolvedUt.unitTypeName}
                                </div>
                                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                  {tr("Toàn hệ thống", "All facilities")}
                                </div>
                              </div>
                            ) : (
                              <span>{fee.facilityName || tr("Toàn hệ thống", "All facilities")}</span>
                            )}
                          </td>
                          <td className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                            {amountDisplay}
                          </td>
                          <td className="reference-cell-wrap max-w-[175px] text-xs text-zinc-600 dark:text-zinc-400">
                            {detailDisplay}
                          </td>
                          <td className="font-mono tabular-nums text-[11px] text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                            {fee.validFrom} → {fee.validTo || "∞"}
                          </td>
                          <td>
                            <span
                              className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${lifecycle.badgeClass}`}
                            >
                              {lifecycle.label}
                            </span>
                          </td>
                          <td className="text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openEditFeeModal(fee)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1 text-[11px] font-semibold text-zinc-800 dark:text-zinc-200 hover:border-[#2563EB] hover:text-[#2563EB] dark:hover:text-[#60A5FA] transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Pencil size={11} />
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

          {/* Fee Change History */}
          <section className="reference-card reference-table-card !rounded-lg !border-[#D4D7DF] !bg-white !shadow-none dark:!border-zinc-800 dark:!bg-[#121216] overflow-hidden">
            <div className="reference-card-heading flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <History size={16} className="text-zinc-600 dark:text-zinc-400" />
                <h2 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                  {tr("Lịch sử điều chỉnh biểu phí", "Fee Change History")}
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
              <table className="reference-table reference-table-compact w-full text-xs">
                <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                  <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <th className="whitespace-nowrap">{tr("Thời gian", "Time")}</th>
                    <th className="whitespace-nowrap">{tr("Người thực hiện", "Updated By")}</th>
                    <th className="whitespace-nowrap">{tr("Thao tác", "Action")}</th>
                    <th>{tr("Lý do điều chỉnh", "Reason")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                  {!transferFeeOverview?.auditHistory?.length ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-zinc-500 dark:text-zinc-400">
                        {tr(
                          "Chưa có lịch sử điều chỉnh biểu phí.",
                          "No fee change history yet."
                        )}
                      </td>
                    </tr>
                  ) : (
                    transferFeeOverview.auditHistory.map((log) => (
                      <tr key={log.auditLogId} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-[#18181B]/70 transition-colors">
                        <td className="font-mono tabular-nums whitespace-nowrap text-zinc-600 dark:text-zinc-400">
                          {formatDateTime(log.occurredAt, isVi)}
                        </td>
                        <td className="reference-cell-wrap max-w-[200px] text-zinc-950 dark:text-zinc-100">
                          {log.actorEmail || `#${log.actorUserId ?? "—"}`}
                        </td>
                        <td>
                          <span className="inline-flex items-center rounded-sm border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                            {getAuditActionLabel(log.action, isVi)}
                          </span>
                        </td>
                        <td className="reference-cell-wrap max-w-[320px] text-zinc-700 dark:text-zinc-300">
                          {log.reason || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Modal: Approve / Reject Rate Change Request */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex items-center justify-between px-6 py-4 bg-[#18181B] text-white border-b border-zinc-800">
              <h3 className="font-display text-base font-bold text-white">
                {reviewModal.mode === "approve"
                  ? tr(`Phê duyệt đề xuất đổi giá #${reviewModal.item.id}`, `Approve Rate Proposal #${reviewModal.item.id}`)
                  : tr(`Từ chối đề xuất đổi giá #${reviewModal.item.id}`, `Reject Rate Proposal #${reviewModal.item.id}`)}
              </h3>
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                aria-label={tr("Đóng", "Close")}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmReview} className="p-6 space-y-4">
              {modalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
                >
                  <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                  <p>{modalError}</p>
                </div>
              )}
              <div className="rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#FAFBFD] dark:bg-[#18181B] p-3.5 text-xs space-y-1.5">
                <div className="font-bold text-zinc-950 dark:text-white">
                  {reviewModal.item.facilityName} — {reviewModal.item.unitTypeName}
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                  <span className="text-zinc-500">
                    {reviewModal.item.currentMonthlyRate != null
                      ? formatMoney(reviewModal.item.currentMonthlyRate, isVi)
                      : tr("Chưa có", "None")}
                  </span>
                  <ArrowRight size={13} className="text-zinc-400" />
                  <strong className="text-[#2563EB] dark:text-[#60A5FA]">
                    {formatMoney(reviewModal.item.proposedMonthlyRate, isVi)} / {tr("tháng", "mo")}
                  </strong>
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {tr("Hiệu lực đề xuất:", "Proposed window:")} {reviewModal.item.validFrom} → {reviewModal.item.validTo || "∞"}
                </div>
                <div className="pt-1.5 border-t border-[#E4E6EC] dark:border-zinc-800 text-zinc-700 dark:text-zinc-300">
                  <strong>{tr("Lý do đề xuất:", "Reason:")}</strong> {reviewModal.item.reason}
                </div>
              </div>

              {reviewModal.mode === "approve" && (
                <div className="space-y-2">
                  {reviewModal.item.earliestSafeValidFrom &&
                    reviewModal.item.earliestSafeValidFrom > reviewModal.item.validFrom && (
                      <div className="flex items-start gap-2 rounded-md border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                        <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                        <p>
                          {tr(
                            `Đã có đơn đặt chỗ đang dùng biểu giá cũ đến trước ngày ${reviewModal.item.earliestSafeValidFrom}. Hệ thống tự động gợi ý ngày áp dụng chính thức là ${reviewModal.item.earliestSafeValidFrom} để bảo toàn đơn cũ.`,
                            `An existing reservation uses the current rate before ${reviewModal.item.earliestSafeValidFrom}. Effective date has been pre-filled to ${reviewModal.item.earliestSafeValidFrom} to protect existing bookings.`
                          )}
                        </p>
                      </div>
                    )}
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Ngày áp dụng chính thức *", "Official Effective Date *")}
                    </span>
                    <input
                      type="date"
                      required
                      value={reviewModal.effectiveValidFrom || ""}
                      onChange={(e) => {
                        setModalError("");
                        setReviewModal({ ...reviewModal, effectiveValidFrom: e.target.value });
                      }}
                      className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>
                </div>
              )}

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                  {reviewModal.mode === "approve"
                    ? tr("Ghi chú phê duyệt (tùy chọn)", "Approval Note (optional)")
                    : tr("Lý do từ chối *", "Rejection Reason *")}
                </span>
                <textarea
                  rows={3}
                  required={reviewModal.mode === "reject"}
                  minLength={reviewModal.mode === "reject" ? MIN_REJECT_NOTE_LENGTH : undefined}
                  maxLength={MAX_REVIEW_NOTE_LENGTH}
                  value={reviewModal.reviewNote}
                  onChange={(e) => setReviewModal({ ...reviewModal, reviewNote: e.target.value })}
                  className="reference-input w-full resize-y !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                  placeholder={
                    reviewModal.mode === "approve"
                      ? tr("VD: Đã đối chiếu chi phí, đồng ý áp dụng...", "e.g. Verified operating costs, approved...")
                      : tr(
                          "Nêu rõ lý do từ chối để Quản lý cơ sở điều chỉnh lại...",
                          "Explain clearly why this proposal is rejected..."
                        )
                  }
                />
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setReviewModal(null)}
                  className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {tr("Hủy", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={
                    submittingReview ||
                    (reviewModal.mode === "reject" &&
                      String(reviewModal.reviewNote || "").trim().length < MIN_REJECT_NOTE_LENGTH)
                  }
                  className={`inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                    reviewModal.mode === "approve"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-red-600 hover:bg-red-700"
                  }`}
                >
                  {submittingReview
                    ? tr("Đang xử lý...", "Processing...")
                    : reviewModal.mode === "approve"
                    ? tr("Xác nhận Duyệt & Áp dụng", "Confirm Approve & Apply")
                    : tr("Xác nhận Từ chối", "Confirm Rejection")}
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
            <form onSubmit={handleSaveRate} noValidate className="p-6 space-y-3.5">
              {modalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
                >
                  <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                  <p>{modalError}</p>
                </div>
              )}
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
                    {tr("Hiệu lực từ", "Effective From")} *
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
                    {tr("Đến ngày (tùy chọn)", "Effective To (optional)")}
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
                  {tr("Đồng bộ biểu giá hàng loạt", "Bulk Update Facility Rates")}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {tr(
                    "Cập nhật cùng lúc đơn giá cho nhiều loại ô kho tại một cơ sở.",
                    "Update monthly rates across multiple unit types for a facility at once."
                  )}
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
              {modalError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
                >
                  <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                  <p>{modalError}</p>
                </div>
              )}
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
                    {tr("Hiệu lực từ", "Effective From")} *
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
                    {tr("Đến ngày (tùy chọn)", "Effective To (optional)")}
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
                <table className="reference-table reference-table-compact w-full text-xs">
                  <thead className="bg-[#F4F5F8] dark:bg-[#18181B]">
                    <tr className="border-b border-[#D4D7DF] dark:border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      <th>{tr("Loại kho", "Unit Type")}</th>
                      <th className="whitespace-nowrap">{tr("Giá tháng (VNĐ)", "Monthly Rate (VND)")}</th>
                      <th className="whitespace-nowrap">{tr("Tiền cọc", "Deposit")}</th>
                      <th className="whitespace-nowrap">{tr("Phí giữ chỗ", "Booking Fee")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                    {bulkRows.map((row, idx) => (
                      <tr key={row.unitTypeId}>
                        <td className="reference-cell-wrap max-w-[210px]">
                          <strong className="text-zinc-950 dark:text-zinc-100">{row.unitTypeName}</strong>
                          <div className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                            {row.unitTypeCode}
                          </div>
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
                    ))}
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
                  {savingBulk ? tr("Đang đồng bộ...", "Updating...") : tr("Xác nhận đồng bộ", "Confirm Update")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Unified Add / Edit Fee */}
      {feeModal && (() => {
        const isLateFee = feeModal.feeType === "late_fee";
        const isTransferFee = feeModal.feeType === "transfer_processing_fee";
        const isCleaningFee = feeModal.feeType === "cleaning_fee";
        const isTransferOrCleaning = isTransferFee || isCleaningFee;
        const showAlreadyEffectiveHint = Boolean(
          isTransferOrCleaning &&
          feeModal.id &&
          feeModal.originalValidFrom &&
          feeModal.originalValidFrom < todayIso()
        );

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
            <div className="w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col rounded-lg bg-white dark:bg-[#121216] shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
              <div className="flex items-center justify-between px-6 py-4 bg-[#18181B] text-white border-b border-zinc-800">
                <h3 className="font-display text-base font-bold text-white">
                  {feeModal.id
                    ? tr("Chỉnh sửa biểu phí", "Edit Fee")
                    : tr("Thêm biểu phí mới", "Add New Fee")}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setModalError("");
                    setFeeModal(null);
                  }}
                  aria-label={tr("Đóng", "Close")}
                  className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveGeneralFee} noValidate className="p-6 space-y-3.5 overflow-y-auto">
                {modalError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
                  >
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <p>{modalError}</p>
                  </div>
                )}

                {showAlreadyEffectiveHint && (
                  <div className="rounded-md border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-3.5 py-2.5 text-[11px] leading-relaxed text-blue-800 dark:text-blue-200">
                    {tr(
                      "Biểu phí này đang có hiệu lực. Nếu thay đổi mức phí, hệ thống sẽ kết thúc mức cũ và áp dụng mức mới từ ngày hiệu lực bạn chọn.",
                      "This fee is currently active. Changing the amount will end the previous version and apply the new amount from the selected effective date."
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Fee Type */}
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Loại phí", "Fee Type")} <span className="text-red-600 dark:text-red-400">*</span>
                    </span>
                    <select
                      value={feeModal.feeType}
                      disabled={Boolean(feeModal.id)}
                      onChange={(e) => {
                        const nextType = e.target.value;
                        setModalError("");
                        setFeeModal((prev) => ({
                          ...prev,
                          feeType: nextType,
                          calculationMethod: nextType === "late_fee" ? "per_day" : "flat",
                          graceDays: nextType === "late_fee" ? (prev.graceDays || "3") : "0",
                          facilityId:
                            nextType === "transfer_processing_fee" || nextType === "cleaning_fee"
                              ? ""
                              : prev.facilityId,
                          unitTypeId:
                            nextType === "cleaning_fee"
                              ? prev.unitTypeId || (unitTypes[0]?.id ? String(unitTypes[0].id) : "")
                              : prev.unitTypeId,
                        }));
                      }}
                      className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 disabled:opacity-65"
                    >
                      {feeTypes.map((ft) => (
                        <option key={ft.value} value={ft.value}>
                          {ft.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Unit Type selector — ONLY for Cleaning Fee */}
                  {isCleaningFee && (
                    <label className="block sm:col-span-2">
                      <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                        {tr("Loại kho áp dụng", "Unit Type")} <span className="text-red-600 dark:text-red-400">*</span>
                      </span>
                      <select
                        required
                        disabled={Boolean(feeModal.id)}
                        value={feeModal.unitTypeId}
                        onChange={(e) => setFeeModal({ ...feeModal, unitTypeId: e.target.value })}
                        className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100 disabled:opacity-65"
                      >
                        {unitTypes.map((ut) => (
                          <option key={ut.id} value={ut.id}>
                            {ut.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {/* Calculation Method — ONLY for Late Fee */}
                  {isLateFee && (
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                        {tr("Cách tính", "Calculation Method")} <span className="text-red-600 dark:text-red-400">*</span>
                      </span>
                      <select
                        value={feeModal.calculationMethod}
                        onChange={(e) => setFeeModal({ ...feeModal, calculationMethod: e.target.value })}
                        className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                      >
                        {lateFeeCalcMethods.map((m) => (
                          <option key={m.value} value={m.value}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {/* Amount or Percentage */}
                  {isLateFee && feeModal.calculationMethod === "percentage" ? (
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                        {tr("Tỷ lệ mỗi ngày (%)", "Daily Rate (%)")} <span className="text-red-600 dark:text-red-400">*</span>
                      </span>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        required
                        value={feeModal.ratePercent}
                        onChange={(e) => setFeeModal({ ...feeModal, ratePercent: e.target.value })}
                        className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                      />
                    </label>
                  ) : (
                    <label className={`block ${isLateFee ? "" : "sm:col-span-2"}`}>
                      <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                        {isLateFee
                          ? tr("Mức phí mỗi ngày (VNĐ)", "Daily Fee Amount (VND)")
                          : tr("Mức phí cố định (VNĐ)", "Fixed Fee Amount (VND)")}{" "}
                        <span className="text-red-600 dark:text-red-400">*</span>
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        required
                        value={feeModal.amount}
                        onChange={(e) => setFeeModal({ ...feeModal, amount: e.target.value })}
                        className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                        placeholder={isCleaningFee ? "0" : "150000"}
                      />
                    </label>
                  )}

                  {/* Facility Scope — hidden for system-wide Transfer & Cleaning Fees */}
                  {!isTransferOrCleaning && (
                    <label className={`block ${isLateFee ? "" : "sm:col-span-2"}`}>
                      <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                        {tr("Phạm vi áp dụng", "Applies To")}
                      </span>
                      <select
                        value={feeModal.facilityId}
                        onChange={(e) => setFeeModal({ ...feeModal, facilityId: e.target.value })}
                        className="reference-select w-full !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                      >
                        <option value="">{tr("Toàn hệ thống", "All Facilities")}</option>
                        {facilities.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {/* Grace Days — ONLY for Late Fee */}
                  {isLateFee && (
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                        {tr("Số ngày ân hạn", "Grace Days")}
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={feeModal.graceDays}
                        onChange={(e) => setFeeModal({ ...feeModal, graceDays: e.target.value })}
                        className="reference-input w-full font-mono tabular-nums !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                      />
                    </label>
                  )}

                  {/* Effective Dates */}
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                      {tr("Hiệu lực từ", "Effective From")} <span className="text-red-600 dark:text-red-400">*</span>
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
                      {tr("Đến ngày (tùy chọn)", "Effective To (optional)")}
                    </span>
                    <input
                      type="date"
                      value={feeModal.validTo}
                      onChange={(e) => setFeeModal({ ...feeModal, validTo: e.target.value })}
                      className="reference-input w-full font-mono !rounded-md !border-[#D4D7DF] dark:!border-zinc-700 !bg-white dark:!bg-[#18181B] !text-zinc-950 dark:!text-zinc-100"
                    />
                  </label>
                </div>

                {isLateFee && (
                  <div className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-3.5 py-2 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {feeModal.calculationMethod === "percentage"
                      ? tr(
                          "Tính theo % giá thuê 1 ngày (giá tháng chia 30) cho mỗi ngày quá hạn sau thời gian ân hạn.",
                          "Calculated as a percentage of daily rent (monthly rate / 30) for each overdue day after the grace period."
                        )
                      : tr(
                          "Cộng mức phí cố định này cho mỗi ngày quá hạn sau thời gian ân hạn.",
                          "Accrues this fixed amount for each overdue day after the grace period."
                        )}
                  </div>
                )}

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-800 dark:text-zinc-300">
                    {isTransferOrCleaning ? (
                      <>
                        {tr("Lý do điều chỉnh", "Adjustment Reason")}{" "}
                        <span className="text-red-600 dark:text-red-400">*</span>
                      </>
                    ) : (
                      tr("Mô tả / Ghi chú (tùy chọn)", "Description / Note (optional)")
                    )}
                  </span>
                  <input
                    type="text"
                    required={isTransferOrCleaning}
                    value={feeModal.reason}
                    onChange={(e) => setFeeModal({ ...feeModal, reason: e.target.value })}
                    placeholder={
                      isTransferFee
                        ? tr("VD: Điều chỉnh theo chi phí hỗ trợ chuyển kho...", "e.g. Updated to reflect transfer operating cost...")
                        : isCleaningFee
                        ? tr("VD: Chuẩn hóa phí vệ sinh kho lạnh...", "e.g. Standardized cold storage cleaning fee...")
                        : tr("VD: Áp dụng khi thay mới ổ khóa tiêu chuẩn...", "e.g. Applies to standard lock replacement...")
                    }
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
                  <span>{tr("Đang áp dụng biểu phí này", "Keep this fee active")}</span>
                </label>

                <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => {
                      setModalError("");
                      setFeeModal(null);
                    }}
                    className="inline-flex items-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {tr("Hủy", "Cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={savingFee}
                    className="inline-flex items-center rounded-md bg-[#18181B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    {savingFee ? tr("Đang lưu...", "Saving...") : tr("Lưu biểu phí", "Save Fee")}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
