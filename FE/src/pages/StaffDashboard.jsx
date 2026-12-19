import { useEffect, useMemo, useRef, useState } from "react";

import { Link } from "react-router-dom";

import Header from "../components/Header";

import Footer from "../components/Footer";

import PageBackground from "../components/PageBackground";

import StaffReservationLookup from "../components/StaffReservationLookup";

import StaffMoveOutTab from "../components/StaffMoveOutTab";
import StaffTransferHandoverTab from "../components/StaffTransferHandoverTab";
import StaffAccessEventsPanel from "../components/StaffAccessEventsPanel";
import StaffCompensationClaimsPanel from "../components/StaffCompensationClaimsPanel";

import StaffFacilityUnits from "../components/StaffFacilityUnits";

import StaffTaskStatus from "../components/StaffTaskStatus";

import StaffAssignedTicketModal from "../components/StaffAssignedTicketModal";
import { formatPcccDisplaySubject, isPcccInspectionTicket } from "../constants/pcccInspection";

import StaffShiftSchedule from "../components/StaffShiftSchedule";


import { hasCapability, CAPABILITIES } from "../constants/roles";

import { useAuth } from "../hooks/useAuth";

import staffFacilityService from "../api/staffFacilityService";

import staffReservationService from "../api/staffReservationService";

import staffSupportService from "../api/staffSupportService";

import staffTaskService from "../api/staffTaskService";
import staffMoveOutService from "../api/staffMoveOutService";

import facilityService from "../api/facilityService";

import { STORAGE_UNIT_STATUS, RESERVATION_STATUS } from "../constants/rentalConstants";
import { normalizeStaffUnitRecord, summarizeStaffUnitStatuses } from "../utils/staffUnitStatusUtils";

import { TICKET_STATUS } from "../constants/ticketConstants";

import { useSignalR } from "../context/SignalRContext";

import { useLanguage } from "../context/LanguageContext";



function getTaskTypeLabel(type, isVi) {

  switch (type?.toLowerCase()) {

    case "support":

      return isVi ? "Hỗ trợ" : "Support";

    case "inspection":

      return isVi ? "Kiểm tra" : "Inspection";

    case "maintenance":

      return isVi ? "Bảo trì" : "Maintenance";

    case "check_in":

      return isVi ? "Nhận kho" : "Check-in";

    case "check_out":

      return isVi ? "Trả kho" : "Check-out";

    case "other":

      return isVi ? "Khác" : "Other";

    default:

      return type ? type.replaceAll("_", " ") : "";

  }

}



