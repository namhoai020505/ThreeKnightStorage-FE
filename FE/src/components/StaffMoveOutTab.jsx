import DatePicker from "@/components/ui/date-picker";
import { useLanguage } from "../context/LanguageContext";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import staffMoveOutService from "../api/staffMoveOutService";
import MoveOutInspection from "./MoveOutInspection";

function today() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type) => parts.find((part) => part.type === type).value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

// Hàm làm sạch mã kho (cắt bỏ tiền tố rác và hậu tố trạng thái như -PENDING-INSPECT, -OCCUPIED, v.v.)
function cleanUnitCode(code) {
  if (!code || code === "N/A") return "—";
  let s = String(code).trim();
  s = s.replace(/^(Unit|Ô kho|Kho)\s*/i, "");
  s = s.replace(/[-_](PENDING|INSPECT|INSPECTION|OCCUPIED|AVAILABLE|CLEANING|MAINTENANCE|RESERVED|RENTED|VACANT).*$/i, "");
  return s.trim() || "—";
}

function parseReasonAndBank(rawReason) {
  if (!rawReason || typeof rawReason !== "string") {
    return { note: "", bank: null };
  }
  let str = rawReason.trim();
  while ((str.startsWith('"') && str.endsWith('"')) || (str.startsWith("'") && str.endsWith("'"))) {
    str = str.slice(1, -1).trim();
  }
  if (str.includes('\\"')) {
    str = str.replace(/\\"/g, '"');
  }

  if (str.startsWith("{") && str.endsWith("}")) {
    try {
      const parsed = JSON.parse(str);
      const note = (parsed.note || parsed.reason || "").trim();
      const hasBank = parsed.bank || parsed.acc || parsed.holder;
      const bank = hasBank
        ? {
            bankName: parsed.bank || "",
            accountNo: parsed.acc || "",
            accountHolder: parsed.holder || "",
          }
        : null;
      return { note, bank };
    } catch {
      // ignore
    }
  }

  if (str.includes("BANK:") || str.includes("ACC:")) {
    const parts = str.split("|");
    const bankName = parts.find((p) => p.startsWith("BANK:"))?.replace("BANK:", "").trim() || "";
    const accountNo = parts.find((p) => p.startsWith("ACC:"))?.replace("ACC:", "").trim() || "";
    const accountHolder = parts.find((p) => p.startsWith("NAME:"))?.replace("NAME:", "").trim() || "";
    const note = parts.find((p) => p.startsWith("NOTE:"))?.replace("NOTE:", "").trim() || "";
    return {
      note,
      bank: { bankName, accountNo, accountHolder },
    };
  }

  return { note: str, bank: null };
}

export default function StaffMoveOutTab({ facilityId = "1" }) {
  const { t, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [date, setDate] = useState(() => today());
  // Mặc định hiển thị Tất cả đơn cần xử lý (không lọc cứng theo ngày hôm nay)
  const [filterAll, setFilterAll] = useState(true);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const loadMoveOuts = async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const query = {
        facilityId: facilityId ? Number(facilityId) : undefined,
      };
      if (!filterAll && date) {
        query.date = date;
      }
      const data = await staffMoveOutService.getMoveOuts(query);
      if (currentRequest === requestId.current) {
        setItems(data || []);
      }
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(
          err.status === 403
            ? tr("Bạn không có quyền xem danh sách đơn trả kho.", "You do not have permission to view move-out requests.")
            : err.message || tr("Không thể tải danh sách đơn trả kho.", "Unable to load move-out requests.")
        );
      }
    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const req = requestId;
    loadMoveOuts();
    return () => {
      req.current++;
    };
  }, [facilityId, date, filterAll]);

  return (
    <section className="mt-4 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6EC] dark:border-zinc-800 pb-3">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">{t("staff.moveout_tab", "Trả kho")}</h2>
          <Link
            to="/staff-inspections"
            className="text-xs font-semibold text-[#2563EB] dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            {tr("Mở trang kiểm tra đầy đủ →", "Open full inspection page →")}
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterAll(true)}
            className={`h-9 rounded-md border px-3 text-xs font-bold transition-colors cursor-pointer ${
              filterAll
                ? "bg-[#2563EB] text-white border-[#2563EB]"
                : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
            }`}
          >
            {t("staff.all_pending_moveouts", "Tất cả đơn cần xử lý")}
          </button>

          <button
            type="button"
            onClick={() => {
              setFilterAll(false);
              setDate(today());
            }}
            className={`h-9 rounded-md border px-2.5 text-xs font-bold transition-colors cursor-pointer ${
              !filterAll && date === today()
                ? "bg-[#18181B] text-white border-[#18181B] dark:bg-[#2563EB] dark:border-[#2563EB]"
                : "border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800"
            }`}
          >
            {t("common.today", "Hôm nay")}
          </button>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium whitespace-nowrap">
              {t("common.by_date", "Theo ngày")}:
            </span>
            <div className="w-36">
              <DatePicker
                value={date}
                disabled={false}
                onChange={(e) => {
                  setFilterAll(false);
                  setDate(e.target.value);
                }}
              />
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={loadMoveOuts}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer"
            title={t("common.refresh", tr("Làm mới", "Refresh"))}
          >
            <span className={`material-symbols-outlined text-[16px] ${loading ? "animate-spin" : ""}`}>refresh</span>
          </button>
        </div>
      </div>

      {loading && (
        <div className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
          {t("common.loading", "Đang tải...")}
        </div>
      )}

      {error && (
        <div role="alert" className="mt-4 rounded-md border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
          <p className="font-semibold">{error}</p>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="mt-4 rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-8 text-center">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {tr("Không có yêu cầu trả kho nào cần xử lý.", "No pending move-out requests.")}
          </p>
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-4">
          {items.map((item) => {
            const rawCode = item.unitCode && item.unitCode !== "N/A" ? item.unitCode : item.storageUnitCode;
            const unitLabel = cleanUnitCode(rawCode);
            const isCompleted = item.status === "completed";
            const isCheckoutPending = item.status === "checkout_pending";

            return (
              <article
                key={item.id}
                className="rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#121216] p-4 text-xs transition-colors hover:border-zinc-400 dark:hover:border-zinc-700 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 pb-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[18px] text-zinc-950 dark:text-zinc-100">
                        inventory_2
                      </span>
                      <span className="font-display text-sm font-bold text-zinc-950 dark:text-zinc-100">
                        {unitLabel !== "—" ? <>{t("common.unit", tr("Ô kho", "Unit"))} <span className="font-mono tabular-nums">{unitLabel}</span></> : (item.agreementNo ? <>{tr("HĐ", "Agr.")} <span className="font-mono tabular-nums">#{item.agreementNo}</span></> : "—")}
                      </span>
                    </div>

                    <span
                      className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-bold border ${
                        isCompleted
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900"
                          : isCheckoutPending
                          ? "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900"
                          : "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-900"
                      }`}
                    >
                      {isCompleted
                        ? t("common.completed", tr("Đã nghiệm thu", "Completed"))
                        : isCheckoutPending
                        ? tr("Chờ khách đóng phạt", "Awaiting penalty payment")
                        : t("staff_inspections.pending_inspection", tr("Chờ kiểm tra", "Pending inspection"))}
                    </span>
                  </div>

                  <dl className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-zinc-600 dark:text-zinc-400 bg-[#F4F5F8] dark:bg-[#18181B] p-3 rounded-md border border-[#E4E6EC] dark:border-zinc-800">
                    <div>
                      <dt className="text-[11px] text-zinc-500 dark:text-zinc-400">{t("common.customer", "Khách hàng")}:</dt>
                      <dd className="font-semibold text-zinc-950 dark:text-zinc-100 truncate mt-0.5">
                        {item.customerName || `ID ${item.customerId}`}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-zinc-500 dark:text-zinc-400">{t("common.agreement", "Hợp đồng")}:</dt>
                      <dd className="font-mono tabular-nums font-semibold text-zinc-900 dark:text-zinc-200 mt-0.5">
                        {item.agreementNo || `#${item.agreementId}`}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-zinc-500 dark:text-zinc-400">{t("moveout.scheduled_date", "Ngày hẹn trả")}:</dt>
                      <dd className="font-mono tabular-nums font-semibold text-zinc-950 dark:text-zinc-100 mt-0.5">
                        {item.requestedMoveOutDate || "—"}
                      </dd>
                    </div>
                  </dl>

                  {(() => {
                    const parsed = parseReasonAndBank(item.reason);
                    const note = parsed.note;
                    const bank =
                      item.bankName || item.bankAccountNo || item.bankAccountHolder
                        ? {
                            bankName: item.bankName || parsed.bank?.bankName || "",
                            accountNo: item.bankAccountNo || parsed.bank?.accountNo || "",
                            accountHolder: item.bankAccountHolder || parsed.bank?.accountHolder || "",
                          }
                        : parsed.bank;
                    if (!note && !bank) return null;
                    return (
                      <div className="mt-3 rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3 text-xs space-y-2">
                        {note && (
                          <div className="flex items-start gap-2">
                            <span className="material-symbols-outlined text-[16px] text-zinc-400 shrink-0 mt-0.5">
                              chat
                            </span>
                            <div className="min-w-0">
                              <span className="font-semibold text-zinc-600 dark:text-zinc-400 mr-1.5">
                                {t("common.reason", "Lý do / Ghi chú")}:
                              </span>
                              <span className="text-zinc-900 dark:text-zinc-200 break-words">{note}</span>
                            </div>
                          </div>
                        )}
                        {bank && (
                          <div className={`flex items-start gap-2 ${note ? "border-t border-[#E4E6EC] dark:border-zinc-800 pt-2" : ""}`}>
                            <span className="material-symbols-outlined text-[16px] text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">
                              account_balance
                            </span>
                            <div className="min-w-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-700 dark:text-zinc-300">
                              {bank.bankName && (
                                <span>
                                  <strong className="text-zinc-500 dark:text-zinc-400 font-medium">{t("common.bank", "Ngân hàng")}:</strong>{" "}
                                  <span className="font-semibold text-zinc-950 dark:text-zinc-100">{bank.bankName}</span>
                                </span>
                              )}
                              {bank.accountNo && (
                                <span>
                                  <strong className="text-zinc-500 dark:text-zinc-400 font-medium">{t("common.account_no", "STK")}:</strong>{" "}
                                  <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 bg-white dark:bg-[#121216] px-1.5 py-0.5 rounded-md border border-[#D4D7DF] dark:border-zinc-700">
                                    {bank.accountNo}
                                  </span>
                                </span>
                              )}
                              {bank.accountHolder && (
                                <span>
                                  <strong className="text-zinc-500 dark:text-zinc-400 font-medium">{t("common.holder", "Chủ TK")}:</strong>{" "}
                                  <span className="font-bold text-zinc-950 dark:text-zinc-100">{bank.accountHolder}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Khối hành động hoặc trạng thái hoàn cọc */}
                <div className="pt-3 border-t border-[#E4E6EC] dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <MoveOutInspection
                      moveOut={item}
                      inline
                      onCompleted={(id, extra) =>
                        setItems((current) =>
                          current.map((entry) =>
                            entry.id === id ? { ...entry, status: extra?.status || "completed", ...extra } : entry
                          )
                        )
                      }
                    />
                  </div>
                  {(item.handoverBaseline?.photoUrls?.length || 0) > 0 && (
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      <span className="material-symbols-outlined text-[15px]">photo_library</span>
                      {tr(
                        `Có ${item.handoverBaseline.photoUrls.length} ảnh bàn giao đối chiếu`,
                        `${item.handoverBaseline.photoUrls.length} handover baseline photo(s)`
                      )}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
