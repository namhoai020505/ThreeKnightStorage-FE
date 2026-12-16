export const STAFF_POSITION_OPTIONS = [
  {
    value: "Nhân viên cơ sở (Facility Staff)",
    codes: ["facility_staff", "staff", "nhân viên cơ sở", "facility staff"],
    vi: "Nhân viên cơ sở",
    en: "Facility Staff",
  },
  {
    value: "Nhân viên bảo trì (Maintenance Staff)",
    codes: ["maintenance_staff", "maintenance", "nhân viên bảo trì", "maintenance staff"],
    vi: "Nhân viên bảo trì",
    en: "Maintenance Staff",
  },
  {
    value: "Nhân viên vệ sinh (Cleaning Staff)",
    codes: ["cleaning_staff", "cleaning", "nhân viên vệ sinh", "cleaning staff"],
    vi: "Nhân viên vệ sinh",
    en: "Cleaning Staff",
  },
  {
    value: "Nhân viên an ninh (Security Staff)",
    codes: ["security_staff", "security", "nhân viên an ninh", "security staff"],
    vi: "Nhân viên an ninh",
    en: "Security Staff",
  },
  {
    value: "Nhân viên kỹ thuật (Technical Staff)",
    codes: ["technical_staff", "technical", "nhân viên kỹ thuật", "technical staff"],
    vi: "Nhân viên kỹ thuật",
    en: "Technical Staff",
  },
];

const ACTIVE_AGREEMENT_STATUSES = new Set([
  "active",
  "expiring_soon",
  "extended",
  "move_out_scheduled",
  "checkout_pending",
]);

const OVERDUE_AGREEMENT_STATUSES = new Set(["overdue", "delinquent", "defaulted"]);

export function isManagerRole(role) {
  const r = String(role || "").trim().toLowerCase();
  if (!r) return false;
  return (
    r === "facility_manager" ||
    r === "manager" ||
    r === "system_administrator" ||
    r === "admin" ||
    r.includes("quản lý") ||
    r.includes("manager")
  );
}

export function resolveStaffIsActive(staff) {
  if (!staff) return false;
  if (typeof staff.isActive === "boolean") return staff.isActive;
  if (staff.userStatus) {
    return String(staff.userStatus).trim().toLowerCase() === "active";
  }
  if (staff.employmentStatus) {
    return String(staff.employmentStatus).trim().toLowerCase() === "active";
  }
  return true;
}

export function resolveStaffPositionOption(rawPosition) {
  const normalized = String(rawPosition || "").trim().toLowerCase();
  if (!normalized) return STAFF_POSITION_OPTIONS[0];

  const match = STAFF_POSITION_OPTIONS.find(
    (opt) =>
      opt.value.toLowerCase() === normalized ||
      opt.vi.toLowerCase() === normalized ||
      opt.en.toLowerCase() === normalized ||
      opt.codes.includes(normalized)
  );
  return match || null;
}

export function resolveStaffPositionValue(rawPosition) {
  const matched = resolveStaffPositionOption(rawPosition);
  return matched ? matched.value : STAFF_POSITION_OPTIONS[0].value;
}

export function formatStaffPositionLabel(staff, isVi = true) {
  const raw = staff?.position || staff?.assignmentRole || staff?.role || "";
  const matched = resolveStaffPositionOption(raw);
  if (matched) return isVi ? matched.vi : matched.en;
  return raw || (isVi ? "Nhân viên cơ sở" : "Facility Staff");
}

function getAgreementSortWeight(status) {
  const s = String(status || "").toLowerCase();
  if (OVERDUE_AGREEMENT_STATUSES.has(s)) return 0;
  if (ACTIVE_AGREEMENT_STATUSES.has(s)) return 1;
  return 2;
}

/**
 * Enriches ManagerCustomerItemDto records with facility agreement details (unit codes,
 * agreement links, overdue counts, outstanding balance, and accurate customer status).
 */
