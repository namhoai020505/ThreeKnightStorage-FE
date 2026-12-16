import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { FileText, ShieldCheck, X } from "lucide-react";
import SupportTicketDetail from "../components/SupportTicketDetail";
import { useSupport } from "../hooks/useSupport";
import { useAuth } from "../hooks/useAuth";
import { useLanguage } from "../context/LanguageContext";
import SupportDropdown from "../components/SupportDropdown";
import { SUPPORT_CATEGORIES } from "../data/supportCategories";
import Header from "../components/Header";
import Footer from "../components/Footer";
import PageBackground from "../components/PageBackground";
import MediaUpload from "../components/MediaUpload";
import { LEGAL_DOCS, LEGAL_DOC_IDS, LegalPolicyContent } from "../components/LegalPolicyModal";

function CustomerSupport() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const legalSectionRef = useRef(null);
  const { user } = useAuth();
  const { t, lang, translateStatus } = useLanguage();
  const isVi = lang === "vi";
  const [detailTicketId, setDetailTicketId] = useState(null);

  const rawTopic = (searchParams.get("topic") || "").toLowerCase();
  const activeLegalTopic = LEGAL_DOCS[rawTopic] ? rawTopic : null;

  const openLegalTopic = (topicId) => {
    const next = new URLSearchParams(searchParams);
    next.set("topic", topicId);
    setSearchParams(next);
  };

  const closeLegalTopic = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("topic");
    setSearchParams(next, { replace: true });
  };

  const {
    ticketTabs,
    activeTicketTab,
    setActiveTicketTab,
    priority,
    setPriority,
    allowMasterKey,
    setAllowMasterKey,
    filteredTickets,
    facilityName,
    activeRentals,
    rentalsLoading,
    selectedUnitCode,
    setSelectedUnitCode,
    category,
    setCategory,
    description,
    setDescription,
    attachments,
    addAttachment,
    removeAttachment,
    submitSuccess,
    submitError,
    submitting,
    ticketsLoading,
    ticketsError,
    addTicket,
    updateTicket,
  } = useSupport();

  
  useEffect(() => {
    if (location.state?.agreementId) {
      setSelectedUnitCode(String(location.state.agreementId));
    }
  }, [location.state, setSelectedUnitCode]);

  useEffect(() => {
    if (activeLegalTopic && legalSectionRef.current) {
      legalSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [activeLegalTopic]);

  const handleSubmit = (e) => {
    e.preventDefault();
    void addTicket();
  };

  return (
    <div className="relative flex min-h-screen flex-col text-zinc-950 transition-colors dark:text-zinc-100">
      <PageBackground />
      <Header active="support" />

      {/* Full-Width Obsidian Support Header Band */}
      <section className="border-b border-zinc-800 bg-[#18181B] text-zinc-100">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-end justify-between gap-4 px-4 py-6 lg:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-black tracking-tight text-white sm:text-3xl">
                {t("support.title", "Support Tickets")}
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-zinc-700 bg-[#09090B] px-2.5 py-1 text-xs font-semibold text-zinc-200">
                <span className="material-symbols-outlined text-[14px] text-[#3B82F6]" aria-hidden="true">support_agent</span>
                {facilityName || t("nav.support", "Support")}
              </span>
            </div>
            <p className="mt-1.5 text-xs sm:text-sm text-zinc-300">
              {t("support.subtitle", "Submit maintenance or assistance requests")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openLegalTopic(LEGAL_DOC_IDS.TERMS)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] cursor-pointer ${
                activeLegalTopic === LEGAL_DOC_IDS.TERMS
                  ? "border-[#3B82F6] bg-[#2563EB] text-white"
                  : "border-zinc-700 bg-[#09090B] text-zinc-200 hover:border-zinc-500 hover:text-white"
              }`}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("auth.terms_service", isVi ? "Điều khoản dịch vụ" : "Terms of Service")}</span>
            </button>
            <button
              type="button"
              onClick={() => openLegalTopic(LEGAL_DOC_IDS.PRIVACY)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] cursor-pointer ${
                activeLegalTopic === LEGAL_DOC_IDS.PRIVACY
                  ? "border-[#3B82F6] bg-[#2563EB] text-white"
                  : "border-zinc-700 bg-[#09090B] text-zinc-200 hover:border-zinc-500 hover:text-white"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("auth.privacy_policy", isVi ? "Chính sách bảo mật" : "Privacy Policy")}</span>
            </button>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 lg:px-6">
        {activeLegalTopic && (
          <section
            ref={legalSectionRef}
            aria-label={isVi ? "Điều khoản và chính sách" : "Terms and policies"}
            className="mb-6 rounded-lg border border-[#D4D7DF] bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#121216]"
          >
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#E4E6EC] pb-3 dark:border-zinc-800">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Three Knight · {isVi ? "Pháp lý & Chính sách khách hàng" : "Legal & Customer Policies"}
              </span>
              <button
                type="button"
                onClick={closeLegalTopic}
                aria-label={isVi ? "Đóng phần điều khoản" : "Close legal section"}
                className="inline-flex items-center gap-1 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-2.5 py-1 text-xs font-semibold text-zinc-700 transition hover:border-[#18181B] hover:text-zinc-950 dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300 dark:hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isVi ? "Đóng" : "Close"}</span>
              </button>
            </div>
            <LegalPolicyContent
              activeDocId={activeLegalTopic}
              docIds={[
                LEGAL_DOC_IDS.TERMS,
                LEGAL_DOC_IDS.PRIVACY,
                LEGAL_DOC_IDS.RENTAL_TERMS,
                LEGAL_DOC_IDS.PIN_GUIDE,
              ]}
              onSelectDoc={openLegalTopic}
            />
          </section>
        )}

        {!user && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-4 text-xs font-semibold text-[#1D4ED8] dark:border-[#3B82F6]/35 dark:bg-[#2563EB]/15 dark:text-[#93C5FD]">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">info</span>
              <span>{t("auth.sign_in", "Sign In")}</span>
            </div>
            <button
              type="button"
              onClick={() => navigate("/login", { state: { from: { pathname: "/support" } } })}
              className="min-h-[40px] bastion-chamfer-sm bg-[#18181B] px-4 py-1.5 font-bold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition cursor-pointer"
            >
              {t("auth.sign_in", "Sign In")}
            </button>
          </div>
        )}

        <section id="request-form" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-lg border border-[#D4D7DF] bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#121216]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] pb-3.5 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-[#2563EB] dark:text-[#3B82F6]">add_task</span>
                <h2 className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
                  {t("support.create_new_ticket", "New Request")}
                </h2>
              </div>
              {user && (
                <button
                  type="button"
                  onClick={() => navigate("/compensation-claims")}
                  className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">gavel</span>
                  {isVi ? "Khiếu nại & Bồi thường sự cố" : "Incident Compensation Claims"}
                </button>
              )}
            </div>

            {submitSuccess && (
              <div className="mt-3.5 flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                {t("support.ticket_created", "Ticket submitted successfully")}
              </div>
            )}

            {submitError && (
              <div className="mt-3.5 flex items-center gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                <span className="material-symbols-outlined text-[18px]">error</span>
                {submitError}
              </div>
            )}

            <form className="mt-4 space-y-3.5" onSubmit={handleSubmit}>
              <fieldset disabled={submitting} className="space-y-3.5">
                <div>
                  <SupportDropdown
                    label={t("common.unit", "Storage Unit")}
                    icon="warehouse"
                    disabled={rentalsLoading || activeRentals.length === 0}
                    value={selectedUnitCode}
                    onChange={setSelectedUnitCode}
                    placeholder={rentalsLoading ? t("common.loading", "Loading...") : t("common.no_data", "No unit")}
                    options={activeRentals.map((unit) => ({
                      value: String(unit.agreementId),
                      label: `${t("common.unit", "Unit")} ${unit.unitCode} · ${unit.facilityName}`,
                    }))}
                  />
                </div>

                <div>
                  <SupportDropdown
                    label={t("support.category", "Category")}
                    icon="category"
                    value={category}
                    onChange={setCategory}
                    options={SUPPORT_CATEGORIES.map((item) => ({ value: item.value, label: t("support.cat_" + item.value, item.label) }))}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">{t("support.priority", "Priority")}</label>
                  <div className="flex gap-2 text-xs">
                    <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-2.5 transition hover:border-[#18181B] hover:bg-white dark:border-zinc-700 dark:bg-[#18181B] dark:hover:border-zinc-500">
                      <input
                        type="radio"
                        name="priority"
                        checked={priority === "normal"}
                        onChange={() => setPriority("normal")}
                        className="h-3.5 w-3.5 accent-[#2563EB]"
                      />
                      <span className="font-semibold text-zinc-950 dark:text-zinc-100">{t("status.normal", "Normal")}</span>
                    </label>
                    <label className="flex flex-1 cursor-pointer items-center gap-2 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-2.5 transition hover:border-red-400 hover:bg-white dark:border-zinc-700 dark:bg-[#18181B] dark:hover:border-red-700">
                      <input
                        type="radio"
                        name="priority"
                        checked={priority === "urgent"}
                        onChange={() => setPriority("urgent")}
                        className="h-3.5 w-3.5 accent-red-600"
                      />
                      <span className="font-semibold text-red-600 dark:text-red-400">{t("status.urgent", "Urgent")}</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">{t("common.details", "Details")}</label>
                  <textarea
                    required
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t("support.description", "Describe your request...")}
                    className="w-full rounded-md border border-[#D4D7DF] bg-[#F4F5F8] px-3 py-2 text-xs text-zinc-950 outline-none transition focus:bg-white focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">{t("support.attachment", "Attachments")}</label>
                  <MediaUpload label={t("common.upload", "Upload")} accept="image/*" multiple dropzone disabled={submitting} onUploaded={addAttachment} />
                  {attachments.length > 0 && (
                    <ul className="mt-2 w-full space-y-1.5 text-left text-xs">
                      {attachments.map((file) => (
                        <li key={file.url} className="flex items-center justify-between gap-2 rounded-md bg-[#F4F5F8] border border-[#D4D7DF] p-2 dark:border-zinc-800 dark:bg-[#18181B]">
                          <a href={file.url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-[#2563EB] dark:text-[#60A5FA] underline font-medium text-xs">
                            {file.originalName || file.fileName}
                          </a>
                          <button type="button" onClick={() => removeAttachment(file.url)} className="text-red-600 dark:text-red-400 font-semibold text-[11px] hover:underline cursor-pointer">
                            {t("common.delete", "Remove")}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={allowMasterKey}
                    onChange={() => setAllowMasterKey((v) => !v)}
                    className="h-4 w-4 rounded accent-[#2563EB]"
                  />
                  <span>{t("access.share_access", "Allow staff master key inspection if absent")}</span>
                </label>

                <button
                  type="submit"
                  disabled={submitting || rentalsLoading || ticketsLoading || activeRentals.length === 0}
                  className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 bastion-chamfer-sm bg-[#18181B] text-xs font-bold text-white transition hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">send</span>
                  {submitting ? t("common.loading", "Submitting...") : t("support.submit_ticket", "Submit Request")}
                </button>
              </fieldset>
            </form>
          </div>

          <div className="rounded-lg border border-[#D4D7DF] bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#121216]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E6EC] pb-3.5 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-[#2563EB] dark:text-[#3B82F6]">list_alt</span>
                <h2 className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
                  {t("support.my_tickets", "My Tickets")}
                </h2>
              </div>

              <div className="inline-flex flex-wrap gap-1 rounded-md bg-[#F4F5F8] p-1 border border-[#D4D7DF] dark:border-zinc-800 dark:bg-[#18181B]">
                {ticketTabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTicketTab(tab.id)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                      activeTicketTab === tab.id
                        ? "border-[#18181B] bg-[#18181B] text-white dark:border-[#3B82F6] dark:bg-[#2563EB]"
                        : "border-transparent text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {ticketsError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400 font-semibold">{ticketsError}</p>
              )}
              {ticketsLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="material-symbols-outlined animate-spin text-[18px] text-[#2563EB] dark:text-[#3B82F6]">progress_activity</span>
                  {t("common.loading", "Loading...")}
                </div>
              ) : ticketsError && filteredTickets.length === 0 ? null : filteredTickets.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D4D7DF] bg-[#F4F5F8] py-12 px-6 text-center dark:border-zinc-800 dark:bg-[#18181B]">
                  <span className="material-symbols-outlined text-[32px] text-zinc-400 dark:text-zinc-500">support_agent</span>
                  <div className="mt-2 text-xs font-semibold text-zinc-600 dark:text-zinc-400">{t("common.no_data", "No tickets found")}</div>
                </div>
              ) : (
                filteredTickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="flex items-center justify-between gap-3 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3.5 text-xs transition hover:border-[#18181B] hover:bg-white dark:border-zinc-800 dark:bg-[#18181B] dark:hover:border-zinc-600"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-zinc-950 tabular-nums dark:text-zinc-100 shrink-0">{ticket.ticketNo}</span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                            ticket.status === "pending"
                              ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
                              : ticket.status === "assigned"
                              ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              ticket.status === "pending"
                                ? "bg-amber-500 animate-pulse"
                                : ticket.status === "assigned"
                                ? "bg-indigo-500"
                                : "bg-emerald-500"
                            }`}
                          />
                          {translateStatus(ticket.status || ticket.statusLabel)}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-semibold text-zinc-900 dark:text-zinc-100">{ticket.title}</p>
                      <div className="mt-0.5 font-mono text-[10px] text-zinc-500 tabular-nums dark:text-zinc-400">{ticket.time}</div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDetailTicketId(ticket.id)}
                      className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1 rounded-md border border-[#D4D7DF] bg-white px-3 text-xs font-semibold text-zinc-900 transition hover:border-[#18181B] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:border-zinc-700 dark:bg-[#121216] dark:text-zinc-100 dark:hover:border-[#3B82F6] cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]">visibility</span>
                      {t("common.details", "Details")}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </main>

      {detailTicketId != null && (
        <SupportTicketDetail
          key={detailTicketId}
          ticketId={detailTicketId}
          onClose={() => setDetailTicketId(null)}
          onTicketUpdated={updateTicket}
        />
      )}
      <Footer />
    </div>
  );
}

export default CustomerSupport;
