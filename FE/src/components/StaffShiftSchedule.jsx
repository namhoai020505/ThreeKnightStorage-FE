import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../hooks/useAuth";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  X,
  XCircle,
} from "lucide-react";
import { CardSkeleton } from "./SkeletonLoader";
import EmptyState from "./EmptyState";
import staffShiftService from "../api/staffShiftService";

const DEFAULT_CUTOFF_HOURS = 12;

const SWAP_STATUS_META = {
  pending_peer: {
    labelVi: "Chờ đồng nghiệp",
    labelEn: "Pending Peer",
    cls: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-900",
  },
  peer_accepted: {
    labelVi: "Chờ Manager duyệt",
    labelEn: "Pending Manager",
    cls: "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-900",
  },
  peer_rejected: {
    labelVi: "Đồng nghiệp từ chối",
    labelEn: "Peer Rejected",
    cls: "bg-[#F4F5F8] dark:bg-[#121216] text-zinc-600 dark:text-zinc-400 border-[#D4D7DF] dark:border-zinc-700",
  },
  manager_approved: {
    labelVi: "Đã đổi ca",
    labelEn: "Approved & Swapped",
    cls: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900",
  },
  manager_rejected: {
    labelVi: "Manager từ chối",
    labelEn: "Manager Rejected",
    cls: "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-900",
  },
  cancelled: {
    labelVi: "Đã hủy",
    labelEn: "Cancelled",
    cls: "bg-[#F4F5F8] dark:bg-[#121216] text-zinc-500 dark:text-zinc-400 border-[#D4D7DF] dark:border-zinc-700",
  },
};

function formatTime(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-GB", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function formatDateTimeLocal(isoString, isVi = true) {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString(isVi ? "vi-VN" : "en-US", { dateStyle: "short", timeStyle: "short" });
}

function getShiftDateBlock(isoString, isVi = true) {
  if (!isoString) return { weekday: "—", dayMonth: "—" };
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return { weekday: "—", dayMonth: "—" };
  const weekdaysVi = ["CHỦ NHẬT", "THỨ 2", "THỨ 3", "THỨ 4", "THỨ 5", "THỨ 6", "THỨ 7"];
  const weekdaysEn = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
  const weekday = (isVi ? weekdaysVi : weekdaysEn)[d.getUTCDay()];
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  return { weekday, dayMonth: `${day}/${month}` };
}

function isToday(isoString) {
  if (!isoString) return false;
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getUTCDate() === now.getUTCDate() &&
    d.getUTCMonth() === now.getUTCMonth() &&
    d.getUTCFullYear() === now.getUTCFullYear()
  );
}

function formatShiftName(name, isVi = true) {
  if (!name) return isVi ? "Ca trực" : "Standard Shift";
  const lower = name.toLowerCase();
  if (lower.includes("morning") || lower.includes("sáng")) return isVi ? "Ca sáng" : "Morning Shift";
  if (lower.includes("afternoon") || lower.includes("chiều")) return isVi ? "Ca chiều" : "Afternoon Shift";
  if (lower.includes("night") || lower.includes("tối")) return isVi ? "Ca tối" : "Night Shift";
  return name;
}