export function enrichFacilityCustomers(customers = [], agreements = []) {
  const agreementsByCustomer = new Map();

  for (const ag of Array.isArray(agreements) ? agreements : []) {
    const key = ag?.customerId != null ? String(ag.customerId) : null;
    if (!key) continue;
    if (!agreementsByCustomer.has(key)) {
      agreementsByCustomer.set(key, []);
    }
    agreementsByCustomer.get(key).push(ag);
  }

  const normalizedCustomers = new Map();
  for (const cus of Array.isArray(customers) ? customers : []) {
    if (!cus) continue;
    const rawId = cus.customerId ?? cus.id;
    const key = rawId != null ? String(rawId) : `email:${cus.email || normalizedCustomers.size}`;
    normalizedCustomers.set(key, { ...cus, customerId: rawId, id: rawId });
  }

  // Ensure any customer present in facility agreements is also visible if missing from customer endpoint
  for (const [key, cusAgreements] of agreementsByCustomer.entries()) {
    if (!normalizedCustomers.has(key) && cusAgreements.length > 0) {
      const sample = cusAgreements[0];
      normalizedCustomers.set(key, {
        id: sample.customerId,
        customerId: sample.customerId,
        customerCode: `CUS-${sample.customerId}`,
        fullName: sample.customerName || `Customer #${sample.customerId}`,
        email: sample.customerEmail || "",
        phoneNumber: sample.customerPhone || "",
        totalAgreements: cusAgreements.length,
        activeAgreements: 0,
        totalReservations: 0,
      });
    }
  }

  const enriched = [];

  for (const [key, cus] of normalizedCustomers.entries()) {
    const cusAgreements = [...(agreementsByCustomer.get(key) || [])].sort((a, b) => {
      const weightDiff = getAgreementSortWeight(a.status) - getAgreementSortWeight(b.status);
      if (weightDiff !== 0) return weightDiff;
      return String(b.createdAt || b.startDate || "").localeCompare(String(a.createdAt || a.startDate || ""));
    });

    const hasAgreementData = cusAgreements.length > 0;
    const overdueList = cusAgreements.filter((a) => OVERDUE_AGREEMENT_STATUSES.has(String(a.status || "").toLowerCase()));
    const activeList = cusAgreements.filter((a) => ACTIVE_AGREEMENT_STATUSES.has(String(a.status || "").toLowerCase()));
    const currentOccupiedList = [...overdueList, ...activeList];

    const activeUnits = Array.from(
      new Set(
        currentOccupiedList
          .map((a) => (a.unitCode || "").trim())
          .filter(Boolean)
      )
    );
    const historicalUnits = Array.from(
      new Set(
        cusAgreements
          .map((a) => (a.unitCode || "").trim())
          .filter(Boolean)
      )
    );

    const activeAgreementsCount = hasAgreementData
      ? activeList.length
      : Number(cus.activeAgreements ?? cus.activeAgreementsCount ?? 0);
    const overdueAgreementsCount = overdueList.length;
    const totalAgreementsCount = Math.max(Number(cus.totalAgreements ?? 0), cusAgreements.length);
    const totalReservationsCount = Number(cus.totalReservations ?? 0);
    const outstandingBalance = cusAgreements.reduce((sum, a) => sum + Math.max(0, Number(a.outstandingBalance || 0)), 0);

    let derivedStatus = "moved_out";
    if (overdueAgreementsCount > 0 || String(cus.status || "").toLowerCase() === "overdue") {
      derivedStatus = "overdue";
    } else if (activeAgreementsCount > 0 || String(cus.status || "").toLowerCase() === "active") {
      derivedStatus = "active";
    } else if (totalAgreementsCount === 0 && totalReservationsCount > 0) {
      derivedStatus = "reserved";
    } else if (totalAgreementsCount > 0) {
      derivedStatus = "moved_out";
    } else {
      derivedStatus = "no_rental";
    }

    const fallbackUnit = cus.unitCode ? [String(cus.unitCode).trim()].filter(Boolean) : [];
    const displayUnits = activeUnits.length > 0 ? activeUnits : fallbackUnit;

    enriched.push({
      ...cus,
      id: cus.customerId ?? cus.id,
      customerId: cus.customerId ?? cus.id,
      customerCode: cus.customerCode || `CUS-${cus.customerId ?? cus.id}`,
      agreements: cusAgreements,
      activeUnits: displayUnits,
      historicalUnits,
      activeAgreements: activeAgreementsCount,
      overdueAgreements: overdueAgreementsCount,
      totalAgreements: totalAgreementsCount,
      totalReservations: totalReservationsCount,
      outstandingBalance,
      derivedStatus,
      unitCodesSearchText: Array.from(new Set([...displayUnits, ...historicalUnits])).join(" ").toLowerCase(),
      agreementNosSearchText: [
        cus.agreementNo || "",
        ...cusAgreements.map((a) => a.agreementNo || ""),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase(),
    });
  }

  return enriched;
}

export function filterFacilityStaff(staffList = [], { search = "", statusFilter = "all", isVi = true } = {}) {
  const q = String(search || "").trim().toLowerCase();
  return staffList.filter((s) => {
    const isActive = resolveStaffIsActive(s);
    if (statusFilter === "active" && !isActive) return false;
    if (statusFilter === "inactive" && isActive) return false;
    if (!q) return true;

    const posLabel = formatStaffPositionLabel(s, isVi).toLowerCase();
    const idStr = String(s.userId ?? s.id ?? "");
    return (
      String(s.fullName || s.name || "").toLowerCase().includes(q) ||
      String(s.employeeCode || "").toLowerCase().includes(q) ||
      idStr.includes(q) ||
      String(s.email || "").toLowerCase().includes(q) ||
      String(s.phoneNumber || s.phone || "").toLowerCase().includes(q) ||
      String(s.position || s.assignmentRole || s.role || "").toLowerCase().includes(q) ||
      posLabel.includes(q)
    );
  });
}

export function filterFacilityCustomers(customers = [], { search = "", statusFilter = "all" } = {}) {
  const q = String(search || "").trim().toLowerCase();
  return customers.filter((c) => {
    const st = c.derivedStatus || "moved_out";
    if (statusFilter !== "all" && st !== statusFilter) return false;
    if (!q) return true;

    return (
      String(c.fullName || "").toLowerCase().includes(q) ||
      String(c.customerCode || "").toLowerCase().includes(q) ||
      String(c.phoneNumber || "").toLowerCase().includes(q) ||
      String(c.email || "").toLowerCase().includes(q) ||
      String(c.unitCodesSearchText || c.unitCode || "").toLowerCase().includes(q) ||
      String(c.agreementNosSearchText || c.agreementNo || "").toLowerCase().includes(q)
    );
  });
}

export function summarizeFacilityUsers(staffList = [], customers = []) {
  const activeStaff = staffList.filter((s) => resolveStaffIsActive(s)).length;
  const inactiveStaff = staffList.length - activeStaff;

  let activeCustomers = 0;
  let overdueCustomers = 0;
  let reservedCustomers = 0;
  let movedOutCustomers = 0;

  for (const c of customers) {
    if (c.derivedStatus === "overdue") overdueCustomers += 1;
    else if (c.derivedStatus === "active") activeCustomers += 1;
    else if (c.derivedStatus === "reserved") reservedCustomers += 1;
    else movedOutCustomers += 1;
  }

  return {
    totalStaff: staffList.length,
    activeStaff,
    inactiveStaff,
    totalCustomers: customers.length,
    activeCustomers,
    overdueCustomers,
    reservedCustomers,
    movedOutCustomers,
  };
}
