import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  LifeBuoy,
  LogIn,
  MessageSquare,
  Phone,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../hooks/useAuth";
import aiSupportApi, { isAiRequestCanceled } from "../services/api/aiSupportApi";
import { SOCIAL_LINKS } from "../constants/contactLinks";
import { ZaloIcon } from "./Footer";
import ChibiKnightAvatar from "./ChibiKnightAvatar";

const DEFAULT_LIMITS = {
  maxMessageLength: 1000,
  maxHistoryTurns: 6,
  maxHistoryMessageLength: 1000,
  maxRequestsPerMinute: 10,
  maxRequestsPerHour: 60,
  guestDailyLimit: 9,
  authenticatedDailyLimit: 50,
};

const SESSION_STORAGE_KEY = "tk_ai_support_session_v1";
const MAX_STORED_MESSAGES = 20;
const MAX_TEXTAREA_HEIGHT = 160;
const MAX_QUICK_PROMPTS = 3;

const DIALOG_ID = "tk-ai-assistant-dialog";
const DIALOG_TITLE_ID = "tk-ai-assistant-title";
const INPUT_ID = "tk-ai-assistant-input";

function createMsgId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeStoredMessages(items) {
  if (!Array.isArray(items)) return [];
  return items
    .filter(
      (m) =>
        m &&
        typeof m.id === "string" &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.length > 0 &&
        !m.excludeFromHistory &&
        !m.redacted &&
        !m.pendingModeration &&
        !m.failed
    )
    .slice(-MAX_STORED_MESSAGES)
    .map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      outOfScope: Boolean(m.outOfScope),
      suggestSupportTicket: Boolean(m.suggestSupportTicket),
      suggestedAction: typeof m.suggestedAction === "string" ? m.suggestedAction : null,
      sensitiveInputDetected: false,
      excludeFromHistory: false,
      pendingModeration: false,
      failed: false,
    }));
}

function loadSavedSession(expectedUserId) {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return { isOpen: false, messages: [] };
    const parsed = JSON.parse(raw);
    if (!parsed || (parsed.userId ?? null) !== (expectedUserId ?? null)) {
      return { isOpen: false, messages: [] };
    }
    return {
      isOpen: Boolean(parsed.isOpen),
      messages: sanitizeStoredMessages(parsed.messages),
    };
  } catch {
    return { isOpen: false, messages: [] };
  }
}

function clearSavedSession() {
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted browsing modes
  }
}

function saveSession(userId, isOpen, messages) {
  try {
    const safeMessages = sanitizeStoredMessages(messages);
    if (!isOpen && safeMessages.length === 0) {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        userId: userId ?? null,
        isOpen: Boolean(isOpen),
        messages: safeMessages,
      })
    );
  } catch {
    // Ignore storage quota or access errors
  }
}

function renderInlineBold(text) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-zinc-950 dark:text-zinc-50">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

/**
 * Safe inline renderer supporting **bold**, semantic bullet lists (- / * / •),
 * and line breaks with tabular-nums alignment — without raw HTML injection.
 */
function SafeFormattedText({ text }) {
  const rawLines = String(text || "").split("\n");
  const blocks = [];
  let currentList = null;

  rawLines.forEach((rawLine) => {
    const trimmed = rawLine.trim();
    const bulletMatch = trimmed.match(/^(?:[-*•])\s+(.+)$/);

    if (bulletMatch) {
      if (!currentList) {
        currentList = { type: "list", items: [] };
        blocks.push(currentList);
      }
      currentList.items.push(bulletMatch[1]);
      return;
    }

    currentList = null;
    if (!trimmed) {
      if (blocks.length > 0 && blocks[blocks.length - 1].type !== "spacer") {
        blocks.push({ type: "spacer" });
      }
      return;
    }

    blocks.push({ type: "paragraph", text: rawLine });
  });

  return (
    <div className="space-y-1.5 break-words leading-relaxed tabular-nums">
      {blocks.map((block, idx) => {
        if (block.type === "spacer") {
          return <div key={idx} className="h-1" aria-hidden="true" />;
        }
        if (block.type === "list") {
          return (
            <ul key={idx} className="my-1 list-disc space-y-1 pl-4 text-zinc-800 dark:text-zinc-200">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="leading-relaxed">
                  {renderInlineBold(item)}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx} className="m-0">
            {renderInlineBold(block.text)}
          </p>
        );
      })}
    </div>
  );
}

