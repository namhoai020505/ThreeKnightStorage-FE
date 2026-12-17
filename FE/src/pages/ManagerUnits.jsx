import { createPortal } from "react-dom";
import SelectDropdown from "@/components/ui/select-dropdown";
import CustomCombobox from "@/components/ui/CustomCombobox";
import { useLanguage } from "../context/LanguageContext";
import { formatVnd } from "../lib/utils";
import { X, Trash2, GripVertical, Check, Upload, Lock, AlertTriangle } from "lucide-react";
import { useEffect, useMemo, useState, useRef } from "react";
import managerService from "../api/managerCoreService";
import mediaService from "../api/mediaService";
import apiClient from "../api/apiClient";
import facilityService from "../api/facilityService";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import {
  UNIT_PHYSICAL_STATUS_OPTIONS as STATUS_OPTIONS,
  STORAGE_UNIT_POLICY,
  FLOOR_PLAN_GRID,
  isSystemManagedUnitStatus,
  requiresUnlistedUnitStatus,
  getAllowedManagerStatuses,
  isValidUnitCodeFormat,
  isValidUnitImageUrl,
  doMapRectanglesOverlap,
} from "../constants/managerConstants";
import PAGINATION from "../constants/pagination";

const STATUS_VI_MAP = {
  available: "Khả dụng",
  occupied: "Đang thuê",
  maintenance: "Bảo trì",
  cleaning: "Vệ sinh",
  pending_inspection: "Chờ nghiệm thu",
  reserved: "Đã đặt trước",
  out_of_service: "Tạm ngưng",
};

const STATUS_EN_MAP = {
  available: "Available",
  occupied: "Occupied",
  maintenance: "Maintenance",
  cleaning: "Cleaning",
  pending_inspection: "Pending Inspection",
  reserved: "Reserved",
  out_of_service: "Out of Service",
};

function getUnitStatusOptions(isVi) {
  return [
    {
      value: "available",
      label: (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" />
          <span>{isVi ? "Khả dụng" : "Available"}</span>
        </div>
      ),
    },
    {
      value: "occupied",
      label: (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-600 shrink-0" />
          <span>{isVi ? "Đang thuê" : "Occupied"}</span>
        </div>
      ),
    },
    {
      value: "maintenance",
      label: (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500 shrink-0" />
          <span>{isVi ? "Bảo trì" : "Maintenance"}</span>
        </div>
      ),
    },
    {
      value: "cleaning",
      label: (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-cyan-500 shrink-0" />
          <span>{isVi ? "Vệ sinh" : "Cleaning"}</span>
        </div>
      ),
    },
    {
      value: "pending_inspection",
      label: (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-orange-500 shrink-0" />
          <span>{isVi ? "Chờ nghiệm thu" : "Pending Inspection"}</span>
        </div>
      ),
    },
    {
      value: "reserved",
      label: (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-purple-500 shrink-0" />
          <span>{isVi ? "Đã đặt trước" : "Reserved"}</span>
        </div>
      ),
    },
    {
      value: "out_of_service",
      label: (
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500 shrink-0" />
          <span>{isVi ? "Tạm ngưng" : "Out of Service"}</span>
        </div>
      ),
    },
  ];
}

const DEFAULT_SYSTEM_CATEGORIES = [
  { id: 1, name: "Kho hàng khô", surchargeAmount: 0, isActive: true },
  { id: 2, name: "Kho mát điều hòa", surchargeAmount: 500, isActive: true },
  { id: 3, name: "Kho lạnh / Thủy hải sản", surchargeAmount: 1000, isActive: true },
  { id: 4, name: "Kho hóa chất", surchargeAmount: 2000, isActive: true },
  { id: 5, name: "Kho sưởi ấm", surchargeAmount: 800, isActive: true },
  { id: 6, name: "Kho tài liệu / Hồ sơ", surchargeAmount: 300, isActive: true },
];

function getScopedStatusOptions(allOptions, currentStatus, isCreating = false) {
  const allowed = getAllowedManagerStatuses(currentStatus, isCreating);
  return allOptions.filter((opt) => allowed.has(opt.value));
}

const emptyUnitForm = {
  unitCode: "",
  unitTypeId: "",
  categoryName: "Kho hàng khô",
  lengthM: 2,
  widthM: 1.5,
  heightM: 2.5,
  areaId: "",
  floorLabel: "1",
  zoneLabel: "A",
  physicalStatus: "available",
  isListed: true,
  notes: "",
  imageUrl: "",
};

const VALID_CATEGORY_KEYWORDS = [
  "kho", "tủ", "tu", "lạnh", "lanh", "đông", "dong", "mát", "mat",
  "khô", "hóa chất", "hoa chat", "sưởi", "suoi", "nhiệt độ", "nhiet do",
  "tài liệu", "tai lieu", "hàng", "hang", "storage", "cold", "dry", "locker",
  "climate", "warm", "chemical", "archive", "freeze", "seafood",
];

function analyzeStorageCategory(rawName, adminCategories = []) {
  const trimmed = String(rawName || "").trim();
  if (trimmed.length < 3 || /^\d+$/.test(trimmed) || !/[a-zA-ZÀ-ỹ]/.test(trimmed) || new Set(trimmed).size <= 2) {
    return { valid: false, group: "", surcharge: 0 };
  }
  const lower = trimmed.toLowerCase();
  const matchedAdmin = adminCategories.find((c) => c.name?.toLowerCase() === lower);
  const hasKeyword = matchedAdmin || VALID_CATEGORY_KEYWORDS.some((kw) => lower.includes(kw));
  if (!hasKeyword) {
    return { valid: false, group: "", surcharge: 0 };
  }

  let group = trimmed;
  if (lower.includes("hóa chất") || lower.includes("hoa chat") || lower.includes("chemical")) group = "Kho hóa chất";
  else if (lower.includes("lạnh") || lower.includes("lanh") || lower.includes("đông") || lower.includes("dong") || lower.includes("cold") || lower.includes("freeze") || lower.includes("seafood")) group = "Kho lạnh / Thủy hải sản";
  else if (lower.includes("mát") || lower.includes("mat") || lower.includes("điều hòa") || lower.includes("nhiệt độ") || lower.includes("climate")) group = "Kho mát điều hòa";
  else if (lower.includes("sưởi") || lower.includes("suoi") || lower.includes("warm")) group = "Kho sưởi ấm";
  else if (lower.includes("khô") || lower.includes("dry") || lower.includes("tủ") || lower.includes("locker")) group = "Kho hàng khô";

  const catObj = matchedAdmin || adminCategories.find((c) => c.name?.toLowerCase() === group.toLowerCase());
  return { valid: true, group, surcharge: Number(catObj?.surchargeAmount ?? 0) };
}


const STORAGE_TYPES = [
  { id: "DRY", label: "Kho hàng khô (Dry)" },
  { id: "SEAFOOD", label: "Kho đông lạnh / Hải sản (Cold/Seafood)" },
  { id: "WARM", label: "Kho sưởi ấm (Heated Warm)" },
  { id: "CLIMATE", label: "Kho kiểm soát nhiệt độ (Climate)" },
  { id: "LOCKER", label: "Tủ khóa thông minh (Smart Locker)" },
];

const UNIT_SIZES = [
  { id: "MINI", label: "Mini (1m x 1m - 1m²)" },
  { id: "S", label: "Nhỏ - S (1.5m x 2m - 3m²)" },
  { id: "M", label: "Vừa - M (2m x 3m - 6m²)" },
  { id: "L", label: "Lớn - L (3m x 4m - 10-12m²)" },
  { id: "XL", label: "Cực lớn - XL (4m x 4m - 16-20m²)" },
];

function parseTypeAndSizeFromUnitType(typeObj) {
  if (!typeObj) return { storageType: "DRY", size: "S" };
  const code = (typeObj.code || "").toUpperCase();
  const name = (typeObj.name || "").toLowerCase();

  let storageType = "DRY";
  if (code.includes("SEAFOOD") || name.includes("seafood") || name.includes("cold")) storageType = "SEAFOOD";
  else if (code.includes("WARM") || name.includes("warm") || name.includes("heat")) storageType = "WARM";
  else if (code.includes("CLIMATE") || name.includes("climate")) storageType = "CLIMATE";
  else if (code.includes("LOCKER") || name.includes("locker")) storageType = "LOCKER";

  let size = "S";
  if (code.includes("MINI") || (typeObj.areaM2 && typeObj.areaM2 <= 1.5)) size = "MINI";
  else if (code.startsWith("S-") || (typeObj.areaM2 && typeObj.areaM2 <= 3.5)) size = "S";
  else if (code.startsWith("M-") || (typeObj.areaM2 && typeObj.areaM2 <= 6.5)) size = "M";
  else if (code.startsWith("L-") || (typeObj.areaM2 && typeObj.areaM2 <= 12)) size = "L";
  else if (code.startsWith("XL-") || (typeObj.areaM2 && typeObj.areaM2 > 12)) size = "XL";

  return { storageType, size };
}

function findBestUnitTypeId(unitTypes, categoryName, areaM2) {
  if (!unitTypes || unitTypes.length === 0) return "1";
  const lower = (categoryName || "").toLowerCase();
  let typeCode = "DRY";
  if (lower.includes("lạnh") || lower.includes("thủy hải sản") || lower.includes("seafood") || lower.includes("cold")) {
    typeCode = "SEAFOOD";
  } else if (lower.includes("sưởi") || lower.includes("warm") || lower.includes("heat")) {
    typeCode = "WARM";
  } else if (lower.includes("mát") || lower.includes("điều hòa") || lower.includes("climate")) {
    typeCode = "CLIMATE";
  }

  const matchingTypes = unitTypes.filter((t) => {
    const c = (t.code || "").toUpperCase();
    const n = (t.name || "").toLowerCase();
    if (typeCode === "SEAFOOD") return c.includes("SEAFOOD") || n.includes("seafood");
    if (typeCode === "WARM") return c.includes("WARM") || n.includes("warm");
    if (typeCode === "CLIMATE") return c.includes("CLIMATE") || n.includes("climate");
    return c.includes("DRY") || n.includes("dry") || c.includes("LOCKER") || n.includes("locker");
  });

  const candidates = matchingTypes.length > 0 ? matchingTypes : unitTypes;
  const area = Number(areaM2) || 3;
  let best = candidates[0];
  let minDiff = Math.abs((Number(best.areaM2) || 0) - area);
  for (const t of candidates) {
    const diff = Math.abs((Number(t.areaM2) || 0) - area);
    if (diff < minDiff) {
      minDiff = diff;
      best = t;
    }
  }
  return best ? String(best.id) : "1";
}

