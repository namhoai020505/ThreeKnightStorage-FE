import { useState } from "react";
import { useNavigate } from "react-router-dom";
import rentalService from "../api/customerRentalService";
import reservationService from "../api/customerReservationService";
import { useBilling } from "../hooks/useBilling";
import { useLanguage } from "../context/LanguageContext";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import { downloadCsvFile } from "../utils/csvExport";

function CustomerBilling() {
  const navigate = useNavigate();
  const { t, translateStatus, lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const {
    invoiceTabs,
    activeTab,
    setActiveTab,
    tabCounts,
    search,
    setSearch,
    filteredInvoices,
    loading,
    error,
    reloadInvoices,
  } = useBilling();

  const [actionLoading, setActionLoading] = useState(null);

  const handleCancelInvoice = async (inv) => {
    if (actionLoading || !inv.canCancel) return;
    const isPaidRsv = inv.reservationId && inv.status === "paid";
    const confirmMsg = isPaidRsv
      ? tr(
          "Bạn có chắc chắn muốn hủy đơn đặt chỗ đã thanh toán này? Yêu cầu hoàn tiền sẽ được tự động gửi đến Quản lý cơ sở để xử lý hoàn tiền cho bạn.",
          "Are you sure you want to cancel this paid reservation? A refund request will automatically be sent to the Facility Manager."
        )
      : tr(
          "Bạn có chắc chắn muốn hủy giao dịch chờ thanh toán này?",
          "Are you sure you want to cancel this pending payment?"
        );
    if (!window.confirm(confirmMsg)) return;
    setActionLoading(inv.id);
    try {
      if (inv.renewalId) {
        await rentalService.cancelRenewal(inv.renewalId);
      } else if (inv.reservationId) {
        await reservationService.cancelReservation(
          inv.reservationId,
          isPaidRsv
            ? tr("Khách hàng hủy đơn đặt chỗ đã thanh toán trên trang Billing", "Customer cancelled paid reservation from Billing page")
            : tr("Khách hàng hủy trên trang Billing", "Customer cancelled from Billing page")
        );
      } else if (inv.invoiceId) {
        await rentalService.cancelInvoice(inv.invoiceId);
      }
      if (reloadInvoices) {
        await reloadInvoices();
      }
    } catch (err) {
      await reloadInvoices();
      alert(err?.message || tr("Không thể hủy giao dịch. Vui lòng thử lại.", "Unable to cancel transaction. Please try again."));
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="billing" />

      {/* Full-Width Obsidian Billing Header Band */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-end justify-between gap-4 px-4 py-6 lg:px-6">
          <div>
            <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
              {t("billing.title", "Invoices & Payments")}
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-zinc-300">
              {t("billing.subtitle", "Track recurring payments and transaction history")}
            </p>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 lg:px-6">
        {error && (
          <div className="mb-4 flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{error}</span>
          </div>
        )}

        <div className="rounded-lg border border-[#D4D7DF] bg-white p-5 dark:border-zinc-800 dark:bg-[#121216]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
              {t("billing.payment_history", "Transaction History")}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[16px] text-zinc-400">
                  search
                </span>
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("common.search", "Search...")}
                  className="h-9 w-64 rounded-md border border-[#D4D7DF] bg-white py-1.5 pl-8 pr-8 text-xs text-zinc-950 outline-none transition focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">close</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                disabled={loading || filteredInvoices.length === 0}
                onClick={() => {
                  const headers = isVi
                    ? ["Mã hóa đơn", "Ngày", "Dịch vụ", "Số tiền", "Phương thức", "Trạng thái"]
                    : ["Invoice #", "Date", "Service", "Amount", "Method", "Status"];
                  const rows = filteredInvoices.map((inv) => [
                    inv.id,
                    inv.date,
                    inv.desc,
                    inv.amount,
                    inv.method,
                    translateStatus(inv.status),
                  ]);
                  downloadCsvFile(`three-knight-invoices-${new Date().toISOString().slice(0, 10)}`, headers, rows);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-bold text-zinc-800 hover:bg-[#F4F5F8] disabled:opacity-40 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">download</span>
                <span>{tr("Xuất CSV", "Export CSV")}</span>
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-1 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-1 w-fit dark:border-zinc-800 dark:bg-[#18181B]">
            {invoiceTabs.map((tab) => {
              const count = tabCounts?.[tab.id] ?? 0;
              const isActive = activeTab === tab.id;
              const label =
                tab.id === "all"
                  ? t("common.all", "All")
                  : tab.id === "paid"
                  ? t("status.paid", "Paid")
                  : tab.id === "upcoming"
                  ? t("common.pending_action", "Pending")
                  : translateStatus(tab.id);

              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                    isActive
                      ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                      : "border-transparent text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-white border border-[#D4D7DF] text-zinc-600 dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-400"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="mt-4 flex items-center justify-center gap-2.5 py-12 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span className="material-symbols-outlined animate-spin text-[20px] text-[#2563EB] dark:text-[#3B82F6]">
                progress_activity
              </span>
              <span>{t("common.loading", "Loading...")}</span>
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D4D7DF] p-10 text-center dark:border-zinc-800">
              <span className="material-symbols-outlined text-[36px] text-zinc-400 dark:text-zinc-500">
                receipt_long
              </span>
              <p className="mt-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                {t("common.no_data", "No transactions found")}
              </p>
            </div>
          ) : (
            <div className="mt-4 w-full max-w-full overflow-x-auto">
              <table className="w-full min-w-[850px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#D4D7DF] text-left text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    <th className="py-3 pr-3">{t("billing.invoice_no", "Invoice #")}</th>
                    <th className="py-3 pr-3">{t("common.date", "Date")}</th>
                    <th className="py-3 pr-3">{t("common.type", "Service")}</th>
                    <th className="py-3 pr-3">{t("common.amount", "Amount")}</th>
                    <th className="py-3 pr-3">{t("billing.payment_method", "Method")}</th>
                    <th className="py-3 pr-3 whitespace-nowrap">{t("common.status", "Status")}</th>
                    <th className="py-3 pr-3 text-right">{t("common.actions", "Action")}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.map((inv) => (
                    <tr
                      key={inv.paymentId ? `pay-${inv.paymentId}` : (inv.renewalId ? `rnw-${inv.renewalId}` : inv.id)}
                      className="border-b border-[#E4E6EC] transition hover:bg-[#F4F5F8] dark:border-zinc-800 dark:hover:bg-[#18181B]"
                    >
                      <td className="py-3.5 pr-3 font-mono font-semibold text-zinc-950 tabular-nums dark:text-zinc-100">
                        {inv.id}
                      </td>
                      <td className="py-3.5 pr-3 font-mono text-zinc-600 tabular-nums dark:text-zinc-400">{inv.date}</td>
                      <td className="py-3.5 pr-3 whitespace-nowrap">
                        <div className="font-semibold text-zinc-950 dark:text-zinc-100">
                          {inv.desc}
                        </div>
                        {inv.status === "upcoming" && inv.remainingSeconds > 0 && (
                          <div className="mt-1 inline-flex items-center gap-1 rounded-sm border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800 tabular-nums dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            <span className="material-symbols-outlined text-[13px] text-amber-600 dark:text-amber-400 animate-pulse">
                              timer
                            </span>
                            <span>
                              {Math.floor(inv.remainingSeconds / 60)}:
                              {(inv.remainingSeconds % 60).toString().padStart(2, "0")}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 pr-3 font-mono font-bold text-zinc-950 tabular-nums dark:text-zinc-100">
                        {inv.amount}
                      </td>
                      <td className="py-3.5 pr-3 text-zinc-600 dark:text-zinc-400">
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px] text-zinc-400">
                            account_balance_wallet
                          </span>
                          {inv.method}
                        </span>
                      </td>
                      <td className="py-3.5 pr-3 whitespace-nowrap">
                        {inv.status === "paid" ? (
                          <span className="inline-flex items-center gap-1.5 rounded-sm whitespace-nowrap border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                            {translateStatus(inv.status)}
                          </span>
                        ) : inv.status === "failed" ? (
                          <span className="inline-flex items-center gap-1.5 rounded-sm whitespace-nowrap border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-red-500"></span>
                            {inv.rawStatus === "cancelled"
                              ? t("status.cancelled", tr("Đã hủy", "Cancelled"))
                              : t("billing.payment_failed", tr("Thất bại", "Failed"))}
                          </span>
                        ) : inv.status === "expired" ? (
                          <span className="inline-flex items-center gap-1.5 rounded-sm whitespace-nowrap border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-red-500"></span>
                            {translateStatus(inv.status)}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-sm whitespace-nowrap border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500 animate-pulse"></span>
                            {inv.requiresReconciliation ? t("billing.awaiting_reconciliation", tr("Đã nhận được thanh toán · Đang chờ đối chiếu", "Payment received · Awaiting reconciliation")) : translateStatus(inv.status)}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 pr-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {inv.canPay && (
                            <>
                              <button
                                onClick={() =>
                                  navigate("/checkout", {
                                    state: {
                                      reservationId: inv.reservationId,
                                      invoiceId: inv.invoiceId || inv.id || null,
                                      reservationCode: inv.reservationCode,
                                      renewalId: inv.renewalId,
                                      agreementNo: inv.agreementNo,
                                      amount: inv.rawAmount || inv.amount,
                                    },
                                  })
                                }
                                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-[#18181B] px-3 text-xs font-semibold text-white transition hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                              >
                                <span className="material-symbols-outlined text-[15px]">
                                  credit_card
                                </span>
                                {t("billing.pay_now", "Pay Now")}
                              </button>

                            </>
                          )}
                          {inv.reservationId && (
                            <button
                              onClick={() => navigate(`/reservations/${inv.reservationId}`)}
                              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-semibold text-zinc-900 transition hover:border-[#18181B] hover:bg-[#F4F5F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100 dark:hover:border-zinc-500 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[15px]">
                                visibility
                              </span>
                              {t("common.view_details", "Details")}
                            </button>
                          )}
                          {inv.canCancel && inv.reservationId && inv.status === "paid" && (
                            <button
                              type="button"
                              onClick={() => handleCancelInvoice(inv)}
                              disabled={actionLoading === inv.id}
                              className="inline-flex h-8 whitespace-nowrap items-center justify-center gap-1 rounded-md border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 px-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70 cursor-pointer"
                              title={tr("Hủy đặt chỗ & Yêu cầu hoàn tiền", "Cancel reservation & request refund")}
                            >
                              <span className="material-symbols-outlined text-[15px]">
                                cancel
                              </span>
                              {actionLoading === inv.id ? t("common.loading", "...") : t("common.cancel", tr("Hủy đặt chỗ", "Cancel"))}
                            </button>
                          )}
                          {inv.isRenewal && (inv.status === "expired" || inv.status === "failed") && (
                            <button
                              onClick={() => navigate("/support")}
                              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-semibold text-zinc-700 transition hover:border-[#18181B] hover:bg-[#F4F5F8] hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:border-zinc-500 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[15px]">
                                autorenew
                              </span>
                              {t("my_units.renew", "Renew")}
                            </button>
                          )}
                          {inv.isRenewal && inv.status === "paid" && (
                            <button
                              onClick={() => navigate("/access-control")}
                              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-semibold text-zinc-700 transition hover:border-[#18181B] hover:bg-[#F4F5F8] hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 dark:hover:border-zinc-500 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[15px]">
                                inventory_2
                              </span>
                              {t("nav.my_units", "My Units")}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default CustomerBilling;