function getActionMeta(action, suggestSupportTicket, isVi) {
  if (action === "open_urgent_check_in_ticket") {
    return {
      label: isVi ? "Mở hỗ trợ check-in khẩn" : "Open Urgent Check-in Assistance",
      route: "/my-units",
      guestRoute: "/support",
      icon: LifeBuoy,
    };
  }
  if (action === "open_compensation_claim") {
    return {
      label: isVi ? "Đi tới hỗ trợ & khiếu nại bồi thường" : "Go to Support & Compensation Claim",
      route: "/support",
      guestRoute: "/support",
      icon: ShieldAlert,
    };
  }
  if (action === "browse_facilities") {
    return {
      label: isVi ? "Xem cơ sở & bảng giá trực tiếp" : "Browse Facilities & Live Rates",
      route: "/units",
      guestRoute: "/units",
      icon: Building2,
    };
  }
  if (action === "sign_in") {
    return {
      label: isVi ? "Đăng nhập để hỏi thêm" : "Sign in to ask more",
      route: "/login",
      guestRoute: "/login",
      icon: LogIn,
    };
  }
  if (action === "open_support_ticket" || suggestSupportTicket) {
    return {
      label: isVi ? "Mở trang gửi yêu cầu hỗ trợ" : "Open Support Ticket Page",
      route: "/support",
      guestRoute: "/support",
      icon: LifeBuoy,
    };
  }
  return null;
}