export default function StaffShiftSchedule({ facilityId, timetable = false }) {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const isVi = lang === "vi";
  const currentUserId = Number(user?.userId || user?.id || 0);

  const [shifts, setShifts] = useState([]);
  const [swaps, setSwaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [swapsLoading, setSwapsLoading] = useState(false);
  const [error, setError] = useState("");
  const [swapNotice, setSwapNotice] = useState("");
  const [swapError, setSwapError] = useState("");

  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });

  // Shift Swap tabs & action states
  const [swapTab, setSwapTab] = useState("received"); // "received" | "sent"
  const [peerNotes, setPeerNotes] = useState({});
  const [actingSwapId, setActingSwapId] = useState(null);

  // Create Shift Swap modal
  const [swapModalShift, setSwapModalShift] = useState(null);
  const [swapCandidates, setSwapCandidates] = useState([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [candidatesError, setCandidatesError] = useState("");
  const [sameDayOnly, setSameDayOnly] = useState(true);
  const [selectedCandidateKey, setSelectedCandidateKey] = useState("");
  const [swapReason, setSwapReason] = useState("");
  const [creatingSwap, setCreatingSwap] = useState(false);
  const [modalError, setModalError] = useState("");

  const loadShifts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await staffShiftService.getMyShifts({ facilityId });
      setShifts(data || []);
    } catch (err) {
      setError(err?.message || (isVi ? "Không thể tải lịch ca trực." : "Unable to load shift schedule."));
    } finally {
      setLoading(false);
    }
  }, [facilityId, isVi]);

  const loadSwaps = useCallback(async () => {
    setSwapsLoading(true);
    try {
      const data = await staffShiftService.getShiftSwaps({ facilityId });
      setSwaps(data || []);
    } catch {
      setSwaps([]);
    } finally {
      setSwapsLoading(false);
    }
  }, [facilityId]);

  useEffect(() => {
    loadShifts();
    if (!timetable) {
      loadSwaps();
    }
  }, [loadShifts, loadSwaps, timetable]);

  const receivedSwaps = useMemo(
    () => swaps.filter((s) => Number(s.targetEmployeeId) === currentUserId),
    [swaps, currentUserId]
  );
  const sentSwaps = useMemo(
    () => swaps.filter((s) => Number(s.requesterEmployeeId) === currentUserId),
    [swaps, currentUserId]
  );
  const pendingReceivedCount = useMemo(
    () => receivedSwaps.filter((s) => String(s.status || "").toLowerCase() === "pending_peer").length,
    [receivedSwaps]
  );

  const selectedCandidate = useMemo(() => {
    if (!selectedCandidateKey) return null;
    return (
      swapCandidates.find(
        (c) => `${c.employeeId}:${c.shiftId}` === selectedCandidateKey
      ) || null
    );
  }, [swapCandidates, selectedCandidateKey]);

  // Fetch same-facility colleagues with eligible shifts when swap modal opens or date scope toggles
  useEffect(() => {
    if (!swapModalShift?.shiftId) return;
    let cancelled = false;
    setCandidatesLoading(true);
    setCandidatesError("");
    setSelectedCandidateKey("");

    staffShiftService
      .getSwapCandidates(swapModalShift.shiftId, { sameDayOnly })
      .then((list) => {
        if (cancelled) return;
        setSwapCandidates(list);
        if (list.length === 1) {
          setSelectedCandidateKey(`${list[0].employeeId}:${list[0].shiftId}`);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setSwapCandidates([]);
        setCandidatesError(
          err?.message ||
            (isVi
              ? "Không thể tải danh sách đồng nghiệp có ca trực phù hợp."
              : "Unable to load eligible colleague shifts.")
        );
      })
      .finally(() => {
        if (!cancelled) setCandidatesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [swapModalShift, sameDayOnly, isVi]);

  // Open 1-1 swap modal for a specific scheduled shift
  function openSwapModal(shift) {
    setSameDayOnly(true);
    setSwapCandidates([]);
    setCandidatesError("");
    setSelectedCandidateKey("");
    setSwapReason("");
    setModalError("");
    setSwapModalShift(shift);
  }

  async function handleCreateSwap(e) {
    e.preventDefault();
    if (!swapModalShift) return;
    setModalError("");

    if (!selectedCandidate) {
      setModalError(
        isVi
          ? "Vui lòng chọn đồng nghiệp và ca trực muốn đổi ngang."
          : "Please select a colleague and their shift to swap with."
      );
      return;
    }
    if (!swapReason.trim()) {
      setModalError(isVi ? "Vui lòng nhập lý do xin đổi ca." : "Please provide a reason.");
      return;
    }

    setCreatingSwap(true);
    try {
      await staffShiftService.createShiftSwap({
        requesterShiftId: Number(swapModalShift.shiftId),
        targetShiftId: Number(selectedCandidate.shiftId),
        targetEmployeeId: Number(selectedCandidate.employeeId),
        reason: swapReason.trim(),
      });
      setSwapModalShift(null);
      setSwapTab("sent");
      setSwapNotice(
        isVi
          ? "Đã gửi yêu cầu đổi ca ngang 1-1 — đang chờ đồng nghiệp xác nhận."
          : "1-1 shift swap request sent — awaiting colleague confirmation."
      );
      setTimeout(() => setSwapNotice(""), 4500);
      await loadSwaps();
    } catch (err) {
      // Hiển thị trực tiếp error.message từ BE (tự khớp cutoff giờ động cấu hình trên BE)
      setModalError(err?.message || (isVi ? "Không thể tạo yêu cầu đổi ca." : "Failed to create swap request."));
    } finally {
      setCreatingSwap(false);
    }
  }

  async function handleRespondSwap(swapId, accept) {
    setActingSwapId(swapId);
    setSwapError("");
    setSwapNotice("");
    try {
      await staffShiftService.respondShiftSwap(swapId, {
        accept,
        note: (peerNotes[swapId] || "").trim() || undefined,
      });
      setSwapNotice(
        accept
          ? isVi
            ? "Đã chấp thuận lời mời đổi ca — yêu cầu đã chuyển lên Manager duyệt."
            : "Swap accepted — forwarded to Facility Manager for final approval."
          : isVi
          ? "Đã từ chối lời mời đổi ca."
          : "Swap request declined."
      );
      setTimeout(() => setSwapNotice(""), 4500);
      await Promise.all([loadSwaps(), loadShifts()]);
    } catch (err) {
      setSwapError(err?.message || (isVi ? "Không thể phản hồi yêu cầu đổi ca." : "Failed to respond."));
    } finally {
      setActingSwapId(null);
    }
  }

  async function handleCancelSwap(swapId) {
    setActingSwapId(swapId);
    setSwapError("");
    setSwapNotice("");
    try {
      await staffShiftService.cancelShiftSwap(swapId);
      setSwapNotice(isVi ? "Đã hủy yêu cầu đổi ca." : "Shift swap request cancelled.");
      setTimeout(() => setSwapNotice(""), 4000);
      await loadSwaps();
    } catch (err) {
      setSwapError(err?.message || (isVi ? "Không thể hủy yêu cầu đổi ca." : "Failed to cancel request."));
    } finally {
      setActingSwapId(null);
    }
  }

  const now = new Date();
  const visibleSwaps = swapTab === "received" ? receivedSwaps : sentSwaps;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4 sm:p-5 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-zinc-950 dark:text-zinc-100">
              calendar_clock
            </span>
            <h2 className="font-display text-sm font-bold uppercase tracking-wider text-zinc-950 dark:text-zinc-100">
              {t("staff_shifts.title", "Lịch trực ca làm việc")}
            </h2>
            {currentUserId > 0 && !timetable && (
              <span className="whitespace-nowrap rounded-md bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 font-mono tabular-nums text-[10px] font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-900">
                {isVi ? "Mã NV" : "My ID"}: #{currentUserId}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-md bg-[#F4F5F8] dark:bg-[#121216] border border-[#E4E6EC] dark:border-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">
              <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{shifts.length}</span> {isVi ? "ca trực" : "shifts"}
            </span>
            <button
              type="button"
              onClick={() => {
                loadShifts();
                if (!timetable) loadSwaps();
              }}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span className={`material-symbols-outlined text-[15px] ${loading ? "animate-spin" : ""}`}>
                refresh
              </span>
              {loading ? t("common.loading", "Đang tải...") : t("common.refresh", "Làm mới")}
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs font-medium text-rose-800 dark:text-rose-200">
            <span className="material-symbols-outlined text-[16px] text-rose-600 dark:text-rose-400">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* List / Timetable */}
        {loading ? (
          <CardSkeleton count={3} />
        ) : shifts.length === 0 ? (
          <EmptyState
            icon="event_busy"
            title={t("staff_shifts.no_shifts", "Chưa có ca trực nào")}
            description={t("staff_shifts.no_shifts_desc", "Quản lý cơ sở chưa phân công ca làm việc.")}
          />
        ) : timetable ? (() => {
          const year = viewDate.getFullYear();
          const month = viewDate.getMonth();
          const firstDay = new Date(year, month, 1);
          const startOffset = (firstDay.getDay() + 6) % 7;
          const daysInMonth = new Date(year, month + 1, 0).getDate();
          const prevMonthDays = new Date(year, month, 0).getDate();

          const shiftsByDay = {};
          shifts.forEach((s) => {
            const d = new Date(s.startsAt);
            if (Number.isNaN(d.getTime())) return;
            const k = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
            if (!shiftsByDay[k]) shiftsByDay[k] = [];
            shiftsByDay[k].push(s);
          });

          const cells = [];
          for (let i = 0; i < 42; i++) {
            const dayNum = i - startOffset + 1;
            let cellDate;
            let inMonth = true;
            if (dayNum <= 0) {
              cellDate = new Date(year, month - 1, prevMonthDays + dayNum);
              inMonth = false;
            } else if (dayNum > daysInMonth) {
              cellDate = new Date(year, month + 1, dayNum - daysInMonth);
              inMonth = false;
            } else {
              cellDate = new Date(year, month, dayNum);
            }
            const key = `${cellDate.getFullYear()}-${String(cellDate.getMonth() + 1).padStart(2, "0")}-${String(cellDate.getDate()).padStart(2, "0")}`;
            cells.push({ day: cellDate.getDate(), key, inMonth, dayShifts: shiftsByDay[key] || [] });
          }

          const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
          const selectedShifts = shiftsByDay[selectedDayKey] || [];
          const monthLabel = isVi
            ? `Tháng ${month + 1}, ${year}`
            : viewDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
          const dayHeaders = isVi ? ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] : ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

          return (
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="font-display text-xs font-bold text-zinc-950 dark:text-zinc-100">{monthLabel}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setViewDate(new Date(year, month - 1, 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 cursor-pointer"
                    title={isVi ? "Tháng trước" : "Previous month"}
                  >
                    <span className="material-symbols-outlined text-[16px]">keyboard_arrow_up</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewDate(new Date(year, month + 1, 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 cursor-pointer"
                    title={isVi ? "Tháng sau" : "Next month"}
                  >
                    <span className="material-symbols-outlined text-[16px]">keyboard_arrow_down</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                {dayHeaders.map((h) => (
                  <div key={h} className="py-1">{h}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {cells.map((c) => {
                  const isTodayCell = c.key === todayKey;
                  const isSelected = c.key === selectedDayKey;
                  const hasShift = c.dayShifts.length > 0;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setSelectedDayKey(c.key)}
                      className={`relative flex h-9 flex-col items-center justify-center rounded-md font-mono tabular-nums transition-colors cursor-pointer ${
                        isTodayCell
                          ? "bg-[#18181B] dark:bg-[#2563EB] font-bold text-white"
                          : isSelected
                          ? "bg-indigo-50 dark:bg-indigo-950/70 font-bold text-indigo-900 dark:text-indigo-200 border border-[#2563EB]"
                          : c.inMonth
                          ? "text-zinc-800 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800"
                          : "text-zinc-300 dark:text-zinc-600 hover:bg-[#F4F5F8]/60 dark:hover:bg-zinc-800/50"
                      }`}
                    >
                      <span>{c.day}</span>
                      {hasShift && (
                        <span
                          className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                            isTodayCell ? "bg-emerald-400" : "bg-[#2563EB]"
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-3 text-xs">
                <div className="font-display font-bold text-zinc-800 dark:text-zinc-200 mb-1.5">
                  {isVi ? `Ca trực ngày ${selectedDayKey.split("-").reverse().join("/")}` : `Shifts on ${selectedDayKey}`}
                </div>
                {selectedShifts.length === 0 ? (
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{isVi ? "Không có ca trực trong ngày này." : "No shifts scheduled."}</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedShifts.map((s) => (
                      <div key={`${s.shiftId}-${s.startsAt}`} className="flex items-center justify-between rounded-md bg-white dark:bg-[#18181B] px-2.5 py-1.5 border border-[#D4D7DF] dark:border-zinc-800">
                        <span className="font-semibold text-zinc-950 dark:text-zinc-100">
                          {formatShiftName(s.shiftName, isVi)}{" "}
                          <span className="font-mono tabular-nums text-[10px] text-zinc-400">#{s.shiftId}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-zinc-600 dark:text-zinc-400">{formatTime(s.startsAt)} - {formatTime(s.endsAt)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })() : (
          <div className="space-y-3">
            {shifts.map((shift) => {
              const today = isToday(shift.startsAt);
              const shiftStartDate = new Date(shift.startsAt);
              const shiftEndDate = new Date(shift.endsAt);

              let statusType = "upcoming";
              if (now > shiftEndDate) {
                statusType = "past";
              } else if (now >= shiftStartDate && now <= shiftEndDate) {
                statusType = "current";
              }

              const isCurrent = statusType === "current";
              const isPast = statusType === "past";
              const dateInfo = getShiftDateBlock(shift.startsAt, isVi);

              const assignmentStatus = String(shift.assignmentStatus || shift.status || "scheduled").toLowerCase();
              const hoursUntilStart = (shiftStartDate.getTime() - now.getTime()) / 3600000;
              const isScheduledStatus = assignmentStatus === "scheduled";
              const meetsCutoff = hoursUntilStart >= DEFAULT_CUTOFF_HOURS;
              const canRequestSwap = !isPast && !isCurrent && isScheduledStatus && meetsCutoff;

              const swapTooltip = !isScheduledStatus
                ? isVi
                  ? `Chỉ đổi được ca ở trạng thái scheduled (hiện tại: ${assignmentStatus}).`
                  : `Only scheduled shifts can be swapped (current: ${assignmentStatus}).`
                : !meetsCutoff
                ? isVi
                  ? `Cần gửi yêu cầu trước giờ vào ca tối thiểu ${DEFAULT_CUTOFF_HOURS} giờ.`
                  : `Swap requests must be submitted at least ${DEFAULT_CUTOFF_HOURS}h before shift start.`
                : isVi
                ? "Gửi yêu cầu đổi ca ngang 1-1 với đồng nghiệp cùng cơ sở"
                : "Request a 1-1 shift swap with a colleague";

              return (
                <div
                  key={`${shift.shiftId}-${shift.startsAt}`}
                  className={`relative overflow-hidden rounded-lg border p-4 transition-colors ${
                    isCurrent
                      ? "border-[#2563EB] bg-indigo-50/50 dark:bg-indigo-950/30"
                      : today
                      ? "border-indigo-200 dark:border-indigo-800 bg-indigo-50/20 dark:bg-indigo-950/20"
                      : "border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] hover:border-zinc-400 dark:hover:border-zinc-700"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    {/* Left: Date & Info */}
                    <div className="flex items-start gap-3">
                      <div
                        className={`min-w-[68px] rounded-md px-2 py-2 text-center shrink-0 border ${
                          isCurrent
                            ? "border-[#2563EB] bg-[#2563EB] text-white font-bold"
                            : today
                            ? "border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200 font-bold"
                            : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-700 dark:text-zinc-300"
                        }`}
                      >
                        <span
                          className={`block text-[10px] uppercase tracking-wider font-extrabold ${
                            isCurrent ? "text-blue-100" : today ? "text-indigo-700 dark:text-indigo-300" : "text-zinc-500 dark:text-zinc-400"
                          }`}
                        >
                          {today ? (isVi ? "HÔM NAY" : "TODAY") : dateInfo.weekday}
                        </span>
                        <span
                          className={`block font-mono tabular-nums text-sm font-black leading-tight mt-0.5 ${
                            isCurrent ? "text-white" : today ? "text-indigo-950 dark:text-indigo-100" : "text-zinc-950 dark:text-zinc-100"
                          }`}
                        >
                          {dateInfo.dayMonth}
                        </span>
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                            {formatShiftName(shift.shiftName, isVi)}
                          </span>
                          <span className="font-mono tabular-nums text-[10px] rounded-md border border-[#E4E6EC] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-1.5 py-0.5 text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                            {isVi ? "Ca" : "Shift"} #{shift.shiftId}
                          </span>

                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#2563EB] bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 text-[10px] font-bold text-[#2563EB] dark:text-blue-300">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                              {t("staff_shifts.current_shift", "Ca hiện tại")}
                            </span>
                          ) : isPast ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2 py-0.5 text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                              {t("staff_shifts.past_shift", "Đã qua")}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-2 py-0.5 text-[10px] font-semibold text-zinc-700 dark:text-zinc-300">
                              {t("staff_shifts.upcoming_shift", "Sắp tới")}
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-2 sm:gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                          <span className="inline-flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px] text-zinc-400">
                              schedule
                            </span>
                            <strong className="font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                              {formatTime(shift.startsAt)} – {formatTime(shift.endsAt)}
                            </strong>
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
                            <span className="material-symbols-outlined text-[14px] text-zinc-400">
                              storefront
                            </span>
                            {shift.facilityName || (isVi ? "Cơ sở trực" : "Facility")}
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-zinc-500 dark:text-zinc-400">
                            <span className="material-symbols-outlined text-[14px] text-zinc-400">
                              badge
                            </span>
                            {shift.dutyRole || (isVi ? "Nhân viên vận hành" : "Operations Staff")}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Group 5 1-1 Shift Swap Action */}
                    {!isPast && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={!canRequestSwap}
                          title={swapTooltip}
                          onClick={() => openSwapModal(shift)}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-bold transition-colors ${
                            canRequestSwap
                              ? "border-indigo-300 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-950 cursor-pointer"
                              : "border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] text-zinc-400 dark:text-zinc-600 cursor-not-allowed"
                          }`}
                        >
                          <ArrowLeftRight size={13} />
                          <span>{isVi ? "Đổi ca ngang" : "Swap 1-1"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Group 5: Shift Swaps Panel (Received / Sent) — only in full schedule mode */}
      {!timetable && (
        <section className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
            <div className="flex items-center gap-2">
              <ArrowLeftRight size={18} className="text-[#2563EB] dark:text-blue-400" />
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-zinc-950 dark:text-zinc-100">
                {isVi ? "Yêu cầu đổi ca ngang 1-1" : "1-1 Shift Swap Requests"}
              </h3>
            </div>

            <div className="inline-flex rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-1">
              <button
                type="button"
                onClick={() => setSwapTab("received")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-bold transition-colors cursor-pointer ${
                  swapTab === "received"
                    ? "bg-[#2563EB] text-white"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                }`}
              >
                <span>{isVi ? "Nhận được" : "Received"}</span>
                {pendingReceivedCount > 0 && (
                  <span className="rounded-md bg-rose-600 px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-extrabold text-white">
                    {pendingReceivedCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSwapTab("sent")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-bold transition-colors cursor-pointer ${
                  swapTab === "sent"
                    ? "bg-[#2563EB] text-white"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white"
                }`}
              >
                <span>{isVi ? "Đã gửi đi" : "Sent"}</span>
                <span className={`rounded-md px-1.5 py-0.5 font-mono tabular-nums text-[10px] font-bold ${swapTab === "sent" ? "bg-white/20 text-white" : "bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300"}`}>
                  {sentSwaps.length}
                </span>
              </button>
            </div>
          </div>

          {swapNotice && (
            <div role="status" className="flex items-center gap-2 rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{swapNotice}</span>
            </div>
          )}
          {swapError && (
            <div role="alert" className="flex items-center gap-2 rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-800 dark:text-rose-200">
              <AlertTriangle size={15} className="text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{swapError}</span>
            </div>
          )}

          {swapsLoading ? (
            <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {isVi ? "Đang tải yêu cầu đổi ca..." : "Loading shift swap requests..."}
            </p>
          ) : visibleSwaps.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              {swapTab === "received"
                ? isVi
                  ? "Chưa có lời mời đổi ca nào gửi đến bạn."
                  : "No incoming shift swap requests."
                : isVi
                ? "Bạn chưa gửi yêu cầu đổi ca nào."
                : "You haven't sent any shift swap requests."}
            </p>
          ) : (
            <div className="space-y-3">
              {visibleSwaps.map((sw) => {
                const stKey = String(sw.status || "").toLowerCase();
                const meta = SWAP_STATUS_META[stKey] || {
                  labelVi: sw.status,
                  labelEn: sw.status,
                  cls: "bg-[#F4F5F8] dark:bg-[#121216] text-zinc-700 dark:text-zinc-300 border-[#D4D7DF] dark:border-zinc-700",
                };
                const canPeerRespond = swapTab === "received" && stKey === "pending_peer";
                const canRequesterCancel =
                  swapTab === "sent" && (stKey === "pending_peer" || stKey === "peer_accepted");

                return (
                  <div
                    key={sw.id}
                    className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-3.5 space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono tabular-nums text-[11px] font-bold text-zinc-600 dark:text-zinc-400">
                        {isVi ? "Đổi ca" : "Swap"} #{sw.id} · {sw.facilityName || (isVi ? `Cơ sở #${sw.facilityId}` : `Facility #${sw.facilityId}`)}
                      </span>
                      <span className={`whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-bold ${meta.cls}`}>
                        {isVi ? meta.labelVi : meta.labelEn}
                      </span>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] items-center">
                      <div className="rounded-md bg-white dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 p-2.5">
                        <div className="text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400">
                          {sw.requesterEmployeeName} (<span className="font-mono tabular-nums">{sw.requesterEmployeeCode || `#${sw.requesterEmployeeId}`}</span>)
                        </div>
                        <div className="font-bold text-indigo-700 dark:text-indigo-300 mt-0.5">
                          {sw.requesterShiftName || `${isVi ? "Ca" : "Shift"} #${sw.requesterShiftId}`}
                        </div>
                        <div className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400">
                          {formatDateTimeLocal(sw.requesterShiftStartsAt, isVi)}
                        </div>
                      </div>

                      <ArrowLeftRight size={15} className="mx-auto text-[#2563EB] dark:text-blue-400" />

                      <div className="rounded-md bg-white dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 p-2.5">
                        <div className="text-[10px] font-bold uppercase text-zinc-500 dark:text-zinc-400">
                          {sw.targetEmployeeName} (<span className="font-mono tabular-nums">{sw.targetEmployeeCode || `#${sw.targetEmployeeId}`}</span>)
                        </div>
                        <div className="font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                          {sw.targetShiftName || `${isVi ? "Ca" : "Shift"} #${sw.targetShiftId}`}
                        </div>
                        <div className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400">
                          {formatDateTimeLocal(sw.targetShiftStartsAt, isVi)}
                        </div>
                      </div>
                    </div>

                    <div className="text-zinc-600 dark:text-zinc-400">
                      <strong className="text-zinc-900 dark:text-zinc-200">{isVi ? "Lý do:" : "Reason:"}</strong> {sw.reason || "—"}
                    </div>

                    {sw.peerResponseNote && (
                      <div className="text-zinc-600 dark:text-zinc-400">
                        <strong className="text-zinc-900 dark:text-zinc-200">{isVi ? "Ghi chú đồng nghiệp:" : "Peer note:"}</strong>{" "}
                        {sw.peerResponseNote}
                      </div>
                    )}
                    {sw.managerDecisionNote && (
                      <div className="text-zinc-600 dark:text-zinc-400">
                        <strong className="text-zinc-900 dark:text-zinc-200">{isVi ? "Ghi chú Manager:" : "Manager note:"}</strong>{" "}
                        {sw.managerDecisionNote}
                      </div>
                    )}

                    {canPeerRespond && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E4E6EC] dark:border-zinc-800">
                        <input
                          type="text"
                          value={peerNotes[sw.id] || ""}
                          onChange={(e) =>
                            setPeerNotes((prev) => ({ ...prev, [sw.id]: e.target.value }))
                          }
                          placeholder={isVi ? "Ghi chú phản hồi (tùy chọn)..." : "Response note (optional)..."}
                          className="h-9 flex-1 min-w-[180px] rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-2.5 text-xs text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB]"
                        />
                        <button
                          type="button"
                          disabled={actingSwapId === sw.id}
                          onClick={() => handleRespondSwap(sw.id, true)}
                          className="inline-flex h-9 items-center gap-1 bastion-chamfer-sm bg-[#047857] hover:bg-[#065f46] px-3 text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 size={13} />
                          <span>{isVi ? "Chấp thuận" : "Accept"}</span>
                        </button>
                        <button
                          type="button"
                          disabled={actingSwapId === sw.id}
                          onClick={() => handleRespondSwap(sw.id, false)}
                          className="inline-flex h-9 items-center gap-1 rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 px-3 text-xs font-bold text-rose-700 dark:text-rose-300 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <XCircle size={13} />
                          <span>{isVi ? "Từ chối" : "Decline"}</span>
                        </button>
                      </div>
                    )}

                    {canRequesterCancel && (
                      <div className="flex justify-end pt-2 border-t border-[#E4E6EC] dark:border-zinc-800">
                        <button
                          type="button"
                          disabled={actingSwapId === sw.id}
                          onClick={() => handleCancelSwap(sw.id)}
                          className="inline-flex h-9 items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 px-3 text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <X size={13} />
                          <span>{isVi ? "Hủy yêu cầu" : "Cancel Request"}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Modal: Create 1-1 Shift Swap Request */}
      {swapModalShift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-lg bg-white dark:bg-[#18181B] p-6 shadow-2xl border border-[#D4D7DF] dark:border-zinc-800 text-zinc-950 dark:text-zinc-100">
            <div className="flex items-start justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-3 mb-4">
              <div>
                <h3 className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100">
                  {isVi ? "Gửi yêu cầu đổi ca ngang 1-1" : "Request 1-1 Shift Swap"}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  {isVi
                    ? "Bắt buộc đổi ngang giữa ca của bạn và 1 ca scheduled của đồng nghiệp cùng cơ sở."
                    : "1-1 swap between your scheduled shift and a colleague's scheduled shift in the same facility."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwapModalShift(null)}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* My Selected Shift */}
            {(() => {
              const myDateInfo = getShiftDateBlock(swapModalShift.startsAt, isVi);
              return (
                <div className="mb-4 rounded-md border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 p-3 text-xs">
                  <div className="text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-300">
                    {isVi ? "Ca trực của bạn muốn đổi" : "Your Shift"}
                  </div>
                  <div className="mt-0.5 font-bold text-zinc-950 dark:text-zinc-100">
                    {formatShiftName(swapModalShift.shiftName, isVi)}{" "}
                    <span className="font-mono tabular-nums text-[11px] text-indigo-700 dark:text-indigo-300">(#{swapModalShift.shiftId})</span>
                  </div>
                  <div className="font-mono tabular-nums text-zinc-600 dark:text-zinc-400 mt-0.5">
                    {myDateInfo.weekday}, {myDateInfo.dayMonth} · {formatTime(swapModalShift.startsAt)} – {formatTime(swapModalShift.endsAt)}
                  </div>
                </div>
              );
            })()}

            {modalError && (
              <div role="alert" className="mb-4 flex items-center gap-2 rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3 py-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200">
                <AlertTriangle size={15} className="text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateSwap} className="space-y-3.5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="swap-candidate-select"
                    className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                  >
                    {sameDayOnly
                      ? isVi
                        ? "Chọn đồng nghiệp & ca trực trong ngày *"
                        : "Select Colleague & Same-Day Shift *"
                      : isVi
                      ? "Chọn đồng nghiệp & ca trực cùng cơ sở *"
                      : "Select Colleague & Facility Shift *"}
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-400 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={!sameDayOnly}
                      onChange={(e) => setSameDayOnly(!e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-[#D4D7DF] text-[#2563EB] focus:ring-[#2563EB]"
                    />
                    <span>{isVi ? "Mở rộng sang các ngày khác" : "Include other days"}</span>
                  </label>
                </div>

                {candidatesLoading ? (
                  <div className="flex h-10 items-center gap-2 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-3 text-xs text-zinc-500 dark:text-zinc-400">
                    <span className="material-symbols-outlined text-[15px] animate-spin">sync</span>
                    <span>
                      {isVi
                        ? "Đang tải danh sách đồng nghiệp cùng cơ sở..."
                        : "Loading eligible colleagues in this facility..."}
                    </span>
                  </div>
                ) : candidatesError ? (
                  <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 px-3 py-2.5 text-xs text-rose-800 dark:text-rose-200">
                    {candidatesError}
                  </div>
                ) : swapCandidates.length === 0 ? (
                  <div className="rounded-md border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-3 text-xs text-amber-900 dark:text-amber-200 space-y-2">
                    <p className="leading-relaxed">
                      {sameDayOnly
                        ? isVi
                          ? `Hiện không có đồng nghiệp nào khác cùng cơ sở đang có ca trực phù hợp trong ngày ${getShiftDateBlock(swapModalShift.startsAt, isVi).dayMonth}.`
                          : `No other colleagues in this facility have an eligible shift on ${getShiftDateBlock(swapModalShift.startsAt, isVi).dayMonth}.`
                        : isVi
                        ? "Hiện chưa có đồng nghiệp nào cùng cơ sở có ca trực hợp lệ (đủ điều kiện >12 giờ trước ca và không trùng lịch)."
                        : "No eligible colleague shifts found in this facility (must be >12h ahead with no overlapping shifts)."}
                    </p>
                    {sameDayOnly && (
                      <button
                        type="button"
                        onClick={() => setSameDayOnly(false)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-amber-300 dark:border-amber-800 bg-white dark:bg-[#18181B] px-2.5 text-[11px] font-bold text-amber-900 dark:text-amber-200 hover:bg-amber-100/70 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                      >
                        <ArrowLeftRight size={12} />
                        <span>{isVi ? "Xem đồng nghiệp có ca ở các ngày khác" : "Show colleague shifts on other days"}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <select
                    id="swap-candidate-select"
                    required
                    value={selectedCandidateKey}
                    onChange={(e) => setSelectedCandidateKey(e.target.value)}
                    className="h-10 w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 text-xs font-medium text-zinc-950 dark:text-zinc-100 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none"
                  >
                    <option value="">
                      {isVi
                        ? `-- Chọn đồng nghiệp & ca muốn đổi (${swapCandidates.length} ca khả dụng) --`
                        : `-- Select colleague & shift (${swapCandidates.length} available) --`}
                    </option>
                    {swapCandidates.map((cand) => {
                      const key = `${cand.employeeId}:${cand.shiftId}`;
                      const candDate = getShiftDateBlock(cand.startsAt, isVi);
                      const codeLabel = cand.employeeCode ? ` (${cand.employeeCode})` : "";
                      const shiftLabel = formatShiftName(cand.shiftName, isVi);
                      const timeLabel = `${formatTime(cand.startsAt)} – ${formatTime(cand.endsAt)}`;
                      const dateSuffix = sameDayOnly ? "" : ` · ${candDate.dayMonth}`;
                      return (
                        <option key={key} value={key}>
                          {`${cand.employeeName}${codeLabel} — ${shiftLabel} (${timeLabel})${dateSuffix}`}
                        </option>
                      );
                    })}
                  </select>
                )}

                {selectedCandidate && (
                  <div className="rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/30 p-3 text-xs">
                    <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                      {isVi ? "Đồng nghiệp & ca sẽ nhận đổi" : "Selected Swap Partner & Shift"}
                    </div>
                    <div className="mt-0.5 font-bold text-zinc-950 dark:text-zinc-100">
                      {selectedCandidate.employeeName}{" "}
                      <span className="font-mono tabular-nums text-[11px] text-emerald-700 dark:text-emerald-300">
                        ({selectedCandidate.employeeCode || `#${selectedCandidate.employeeId}`})
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono tabular-nums text-[11px] text-zinc-600 dark:text-zinc-400">
                      <span className="font-sans font-semibold text-zinc-800 dark:text-zinc-200">
                        {formatShiftName(selectedCandidate.shiftName, isVi)}
                      </span>
                      <span>·</span>
                      <span>
                        {getShiftDateBlock(selectedCandidate.startsAt, isVi).weekday},{" "}
                        {getShiftDateBlock(selectedCandidate.startsAt, isVi).dayMonth}
                      </span>
                      <span>·</span>
                      <span>
                        {formatTime(selectedCandidate.startsAt)} – {formatTime(selectedCandidate.endsAt)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {isVi ? "Lý do đổi ca *" : "Reason *"}
                </span>
                <textarea
                  rows={3}
                  required
                  value={swapReason}
                  onChange={(e) => setSwapReason(e.target.value)}
                  className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 py-2 text-xs text-zinc-950 dark:text-zinc-100 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none"
                  placeholder={isVi ? "VD: Có việc gia đình buổi sáng, đã trao đổi với đồng nghiệp..." : "Reason for swapping shifts..."}
                />
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setSwapModalShift(null)}
                  className="h-10 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-4 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {isVi ? "Hủy" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={creatingSwap || candidatesLoading || !selectedCandidate}
                  className="inline-flex h-10 items-center gap-1.5 bastion-chamfer-sm bg-[#18181B] hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeftRight size={14} />
                  <span>{creatingSwap ? (isVi ? "Đang gửi..." : "Submitting...") : isVi ? "Gửi yêu cầu đổi ca" : "Send Swap Request"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
