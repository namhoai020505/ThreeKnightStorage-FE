import DatePicker from "@/components/ui/date-picker";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import PageBackground from "../components/PageBackground";
import staffMoveOutService from "../api/staffMoveOutService";
import MoveOutInspection from "../components/MoveOutInspection";
import { MOVE_OUT_STATUS } from "../constants/rentalConstants";
import { useLanguage } from "../context/LanguageContext";

function today() {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = (type) => parts.find((part) => part.type === type).value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

function cleanUnitCode(code) {
  if (!code || code === "N/A") return "—";
  let s = String(code).trim();
  s = s.replace(/^(Unit|Ô kho|Kho)\s*/i, "");
  s = s.replace(/-(PENDING|INSPECT|OCCUPIED|AVAILABLE|CLEANING|MAINTENANCE|RESERVED|RENTED|VACANT).*$/i, "");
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

export default function StaffMoveOuts() {
  const { t, translateStatus, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const [query, setQuery] = useState(() => ({ date: today() }));
  const [date, setDate] = useState(query.date);
  const [facilityId, setFacilityId] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const generation = useRef(0);

  useEffect(() => {
    const request = ++generation.current;
    let active = true;
    staffMoveOutService.getMoveOuts(query)
      .then((data) => { if (active && request === generation.current) setItems(data); })
      .catch((err) => { if (active && request === generation.current) setError(err.status === 403 ? tr("Bạn không có quyền xem các yêu cầu trả kho này.", "You do not have permission to view these move-out requests.") : err.message || tr("Không thể tải danh sách yêu cầu trả kho.", "Unable to load move-out requests.")); })
      .finally(() => { if (active && request === generation.current) setLoading(false); });
    return () => { active = false; };
  }, [query]);

  function load(filters) {
    generation.current++;
    setLoading(true);
    setError("");
    setQuery({ ...filters });
  }

  return (
    <div className="relative min-h-screen bg-[#ECEEF2] dark:bg-[#09090B] text-zinc-950 dark:text-zinc-100">
      <PageBackground />
      {/* Obsidian Field Operations Bar */}
      <header className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto max-w-[1320px] px-4 py-4 lg:px-6 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <Link to="/staff-dashboard" className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white transition-colors">
              {t("staff_inspections.back", "← Bảng điều khiển Nhân viên")}
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">{t("staff.moveout_tab", "Trả kho")}</h1>
              {facilityId && (
                <span className="rounded-md border border-zinc-700 bg-[#121216] px-2 py-0.5 font-mono tabular-nums text-xs text-zinc-300">
                  FAC-{facilityId}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => load(query)}
            className="h-10 rounded-md border border-zinc-700 bg-[#121216] px-4 text-sm font-semibold text-zinc-100 hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {t("common.refresh", "Làm mới")}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-4 py-6 lg:px-6">
        <form onSubmit={(event) => { event.preventDefault(); load({ facilityId, date }); }} className="flex flex-wrap items-end gap-3 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4 text-sm">
          <div>
            <label htmlFor="move-out-facility" className="mb-1 block text-xs font-semibold text-zinc-600 dark:text-zinc-400">{t("common.facility", "Cơ sở")}</label>
            <input
              id="move-out-facility"
              type="number"
              min="1"
              step="1"
              value={facilityId}
              onChange={(event) => setFacilityId(event.target.value)}
              placeholder={t("common.all_facilities", "Tất cả cơ sở")}
              className="h-10 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-3 font-mono tabular-nums text-xs text-zinc-950 dark:text-zinc-100 outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20"
            />
          </div>
          <div className="w-48">
            <label htmlFor="move-out-date" className="mb-1 block font-semibold text-xs text-zinc-600 dark:text-zinc-400">{t("moveout.moveout_date", "Ngày trả kho")}</label>
            <DatePicker id="move-out-date" required value={date} onChange={(event) => setDate(event.target.value)} />
          </div>
          <button type="submit" className="h-10 bastion-chamfer-sm bg-[#18181B] text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 text-xs font-bold transition-colors cursor-pointer">
            {t("common.filter", "Lọc")}
          </button>
          <button
            type="button"
            onClick={() => { const currentDate = today(); setDate(currentDate); load({ facilityId, date: currentDate }); }}
            className="h-10 rounded-md border border-[#D4D7DF] dark:border-zinc-700 bg-[#F4F5F8] dark:bg-[#121216] px-4 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            {t("common.today", "Hôm nay")}
          </button>
        </form>
        <section aria-label={tr("Danh sách yêu cầu trả kho", "Move-out requests")} aria-busy={loading} className="mt-5">
          {loading ? (
            <p role="status" className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">{t("common.loading", "Đang tải...")}</p>
          ) : error ? (
            <div role="alert" className="rounded-lg border border-red-200 dark:border-red-900/60 bg-white dark:bg-[#18181B] p-4 text-red-600 dark:text-red-400">
              <p className="font-semibold">{error}</p>
              <button type="button" onClick={() => load(query)} className="mt-2 text-sm text-zinc-950 dark:text-zinc-100 underline cursor-pointer">{t("common.refresh", "Thử lại")}</button>
            </div>
          ) : items.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">{t("common.no_data", "Không có dữ liệu")}</p>
          ) : <>
            <p className="mb-3 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100">{items.length}</span> {t("staff.moveout_tab", "Trả kho")} · <span className="font-mono tabular-nums">{query.date}</span>
            </p>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => {
                const { note, bank } = parseReasonAndBank(item.reason);
                const code = cleanUnitCode(item.unitCode);
                return (
                  <article key={item.id} className="min-w-0 rounded-lg border border-[#D4D7DF] dark:border-zinc-800 bg-white dark:bg-[#18181B] p-4 text-sm flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] dark:border-zinc-800 pb-2.5">
                        <h2 className="font-display font-bold text-zinc-950 dark:text-zinc-100">
                          {code !== "—" ? <>{t("common.unit", tr("Ô kho", "Unit"))} <span className="font-mono tabular-nums">{code}</span></> : (item.agreementNo ? <>{tr("HĐ", "Agr.")} <span className="font-mono tabular-nums">#{item.agreementNo}</span></> : "—")}
                        </h2>
                        <span className="whitespace-nowrap rounded-md border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">{translateStatus(item.status)}</span>
                      </div>
                      <dl className="mt-3 space-y-2 text-xs">
                        {[[t("common.customer", "Khách hàng"), item.customerName || item.customerId, false], [t("common.agreement", "Hợp đồng"), item.agreementNo || item.agreementId, true], [t("common.facility", "Cơ sở"), item.facilityId, true], [t("moveout.moveout_date", "Ngày trả kho"), item.requestedMoveOutDate, true]].map(([label, value, isMono]) => (
                          <div key={label}>
                            <dt className="text-[11px] text-zinc-500 dark:text-zinc-400">{label}</dt>
                            <dd className={`break-words font-semibold text-zinc-950 dark:text-zinc-100 ${isMono ? "font-mono tabular-nums" : ""}`}>{value ?? "—"}</dd>
                          </div>
                        ))}
                      </dl>
                      {(note || bank) && (
                        <div className="mt-3 rounded-md border border-[#E4E6EC] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#121216] p-2.5 text-xs space-y-2">
                          {note && (
                            <div className="flex items-start gap-1.5">
                              <span className="material-symbols-outlined text-[15px] text-zinc-400 shrink-0 mt-0.5">chat</span>
                              <div>
                                <span className="font-semibold text-zinc-600 dark:text-zinc-400 mr-1">{t("common.reason", "Lý do / Ghi chú")}:</span>
                                <span className="text-zinc-900 dark:text-zinc-200">{note}</span>
                              </div>
                            </div>
                          )}
                          {bank && (
                            <div className={`flex items-start gap-1.5 ${note ? "border-t border-[#E4E6EC] dark:border-zinc-800 pt-2" : ""}`}>
                              <span className="material-symbols-outlined text-[15px] text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5">account_balance</span>
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-zinc-700 dark:text-zinc-300">
                                {bank.bankName && <span><strong>{t("common.bank", "Ngân hàng")}:</strong> {bank.bankName}</span>}
                                {bank.accountNo && <span><strong>{t("common.account_no", "STK")}:</strong> <span className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 bg-white dark:bg-[#18181B] px-1.5 py-0.5 rounded-md border border-[#D4D7DF] dark:border-zinc-700">{bank.accountNo}</span></span>}
                                {bank.accountHolder && <span><strong>{t("common.holder", "Chủ TK")}:</strong> <span className="font-bold text-zinc-950 dark:text-zinc-100">{bank.accountHolder}</span></span>}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                <MoveOutInspection
                  moveOut={item}
                  onCompleted={(id, extra) =>
                    setItems((current) =>
                      current.map((entry) =>
                        entry.id === id ? { ...entry, status: MOVE_OUT_STATUS.COMPLETED, ...extra } : entry
                      )
                    )
                  }
                />
              </article>
            );
          })}
            </div>
          </>}
        </section>
      </main>
    </div>
  );
}