export default function ThreeKnightAiChatbot() {
  const { lang } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isVi = lang === "vi";

  const [isOpen, setIsOpen] = useState(() => loadSavedSession(user?.id ?? null).isOpen);
  const [confirmReset, setConfirmReset] = useState(false);
  const [greetingData, setGreetingData] = useState(null);
  const [greetingLoading, setGreetingLoading] = useState(false);
  const [greetingError, setGreetingError] = useState(null);
  const [quota, setQuota] = useState(null);
  const [messages, setMessages] = useState(() => loadSavedSession(user?.id ?? null).messages);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [lastError, setLastError] = useState(null);
  const [lastFailedMessage, setLastFailedMessage] = useState(null);

  const activeAbortRef = useRef(null);
  const greetingAbortRef = useRef(null);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const launcherRef = useRef(null);
  const closeBtnRef = useRef(null);
  const loadedLangRef = useRef(null);
  const prevUserIdRef = useRef(user?.id ?? null);
  const wasOpenRef = useRef(isOpen);

  const limits = greetingData?.limits ?? DEFAULT_LIMITS;
  const assistantTitle =
    greetingData?.assistantName?.trim() ||
    (isVi ? "Trợ lý Three Knight" : "Three Knight Assistant");
  const availabilityState = greetingLoading && !greetingData
    ? "checking"
    : greetingError && !greetingData
    ? "offline"
    : greetingData
    ? greetingData.isAvailable
      ? "online"
      : "offline"
    : "unknown";
  const isComposerDisabled = availabilityState === "offline";

  // Detect focused facilityId when customer is browsing a facility/storage page
  const focusedFacilityId = useMemo(() => {
    const params = new URLSearchParams(location.search);
    const raw = params.get("facilityId") || params.get("facility");
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }, [location.search]);

  // Clear temporary chat state whenever user logs out or switches account
  useEffect(() => {
    const currentUserId = user?.id ?? null;
    if (prevUserIdRef.current !== currentUserId) {
      const prevUserId = prevUserIdRef.current;
      prevUserIdRef.current = currentUserId;
      activeAbortRef.current?.abort();
      greetingAbortRef.current?.abort();
      loadedLangRef.current = null;
      setGreetingData(null);
      setQuota(null);
      setInput("");
      setLastError(null);
      setLastFailedMessage(null);
      setSending(false);
      setConfirmReset(false);
      if (prevUserId !== null || currentUserId === null) {
        clearSavedSession();
        setMessages([]);
      } else {
        const restored = loadSavedSession(currentUserId);
        if (restored.messages.length === 0) {
          clearSavedSession();
        }
        setMessages(restored.messages);
        setIsOpen(restored.isOpen);
      }
    }
  }, [user?.id]);

  // Persist verified non-sensitive turns in per-tab sessionStorage (wiped on tab close/logout/reset)
  useEffect(() => {
    if (authLoading) return;
    saveSession(user?.id ?? null, isOpen, messages);
  }, [authLoading, user?.id, isOpen, messages]);

  // Cancel any in-flight requests on unmount
  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
      greetingAbortRef.current?.abort();
    };
  }, []);

  // Auto-dismiss reset confirmation after 4 seconds
  useEffect(() => {
    if (!confirmReset) return undefined;
    const timer = setTimeout(() => setConfirmReset(false), 4000);
    return () => clearTimeout(timer);
  }, [confirmReset]);

  const loadGreeting = useCallback(async (targetLang) => {
    greetingAbortRef.current?.abort();
    const controller = new AbortController();
    greetingAbortRef.current = controller;
    setGreetingLoading(true);
    setGreetingError(null);
    try {
      const data = await aiSupportApi.getGreeting(targetLang, { signal: controller.signal });
      if (greetingAbortRef.current !== controller) return;
      setGreetingData(data);
      if (data?.quota) {
        setQuota(data.quota);
      }
      loadedLangRef.current = targetLang;
    } catch (err) {
      if (!isAiRequestCanceled(err) && greetingAbortRef.current === controller) {
        setGreetingError(
          err?.message ||
            (targetLang === "en"
              ? "Unable to connect to the Three Knight Assistant right now."
              : "Hiện chưa thể kết nối tới trợ lý Three Knight.")
        );
      }
    } finally {
      if (greetingAbortRef.current === controller) {
        setGreetingLoading(false);
      }
    }
  }, []);

  // Lazily fetch greeting when widget opens or language changes while open
  useEffect(() => {
    if (!isOpen) return undefined;
    if (loadedLangRef.current !== lang || !greetingData) {
      loadGreeting(lang);
    }
    return () => {
      greetingAbortRef.current?.abort();
    };
  }, [isOpen, lang, greetingData, loadGreeting]);

  // Focus management (move focus into drawer on open; restore to launcher on close)
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      const frame = requestAnimationFrame(() => {
        if (!isComposerDisabled && textareaRef.current) {
          textareaRef.current.focus();
        } else {
          closeBtnRef.current?.focus();
        }
      });
      wasOpenRef.current = true;
      return () => cancelAnimationFrame(frame);
    }
    if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      const frame = requestAnimationFrame(() => {
        launcherRef.current?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
    return undefined;
  }, [isOpen, isComposerDisabled]);

  // Escape key closes the drawer cleanly
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setConfirmReset(false);
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  // Auto-scroll to latest message only during active conversation (keep initial greeting at top)
  useEffect(() => {
    if (!isOpen) return;
    if (messages.length === 0 && !sending && !lastError) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    messagesEndRef.current?.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
  }, [messages, sending, lastError, isOpen]);

  // Auto-expand textarea height to fit multi-line input
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    const nextHeight = Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT);
    el.style.height = `${Math.max(40, nextHeight)}px`;
    el.style.overflowY = el.scrollHeight > MAX_TEXTAREA_HEIGHT ? "auto" : "hidden";
  }, [input, isOpen]);

  const handleOpen = () => {
    setIsOpen(true);
  };

  const handleClose = () => {
    setConfirmReset(false);
    setIsOpen(false);
  };

  const handleConfirmReset = () => {
    activeAbortRef.current?.abort();
    clearSavedSession();
    setSending(false);
    setMessages([]);
    setLastError(null);
    setLastFailedMessage(null);
    setInput("");
    setConfirmReset(false);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleNavigateAction = (route, guestRoute) => {
    const target = user ? route : guestRoute || route;
    setConfirmReset(false);
    setIsOpen(false);
    navigate(target);
  };

  const handleRestoreFailedDraft = () => {
    if (!lastFailedMessage) return;
    setMessages((prev) => prev.filter((m) => m.id !== lastFailedMessage.id));
    setInput(lastFailedMessage.text);
    setLastError(null);
    setLastFailedMessage(null);
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const sendMessage = async (rawText, options = {}) => {
    const trimmed = String(rawText ?? "").trim();
    if (!trimmed || sending || isComposerDisabled) return;

    const { replaceMsgId = null } = options;

    if (trimmed.length > limits.maxMessageLength) {
      setLastError({
        status: 422,
        message: isVi
          ? `Nội dung câu hỏi không được vượt quá ${limits.maxMessageLength} ký tự.`
          : `Message cannot exceed ${limits.maxMessageLength} characters.`,
        canRetry: false,
      });
      return;
    }

    // Build clean recent history strictly with verified "user" | "assistant" turns
    const maxTurns = Math.max(0, limits.maxHistoryTurns ?? DEFAULT_LIMITS.maxHistoryTurns);
    const maxHistLen = limits.maxHistoryMessageLength ?? DEFAULT_LIMITS.maxHistoryMessageLength;
    const historyPayload =
      maxTurns > 0
        ? messages
            .filter(
              (m) =>
                m.id !== replaceMsgId &&
                !m.excludeFromHistory &&
                !m.pendingModeration &&
                !m.failed &&
                (m.role === "user" || m.role === "assistant")
            )
            .slice(-maxTurns)
            .map((m) => ({
              role: m.role,
              content: m.content.slice(0, maxHistLen),
            }))
        : [];

    const userMsgId = createMsgId();
    setMessages((prev) => [
      ...(replaceMsgId ? prev.filter((m) => m.id !== replaceMsgId) : prev),
      {
        id: userMsgId,
        role: "user",
        content: trimmed,
        excludeFromHistory: false,
        pendingModeration: true,
        failed: false,
      },
    ]);
    setInput("");
    setLastError(null);
    setLastFailedMessage(null);
    setConfirmReset(false);
    setSending(true);

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    try {
      const replyData = await aiSupportApi.chat(
        {
          message: trimmed,
          history: historyPayload,
          facilityId: focusedFacilityId,
          language: lang,
        },
        { signal: controller.signal }
      );

      if (replyData?.quota) {
        setQuota(replyData.quota);
      }

      const isLoginPrompt = Boolean(replyData?.loginRequired);

      setMessages((prev) => {
        // Security: if BE detected sensitive credentials/card data, redact the user's bubble & exclude both turns
        const updated = prev.map((m) => {
          if (m.id !== userMsgId) return m;
          if (replyData.sensitiveInputDetected) {
            return {
              ...m,
              content: isVi
                ? "[Đã ẩn nội dung nhạy cảm vì lý do bảo mật]"
                : "[Sensitive content hidden for your security]",
              excludeFromHistory: true,
              redacted: true,
              pendingModeration: false,
              failed: false,
            };
          }
          return {
            ...m,
            excludeFromHistory: isLoginPrompt,
            pendingModeration: false,
            failed: false,
          };
        });

        return [
          ...updated,
          {
            id: createMsgId(),
            role: "assistant",
            content: replyData.reply,
            outOfScope: Boolean(replyData.outOfScope),
            suggestSupportTicket: Boolean(replyData.suggestSupportTicket),
            suggestedAction: replyData.suggestedAction || null,
            sensitiveInputDetected: Boolean(replyData.sensitiveInputDetected),
            loginRequired: isLoginPrompt,
            excludeFromHistory: Boolean(replyData.sensitiveInputDetected) || isLoginPrompt,
            pendingModeration: false,
            failed: false,
          },
        ];
      });
    } catch (err) {
      if (isAiRequestCanceled(err)) {
        return;
      }

      const status = err?.status ?? 0;
      const errorCode = err?.raw?.errorCode || "";
      const isDailyLimitExceeded = errorCode === "AiSupport.DailyLimitExceeded";
      if (isDailyLimitExceeded) {
        setQuota((prev) => (prev ? { ...prev, remainingToday: 0 } : prev));
      }
      const fallbackMessage =
        status === 429
          ? isDailyLimitExceeded
            ? isVi
              ? `Bạn đã sử dụng hết lượt hỏi ${assistantTitle} hôm nay. Lượt hỏi sẽ làm mới vào 00:00 ngày mai.`
              : `You have reached your daily question limit with ${assistantTitle}. Your quota resets at midnight (00:00).`
            : isVi
            ? "Bạn vừa gửi nhiều câu hỏi liên tiếp. Vui lòng chờ vài giây rồi thử lại."
            : "Too many questions in a short time. Please wait a few seconds and try again."
          : status === 503
          ? isVi
            ? `${assistantTitle} hiện tạm gián đoạn. Bạn có thể thử lại, gửi yêu cầu hỗ trợ hoặc gọi Hotline.`
            : `${assistantTitle} is temporarily unavailable. You can retry, submit a support ticket, or call our Hotline.`
          : isVi
          ? `Chưa thể kết nối tới ${assistantTitle} lúc này. Vui lòng thử lại hoặc liên hệ nhân viên hỗ trợ.`
          : `Unable to reach ${assistantTitle} right now. Please try again or contact support.`;

      if (status === 422) {
        setMessages((prev) => prev.filter((m) => m.id !== userMsgId));
        setInput(trimmed);
        setLastFailedMessage(null);
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === userMsgId ? { ...m, failed: true } : m))
        );
        setLastFailedMessage({ id: userMsgId, text: trimmed });
      }

      setLastError({
        status,
        errorCode,
        message: err?.message || fallbackMessage,
        canRetry: status !== 422 && !isDailyLimitExceeded,
      });
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleKeyDown = (e) => {
    // Guard against Vietnamese Telex/VNI and CJK IME composition commit on Enter
    if (e.nativeEvent?.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const statusLabel =
    availabilityState === "online"
      ? isVi
        ? "Trực tuyến"
        : "Online"
      : availabilityState === "offline"
      ? isVi
        ? "Tạm gián đoạn"
        : "Unavailable"
      : availabilityState === "checking"
      ? isVi
        ? "Đang kết nối..."
        : "Connecting..."
      : isVi
      ? "Hỗ trợ dịch vụ kho"
      : "Self-storage support";

  const visiblePrompts = useMemo(
    () => (greetingData?.suggestedPrompts || []).slice(0, MAX_QUICK_PROMPTS),
    [greetingData?.suggestedPrompts]
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-50">
      {/* Chat Drawer Panel — Architectural Vault Monochrome & Command Cobalt */}
      {isOpen && (
        <section
          id={DIALOG_ID}
          role="dialog"
          aria-labelledby={DIALOG_TITLE_ID}
          className="tk-drawer-enter pointer-events-auto fixed inset-x-3 bottom-3 flex h-[min(600px,calc(100dvh-24px))] max-h-[calc(100dvh-24px)] flex-col overflow-hidden rounded-lg border border-[#D4D7DF] bg-white shadow-[0_20px_28px_-6px_rgba(0,0,0,0.16)] sm:left-auto sm:right-6 sm:bottom-6 sm:h-[min(620px,calc(100dvh-96px))] sm:w-[400px] dark:border-zinc-800 dark:bg-[#121216] dark:shadow-[0_14px_30px_-5px_rgba(0,0,0,0.65)]"
        >
          {/* Header — Flat Bastion Obsidian (#18181B), zero gradients */}
          <header className="flex items-center justify-between gap-2 border-b border-zinc-800 bg-[#18181B] px-3.5 py-2.5 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <ChibiKnightAvatar className="h-9 w-9" isThinking={sending} />
              <div className="min-w-0">
                <h2
                  id={DIALOG_TITLE_ID}
                  className="font-display truncate text-sm font-extrabold tracking-tight text-white"
                >
                  {assistantTitle}
                </h2>
                <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
                  {availabilityState === "online" && (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                    />
                  )}
                  {availabilityState === "offline" && (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-amber-400"
                    />
                  )}
                  <span className="truncate">{statusLabel}</span>
                  {quota && availabilityState === "online" && (
                    <>
                      <span aria-hidden="true" className="text-zinc-500">•</span>
                      {!user && quota.remainingToday === 0 ? (
                        <button
                          type="button"
                          onClick={() => handleNavigateAction("/login", "/login")}
                          className="inline-flex items-center gap-1 rounded px-1 py-0.5 font-mono text-[11px] font-semibold text-blue-300 underline decoration-blue-400/60 underline-offset-2 transition hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white tabular-nums cursor-pointer"
                        >
                          <span>
                            {isVi
                              ? `0/${quota.dailyLimit} lượt • Đăng nhập`
                              : `0/${quota.dailyLimit} left • Sign in`}
                          </span>
                        </button>
                      ) : (
                        <span className="truncate font-mono text-zinc-300 tabular-nums">
                          {isVi
                            ? `Còn ${quota.remainingToday}/${quota.dailyLimit} lượt`
                            : `${quota.remainingToday}/${quota.dailyLimit} left`}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {messages.length > 0 && (
                confirmReset ? (
                  <div className="flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 p-0.5">
                    <button
                      type="button"
                      onClick={handleConfirmReset}
                      className="inline-flex min-h-[32px] items-center rounded-md bg-red-600 px-2.5 text-xs font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      {isVi ? "Xóa chat" : "Clear"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="inline-flex min-h-[32px] items-center rounded-md px-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      {isVi ? "Hủy" : "Cancel"}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    aria-label={isVi ? "Bắt đầu cuộc trò chuyện mới" : "Start new conversation"}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-300 transition hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  </button>
                )
              )}
              <button
                ref={closeBtnRef}
                type="button"
                onClick={handleClose}
                aria-label={isVi ? `Đóng ${assistantTitle}` : `Close ${assistantTitle}`}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-300 transition hover:bg-zinc-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Messages Body */}
          <div
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            className="flex-1 space-y-3 overflow-y-auto bg-[#ECEEF2] px-3.5 py-3.5 dark:bg-[#09090B]"
          >
            {/* Initial Greeting Bubble */}
            {greetingLoading && !greetingData ? (
              <div role="status" className="flex items-start gap-2.5">
                <ChibiKnightAvatar className="mt-0.5 h-7 w-7" isThinking showShield={false} />
                <div className="rounded-lg rounded-tl-sm border border-[#D4D7DF] bg-white px-3.5 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-300">
                  {isVi ? "Đang kết nối trợ lý Three Knight..." : "Connecting to Three Knight Assistant..."}
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2.5">
                <ChibiKnightAvatar className="mt-0.5 h-7 w-7" showShield={false} />
                <div className="max-w-[85%] rounded-lg rounded-tl-sm border border-[#D4D7DF] bg-white px-3.5 py-2.5 text-xs text-zinc-800 dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-200">
                  <SafeFormattedText
                    text={
                      greetingData?.greeting ||
                      (isVi
                        ? "Xin chào. Tôi là trợ lý Three Knight, hỗ trợ tra cứu bảng giá, cách đặt kho, check-in/check-out, chuyển cơ sở và quy trình yêu cầu hỗ trợ."
                        : "Hello. I am the Three Knight Assistant for published rates, booking, check-in/check-out, transfers, and support guidance.")
                    }
                  />

                  {/* Scope disclosure folded into greeting before conversation starts */}
                  {messages.length === 0 && (
                    <div className="mt-2.5 flex items-start gap-1.5 border-t border-zinc-100 pt-2 text-[11px] leading-snug text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
                      <ShieldCheck
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB] dark:text-blue-400"
                        aria-hidden="true"
                      />
                      <span>
                        {greetingData?.scopeNotice ||
                          (isVi
                            ? "Chỉ cung cấp thông tin và hướng dẫn dịch vụ Three Knight. Không nhập mã PIN, mật khẩu hoặc số thẻ."
                            : "Provides Three Knight service guidance only. Never share PINs, passwords, or card numbers.")}
                      </span>
                    </div>
                  )}

                  {availabilityState === "offline" && !greetingError && (
                    <div
                      role="alert"
                      className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                    >
                      {isVi
                        ? "Trợ lý AI hiện tạm gián đoạn trên máy chủ. Vui lòng gửi yêu cầu hỗ trợ hoặc gọi Hotline bên dưới."
                        : "The AI assistant is temporarily unavailable. Please submit a support ticket or call the Hotline below."}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Recoverable Greeting Error Card */}
            {greetingError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-100"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                  <p className="m-0 leading-relaxed">{greetingError}</p>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadGreeting(lang)}
                    className="inline-flex min-h-[36px] items-center rounded-lg bg-[#18181B] px-3 text-xs font-semibold text-white transition hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200"
                  >
                    {isVi ? "Thử lại" : "Retry"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigateAction("/support", "/support")}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 transition hover:bg-amber-100/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 dark:border-amber-800 dark:bg-zinc-900 dark:text-amber-200"
                  >
                    <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isVi ? "Gửi yêu cầu hỗ trợ" : "Submit Support Ticket"}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Quick Suggested Prompts (capped at 3 to prevent below-the-fold clipping) */}
            {messages.length === 0 && availabilityState === "online" && visiblePrompts.length > 0 && (
              <div className="space-y-2 pt-0.5">
                <p className="m-0 text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-400">
                  {isVi ? "Câu hỏi thường gặp" : "Quick questions"}
                </p>
                <div className="flex flex-col gap-1.5">
                  {visiblePrompts.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={sending}
                      onClick={() => sendMessage(prompt)}
                      className="flex min-h-[40px] w-full items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-left text-xs font-medium text-zinc-800 transition hover:border-[#2563EB] hover:bg-blue-50/50 hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-blue-500 dark:hover:bg-blue-950/40 dark:hover:text-blue-300"
                    >
                      <span className="leading-snug">{prompt}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Conversation Messages */}
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              const actionMeta = !isUser
                ? getActionMeta(msg.suggestedAction, msg.suggestSupportTicket, isVi)
                : null;
              const ActionIcon = actionMeta?.icon;

              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser && <ChibiKnightAvatar className="mt-0.5 h-7 w-7" showShield={false} />}

                  <div className={`max-w-[85%] ${isUser ? "flex flex-col items-end" : ""}`}>
                    <div
                      className={`rounded-xl px-3.5 py-2.5 text-xs ${
                        isUser
                          ? msg.redacted
                            ? "rounded-tr-sm border border-amber-200 bg-amber-50 italic text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                            : msg.failed
                            ? "rounded-tr-sm border border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100"
                            : "rounded-tr-sm bg-[#2563EB] text-white"
                          : msg.sensitiveInputDetected
                          ? "rounded-tl-sm border border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100"
                          : msg.loginRequired
                          ? "rounded-tl-sm border border-blue-200 bg-blue-50/70 text-zinc-900 dark:border-blue-800/80 dark:bg-blue-950/40 dark:text-zinc-100"
                          : "rounded-tl-sm border border-zinc-200 bg-white text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
                      }`}
                    >
                      {msg.sensitiveInputDetected && (
                        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{isVi ? "Cảnh báo bảo mật" : "Security warning"}</span>
                        </div>
                      )}

                      {msg.loginRequired && (
                        <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[#1D4ED8] dark:text-blue-300">
                          <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {isVi
                              ? "Đăng nhập để tiếp tục trò chuyện"
                              : "Sign in to continue chatting"}
                          </span>
                        </div>
                      )}

                      {msg.outOfScope && (
                        <div className="mb-1.5 inline-flex items-center rounded-md border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                          {isVi ? "Ngoài phạm vi dịch vụ Three Knight" : "Outside Three Knight scope"}
                        </div>
                      )}

                      {isUser ? (
                        <p className="m-0 whitespace-pre-wrap break-words leading-relaxed">
                          {msg.content}
                        </p>
                      ) : (
                        <SafeFormattedText text={msg.content} />
                      )}

                      {actionMeta && (
                        <div className="mt-2.5 flex flex-col gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleNavigateAction(actionMeta.route, actionMeta.guestRoute)}
                            className={`inline-flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 ${
                              msg.loginRequired
                                ? "bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                                : "border border-blue-200 bg-blue-50 text-[#1D4ED8] hover:bg-blue-100 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-900/60"
                            }`}
                          >
                            <span className="inline-flex items-center gap-1.5">
                              {ActionIcon && <ActionIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                              <span>{actionMeta.label}</span>
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          </button>
                          {msg.loginRequired && (
                            <button
                              type="button"
                              onClick={() => handleNavigateAction("/register", "/register")}
                              className="inline-flex min-h-[34px] w-full items-center justify-center rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 dark:border-blue-800/80 dark:bg-zinc-900 dark:text-blue-300 dark:hover:bg-blue-950/50"
                            >
                              {isVi ? "Chưa có tài khoản? Đăng ký ngay" : "New here? Create an account"}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {isUser && msg.failed && (
                      <span className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                        {isVi ? "Chưa gửi được" : "Not sent"}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Typing Indicator — smooth eased opacity/scale dots (no bounce) */}
            {sending && (
              <div role="status" aria-live="polite" className="flex items-start gap-2.5">
                <ChibiKnightAvatar className="mt-0.5 h-7 w-7" isThinking showShield={false} />
                <div className="inline-flex items-center gap-1.5 rounded-xl rounded-tl-sm border border-zinc-200 bg-white px-3.5 py-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                  <span className="tk-typing-dot h-1.5 w-1.5 rounded-full bg-[#2563EB] [animation-delay:-0.24s]" aria-hidden="true" />
                  <span className="tk-typing-dot h-1.5 w-1.5 rounded-full bg-[#2563EB] [animation-delay:-0.12s]" aria-hidden="true" />
                  <span className="tk-typing-dot h-1.5 w-1.5 rounded-full bg-[#2563EB]" aria-hidden="true" />
                  <span className="ml-1 text-[11px] font-medium">
                    {isVi ? "Đang tra cứu thông tin..." : "Checking live info..."}
                  </span>
                </div>
              </div>
            )}

            {/* Recoverable Error Card with Retry, Edit & Ticket Fallback */}
            {lastError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-100"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                  <p className="m-0 leading-relaxed">{lastError.message}</p>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {lastError.canRetry && lastFailedMessage?.text && (
                    <button
                      type="button"
                      onClick={() =>
                        sendMessage(lastFailedMessage.text, { replaceMsgId: lastFailedMessage.id })
                      }
                      className="inline-flex min-h-[36px] items-center rounded-lg bg-red-600 px-3 text-xs font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-1"
                    >
                      {isVi ? "Thử lại" : "Retry"}
                    </button>
                  )}
                  {lastFailedMessage?.text && (
                    <button
                      type="button"
                      onClick={handleRestoreFailedDraft}
                      className="inline-flex min-h-[36px] items-center rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-800 transition hover:bg-red-100/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 dark:border-red-800 dark:bg-zinc-900 dark:text-red-200"
                    >
                      {isVi ? "Sửa lại" : "Edit"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleNavigateAction("/support", "/support")}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 text-xs font-semibold text-red-800 transition hover:bg-red-100/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 dark:border-red-800 dark:bg-zinc-900 dark:text-red-200"
                  >
                    <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isVi ? "Gửi yêu cầu hỗ trợ" : "Submit Support Ticket"}</span>
                  </button>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Composer + Direct Support Escalation Bar (safe-area aware) */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-[#D4D7DF] bg-white px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] dark:border-zinc-800 dark:bg-[#121216]"
          >
            <div className="flex items-end gap-2 rounded-lg border border-[#D4D7DF] bg-[#F4F5F8] p-1.5 transition-colors focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/20 dark:border-zinc-700 dark:bg-[#18181B]">
              <label htmlFor={INPUT_ID} className="sr-only">
                {isVi ? `Nhập câu hỏi cho ${assistantTitle}` : `Enter a question for ${assistantTitle}`}
              </label>
              <textarea
                id={INPUT_ID}
                ref={textareaRef}
                rows={1}
                value={input}
                disabled={isComposerDisabled}
                maxLength={limits.maxMessageLength}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  isComposerDisabled
                    ? isVi
                      ? "Trợ lý tạm gián đoạn — vui lòng gọi Hotline hoặc gửi yêu cầu hỗ trợ..."
                      : "Assistant unavailable — please call Hotline or submit a ticket..."
                    : isVi
                    ? "Hỏi về giá kho, đặt chỗ, check-in, mã PIN..."
                    : "Ask about rates, booking, check-in, PIN access..."
                }
                className="max-h-[160px] min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-xs leading-relaxed text-zinc-900 outline-none placeholder:text-zinc-500 disabled:cursor-not-allowed dark:text-zinc-100 dark:placeholder:text-zinc-400"
              />
              <button
                type="submit"
                disabled={sending || isComposerDisabled || !input.trim()}
                aria-label={isVi ? "Gửi câu hỏi" : "Send message"}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-white transition hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-45 dark:focus-visible:ring-offset-zinc-900"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Direct Escalation Row: Hotline + Zalo + Support Ticket + Tabular Counter */}
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1">
              <div className="flex flex-wrap items-center gap-0.5">
                <a
                  href={SOCIAL_LINKS.hotlinePrimaryTel}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-md px-1.5 text-[11px] font-semibold text-zinc-700 transition hover:bg-zinc-100 hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-blue-400"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">{SOCIAL_LINKS.hotlinePrimary}</span>
                </a>
                <a
                  href={SOCIAL_LINKS.zalo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-md px-1.5 text-[11px] font-semibold text-zinc-700 transition hover:bg-zinc-100 hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-blue-400"
                >
                  <ZaloIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>Zalo</span>
                </a>
                <button
                  type="button"
                  onClick={() => handleNavigateAction("/support", "/support")}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-md px-1.5 text-[11px] font-semibold text-zinc-700 transition hover:bg-zinc-100 hover:text-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-blue-400"
                >
                  <LifeBuoy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{isVi ? "Gửi hỗ trợ" : "Support"}</span>
                </button>
              </div>
              <span className="px-1 text-[11px] font-medium text-zinc-600 tabular-nums dark:text-zinc-400">
                {input.length}/{limits.maxMessageLength}
              </span>
            </div>
          </form>
        </section>
      )}

      {/* Floating Launcher — hidden while open to guarantee zero mobile overlap */}
      {!isOpen && (
        <div className="pointer-events-auto fixed right-4 bottom-5 flex items-center sm:right-6 sm:bottom-6">
          <div className="group relative flex items-center">
            <span
              role="tooltip"
              className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-lg border border-zinc-200 bg-zinc-950 px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-md transition-all duration-150 translate-x-1 group-hover:translate-x-0 group-hover:opacity-100 group-focus-within:translate-x-0 group-focus-within:opacity-100 dark:border-zinc-700 dark:bg-zinc-100 dark:text-zinc-950 lg:inline-flex"
            >
              {isVi ? `Mở ${assistantTitle}` : `Open ${assistantTitle}`}
            </span>

            <button
              ref={launcherRef}
              type="button"
              onClick={handleOpen}
              aria-expanded={false}
              aria-controls={DIALOG_ID}
              aria-label={isVi ? `Mở ${assistantTitle}` : `Open ${assistantTitle}`}
              className="inline-flex h-12 min-w-[48px] items-center justify-center gap-2 bastion-chamfer-sm border border-zinc-700 bg-[#18181B] px-2.5 text-white shadow-[0_12px_28px_rgba(15,23,42,0.18)] transition-colors duration-150 hover:border-[#3B82F6] hover:bg-[#27272A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 sm:px-3.5 dark:border-zinc-700 dark:bg-[#18181B] dark:shadow-[0_10px_25px_-5px_rgba(0,0,0,0.65)] dark:hover:border-[#3B82F6] dark:hover:bg-zinc-800 dark:focus-visible:ring-offset-[#09090B] cursor-pointer"
            >
              <ChibiKnightAvatar className="h-7 w-7" isThinking={sending} />
              <span className="hidden items-center gap-1.5 font-display text-xs font-bold tracking-tight sm:inline-flex">
                <MessageSquare className="h-3.5 w-3.5 text-[#3B82F6]" aria-hidden="true" />
                <span>{isVi ? "Trợ lý AI" : "AI Assistant"}</span>
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