// Chuẩn hóa nhãn Loại kho (giữ tên chuẩn cho pricing config và hiển thị song ngữ)
function getCanonicalCategoryName(unit) {
  if (!unit) return "Kho hàng khô";
  const rawCat = String(unit.storageCategory || unit.categoryName || unit.unitTypeName || "").trim();
  if (!rawCat) return "Kho hàng khô";
  const lower = rawCat.toLowerCase();
  if (lower.includes("climate") || lower.includes("mát") || lower.includes("điều hòa")) return "Kho mát điều hòa";
  if (lower.includes("seafood") || lower.includes("cold") || lower.includes("lạnh") || lower.includes("thủy hải sản")) return "Kho lạnh / Thủy hải sản";
  if (lower.includes("warm") || lower.includes("heat") || lower.includes("sưởi")) return "Kho sưởi ấm";
  if (lower.includes("chemical") || lower.includes("hóa chất")) return "Kho hóa chất";
  if (lower.includes("dry") || lower.includes("khô")) return "Kho hàng khô";
  if (lower.includes("locker") || lower.includes("tủ")) return "Tủ đồ cá nhân (Locker)";
  return rawCat;
}

function getDisplayCategoryName(unit, isVi = true) {
  const canonical = getCanonicalCategoryName(unit);
  if (isVi) return canonical;
  const lower = canonical.toLowerCase();
  if (lower.includes("mát") || lower.includes("điều hòa") || lower.includes("climate")) return "Climate-Controlled";
  if (lower.includes("lạnh") || lower.includes("thủy hải sản") || lower.includes("cold") || lower.includes("seafood")) return "Cold / Seafood Storage";
  if (lower.includes("sưởi") || lower.includes("warm") || lower.includes("heat")) return "Heated Storage";
  if (lower.includes("hóa chất") || lower.includes("chemical")) return "Chemical Storage";
  if (lower.includes("khô") || lower.includes("dry")) return "Dry Storage";
  if (lower.includes("locker") || lower.includes("tủ")) return "Smart Locker";
  return canonical;
}

function formatMapStatusLabel(status, isVi = true) {
  const key = String(status || "").toLowerCase().trim();
  if (isVi) {
    if (key === "available") return "trống";
    if (key === "occupied") return "đang thuê";
    if (key === "reserved") return "đã đặt";
    if (key === "pending_inspection") return "nghiệm thu";
    if (key === "out_of_service") return "tạm ngưng";
    if (key === "maintenance") return "bảo trì";
    if (key === "cleaning") return "vệ sinh";
    return STATUS_VI_MAP[key] || key;
  }
  if (key === "pending_inspection") return "pending";
  if (key === "out_of_service") return "out of svc";
  if (key === "maintenance") return "maint.";
  return STATUS_EN_MAP[key]?.toLowerCase() || key;
}

function mapStatusStyle(status) {
  const key = String(status || "").toLowerCase();
  if (key === "available") return "border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300";
  if (key === "occupied") return "border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300";
  if (key === "reserved") return "border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300";
  return "border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300";
}

function getSlotCoords(row, col) {
  return {
    x: FLOOR_PLAN_GRID.ORIGIN_X + col * FLOOR_PLAN_GRID.STEP_X,
    y: FLOOR_PLAN_GRID.ORIGIN_Y + row * FLOOR_PLAN_GRID.STEP_Y,
  };
}

function buildZoneSlotMap(zoneUnits) {
  const slotMap = new Map();
  const unplaced = [];
  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

  for (const unit of zoneUnits) {
    const ux = Number(unit.x) || 0;
    const uy = Number(unit.y) || 0;
    const col = Math.round((ux - FLOOR_PLAN_GRID.ORIGIN_X) / FLOOR_PLAN_GRID.STEP_X);
    const row = Math.round((uy - FLOOR_PLAN_GRID.ORIGIN_Y) / FLOOR_PLAN_GRID.STEP_Y);
    const key = `${row}-${col}`;

    if (
      col >= 0 &&
      col < FLOOR_PLAN_GRID.COLS &&
      row >= 0 &&
      row < FLOOR_PLAN_GRID.ROWS &&
      !slotMap.has(key)
    ) {
      slotMap.set(key, unit);
    } else {
      unplaced.push({
        unit,
        targetRow: clamp(row, 0, FLOOR_PLAN_GRID.ROWS - 1),
        targetCol: clamp(col, 0, FLOOR_PLAN_GRID.COLS - 1),
      });
    }
  }

  for (const item of unplaced) {
    let bestKey = null;
    let bestDist = Infinity;
    for (let r = 0; r < FLOOR_PLAN_GRID.ROWS; r += 1) {
      for (let c = 0; c < FLOOR_PLAN_GRID.COLS; c += 1) {
        const key = `${r}-${c}`;
        if (slotMap.has(key)) continue;
        const dist = Math.abs(r - item.targetRow) + Math.abs(c - item.targetCol);
        if (dist < bestDist) {
          bestDist = dist;
          bestKey = key;
        }
      }
    }
    if (bestKey) slotMap.set(bestKey, item.unit);
  }

  return slotMap;
}

function getNextUnitCode(existingUnits, zone = "A", floor = "1", offset = 0) {
  const z = (zone || "A").trim().toUpperCase();
  const f = (floor || "1").trim();
  const pattern = new RegExp(`^${z}-?${f}(\\d+)$`, "i");
  let maxSeq = 0;
  for (const u of existingUnits || []) {
    const code = (u.unitCode || "").trim();
    const match = code.match(pattern);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxSeq) {
        maxSeq = num;
      }
    }
  }

  const nextSeq = maxSeq > 0 ? maxSeq + 1 + offset : 1 + offset;
  const padded = nextSeq < 10 ? `0${nextSeq}` : `${nextSeq}`;
  return `${z}-${f}${padded}`;
}

function parseNotesAndImage(rawNotes, fallbackImageUrl = "") {
  if (!rawNotes) return { notes: "", imageUrl: fallbackImageUrl || "" };
  const match = rawNotes.match(/\[IMG:([^\]]+)\]/);
  if (match) {
    return {
      imageUrl: match[1].trim(),
      notes: rawNotes.replace(/\[IMG:[^\]]+\]\s*/, "").trim(),
    };
  }
  return { notes: rawNotes, imageUrl: fallbackImageUrl || "" };
}

