import { useLanguage } from "../context/LanguageContext";
import { useEffect, useState, useId, useRef } from "react";
import staffSupportService from "../api/staffSupportService";

function formatDate(isoStr, isVi) {
  if (!isoStr) return "";
  try {
    const d = new Date(isoStr);
    return d.toLocaleString(isVi ? "vi-VN" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return isoStr;
  }
}

export default function StaffTicketReply({ ticketId, readOnly = false, onMessageSent }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const fieldId = useId();
  const lock = useRef(false);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [body, setBody] = useState("");
  const [isInternal, setIsInternal] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [successNotice, setSuccessNotice] = useState("");

  // Tải lịch sử trao đổi
  const loadMessages = async () => {
    if (!ticketId) return;
    try {
      const data = await staffSupportService.getMessages(ticketId);
      setMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn("Failed to load ticket messages:", err);
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    loadMessages();
  }, [ticketId]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (lock.current || readOnly) return;
    setError("");
    setSuccessNotice("");

    const trimmed = body.trim();
    if (!trimmed) {
      setError(tr("Vui lòng nhập nội dung ghi chú hoặc phản hồi.", "Please enter a note or reply message."));
      return;
    }

    lock.current = true;
    setSending(true);
    try {
      const newMsg = await staffSupportService.sendMessage(ticketId, {
        body: trimmed,
        isInternal,
      });

      setMessages((prev) => [...prev, newMsg]);
      setBody("");
      setSuccessNotice(
        isInternal
          ? tr("Đã lưu ghi chú nội bộ thành công.", "Internal note saved successfully.")
          : tr("Đã gửi phản hồi đến khách hàng thành công.", "Reply sent to customer successfully.")
      );
      setTimeout(() => setSuccessNotice(""), 3500);
      onMessageSent?.(newMsg);
    } catch (err) {
      setError(err?.message || tr("Không thể gửi tin nhắn. Vui lòng thử lại.", "Unable to send message. Please try again."));
    } finally {
      lock.current = false;
      setSending(false);
    }
  }

  return (
    <div className="space-y-3 text-xs">
      {/* Header khu vực trao đổi */}
      <div className="flex items-center justify-between pb-1.5 border-b border-[#E4E6EC] dark:border-zinc-800">
        <span className="font-display font-bold text-zinc-950 dark:text-zinc-100 flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[16px] text-zinc-900 dark:text-zinc-100">forum</span>
          <span>{tr(`Trao đổi nội bộ & Phản hồi khách (${messages.length})`, `Internal Notes & Customer Replies (${messages.length})`)}</span>
        </span>
        <button
          type="button"
          onClick={loadMessages}
          disabled={loadingMessages}
          className="text-[11px] font-semibold text-zinc-700 dark:text-zinc-300 hover:text-[#2563EB] dark:hover:text-blue-400 flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <span className={`material-symbols-outlined text-[13px] ${loadingMessages ? "animate-spin" : ""}`}>
            refresh
          </span>
          <span>{t("common.refresh", tr("Làm mới", "Refresh"))}</span>
        </button>
      </div>

      {/* Lịch sử tin nhắn / Thread */}
      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
        {loadingMessages ? (
          <p className="text-zinc-500 dark:text-zinc-400 py-3 text-center italic">{t("common.loading", tr("Đang tải...", "Loading..."))}</p>
        ) : messages.length === 0 ? (
          <div className="rounded-md bg-[#F4F5F8] dark:bg-[#121216] border border-[#E4E6EC] dark:border-zinc-800 p-3 text-center text-zinc-500 dark:text-zinc-400">
            {tr("Chưa có ghi chú nội bộ hoặc trao đổi nào cho sự cố này.", "No internal notes or replies for this ticket yet.")}
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div
              key={msg.id || idx}
              className={`rounded-md p-3 border space-y-1 ${
                msg.isInternal
                  ? "bg-amber-50/60 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60 text-amber-950 dark:text-amber-100"
                  : "bg-indigo-50/60 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-900/60 text-indigo-950 dark:text-indigo-100"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-zinc-950 dark:text-zinc-100">
                    {msg.authorName || `${tr("Người dùng", "User")} #${msg.authorUserId}`}
                  </span>
                  {msg.authorRole && (
                    <span className="rounded-md bg-zinc-200/80 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:text-zinc-300">
                      {msg.authorRole}
                    </span>
                  )}
                  <span
                    className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-bold ${
                      msg.isInternal
                        ? "bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200"
                        : "bg-indigo-200/80 dark:bg-indigo-900/60 text-indigo-900 dark:text-indigo-200"
                    }`}
                  >
                    {msg.isInternal ? tr("Ghi chú nội bộ", "Internal Note") : tr("Phản hồi khách", "Customer Reply")}
                  </span>
                </div>
                <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400 text-[10px]">{formatDate(msg.createdAt, isVi)}</span>
              </div>
              <p className="text-xs text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap leading-relaxed">{msg.body}</p>
            </div>
          ))
        )}
      </div>

      {/* Form nhập tin nhắn hoặc Thông báo Read-Only */}
      {readOnly ? (
        <div className="flex items-center justify-center gap-1.5 rounded-md bg-[#F4F5F8] dark:bg-[#121216] border border-[#E4E6EC] dark:border-zinc-800 p-2.5 text-zinc-500 dark:text-zinc-400 text-[11px] italic">
          <span className="material-symbols-outlined text-[14px]">lock</span>
          <span>{tr("Ticket đã hoàn tất / đóng. Khu vực trao đổi chuyển sang chế độ chỉ đọc.", "This ticket is resolved/closed. Discussion is now read-only.")}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="pt-2 border-t border-[#E4E6EC] dark:border-zinc-800 space-y-2.5">
          {/* Quick Visibility Pill Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-400">{tr("Loại tin nhắn:", "Message type:")}</span>
            <div className="flex items-center gap-1 bg-[#F4F5F8] dark:bg-[#121216] p-1 rounded-md border border-[#E4E6EC] dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setIsInternal(true)}
                className={`inline-flex h-8 items-center gap-1 whitespace-nowrap px-2.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  isInternal
                    ? "bg-amber-600 text-white"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100"
                }`}
              >
                <span className="material-symbols-outlined text-[13px]">lock</span>
                <span>{tr("Ghi chú nội bộ", "Internal Note")}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsInternal(false)}
                className={`inline-flex h-8 items-center gap-1 whitespace-nowrap px-2.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  !isInternal
                    ? "bg-[#18181B] text-white dark:bg-[#2563EB]"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100"
                }`}
              >
                <span className="material-symbols-outlined text-[13px]">chat</span>
                <span>{tr("Phản hồi khách hàng", "Reply to Customer")}</span>
              </button>
            </div>
          </div>

          {/* Textarea 2 rows */}
          <textarea
            id={`${fieldId}-body`}
            rows={2}
            value={body}
            disabled={sending}
            onChange={(e) => {
              setBody(e.target.value);
              setError("");
            }}
            className="w-full rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-white dark:bg-[#121216] p-2.5 text-xs text-zinc-950 dark:text-zinc-100 placeholder-zinc-400 focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none resize-none"
            placeholder={
              isInternal
                ? tr("Ghi chú nội bộ cho Staff/Manager (Khách hàng không thấy)...", "Internal note for Staff/Manager (not visible to customer)...")
                : tr("Nhập nội dung phản hồi gửi đến khách hàng...", "Type your reply to the customer...")
            }
          />

          {error && <p className="text-rose-600 dark:text-rose-400 text-[11px] font-semibold">{error}</p>}
          {successNotice && <p className="text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold">{successNotice}</p>}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={sending || !body.trim()}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">send</span>
              <span>{sending ? tr("Đang gửi...", "Sending...") : isInternal ? tr("Lưu ghi chú nội bộ", "Save Internal Note") : tr("Gửi phản hồi", "Send Reply")}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
