import { useEffect, useRef, useState, useCallback } from "react";
import { useLanguage } from "../context/LanguageContext";
import { validateVietnamCccd } from "../utils/validation";
import staffCheckInApi from "../services/api/staffCheckInApi";
import StaffAssignUnit from "./StaffAssignUnit";
import QrCameraScanner from "./QrCameraScanner";
import ReportCheckInIssueModal from "./ReportCheckInIssueModal";
import MediaUpload from "./MediaUpload";
import { resolveMediaUrl } from "../utils/mediaUrl";

const DEFAULT_CHECKLIST = [
  { key: "door_lock", itemName: "Door & Electronic Lock", viLabel: "Cửa & Khóa điện tử", condition: "good", notes: "" },
  { key: "interior", itemName: "Interior Cleanliness & Dryness", viLabel: "Vệ sinh & Độ khô ráo bên trong", condition: "good", notes: "" },
];

export default function StaffReservationLookup({ facilityId: propFacilityId = null, onCheckInComplete }) {
  const { t, lang, translateStatus, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const formatMoney = (value) => (value == null ? "—" : formatCurrency(value));
  const [resolvedFacilityId, setResolvedFacilityId] = useState(propFacilityId);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [qrData, setQrData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");
  const [toastMsg, setToastMsg] = useState("");
  const [cameraActive, setCameraActive] = useState(false);

  const [reassignReservationId, setReassignReservationId] = useState(null);
  const [qrReassignOpen, setQrReassignOpen] = useState(false);
  const [issueModalTarget, setIssueModalTarget] = useState(null);

  // Active Counter Check-in Modal / Panel state
  const [checkInTarget, setCheckInTarget] = useState(null);
  const [kycMethod, setKycMethod] = useState("government_id");
  const [documentNumber, setDocumentNumber] = useState("");
  const [fullNameMatched, setFullNameMatched] = useState(true);
  const [kycNotes, setKycNotes] = useState("");
  const [overallCondition, setOverallCondition] = useState("good");
  const [checklistItems, setChecklistItems] = useState(DEFAULT_CHECKLIST);
  const [handoverPhotoUrls, setHandoverPhotoUrls] = useState([]);
  const [handoverNotes, setHandoverNotes] = useState("");
  const [submittingCheckIn, setSubmittingCheckIn] = useState(false);
  const [completedCheckIn, setCompletedCheckIn] = useState(null);

  const requestId = useRef(0);

  useEffect(() => {
    if (propFacilityId) {
      setResolvedFacilityId(Number(propFacilityId));
      return;
    }
    let active = true;
    staffCheckInApi
      .getMyFacility()
      .then((info) => {
        if (active && info?.facilityId) setResolvedFacilityId(Number(info.facilityId));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [propFacilityId]);

  function openCheckInForm(target) {
    setCheckInTarget(target);
    setDocumentNumber("");
    setFullNameMatched(true);
    setKycNotes("");
    setOverallCondition("good");
    setChecklistItems(DEFAULT_CHECKLIST.map((x) => ({ ...x })));
    setHandoverPhotoUrls([]);
    setHandoverNotes("");
    setError("");
  }

  function handleAddHandoverPhoto(uploaded) {
    const url = uploaded?.url || (typeof uploaded === "string" ? uploaded : null);
    if (!url) return;
    setHandoverPhotoUrls((prev) => (prev.includes(url) ? prev : [...prev, url]));
    setError("");
  }

  function handleRemoveHandoverPhoto(index) {
    setHandoverPhotoUrls((prev) => prev.filter((_, i) => i !== index));
  }

  async function verifyQrCode(rawCode) {
    const code = String(rawCode || query || "").trim();
    if (!code) {
      setError(tr("Vui lòng nhập hoặc quét mã QR check-in (định dạng v1...).", "Please enter or scan a check-in QR token (v1... format)."));
      return;
    }
    if (!resolvedFacilityId) {
      setError(tr("Không xác định được cơ sở được phân công.", "Unable to determine your assigned facility."));
      return;
    }

    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    setToastMsg("");
    setQrData(null);
    setSearched(true);

    try {
      const verified = await staffCheckInApi.verifyQr({
        qrToken: code,
        facilityId: Number(resolvedFacilityId),
      });
      if (currentRequest !== requestId.current) return;
      setQrData(verified);
      setResults([]);
      setToastMsg(
        tr(
          `Mã QR hợp lệ cho đơn ${verified?.reservation?.reservationCode || ""}`,
          `Valid QR code for reservation ${verified?.reservation?.reservationCode || ""}`
        )
      );
    } catch (err) {
      if (currentRequest !== requestId.current) return;
      setError(err?.message || tr("Mã QR không hợp lệ hoặc không thuộc cơ sở của bạn.", "Invalid QR code or it does not belong to your facility."));
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  async function search(keyword = query.trim()) {
    const trimmed = String(keyword || "").trim();
    if (!trimmed) {
      setError(tr("Nhập mã đặt chỗ (RSV-...), tên, hoặc số điện thoại khách hàng.", "Enter a reservation code (RSV-...), customer name, or phone number."));
      return;
    }
    if (trimmed.startsWith("v1.")) {
      return verifyQrCode(trimmed);
    }
    if (!resolvedFacilityId) {
      setError(tr("Không xác định được cơ sở được phân công.", "Unable to determine your assigned facility."));
      return;
    }

    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    setToastMsg("");
    setQrData(null);
    setSearched(true);

    try {
      const list = await staffCheckInApi.lookupReservations({
        facilityId: Number(resolvedFacilityId),
        query: trimmed,
        status: "confirmed",
      });
      if (currentRequest !== requestId.current) return;
      setResults(list);
      if (list.length === 0) {
        setToastMsg(tr("Không tìm thấy đơn đặt chỗ đã xác nhận khớp từ khóa.", "No confirmed reservations matched your search."));
      }
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err?.message || tr("Không thể tra cứu đơn đặt chỗ.", "Unable to look up reservations."));
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }

  async function submitCheckInConfirm(event) {
    event.preventDefault();
    if (!checkInTarget) return;
    if (checkInTarget.missingRegisteredCccd) {
      setError(
        tr(
          "Khách hàng chưa đăng ký số CCCD trên hệ thống. Yêu cầu khách cập nhật CCCD (12 chữ số) tại Hồ sơ cá nhân trước khi xác nhận check-in.",
          "Customer has no registered National ID (CCCD) on file. Ask the customer to update their 12-digit CCCD in Profile before completing check-in."
        )
      );
      return;
    }
    const cleanDoc = documentNumber.trim();
    if (!cleanDoc) {
      setError(tr("Vui lòng nhập số CCCD / Hộ chiếu của khách hàng.", "Please enter the customer's ID / Passport number."));
      return;
    }
    if (kycMethod === "government_id") {
      const cccdCheck = validateVietnamCccd(cleanDoc, { isVi });
      if (!cccdCheck.valid) {
        setError(cccdCheck.message);
        return;
      }
    }
    if (!fullNameMatched) {
      setError(tr("Cần xác nhận họ tên giấy tờ khớp với khách hàng đặt chỗ.", "Please confirm the ID document matches the reservation holder."));
      return;
    }
    if (handoverPhotoUrls.length === 0) {
      setError(
        tr(
          "Bắt buộc chụp và tải lên tối thiểu 1 ảnh hiện trạng ô kho trước khi bàn giao để làm căn cứ đối chiếu khi nhận lại kho.",
          "At least 1 pre-handover unit condition photo is required before handover for move-out comparison."
        )
      );
      return;
    }

    setSubmittingCheckIn(true);
    setError("");
    try {
      const res = await staffCheckInApi.confirmCheckIn({
        reservationId: Number(checkInTarget.reservationId),
        overrideUnitId: null,
        identityVerification: {
          method: kycMethod,
          documentNumber: documentNumber.trim(),
          fullNameMatched: Boolean(fullNameMatched),
          notes: kycNotes.trim() || undefined,
        },
        inspection: {
          overallCondition,
          summary: handoverNotes.trim() || "Counter check-in inspection completed.",
          conditionPhotoUrls: handoverPhotoUrls,
          items: checklistItems.map(({ itemName, condition, notes }) => ({ itemName, condition, notes })),
        },
        notes: handoverNotes.trim() || undefined,
      });

      setCompletedCheckIn(res);
      setCheckInTarget(null);
      setHandoverPhotoUrls([]);
      setQrData(null);
      setResults((prev) => prev.filter((r) => r.reservationId !== checkInTarget.reservationId));
      setToastMsg(
        tr(
          `Check-in hoàn tất! Hợp đồng ${res.agreementNo} đang hoạt động tại kho ${res.unitCode}.`,
          `Check-in complete! Agreement ${res.agreementNo} is now active for unit ${res.unitCode}.`
        )
      );
      if (onCheckInComplete) await onCheckInComplete(res);
    } catch (err) {
      setError(err?.message || tr("Không thể hoàn tất bàn giao check-in.", "Unable to complete check-in handover."));
    } finally {
      setSubmittingCheckIn(false);
    }
  }

  function submitSearch(event) {
    event.preventDefault();
    search(query.trim());
  }

  const handleQrScan = useCallback((scannedCode) => {
    setCameraActive(false);
    setQuery(scannedCode);
    if (String(scannedCode).startsWith("v1.")) {
      verifyQrCode(scannedCode);
    } else {
      search(scannedCode);
    }
  }, [resolvedFacilityId, query]);

  return (
    <section className="mt-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-zinc-950 dark:text-zinc-100">qr_code_scanner</span>
          <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
            {t("staff.checkin_handover", "Check-in & Bàn giao tại quầy")}
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setCameraActive((v) => !v)}
          className={`inline-flex h-10 items-center gap-1.5 px-3.5 text-xs font-bold transition-colors cursor-pointer ${
            cameraActive
              ? "rounded-md border border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950"
              : "bastion-chamfer-sm bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6]"
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">
            {cameraActive ? "videocam_off" : "qr_code_scanner"}
          </span>
          <span>{cameraActive ? t("staff_lookup.close_camera_btn", "Đóng Camera") : t("staff_lookup.scan_qr_btn", "Quét mã QR")}</span>
        </button>
      </div>

      {cameraActive && (
        <div className="mt-4 max-w-md mx-auto">
          <QrCameraScanner onScan={handleQrScan} onClose={() => setCameraActive(false)} />
        </div>
      )}

      <form onSubmit={submitSearch} className="mt-3 flex flex-wrap items-end gap-3">
        <label className="min-w-[260px] flex-1 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
          {t("staff_lookup.enter_code", "Mã đặt chỗ (RSV-...) / Tên / SĐT hoặc Token QR (v1...)")}
          <input
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tr("VD: RSV-20261117-00001, SĐT khách, hoặc dán token QR...", "e.g., RSV-20261117-00001, customer phone, or paste QR token...")}
            className="mt-1.5 h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-3 font-mono text-sm text-zinc-950 dark:text-zinc-100 placeholder:font-sans placeholder:text-zinc-400 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
          />
        </label>

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={loading}
            className="h-10 bastion-chamfer-sm bg-[#18181B] px-4 text-xs font-bold text-white transition-colors hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] disabled:opacity-50 cursor-pointer"
          >
            {loading ? t("staff_lookup.searching", "Đang tìm...") : t("staff_lookup.search_action", "Tra cứu")}
          </button>

          <button
            type="button"
            disabled={loading || !query.trim()}
            onClick={() => verifyQrCode(query.trim())}
            className="h-10 rounded-md border border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 px-3.5 text-xs font-bold text-indigo-700 dark:text-indigo-300 transition-colors hover:bg-indigo-100 dark:hover:bg-indigo-950 disabled:opacity-50 cursor-pointer"
          >
            {t("staff_lookup.verify_qr", "Xác minh QR")}
          </button>
        </div>
      </form>

      {toastMsg && (
        <div role="status" className="mt-3 flex items-center gap-2 rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs font-bold text-emerald-800 dark:text-emerald-300">
          <span className="material-symbols-outlined text-[18px] text-emerald-600 dark:text-emerald-400">verified</span>
          <span>{toastMsg}</span>
        </div>
      )}

      {error && <p role="alert" className="mt-3 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs font-semibold text-red-700 dark:text-red-300">{error}</p>}

      {/* 1-Time Issued PIN Display Banner after Atomic Check-in */}
      {completedCheckIn && (
        <div className="mt-4 rounded-lg border-2 border-emerald-500 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-display text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">{tr("Check-in & Bàn giao thành công", "Check-in & Handover Complete")}</div>
              <div className="mt-1 text-sm font-bold text-zinc-950 dark:text-zinc-100">
                {tr("Hợp đồng", "Agreement")} <span className="font-mono tabular-nums">{completedCheckIn.agreementNo}</span> · {tr("Ô kho", "Unit")} <span className="font-mono tabular-nums">{completedCheckIn.unitCode}</span> ({translateStatus ? translateStatus(completedCheckIn.unitStatus) : completedCheckIn.unitStatus})
              </div>
              <div className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                {tr("Mã PIN 6 số dùng 1 lần để mở khóa thông minh (vui lòng cấp trực tiếp cho khách):", "One-time 6-digit Smart Lock PIN (provide directly to the customer):")}
              </div>
              {Array.isArray(completedCheckIn.conditionPhotoUrls) && completedCheckIn.conditionPhotoUrls.length > 0 && (
                <div className="mt-1.5 inline-flex items-center gap-1 rounded-sm border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#121216] px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <span className="material-symbols-outlined text-[14px]">photo_camera</span>
                  {tr(
                    `Đã lưu ${completedCheckIn.conditionPhotoUrls.length} ảnh hiện trạng trước bàn giao`,
                    `Saved ${completedCheckIn.conditionPhotoUrls.length} pre-handover baseline photo(s)`
                  )}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="rounded-md bg-white dark:bg-[#121216] px-4 py-2 font-mono tabular-nums text-2xl font-black tracking-[0.25em] text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
                {completedCheckIn.issuedPin}
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(completedCheckIn.issuedPin);
                  setToastMsg(tr("Đã sao chép mã PIN.", "PIN copied to clipboard."));
                }}
                className="h-10 whitespace-nowrap rounded-md border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#18181B] px-3.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition-colors cursor-pointer"
              >
                {tr("Sao chép PIN", "Copy PIN")}
              </button>
              <button
                type="button"
                onClick={() => setCompletedCheckIn(null)}
                className="h-10 rounded-md px-2.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 whitespace-nowrap cursor-pointer"
              >
                {t("common.close", tr("Đóng", "Close"))}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Verified Check-in QR Card */}
      {qrData && (
        <div className="mt-4 rounded-lg border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/40 dark:bg-indigo-950/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200/70 dark:border-indigo-900/60 pb-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-indigo-600 dark:text-indigo-400 text-[22px]">verified_user</span>
              <div>
                <h3 className="font-display font-bold text-zinc-950 dark:text-zinc-100 text-sm">
                  {tr("QR Hợp lệ · Đơn", "Valid QR · Reservation")} <span className="font-mono tabular-nums">{qrData.reservation?.reservationCode}</span>
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">
                  {tr("Khách hàng:", "Customer:")} {qrData.customer?.fullName} (<span className="font-mono tabular-nums">{qrData.customer?.phoneNumber || "—"}</span>)
                </p>
              </div>
            </div>
            <span className="whitespace-nowrap rounded-md border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 uppercase">
              {translateStatus ? translateStatus(qrData.reservation?.status) : qrData.reservation?.status}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-3 space-y-1">
              <div className="font-display font-bold text-zinc-950 dark:text-zinc-100">{tr("Thông tin khách hàng", "Customer Information")}</div>
              <div className="font-semibold text-zinc-900 dark:text-zinc-200">{qrData.customer?.fullName}</div>
              <div className="text-zinc-600 dark:text-zinc-400">{tr("SĐT:", "Phone:")} <span className="font-mono tabular-nums">{qrData.customer?.phoneNumber || "—"}</span></div>
              <div className="text-zinc-600 dark:text-zinc-400">{tr("CCCD đăng ký:", "Registered ID:")} <strong className="font-mono tabular-nums text-zinc-950 dark:text-zinc-100">{qrData.customer?.identityNumberMasked || "—"}</strong></div>
              <div className="text-zinc-600 dark:text-zinc-400 truncate">Email: {qrData.customer?.email || "—"}</div>
            </div>

            <div className="rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-3 space-y-1">
              <div className="font-display font-bold text-zinc-950 dark:text-zinc-100">{tr("Ô kho & Hợp đồng", "Unit & Agreement")}</div>
              <div className="text-zinc-700 dark:text-zinc-300">{tr("Ô kho:", "Unit:")} <strong className="font-mono tabular-nums text-zinc-950 dark:text-zinc-100">{qrData.unit?.unitCode || tr("Chưa gán", "Unassigned")}</strong> ({qrData.unit?.unitTypeName || "—"})</div>
              <div className="text-zinc-700 dark:text-zinc-300">{tr("Hợp đồng:", "Agreement:")} <strong className="font-mono tabular-nums text-zinc-950 dark:text-zinc-100">{qrData.agreement?.agreementNo || tr("Bản nháp", "Draft")}</strong></div>
              <div className="text-zinc-600 dark:text-zinc-400">{tr("Thời hạn:", "Period:")} <span className="font-mono tabular-nums">{qrData.reservation?.startDate} → {qrData.reservation?.endDate}</span></div>
            </div>
          </div>

          {Array.isArray(qrData.availableBackupUnits) && qrData.availableBackupUnits.length > 0 && (
            <div className="mt-3 rounded-md border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs">
              <div className="font-bold text-amber-900 dark:text-amber-300 mb-1.5">
                {tr(
                  `Ô kho dự phòng cùng loại & kích thước (${qrData.availableBackupUnits.length} ô sẵn sàng):`,
                  `Backup units of same type & size (${qrData.availableBackupUnits.length} available):`
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {qrData.availableBackupUnits.slice(0, 8).map((bu) => (
                  <button
                    key={bu.unitId}
                    type="button"
                    onClick={async () => {
                      try {
                        setLoading(true);
                        await staffCheckInApi.assignUnit(qrData.reservation.reservationId, {
                          storageUnitId: bu.unitId,
                          reason: tr("Đổi sang ô kho dự phòng tại quầy", "Switched to backup unit at counter"),
                        });
                        setToastMsg(tr(`Đã đổi sang ô kho dự phòng ${bu.unitCode}.`, `Switched to backup unit ${bu.unitCode}.`));
                        await verifyQrCode(query);
                      } catch (err) {
                        setError(err?.message || tr("Không thể đổi ô kho dự phòng.", "Unable to switch to backup unit."));
                      } finally {
                        setLoading(false);
                      }
                    }}
                    className="h-9 whitespace-nowrap rounded-md border border-amber-300 dark:border-amber-800 bg-white dark:bg-[#18181B] px-2.5 font-semibold text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                  >
                    {tr("Đổi sang", "Switch to")} <span className="font-mono tabular-nums">{bu.unitCode}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-indigo-200/70 dark:border-indigo-900/60 pt-3">
            <button
              type="button"
              onClick={() =>
                setIssueModalTarget({
                  facilityId: qrData.unit?.facilityId || resolvedFacilityId,
                  reservationId: qrData.reservation?.reservationId,
                  agreementId: qrData.agreement?.agreementId,
                  storageUnitId: qrData.unit?.unitId,
                  unitCode: qrData.unit?.unitCode,
                  agreementNo: qrData.agreement?.agreementNo,
                  customerName: qrData.customer?.fullName,
                })
              }
              className="h-10 whitespace-nowrap rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors cursor-pointer"
            >
              {tr("Báo sự cố", "Report Issue")}
            </button>

            <button
              type="button"
              onClick={() => setQrReassignOpen((v) => !v)}
              className="inline-flex h-10 items-center gap-1 whitespace-nowrap rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
              <span>{qrReassignOpen ? tr("Đóng đổi kho", "Close Reassign") : tr("Đổi ô kho", "Reassign Unit")}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openCheckInForm({
                  reservationId: qrData.reservation?.reservationId,
                  reservationCode: qrData.reservation?.reservationCode,
                  customerName: qrData.customer?.fullName,
                  unitCode: qrData.unit?.unitCode,
                  missingRegisteredCccd: !qrData.customer?.identityNumber && !qrData.customer?.identityNumberMasked,
                })
              }
              className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#047857] px-4 text-xs font-bold text-white hover:bg-[#065f46] transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">how_to_reg</span>
              <span>{tr("Tiến hành KYC & Bàn giao", "Proceed to KYC & Handover")}</span>
            </button>
          </div>

          {qrReassignOpen && qrData.reservation?.reservationId && (
            <div className="mt-2 rounded-md border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-2.5">
              <StaffAssignUnit
                reservationId={qrData.reservation.reservationId}
                facilityId={qrData.unit?.facilityId || resolvedFacilityId}
                unitTypeId={qrData.availableBackupUnits?.[0]?.unitTypeId}
                currentUnitCode={qrData.unit?.unitCode}
                onAssigned={async () => {
                  setQrReassignOpen(false);
                  await verifyQrCode(query);
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Counter KYC + Inspection Check-in Panel */}
      {checkInTarget && (
        <form onSubmit={submitCheckInConfirm} className="mt-4 rounded-lg border border-emerald-300 bg-emerald-50/45 p-4 sm:p-5 space-y-4 dark:border-emerald-800/80 dark:bg-emerald-950/20">
          <div className="flex items-start justify-between gap-3 border-b border-emerald-200 pb-3 dark:border-emerald-900/70">
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                {tr("Xác thực KYC & Bàn giao kho ·", "KYC Verification & Handover ·")} {checkInTarget.reservationCode}
              </h3>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                {tr("Khách hàng:", "Customer:")} {checkInTarget.customerName} · {tr("Ô kho:", "Unit:")} {checkInTarget.unitCode || tr("Chưa gán", "Unassigned")}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCheckInTarget(null)}
              className="rounded-md px-2 py-1 text-xs font-semibold text-zinc-600 transition-colors hover:bg-emerald-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white whitespace-nowrap cursor-pointer"
            >
              {t("common.cancel", tr("Hủy", "Cancel"))}
            </button>
          </div>

          {checkInTarget.missingRegisteredCccd && (
            <div
              role="alert"
              className="rounded-md border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-semibold text-[#DC2626] dark:border-red-800 dark:bg-red-950/40 dark:text-[#FDA4AF]"
            >
              {tr(
                "Cảnh báo KYC: Tài khoản khách hàng chưa có số CCCD đăng ký trên hệ thống. Không thể nhập số ngẫu nhiên để xác nhận — vui lòng yêu cầu khách cập nhật CCCD 12 số tại Hồ sơ cá nhân trước.",
                "KYC Block: Customer has not registered a National ID (CCCD) on their profile. Random numbers cannot be accepted — ask the customer to update their 12-digit CCCD in Profile first."
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 items-end text-xs">
            <label className="flex min-w-0 flex-col gap-1.5 font-semibold text-zinc-700 dark:text-zinc-300">
              <span className="leading-snug">{tr("Loại giấy tờ (KYC)", "Document Type (KYC)")}</span>
              <select
                value={kycMethod}
                onChange={(e) => setKycMethod(e.target.value)}
                className="h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-medium text-zinc-950 outline-none transition-colors focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
              >
                <option value="government_id">{tr("CCCD / CMND", "National ID / Citizen ID")}</option>
                <option value="passport">{tr("Hộ chiếu", "Passport")}</option>
                <option value="digital_identity">{tr("VNeID / Định danh số", "VNeID / Digital ID")}</option>
                <option value="manual">{tr("Xác minh trực tiếp", "In-person verification")}</option>
              </select>
            </label>

            <label className="flex min-w-0 flex-col gap-1.5 font-semibold text-zinc-700 dark:text-zinc-300">
              <span className="leading-snug">{tr("Số giấy tờ (CCCD / Hộ chiếu)", "Document Number (ID / Passport)")}</span>
              <input
                required
                value={documentNumber}
                onChange={(e) => setDocumentNumber(e.target.value)}
                placeholder={tr("VD: 079200008901", "e.g., 079200008901")}
                className="h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 font-mono text-xs font-medium text-zinc-950 placeholder:font-sans placeholder:text-zinc-400 outline-none transition-colors focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
              />
            </label>

            <label className="flex min-w-0 flex-col gap-1.5 font-semibold text-zinc-700 sm:col-span-2 xl:col-span-1 dark:text-zinc-300">
              <span className="leading-snug">{tr("Tình trạng kho bàn giao", "Handover Unit Condition")}</span>
              <select
                value={overallCondition}
                onChange={(e) => setOverallCondition(e.target.value)}
                className="h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-medium text-zinc-950 outline-none transition-colors focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
              >
                <option value="good">{tr("Tốt", "Good")}</option>
                <option value="acceptable">{tr("Đạt yêu cầu", "Acceptable")}</option>
                <option value="damaged">{tr("Có hư hỏng nhẹ", "Minor Damage")}</option>
              </select>
            </label>
          </div>

          <label className="flex items-start gap-2.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={fullNameMatched}
              onChange={(e) => setFullNameMatched(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded-xs accent-emerald-600"
            />
            <span className="leading-snug">{tr("Xác nhận ảnh & họ tên trên giấy tờ khớp với tài khoản đặt chỗ", "Confirm photo & full name on ID match the reservation account")}</span>
          </label>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
            {checklistItems.map((item, idx) => (
              <div key={item.key || item.itemName} className="flex items-center justify-between gap-3 rounded-md border border-[#D4D7DF] bg-white px-3 py-2.5 dark:border-zinc-700 dark:bg-[#121216]">
                <span className="min-w-0 font-medium leading-snug text-zinc-800 dark:text-zinc-200">{isVi ? (item.viLabel || item.itemName) : item.itemName}</span>
                <select
                  value={item.condition}
                  onChange={(e) =>
                    setChecklistItems((prev) =>
                      prev.map((p, i) => (i === idx ? { ...p, condition: e.target.value } : p))
                    )
                  }
                  className="h-8 w-[108px] shrink-0 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-2 text-xs font-medium text-zinc-900 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                >
                  <option value="good">{tr("Tốt", "Good")}</option>
                  <option value="acceptable">{tr("Đạt yêu cầu", "Acceptable")}</option>
                  <option value="damaged">{tr("Hư hỏng", "Damaged")}</option>
                  <option value="missing">{tr("Thiếu", "Missing")}</option>
                </select>
              </div>
            ))}
          </div>

          {/* Mandatory Pre-Handover Unit Condition Photos */}
          <div className="rounded-md border border-emerald-300 dark:border-emerald-800/80 bg-white dark:bg-[#121216] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-display text-xs font-bold uppercase tracking-wide text-zinc-950 dark:text-zinc-100 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-emerald-600 dark:text-emerald-400">photo_camera</span>
                  <span>
                    {tr("Ảnh chụp hiện trạng ô kho trước khi bàn giao", "Pre-Handover Unit Condition Photos")}{" "}
                    <span className="text-rose-600 dark:text-rose-400">*</span>
                  </span>
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  {tr(
                    "Bắt buộc tối thiểu 1 ảnh ô kho trống (cửa, khóa, sàn, tường) làm mốc đối chiếu khi khách trả kho. Sau bàn giao hệ thống không quản lý đồ đạc khách cất bên trong.",
                    "Minimum 1 photo of the empty unit (door, lock, floor, walls) is required as the visual baseline for move-out comparison. Post-handover contents are self-managed by the customer."
                  )}
                </p>
              </div>
              <span
                className={`whitespace-nowrap rounded-sm border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                  handoverPhotoUrls.length > 0
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
                }`}
              >
                {handoverPhotoUrls.length > 0
                  ? tr(`${handoverPhotoUrls.length} ảnh đã tải`, `${handoverPhotoUrls.length} uploaded`)
                  : tr("Bắt buộc ≥ 1 ảnh", "Min 1 required")}
              </span>
            </div>

            <MediaUpload
              label={tr("Chụp / Tải lên ảnh hiện trạng ô kho trước bàn giao", "Upload pre-handover unit condition photos")}
              accept="image/*"
              multiple
              dropzone
              disabled={submittingCheckIn}
              onUploaded={handleAddHandoverPhoto}
            />

            {handoverPhotoUrls.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 pt-1">
                {handoverPhotoUrls.map((rawUrl, idx) => {
                  const src = resolveMediaUrl(rawUrl) || rawUrl;
                  return (
                    <div
                      key={rawUrl}
                      className="group relative aspect-square overflow-hidden rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B]"
                    >
                      <a href={src} target="_blank" rel="noopener noreferrer" className="block h-full w-full">
                        <img
                          src={src}
                          alt={tr(`Ảnh bàn giao #${idx + 1}`, `Handover photo #${idx + 1}`)}
                          className="h-full w-full object-cover"
                        />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleRemoveHandoverPhoto(idx)}
                        className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                        title={tr("Xóa ảnh", "Remove photo")}
                      >
                        <span className="material-symbols-outlined text-[13px]">close</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <input
              type="text"
              value={kycNotes}
              onChange={(e) => setKycNotes(e.target.value)}
              placeholder={tr("Ghi chú xác minh CCCD (tùy chọn)", "KYC verification notes (optional)")}
              className="h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 text-xs text-zinc-950 placeholder:text-zinc-400 outline-none transition-colors focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
            />
            <input
              type="text"
              value={handoverNotes}
              onChange={(e) => setHandoverNotes(e.target.value)}
              placeholder={tr("Ghi chú biên bản bàn giao (tùy chọn)", "Handover inspection notes (optional)")}
              className="h-10 w-full rounded-md border border-[#D4D7DF] bg-white px-3 text-xs text-zinc-950 placeholder:text-zinc-400 outline-none transition-colors focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="submit"
              disabled={submittingCheckIn}
              className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#047857] px-5 text-xs font-bold text-white transition-colors hover:bg-[#065f46] disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">check_circle</span>
              <span>{submittingCheckIn ? tr("Đang kích hoạt...", "Activating...") : tr("Hoàn tất bàn giao & Cấp mã PIN", "Complete Handover & Issue PIN")}</span>
            </button>
          </div>
        </form>
      )}

      {/* Lookup Reservation List */}
      {searched && results.length > 0 && (
        <div className="mt-4 grid gap-3">
          {results.map((item) => {
            const isReassignOpen = reassignReservationId === item.reservationId;
            return (
              <article key={item.reservationId} className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <strong className="font-mono tabular-nums text-sm font-bold text-zinc-950 dark:text-zinc-100">{item.reservationCode}</strong>
                    <span className="whitespace-nowrap rounded-md border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                      {translateStatus ? translateStatus(item.status) : item.status}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{formatMoney(item.quotedTotal)}</span>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-200">{item.customerName}</span>
                  <span className="text-right font-mono tabular-nums text-zinc-500 dark:text-zinc-400">{item.customerPhone || "—"}</span>
                  <span className="text-zinc-600 dark:text-zinc-400">
                    {tr("Ô kho:", "Unit:")} <strong className="font-mono tabular-nums text-zinc-950 dark:text-zinc-100">{item.assignedUnitCode || tr("Chưa gán", "Unassigned")}</strong> ({item.unitTypeName})
                  </span>
                  <span className="text-right font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    {item.startDate} → {item.endDate}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap justify-end gap-2 border-t border-[#E4E6EC] dark:border-zinc-800 pt-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setIssueModalTarget({
                        facilityId: item.facilityId || resolvedFacilityId,
                        reservationId: item.reservationId,
                        storageUnitId: item.assignedUnitId,
                        unitCode: item.assignedUnitCode,
                        customerName: item.customerName,
                      })
                    }
                    className="h-10 whitespace-nowrap rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors cursor-pointer"
                  >
                    {tr("Báo sự cố", "Report Issue")}
                  </button>

                  <button
                    type="button"
                    onClick={() => setReassignReservationId(isReassignOpen ? null : item.reservationId)}
                    className="inline-flex h-10 items-center gap-1 whitespace-nowrap rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">swap_horiz</span>
                    <span>{isReassignOpen ? tr("Đóng đổi kho", "Close Reassign") : tr("Đổi ô kho", "Reassign Unit")}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      openCheckInForm({
                        reservationId: item.reservationId,
                        reservationCode: item.reservationCode,
                        customerName: item.customerName,
                        unitCode: item.assignedUnitCode,
                      })
                    }
                    className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#047857] px-3.5 text-xs font-bold text-white hover:bg-[#065f46] transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">how_to_reg</span>
                    <span>{tr("KYC & Bàn giao", "KYC & Handover")}</span>
                  </button>
                </div>

                {(isReassignOpen || !item.assignedUnitCode) && (
                  <div className="mt-3 rounded-md border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-2.5">
                    <StaffAssignUnit
                      reservationId={item.reservationId}
                      facilityId={item.facilityId}
                      unitTypeId={item.unitTypeId}
                      currentUnitCode={item.assignedUnitCode}
                      onAssigned={async () => {
                        setReassignReservationId(null);
                        await search(query.trim() || item.reservationCode);
                      }}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ReportCheckInIssueModal
        target={issueModalTarget}
        isOpen={Boolean(issueModalTarget)}
        onClose={() => setIssueModalTarget(null)}
        onSuccess={() => {
          setToastMsg(tr("Đã tạo ticket báo sự cố check-in thành công.", "Check-in issue ticket created successfully."));
        }}
        isStaff
      />
    </section>
  );
}
