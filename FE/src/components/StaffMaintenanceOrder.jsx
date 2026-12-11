import SelectDropdown from "@/components/ui/select-dropdown";
import { useLanguage } from "../context/LanguageContext";
import { useRef, useState } from "react";
import staffFacilityService from "../api/staffFacilityService";

const PRIORITIES = ["low", "normal", "high", "urgent"];

export default function StaffMaintenanceOrder({
 unitId, onCreated }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("normal");
  const [blocksBooking, setBlocksBooking] = useState(true);
  const [estimatedCost, setEstimatedCost] = useState("0");
  const { t, lang, translateStatus } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const priorityLabel = (p) => {
    switch (p) {
      case "low": return tr("Thấp", "Low");
      case "normal": return tr("Bình thường", "Normal");
      case "high": return tr("Cao", "High");
      case "urgent": return tr("Khẩn cấp", "Urgent");
      default: return p;
    }
  };
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);
  const lock = useRef(false);

  async function submit(event) {
    event.preventDefault();
    const cost = Number(estimatedCost);
    if (!Number.isFinite(cost) || cost < 0) {
      setError(tr("Chi phí dự kiến phải lớn hơn hoặc bằng 0.", "Estimated cost must be zero or greater."));
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setLoading(true);
    setError("");
    try {
      const result = await staffFacilityService.createMaintenanceOrder(unitId, {
        title: title.trim(),
        description: description.trim(),
        priority,
        blocksBooking,
        estimatedCost: cost,
      });
      setCreated(result);
      await onCreated?.();
    } catch (err) {
      setError(err.message || tr("Không thể tạo lệnh bảo trì.", "Unable to create the maintenance order."));
    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  if (created) return <p role="status" className="mt-3 rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">{tr(`Đã tạo lệnh bảo trì ${created.workOrderNo || `#${created.id}`} (${translateStatus ? translateStatus(created.status) : created.status}).`, `Maintenance order ${created.workOrderNo || `#${created.id}`} created (${translateStatus ? translateStatus(created.status) : created.status}).`)}</p>;

  return <div className="mt-3 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3 text-xs">
    <button type="button" onClick={() => setOpen((value) => !value)} className={`inline-flex h-10 items-center gap-1.5 whitespace-nowrap px-3.5 font-bold transition-colors cursor-pointer ${open ? "rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] text-zinc-700 dark:text-zinc-300 hover:bg-[#F4F5F8] dark:hover:bg-zinc-800" : "bastion-chamfer-sm bg-red-700 text-white hover:bg-red-800"}`}><span className="material-symbols-outlined text-[15px]">{open ? "close" : "add"}</span>{open ? tr("Đóng biểu mẫu", "Close form") : tr("Tạo lệnh bảo trì", "Create order")}</button>
    {open && <form onSubmit={submit} className="mt-3 space-y-2.5">
      <label className="block font-semibold text-zinc-700 dark:text-zinc-300">{t("table.title", tr("Tiêu đề", "Title"))}<input required maxLength="255" value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 h-10 block w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB]" /></label>
      <label className="block font-semibold text-zinc-700 dark:text-zinc-300">{t("table.description", tr("Mô tả", "Description"))}<textarea required rows="3" value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 block w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] p-2.5 text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB]" /></label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="font-semibold text-zinc-700 dark:text-zinc-300">{t("table.priority", tr("Mức ưu tiên", "Priority"))}<SelectDropdown value={priority} onChange={(event) => setPriority(event.target.value)} className="mt-1 h-10 block w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 text-zinc-950 dark:text-zinc-100">{PRIORITIES.map((value) => <option key={value} value={value}>{priorityLabel(value)}</option>)}</SelectDropdown></label>
        <label className="font-semibold text-zinc-700 dark:text-zinc-300">{tr("Chi phí dự kiến", "Estimated cost")}<input type="number" min="0" step="1000" required value={estimatedCost} onChange={(event) => setEstimatedCost(event.target.value)} className="mt-1 h-10 block w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] px-3 font-mono tabular-nums text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB]" /></label>
      </div>
      <label className="flex items-center gap-2 font-semibold text-zinc-800 dark:text-zinc-200 cursor-pointer"><input type="checkbox" checked={blocksBooking} onChange={(event) => setBlocksBooking(event.target.checked)} className="h-4 w-4 accent-[#2563EB]" /> {tr("Chặn đặt chỗ mới cho ô kho này", "Block new bookings for this unit")}</label>
      {error && <p role="alert" className="rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-2 text-red-700 dark:text-red-300 font-medium">{error}</p>}
      <button disabled={loading} className="h-10 whitespace-nowrap bastion-chamfer-sm bg-red-700 hover:bg-red-800 px-4 font-bold text-white transition-colors disabled:opacity-50 cursor-pointer">{loading ? tr("Đang tạo...", "Creating...") : tr("Tạo lệnh bảo trì", "Create order")}</button>
    </form>}
  </div>;
}
