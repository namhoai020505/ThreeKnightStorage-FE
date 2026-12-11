import { useLanguage } from "../context/LanguageContext";
import { useState } from "react";
import staffSupportService from "../api/staffSupportService";
import MediaUpload from "./MediaUpload";

export default function TicketReportModal({ ticket, isOpen, onClose, onSuccess }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [result, setResult] = useState("Resolved"); // 'Resolved' | 'Severe_Need_Relocation'
  const [note, setNote] = useState("");
  const [evidenceUrls, setEvidenceUrls] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen || !ticket) return null;

  function handleAddPhoto(uploaded) {
    const url = uploaded?.url || (typeof uploaded === "string" ? uploaded : null);
    if (!url) return;
    setEvidenceUrls((prev) => [...prev, url]);
  }

  function handleRemovePhoto(indexToRemove) {
    setEvidenceUrls((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!note.trim()) {
      setError(tr("Vui lòng nhập ghi chú kết quả xử lý.", "Please enter resolution report notes."));
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const response = await staffSupportService.reportTicket(ticket.id, {
        result,
        note: note.trim(),
        evidenceUrls,
      });

      if (onSuccess) {
        onSuccess(response || { result, note, evidenceUrls });
      }
      onClose();
    } catch (err) {
      setError(err.message || tr("Không thể gửi báo cáo nghiệm thu. Vui lòng thử lại.", "Unable to submit report. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ticket-report-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-xl rounded-lg bg-white dark:bg-[#121216] p-6 text-zinc-950 dark:text-zinc-100 shadow-2xl border border-[#D4D7DF] dark:border-zinc-800 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-3.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[22px] text-[#2563EB] dark:text-[#3B82F6]">
                assignment_turned_in
              </span>
              <h2 id="ticket-report-modal-title" className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
                {tr(
                  `Báo cáo kết quả xử lý Ticket ${ticket.ticketNo || `#${ticket.id}`}`,
                  `Resolution Report for Ticket ${ticket.ticketNo || `#${ticket.id}`}`
                )}
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {ticket.subject || tr("Sự cố thiết bị / dọn dẹp kho", "Equipment issue / unit cleaning")}
              {ticket.unitCode && ` · ${tr("Ô kho:", "Unit:")} ${ticket.unitCode}`}
              {ticket.customerName && ` · ${tr("Khách:", "Customer:")} ${ticket.customerName}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 transition cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Radio kết quả xử lý */}
          <div>
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wide mb-2">
              {tr("Kết quả nghiệm thu / Đánh giá mức độ *", "Inspection Outcome / Severity Assessment *")}
            </label>
            <div className="space-y-2">
              {/* Option 1: Resolved */}
              <label
                className={`flex items-start gap-3 rounded-md border p-3.5 cursor-pointer transition ${
                  result === "Resolved"
                    ? "border-emerald-500 bg-emerald-50 dark:border-emerald-600 dark:bg-emerald-950/35"
                    : "border-[#D4D7DF] bg-white hover:bg-[#F4F5F8] dark:border-zinc-800 dark:bg-[#18181B] dark:hover:border-zinc-600"
                }`}
              >
                <input
                  type="radio"
                  name="ticketResult"
                  value="Resolved"
                  checked={result === "Resolved"}
                  onChange={() => setResult("Resolved")}
                  className="mt-1 accent-emerald-600"
                />
                <div className="flex-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-bold text-zinc-950 dark:text-zinc-100">
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                      <span className="material-symbols-outlined text-[16px]">check_circle</span>
                      {tr("Đã sửa / dọn xong", "Resolved (Fixed / Cleaned)")}
                    </span>
                    <span className="whitespace-nowrap rounded-sm border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {t("common.done", tr("Hoàn tất", "Done"))}
                    </span>
                  </div>
                  <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                    {tr(
                      "Công việc dọn dẹp, bảo trì hoặc sửa chữa đã hoàn thành tốt. Ô kho đảm bảo sạch sẽ, an toàn và sẵn sàng hoạt động bình thường.",
                      "Cleaning, maintenance, or repair work is complete. The unit is clean, safe, and ready for normal operation."
                    )}
                  </p>
                </div>
              </label>

              {/* Option 2: Severe_Need_Relocation */}
              <label
                className={`flex items-start gap-3 rounded-md border p-3.5 cursor-pointer transition ${
                  result === "Severe_Need_Relocation"
                    ? "border-red-500 bg-red-50 dark:border-red-600 dark:bg-red-950/35"
                    : "border-[#D4D7DF] bg-white hover:bg-[#F4F5F8] dark:border-zinc-800 dark:bg-[#18181B] dark:hover:border-zinc-600"
                }`}
              >
                <input
                  type="radio"
                  name="ticketResult"
                  value="Severe_Need_Relocation"
                  checked={result === "Severe_Need_Relocation"}
                  onChange={() => setResult("Severe_Need_Relocation")}
                  className="mt-1 accent-red-600"
                />
                <div className="flex-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2 font-bold text-zinc-950 dark:text-zinc-100">
                    <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
                      <span className="material-symbols-outlined text-[16px]">warning</span>
                      {tr("Hư hỏng nặng (Cần đổi kho)", "Severe Damage (Relocation Required)")}
                    </span>
                    <span className="whitespace-nowrap rounded-sm border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
                      {t("tickets.request_relocation", tr("Yêu cầu Manager đổi kho", "Request Manager Relocation"))}
                    </span>
                  </div>
                  <p className="mt-1 text-zinc-600 dark:text-zinc-400">
                    {tr(
                      "Sự cố nghiêm trọng không thể khắc phục ngay tại quầy (thấm dột nặng, hỏng kết cấu, kẹt cửa không thể mở). Yêu cầu Quản lý đổi sang ô kho tương đương 0 VNĐ cho khách.",
                      "Severe issue that cannot be fixed on-site (major leaks, structural damage, unopenable door). Request Facility Manager to relocate the customer at 0 VND."
                    )}
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Ghi chú Note */}
          <div>
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wide mb-1">
              {tr("Ghi chú kết quả xử lý *", "Resolution Notes *")}
            </label>
            <textarea
              rows={3}
              required
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setError("");
              }}
              placeholder={tr(
                "VD: Đã thay ổ khóa mới, lau dọn khử mùi xong / hoặc: Cửa kho kẹt trục ray nặng không kéo lên được, tường ngấm nước...",
                "e.g. Replaced lock and cleaned unit / or: Shutter track jammed severely, wall water leakage..."
              )}
              className="w-full rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3 text-xs text-zinc-950 outline-none focus:bg-white focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
            />
          </div>

          {/* Upload ảnh nghiệm thu EvidenceUrls */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 uppercase tracking-wide">
                {tr("Ảnh nghiệm thu / Bằng chứng hiện trường", "Inspection Photos / Field Evidence")}
              </label>
              <span className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                {isVi ? `${evidenceUrls.length} ảnh đã đính kèm` : `${evidenceUrls.length} photo(s) attached`}
              </span>
            </div>

            <MediaUpload
              label={tr("Tải lên ảnh nghiệm thu (JPG, PNG)", "Upload inspection photos (JPG, PNG)")}
              accept="image/*"
              multiple
              dropzone
              disabled={submitting}
              onUploaded={handleAddPhoto}
            />

            {evidenceUrls.length > 0 && (
              <div className="mt-2.5 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                {evidenceUrls.map((url, index) => (
                  <div
                    key={`${url}-${index}`}
                    className="group relative aspect-square overflow-hidden rounded-md border border-[#D4D7DF] bg-[#F4F5F8] dark:border-zinc-800 dark:bg-[#18181B]"
                  >
                    <img
                      src={url}
                      alt={tr(`Nghiệm thu ${index + 1}`, `Evidence ${index + 1}`)}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(index)}
                      className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-sm bg-black/75 text-white hover:bg-red-600 transition cursor-pointer"
                      title={tr("Xóa ảnh này", "Remove photo")}
                    >
                      <span className="material-symbols-outlined text-[13px]">close</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Footer buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#E4E6EC] dark:border-zinc-800 pt-3.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-h-[40px] whitespace-nowrap rounded-md border border-[#D4D7DF] bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:bg-zinc-800 transition cursor-pointer"
            >
              {tr("Hủy", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={submitting || !note.trim()}
              className={`min-h-[40px] inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-4 py-2 text-xs font-bold text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-50 cursor-pointer ${
                result === "Severe_Need_Relocation"
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">send</span>
              <span>
                {submitting
                  ? tr("Đang gửi báo cáo...", "Submitting report...")
                  : result === "Severe_Need_Relocation"
                  ? tr("Gửi báo cáo yêu cầu đổi kho", "Submit Relocation Report")
                  : tr("Gửi báo cáo nghiệm thu hoàn tất", "Submit Resolution Report")}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
