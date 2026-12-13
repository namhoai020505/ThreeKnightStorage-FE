import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  CircleDollarSign,
  Info,
  Layers,
  Plus,
  RefreshCw,
  ScrollText,
  X,
} from "lucide-react";
import apiClient from "../api/apiClient";
import operationsApi from "../services/api/operationsApi";
import catalogApi from "../services/api/catalogApi";
import { unwrap } from "../services/api/apiResponse";
import { useManagerFacility } from "../context/ManagerFacilityContext";
import { useLanguage } from "../context/LanguageContext";
import SelectDropdown from "@/components/ui/select-dropdown";

const moneyFmt = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});
const todayIso = () => new Date().toISOString().slice(0, 10);

export default function ManagerPricingPage() {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { activeFacility, facilityId, loading: facilityLoading } = useManagerFacility();
  const [activeTab, setActiveTab] = useState("rates"); // "rates" | "fees" | "policies"

  const [unitTypes, setUnitTypes] = useState([]);
  const [priceRanges, setPriceRanges] = useState([]);
  const [rates, setRates] = useState([]);
  const [fees, setFees] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [transferLimits, setTransferLimits] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [rateModal, setRateModal] = useState(null);
  const [savingRate, setSavingRate] = useState(false);
  const [modalError, setModalError] = useState("");

  useEffect(() => {
    catalogApi.getUnitTypes().then(
      (list) => setUnitTypes(Array.isArray(list) ? list : []),
      () => setUnitTypes([])
    );
  }, []);

  const loadData = useCallback(async () => {
    if (!facilityId) {
      if (!facilityLoading) setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [rangesRes, ratesRes, feesRes, policiesRes, limitsRes] = await Promise.all([
        operationsApi.getPriceRanges({ PageSize: 100 }),
        apiClient
          .get(`/manager/facilities/${encodeURIComponent(facilityId)}/pricing/rates`, {
            params: { PageSize: 100 },
          })
          .then((r) => unwrap(r, tr("Không thể tải biểu giá cơ sở.", "Unable to load facility rates."))),
        apiClient
          .get("/manager/pricing/fees", { params: { PageSize: 100 } })
          .then((r) => unwrap(r, tr("Không thể tải biểu phí hệ thống.", "Unable to load system fee rules."))),
        operationsApi.getPolicies({ PageSize: 100 }),
        operationsApi.getTransferLimits().catch(() => null),
      ]);
      setPriceRanges(rangesRes?.items || []);
      setRates(ratesRes?.items || []);
      setFees(feesRes?.items || []);
      setPolicies(policiesRes?.items || []);
      setTransferLimits(limitsRes);
    } catch (err) {
      setError(err?.message || tr("Không thể tải dữ liệu bảng giá cơ sở.", "Unable to load facility pricing data."));
    } finally {
      setLoading(false);
    }
  }, [facilityId, facilityLoading, isVi]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const priceRangeByUt = useMemo(() => {
    const map = new Map();
    for (const r of priceRanges) {
      if (!map.has(r.unitTypeId)) map.set(r.unitTypeId, r);
    }
    return map;
  }, [priceRanges]);

  async function handleSaveRate(e) {
    e.preventDefault();
    if (!rateModal || !facilityId) return;
    setModalError("");

    const monthlyRate = Number(rateModal.monthlyRate);
    const depositAmount = rateModal.depositAmount !== "" ? Number(rateModal.depositAmount) : undefined;
    const bookingFee = Number(rateModal.bookingFee || 0);
    if (!Number.isFinite(monthlyRate) || monthlyRate < 0) {
      setModalError(tr("Giá thuê hàng tháng phải >= 0.", "Monthly rate must be >= 0."));
      return;
    }
    if (rateModal.validTo && rateModal.validTo <= rateModal.validFrom) {
      setModalError(tr("Ngày kết thúc phải lớn hơn ngày bắt đầu.", "End date must be later than start date."));
      return;
    }

    setSavingRate(true);
    try {
      const res = await apiClient.put(
        `/manager/facilities/${encodeURIComponent(facilityId)}/pricing/rates`,
        {
          ...(rateModal.id ? { id: rateModal.id } : {}),
          facilityId: Number(facilityId),
          unitTypeId: Number(rateModal.unitTypeId),
          monthlyRate,
          ...(depositAmount !== undefined ? { depositAmount } : {}),
          bookingFee,
          validFrom: rateModal.validFrom,
          validTo: rateModal.validTo || null,
        }
      );
      unwrap(res, tr("Không thể lưu biểu giá cơ sở.", "Unable to save facility rate."));
      setRateModal(null);
      setNotice(tr("Đã cập nhật biểu giá cơ sở thành công.", "Facility rate updated successfully."));
      loadData();
      setTimeout(() => setNotice(""), 4000);
    } catch (err) {
      const msg = err?.message || tr("Không thể lưu biểu giá cơ sở.", "Unable to save facility rate.");
      setModalError(
        err?.status === 422
          ? tr(`Giá nằm ngoài khung quy định (422): ${msg}`, `Rate is outside allowed price range (422): ${msg}`)
          : msg
      );
    } finally {
      setSavingRate(false);
    }
  }

  const modalRange = rateModal ? priceRangeByUt.get(Number(rateModal.unitTypeId)) : null;

  return (
    <div className="reference-dashboard max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="reference-toolbar flex-wrap gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1>{tr("Bảng giá & Chính sách cơ sở", "Facility Pricing & Policies")}</h1>
            {activeFacility && (
              <span className="reference-pill whitespace-nowrap">
                {activeFacility.code} — {activeFacility.name}
              </span>
            )}
          </div>
          <p className="reference-muted mt-0.5">
            {tr(
              "Điều chỉnh biểu giá thuê cơ sở trong khung sàn–trần do Business Operations Manager quy định và tra cứu biểu phí/chính sách hiện hành.",
              "Configure facility rental rates within the floor–ceiling range set by Business Operations Manager and review active fee rules/policies."
            )}
          </p>
        </div>
        <div className="reference-toolbar-actions flex-wrap gap-2">
          {activeTab === "rates" && facilityId && (
            <button
              type="button"
              onClick={() => {
                setModalError("");
                setRateModal({
                  id: null,
                  unitTypeId: unitTypes[0]?.id ? String(unitTypes[0].id) : "",
                  monthlyRate: "",
                  depositAmount: "",
                  bookingFee: "0",
                  validFrom: todayIso(),
                  validTo: "",
                });
              }}
              className="reference-button-primary whitespace-nowrap"
            >
              <Plus size={15} /> {tr("Thiết lập giá mới", "Set New Rate")}
            </button>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={loadData}
            className="reference-refresh"
            title={tr("Làm mới", "Refresh")}
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-md bg-emerald-50 dark:bg-emerald-950/50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800">
          <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="reference-error">
          <AlertTriangle size={18} className="shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#D4D7DF] dark:border-zinc-800">
        {[
          ["rates", tr("Biểu giá cơ sở & Khung sàn–trần", "Facility Rates & Price Ranges"), Layers],
          ["fees", tr("Biểu phí hệ thống (Chỉ đọc)", "System Fee Rules (Read-Only)"), CircleDollarSign],
          ["policies", tr("Chính sách & Giới hạn chuyển kho (Chỉ đọc)", "Policies & Transfer Limits (Read-Only)"), ScrollText],
        ].map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-2 whitespace-nowrap px-4 py-2.5 text-xs font-bold transition border-b-2 -mb-px cursor-pointer ${
              activeTab === id
                ? "border-[#2563EB] text-[#2563EB] dark:border-[#3B82F6] dark:text-[#60A5FA]"
                : "border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            <Icon size={14} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Facility Rates + PriceRange Read-only */}
      {activeTab === "rates" && (
        <div className="space-y-5">
          {/* Price Ranges Reference */}
          <section className="reference-card p-5">
            <div className="flex items-center gap-2 mb-3">
              <Info size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
              <h2 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-white">
                {tr(
                  "Khung giá sàn–trần hiện hành (Business Operations Manager quy định)",
                  "Current Floor–Ceiling Price Ranges (Set by Business Operations Manager)"
                )}
              </h2>
            </div>
            {loading ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{tr("Đang tải khung giá...", "Loading price ranges...")}</p>
            ) : priceRanges.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{tr("Chưa có khung giá sàn–trần nào được cấu hình.", "No floor–ceiling price ranges configured yet.")}</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {priceRanges.map((pr) => (
                  <div
                    key={pr.id}
                    className="rounded-md border border-[#D4D7DF] dark:border-zinc-800 bg-[#F4F5F8] dark:bg-[#18181B] p-3 text-xs"
                  >
                    <div className="font-bold text-zinc-950 dark:text-zinc-100">{pr.unitTypeName}</div>
                    <div className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400 mb-1.5">{pr.unitTypeCode}</div>
                    <div className="font-mono tabular-nums font-bold text-[#2563EB] dark:text-[#60A5FA]">
                      {moneyFmt.format(pr.minMonthlyRate)} – {moneyFmt.format(pr.maxMonthlyRate)}
                    </div>
                    <div className="font-mono tabular-nums text-[10px] text-zinc-500 dark:text-zinc-400 mt-1">
                      {tr("Hiệu lực từ", "Effective from")} {pr.validFrom}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Facility Rates Table */}
          <section className="reference-card reference-table-card">
            <div className="reference-card-heading flex-wrap gap-2">
              <div>
                <h2>{tr("Biểu giá đang áp dụng tại cơ sở", "Active Facility Rates")}</h2>
                <p className="reference-muted">
                  {tr(
                    "Manager có thể cập nhật giá thuê tháng trong khung [Min – Max] cho đúng cơ sở mình phụ trách.",
                    "Facility Manager can adjust monthly rental rates within the [Min – Max] bounds for this facility."
                  )}
                </p>
              </div>
              <span className="reference-pill whitespace-nowrap font-mono tabular-nums">
                {rates.length} {tr("biểu giá", "rates")}
              </span>
            </div>

            <div className="reference-table-scroll overflow-x-auto">
              <table className="reference-table">
                <thead>
                  <tr>
                    <th>{tr("Loại kho", "Unit Type")}</th>
                    <th>{tr("Giá thuê / tháng", "Monthly Rate")}</th>
                    <th>{tr("Khung cho phép", "Allowed Range")}</th>
                    <th>{tr("Tiền cọc", "Deposit")}</th>
                    <th>{tr("Phí đặt chỗ", "Booking Fee")}</th>
                    <th>{tr("Hiệu lực", "Validity")}</th>
                    <th className="text-right pr-6">{tr("Thao tác", "Actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr("Đang tải biểu giá cơ sở...", "Loading facility rates...")}
                      </td>
                    </tr>
                  ) : rates.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr(
                          "Cơ sở chưa có biểu giá nào. Nhấn “Thiết lập giá mới” để thêm.",
                          "No rates configured for this facility yet. Click “Set New Rate” to add one."
                        )}
                      </td>
                    </tr>
                  ) : (
                    rates.map((rate) => {
                      const range = priceRangeByUt.get(rate.unitTypeId);
                      return (
                        <tr key={rate.id}>
                          <td className="font-semibold text-zinc-950 dark:text-zinc-100">{rate.unitTypeName}</td>
                          <td className="font-mono tabular-nums font-bold text-[#2563EB] dark:text-[#60A5FA] whitespace-nowrap">{moneyFmt.format(rate.monthlyRate)}</td>
                          <td className="font-mono tabular-nums text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                            {range
                              ? `${moneyFmt.format(range.minMonthlyRate)} – ${moneyFmt.format(range.maxMonthlyRate)}`
                              : tr("Chưa giới hạn", "No range set")}
                          </td>
                          <td className="font-mono tabular-nums whitespace-nowrap">{moneyFmt.format(rate.depositAmount)}</td>
                          <td className="font-mono tabular-nums whitespace-nowrap">{moneyFmt.format(rate.bookingFee)}</td>
                          <td className="font-mono tabular-nums text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                            {rate.validFrom} → {rate.validTo || "∞"}
                          </td>
                          <td className="text-right pr-6">
                            <button
                              type="button"
                              onClick={() => {
                                setModalError("");
                                setRateModal({
                                  id: rate.id,
                                  unitTypeId: String(rate.unitTypeId),
                                  monthlyRate: String(rate.monthlyRate),
                                  depositAmount: String(rate.depositAmount),
                                  bookingFee: String(rate.bookingFee),
                                  validFrom: rate.validFrom || todayIso(),
                                  validTo: rate.validTo || "",
                                });
                              }}
                              className="reference-button-secondary whitespace-nowrap !py-1 !px-2.5 !text-[11px]"
                            >
                              {tr("Điều chỉnh giá", "Adjust Rate")}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: System Fee Rules (Read-Only) */}
      {activeTab === "fees" && (
        <section className="reference-card reference-table-card">
          <div className="reference-card-heading flex-wrap gap-2">
            <div>
              <h2>{tr("Biểu phí Hệ thống (Chỉ đọc — Tra cứu tư vấn khách hàng)", "System Fee Rules (Read-Only — Customer Reference)")}</h2>
              <p className="reference-muted">
                {tr(
                  "Biểu phí chuyển cơ sở, vệ sinh kho cũ, quá hạn, hư hỏng do Business Operations Manager quản lý.",
                  "Transfer, cleaning, overdue, and damage fees managed by Business Operations Manager."
                )}
              </p>
            </div>
            <span className="reference-pill whitespace-nowrap font-mono tabular-nums">{fees.length} {tr("quy tắc", "rules")}</span>
          </div>

          <div className="reference-table-scroll overflow-x-auto">
            <table className="reference-table">
              <thead>
                <tr>
                  <th>{tr("Mã phí", "Fee Code")}</th>
                  <th>{tr("Loại phí", "Fee Type")}</th>
                  <th>{tr("Phạm vi", "Scope")}</th>
                  <th>{tr("Cách tính", "Calculation")}</th>
                  <th>{tr("Giá trị", "Amount / Rate")}</th>
                  <th>{tr("Hiệu lực", "Validity")}</th>
                  <th>{tr("Trạng thái", "Status")}</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      {tr("Đang tải biểu phí...", "Loading fee rules...")}
                    </td>
                  </tr>
                ) : fees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                      {tr("Chưa có biểu phí nào.", "No fee rules configured yet.")}
                    </td>
                  </tr>
                ) : (
                  fees.map((fee) => (
                    <tr key={fee.id}>
                      <td className="font-mono text-xs font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">{fee.code}</td>
                      <td>
                        <span className="reference-pill whitespace-nowrap !py-0.5 !px-2 !text-[10px] font-mono">
                          {fee.feeType}
                        </span>
                      </td>
                      <td className="text-xs text-zinc-600 dark:text-zinc-400">{fee.facilityName || tr("Toàn hệ thống", "System-wide")}</td>
                      <td className="font-mono text-xs">{fee.calculationMethod}</td>
                      <td className="font-mono tabular-nums font-bold text-zinc-950 dark:text-zinc-100 whitespace-nowrap">
                        {fee.calculationMethod === "percentage"
                          ? `${fee.ratePercent ?? 0}%`
                          : moneyFmt.format(fee.amount ?? 0)}
                      </td>
                      <td className="font-mono tabular-nums text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        {fee.validFrom} → {fee.validTo || "∞"}
                      </td>
                      <td>
                        <span className={`reference-status whitespace-nowrap ${fee.isActive ? "active" : "inactive"}`}>
                          {fee.isActive ? tr("Đang áp dụng", "Active") : tr("Ngừng áp dụng", "Inactive")}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: Policies & Transfer Limits (Read-Only) */}
      {activeTab === "policies" && (
        <div className="space-y-5">
          {transferLimits && (
            <section className="reference-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ArrowLeftRight size={16} className="text-[#2563EB] dark:text-[#3B82F6]" />
                  <h2 className="font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-white">
                    {tr("Giới hạn Chuyển đổi kho hiện hành (Chỉ đọc)", "Active Unit Transfer Limits (Read-Only)")}
                  </h2>
                </div>
                <span className="reference-pill font-mono text-[10px]">{transferLimits.source}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 p-3">
                  <span className="text-zinc-500 dark:text-zinc-400 block">{tr("Chuyển kho tối đa / HĐ", "Max Transfers / Agreement")}</span>
                  <strong className="font-mono tabular-nums text-lg font-bold text-zinc-950 dark:text-white">
                    {transferLimits.maxTransfersPerAgreement} {tr("lần", "times")}
                  </strong>
                </div>
                <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 p-3">
                  <span className="text-zinc-500 dark:text-zinc-400 block">{tr("Đổi lịch tối đa", "Max Reschedules")}</span>
                  <strong className="font-mono tabular-nums text-lg font-bold text-zinc-950 dark:text-white">
                    {transferLimits.maxTransferReschedules} {tr("lần", "times")}
                  </strong>
                </div>
                <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 p-3">
                  <span className="text-zinc-500 dark:text-zinc-400 block">{tr("Ngày trung chuyển tối đa", "Max Transit Window")}</span>
                  <strong className="font-mono tabular-nums text-lg font-bold text-zinc-950 dark:text-white">
                    {transferLimits.maxTransferTransitDays} {tr("ngày", "days")}
                  </strong>
                </div>
                <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 p-3">
                  <span className="text-zinc-500 dark:text-zinc-400 block">{tr("Cutoff đổi lịch trước", "Reschedule Cutoff")}</span>
                  <strong className="font-mono tabular-nums text-lg font-bold text-zinc-950 dark:text-white">
                    {transferLimits.transferRescheduleCutoffHours} {tr("giờ", "hours")}
                  </strong>
                </div>
              </div>
            </section>
          )}

          <section className="reference-card reference-table-card">
            <div className="reference-card-heading flex-wrap gap-2">
              <h2>{tr("Chính sách Thuê kho đang áp dụng (Chỉ đọc)", "Active Storage Policies (Read-Only)")}</h2>
              <span className="reference-pill whitespace-nowrap font-mono tabular-nums">{policies.length} {tr("phiên bản", "versions")}</span>
            </div>
            <div className="reference-table-scroll overflow-x-auto">
              <table className="reference-table">
                <thead>
                  <tr>
                    <th>{tr("Loại chính sách", "Policy Type")}</th>
                    <th>{tr("Phiên bản", "Version")}</th>
                    <th>{tr("Hiệu lực", "Validity")}</th>
                    <th>{tr("Nội dung JSON", "JSON Content")}</th>
                  </tr>
                </thead>
                <tbody>
                  {policies.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
                        {tr("Chưa có chính sách nào.", "No policies configured yet.")}
                      </td>
                    </tr>
                  ) : (
                    policies.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <span className="reference-pill whitespace-nowrap !py-0.5 !px-2 !text-[10px] font-mono">
                            {p.policyType}
                          </span>
                        </td>
                        <td className="font-mono font-bold text-zinc-950 dark:text-zinc-100">{p.version}</td>
                        <td className="font-mono tabular-nums text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                          {p.validFrom} → {p.validTo || "∞"}
                        </td>
                        <td>
                          <pre className="max-w-lg overflow-x-auto rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 px-2.5 py-1.5 font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
                            {p.content}
                          </pre>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Modal: Edit / Create Facility Rate */}
      {rateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-lg bg-white dark:bg-[#121216] p-6 shadow-2xl border border-[#D4D7DF] dark:border-zinc-800">
            <div className="flex items-center justify-between border-b border-[#E4E6EC] dark:border-zinc-800 pb-3 mb-4">
              <div>
                <h3 className="font-display text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
                  {rateModal.id ? tr("Điều chỉnh Biểu giá Cơ sở", "Adjust Facility Rate") : tr("Thiết lập Biểu giá Cơ sở mới", "Set New Facility Rate")}
                </h3>
                <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                  {activeFacility?.code} — {activeFacility?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRateModal(null)}
                className="rounded-md p-1 text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div role="alert" className="reference-error mb-4">
                <AlertTriangle size={18} className="shrink-0" />
                <p>{modalError}</p>
              </div>
            )}

            <form onSubmit={handleSaveRate} className="space-y-3.5">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">{tr("Loại kho *", "Unit Type *")}</span>
                <SelectDropdown
                  required
                  value={rateModal.unitTypeId}
                  onChange={(e) => setRateModal({ ...rateModal, unitTypeId: e.target.value })}
                  className="reference-select"
                >
                  {unitTypes.map((ut) => (
                    <option key={ut.id} value={ut.id}>
                      {ut.code} — {ut.name}
                    </option>
                  ))}
                </SelectDropdown>
              </label>

              {modalRange ? (
                <div className="rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 px-3.5 py-2.5 text-xs text-blue-900 dark:text-blue-200">
                  {isVi ? (
                    <>
                      Giá thuê phải nằm trong khung{" "}
                      <strong className="font-mono tabular-nums">
                        [{moneyFmt.format(modalRange.minMonthlyRate)} – {moneyFmt.format(modalRange.maxMonthlyRate)}]
                      </strong>{" "}
                      do Business Operations Manager quy định.
                    </>
                  ) : (
                    <>
                      Monthly rate must be within{" "}
                      <strong className="font-mono tabular-nums">
                        [{moneyFmt.format(modalRange.minMonthlyRate)} – {moneyFmt.format(modalRange.maxMonthlyRate)}]
                      </strong>{" "}
                      set by Business Operations Manager.
                    </>
                  )}
                </div>
              ) : (
                <div className="rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 px-3.5 py-2 text-xs text-zinc-600 dark:text-zinc-400">
                  {tr("Loại kho này chưa có khung giá sàn–trần cụ thể.", "No floor–ceiling range is configured for this unit type yet.")}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">{tr("Giá tháng (VNĐ) *", "Monthly Rate (VND) *")}</span>
                  <input
                    type="number"
                    min="0"
                    required
                    value={rateModal.monthlyRate}
                    onChange={(e) => setRateModal({ ...rateModal, monthlyRate: e.target.value })}
                    className="reference-input font-mono tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">{tr("Tiền cọc", "Deposit")}</span>
                  <input
                    type="number"
                    min="0"
                    value={rateModal.depositAmount}
                    onChange={(e) => setRateModal({ ...rateModal, depositAmount: e.target.value })}
                    className="reference-input font-mono tabular-nums"
                    placeholder={tr("= Giá tháng", "= Monthly rate")}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">{tr("Phí giữ chỗ", "Booking Fee")}</span>
                  <input
                    type="number"
                    min="0"
                    value={rateModal.bookingFee}
                    onChange={(e) => setRateModal({ ...rateModal, bookingFee: e.target.value })}
                    className="reference-input font-mono tabular-nums"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">{tr("Hiệu lực từ *", "Valid From *")}</span>
                  <input
                    type="date"
                    required
                    value={rateModal.validFrom}
                    onChange={(e) => setRateModal({ ...rateModal, validFrom: e.target.value })}
                    className="reference-input font-mono tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">{tr("Hiệu lực đến (tùy chọn)", "Valid To (optional)")}</span>
                  <input
                    type="date"
                    value={rateModal.validTo}
                    onChange={(e) => setRateModal({ ...rateModal, validTo: e.target.value })}
                    className="reference-input font-mono tabular-nums"
                  />
                </label>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#E4E6EC] dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setRateModal(null)}
                  className="reference-button-secondary whitespace-nowrap"
                >
                  {tr("Hủy", "Cancel")}
                </button>
                <button type="submit" disabled={savingRate} className="reference-button-primary whitespace-nowrap">
                  {savingRate ? tr("Đang lưu...", "Saving...") : tr("Lưu biểu giá", "Save Rate")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
