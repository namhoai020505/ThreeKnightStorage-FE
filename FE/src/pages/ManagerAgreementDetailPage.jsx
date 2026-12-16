import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  Printer,
  RefreshCw,
  Calendar,
  Clock,
  User,
  Phone,
  Mail,
  MapPin,
  Building2,
  ShieldCheck,
  AlertTriangle,
  FileText,
  Camera,
  Receipt,
  CheckCircle2,
  AlertCircle,
  FileCheck,
  Scale,
  Flame,
  Lock,
  Warehouse,
} from "lucide-react";
import managerService from "../api/managerCoreService";
import RentalTimelineCard from "../components/RentalTimelineCard";
import { formatStatusToEnglish, formatVnd } from "../lib/utils";
import { formatPlainDate, formatTimestamp } from "../utils/rentalTimelineUtils";
import { collectUniqueMediaUrls, resolveMediaUrl } from "../utils/mediaUrl";

function formatDateTime(value, isVi = true) {
  return formatTimestamp(value, isVi, { includeSeconds: true });
}

function formatDateOnly(value, isVi = true) {
  return formatPlainDate(value, isVi);
}

function getAgreementStatusLabel(status, isVi = true) {
  const s = String(status || "").toLowerCase();
  const map = {
    active: isVi ? "Hiệu lực" : "Active",
    overdue: isVi ? "Quá hạn" : "Overdue",
    delinquent: isVi ? "Nợ quá hạn" : "Delinquent",
    terminated: isVi ? "Đã thanh lý" : "Terminated",
    cancelled: isVi ? "Đã hủy" : "Cancelled",
    pending: isVi ? "Chờ xử lý" : "Pending",
    paid: isVi ? "Đã thanh toán" : "Paid",
    unpaid: isVi ? "Chưa thanh toán" : "Unpaid",
    completed: isVi ? "Hoàn tất" : "Completed",
  };
  return map[s] || formatStatusToEnglish(status);
}

function getStatusBadgeClass(status) {
  const s = String(status || "").toLowerCase();
  if (s === "active") return "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";
  if (s === "overdue" || s === "delinquent") return "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800";
  if (s === "terminated" || s === "cancelled") return "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-[#D4D7DF] dark:border-zinc-700";
  if (s === "pending") return "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800";
  return "bg-[#F4F5F8] dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-[#D4D7DF] dark:border-zinc-700";
}

