/**
 * Periodic Fire Safety (PCCC) & Facility Security Inspection constants & helpers.
 * Uses the backend's built-in `[INTERNAL]` prefix so internal safety rounds stay strictly
 * between Facility Manager and Facility Staff (filtered out of Customer Support views).
 */

export const PCCC_SUBJECT_PREFIX = "[INTERNAL] [PCCC]";

export const PCCC_FREQUENCIES = Object.freeze([
  { id: "daily", vi: "Định kỳ hàng ngày", en: "Daily Routine" },
  { id: "weekly", vi: "Định kỳ hàng tuần", en: "Weekly Routine" },
  { id: "monthly", vi: "Định kỳ hàng tháng", en: "Monthly Audit" },
  { id: "adhoc", vi: "Kiểm tra đột xuất", en: "Ad-hoc Inspection" },
]);

export const PCCC_ZONES = Object.freeze([
  { id: "all_facility", vi: "Toàn bộ điểm kho", en: "Entire Facility" },
  { id: "floor_1", vi: "Tầng 1 & Hành lang chính", en: "Floor 1 & Main Corridors" },
  { id: "floor_2", vi: "Tầng 2 & Khu lưu trữ trên", en: "Floor 2 & Upper Storage" },
  { id: "electrical_room", vi: "Phòng kỹ thuật & Tủ điện tổng", en: "Electrical & Utility Room" },
  { id: "gate_cctv", vi: "Cổng ra vào, Camera & Lối thoát hiểm", en: "Gate, CCTV & Emergency Exits" },
]);

export const PCCC_CHECKLIST_ITEMS = Object.freeze([
  {
    id: "extinguishers",
    vi: "Bình chữa cháy CO2 / bột (hạn kiểm định, áp suất vạch xanh, đúng vị trí)",
    en: "CO2 / powder fire extinguishers (valid seal, green pressure gauge, accessible)",
  },
  {
    id: "smoke_alarm",
    vi: "Hệ thống báo cháy tự động, đầu báo khói & còi báo động",
    en: "Automatic fire alarm panel, smoke detectors & alarm sirens",
  },
  {
    id: "exit_routes",
    vi: "Lối thoát hiểm, cửa chống cháy, đèn chiếu sáng sự cố & biển EXIT thông thoáng",
    en: "Emergency exits, fire doors, emergency lighting & EXIT signage clear",
  },
  {
    id: "electrical",
    vi: "Tủ điện tổng, hệ thống dây dẫn, chiếu sáng (không quá tải, không mùi khét/rò điện)",
    en: "Main electrical panel, wiring & lighting (no overload, sparks, or heat)",
  },
  {
    id: "security_cctv",
    vi: "Camera an ninh 24/7, khóa cổng từ & bàn phím PIN các dãy kho hoạt động ổn định",
    en: "24/7 CCTV cameras, security gate locks & keypad units operational",
  },
  {
    id: "prohibited_goods",
    vi: "Hành lang & khu vực ô kho khô ráo, không dấu hiệu rò rỉ hay vật liệu dễ cháy nổ",
    en: "Corridors & unit zones dry, no leaks, odor, or flammable/hazardous materials",
  },
]);

export function isPcccInspectionTicket(item) {
  if (!item) return false;
  const text = `${item.subject || ""} ${item.title || ""}`.toUpperCase();
  return text.includes("[PCCC]") || text.includes("PCCC ĐỊNH KỲ") || text.includes("FIRE SAFETY");
}

export function formatPcccDisplaySubject(rawSubject) {
  return String(rawSubject || "")
    .replace(/^\[INTERNAL\]\s*/i, "")
    .trim();
}

export function buildPcccTicketPayload({
  facilityId,
  frequency = "weekly",
  zone = "all_facility",
  customZone = "",
  assignedStaffId,
  priority = "high",
  selectedChecklistIds = PCCC_CHECKLIST_ITEMS.map((i) => i.id),
  customNotes = "",
  isVi = true,
}) {
  const freqObj = PCCC_FREQUENCIES.find((f) => f.id === frequency) || PCCC_FREQUENCIES[1];
  const zoneObj = PCCC_ZONES.find((z) => z.id === zone);
  const resolvedZone = customZone.trim() || (zoneObj ? (isVi ? zoneObj.vi : zoneObj.en) : zone);

  const todayStr = new Date().toLocaleDateString(isVi ? "vi-VN" : "en-US", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  const freqLabel = isVi ? freqObj.vi : freqObj.en;
  const subject = `${PCCC_SUBJECT_PREFIX} ${
    isVi
      ? `Kiểm tra PCCC & An ninh (${freqLabel}) — ${resolvedZone} (${todayStr})`
      : `Fire Safety & Security Audit (${freqLabel}) — ${resolvedZone} (${todayStr})`
  }`;

  const activeItems = PCCC_CHECKLIST_ITEMS.filter((item) =>
    selectedChecklistIds.includes(item.id)
  );
  const checklistLines = (activeItems.length > 0 ? activeItems : PCCC_CHECKLIST_ITEMS)
    .map((item, idx) => `${idx + 1}. [ ] ${isVi ? item.vi : item.en}`)
    .join("\n");

  const headerLine = isVi
    ? `Chu kỳ: ${freqLabel} | Khu vực: ${resolvedZone}\nHạng mục kiểm tra bắt buộc:`
    : `Schedule: ${freqLabel} | Area: ${resolvedZone}\nRequired inspection checklist:`;

  const noteBlock = customNotes.trim()
    ? `\n\n${isVi ? "Lưu ý từ Quản lý:" : "Manager notes:"} ${customNotes.trim()}`
    : "";

  return {
    facilityId: Number(facilityId),
    subject,
    description: `${headerLine}\n${checklistLines}${noteBlock}`,
    category: "maintenance",
    priority: priority || "high",
    storageUnitId: null,
    assignToStaffId: assignedStaffId ? Number(assignedStaffId) : null,
    assignToEmployeeId: assignedStaffId ? Number(assignedStaffId) : null,
  };
}

export function formatPcccChecklistReport(itemStatuses = {}, overallNote = "", isVi = true) {
  let passCount = 0;
  let issueCount = 0;

  const lines = PCCC_CHECKLIST_ITEMS.map((item, idx) => {
    const state = itemStatuses[item.id] === "issue" ? "issue" : "pass";
    if (state === "pass") passCount += 1;
    else issueCount += 1;
    const tag =
      state === "pass"
        ? isVi
          ? "[ĐẠT]"
          : "[PASS]"
        : isVi
        ? "[CẦN XỬ LÝ]"
        : "[ISSUE]";
    return `${idx + 1}. ${tag} ${isVi ? item.vi : item.en}`;
  });

  const summaryHeader = isVi
    ? `[BIÊN BẢN KIỂM TRA PCCC & AN NINH ĐỊNH KỲ] Đạt: ${passCount}/${PCCC_CHECKLIST_ITEMS.length} | Cần xử lý: ${issueCount}`
    : `[PERIODIC FIRE SAFETY & SECURITY AUDIT] Passed: ${passCount}/${PCCC_CHECKLIST_ITEMS.length} | Issues: ${issueCount}`;

  const noteLine = overallNote.trim()
    ? `\n\n${isVi ? "Ghi chú thực tế:" : "Field notes:"} ${overallNote.trim()}`
    : "";

  return `${summaryHeader}\n${lines.join("\n")}${noteLine}`;
}