export default function StaffDashboard({ initialTab = "checkin" }) {

  const { user } = useAuth();

  const { t, translateStatus, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);

  const { subscribe, joinFacility, recentEvent } = useSignalR();



  const storageKey = user?.id ? `staff_selected_facility_id_${user.id}` : "staff_selected_facility_id";



  // Cơ sở vận hành đang chọn — được xác định từ API /staff/my-facility (phân công thật của nhân viên),

  // chỉ dùng giá trị lưu ở localStorage nếu đã từng được xác định trước đó trong phiên này.

  const [selectedFacilityId, setSelectedFacilityId] = useState(

    () => localStorage.getItem(storageKey) || null

  );

  const [myFacilityInfo, setMyFacilityInfo] = useState(null);

  const [activeTab, setActiveTab] = useState(initialTab === "overdue" ? "checkin" : initialTab); // 'checkin' | 'moveout' | 'units' | 'shifts' | 'issues'



  // Dynamic Metrics State

  const [facilities, setFacilities] = useState([]);

  const [units, setUnits] = useState([]);

  const [reservations, setReservations] = useState([]);

  const [tasks, setTasks] = useState([]);

  const [supportTickets, setSupportTickets] = useState([]);

  const [selectedTicket, setSelectedTicket] = useState(null);

  const [loadingMetrics, setLoadingMetrics] = useState(true);



  const [moveOuts, setMoveOuts] = useState([]);



  // Single unified filter for Tasks inside Issues tab: 'all' | 'active' | 'done' | 'support' | 'inspection'

  const [taskFilter, setTaskFilter] = useState("all");
  const [unitStatusFilter, setUnitStatusFilter] = useState("all");



  const requestId = useRef(0);



  // Fetch all real-time operational data from backend

  const loadDashboardData = async (facilityId = selectedFacilityId) => {

    const currentRequest = ++requestId.current;

    setLoadingMetrics(true);



    try {

            const [unitsRes, rsvRes, tasksRes, ticketsRes, facilitiesRes, moveOutsRes] = await Promise.allSettled([
        staffFacilityService.getUnits(Number(facilityId)),
        staffReservationService.lookup("", facilityId),
        staffTaskService.getTasks(facilityId),
        staffSupportService.getTickets({ facilityId: Number(facilityId) }),
        facilityService.getFacilities(),
        staffMoveOutService.getMoveOuts({ facilityId: Number(facilityId) }),
      ]);



      if (currentRequest !== requestId.current) return;



      if (unitsRes.status === "fulfilled") setUnits(unitsRes.value || []);

      if (rsvRes.status === "fulfilled") setReservations(rsvRes.value || []);

      if (tasksRes.status === "fulfilled") setTasks(tasksRes.value || []);

      if (ticketsRes.status === "fulfilled") setSupportTickets(ticketsRes.value || []);

      if (facilitiesRes.status === "fulfilled") setFacilities(facilitiesRes.value || []);
      if (moveOutsRes?.status === "fulfilled") setMoveOuts(moveOutsRes.value || []);

    } catch (err) {

      console.error("Failed to load dashboard metrics:", err);

    } finally {

      if (currentRequest === requestId.current) {

        setLoadingMetrics(false);

      }

    }

  };



  // Xác định cơ sở nhân viên thực sự được phân công và đồng bộ cache theo user

  useEffect(() => {

    let cancelled = false;

    staffFacilityService

      .getMyFacility()

      .then((info) => {

        if (cancelled || !info?.facilityId) return;

        setMyFacilityInfo(info);

        const assignedId = String(info.facilityId);

        setSelectedFacilityId((current) => {

          if (current !== assignedId) {

            localStorage.setItem(storageKey, assignedId);

            return assignedId;

          }

          return current;

        });

      })

      .catch((err) => {

        console.error("Failed to resolve staff's assigned facility:", err);

      });

    return () => {

      cancelled = true;

    };

  }, [user?.id, storageKey]);



  useEffect(() => {
    if (!selectedFacilityId) return;
    const facId = Number(selectedFacilityId);
    if (Number.isFinite(facId) && facId > 0) {
      joinFacility(facId);
    }
    loadDashboardData(selectedFacilityId);

    return () => {
      requestId.current++;
    };
  }, [selectedFacilityId, joinFacility]);

  // Real-time synchronization via SignalR
  useEffect(() => {
    if (!recentEvent) return;
    const t = recentEvent.type;
    if (t === "ticket" || t === "task" || t === "notification" || t === "unit" || t === "reservation_confirmed") {
      loadDashboardData(selectedFacilityId);
    }
  }, [recentEvent, selectedFacilityId]);



  useEffect(() => {

    const unsubTicket = subscribe("TicketUpdated", () => {

      loadDashboardData(selectedFacilityId);

    });

    const unsubTask = subscribe("TaskAssigned", () => {

      loadDashboardData(selectedFacilityId);

    });

    return () => {

      unsubTicket();

      unsubTask();

    };

  }, [subscribe, selectedFacilityId]);



  // Derived real KPI statistics (normalized across physicalStatus & legacy status)

  const unitStatusSummary = useMemo(() => summarizeStaffUnitStatuses(units), [units]);

  const totalUnits = unitStatusSummary.total;
  const vacantUnits = unitStatusSummary.available;
  const occupiedUnits = unitStatusSummary.occupied;
  const pendingUnits = unitStatusSummary.reserved;
  const pendingInspectionUnits = unitStatusSummary.pending_inspection;
  const cleaningUnits = unitStatusSummary.cleaning;
  const maintenanceUnits = unitStatusSummary.maintenance;
  const outOfServiceUnits = unitStatusSummary.out_of_service;
  const occupancyRate = unitStatusSummary.occupancyRate;

  const jumpToUnitsWithFilter = (statusKey = "all") => {
    setUnitStatusFilter(statusKey);
    setActiveTab("units");
  };



  // Khử trùng lặp nhiệm vụ: Mỗi TicketId / TicketNo chỉ hiển thị DUY NHẤT 1 bản ghi nhiệm vụ

  const dedupedTasks = useMemo(() => {

    const map = new Map();

    for (const task of tasks) {
      // Phân loại: Nghiệm thu trả kho thuộc về quy trình Trả kho, KHÔNG đưa vào tab Sự cố
      if (
        task.taskType === "inspection" ||
        task.title?.includes("Nghiệm thu trả kho") ||
        task.title?.toLowerCase().includes("nghiệm thu")
      ) {
        continue;
      }

      let key = `task_${task.id}`;

      if (task.ticketId) {
        key = `ticket_${task.ticketId}`;
      } else if (task.title && task.title.startsWith("[Sự cố #")) {
        const match = task.title.match(/\[Sự cố #([^\]]+)\]/);
        if (match) key = `ticket_${match[1]}`;
      }



      if (!map.has(key)) {

        map.set(key, task);

      } else {

        const existing = map.get(key);

        const existingTime = new Date(existing.updatedAt || existing.createdAt || 0).getTime();

        const curTime = new Date(task.updatedAt || task.createdAt || 0).getTime();

        const existingDone = existing.status === "done" || existing.status === "completed";

        const curDone = task.status === "done" || task.status === "completed";

        if (curDone && !existingDone) {

          map.set(key, task);

        } else if (!existingDone && curTime > existingTime) {

          map.set(key, task);

        }

      }

    }

    return Array.from(map.values());

  }, [tasks]);



  const totalTasks = dedupedTasks.length;

  const completedTasks = dedupedTasks.filter(

    (t) => t.status === "completed" || t.status === "done"

  ).length;

  const pendingTasks = Math.max(0, totalTasks - completedTasks);



  const confirmedReservations = reservations.filter(
    (r) => r.status === RESERVATION_STATUS.CONFIRMED || r.status === RESERVATION_STATUS.PENDING
  ).length;

  const pendingMoveOutsCount = useMemo(() => {
    return moveOuts.filter(
      (m) => m.status !== "completed" && m.status !== "cancelled"
    ).length;
  }, [moveOuts]);



  // Bộ lọc: chỉ hiển thị Ticket do Manager phân công cho Staff đang đăng nhập (khử trùng lặp theo ticket.id)

  const myAssignedTickets = useMemo(() => {

    const uid = user?.id || user?.userId || user?.employeeId;

    const staffName = (user?.fullName || user?.name || "").trim().toLowerCase();

    const seen = new Set();

    const list = [];



    for (const t of supportTickets) {

      if (seen.has(t.id)) continue;

      let matched = false;

      if (t.isAssignedToMe) matched = true;

      else if (uid && (t.assignedEmployeeId === uid || t.assignedToId === uid || String(t.assignedEmployeeId) === String(uid))) matched = true;

      else if (user?.employeeId && (t.assignedEmployeeId === user.employeeId || String(t.assignedEmployeeId) === String(user.employeeId))) matched = true;

      else if (staffName && t.assignedEmployeeName && t.assignedEmployeeName.trim().toLowerCase() === staffName) matched = true;

      else if (!t.assignedEmployeeId) matched = true;



      if (matched) {

        seen.add(t.id);

        list.push(t);

      }

    }

    return list;

  }, [supportTickets, user]);



  const activeTickets = useMemo(() => {

    return myAssignedTickets.filter((t) =>

      t.status !== "resolved" && t.status !== "closed" && t.status !== "completed"

    );

  }, [myAssignedTickets]);



  const completedTickets = useMemo(() => {

    return myAssignedTickets.filter((t) =>

      t.status === "resolved" || t.status === "closed" || t.status === "completed"

    );

  }, [myAssignedTickets]);



  const openTickets = activeTickets;

  // Số đếm trên tab Sự cố hiển thị số lượng nhiệm vụ cần xử lý thực tế

  const openIssuesCount = pendingTasks;



  const staffFacility = useMemo(() => {

    if (myFacilityInfo?.facilityId) {

      return {

        id: myFacilityInfo.facilityId,

        facilityCode: myFacilityInfo.facilityCode,

        facilityName: myFacilityInfo.facilityName,

        address: myFacilityInfo.address || myFacilityInfo.city || "",

      };

    }

    const fId = dedupedTasks[0]?.facilityId || user?.facilityId || selectedFacilityId || 1;

    return (

      facilities.find((f) => String(f.id) === String(fId)) || {

        id: fId,

        facilityCode: `FAC-${fId}`,

        facilityName: isVi ? `Cơ sở #${fId}` : `Facility #${fId}`,

        address: isVi ? "TP. Hồ Chí Minh" : "Ho Chi Minh City",

      }

    );

  }, [myFacilityInfo, facilities, dedupedTasks, user, selectedFacilityId]);



  // Single unified task filters list (All, To Do, Done, Support, Inspection)

  const taskFilterItems = useMemo(() => {

    const isVi = lang === "vi";

    const items = [

      { id: "all", label: isVi ? "Tất cả" : "All Tasks", count: totalTasks },

      { id: "active", label: isVi ? "Cần làm" : "To Do", count: pendingTasks },

      { id: "done", label: isVi ? "Đã xong" : "Done", count: completedTasks },

    ];



    const distinctTypes = [...new Set(dedupedTasks.map((task) => task.taskType).filter(Boolean))];

    for (const type of distinctTypes) {

      items.push({

        id: type,

        label: getTaskTypeLabel(type, isVi),

        count: dedupedTasks.filter((task) => task.taskType === type).length,

      });

    }



    return items;

  }, [lang, totalTasks, pendingTasks, completedTasks, dedupedTasks]);



  const filteredTasks = useMemo(() => {
    const baseList =
      taskFilter === "all"
        ? dedupedTasks
        : taskFilter === "active"
        ? dedupedTasks.filter((task) => task.status !== "done" && task.status !== "completed")
        : taskFilter === "done"
        ? dedupedTasks.filter((task) => task.status === "done" || task.status === "completed")
        : dedupedTasks.filter((task) => task.taskType === taskFilter);

    const isTaskUrgent = (task) => {
      const isDone = task.status === "done" || task.status === "completed";
      if (isDone) return false;
      if (String(task.title || "").includes("[URGENT CHECK-IN]")) return true;
      const tckMatch = (task.title || "").match(/#(TCK-[A-Z0-9-]+)/i);
      const linked = supportTickets.find(
        (tk) =>
          (task.ticketId && tk.id === task.ticketId) ||
          (tckMatch && tk.ticketNo && tk.ticketNo.toUpperCase() === tckMatch[1].toUpperCase())
      );
      return linked?.priority === "urgent";
    };

    return [...baseList].sort((a, b) => Number(isTaskUrgent(b)) - Number(isTaskUrgent(a)));
  }, [dedupedTasks, taskFilter, supportTickets]);



  const handleUpdateTask = (updated) => {

    setTasks((current) =>

      current.map((task) => {

        if (task.id === updated.id) return updated;

        if (task.ticketId && updated.ticketId && task.ticketId === updated.ticketId) {

          return { ...task, status: updated.status, progressPercent: updated.progressPercent };
        }
        if (task.title && updated.title && task.title.includes("Nghiệm thu trả kho") && task.title === updated.title) {
          return { ...task, status: updated.status, progressPercent: updated.progressPercent };
        }

        return task;

      })

    );

    if (selectedFacilityId) {

      staffSupportService

        .getTickets({ facilityId: Number(selectedFacilityId) })

        .then((res) => {

          if (Array.isArray(res)) setSupportTickets(res);

        })

        .catch(() => {});

    }

  };



  return (
    <div className="relative min-h-screen bg-[#ECEEF2] dark:bg-[#09090B] text-zinc-950 dark:text-zinc-100 font-sans flex flex-col antialiased">
      <PageBackground />

      {/* Shared Portal Header without Customer Links */}
      <Header active="ops" hideCustomerNav={true} />

      {/* Obsidian Field Operations Bar */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white">
              {t("staff.dashboard_title", tr("Cổng Vận Hành Nhân Viên", "Staff Operations Portal"))}
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-[#121216] px-2.5 py-1 text-xs font-mono tabular-nums text-zinc-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>{staffFacility?.facilityCode || "HCM-TD"}</span>
              {staffFacility?.facilityName && (
                <span className="font-sans text-zinc-400">· {staffFacility.facilityName}</span>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-950/50 px-2.5 py-1 font-sans text-[11px] font-bold text-emerald-400">
              {tr("Trực tuyến", "Online")}
            </span>
            <span className="hidden sm:inline">{totalUnits} {tr("ô kho", "units")}</span>
          </div>
        </div>
      </section>

      {/* Main Operations Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 flex-1 w-full">

        {/* 4 Interactive Operational KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">

          {/* KPI 1: Check-in Queue -> Tab checkin */}
          <button
            type="button"
            onClick={() => {
              setActiveTab("checkin");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="group text-left bg-white dark:bg-[#18181B] p-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 hover:border-[#2563EB] dark:hover:border-blue-500 transition-colors flex items-center justify-between cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-[#2563EB]/30"
            title={t("staff.checkin_handover", "Check-in & Bàn giao")}
          >
            <div className="min-w-0 flex-1 pr-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase group-hover:text-zinc-950 dark:group-hover:text-zinc-100 transition-colors truncate">
                  {t("staff.checkin_handover", tr("Check-in & Bàn giao", "Check-in & Handover"))}
                </p>
                <span className="hidden sm:inline-flex whitespace-nowrap shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 group-hover:bg-[#2563EB] group-hover:text-white group-hover:border-[#2563EB] transition-colors">
                  {t("common.scan_qr", tr("Quét QR", "Scan QR"))}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="font-mono tabular-nums text-2xl font-extrabold text-zinc-950 dark:text-zinc-100 transition-colors">
                  {loadingMetrics ? "..." : String(confirmedReservations).padStart(2, "0")}
                </span>
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">{t("status.pending", tr("Chờ nhận", "Pending"))}</span>
              </div>
            </div>
            <div className="w-10 h-10 shrink-0 rounded-md bg-[#F4F5F8] dark:bg-[#121216] border border-[#E4E6EC] dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 group-hover:bg-[#2563EB] group-hover:text-white group-hover:border-[#2563EB] flex items-center justify-center transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
              </svg>
            </div>
          </button>

          {/* KPI 2: Shift Tasks -> Tab issues */}
          <button
            type="button"
            onClick={() => {
              setActiveTab("issues");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="group text-left bg-white dark:bg-[#18181B] p-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 hover:border-[#2563EB] dark:hover:border-blue-500 transition-colors flex items-center justify-between cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-[#2563EB]/30"
            title={t("staff.tasks", "Nhiệm vụ trong ca")}
          >
            <div className="min-w-0 flex-1 pr-2">
              <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase group-hover:text-zinc-950 dark:group-hover:text-zinc-100 transition-colors truncate">
                {t("staff.tasks", tr("Nhiệm vụ trong ca", "Shift Tasks"))}
              </p>
              <div className="flex items-baseline gap-1 mt-1 flex-wrap">
                <span className="font-mono tabular-nums text-2xl font-extrabold text-zinc-950 dark:text-zinc-100 transition-colors">
                  {loadingMetrics ? "..." : String(pendingTasks).padStart(2, "0")}
                </span>
                <span className="font-mono tabular-nums text-xs font-semibold text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                  <span className="font-sans">{t("staff.todo_tickets", tr("cần làm", "to do"))}</span> / {totalTasks}
                </span>
              </div>
            </div>
            <div className="w-10 h-10 shrink-0 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900/60 text-amber-700 dark:text-amber-400 group-hover:bg-[#18181B] dark:group-hover:bg-amber-600 group-hover:text-white flex items-center justify-center transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
            </div>
          </button>

          {/* KPI 3: Move-out Inspection -> Tab moveout */}
          <button
            type="button"
            onClick={() => {
              setActiveTab("moveout");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="group text-left bg-white dark:bg-[#18181B] p-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 hover:border-[#2563EB] dark:hover:border-blue-500 transition-colors flex items-center justify-between gap-2 overflow-hidden cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-[#2563EB]/30"
            title={t("staff.moveout_tab", tr("Nghiệm thu trả kho", "Move-out Inspection"))}
          >
            <div className="min-w-0 flex-1 overflow-hidden">
              <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase group-hover:text-zinc-950 dark:group-hover:text-zinc-100 transition-colors truncate">
                {t("staff.moveout_tab", tr("Nghiệm thu trả kho", "Move-out Inspection"))}
              </p>
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 mt-1 min-w-0">
                <span className="font-mono tabular-nums text-2xl font-extrabold text-[#2563EB] dark:text-blue-400 transition-colors shrink-0">
                  {loadingMetrics ? "..." : String(pendingMoveOutsCount).padStart(2, "0")}
                </span>
                <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 truncate max-w-full">
                  {t("staff.pending_inspection", tr("chờ kiểm tra", "pending"))}
                </span>
              </div>
            </div>
            <div className="w-10 h-10 shrink-0 rounded-md bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-900/60 text-indigo-700 dark:text-indigo-300 group-hover:bg-[#2563EB] group-hover:text-white group-hover:border-[#2563EB] flex items-center justify-center transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
          </button>

          {/* KPI 4: Occupancy -> Tab units */}
          <button
            type="button"
            onClick={() => {
              setActiveTab("units");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="group text-left bg-white dark:bg-[#18181B] p-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 hover:border-[#2563EB] dark:hover:border-blue-500 transition-colors flex items-center justify-between gap-2 overflow-hidden cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-[#2563EB]/30"
            title={t("manager.occupancy_rate", tr("Tỷ lệ lấp đầy", "Occupancy Rate"))}
          >
            <div className="min-w-0 flex-1 overflow-hidden">
              <p className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 uppercase group-hover:text-zinc-950 dark:group-hover:text-zinc-100 transition-colors truncate">
                {t("manager.occupancy_rate", tr("Tỷ lệ lấp đầy", "Occupancy Rate"))}
              </p>
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 mt-1 min-w-0">
                <span className="font-mono tabular-nums text-2xl font-extrabold text-zinc-950 dark:text-zinc-100 transition-colors shrink-0">
                  {loadingMetrics ? "..." : `${occupancyRate}%`}
                </span>
                <span className="font-mono tabular-nums text-xs font-semibold text-emerald-700 dark:text-emerald-400 truncate max-w-full">
                  {vacantUnits} <span className="font-sans">{t("status.available", tr("trống", "vacant"))}</span>
                </span>
              </div>
            </div>
            <div className="w-10 h-10 shrink-0 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-400 group-hover:bg-[#047857] group-hover:text-white group-hover:border-[#047857] flex items-center justify-center transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
            </div>
          </button>

        </div>

        {/* Center Grid: balanced workspace columns */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* Left Column: Main Navigation Tabs & Operational Modules */}
          <div className="lg:col-span-6 space-y-5">

            {/* Main Tabs Container */}
            <div className="bg-white dark:bg-[#18181B] p-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-md bg-[#F4F5F8] dark:bg-[#121216] p-1 border border-[#E4E6EC] dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setActiveTab("checkin")}
                  className={`h-9 px-2.5 rounded-md text-xs font-bold text-center whitespace-nowrap truncate transition-colors cursor-pointer ${
                    activeTab === "checkin"
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "text-zinc-600 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
                  }`}
                >
                  {t("staff.checkin_tab", "Check-in")}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("moveout")}
                  className={`h-9 px-2.5 rounded-md text-xs font-bold text-center whitespace-nowrap truncate transition-colors cursor-pointer ${
                    activeTab === "moveout"
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "text-zinc-600 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
                  }`}
                >
                  {t("staff.moveout_tab", "Trả kho")}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("transfers")}
                  className={`h-9 px-2.5 rounded-md text-xs font-bold text-center whitespace-nowrap truncate transition-colors cursor-pointer ${
                    activeTab === "transfers"
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "text-zinc-600 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
                  }`}
                >
                  {t("staff.transfers_tab", tr("Chuyển cơ sở", "Transfers"))}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("units")}
                  className={`h-9 px-2.5 rounded-md text-xs font-bold text-center whitespace-nowrap truncate transition-colors cursor-pointer ${
                    activeTab === "units"
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "text-zinc-600 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
                  }`}
                >
                  {t("staff.units_tab", "Ô kho")}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("issues")}
                  className={`h-9 px-2.5 rounded-md text-xs font-bold text-center whitespace-nowrap truncate transition-colors cursor-pointer ${
                    activeTab === "issues"
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "text-zinc-600 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
                  }`}
                >
                  {t("staff.issues_tab", "Sự cố")} (<span className="font-mono tabular-nums">{openIssuesCount}</span>)
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("access")}
                  className={`h-9 px-2.5 rounded-md text-xs font-bold text-center whitespace-nowrap truncate transition-colors cursor-pointer ${
                    activeTab === "access"
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "text-zinc-600 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
                  }`}
                >
                  {t("staff.access_logs_tab", "Nhật ký ra vào")}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("shifts")}
                  className={`h-9 px-2.5 rounded-md text-xs font-bold text-center whitespace-nowrap truncate transition-colors cursor-pointer ${
                    activeTab === "shifts"
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "text-zinc-600 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
                  }`}
                >
                  {t("staff.shifts_tab", "Ca trực")}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("compensation")}
                  className={`h-9 px-2.5 rounded-md text-xs font-bold text-center whitespace-nowrap truncate transition-colors cursor-pointer ${
                    activeTab === "compensation"
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "text-zinc-600 hover:bg-white hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
                  }`}
                >
                  {t("staff.compensation_tab", tr("Bồi thường", "Claims"))}
                </button>
              </div>

              {/* Dynamic Module Based on Active Tab */}
              <div className="pt-2 border-t border-[#E4E6EC] dark:border-zinc-800">
                {activeTab === "checkin" && (
                  <StaffReservationLookup
                    facilityId={selectedFacilityId ? Number(selectedFacilityId) : null}
                    onCheckInComplete={() => selectedFacilityId && loadDashboardData(selectedFacilityId)}
                  />
                )}

                {activeTab === "moveout" && (
                  <StaffMoveOutTab facilityId={selectedFacilityId} />
                )}

                {activeTab === "transfers" && (
                  <StaffTransferHandoverTab
                    facilityId={selectedFacilityId ? Number(selectedFacilityId) : null}
                    onTransferCompleted={() => selectedFacilityId && loadDashboardData(selectedFacilityId)}
                  />
                )}

                {activeTab === "units" && (
                  <StaffFacilityUnits
                    initialFacilityId={selectedFacilityId}
                    initialFilter={unitStatusFilter}
                    onUnitStatusChanged={(updated) => {
                      const normalized = normalizeStaffUnitRecord(updated);
                      setUnits((prev) =>
                        prev.map((u) => (u.unitId === normalized.unitId ? { ...u, ...normalized } : u))
                      );
                    }}
                  />
                )}

                {activeTab === "access" && (
                  <StaffAccessEventsPanel
                    facilityId={selectedFacilityId}
                    facilityName={staffFacility?.facilityName || ""}
                    units={units}
                  />
                )}

                {activeTab === "shifts" && (
                  <StaffShiftSchedule facilityId={selectedFacilityId} />
                )}

                {activeTab === "compensation" && (
                  <StaffCompensationClaimsPanel />
                )}

                {activeTab === "issues" && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-display text-xs font-bold text-zinc-950 dark:text-zinc-100 uppercase tracking-wider">
                        {t("staff.tasks", "Nhiệm vụ")}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1 bg-[#F4F5F8] dark:bg-[#121216] border border-[#E4E6EC] dark:border-zinc-800 p-1 rounded-md text-[11px] font-bold">
                        {taskFilterItems.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setTaskFilter(item.id)}
                            className={`px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                              taskFilter === item.id
                                ? "bg-[#18181B] text-white dark:bg-[#2563EB] dark:text-white"
                                : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                            }`}
                          >
                            {item.label} (<span className="font-mono tabular-nums">{item.count}</span>)
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredTasks.length === 0 ? (
                      <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400 border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] rounded-lg">
                        {t("common.no_data", "Không có dữ liệu")}
                      </div>
                    ) : (
                      filteredTasks.map((task) => {
                        const isDone = task.status === "done" || task.status === "completed";
                        const isSevere = task.status === "blocked";
                        const isInProgress = task.status === "in_progress";
                        const tckMatch = (task.title || "").match(/#(TCK-[A-Z0-9-]+)/i);
                        const linkedTicket = supportTickets.find(
                          (tk) =>
                            (task.ticketId && tk.id === task.ticketId) ||
                            (tckMatch &&
                              tk.ticketNo &&
                              tk.ticketNo.toUpperCase() === tckMatch[1].toUpperCase())
                        );
                        const isUrgent =
                          !isDone &&
                          (linkedTicket?.priority === "urgent" ||
                            String(task.title || "").includes("[URGENT CHECK-IN]"));

                        return (
                          <div
                            key={task.id}
                            className={`p-3.5 rounded-lg border transition-colors space-y-2.5 ${
                              isDone
                                ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20"
                                : isUrgent || isSevere
                                ? "border-rose-300 bg-rose-50/40 dark:border-rose-900/70 dark:bg-rose-950/20"
                                : "border-[#D4D7DF] bg-[#F4F5F8] dark:border-zinc-800 dark:bg-[#121216]"
                            }`}
                          >
                            <div className="flex justify-between items-start gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {isPcccInspectionTicket(task) && (
                                    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-[#FDE68A] bg-[#FFFBEB] px-2 py-0.5 text-[10px] font-extrabold text-[#D97706] dark:border-amber-800 dark:bg-amber-950/60 dark:text-[#FCD34D]">
                                      <span className="material-symbols-outlined text-[12px]" aria-hidden="true">local_fire_department</span>
                                      <span>{tr("PCCC ĐỊNH KỲ", "PCCC AUDIT")}</span>
                                    </span>
                                  )}
                                  {(linkedTicket?.priority === "urgent" || String(task.title || "").includes("[URGENT CHECK-IN]")) && (
                                    <span className="inline-flex items-center whitespace-nowrap rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                                      {isPcccInspectionTicket(task)
                                        ? tr("KHẨN • PCCC", "URGENT • PCCC")
                                        : tr("KHẨN • CHECK-IN", "URGENT • CHECK-IN")}
                                    </span>
                                  )}
                                  <strong className="text-xs font-bold text-zinc-950 dark:text-zinc-100">
                                    {isPcccInspectionTicket(task)
                                      ? formatPcccDisplaySubject(task.title)
                                      : task.title || tr(`Nhiệm vụ #${task.id}`, `Task #${task.id}`)}
                                  </strong>
                                </div>
                                <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                                  <span className="font-mono tabular-nums">{task.facilityCode || "HCM-TD"}</span>
                                  <span>·</span>
                                  {isDone ? (
                                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                                      <span className="material-symbols-outlined text-[14px]">check_circle</span>
                                      {tr("Đã khắc phục xong", "Resolved")}
                                    </span>
                                  ) : isSevere ? (
                                    <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                                      <span className="material-symbols-outlined text-[14px]">warning</span>
                                      {tr("Hư hỏng nặng - Đổi kho", "Severe damage - Reassign unit")}
                                    </span>
                                  ) : isInProgress ? (
                                    <span className="font-semibold text-indigo-700 dark:text-indigo-400">{tr("Đang kiểm tra / Xử lý", "Inspecting / In progress")}</span>
                                  ) : (
                                    <span className="font-semibold text-amber-700 dark:text-amber-400">{tr("Chưa bắt đầu", "Not started")}</span>
                                  )}
                                </div>
                              </div>
                              <span
                                className={`font-mono tabular-nums text-xs font-bold ${
                                  isDone
                                    ? "text-emerald-700 dark:text-emerald-400"
                                    : isSevere
                                    ? "text-rose-600 dark:text-rose-400"
                                    : "text-zinc-950 dark:text-zinc-100"
                                }`}
                              >
                                {task.progressPercent ?? 0}%
                              </span>
                            </div>

                            <div className="space-y-2">
                              <StaffTaskStatus task={task} onUpdated={handleUpdateTask} />
                              {linkedTicket && (
                                <div className="flex justify-end pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedTicket(linkedTicket)}
                                    className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 px-3 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 transition-colors cursor-pointer"
                                  >
                                    <span className="material-symbols-outlined text-[15px]">
                                      {isPcccInspectionTicket(linkedTicket) ? "fact_check" : "receipt_long"}
                                    </span>
                                    <span>
                                      {isPcccInspectionTicket(linkedTicket)
                                        ? tr("Kiểm tra PCCC & Nộp biên bản", "Complete PCCC Checklist")
                                        : tr("Xử lý Ticket & Đề xuất phụ phí", "Handle Ticket & Propose Charge")}
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}

                    {myAssignedTickets.length > 0 && (
                      <div className="pt-3 border-t border-[#E4E6EC] dark:border-zinc-800 space-y-2.5">
                        <h4 className="font-display text-xs font-bold text-zinc-950 dark:text-zinc-100 uppercase tracking-wider">
                          {t("staff.assigned_tickets", "Ticket hỗ trợ & sự cố")} (<span className="font-mono tabular-nums">{myAssignedTickets.length}</span>)
                        </h4>
                        {myAssignedTickets.map((tk) => (
                          <div
                            key={tk.id}
                            className="p-3 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-zinc-950 dark:text-zinc-100">
                                {isPcccInspectionTicket(tk) && (
                                  <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-extrabold text-[#D97706] dark:border-amber-800 dark:bg-amber-950/60 dark:text-[#FCD34D]">
                                    <span className="material-symbols-outlined text-[12px]" aria-hidden="true">local_fire_department</span>
                                    <span>{tr("PCCC ĐỊNH KỲ", "PCCC AUDIT")}</span>
                                  </span>
                                )}
                                <span className="font-mono tabular-nums">#{tk.ticketNo}</span> ·{" "}
                                <span>{isPcccInspectionTicket(tk) ? formatPcccDisplaySubject(tk.subject) : tk.subject}</span>
                              </div>
                              <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                {tk.unitCode ? <><span className="font-sans">{tr("Ô kho", "Unit")}</span> <span className="font-mono tabular-nums">{tk.unitCode}</span> · </> : ""}
                                {isPcccInspectionTicket(tk) ? tr("Nội bộ cơ sở (PCCC)", "Internal PCCC Audit") : tk.customerName || tr("Khách hàng", "Customer")} · {tr("Trạng thái", "Status")}: {translateStatus ? translateStatus(tk.status) : tk.status}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setSelectedTicket(tk)}
                              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 px-3 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 transition-colors cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[15px]">
                                {isPcccInspectionTicket(tk) ? "fact_check" : "receipt_long"}
                              </span>
                              <span>
                                {isPcccInspectionTicket(tk)
                                  ? tr("Kiểm tra PCCC & Nộp biên bản", "Complete PCCC Checklist")
                                  : tr("Xử lý Ticket & Đề xuất phụ phí", "Handle Ticket & Propose Charge")}
                              </span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Right Column: Smart Floorplan & Staff Duty Facility Presence */}
          <div className="lg:col-span-6 space-y-5 lg:sticky lg:top-6 self-start" style={{ position: "sticky", top: "24px" }}>

            {/* Smart Floorplan Card */}
            <div className="bg-white dark:bg-[#18181B] p-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xs font-bold text-zinc-950 dark:text-zinc-100 uppercase tracking-wider">{t("manager.units", "Quản lý ô kho & Mặt bằng")}</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("units")}
                  className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white bg-[#F4F5F8] dark:bg-[#121216] border border-[#D4D7DF] dark:border-zinc-800 hover:border-zinc-400 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                >
                  {t("common.view", "Mở rộng")}
                </button>
              </div>

              <div className="relative rounded-md overflow-hidden border border-[#E4E6EC] dark:border-zinc-800 bg-[#18181B]">
                <img
                  src="https://images.unsplash.com/photo-1590496793929-36417d3117de?auto=format&fit=crop&w=800&q=80"
                  alt="Floorplan"
                  className="w-full h-36 object-cover"
                />
                <div className="absolute top-2 left-2 bg-[#18181B]/90 border border-zinc-700 text-white font-mono tabular-nums text-[10px] font-bold px-2 py-0.5 rounded-md">
                  {staffFacility?.facilityCode || "HCM-TD"}
                </div>
              </div>

              {/* Status Counters (Click any status to jump straight to filtered unit list) */}
              <div className="grid grid-cols-5 gap-1.5 text-center">
                <button
                  type="button"
                  onClick={() => jumpToUnitsWithFilter("available")}
                  className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 hover:border-emerald-500 py-2 rounded-md transition-colors cursor-pointer"
                >
                  <span className="block font-mono tabular-nums text-xs font-bold text-zinc-950 dark:text-zinc-100">
                    {loadingMetrics ? "..." : vacantUnits}
                  </span>
                  <span className="block text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">{t("status.available", "Sẵn sàng")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => jumpToUnitsWithFilter("occupied")}
                  className="bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/60 hover:border-indigo-500 py-2 rounded-md transition-colors cursor-pointer"
                >
                  <span className="block font-mono tabular-nums text-xs font-bold text-zinc-950 dark:text-zinc-100">
                    {loadingMetrics ? "..." : occupiedUnits}
                  </span>
                  <span className="block text-[10px] text-indigo-700 dark:text-indigo-400 font-semibold">{t("status.occupied", "Đang thuê")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => jumpToUnitsWithFilter("reserved")}
                  className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 hover:border-amber-500 py-2 rounded-md transition-colors cursor-pointer"
                >
                  <span className="block font-mono tabular-nums text-xs font-bold text-zinc-950 dark:text-zinc-100">
                    {loadingMetrics ? "..." : pendingUnits}
                  </span>
                  <span className="block text-[10px] text-amber-800 dark:text-amber-400 font-semibold">{t("status.reserved", "Đã giữ chỗ")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => jumpToUnitsWithFilter("cleaning")}
                  className="bg-[#F4F5F8] dark:bg-[#121216] border border-[#D4D7DF] dark:border-zinc-800 hover:border-zinc-500 py-2 rounded-md transition-colors cursor-pointer"
                >
                  <span className="block font-mono tabular-nums text-xs font-bold text-zinc-950 dark:text-zinc-100">
                    {loadingMetrics ? "..." : cleaningUnits}
                  </span>
                  <span className="block text-[10px] text-zinc-600 dark:text-zinc-400 font-semibold">{t("status.cleaning", "Vệ sinh")}</span>
                </button>

                <button
                  type="button"
                  onClick={() => jumpToUnitsWithFilter("maintenance")}
                  className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 hover:border-red-500 py-2 rounded-md transition-colors cursor-pointer"
                >
                  <span className="block font-mono tabular-nums text-xs font-bold text-zinc-950 dark:text-zinc-100">
                    {loadingMetrics ? "..." : maintenanceUnits}
                  </span>
                  <span className="block text-[10px] text-red-700 dark:text-red-400 font-semibold">{t("status.maintenance", "Bảo trì")}</span>
                </button>
              </div>

              {(pendingInspectionUnits > 0 || outOfServiceUnits > 0) && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {pendingInspectionUnits > 0 && (
                    <button
                      type="button"
                      onClick={() => jumpToUnitsWithFilter("pending_inspection")}
                      className="inline-flex items-center gap-1.5 rounded-md border border-sky-200 dark:border-sky-900 bg-sky-50 dark:bg-sky-950/40 hover:border-sky-500 px-2.5 py-1 text-[11px] font-bold text-sky-700 dark:text-sky-300 transition-colors cursor-pointer"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
                      <span>{t("status.pending_inspection", "Chờ kiểm tra")}:</span>
                      <span className="font-mono tabular-nums">{pendingInspectionUnits}</span>
                    </button>
                  )}
                  {outOfServiceUnits > 0 && (
                    <button
                      type="button"
                      onClick={() => jumpToUnitsWithFilter("out_of_service")}
                      className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 hover:border-zinc-500 px-2.5 py-1 text-[11px] font-bold text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" />
                      <span>{t("status.out_of_service", "Ngừng hoạt động")}:</span>
                      <span className="font-mono tabular-nums">{outOfServiceUnits}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Staff Assigned Facility Presence Card */}
            <div className="relative rounded-lg overflow-hidden border border-[#D4D7DF] dark:border-zinc-800 h-32 bg-[#18181B]">
              <img
                src={
                  staffFacility?.imageUrl ||
                  staffFacility?.photoUrl ||
                  "https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80"
                }
                alt={staffFacility?.facilityName || "Facility"}
                className="w-full h-full object-cover opacity-75"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/45 to-transparent flex items-end justify-between p-3.5">
                <div>
                  <p className="font-display text-xs font-bold text-white">
                    {staffFacility?.facilityName || tr("Trung tâm kho", "Facility Hub")}
                  </p>
                  <p className="font-mono tabular-nums text-[11px] text-zinc-300">
                    {staffFacility?.facilityCode || "HCM-TD"} · {totalUnits} <span className="font-sans">{tr("ô kho", "units")}</span>
                  </p>
                </div>
                <span className="whitespace-nowrap text-[10px] text-emerald-400 font-bold bg-[#18181B]/90 px-2 py-0.5 rounded-md border border-emerald-500/40">
                  {tr("Trực tuyến", "Online")}
                </span>
              </div>
            </div>

            {activeTab !== "shifts" && <StaffShiftSchedule facilityId={selectedFacilityId} timetable />}

          </div>

        </div>

      </main>

      {/* Ticket Detail & Propose Charge Modal */}
      <StaffAssignedTicketModal
        ticket={selectedTicket}
        isOpen={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        onSuccess={() => {
          setSelectedTicket(null);
          if (selectedFacilityId) loadDashboardData(selectedFacilityId);
        }}
      />

      {/* Shared Portal Footer */}
      <Footer />
    </div>
  );

}