export default function ManagerAgreementDetailPage() {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { id } = useParams();
  const navigate = useNavigate();
  const [agreement, setAgreement] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const data = await managerService.getAgreementDetail(id);
      setAgreement(data);
    } catch (err) {
      setError(err?.message || tr("Không thể tải chi tiết hợp đồng thuê kho.", "Unable to load rental agreement details."));
    } finally {
      setLoading(false);
    }
  }, [id, isVi]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
        <span className="material-symbols-outlined animate-spin text-[32px] text-[#2563EB] dark:text-[#3B82F6]">
          progress_activity
        </span>
        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
          {t("common.loading", tr("Đang tải hồ sơ hợp đồng...", "Loading agreement document..."))}
        </span>
      </div>
    );
  }

  if (error || !agreement) {
    return (
      <div className="space-y-4 max-w-4xl mx-auto">
        <button
          type="button"
          onClick={() => navigate("/manager-agreements")}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 transition cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>{t("common.back", tr("Quay lại danh sách hợp đồng", "Back to Agreements"))}</span>
        </button>
        <div className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {error || tr("Không tìm thấy thông tin hợp đồng.", "Agreement record not found.")}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      {/* Print Specific CSS */}
      <style>{`
        @media print {
          body {
            background: #ffffff !important;
            color: #0f172a !important;
            font-size: 11pt !important;
          }
          nav, aside, header, footer, .screen-only {
            display: none !important;
          }
          .contract-document-wrapper {
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
          }
          .page-break-inside-avoid {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      {/* Top Action Bar (Screen Only) */}
      <div className="screen-only flex flex-wrap items-center justify-between gap-4 border-b border-[#D4D7DF] dark:border-zinc-800 pb-4">
        <div className="flex items-center gap-3">
          <Link
            to="/manager-agreements"
            className="rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] p-2 text-zinc-600 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer"
            title={t("common.back", tr("Quay lại danh sách", "Back to list"))}
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-xl font-bold text-zinc-950 dark:text-zinc-100">
                {tr("Chi tiết hợp đồng", "Agreement Detail")} <span className="font-mono tabular-nums">#{agreement.agreementNo || agreement.id}</span>
              </h1>
              <span
                className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-sm text-[11px] font-semibold border ${getStatusBadgeClass(
                  agreement.status
                )}`}
              >
                {getAgreementStatusLabel(agreement.status, isVi)}
              </span>
            </div>
            <p className="font-mono tabular-nums text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {tr("Thời gian khởi tạo:", "Created at:")} {formatDateTime(agreement.createdAt, isVi)} · {tr("Giờ Việt Nam (UTC+7)", "Vietnam Time (UTC+7)")}
            </p>
          </div>
        </div>

        {/* Action Buttons: Refresh & Print (NO emergency reassignment button) */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadDetail}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800 transition cursor-pointer"
          >
            <RefreshCw size={14} />
            <span>{t("common.refresh", tr("Làm mới", "Refresh"))}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[#18181B] hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-3.5 py-1.5 text-xs font-bold text-white transition cursor-pointer"
          >
            <Printer size={15} />
            <span>{tr("In hợp đồng / Xuất PDF", "Print / Export PDF")}</span>
          </button>
        </div>
      </div>

      {/* Official Paper Contract Layout */}
      <div className="contract-document-wrapper rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-6 sm:p-10 text-zinc-900 dark:text-zinc-100 space-y-8">
        {/* Formal Header: Nation Motto & Storage System Header */}
        <header className="border-b-2 border-zinc-950 dark:border-zinc-700 pb-6 page-break-inside-avoid">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
            <div>
              <div className="flex items-center gap-2 font-display font-black tracking-wider text-zinc-950 dark:text-zinc-100 text-sm">
                <Warehouse className="text-[#2563EB] dark:text-[#3B82F6]" size={20} />
                <span>THREE KNIGHT SELF-STORAGE SYSTEM</span>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                Hệ thống dịch vụ lưu trữ thông minh &amp; quản lý tự động 24/7
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Hotline hỗ trợ: <strong className="font-mono text-zinc-800 dark:text-zinc-200">1900 8888</strong> • Email: <strong className="text-zinc-800 dark:text-zinc-200">support@g1storage.vn</strong>
              </p>
            </div>

            <div className="text-left sm:text-right">
              <p className="font-bold uppercase tracking-wider text-zinc-900 dark:text-zinc-100 text-[11px]">
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
              </p>
              <p className="text-[11px] font-semibold italic text-zinc-600 dark:text-zinc-400">
                Độc lập – Tự do – Hạnh phúc
              </p>
              <div className="mt-1 font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400">
                Mã HĐ: <strong className="text-zinc-950 dark:text-zinc-100 font-bold">{agreement.agreementNo || agreement.id}</strong>
              </div>
            </div>
          </div>

          <div className="mt-6 text-center">
            <h2 className="font-display text-xl sm:text-2xl font-black uppercase tracking-tight text-zinc-950 dark:text-zinc-100">
              HỢP ĐỒNG CHO THUÊ Ô KHO LƯU TRỮ CÁ NHÂN
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 italic">
              (Số: <span className="font-mono font-bold text-zinc-800 dark:text-zinc-200">{agreement.agreementNo || agreement.id}</span> — Căn cứ Bộ luật Dân sự và Quy chế hoạt động của Three Knight)
            </p>
          </div>
        </header>

        {/* 1. Mốc thời gian & Ngày giờ chi tiết (Milestones & Timestamps) */}
        <RentalTimelineCard
          source={agreement}
          mode="agreement"
          variant="full"
          includeSeconds
          embedded
          title={tr("Mốc thời gian & Lịch trình hiệu lực hợp đồng", "Agreement Timeline & Effective Dates")}
        />

        {/* 2. Điều I: Thông tin các bên ký kết (Hai bên tham gia hợp đồng) */}
        <section className="page-break-inside-avoid space-y-3">
          <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
            <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-[#18181B] dark:bg-[#2563EB] text-white font-mono font-extrabold text-[11px]">
              01
            </span>
            <span>{tr("Điều 1: Thông tin các bên tham gia hợp đồng", "Section 1: Contracting Parties Information")}</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Bên A: Đơn vị cho thuê */}
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 p-4 space-y-2.5 bg-white dark:bg-[#18181B]">
              <div className="flex items-center justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2563EB] dark:text-[#3B82F6] flex items-center gap-1.5">
                  <Building2 size={15} />
                  <span>{tr("Bên A: Bên cho thuê kho", "Party A: Storage Provider")}</span>
                </span>
                <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">{tr("Đơn vị vận hành", "Operator")}</span>
              </div>

              <div className="text-xs space-y-1.5 text-zinc-700 dark:text-zinc-300">
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px]">{tr("Cơ sở lưu trữ:", "Storage Facility:")}</span>
                  <strong className="text-zinc-950 dark:text-zinc-100">
                    {agreement.facilityName || (agreement.facilityId ? tr(`Cơ sở #${agreement.facilityId}`, `Facility #${agreement.facilityId}`) : "Thu Duc Self Storage")}
                  </strong>
                  {agreement.facilityCode && <span className="ml-1.5 font-mono text-[10px] bg-[#F4F5F8] dark:bg-zinc-800 border border-[#D4D7DF] dark:border-zinc-700 px-1.5 py-0.5 rounded-sm text-zinc-700 dark:text-zinc-300">{agreement.facilityCode}</span>}
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px]">{tr("Địa chỉ cơ sở:", "Facility Address:")}</span>
                  <span className="text-zinc-800 dark:text-zinc-200">
                    {[agreement.facilityAddress, agreement.facilityWard, agreement.facilityDistrict, agreement.facilityCity].filter(Boolean).join(", ") || "Số 123 Đường Võ Văn Ngân, P. Linh Chiểu, TP. Thủ Đức, TP. Hồ Chí Minh"}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px]">{tr("Khung giờ hoạt động:", "Operating Hours:")}</span>
                  <span className="text-zinc-800 dark:text-zinc-200">
                    {agreement.facilityOpeningTime ? `${agreement.facilityOpeningTime} - ${agreement.facilityClosingTime}` : tr("06:00 - 22:00 (Ra vào bằng mã số / thẻ từ 24/7)", "06:00 - 22:00 (24/7 PIN / RFID Access)")}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px]">{tr("Đại diện cơ sở:", "Facility Representative:")}</span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">{tr("Quản lý vận hành cơ sở (Facility Manager)", "Facility Manager")}</span>
                </div>
              </div>
            </div>

            {/* Bên B: Khách hàng thuê */}
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 p-4 space-y-2.5 bg-white dark:bg-[#18181B]">
              <div className="flex items-center justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <User size={15} />
                  <span>{tr("Bên B: Khách hàng thuê kho", "Party B: Lessee / Customer")}</span>
                </span>
                <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">{tr("Chủ thể thuê", "Lessee")}</span>
              </div>

              <div className="text-xs space-y-1.5 text-zinc-700 dark:text-zinc-300">
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px]">{tr("Họ và tên khách hàng:", "Customer Full Name:")}</span>
                  <strong className="text-zinc-950 dark:text-zinc-100 text-sm">{agreement.customerName || "—"}</strong>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-zinc-500 dark:text-zinc-400 block text-[11px]">{tr("Số điện thoại:", "Phone Number:")}</span>
                    <strong className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">{agreement.customerPhone || "—"}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-500 dark:text-zinc-400 block text-[11px]">{tr("Số CCCD / CMND:", "National ID / CCCD:")}</span>
                    <strong className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">{agreement.customerIdentityNumber || tr("Đã xác thực trên hệ thống", "Verified in system")}</strong>
                  </div>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px]">{tr("Email liên hệ:", "Contact Email:")}</span>
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">{agreement.customerEmail || "—"}</span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px]">{tr("Địa chỉ thường trú / Liên lạc:", "Permanent / Contact Address:")}</span>
                  <span className="text-zinc-800 dark:text-zinc-200">{agreement.customerAddress || tr("Địa chỉ đã cập nhật trong hồ sơ cá nhân", "Address updated in personal profile")}</span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block text-[11px]">{tr("Liên hệ khẩn cấp:", "Emergency Contact:")}</span>
                  <span className="text-zinc-700 dark:text-zinc-300">
                    {agreement.emergencyContactName ? `${agreement.emergencyContactName} (${tr("SĐT", "Tel")}: ${agreement.emergencyContactPhone || "—"})` : tr("Chưa đăng ký", "Not registered")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Điều II: Quy cách Ô kho thuê & Thông số kỹ thuật */}
        <section className="page-break-inside-avoid space-y-3">
          <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
            <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-[#18181B] dark:bg-[#2563EB] text-white font-mono font-extrabold text-[11px]">
              02
            </span>
            <span>{tr("Điều 2: Quy cách ô kho thuê & Vị trí mặt bằng", "Section 2: Storage Unit Specifications & Location")}</span>
          </h3>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 bg-[#F4F5F8] dark:bg-[#18181B] p-4 rounded-lg border border-[#E4E6EC] dark:border-zinc-800 text-xs">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                {tr("Mã định danh ô kho", "Unit Code")}
              </span>
              <div className="font-mono tabular-nums text-base font-black text-zinc-950 dark:text-zinc-100 mt-0.5">
                {agreement.unitCode ? tr(`Kho ${agreement.unitCode}`, `Unit ${agreement.unitCode}`) : tr("Chưa chỉ định ô kho", "Unassigned")}
              </div>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                {tr("Phân loại quy chuẩn", "Unit Category")}
              </span>
              <div className="font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
                {agreement.unitTypeName || tr("Kho Tiêu chuẩn (Standard)", "Standard Storage Unit")}
              </div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                {agreement.climateControlled ? tr("Có điều hòa & hút ẩm 24/7", "24/7 Climate & Humidity Controlled") : tr("Kho thoáng khí tự nhiên", "Naturally Ventilated")}
              </div>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                {tr("Vị trí & Phân khu", "Floor & Zone")}
              </span>
              <div className="font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                {agreement.floorLabel ? tr(`Tầng ${agreement.floorLabel}`, `Floor ${agreement.floorLabel}`) : tr("Tầng 1", "Floor 1")} · {agreement.zoneLabel ? tr(`Phân khu ${agreement.zoneLabel}`, `Zone ${agreement.zoneLabel}`) : tr("Khu vực kho A", "Zone A")}
              </div>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                {tr("Diện tích & Thể tích", "Area & Volume")}
              </span>
              <div className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                {agreement.unitAreaM2 ? `${agreement.unitAreaM2} m²` : "—"} · {agreement.unitVolumeM3 ? `${agreement.unitVolumeM3} m³` : "—"}
              </div>
              <div className="font-mono tabular-nums text-[10px] text-zinc-500 dark:text-zinc-400">
                {agreement.unitLengthM && agreement.unitWidthM ? `${agreement.unitLengthM}m × ${agreement.unitWidthM}m × ${agreement.unitHeightM || 2.5}m` : tr("Kích thước tiêu chuẩn", "Standard dimensions")}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Điều III: Điều khoản tài chính, Tiền cọc & Lịch sử hóa đơn */}
        <section className="page-break-inside-avoid space-y-3">
          <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
            <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-[#18181B] dark:bg-[#2563EB] text-white font-mono font-extrabold text-[11px]">
              03
            </span>
            <span>{tr("Điều 3: Giá thuê, Tiền cọc bảo đảm & Nghĩa vụ thanh toán", "Section 3: Rent, Security Deposit & Payment Obligations")}</span>
          </h3>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 p-3.5 bg-white dark:bg-[#18181B] space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                {tr("Giá thuê định kỳ / tháng", "Monthly Rent")}
              </span>
              <div className="font-display font-mono tabular-nums text-base font-extrabold text-zinc-950 dark:text-zinc-100">
                {formatVnd(agreement.monthlyRent || 0)}
              </div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-400">{tr("Chu kỳ thanh toán hàng tháng", "Monthly billing cycle")}</div>
            </div>

            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 p-3.5 bg-white dark:bg-[#18181B] space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                {tr("Tiền đặt cọc bảo đảm", "Security Deposit")}
              </span>
              <div className="font-display font-mono tabular-nums text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                {formatVnd(agreement.depositAmount || 0)}
              </div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-400">{tr("Bảo lưu hoàn trả sau thanh lý hợp đồng", "Refundable upon lease settlement")}</div>
            </div>

            <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 p-3.5 bg-white dark:bg-[#18181B] space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 block">
                {tr("Tổng công nợ còn lại", "Outstanding Balance")}
              </span>
              <div className={`font-display font-mono tabular-nums text-base font-extrabold ${agreement.totalDebt > 0 ? "text-rose-600 dark:text-rose-400" : "text-zinc-900 dark:text-zinc-100"}`}>
                {formatVnd(agreement.totalDebt || 0)}
              </div>
              <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                {agreement.totalDebt > 0 ? tr("Có hóa đơn quá hạn cần thanh toán", "Has overdue invoices requiring payment") : tr("Đã thanh toán đầy đủ các kỳ", "All billing periods paid in full")}
              </div>
            </div>
          </div>

          {/* Lịch sử hóa đơn */}
          <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 p-4 space-y-3 bg-white dark:bg-[#18181B] mt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Receipt size={14} />
                <span>{tr("Danh sách hóa đơn phát sinh", "Issued Invoices")}</span>
              </span>
              <span className="font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400">
                {(agreement.invoices ?? []).length} {tr("hóa đơn ghi nhận", "invoice(s)")}
              </span>
            </div>

            {(agreement.invoices ?? []).length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 italic">
                {tr("Chưa có hóa đơn nào được phát hành cho hợp đồng này.", "No invoices issued for this agreement yet.")}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      <th className="px-3 py-2">{tr("Mã hóa đơn", "Invoice #")}</th>
                      <th className="px-3 py-2">{tr("Ngày phát hành", "Issue Date")}</th>
                      <th className="px-3 py-2">{tr("Hạn nộp tiền", "Due Date")}</th>
                      <th className="px-3 py-2 text-right">{tr("Đã thanh toán", "Paid")}</th>
                      <th className="px-3 py-2 text-right">{tr("Tổng số tiền", "Total")}</th>
                      <th className="px-3 py-2 text-center">{tr("Trạng thái", "Status")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-800">
                    {agreement.invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-[#F4F5F8]/70 dark:hover:bg-zinc-900/60">
                        <td className="px-3 py-2.5 font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">{inv.invoiceNo}</td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap">{formatDateOnly(inv.issueDate, isVi)}</td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-zinc-800 dark:text-zinc-200 font-medium whitespace-nowrap">{formatDateOnly(inv.dueDate, isVi)}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">{formatVnd(inv.paidAmount)}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">{formatVnd(inv.totalAmount)}</td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase ${
                            String(inv.status).toLowerCase() === "paid" ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800" :
                            String(inv.status).toLowerCase() === "overdue" ? "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800" :
                            "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                          }`}>
                            {getAgreementStatusLabel(inv.status, isVi)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* 5. Điều IV: Quy định tự quản tài sản sau bàn giao & Bằng chứng ảnh hiện trạng ô kho */}
        <section className="page-break-inside-avoid space-y-3">
          <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
            <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-[#18181B] dark:bg-[#2563EB] text-white font-mono font-extrabold text-[11px]">
              04
            </span>
            <span>
              {tr(
                "Điều 4: Quy định tự quản tài sản sau bàn giao & Bằng chứng hình ảnh hiện trạng ô kho",
                "Section 4: Post-Handover Self-Custody & Unit Condition Photo Evidence"
              )}
            </span>
          </h3>

          <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 p-4 space-y-4 bg-white dark:bg-[#18181B] text-xs leading-relaxed">
            <div className="rounded-md border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/50 dark:bg-indigo-950/25 p-3.5 space-y-2 text-zinc-800 dark:text-zinc-200">
              <p className="font-bold text-indigo-950 dark:text-indigo-200">
                4.1. Nguyên tắc không quản lý tài sản lưu trữ sau khi bàn giao (Handover):
              </p>
              <ul className="list-disc pl-5 space-y-1 text-[11px] text-zinc-700 dark:text-zinc-300">
                <li>
                  Kể từ thời điểm Bên A hoàn tất thủ tục bàn giao ô kho (<strong>handover</strong>) cho Bên B, hệ thống Three Knight <strong>không quản lý, không kiểm đếm và không xác minh</strong> danh mục hàng hóa, tài sản mà Bên B tự đưa vào hoặc lấy ra khỏi ô kho.
                </li>
                <li>
                  Bên B có toàn quyền sử dụng hợp pháp không gian ô kho đã thuê, đồng thời tự chịu trách nhiệm đóng gói, bảo quản, mua bảo hiểm tài sản (nếu cần) và tự khóa kín ô kho sau mỗi lần ra vào.
                </li>
              </ul>

              <p className="font-bold text-indigo-950 dark:text-indigo-200 pt-1.5 border-t border-indigo-200/70 dark:border-indigo-900/60">
                4.2. Chụp ảnh hiện trạng ô kho trước khi bàn giao &amp; Bằng chứng hư hại khi trả kho:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-[11px] text-zinc-700 dark:text-zinc-300">
                <li>
                  Trước khi bàn giao ô kho cho Bên B, nhân viên Bên A <strong>bắt buộc chụp và lưu ảnh hiện trạng ô kho trống</strong> (cửa, khóa, sàn, tường) làm mốc đối chiếu gốc khi kết thúc hợp đồng.
                </li>
                <li>
                  Khi Bên B hoàn trả ô kho, nhân viên Bên A đối chiếu tình trạng thực tế với bộ ảnh bàn giao ban đầu. Nếu phát sinh hư hại, mất phụ kiện hoặc cần vệ sinh, nhân viên <strong>bắt buộc ghi nhận báo cáo kèm hình ảnh hiện trường làm bằng chứng</strong> trước khi khấu trừ tiền cọc hoặc xuất hóa đơn phụ phí.
                </li>
              </ul>
            </div>

            {(() => {
              const checkIn = agreement.checkInInspection;
              const checkOut = agreement.checkOutInspection;
              const checkInPhotos = collectUniqueMediaUrls(
                checkIn?.photoUrls,
                (checkIn?.items || []).map((it) => it?.photoUrl)
              );
              const checkOutPhotos = collectUniqueMediaUrls(
                checkOut?.photoUrls,
                (checkOut?.items || []).map((it) => it?.photoUrl)
              );
              const damageItems = (checkOut?.items || []).filter(
                (it) => Number(it.chargeAmount || 0) > 0 || ["damaged", "missing"].includes(String(it.condition || "").toLowerCase())
              );

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Pre-handover Check-in Baseline Photos */}
                  <div className="rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold uppercase tracking-wider text-[11px] text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                        <Camera size={14} className="text-[#2563EB] dark:text-[#60A5FA]" />
                        {tr("Ảnh hiện trạng trước bàn giao (Check-in)", "Pre-Handover Baseline (Check-in)")}
                      </span>
                      <span className="font-mono text-[10px] font-bold text-zinc-500 dark:text-zinc-400">
                        {checkInPhotos.length} {tr("ảnh", "photo(s)")}
                      </span>
                    </div>
                    {checkIn?.inspectedAt && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {tr("Chụp lúc:", "Captured:")} <span className="font-mono tabular-nums">{formatDateTime(checkIn.inspectedAt, isVi)}</span>
                        {checkIn.inspectedByName ? ` · ${checkIn.inspectedByName}` : ""}
                      </p>
                    )}
                    {checkInPhotos.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {checkInPhotos.map((rawUrl, idx) => {
                          const href = resolveMediaUrl(rawUrl) || rawUrl;
                          return (
                            <a
                              key={rawUrl}
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block overflow-hidden rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B]"
                            >
                              <div className="aspect-[4/3] overflow-hidden">
                                <img src={href} alt={tr(`Ảnh bàn giao #${idx + 1}`, `Baseline #${idx + 1}`)} className="h-full w-full object-cover" />
                              </div>
                            </a>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 italic">
                        {tr("Chưa có ảnh hiện trạng trước bàn giao.", "No pre-handover baseline photos recorded.")}
                      </p>
                    )}
                  </div>

                  {/* Move-out Check-out Comparison & Damage Evidence */}
                  <div className="rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold uppercase tracking-wider text-[11px] text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                        <Camera size={14} className="text-amber-600 dark:text-amber-400" />
                        {tr("Ảnh nghiệm thu trả kho (Check-out)", "Move-Out Inspection Evidence (Check-out)")}
                      </span>
                      <span className="font-mono text-[10px] font-bold text-zinc-500 dark:text-zinc-400">
                        {checkOutPhotos.length} {tr("ảnh", "photo(s)")}
                      </span>
                    </div>
                    {checkOut?.inspectedAt && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {tr("Nghiệm thu lúc:", "Inspected:")} <span className="font-mono tabular-nums">{formatDateTime(checkOut.inspectedAt, isVi)}</span>
                        {checkOut.inspectedByName ? ` · ${checkOut.inspectedByName}` : ""}
                      </p>
                    )}
                    {checkOutPhotos.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {checkOutPhotos.map((rawUrl, idx) => {
                          const href = resolveMediaUrl(rawUrl) || rawUrl;
                          return (
                            <a
                              key={rawUrl}
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block overflow-hidden rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B]"
                            >
                              <div className="aspect-[4/3] overflow-hidden">
                                <img src={href} alt={tr(`Ảnh trả kho #${idx + 1}`, `Move-out #${idx + 1}`)} className="h-full w-full object-cover" />
                              </div>
                            </a>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 italic">
                        {checkOut
                          ? tr("Không có ảnh hư hại ghi nhận khi trả kho.", "No damage evidence photos recorded at move-out.")
                          : tr("Hợp đồng chưa thực hiện nghiệm thu trả kho.", "Move-out inspection has not been completed yet.")}
                      </p>
                    )}
                    {damageItems.length > 0 && (
                      <div className="border-t border-[#E4E6EC] dark:border-zinc-800 pt-2 space-y-1 text-[11px]">
                        <p className="font-bold text-rose-700 dark:text-rose-400">
                          {tr("Hư hại ghi nhận khi trả kho:", "Recorded move-out damages:")}
                        </p>
                        {damageItems.map((di, idx) => (
                          <div key={di.itemId || idx} className="flex items-center justify-between gap-2 text-zinc-700 dark:text-zinc-300">
                            <span className="truncate">· {di.itemName}</span>
                            <span className="font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                              {formatVnd(di.chargeAmount || 0)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </section>

        {/* 6. Điều V: Nội quy cơ sở kho & Quy định an toàn PCCC (CRITICAL REQUIREMENTS) */}
        <section className="page-break-inside-avoid space-y-3">
          <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
            <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-[#18181B] dark:bg-[#2563EB] text-white font-mono font-extrabold text-[11px]">
              05
            </span>
            <span>Điều 5: Nội quy cơ sở kho &amp; An toàn phòng cháy chữa cháy (PCCC)</span>
          </h3>

          <div className="rounded-lg border border-rose-200 dark:border-rose-800/80 bg-rose-50/40 dark:bg-rose-950/20 p-4 space-y-3 text-xs leading-relaxed">
            <div className="flex items-center gap-2 font-bold text-rose-900 dark:text-rose-300 text-xs">
              <Flame size={16} className="text-rose-600 dark:text-rose-400" />
              <span>5.1. Danh mục hàng hóa và chất TUYỆT ĐỐI CẤM lưu trữ trong ô kho:</span>
            </div>

            <ul className="list-disc pl-5 space-y-1 text-zinc-700 dark:text-zinc-300 text-[11px]">
              <li>
                <strong className="text-rose-800 dark:text-rose-300">Chất dễ cháy nổ:</strong> Xăng, dầu, bình gas, cồn công nghiệp, hóa chất ăn mòn, chất oxy hóa mạnh, pháo nổ, diêm quẹt và các chất dễ tự bốc cháy.
              </li>
              <li>
                <strong className="text-rose-800 dark:text-rose-300">Vũ khí &amp; Vật liệu cấm:</strong> Súng đạn, vũ khí quân dụng, công cụ hỗ trợ chưa được cấp phép của cơ quan công an.
              </li>
              <li>
                <strong className="text-rose-800 dark:text-rose-300">Hàng sinh vật &amp; Thực phẩm tươi sống:</strong> Động vật sống, côn trùng, thực phẩm tươi sống dễ ôi thiu phát sinh vi khuẩn, nấm mốc hoặc mùi nồng nặc gây ảnh hưởng kho xung quanh.
              </li>
              <li>
                <strong className="text-rose-800 dark:text-rose-300">Hàng hóa bất hợp pháp:</strong> Hàng lậu, hàng giả, hàng quốc cấm, ma túy, chất kích thích hoặc tài sản có nguồn gốc phạm pháp.
              </li>
              <li>
                <strong className="text-rose-800 dark:text-rose-300">Tài sản đặc thù:</strong> Tiền mặt số lượng lớn, vàng bạc kim khí quý không khai báo bảo hiểm chuyên dụng riêng biệt.
              </li>
            </ul>

            <div className="border-t border-rose-200/70 dark:border-rose-800/60 pt-2.5 flex items-center gap-2 font-bold text-zinc-950 dark:text-zinc-100 text-xs">
              <ShieldCheck size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
              <span>5.2. Quy tắc an ninh, bảo mật &amp; PCCC tại cơ sở:</span>
            </div>

            <ul className="list-disc pl-5 space-y-1 text-zinc-700 dark:text-zinc-300 text-[11px]">
              <li>Nghiêm cấm tuyệt đối việc hút thuốc lá, sử dụng nguồn nhiệt, ngọn lửa trần hoặc đấu nối nguồn điện tùy tiện trong khuôn viên ô kho.</li>
              <li>Bên B có nghĩa vụ tự bảo quản mã khóa PIN, thẻ từ và chìa khóa ô kho riêng. Mọi hành vi cấp quyền cho bên thứ ba phải được khai báo với ban quản lý cơ sở.</li>
              <li>Luôn giữ lối đi chung thông thoáng, không để vật cản trước cửa ô kho hoặc các lối thoát hiểm của tòa nhà.</li>
              <li>Nghiêm cấm dùng ô kho làm nơi cư trú, nơi lưu trú qua đêm, phòng làm việc cố định hoặc các hoạt động chế biến sản xuất.</li>
            </ul>
          </div>
        </section>

        {/* 7. Điều VI, VII, VIII: Quyền & Nghĩa vụ, Xử lý vi phạm */}
        <section className="page-break-inside-avoid space-y-4 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
          <div className="space-y-2">
            <h4 className="font-display font-bold text-zinc-950 dark:text-zinc-100 uppercase text-xs flex items-center gap-1.5">
              <Scale size={15} className="text-[#2563EB] dark:text-[#3B82F6]" />
              <span>Điều 6: Quyền và nghĩa vụ của các bên</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 p-3.5 bg-white dark:bg-[#18181B] space-y-1.5">
                <span className="font-bold text-[#2563EB] dark:text-[#3B82F6] text-[11px] block">6.1. Về phía Bên A (Three Knight):</span>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
                  - Bảo đảm cơ sở vật chất, hệ thống chiếu sáng, camera an ninh 24/7 và hệ thống PCCC hoạt động ổn định.<br />
                  - Chụp ảnh hiện trạng ô kho trước khi bàn giao (handover) làm cơ sở đối chiếu khi nhận lại kho; mọi hư hại ghi nhận lúc trả kho đều phải đính kèm ảnh hiện trường làm bằng chứng.<br />
                  - Không quản lý, không kiểm kê và không chịu trách nhiệm đối với danh mục đồ đạc Bên B tự cất giữ trong ô kho sau thời điểm bàn giao (ngoại trừ thiệt hại chứng minh được phát sinh trực tiếp do lỗi hạ tầng của Bên A).<br />
                  - Được quyền mở cửa kiểm tra ô kho trong các tình huống khẩn cấp (khói, báo cháy, nghi vấn vi phạm pháp luật hoặc theo lệnh của cơ quan chức năng).
                </p>
              </div>

              <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 p-3.5 bg-white dark:bg-[#18181B] space-y-1.5">
                <span className="font-bold text-emerald-700 dark:text-emerald-400 text-[11px] block">6.2. Về phía Bên B (Khách hàng thuê):</span>
                <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
                  - Sử dụng ô kho đúng mục đích và tuân thủ nghiêm chỉnh Nội quy cơ sở kho.<br />
                  - Thanh toán tiền thuê đúng hạn định ghi trên hóa đơn phát hành hàng tháng.<br />
                  - Tự quản lý và chịu hoàn toàn trách nhiệm đối với mọi tài sản, đồ đạc cất giữ bên trong ô kho kể từ sau thời điểm nhận bàn giao.<br />
                  - Hoàn trả ô kho đúng hiện trạng sạch sẽ ban đầu; bồi thường thiệt hại nếu gây hư hỏng thiết bị, cửa khóa, tường vách kho của Bên A theo biên bản nghiệm thu có ảnh bằng chứng.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 p-3.5 bg-[#F4F5F8] dark:bg-[#18181B] space-y-1.5">
            <h4 className="font-display font-bold text-zinc-950 dark:text-zinc-100 uppercase text-xs flex items-center gap-1.5">
              <AlertTriangle size={15} className="text-amber-600 dark:text-amber-400" />
              <span>Điều 7: Chế tài quá hạn thanh toán &amp; Quy chế thanh lý tài sản</span>
            </h4>
            <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-relaxed">
              - Trường hợp chậm nộp tiền thuê sau <strong>01 ngày</strong> kể từ ngày đến hạn: Hệ thống sẽ tự động tạm dừng quyền truy cập mở cửa ô kho cho đến khi hóa đơn được thanh toán đầy đủ.<br />
              - Trường hợp quá hạn quá <strong>30 ngày</strong>: Bên A có quyền đơn phương chấm dứt hợp đồng, khấu trừ toàn bộ tiền cọc để bù trừ công nợ và tiến hành niêm phong ô kho.<br />
              - Sau thời gian thông báo tối thiểu 15 ngày bằng văn bản/email/điện thoại mà Bên B không thanh lý công nợ và không đến nhận lại đồ đạc, Bên A có quyền thực hiện quy trình xử lý và thanh lý tài sản tồn đọng theo Quy định vận hành của hệ thống và luật pháp hiện hành.
            </p>
          </div>
        </section>

        {/* 8. Xác nhận ký kết điện tử hai bên (Digital Signatures) */}
        <section className="page-break-inside-avoid border-t-2 border-zinc-950 dark:border-zinc-700 pt-6">
          <div className="grid grid-cols-2 gap-8 text-center text-xs">
            {/* Bên A */}
            <div className="space-y-12">
              <div>
                <p className="font-display font-bold uppercase tracking-wider text-zinc-950 dark:text-zinc-100">
                  ĐẠI DIỆN BÊN CHO THUÊ (BÊN A)
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 italic">
                  (Ký, đóng dấu điện tử và xác nhận qua hệ thống)
                </p>
              </div>

              <div className="inline-block rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 px-4 py-2.5 text-indigo-900 dark:text-indigo-200">
                <div className="flex items-center justify-center gap-1.5 font-bold text-xs text-indigo-800 dark:text-indigo-300">
                  <CheckCircle2 size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
                  <span>ĐÃ KÝ ĐIỆN TỬ BỞI HỆ THỐNG THREE KNIGHT</span>
                </div>
                <div className="font-mono tabular-nums text-[10px] text-zinc-500 dark:text-zinc-400 mt-1">
                  Thời điểm: {formatDateTime(agreement.createdAt, isVi)}
                </div>
              </div>

              <p className="font-bold text-zinc-900 dark:text-zinc-100">
                BAN QUẢN LÝ CƠ SỞ KHO THREE KNIGHT
              </p>
            </div>

            {/* Bên B */}
            <div className="space-y-12">
              <div>
                <p className="font-display font-bold uppercase tracking-wider text-zinc-950 dark:text-zinc-100">
                  ĐẠI DIỆN BÊN THUÊ KHO (BÊN B)
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 italic">
                  (Khách hàng ký nhận hoặc xác thực điện tử)
                </p>
              </div>

              <div className="inline-block rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 px-4 py-2.5 text-emerald-900 dark:text-emerald-200">
                <div className="flex items-center justify-center gap-1.5 font-bold text-xs text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
                  <span>XÁC THỰC KÝ ĐIỆN TỬ QUA TÀI KHOẢN</span>
                </div>
                <div className="font-mono tabular-nums text-[10px] text-zinc-500 dark:text-zinc-400 mt-1">
                  Thời điểm: {formatDateTime(agreement.signedAt || agreement.createdAt, isVi)}
                </div>
              </div>

              <p className="font-bold text-zinc-900 dark:text-zinc-100">
                {agreement.customerName || "KHÁCH HÀNG"}
              </p>
            </div>
          </div>

          <div className="mt-8 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3 text-center text-[10px] text-zinc-500 dark:text-zinc-400 italic">
            Hợp đồng này được lưu trữ điện tử trên hệ thống quản lý Three Knight và có giá trị pháp lý tương đương bản in giấy theo Luật Giao dịch điện tử.
          </div>
        </section>
      </div>
    </div>
  );
}