export default function ManagerUnits() {
  const { t, translateStatus, lang } = useLanguage();
  const isVi = lang === "vi";
  const label = (vi, en) => (isVi ? vi : en);
  const unitStatusOptions = useMemo(() => getUnitStatusOptions(isVi), [isVi]);
  const { facilityId, loading: facilityLoading } = useManagerFacility();
  const [tab, setTab] = useState("units");

  // --- Units tab state ---
  const [units, setUnits] = useState([]);
  const [unitTypes, setUnitTypes] = useState([]);
  const [loadingUnits, setLoadingUnits] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [showUnitForm, setShowUnitForm] = useState(false);
  const [pricingConfig, setPricingConfig] = useState({ pricePerSquareMeter: 100, categories: DEFAULT_SYSTEM_CATEGORIES });
  useEffect(() => {
    apiClient
      .get("/v1/pricing-config")
      .then((res) => {
        const d = res?.data ?? res;
        if (d && Array.isArray(d.categories) && d.categories.length > 0) {
          setPricingConfig({
            pricePerSquareMeter: Number(d.pricePerSquareMeter ?? 100),
            categories: d.categories,
          });
        }
      })
      .catch(() => {});
  }, []);

  const [unitForm, setUnitForm] = useState(emptyUnitForm);
  const [categoryError, setCategoryError] = useState("");
  const [editingUnitId, setEditingUnitId] = useState(null);
  const [editingUnitOriginalStatus, setEditingUnitOriginalStatus] = useState(null);
  const [savingUnit, setSavingUnit] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // --- Map layout tab state ---
  const [layout, setLayout] = useState(null);
  const [loadingLayout, setLoadingLayout] = useState(true);
  const [savingLayout, setSavingLayout] = useState(false);
  const [hasUnsavedLayout, setHasUnsavedLayout] = useState(false);
  const [selectedMapUnitId, setSelectedMapUnitId] = useState(null);
  const [activeDropZone, setActiveDropZone] = useState(null);
  const [hoveredSlot, setHoveredSlot] = useState(null);
  const [pendingDrop, setPendingDrop] = useState(null);
  const [isDeletingUnit, setIsDeletingUnit] = useState(false);

  const isEditingOccupancyLocked = Boolean(
    editingUnitId && isSystemManagedUnitStatus(editingUnitOriginalStatus)
  );

  // Lock background page & Lenis scroll while Create/Edit Unit modal is open
  useEffect(() => {
    if (!showUnitForm) return undefined;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [showUnitForm]);

  useEffect(() => {
    if (!showUnitForm) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !savingUnit && !uploadingImage) {
        setShowUnitForm(false);
        setPendingDrop(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showUnitForm, savingUnit, uploadingImage]);

  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const fileInputRef = useRef(null);
  const searchMountedRef = useRef(false);

  useEffect(() => {
    facilityService.getUnitTypes().then(setUnitTypes).catch(() => setUnitTypes([]));
  }, []);

  async function loadUnits() {
    if (!facilityId) {
      if (!facilityLoading) setLoadingUnits(false);
      return;
    }
    setLoadingUnits(true);
    setError("");
    try {
      const page = await managerService.getUnits(facilityId, {
        status: statusFilter || undefined,
        search: search || undefined,
        pageSize: PAGINATION.MAX_PAGE_SIZE,
      });
      setUnits(page?.items ?? []);
    } catch (err) {
      setError(err?.message || (isVi ? "Không thể tải danh sách ô kho." : "Unable to load storage units."));
    } finally {
      setLoadingUnits(false);
    }
  }

  async function loadLayout() {
    if (!facilityId) {
      if (!facilityLoading) setLoadingLayout(false);
      return;
    }
    setLoadingLayout(true);
    setError("");
    try {
      setLayout(await managerService.getMapLayout(facilityId));
      setHasUnsavedLayout(false);
    } catch (err) {
      setError(err?.message || (isVi ? "Không thể tải sơ đồ mặt bằng." : "Unable to load floor plan."));
    } finally {
      setLoadingLayout(false);
    }
  }

  function handleTabChange(nextTab) {
    if (nextTab === tab) return;
    if (tab === "layout" && hasUnsavedLayout) {
      const ok = window.confirm(
        isVi
          ? "Sơ đồ mặt bằng có thay đổi chưa lưu. Bạn có chắc muốn chuyển tab và hủy thay đổi chưa lưu không?"
          : "You have unsaved floor plan changes. Switch tabs and discard unsaved changes?"
      );
      if (!ok) return;
      loadLayout();
    }
    setTab(nextTab);
  }

  useEffect(() => {
    if (!facilityLoading && !facilityId) setLoadingUnits(false);
    else if (facilityId) loadUnits();
  }, [facilityId, statusFilter, facilityLoading]);

  useEffect(() => {
    if (!searchMountedRef.current) {
      searchMountedRef.current = true;
      return undefined;
    }
    if (!facilityId) return undefined;
    const timer = setTimeout(() => {
      loadUnits();
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!facilityLoading && !facilityId) setLoadingLayout(false);
    else if (facilityId) loadLayout();
  }, [facilityId, facilityLoading]);

  async function handleQuickStatusChange(unit, nextStatus) {
    if (unit.physicalStatus === nextStatus) return;

    if (isSystemManagedUnitStatus(unit.physicalStatus)) {
      setError(
        isVi
          ? `Ô kho ${unit.unitCode} đang có khách thuê hoặc đã đặt trước, không thể đổi trạng thái trực tiếp.`
          : `Unit ${unit.unitCode} is occupied or reserved and cannot have its status changed manually.`
      );
      return;
    }

    const allowed = getAllowedManagerStatuses(unit.physicalStatus, false);
    if (!allowed.has(nextStatus)) {
      setError(
        isVi
          ? `Không thể chuyển ô kho ${unit.unitCode} sang trạng thái "${STATUS_VI_MAP[nextStatus] || nextStatus}".`
          : `Cannot transition unit ${unit.unitCode} to "${STATUS_EN_MAP[nextStatus] || nextStatus}".`
      );
      return;
    }

    const prevStatus = unit.physicalStatus;
    const prevListed = unit.isListed;
    const nextIsListed = requiresUnlistedUnitStatus(nextStatus) ? false : unit.isListed;

    setError("");
    setUnits((prev) =>
      prev.map((u) =>
        u.id === unit.id ? { ...u, physicalStatus: nextStatus, isListed: nextIsListed } : u
      )
    );
    setLayout((prev) =>
      prev
        ? {
            ...prev,
            unitPositions: (prev.unitPositions || []).map((p) =>
              p.unitId === unit.id ? { ...p, physicalStatus: nextStatus } : p
            ),
          }
        : prev
    );

    try {
      await managerService.updateUnit(unit.id, {
        physicalStatus: nextStatus,
        isListed: nextIsListed,
      });
      const statusName = isVi ? (STATUS_VI_MAP[nextStatus] || nextStatus) : (STATUS_EN_MAP[nextStatus] || nextStatus);
      setNotice(
        isVi
          ? `Đã đổi trạng thái kho ${unit.unitCode} sang ${statusName}${nextIsListed !== prevListed ? " (đã tự động ẩn niêm yết)" : ""}.`
          : `Changed status of unit ${unit.unitCode} to ${statusName}${nextIsListed !== prevListed ? " (automatically unlisted)" : ""}.`
      );
      setTimeout(() => setNotice(""), 3500);
    } catch (err) {
      setUnits((prev) =>
        prev.map((u) =>
          u.id === unit.id ? { ...u, physicalStatus: prevStatus, isListed: prevListed } : u
        )
      );
      setLayout((prev) =>
        prev
          ? {
              ...prev,
              unitPositions: (prev.unitPositions || []).map((p) =>
                p.unitId === unit.id ? { ...p, physicalStatus: prevStatus } : p
              ),
            }
          : prev
      );
      setError(
        err?.message ||
          (isVi ? "Không thể cập nhật trạng thái ô kho." : "Unable to update unit status.")
      );
    }
  }

  async function handleToggleListed(unit) {
    const nextVal = !unit.isListed;
    if (nextVal && requiresUnlistedUnitStatus(unit.physicalStatus)) {
      setError(
        isVi
          ? `Ô kho ${unit.unitCode} đang ở trạng thái Bảo trì / Tạm ngưng nên không thể bật hiển thị cho khách thuê.`
          : `Unit ${unit.unitCode} is in maintenance or out of service and cannot be listed for rent.`
      );
      return;
    }

    setError("");
    setUnits((prev) =>
      prev.map((u) => (u.id === unit.id ? { ...u, isListed: nextVal } : u))
    );
    try {
      await managerService.updateUnit(unit.id, {
        isListed: nextVal,
      });
      setNotice(
        isVi
          ? `Kho ${unit.unitCode} hiện đã ${nextVal ? "Hiển thị cho khách thuê" : "Ẩn"}.`
          : `Unit ${unit.unitCode} is now ${nextVal ? "Listed for rent" : "Hidden"}.`
      );
      setTimeout(() => setNotice(""), 3500);
    } catch (err) {
      setUnits((prev) =>
        prev.map((u) => (u.id === unit.id ? { ...u, isListed: !nextVal } : u))
      );
      setError(
        err?.message ||
          (isVi ? "Không thể cập nhật niêm yết." : "Unable to update unit listing status.")
      );
    }
  }

  function openEditUnit(unit) {
    setEditingUnitId(unit.id);
    setEditingUnitOriginalStatus(unit.physicalStatus || "available");
    setPendingDrop(null);
    const { notes, imageUrl } = parseNotesAndImage(unit.notes, unit.imageUrl);
    const cat = getCanonicalCategoryName(unit);
    const len = Number(unit.customLengthM ?? unit.lengthM) || 2;
    const wid = Number(unit.customWidthM ?? unit.widthM) || 1.5;
    const hei = Number(unit.customHeightM ?? unit.heightM) || 2.5;
    const area = Number(unit.customAreaM2 ?? unit.areaM2) || (len * wid);
    const matchedTypeId = unit.unitTypeId ? String(unit.unitTypeId) : findBestUnitTypeId(unitTypes, cat, area);

    setUnitForm({
      unitCode: unit.unitCode || "",
      unitTypeId: matchedTypeId,
      categoryName: cat,
      lengthM: len,
      widthM: wid,
      heightM: hei,
      areaId: unit.areaId ? String(unit.areaId) : "",
      floorLabel: unit.floorLabel || "1",
      zoneLabel: unit.zoneLabel || "A",
      physicalStatus: unit.physicalStatus || "available",
      isListed: unit.isListed !== false,
      notes,
      imageUrl,
    });
    setCategoryError("");
    setModalError("");
    setShowUnitForm(true);
  }

  async function submitUnit(event) {
    event.preventDefault();
    setModalError("");

    const trimmedNotes = (unitForm.notes ?? "").trim();
    const trimmedImageUrl = (unitForm.imageUrl ?? "").trim();

    if (trimmedNotes.length > STORAGE_UNIT_POLICY.MAX_NOTES_LENGTH) {
      setModalError(
        isVi
          ? `Ghi chú không được vượt quá ${STORAGE_UNIT_POLICY.MAX_NOTES_LENGTH} ký tự.`
          : `Notes cannot exceed ${STORAGE_UNIT_POLICY.MAX_NOTES_LENGTH} characters.`
      );
      return;
    }

    if (!isValidUnitImageUrl(trimmedImageUrl)) {
      setModalError(
        isVi
          ? "Đường dẫn ảnh không hợp lệ (chỉ hỗ trợ link http(s):// hoặc tải ảnh qua nút Tải ảnh, tối đa 1000 ký tự)."
          : "Invalid image URL (use http(s):// or the Upload button, max 1000 chars)."
      );
      return;
    }

    // When unit is occupied / reserved, only non-structural metadata can be updated
    if (isEditingOccupancyLocked) {
      setSavingUnit(true);
      try {
        await managerService.updateUnit(editingUnitId, {
          isListed: Boolean(unitForm.isListed),
          notes: trimmedNotes,
          imageUrl: trimmedImageUrl,
        });
        setNotice(
          isVi
            ? `Đã cập nhật ghi chú / hình ảnh cho ô kho ${unitForm.unitCode}.`
            : `Updated notes / image for storage unit ${unitForm.unitCode}.`
        );
        setShowUnitForm(false);
        setPendingDrop(null);
        await loadUnits();
        await loadLayout();
        setTimeout(() => setNotice(""), 4000);
      } catch (err) {
        setModalError(
          err?.message ||
            (isVi ? "Không thể lưu thông tin ô kho." : "Unable to save storage unit.")
        );
      } finally {
        setSavingUnit(false);
      }
      return;
    }

    const normalizedCode = (unitForm.unitCode || "").trim().toUpperCase();
    if (!isValidUnitCodeFormat(normalizedCode)) {
      setModalError(
        isVi
          ? "Mã kho chỉ được chứa chữ cái, chữ số, dấu '-' hoặc '_', không chứa khoảng trắng (tối đa 50 ký tự)."
          : "Unit code may only contain letters, digits, '-' or '_' with no spaces (max 50 chars)."
      );
      return;
    }

    const existingUnitWithCode = [...units, ...(layout?.unitPositions || [])].find((u) => {
      const uid = u.id ?? u.unitId;
      if (editingUnitId && Number(uid) === Number(editingUnitId)) return false;
      return String(u.unitCode || "").trim().toUpperCase() === normalizedCode;
    });
    if (existingUnitWithCode) {
      setModalError(
        isVi
          ? `Mã kho "${normalizedCode}" đã tồn tại tại cơ sở này. Vui lòng nhập mã khác.`
          : `Unit code "${normalizedCode}" already exists at this facility. Please use a different code.`
      );
      return;
    }

    const trimmedCat = (unitForm.categoryName || "").trim();
    if (!trimmedCat) {
      setCategoryError(
        isVi
          ? "Vui lòng chọn hoặc nhập tên loại kho."
          : "Please select or enter a storage category name."
      );
      return;
    }
    const catAnalysis = analyzeStorageCategory(trimmedCat, pricingConfig.categories || []);
    if (!catAnalysis.valid) {
      setCategoryError(
        isVi
          ? "Loại kho không hợp lệ. Vui lòng nhập đúng loại kho lưu trữ (VD: Kho hàng khô, Kho lạnh, Kho hóa chất...)."
          : "Invalid storage category. Please enter a valid storage type (e.g. Dry storage, Cold storage, Chemical storage...)."
      );
      return;
    }
    setCategoryError("");

    const len = Number(unitForm.lengthM);
    const wid = Number(unitForm.widthM);
    const hei = Number(unitForm.heightM);
    if (
      !Number.isFinite(len) ||
      len < STORAGE_UNIT_POLICY.MIN_DIMENSION_M ||
      len > STORAGE_UNIT_POLICY.MAX_DIMENSION_M ||
      !Number.isFinite(wid) ||
      wid < STORAGE_UNIT_POLICY.MIN_DIMENSION_M ||
      wid > STORAGE_UNIT_POLICY.MAX_DIMENSION_M ||
      !Number.isFinite(hei) ||
      hei < STORAGE_UNIT_POLICY.MIN_HEIGHT_M ||
      hei > STORAGE_UNIT_POLICY.MAX_HEIGHT_M
    ) {
      setModalError(
        isVi
          ? `Kích thước không hợp lệ: Dài/Rộng từ ${STORAGE_UNIT_POLICY.MIN_DIMENSION_M}m đến ${STORAGE_UNIT_POLICY.MAX_DIMENSION_M}m; Chiều cao từ ${STORAGE_UNIT_POLICY.MIN_HEIGHT_M}m đến ${STORAGE_UNIT_POLICY.MAX_HEIGHT_M}m.`
          : `Invalid dimensions: Length/Width must be ${STORAGE_UNIT_POLICY.MIN_DIMENSION_M}m–${STORAGE_UNIT_POLICY.MAX_DIMENSION_M}m; Height must be ${STORAGE_UNIT_POLICY.MIN_HEIGHT_M}m–${STORAGE_UNIT_POLICY.MAX_HEIGHT_M}m.`
      );
      return;
    }

    const normalizedStatus =
      unitForm.physicalStatus === "under_inspection"
        ? "pending_inspection"
        : unitForm.physicalStatus;

    const allowedStatuses = getAllowedManagerStatuses(
      editingUnitId ? editingUnitOriginalStatus : "available",
      !editingUnitId
    );
    if (!allowedStatuses.has(normalizedStatus)) {
      setModalError(
        isVi
          ? "Trạng thái đã chọn không hợp lệ cho thao tác này."
          : "Selected status is not allowed for this operation."
      );
      return;
    }

    const effectiveIsListed = requiresUnlistedUnitStatus(normalizedStatus)
      ? false
      : Boolean(unitForm.isListed);

    setSavingUnit(true);
    try {
      const areaM2 = Number((len * wid).toFixed(2));
      const chosenCat = trimmedCat || "Kho hàng khô";
      const matchedCat = (pricingConfig.categories || []).find(
        (c) => c.name?.toLowerCase() === chosenCat.toLowerCase()
      );
      const surcharge = Number(matchedCat?.surchargeAmount ?? 0);
      const basePerSqm = Number(pricingConfig.pricePerSquareMeter ?? 100);
      const customMonthlyRate = areaM2 * basePerSqm + surcharge;
      const matchedTypeId = findBestUnitTypeId(unitTypes, chosenCat, areaM2);

      const basePayload = {
        unitTypeId: Number(matchedTypeId) || (unitTypes[0]?.id ? Number(unitTypes[0].id) : 1),
        areaId: unitForm.areaId ? Number(unitForm.areaId) : undefined,
        floorLabel: (unitForm.floorLabel || "1").trim(),
        zoneLabel: (unitForm.zoneLabel || "A").trim(),
        physicalStatus: normalizedStatus,
        isListed: effectiveIsListed,
        notes: trimmedNotes,
        imageUrl: trimmedImageUrl,
      };

      const customDimensions = {
        categoryName: chosenCat,
        storageCategory: chosenCat,
        lengthM: len,
        widthM: wid,
        heightM: hei,
        customLengthM: len,
        customWidthM: wid,
        customHeightM: hei,
        customAreaM2: areaM2,
        customMonthlyRate,
      };
      let createdUnitId = null;
      if (editingUnitId) {
        await managerService.updateUnit(editingUnitId, {
          ...basePayload,
          ...customDimensions,
          unitCode: normalizedCode,
        });
        setNotice(
          isVi
            ? `Đã cập nhật ô kho ${normalizedCode} thành công.`
            : `Successfully updated storage unit ${normalizedCode}.`
        );
      } else {
        const created = await managerService.createUnit(facilityId, {
          ...basePayload,
          ...customDimensions,
          unitCode: normalizedCode,
        });

        createdUnitId = created?.id;
        if (!createdUnitId) {
          throw new Error(
            isVi
              ? "Không thể lấy mã định danh ô kho sau khi tạo."
              : "Unable to retrieve unit ID after creation."
          );
        }

        const width = pendingDrop?.width || STORAGE_UNIT_POLICY.DEFAULT_MAP_SLOT_WIDTH;
        const height = pendingDrop?.height || STORAGE_UNIT_POLICY.DEFAULT_MAP_SLOT_HEIGHT;
        const targetAreaId = pendingDrop?.area?.areaId || (basePayload.areaId ? Number(basePayload.areaId) : undefined);

        if (targetAreaId) {
          const newPos = {
            unitId: Number(createdUnitId),
            areaId: Number(targetAreaId),
            x: Math.round(Number(pendingDrop?.unitX ?? 10)),
            y: Math.round(Number(pendingDrop?.unitY ?? 10)),
            width,
            height,
            rotationDegrees: 0,
            metadata: "{}",
          };

          await managerService.updateMapLayout(facilityId, {
            positions: [newPos],
          });
        }

        setSelectedMapUnitId(createdUnitId);
        setNotice(
          isVi
            ? `Đã thêm ô kho mới [${normalizedCode}] vào mặt bằng thành công.`
            : `Successfully added new unit [${normalizedCode}] to floor plan.`
        );
      }

      setShowUnitForm(false);
      setPendingDrop(null);
      await loadUnits();
      await loadLayout();
      if (createdUnitId) {
        setSelectedMapUnitId(createdUnitId);
      }
      setTimeout(() => setNotice(""), 4000);
    } catch (err) {
      setModalError(
        err?.message ||
          (isVi ? "Không thể lưu thông tin ô kho." : "Unable to save storage unit.")
      );
    } finally {
      setSavingUnit(false);
    }
  }

  async function handleImageFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type?.startsWith("image/")) {
      setModalError(
        isVi
          ? "Chỉ chấp nhận tệp hình ảnh (JPG, PNG, WEBP, GIF)."
          : "Only image files (JPG, PNG, WEBP, GIF) are allowed."
      );
      return;
    }

    if (file.size > STORAGE_UNIT_POLICY.MAX_IMAGE_UPLOAD_BYTES) {
      setModalError(
        isVi
          ? "Ảnh vượt quá dung lượng tối đa 10MB. Vui lòng chọn ảnh nhỏ hơn."
          : "Image exceeds the 10MB maximum size limit."
      );
      return;
    }

    setUploadingImage(true);
    setModalError("");
    try {
      const uploaded = await mediaService.uploadImage(file);
      if (uploaded?.url) {
        setUnitForm((prev) => ({ ...prev, imageUrl: uploaded.url }));
      }
    } catch (err) {
      setModalError(
        err?.message ||
          (isVi ? "Không thể tải ảnh lên máy chủ." : "Failed to upload image to server.")
      );
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleDeleteUnit(unitId) {
    if (!unitId) return;
    const unitObj = units.find((u) => u.id === unitId) || (layout?.unitPositions || []).find((p) => p.unitId === unitId);
    const unitCode = unitObj?.unitCode || `ID #${unitId}`;

    const confirmMsg = isVi
      ? `Bạn có chắc chắn muốn xóa kho "${unitCode}" khỏi hệ thống không?`
      : `Are you sure you want to delete unit "${unitCode}" from the system?`;

    if (!window.confirm(confirmMsg)) {
      return;
    }
    setIsDeletingUnit(true);
    try {
      await managerService.deleteUnit(unitId);
      setNotice(
        isVi
          ? `Đã xóa kho ${unitCode} thành công.`
          : `Successfully deleted unit ${unitCode}.`
      );
      setTimeout(() => setNotice(""), 3500);

      if (selectedMapUnitId === unitId) {
        setSelectedMapUnitId(null);
      }
      setUnits((prev) => prev.filter((u) => u.id !== unitId));
      setLayout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          unitPositions: (prev.unitPositions || []).filter((pos) => pos.unitId !== unitId),
        };
      });
    } catch (err) {
      setError(
        err?.message ||
          (isVi
            ? "Không thể xóa ô kho. Vui lòng kiểm tra ràng buộc hợp đồng."
            : "Unable to delete unit. Please check active contract constraints.")
      );
    } finally {
      setIsDeletingUnit(false);
    }
  }

  async function saveLayout() {
    if (!layout) return;
    setSavingLayout(true);
    setError("");
    try {
      const payload = {
        positions: (layout.unitPositions || []).map((pos) => {
          const matchedUnit = units.find((u) => u.id === pos.unitId);
          const effectiveAreaId = pos.areaId
            ? Number(pos.areaId)
            : (matchedUnit?.areaId ? Number(matchedUnit.areaId) : undefined);
          return {
            unitId: Number(pos.unitId),
            areaId: effectiveAreaId,
            x: Math.round(Number(pos.x) || 0),
            y: Math.round(Number(pos.y) || 0),
            width: Number(pos.width) > 0 ? Number(pos.width) : STORAGE_UNIT_POLICY.DEFAULT_MAP_SLOT_WIDTH,
            height: Number(pos.height) > 0 ? Number(pos.height) : STORAGE_UNIT_POLICY.DEFAULT_MAP_SLOT_HEIGHT,
            rotationDegrees: Number(pos.rotationDegrees) || 0,
            metadata: pos.metadata || "{}",
          };
        }),
      };

      await managerService.updateMapLayout(facilityId, payload);
      setHasUnsavedLayout(false);
      setNotice(
        isVi ? "Đã lưu sơ đồ mặt bằng thành công." : "Floor plan saved successfully."
      );
      setTimeout(() => setNotice(""), 3500);
      await Promise.all([loadLayout(), loadUnits()]);
    } catch (err) {
      setError(
        err?.message || (isVi ? "Không thể lưu mặt bằng." : "Unable to save floor plan.")
      );
    } finally {
      setSavingLayout(false);
    }
  }

  function openCreateUnitModal(area, unitX, unitY) {
    const zoneCode = (area.code || "").toUpperCase();
    const match = zoneCode.match(/^F(\d+)-Z([A-Z])/i);
    let zoneLabel = match ? match[2].toUpperCase() : "A";
    let floorLabel = match ? match[1] : "1";
    if (!match) {
      if (zoneCode === "F1-ZA") { zoneLabel = "A"; floorLabel = "1"; }
      else if (zoneCode === "F1-ZB") { zoneLabel = "B"; floorLabel = "1"; }
      else if (zoneCode === "F2-ZA") { zoneLabel = "A"; floorLabel = "2"; }
      else if (area.name?.includes("B")) { zoneLabel = "B"; }
    }

    const allKnownUnits = [...units, ...(layout?.unitPositions || [])];
    const nextCode = getNextUnitCode(allKnownUnits, zoneLabel, floorLabel, 0);
    const initialCategory = "Kho hàng khô";
    const initialLen = 2;
    const initialWid = 1.5;
    const initialArea = initialLen * initialWid;
    const matchedTypeId = findBestUnitTypeId(unitTypes, initialCategory, initialArea);

    setPendingDrop({
      area,
      unitX,
      unitY,
      width: STORAGE_UNIT_POLICY.DEFAULT_MAP_SLOT_WIDTH,
      height: STORAGE_UNIT_POLICY.DEFAULT_MAP_SLOT_HEIGHT,
    });

    setEditingUnitId(null);
    setEditingUnitOriginalStatus(null);
    setUnitForm({
      ...emptyUnitForm,
      unitCode: nextCode,
      unitTypeId: matchedTypeId,
      areaId: area.areaId ? String(area.areaId) : "",
      floorLabel,
      zoneLabel,
      categoryName: initialCategory,
      lengthM: initialLen,
      widthM: initialWid,
      heightM: 2.5,
    });
    setCategoryError("");
    setModalError("");
    setShowUnitForm(true);
  }

  // Handle Drop on a specific grid slot
  function handleDropOnSlot(e, area, row, col) {
    e.preventDefault();
    e.stopPropagation();
    setActiveDropZone(null);
    setHoveredSlot(null);

    const rawData = e.dataTransfer.getData("application/json");
    if (!rawData) return;
    let data;
    try { data = JSON.parse(rawData); } catch { return; }

    const { x: unitX, y: unitY } = getSlotCoords(row, col);

    if (data.type === "move-unit") {
      const unitId = data.unitId;
      const currentPositions = layout?.unitPositions || [];
      const movingPos = currentPositions.find((p) => p.unitId === unitId);
      const unitRecord = units.find((u) => u.id === unitId);
      const effectiveStatus = unitRecord?.physicalStatus || movingPos?.physicalStatus;
      const targetAreaId = area.areaId || movingPos?.areaId;

      if (
        isSystemManagedUnitStatus(effectiveStatus) &&
        movingPos?.areaId &&
        targetAreaId &&
        Number(movingPos.areaId) !== Number(targetAreaId)
      ) {
        setError(
          isVi
            ? `Không thể di chuyển ô kho ${movingPos.unitCode || ""} sang khu vực/tầng khác khi kho đang có khách thuê hoặc đã đặt trước.`
            : `Cannot move occupied/reserved unit ${movingPos.unitCode || ""} to another zone or floor.`
        );
        return;
      }

      const candidateRect = {
        x: unitX,
        y: unitY,
        width: Number(movingPos?.width) > 0 ? Number(movingPos.width) : STORAGE_UNIT_POLICY.DEFAULT_MAP_SLOT_WIDTH,
        height: Number(movingPos?.height) > 0 ? Number(movingPos.height) : STORAGE_UNIT_POLICY.DEFAULT_MAP_SLOT_HEIGHT,
      };
      const collidingPos = currentPositions.find(
        (other) =>
          other.unitId !== unitId &&
          Number(other.areaId) === Number(targetAreaId) &&
          doMapRectanglesOverlap(candidateRect, other)
      );
      if (collidingPos) {
        setError(
          isVi
            ? `Vị trí này bị chồng đè với ô kho ${collidingPos.unitCode}. Vui lòng chọn ô lưới trống khác.`
            : `This slot overlaps with unit ${collidingPos.unitCode}. Please pick an empty slot.`
        );
        return;
      }

      setError("");
      setLayout((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          unitPositions: (prev.unitPositions || []).map((pos) =>
            pos.unitId === unitId
              ? { ...pos, x: unitX, y: unitY, areaId: targetAreaId }
              : pos
          ),
        };
      });
      setHasUnsavedLayout(true);
      setSelectedMapUnitId(unitId);
      setNotice(
        isVi
          ? "Đã di chuyển vị trí kho vào ô lưới. Nhấn 'Lưu mặt bằng' để lưu lại."
          : "Moved unit to grid slot. Click 'Save Floor Plan' to save."
      );
      setTimeout(() => setNotice(""), 3500);
      return;
    }

    if (data.type === "new-unit") {
      openCreateUnitModal(area, unitX, unitY);
    }
  }

  const mapPositions = layout?.unitPositions || [];

  const zoneAreas = useMemo(() => {
    return Array.isArray(layout?.areas) ? layout.areas : [];
  }, [layout]);

  const selectedUnit = useMemo(() => {
    if (!selectedMapUnitId) return null;
    return mapPositions.find((pos) => pos.unitId === selectedMapUnitId) || null;
  }, [mapPositions, selectedMapUnitId]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-100">{t("manager.units", "Quản lý ô kho & Mặt bằng")}</h1>
        <div className="flex items-center bg-[#F4F5F8] dark:bg-[#18181B] p-1 rounded-md gap-1 border border-[#D4D7DF] dark:border-zinc-800">
          <button
            type="button"
            onClick={() => handleTabChange("units")}
            className={`rounded-sm px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              tab === "units"
                ? "bg-[#18181B] dark:bg-[#2563EB] text-white"
                : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100"
            }`}
          >
            {t("manager.unit_list", "Danh sách ô kho")}
          </button>
          <button
            type="button"
            onClick={() => handleTabChange("layout")}
            className={`rounded-sm px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              tab === "layout"
                ? "bg-[#18181B] dark:bg-[#2563EB] text-white"
                : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100"
            }`}
          >
            {t("manager.floor_plan", "Bản đồ mặt bằng")}
            {hasUnsavedLayout ? " •" : ""}
          </button>
        </div>
      </div>

      {notice && (
        <p role="status" className="mt-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs font-semibold text-rose-800 dark:text-rose-200">
          {error}
        </p>
      )}

      {/* TAB 1: UNITS LIST */}
      {tab === "units" && (
        <div className="mt-4 overflow-hidden rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5">
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    loadUnits();
                  }
                }}
                onBlur={loadUnits}
                placeholder={isVi ? "Tìm mã kho..." : "Search unit code..."}
                className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6]"
              />
              <SelectDropdown
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-48"
              >
                <option value="">{t("manager.all_statuses", isVi ? "Tất cả trạng thái" : "All Statuses")}</option>
                {STATUS_OPTIONS.map(([value]) => (
                  <option key={value} value={value}>
                    {isVi ? (STATUS_VI_MAP[value] || value) : (STATUS_EN_MAP[value] || value)}
                  </option>
                ))}
              </SelectDropdown>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <th className="px-3.5 py-2.5 w-[11%]">{t("common.unit", isVi ? "Mã kho" : "Unit")}</th>
                  <th className="px-3.5 py-2.5 w-[14%]">{t("table.type", isVi ? "Loại kho" : "Type")}</th>
                  <th className="px-3.5 py-2.5 w-[15%]">{t("table.size", isVi ? "Kích thước" : "Size")}</th>
                  <th className="px-3.5 py-2.5 w-[14%] text-right font-bold text-[#2563EB] dark:text-[#3B82F6]">
                    {isVi ? "Giá thuê / tháng" : "Monthly Rate"}
                  </th>
                  <th className="px-3.5 py-2.5 w-[13%]">{t("table.zone", isVi ? "Khu vực / Tầng" : "Zone / Floor")}</th>
                  <th className="px-3.5 py-2.5 w-[15%]">{t("common.status", isVi ? "Trạng thái" : "Status")}</th>
                  <th className="px-3.5 py-2.5 w-[10%]">{isVi ? "Hiển thị" : "Listed"}</th>
                  <th className="px-3.5 py-2.5 w-[12%] text-right">{t("manager.actions", isVi ? "Thao tác" : "Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                {loadingUnits ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-zinc-400 dark:text-zinc-500">
                      {t("manager.loading_units", isVi ? "Đang tải danh sách ô kho..." : "Loading storage units...")}
                    </td>
                  </tr>
                ) : units.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-zinc-400 dark:text-zinc-500">
                      {t("manager.no_units_found", isVi ? "Không tìm thấy ô kho nào." : "No storage units found.")}
                    </td>
                  </tr>
                ) : (
                  units.map((unit) => {
                    const canonicalCategory = getCanonicalCategoryName(unit);
                    const displayCategory = getDisplayCategoryName(unit, isVi);
                    const len = Number(unit.customLengthM ?? unit.lengthM ?? 2);
                    const wid = Number(unit.customWidthM ?? unit.widthM ?? 1.5);
                    const area = Number(unit.customAreaM2 ?? unit.areaM2 ?? (len * wid).toFixed(2));
                    const displaySize = `${len}m × ${wid}m (${area} m²)`;

                    const matchedCat = (pricingConfig.categories || []).find(
                      (c) => c.name?.toLowerCase() === canonicalCategory.toLowerCase()
                    );
                    const surcharge = Number(matchedCat?.surchargeAmount ?? unit.categorySurcharge ?? 0);
                    const basePerSqm = Number(unit.basePricePerSqm ?? pricingConfig.pricePerSquareMeter ?? 100);
                    const calculatedPrice = Number(unit.customMonthlyRate || (area * basePerSqm + surcharge));

                    const isOccupancyLocked = isSystemManagedUnitStatus(unit.physicalStatus);
                    const isUnlistedLocked = requiresUnlistedUnitStatus(unit.physicalStatus);
                    const rowStatusOptions = getScopedStatusOptions(unitStatusOptions, unit.physicalStatus, false);

                    return (
                    <tr key={unit.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-zinc-900/60 transition-colors">
                      <td className="px-3.5 py-2.5 font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">{unit.unitCode}</td>
                      <td className="px-3.5 py-2.5 font-semibold text-zinc-800 dark:text-zinc-200" title={displayCategory}>
                        <span className="inline-flex items-center whitespace-nowrap rounded-sm bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-700 px-2 py-0.5 text-[11px] font-bold text-zinc-800 dark:text-zinc-200">
                          {displayCategory}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-zinc-700 dark:text-zinc-300 font-mono tabular-nums text-[11px] whitespace-nowrap" title={displaySize}>{displaySize}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-xs font-bold text-[#2563EB] dark:text-[#3B82F6] whitespace-nowrap">
                        {formatVnd(calculatedPrice)}
                      </td>
                      <td className="px-3.5 py-2.5 text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        <span className="font-semibold text-zinc-900 dark:text-zinc-200">{unit.zoneLabel || "A"}</span> / {isVi ? "Tầng" : "Floor"} {unit.floorLabel || "1"}
                      </td>
                      <td
                        className="px-3.5 py-2.5"
                        title={
                          isOccupancyLocked
                            ? (isVi
                              ? "Trạng thái do hệ thống quản lý tự động khi kho đang có khách thuê / đặt trước."
                              : "System-managed status while unit is occupied or reserved.")
                            : undefined
                        }
                      >
                        <SelectDropdown
                          value={unit.physicalStatus}
                          options={rowStatusOptions}
                          disabled={isOccupancyLocked}
                          onChange={(e) => handleQuickStatusChange(unit, e.target?.value ?? e)}
                          className="w-40"
                        />
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">
                        <label
                          className={`inline-flex items-center gap-1.5 text-xs ${
                            isUnlistedLocked ? "cursor-not-allowed opacity-55" : "cursor-pointer"
                          }`}
                          title={
                            isUnlistedLocked
                              ? (isVi
                                ? "Ô kho Bảo trì / Tạm ngưng không thể bật hiển thị cho khách thuê."
                                : "Maintenance / out-of-service units cannot be listed.")
                              : undefined
                          }
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(unit.isListed)}
                            disabled={isUnlistedLocked}
                            onChange={() => handleToggleListed(unit)}
                            className="h-4 w-4 rounded border-[#D4D7DF] text-[#2563EB] focus:ring-[#2563EB] disabled:cursor-not-allowed"
                          />
                          <span className={unit.isListed ? "font-semibold text-emerald-700 dark:text-emerald-400" : "text-zinc-400 dark:text-zinc-500"}>
                            {unit.isListed ? (isVi ? "Hiển thị" : "Listed") : (isVi ? "Ẩn" : "Hidden")}
                          </span>
                        </label>
                      </td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => openEditUnit(unit)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer"
                        >
                          {t("common.edit", isVi ? "Sửa" : "Edit")}
                        </button>
                        <button
                          type="button"
                          disabled={isDeletingUnit || isOccupancyLocked}
                          onClick={() => handleDeleteUnit(unit.id)}
                          title={
                            isOccupancyLocked
                              ? (isVi
                                ? "Không thể xóa ô kho đang có khách thuê hoặc đã đặt trước."
                                : "Cannot delete occupied or reserved unit.")
                              : undefined
                          }
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Trash2 size={12} />
                          <span>{t("common.delete", isVi ? "Xóa" : "Delete")}</span>
                        </button>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: FLOOR PLAN LAYOUT */}
      {tab === "layout" && (
        <div className="mt-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4">
          {/* Floor Plan Header Toolbar: Only Save Layout */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2">
              <span className="font-display text-xs font-bold text-zinc-900 dark:text-zinc-100">
                {isVi
                  ? `Sơ đồ phân bổ kho (${layout?.facilityName || "Cơ sở"})`
                  : `Storage Floor Plan (${layout?.facilityName || "Facility"})`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {hasUnsavedLayout && (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                  <AlertTriangle size={12} />
                  {isVi ? "Có thay đổi chưa lưu" : "Unsaved changes"}
                </span>
              )}
              <button
                type="button"
                disabled={savingLayout || !layout || !hasUnsavedLayout}
                onClick={saveLayout}
                className="flex items-center gap-1.5 rounded-md bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-2 text-xs font-bold transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Check size={14} />
                <span>{savingLayout ? (isVi ? "Đang lưu..." : "Saving...") : (isVi ? "Lưu mặt bằng" : "Save Floor Plan")}</span>
              </button>
            </div>
          </div>

          {/* Clean 1-Item Drag & Drop Bar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3">
            <div>
              <p className="font-display text-xs font-bold text-zinc-950 dark:text-zinc-100">
                {isVi ? "Kéo thả ô kho rỗng vào lưới mặt bằng" : "Drag and drop empty unit into grid"}
              </p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                {isVi
                  ? "Kéo ô bên cạnh và thả vào một vị trí ô lưới nét đứt để tạo và cấu hình thông tin ô kho mới:"
                  : "Drag the unit card and drop onto a dashed slot to create and configure a new unit:"}
              </p>
            </div>

            <div>
              <div
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(
                    "application/json",
                    JSON.stringify({ type: "new-unit" })
                  );
                }}
                className="flex cursor-grab items-center gap-2 rounded-md border-2 border-dashed border-[#2563EB] dark:border-[#3B82F6] bg-white dark:bg-[#121216] px-4 py-2 text-xs font-bold text-[#2563EB] dark:text-[#3B82F6] hover:bg-blue-50/40 dark:hover:bg-blue-950/30 active:cursor-grabbing transition"
                title={isVi ? "Kéo ô này thả vào vị trí lưới nét đứt trên mặt bằng" : "Drag this card onto a dashed slot on the floor plan"}
              >
                <GripVertical size={14} className="text-[#2563EB] dark:text-[#3B82F6]" />
                <span>{isVi ? "Ô kho rỗng (Kéo vào mặt bằng)" : "Empty unit (Drag to floor plan)"}</span>
              </div>
            </div>
          </div>

          {loadingLayout ? (
            <div className="mt-4 rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 p-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {t("manager.rendering_floor_plan", isVi ? "Đang kết xuất mặt bằng..." : "Rendering floor plan...")}
            </div>
          ) : zoneAreas.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 p-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {isVi
                ? "Cơ sở này chưa được cấu hình khu vực (Zone/Tầng) trên bản đồ mặt bằng."
                : "No floor plan zones are configured for this facility yet."}
            </div>
          ) : (
            <>
              {/* Floor Plan Canvas */}
              <div className="mt-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#ECEEF2] dark:bg-[#09090B] p-3 sm:p-4">
                <div className="flex flex-col gap-4 rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-[linear-gradient(rgba(24,24,27,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(24,24,27,0.06)_1px,transparent_1px)] dark:bg-[linear-gradient(rgba(244,244,245,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(244,244,245,0.06)_1px,transparent_1px)] bg-[size:32px_32px] p-3.5 sm:p-4">
                  {/* Top Canvas Bar: Facility Badge + Non-Overlapping Legend */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="rounded-sm bg-[#18181B] border border-zinc-700 px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                      {layout?.facilityName || (isVi ? "CƠ SỞ" : "FACILITY")} · {isVi ? "BẢN ĐỒ MẶT BẰNG" : "FLOOR PLAN"}
                    </div>

                    {(() => {
                      const availableCount = mapPositions.filter((p) => p.physicalStatus === "available").length;
                      const occupiedCount = mapPositions.filter((p) => p.physicalStatus === "occupied").length;
                      const reservedCount = mapPositions.filter((p) => p.physicalStatus === "reserved").length;
                      const otherCount = Math.max(0, mapPositions.length - availableCount - occupiedCount - reservedCount);
                      return (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-medium font-mono tabular-nums text-zinc-700 dark:text-zinc-300 bg-white/95 dark:bg-[#18181B]/95 backdrop-blur-xs px-3 py-1.5 rounded-sm border border-[#D4D7DF] dark:border-zinc-700">
                          <span className="flex items-center gap-1.5">
                            <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500" />
                            {isVi ? "Khả dụng" : "Available"} ({availableCount})
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="inline-block h-2.5 w-2.5 rounded-full bg-indigo-500" />
                            {isVi ? "Đang thuê" : "Occupied"} ({occupiedCount})
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" />
                            {isVi ? "Đã đặt" : "Reserved"} ({reservedCount})
                          </span>
                          <span className="flex items-center gap-1.5">
                            <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-500" />
                            {isVi ? "Bảo trì / Vệ sinh / Tạm ngưng" : "Maint. / Cleaning / Out of Svc"} ({otherCount})
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Responsive Zone Grid (Adapts cleanly to 1, 2, or 3+ Zones) */}
                  <div
                    className={`grid gap-4 ${
                      zoneAreas.length === 1
                        ? "grid-cols-1 max-w-2xl"
                        : zoneAreas.length === 2
                        ? "grid-cols-1 lg:grid-cols-2"
                        : "grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3"
                    }`}
                  >
                    {zoneAreas.map((area) => {
                      const zoneCode = (area.code || "").toUpperCase();
                      const zoneUnits = mapPositions.filter((pos) => {
                        if (pos.areaId && zoneAreas.some((a) => Number(a.areaId) === Number(pos.areaId))) {
                          return Number(area.areaId) === Number(pos.areaId);
                        }
                        const uCode = (pos.unitCode || "").toUpperCase();
                        if (zoneCode === "F1-ZA") return /^A-?1\d+/.test(uCode) || (uCode.startsWith("A-") && !uCode.startsWith("A-2"));
                        if (zoneCode === "F1-ZB") return /^B-?1\d+/.test(uCode) || uCode.startsWith("B-");
                        if (zoneCode === "F2-ZA") return /^A-?2\d+/.test(uCode);
                        return false;
                      });

                      const slotUnitMap = buildZoneSlotMap(zoneUnits);
                      const zoneKey = area.code || area.name;

                      return (
                        <div
                          key={area.areaId || area.code}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "copy";
                            if (activeDropZone !== zoneKey) setActiveDropZone(zoneKey);
                          }}
                          onDragLeave={(e) => {
                            if (!e.currentTarget.contains(e.relatedTarget)) setActiveDropZone(null);
                          }}
                          className={`flex min-w-0 flex-col overflow-hidden rounded-lg border transition-all ${
                            activeDropZone === zoneKey
                              ? "border-2 border-[#2563EB] bg-blue-100/50 dark:bg-blue-950/40 ring-2 ring-[#2563EB]/30"
                              : "border-dashed border-[#B9BECB] dark:border-zinc-700 bg-white/85 dark:bg-[#121216]/85"
                          }`}
                        >
                          {/* Zone Header Label */}
                          <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] font-mono text-[11px] font-bold text-zinc-800 dark:text-zinc-200">
                            <span className="truncate">{area.code} · {area.name}</span>
                            <span className="shrink-0 text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                              {zoneUnits.length} {isVi ? "ô kho" : "units"}
                            </span>
                          </div>

                          {/* Aligned 6 x 7 CSS Grid inside this Zone */}
                          <div className="grid grid-cols-6 gap-2 p-3">
                            {Array.from({ length: FLOOR_PLAN_GRID.ROWS }).map((_, r) =>
                              Array.from({ length: FLOOR_PLAN_GRID.COLS }).map((__, c) => {
                                const { x: slotX, y: slotY } = getSlotCoords(r, c);
                                const occupyingUnit = slotUnitMap.get(`${r}-${c}`);
                                const isHovered = hoveredSlot === `${area.areaId || area.code}-${r}-${c}`;

                                if (occupyingUnit) {
                                  const selected = selectedMapUnitId === occupyingUnit.unitId;
                                  return (
                                    <div
                                      key={`unit-${occupyingUnit.unitId}`}
                                      draggable
                                      onDragStart={(e) => {
                                        e.dataTransfer.setData(
                                          "application/json",
                                          JSON.stringify({ type: "move-unit", unitId: occupyingUnit.unitId })
                                        );
                                      }}
                                      onClick={() => setSelectedMapUnitId(occupyingUnit.unitId)}
                                      title={`${occupyingUnit.unitCode} (${isVi ? (STATUS_VI_MAP[occupyingUnit.physicalStatus] || occupyingUnit.physicalStatus) : (STATUS_EN_MAP[occupyingUnit.physicalStatus] || occupyingUnit.physicalStatus)}) - ${isVi ? "Kéo để đổi ô lưới" : "Drag to change slot"}`}
                                      className={`flex h-12 w-full min-w-0 flex-col items-center justify-center rounded-md border px-1 font-mono text-[11px] font-bold tracking-tight transition duration-150 cursor-grab active:cursor-grabbing overflow-hidden select-none ${mapStatusStyle(occupyingUnit.physicalStatus)} ${
                                        selected ? "ring-2 ring-[#2563EB] shadow-xs" : ""
                                      }`}
                                    >
                                      <span className="truncate max-w-full leading-tight">{occupyingUnit.unitCode}</span>
                                      <span className="truncate max-w-full font-sans text-[9px] font-medium leading-tight opacity-85">
                                        {formatMapStatusLabel(occupyingUnit.physicalStatus, isVi)}
                                      </span>
                                    </div>
                                  );
                                }

                                // Empty dashed slot (click or drop to create unit)
                                return (
                                  <div
                                    key={`slot-${r}-${c}`}
                                    onClick={() => openCreateUnitModal(area, slotX, slotY)}
                                    onDragOver={(e) => {
                                      e.preventDefault();
                                      e.dataTransfer.dropEffect = "copy";
                                      setHoveredSlot(`${area.areaId || area.code}-${r}-${c}`);
                                    }}
                                    onDragLeave={() => setHoveredSlot(null)}
                                    onDrop={(e) => handleDropOnSlot(e, area, r, c)}
                                    className={`flex h-12 w-full min-w-0 flex-col items-center justify-center rounded-md border border-dashed transition-all cursor-pointer ${
                                      isHovered
                                        ? "border-[#2563EB] bg-blue-100/80 dark:bg-blue-950/60 ring-2 ring-[#2563EB]/40 text-[#2563EB] dark:text-[#3B82F6] font-bold"
                                        : "border-[#D4D7DF] dark:border-zinc-700 bg-white/60 dark:bg-zinc-900/40 text-zinc-400 dark:text-zinc-600 hover:border-[#2563EB] hover:bg-white dark:hover:bg-zinc-800/70"
                                    }`}
                                    title={isVi ? `Ô lưới trống (Hàng ${r + 1}, Cột ${c + 1}) - Bấm hoặc thả ô kho vào đây để tạo mới` : `Empty slot (Row ${r + 1}, Col ${c + 1}) - Click or drop unit here to create`}
                                  >
                                    <span className="text-[11px] font-bold select-none opacity-65">
                                      {isHovered ? (isVi ? "+ Thả" : "+ Drop") : "+"}
                                    </span>
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Selected Unit Mini Action Bar */}
              {selectedUnit && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-zinc-950 dark:text-zinc-100 text-sm">
                      {isVi ? `Đang chọn: ${selectedUnit.unitCode}` : `Selected: ${selectedUnit.unitCode}`}
                    </span>
                    <span className={`whitespace-nowrap px-2 py-0.5 rounded-sm text-[10px] font-semibold border ${mapStatusStyle(selectedUnit.physicalStatus)}`}>
                      {isVi ? (STATUS_VI_MAP[selectedUnit.physicalStatus] || selectedUnit.physicalStatus) : (STATUS_EN_MAP[selectedUnit.physicalStatus] || selectedUnit.physicalStatus)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const target = units.find((u) => u.id === selectedUnit.unitId) || {
                          id: selectedUnit.unitId,
                          unitCode: selectedUnit.unitCode,
                          areaId: selectedUnit.areaId,
                          physicalStatus: selectedUnit.physicalStatus,
                          isListed: true,
                        };
                        openEditUnit(target);
                      }}
                      className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer"
                    >
                      {isVi ? "Chỉnh sửa thông tin kho" : "Edit Unit Details"}
                    </button>
                    <button
                      type="button"
                      disabled={isDeletingUnit || isSystemManagedUnitStatus(selectedUnit.physicalStatus)}
                      onClick={() => handleDeleteUnit(selectedUnit.unitId)}
                      title={
                        isSystemManagedUnitStatus(selectedUnit.physicalStatus)
                          ? (isVi
                            ? "Không thể xóa ô kho đang có khách thuê hoặc đã đặt trước."
                            : "Cannot delete occupied or reserved unit.")
                          : undefined
                      }
                      className="rounded-md border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {isVi ? "Xóa kho này" : "Delete This Unit"}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* MODAL: CREATE FROM DROP / EDIT UNIT */}
      {showUnitForm &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="manager-unit-modal-title"
            data-lenis-prevent
            onClick={(e) => {
              if (e.target === e.currentTarget && !savingUnit && !uploadingImage) {
                setShowUnitForm(false);
                setPendingDrop(null);
              }
            }}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-hidden"
          >
            <div
              data-lenis-prevent
              className="relative flex w-full max-w-lg max-h-[90dvh] flex-col overflow-hidden rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] shadow-2xl"
            >
              {/* Obsidian Header (Pinned) */}
              <div className="flex shrink-0 items-center justify-between border-b border-zinc-800 bg-[#18181B] px-6 py-4 text-white">
                <h2 id="manager-unit-modal-title" className="font-display text-base font-bold text-white">
                  {editingUnitId ? (isVi ? "Chỉnh sửa ô kho" : "Edit Storage Unit") : (isVi ? "Thêm ô kho mới" : "Add New Storage Unit")}
                </h2>
                <button
                  type="button"
                  disabled={savingUnit || uploadingImage}
                  onClick={() => { setShowUnitForm(false); setPendingDrop(null); }}
                  className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
                  aria-label={isVi ? "Đóng hộp thoại" : "Close modal"}
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={submitUnit} className="flex flex-1 min-h-0 flex-col">
                <div
                  data-lenis-prevent
                  className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-4 text-xs"
                >
                {modalError && (
                  <p role="alert" className="rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 px-3 py-2 text-[11px] font-semibold text-rose-800 dark:text-rose-200">
                    {modalError}
                  </p>
                )}
                {isEditingOccupancyLocked && (
                  <div className="flex items-start gap-2 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2.5 text-[11px] text-amber-900 dark:text-amber-200">
                    <Lock size={14} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <span>
                      {isVi
                        ? "Ô kho đang có khách thuê hoặc đã đặt trước. Mã kho, trạng thái, loại kho, kích thước và giá thuê đã được khóa — bạn chỉ có thể cập nhật Ghi chú, Hình ảnh hoặc Niêm yết."
                        : "This unit is currently occupied or reserved. Unit code, status, category, dimensions, and pricing are locked — you can only update Notes, Image, or Listing visibility."}
                    </span>
                  </div>
                )}

                {/* Row 1: Unit Code & Status */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                      {isVi ? "Mã kho *" : "Unit Code *"}
                    </label>
                    <input
                      required
                      disabled={isEditingOccupancyLocked}
                      maxLength={STORAGE_UNIT_POLICY.MAX_UNIT_CODE_LENGTH}
                      value={unitForm.unitCode}
                      onChange={(e) => {
                        setUnitForm((p) => ({
                          ...p,
                          unitCode: e.target.value.toUpperCase().replace(/\s+/g, ""),
                        }));
                        if (modalError) setModalError("");
                      }}
                      className="h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 px-3 text-xs font-mono font-bold text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] bg-white dark:bg-[#18181B] disabled:opacity-60 disabled:cursor-not-allowed"
                      placeholder={isVi ? "VD: A-101" : "e.g. A-101"}
                    />
                    {!isEditingOccupancyLocked &&
                      unitForm.unitCode.trim() &&
                      [...units, ...(layout?.unitPositions || [])].some((u) => {
                        const uid = u.id ?? u.unitId;
                        if (editingUnitId && Number(uid) === Number(editingUnitId)) return false;
                        return String(u.unitCode || "").trim().toUpperCase() === unitForm.unitCode.trim().toUpperCase();
                      }) && (
                        <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                          {isVi ? "Mã kho này đã tồn tại trong cơ sở." : "This unit code already exists in this facility."}
                        </p>
                      )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                      {isVi ? "Trạng thái" : "Status"}
                    </label>
                    <SelectDropdown
                      value={unitForm.physicalStatus}
                      disabled={isEditingOccupancyLocked}
                      options={getScopedStatusOptions(
                        unitStatusOptions,
                        editingUnitId ? editingUnitOriginalStatus : "available",
                        !editingUnitId
                      )}
                      onChange={(e) => {
                        const next = e.target?.value ?? e;
                        setUnitForm((p) => ({
                          ...p,
                          physicalStatus: next,
                          isListed: requiresUnlistedUnitStatus(next) ? false : p.isListed,
                        }));
                      }}
                      className="w-full"
                      triggerClassName="h-10"
                    />
                  </div>
                </div>

                {/* Row 2: Loại kho (Combobox thông minh) */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isVi ? "Loại kho * (Chọn từ danh sách hoặc nhập mới)" : "Storage Category * (Select from list or enter new)"}
                  </label>
                  <CustomCombobox
                    value={unitForm.categoryName}
                    disabled={isEditingOccupancyLocked}
                    maxLength={STORAGE_UNIT_POLICY.MAX_CATEGORY_LENGTH}
                    onChange={(val) => {
                      setUnitForm((p) => ({ ...p, categoryName: val }));
                      if (categoryError) setCategoryError("");
                    }}
                    options={pricingConfig.categories || []}
                    error={categoryError}
                    placeholder={isVi ? "Chọn hoặc nhập tên loại kho..." : "Select or enter category name..."}
                    required
                  />
                </div>

                <div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <div className="flex flex-col">
                      <label className="block whitespace-nowrap text-[11px] font-bold uppercase tracking-wide text-zinc-700 dark:text-zinc-300 mb-1.5">
                        {isVi ? "Chiều dài (m) *" : "Length (m) *"}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={STORAGE_UNIT_POLICY.MIN_DIMENSION_M}
                        max={STORAGE_UNIT_POLICY.MAX_DIMENSION_M}
                        disabled={isEditingOccupancyLocked}
                        required
                        placeholder={isVi ? "VD: 2" : "e.g. 2"}
                        value={unitForm.lengthM}
                        onChange={(e) => setUnitForm((p) => ({ ...p, lengthM: e.target.value === "" ? "" : Number(e.target.value) }))}
                        className="h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 font-mono tabular-nums text-xs font-semibold text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                    </div>
                    <div className="flex flex-col">
                      <label className="block whitespace-nowrap text-[11px] font-bold uppercase tracking-wide text-zinc-700 dark:text-zinc-300 mb-1.5">
                        {isVi ? "Chiều rộng (m) *" : "Width (m) *"}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={STORAGE_UNIT_POLICY.MIN_DIMENSION_M}
                        max={STORAGE_UNIT_POLICY.MAX_DIMENSION_M}
                        disabled={isEditingOccupancyLocked}
                        required
                        placeholder={isVi ? "VD: 1.5" : "e.g. 1.5"}
                        value={unitForm.widthM}
                        onChange={(e) => setUnitForm((p) => ({ ...p, widthM: e.target.value === "" ? "" : Number(e.target.value) }))}
                        className="h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 font-mono tabular-nums text-xs font-semibold text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                    </div>
                    <div className="flex flex-col">
                      <label className="block whitespace-nowrap text-[11px] font-bold uppercase tracking-wide text-zinc-700 dark:text-zinc-300 mb-1.5">
                        {isVi ? "Chiều cao (m) *" : "Height (m) *"}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        min={STORAGE_UNIT_POLICY.MIN_HEIGHT_M}
                        max={STORAGE_UNIT_POLICY.MAX_HEIGHT_M}
                        disabled={isEditingOccupancyLocked}
                        required
                        placeholder={isVi ? "VD: 2.5" : "e.g. 2.5"}
                        value={unitForm.heightM}
                        onChange={(e) => setUnitForm((p) => ({ ...p, heightM: e.target.value === "" ? "" : Number(e.target.value) }))}
                        className="h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 font-mono tabular-nums text-xs font-semibold text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6] disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {isVi
                      ? `Diện tích = Dài × Rộng (${STORAGE_UNIT_POLICY.MIN_DIMENSION_M}–${STORAGE_UNIT_POLICY.MAX_DIMENSION_M}m). Chiều cao trần ${STORAGE_UNIT_POLICY.MIN_HEIGHT_M}–${STORAGE_UNIT_POLICY.MAX_HEIGHT_M}m.`
                      : `Floor area = Length × Width (${STORAGE_UNIT_POLICY.MIN_DIMENSION_M}–${STORAGE_UNIT_POLICY.MAX_DIMENSION_M}m). Ceiling height ${STORAGE_UNIT_POLICY.MIN_HEIGHT_M}–${STORAGE_UNIT_POLICY.MAX_HEIGHT_M}m.`}
                  </p>
                </div>

                {/* Minimalist Price & Area Card */}
                {(() => {
                  const len = Math.max(0, Number(unitForm.lengthM) || 0);
                  const wid = Math.max(0, Number(unitForm.widthM) || 0);
                  const area = Number((len * wid).toFixed(2));
                  const matchedCat = (pricingConfig.categories || []).find(
                    (c) => c.name?.toLowerCase() === (unitForm.categoryName || "").trim().toLowerCase()
                  );
                  const surcharge = Number(matchedCat?.surchargeAmount ?? 0);
                  const basePerSqm = Number(pricingConfig.pricePerSquareMeter ?? 100);
                  const totalMonthly = area * basePerSqm + surcharge;

                  return (
                    <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-4 text-xs space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-600 dark:text-zinc-400 font-medium">{isVi ? "Diện tích mặt sàn" : "Floor Area"}</span>
                        <div className="flex items-center gap-1.5 font-mono tabular-nums">
                          <span className="text-zinc-500 dark:text-zinc-400 text-[11px]">({len}m × {wid}m)</span>
                          <strong className="text-sm font-bold text-zinc-950 dark:text-zinc-100">{area.toFixed(1)} m²</strong>
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-zinc-600 dark:text-zinc-400 font-medium">{isVi ? "Phụ phí loại kho" : "Category Surcharge"}</span>
                        <span className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-200">
                          {surcharge > 0 ? `+ ${surcharge.toLocaleString(isVi ? "vi-VN" : "en-US")} ${isVi ? "đ" : "₫"}` : `+ 0 ${isVi ? "đ" : "₫"}`}
                        </span>
                      </div>

                      <div className="border-t border-[#E4E6EC] dark:border-zinc-700 pt-2.5 flex items-center justify-between">
                        <span className="font-bold text-zinc-900 dark:text-zinc-100 text-xs">{isVi ? "Giá thuê / tháng" : "Monthly Rate"}</span>
                        <span className="font-display font-mono tabular-nums text-base font-extrabold text-[#2563EB] dark:text-[#3B82F6]">
                          {totalMonthly.toLocaleString(isVi ? "vi-VN" : "en-US")} {isVi ? "đ" : "₫"}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* Listing checkbox */}
                {(() => {
                  const unlistedForced = requiresUnlistedUnitStatus(unitForm.physicalStatus);
                  return (
                    <div>
                      <label className={`flex items-center gap-2 font-semibold text-zinc-700 dark:text-zinc-300 ${unlistedForced ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
                        <input
                          type="checkbox"
                          checked={unlistedForced ? false : unitForm.isListed}
                          disabled={unlistedForced}
                          onChange={(e) => setUnitForm((p) => ({ ...p, isListed: e.target.checked }))}
                          className="h-4 w-4 rounded border-[#D4D7DF] text-[#2563EB] focus:ring-[#2563EB] disabled:cursor-not-allowed"
                        />
                        <span>
                          {isVi ? "Hiển thị cho khách thuê" : "Listed for rent"}
                          {unlistedForced ? (isVi ? " (Tự ẩn khi Bảo trì / Tạm ngưng)" : " (Auto-hidden while Maintenance / Out of Service)") : ""}
                        </span>
                      </label>
                    </div>
                  );
                })()}

                {/* Image Upload & URL */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 mb-1.5">
                    {isVi ? "Hình ảnh ô kho" : "Unit Image"}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={STORAGE_UNIT_POLICY.MAX_IMAGE_URL_LENGTH}
                      value={unitForm.imageUrl}
                      onChange={(e) => setUnitForm((p) => ({ ...p, imageUrl: e.target.value }))}
                      placeholder={isVi ? "Dán link ảnh (https://...) hoặc bấm Tải ảnh" : "Paste image link (https://...) or click Upload"}
                      className="h-10 flex-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 text-xs text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6]"
                    />
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-3.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <Upload size={13} />
                      <span>{uploadingImage ? (isVi ? "Đang tải..." : "Uploading...") : (isVi ? "Tải ảnh" : "Upload")}</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageFileChange}
                    />
                  </div>

                  {unitForm.imageUrl.trim() && !isValidUnitImageUrl(unitForm.imageUrl) && (
                    <p className="mt-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                      {isVi
                        ? "Đường dẫn ảnh không hợp lệ (chỉ chấp nhận https://, http:// hoặc /uploads/...)."
                        : "Invalid image URL (must start with https://, http://, or /uploads/...)."}
                    </p>
                  )}

                  {unitForm.imageUrl.trim() && isValidUnitImageUrl(unitForm.imageUrl) && (
                    <div className="mt-2 flex items-center gap-3 rounded-md border border-[#D4D7DF] dark:border-zinc-700 p-2 bg-[#F4F5F8] dark:bg-[#18181B]">
                      <img
                        src={unitForm.imageUrl}
                        alt={isVi ? "Xem trước ảnh kho" : "Unit preview"}
                        className="h-12 w-16 rounded-sm object-cover border border-[#D4D7DF] dark:border-zinc-700 shrink-0"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                      <div className="flex-1 min-w-0">
                        <span className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 block truncate">
                          {isVi ? "Đã chọn ảnh ô kho" : "Unit image selected"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setUnitForm((p) => ({ ...p, imageUrl: "" }))}
                          className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold hover:underline cursor-pointer"
                        >
                          {isVi ? "Xóa ảnh" : "Remove image"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Notes */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                      {isVi ? "Ghi chú" : "Notes"}
                    </label>
                    <span className="font-mono text-[10px] text-zinc-400">
                      {(unitForm.notes || "").length}/{STORAGE_UNIT_POLICY.MAX_NOTES_LENGTH}
                    </span>
                  </div>
                  <input
                    maxLength={STORAGE_UNIT_POLICY.MAX_NOTES_LENGTH}
                    value={unitForm.notes}
                    onChange={(e) => setUnitForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder={isVi ? "Ghi chú vị trí, gần thang máy / cửa ra vào..." : "Location notes, near elevator / door..."}
                    className="h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 text-xs text-zinc-900 dark:text-zinc-100 outline-none focus:border-[#2563EB] dark:focus:border-[#3B82F6]"
                  />
                </div>
                </div>

                {/* Footer (Pinned) */}
                <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] px-6 py-3.5">
                  <button
                    type="button"
                    disabled={savingUnit || uploadingImage}
                    onClick={() => { setShowUnitForm(false); setPendingDrop(null); }}
                    className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
                  >
                    {isVi ? "Hủy bỏ" : "Cancel"}
                  </button>
                  <button
                    type="submit"
                    disabled={savingUnit || uploadingImage}
                    className="rounded-md bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-5 py-2 text-xs font-bold transition disabled:opacity-50 cursor-pointer"
                  >
                    {savingUnit ? (isVi ? "Đang lưu..." : "Saving...") : editingUnitId ? (isVi ? "Cập nhật kho" : "Update Unit") : (isVi ? "Tạo ô kho" : "Create Unit")}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

