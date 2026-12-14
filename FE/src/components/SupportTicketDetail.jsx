import SelectDropdown from "@/components/ui/select-dropdown";
import { useEffect, useRef, useState } from "react";
import { Star, CheckCircle2, X } from "lucide-react";
import supportService from "../api/customerSupportService";
import { useLanguage } from "../context/LanguageContext";

function Attachments({ items, isVi }) {
  if (!items?.length) return null;
  const tr = (vi, en) => (isVi ? vi : en);
  return (
    <ul className="mt-2 space-y-2 text-sm">
      {items.map((file) => {
        const safeUrl = /^https?:\/\//i.test(file.objectUrl || "") ? file.objectUrl : null;
        const isImage = String(file.mimeType || file.contentType || "").toLowerCase().startsWith("image/")
          || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(file.fileName || "");
        return (
          <li key={file.id} className="break-words">
            {safeUrl && isImage ? (
              <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="block w-fit">
                <img src={safeUrl} alt={file.fileName || tr("Tệp đính kèm", "Attachment")} loading="lazy" className="max-h-64 max-w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 object-contain" />
                <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">{file.fileName || tr("Hình ảnh", "Image")}</span>
              </a>
            ) : (
              safeUrl ? <a className="text-[#2563EB] dark:text-[#60A5FA] underline" href={safeUrl} target="_blank" rel="noopener noreferrer">{file.fileName || tr("Tệp", "File")}</a> : <span>{file.fileName || tr("Tệp", "File")}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function SupportTicketDetail({ ticketId, onClose, onTicketUpdated }) {
  const { t, formatDate, formatCurrency, translateStatus, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const dialogRef = useRef(null);
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const rateLock = useRef(false);
  const [score, setScore] = useState("");
  const [hoveredScore, setHoveredScore] = useState(0);
  const [comment, setComment] = useState("");
  const [ratingBusy, setRatingBusy] = useState(false);
  const [ratingError, setRatingError] = useState("");
  const [ratingSaved, setRatingSaved] = useState(false);
  const [refreshError, setRefreshError] = useState("");

  const ratingLabels = {
    1: t("support.rating_1", tr("1 sao - Rất không hài lòng", "1 star - Very dissatisfied")),
    2: t("support.rating_2", tr("2 sao - Chưa hài lòng", "2 stars - Dissatisfied")),
    3: t("support.rating_3", tr("3 sao - Bình thường", "3 stars - Neutral")),
    4: t("support.rating_4", tr("4 sao - Hài lòng", "4 stars - Satisfied")),
    5: t("support.rating_5", tr("5 sao - Rất hài lòng / Xuất sắc", "5 stars - Very satisfied / Excellent")),
  };

  async function refreshTicket() {
    setRefreshError("");
    try {
      const updated = await supportService.getTicketDetail(ticketId);
      setTicket(updated);
      onTicketUpdated?.(updated);
    } catch {
      setRefreshError(t("common.error", "Error refreshing details"));
    }
  }

  async function handleRate(event) {
    event.preventDefault();
    if (rateLock.current || ratingSaved || ticket?.rating || ticket?.ratingScore) return;
    setRatingError("");
    const value = Number(score);
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      setRatingError(t("common.required", tr("Vui lòng chọn mức đánh giá từ 1 đến 5 sao", "Please select a rating from 1 to 5 stars")));
      return;
    }
    rateLock.current = true;
    setRatingBusy(true);
    try {
      await supportService.confirmAndRate(ticketId, { score: value, comment: comment.trim() });
      setRatingSaved(true);
      await refreshTicket();
    } catch (err) {
      setRatingError(err.message || t("common.error", "Error submitting rating"));
    } finally {
      rateLock.current = false;
      setRatingBusy(false);
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog && dialog.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    let active = true;
    supportService.getTicketDetail(ticketId)
      .then((data) => {
        if (active) {
          setTicket(data);
          if (data?.rating?.score || data?.ratingScore) {
            setScore(String(data.rating?.score || data.ratingScore));
            if (data.rating?.comment) setComment(data.rating.comment);
          }
        }
      })
      .catch((err) => {
        if (active) setError(err.status === 404 ? t("common.no_data", "Not found") : err.message || t("common.error", "Error loading"));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [ticketId, attempt, t]);

  const hasExistingRating = Boolean(ticket?.rating || ticket?.ratingScore || ratingSaved);

  return (
    <dialog
      ref={dialogRef}
      onCancel={onClose}
      aria-labelledby="ticket-detail-title"
      className="fixed inset-0 m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto overscroll-contain rounded-lg bg-white dark:bg-[#121216] p-6 pb-28 text-zinc-950 dark:text-zinc-100 border border-[#D4D7DF] dark:border-zinc-800 shadow-2xl backdrop:bg-black/50"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3.5">
        <div>
          <h2 id="ticket-detail-title" className="font-display text-lg font-extrabold tracking-tight text-zinc-950 dark:text-white">
            {t("support.ticket_no", tr("Yêu cầu hỗ trợ", "Support Ticket"))} <span className="font-mono tabular-nums">#{ticket?.ticketNo || ticketId}</span>
          </h2>
          {ticket?.facilityName && (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {ticket.facilityName} {ticket.unitName ? `• ${ticket.unitName}` : ""}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex min-h-[36px] items-center gap-1 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#18181B] px-3 py-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition hover:border-[#18181B] hover:text-zinc-950 dark:hover:text-white cursor-pointer"
        >
          <X size={14} />
          {t("common.close", "Đóng")}
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">
          <span className="material-symbols-outlined text-[28px] animate-spin mb-2 text-[#2563EB] dark:text-[#3B82F6]">progress_activity</span>
          <p>{t("common.loading", "Đang tải chi tiết yêu cầu...")}</p>
        </div>
      ) : error ? (
        <div className="mt-4 p-4 rounded-md bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/60">
          <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">{error}</p>
          <button
            type="button"
            className="mt-3 text-sm font-semibold text-[#2563EB] dark:text-[#60A5FA] underline cursor-pointer"
            onClick={() => { setError(""); setLoading(true); setAttempt((value) => value + 1); }}
          >
            {t("common.refresh", "Thử lại")}
          </button>
        </div>
      ) : ticket && (
        <div className="mt-4 space-y-5 text-sm">
          <h3 className="break-words font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">{ticket.subject}</h3>
          
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5 text-xs">
            {[
              [t("common.status", "Trạng thái"), translateStatus(ticket.displayStatus || ticket.status)],
              [t("support.priority", "Mức ưu tiên"), translateStatus(ticket.priority)],
              [t("support.category", "Phân loại"), ticket.category || "—"],
              [t("common.created_at", "Thời gian tạo"), ticket.createdAt ? formatDate(ticket.createdAt) : "—"],
              [t("common.unit", "Ô kho"), ticket.unitName || "—"],
              [t("common.facility", "Cơ sở"), ticket.facilityName || "—"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">{label}</dt>
                <dd className="break-words font-semibold text-zinc-950 dark:text-zinc-100 mt-0.5">{value ?? "—"}</dd>
              </div>
            ))}
          </dl>

          <section>
            <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
              {t("common.details", "Nội dung chi tiết")}
            </h4>
            <div className="rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5 whitespace-pre-wrap break-words text-xs sm:text-sm text-zinc-800 dark:text-zinc-200">
              {ticket.description || "—"}
            </div>
          </section>

          {ticket.storedItemsSnapshot && (
            <section className="rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-700 dark:text-zinc-200">
                  {t("support.stored_items_snapshot", tr("Danh mục tài sản tại thời điểm gửi yêu cầu", "Stored items snapshot at submission"))}
                  {ticket.storedItemsSnapshot.capturedAt ? ` (${formatDate(ticket.storedItemsSnapshot.capturedAt)})` : ""}
                </h4>
                <span className="font-mono text-[11px] font-semibold text-zinc-600 tabular-nums dark:text-zinc-300">
                  {ticket.storedItemsSnapshot.totalItemsCount ?? (ticket.storedItemsSnapshot.items?.length || 0)} {tr("món", "items")}
                  {ticket.storedItemsSnapshot.totalEstimatedValue != null
                    ? ` • ${tr("Ước tính", "Est.")} ${formatCurrency(ticket.storedItemsSnapshot.totalEstimatedValue)}`
                    : ""}
                </span>
              </div>
              {Array.isArray(ticket.storedItemsSnapshot.items) && ticket.storedItemsSnapshot.items.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#D4D7DF] dark:border-zinc-700 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <th className="py-1.5 pr-2">{tr("Tên đồ vật", "Item Name")}</th>
                        <th className="py-1.5 px-2 text-center">{tr("SL", "Qty")}</th>
                        <th className="py-1.5 pl-2 text-right">{tr("Trạng thái lúc gửi", "Status at Submission")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E6EC] dark:divide-zinc-700/60">
                      {ticket.storedItemsSnapshot.items.map((item, idx) => (
                        <tr key={item.id || idx}>
                          <td className="py-1.5 pr-2 font-medium text-zinc-950 dark:text-zinc-100">{item.itemName}</td>
                          <td className="py-1.5 px-2 text-center font-mono font-bold text-zinc-800 tabular-nums dark:text-zinc-200">×{item.quantity}</td>
                          <td className="py-1.5 pl-2 text-right">
                            <span className={`inline-flex whitespace-nowrap rounded-sm border px-2 py-0.5 text-[10px] font-bold ${
                              item.verificationStatus === "verified"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                            }`}>
                              {item.verificationStatus === "verified" ? tr("Đã xác minh", "Verified") : tr("Chưa xác minh", "Unverified")}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-zinc-500 italic">
                  {tr("Không có hàng lưu kho nào được khai báo tại thời điểm tạo yêu cầu.", "No stored items were declared when this ticket was submitted.")}
                </p>
              )}
            </section>
          )}

          {!!ticket.initialAttachments?.length && (
            <section>
              <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                {t("support.attachment", tr("Hình ảnh đính kèm", "Attachments"))}
              </h4>
              <Attachments items={ticket.initialAttachments} isVi={isVi} />
            </section>
          )}

          <section>
            <h4 className="font-bold text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
              {t("support.messages", tr("Trao đổi & Tin nhắn", "Messages & Replies"))}
            </h4>
            {!ticket.messages?.length ? (
              <p className="rounded-md border border-dashed border-[#D4D7DF] dark:border-zinc-800 p-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {t("common.no_data", tr("Chưa có tin nhắn phản hồi nào.", "No replies yet."))}
              </p>
            ) : (
              <ol className="space-y-3">
                {ticket.messages.map((message) => (
                  <li key={message.id} className="rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 pb-2 mb-2">
                      <span className="font-bold text-xs text-zinc-950 dark:text-zinc-100">
                        {message.authorName || t("table.staff", tr("Nhân viên hỗ trợ", "Support Staff"))}
                      </span>
                      <span className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                        {message.createdAt ? formatDate(message.createdAt) : ""}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-zinc-800 dark:text-zinc-200 text-xs sm:text-sm">
                      {message.body}
                    </p>
                    <Attachments items={message.attachments} isVi={isVi} />
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* Resolution section */}
          {(ticket.resolution || ticket.resolvedAt) && (
            <section className="rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 p-4">
              <h4 className="font-bold text-xs uppercase tracking-wider text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 mb-1">
                <CheckCircle2 size={16} />
                {t("status.resolved", tr("Kết quả xử lý từ nhân viên", "Resolution"))}
              </h4>
              <p className="whitespace-pre-wrap break-words text-emerald-950 dark:text-emerald-200 font-medium text-xs sm:text-sm">
                {ticket.resolution || tr("Đã xử lý xong", "Resolved")}
              </p>
            </section>
          )}

          {/* Feedback Rating Section */}
          {hasExistingRating ? (
            <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={18} className="text-amber-600 dark:text-amber-400" />
                <span className="font-display font-extrabold text-sm text-amber-950 dark:text-amber-200">
                  {ratingSaved
                    ? t("support.rating_success", tr("Đã ghi nhận đánh giá của bạn thành công. Cảm ơn bạn!", "Your rating has been submitted. Thank you!"))
                    : t("support.rating_saved", tr("Đã hoàn tất đánh giá chất lượng dịch vụ", "Service rating completed"))}
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    size={22}
                    className={
                      star <= (ticket?.rating?.score || ticket?.ratingScore || Number(score) || 5)
                        ? "fill-amber-400 text-amber-400"
                        : "text-zinc-300 dark:text-zinc-600"
                    }
                  />
                ))}
                <span className="ml-2 font-mono font-bold text-sm text-zinc-950 tabular-nums dark:text-zinc-100">
                  {(ticket?.rating?.score || ticket?.ratingScore || score)} / 5 {tr("sao", "stars")}
                </span>
              </div>
              {(ticket?.rating?.comment || comment) && (
                <p className="mt-2.5 text-xs italic text-zinc-700 dark:text-zinc-300 bg-white dark:bg-[#121216] p-3 rounded-md border border-amber-200 dark:border-amber-900/60">
                  "{ticket?.rating?.comment || comment}"
                </p>
              )}
            </div>
          ) : (
            <form onSubmit={handleRate} aria-busy={ratingBusy} className="space-y-4 border-t border-[#E4E6EC] dark:border-zinc-800 pt-5">
              <fieldset disabled={ratingBusy} className="space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-2">
                    <label className="block text-sm font-bold text-zinc-950 dark:text-zinc-100">
                      {t("support.rating", tr("Đánh giá chất lượng xử lý", "Rate Service Quality"))} <span className="text-red-500">*</span>
                    </label>
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                      {ratingLabels[hoveredScore || Number(score)] || t("support.rating_desc", tr("Vui lòng chọn từ 1 đến 5 sao", "Please select 1 to 5 stars"))}
                    </span>
                  </div>

                  {/* 1-CLICK INTERACTIVE 5-STAR RATING SELECTOR */}
                  <div className="flex flex-wrap items-center gap-1.5 p-3 rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B]">
                    {[1, 2, 3, 4, 5].map((val) => {
                      const active = val <= (hoveredScore || Number(score));
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setScore(String(val))}
                          onMouseEnter={() => setHoveredScore(val)}
                          onMouseLeave={() => setHoveredScore(0)}
                          className="group p-2 rounded-md transition-all hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                          aria-label={`${val} ${tr("sao", "stars")}`}
                        >
                          <Star
                            size={30}
                            className={`transition-colors duration-150 ${
                              active
                                ? "fill-amber-400 text-amber-400"
                                : "text-zinc-300 dark:text-zinc-600 hover:text-amber-300"
                            }`}
                          />
                        </button>
                      );
                    })}
                    {score ? (
                      <span className="ml-3 font-mono font-bold text-sm text-zinc-950 tabular-nums dark:text-zinc-100">
                        {score} / 5 {tr("sao", "stars")}
                      </span>
                    ) : (
                      <span className="ml-3 text-xs text-zinc-500 dark:text-zinc-400 italic">
                        {tr("(Bấm trực tiếp vào ngôi sao để chọn)", "(Click a star to select)")}
                      </span>
                    )}
                  </div>

                  {/* Dropdown Alternative with upward detection */}
                  <div className="mt-3">
                    <SelectDropdown
                      id="ticket-score"
                      required
                      value={score}
                      onChange={(e) => setScore(String(e.target.value))}
                      placeholder={t("common.select", tr("Hoặc chọn từ danh sách mức đánh giá...", "Or select from the rating list..."))}
                      className="w-full"
                    >
                      <option value="">{t("common.select", tr("Chọn mức đánh giá...", "Select rating..."))}</option>
                      {[1, 2, 3, 4, 5].map((val) => (
                        <option key={val} value={val}>
                          {val} / 5 - {ratingLabels[val]}
                        </option>
                      ))}
                    </SelectDropdown>
                  </div>
                </div>

                <div>
                  <label htmlFor="ticket-rating-comment" className="mb-1 block font-semibold text-xs text-zinc-700 dark:text-zinc-300">
                    {t("support.rating_comment", tr("Nhận xét & Góp ý thêm (tùy chọn)", "Comments & Feedback (optional)"))}
                  </label>
                  <textarea
                    id="ticket-rating-comment"
                    rows={3}
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    placeholder={t("support.rating_comment_placeholder", tr("Nhập nhận xét của bạn về trải nghiệm hỗ trợ...", "Share your experience with our support..."))}
                    className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#18181B] p-3 text-xs sm:text-sm text-zinc-950 dark:text-zinc-100 outline-none transition focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                  />
                </div>

                {ratingError && (
                  <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {ratingError}
                  </p>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={!score || ratingBusy}
                    className="flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] dark:bg-[#2563EB] text-white px-6 py-3 font-bold text-xs transition hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-40 cursor-pointer"
                  >
                    <Star size={16} className="fill-current text-amber-400" />
                    {ratingBusy
                      ? t("common.loading", tr("Đang gửi đánh giá...", "Submitting rating..."))
                      : t("support.submit_rating", tr("Gửi Đánh Giá Dịch Vụ", "Submit Service Rating"))}
                  </button>
                </div>
              </fieldset>
            </form>
          )}
        </div>
      )}
    </dialog>
  );
}
