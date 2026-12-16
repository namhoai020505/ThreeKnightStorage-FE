import { useLanguage } from "../context/LanguageContext";
import { useState, useEffect } from "react";
import InspectionFormModal from "./InspectionFormModal";
import { useAuth } from "../context/AuthContext";
import STORAGE_KEYS from "../constants/storageKeys";
import staffRentalApi from "../services/api/staffRentalApi";

export default function MoveOutInspection({ moveOut, onCompleted, inline = false }) {
  const { t, lang, formatCurrency } = useLanguage();
  const isVi = lang === "vi";
  const tr = (vi, en) => (isVi ? vi : en);
  const { user } = useAuth();
  const [result, setResult] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [lockInfo, setLockInfo] = useState(null);
  const [cashPaying, setCashPaying] = useState(false);
  const [cashPaid, setCashPaid] = useState(false);
  const [cashError, setCashError] = useState("");

  const lockKey = STORAGE_KEYS.getMoveOutLockKey(moveOut.id);
  const currentUserId = user?.id || user?.userId || user?.employeeId;
  const currentUserName = user?.fullName || user?.name || `Staff #${currentUserId || "Ops"}`;
  const isManager = Boolean(
    user?.role?.includes("manager") ||
    user?.role?.includes("admin") ||
    user?.roles?.some((r) => r.toLowerCase().includes("manager") || r.toLowerCase().includes("admin"))
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem(lockKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Date.now() - parsed.timestamp < 30 * 60 * 1000) {
          setLockInfo(parsed);
        } else {
          localStorage.removeItem(lockKey);
        }
      }
    } catch {
      // Ignore
    }
  }, [lockKey, modalOpen]);

  function handleOpenModal() {
    const lock = {
      userId: currentUserId,
      userName: currentUserName,
      timestamp: Date.now(),
    };
    try {
      localStorage.setItem(lockKey, JSON.stringify(lock));
      setLockInfo(lock);
    } catch {
      // Ignore
    }
    setModalOpen(true);
  }

  function handleCloseModal() {
    setModalOpen(false);
  }

  const handleConfirmCash = async () => {
    setCashPaying(true);
    setCashError("");
    try {
      const refundId = moveOut.refundId || moveOut.id;
      await staffRentalApi.counterCashPayout(refundId, {
        notes: tr("Nhân viên xác nhận chi trả tiền mặt tại quầy cho khách hàng.", "Staff confirmed counter cash payout to customer."),
      });
      setCashPaid(true);
      onCompleted?.(moveOut.id, { payoutStatus: "completed" });
    } catch (err) {
      setCashError(err?.message || tr("Không thể xác nhận chi trả tiền mặt tại quầy.", "Unable to confirm counter cash payout."));
    } finally {
      setCashPaying(false);
    }
  };

  const isLockedByOther = Boolean(
    lockInfo &&
    currentUserId &&
    String(lockInfo.userId) !== String(currentUserId) &&
    !isManager
  );

  // Khi vừa nghiệm thu xong trong phiên
  if (result) {
    const isCash = moveOut.refundMethod === "cash" || moveOut.payoutMethod === "cash";
    const refundAmt = Number(result.refundAmount || 0);
    const extraPenaltyAmt = Number(result.extraPenalty || 0);

    return (
      <div role="status" className={`${inline ? "" : "mt-3 "}rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 text-xs text-emerald-950 dark:text-emerald-200 space-y-2`}>
        <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300 text-xs">
          <span className="material-symbols-outlined text-emerald-600 dark:text-emerald-400 text-[18px]">check_circle</span>
          <span>{t("staff_inspections.completed_notice", "Đã hoàn tất nghiệm thu trả kho")}</span>
        </div>
        {result.totalDamageCharges > 0 && (
          <p className="text-zinc-600 dark:text-zinc-400 text-[11px]">
            {tr("Khấu trừ hư hại:", "Damage deduction:")}{" "}
            <strong className="font-mono tabular-nums text-zinc-900 dark:text-zinc-100">{formatCurrency(Number(result.totalDamageCharges || 0))}</strong>
          </p>
        )}
        {extraPenaltyAmt > 0 ? (
          <div className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
            <span className="material-symbols-outlined text-[15px] text-amber-600 dark:text-amber-400">receipt_long</span>
            <span>
              {tr(
                `Đã xuất hóa đơn phạt bổ sung (${formatCurrency(extraPenaltyAmt)}) — Chờ khách hàng thanh toán`,
                `Penalty invoice issued (${formatCurrency(extraPenaltyAmt)}) — Awaiting customer payment`
              )}
            </span>
          </div>
        ) : refundAmt > 0 ? (
          isCash ? (
            cashPaid ? (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                <span className="material-symbols-outlined text-[16px] text-emerald-600 dark:text-emerald-400">payments</span>
                <span>{tr("Đã chi trả tiền mặt tại quầy", "Cash paid at counter")}</span>
              </span>
            ) : (
              <button
                type="button"
                disabled={cashPaying}
                onClick={handleConfirmCash}
                className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#047857] hover:bg-[#065f46] px-4 text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[16px]">payments</span>
                <span>{cashPaying ? tr("Đang xử lý...", "Processing...") : tr("Xác nhận trả tiền mặt tại quầy", "Confirm counter cash payout")}</span>
              </button>
            )
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-900 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              <span className="material-symbols-outlined text-[14px] text-indigo-600 dark:text-indigo-400">schedule</span>
              <span>
                {tr(
                  `Đang chờ Quản lý chuyển khoản hoàn cọc${refundAmt ? ` (${formatCurrency(refundAmt)})` : ""}`,
                  `Awaiting Manager bank refund${refundAmt ? ` (${formatCurrency(refundAmt)})` : ""}`
                )}
              </span>
            </div>
          )
        ) : (
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">{tr("Đã tất toán (Không hoàn cọc)", "Settled (No deposit refund)")}</span>
        )}
      </div>
    );
  }

  // Đơn đã nghiệm thu nhưng phát sinh nợ vượt cọc -> chờ khách đóng phạt
  if (moveOut.status === "checkout_pending") {
    const penaltyAmt = Number(moveOut.extraPenaltyAmount || 0);
    return (
      <div className={inline ? "" : "mt-3"}>
        <div className="inline-flex items-center gap-1.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
          <span className="material-symbols-outlined text-[16px] text-amber-600 dark:text-amber-400">receipt_long</span>
          <span>
            {tr("Đã nghiệm thu — Chờ khách hàng thanh toán hóa đơn phạt", "Inspected — Awaiting customer penalty payment")}
            {penaltyAmt > 0 ? <> (<span className="font-mono tabular-nums">{formatCurrency(penaltyAmt)}</span>)</> : ""}
          </span>
        </div>
      </div>
    );
  }

  // Đơn đã nghiệm thu hoàn tất từ trước
  if (moveOut.status === "completed") {
    const isCash = moveOut.refundMethod === "cash" || moveOut.payoutMethod === "cash";
    const refundAmt = Number(moveOut.refundAmount ?? moveOut.depositAmount ?? 0);
    const normalizedPayoutStatus = String(moveOut.payoutStatus || "").trim().toLowerCase();
    const isAlreadyPaid = Boolean(
      cashPaid || normalizedPayoutStatus === "completed" || moveOut.refundedAt
    );
    const isRejected = normalizedPayoutStatus === "rejected";

    if (refundAmt <= 0) {
      return (
        <div className={inline ? "" : "mt-3"}>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F4F5F8] dark:bg-[#18181B] border border-[#D4D7DF] dark:border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
            <span className="material-symbols-outlined text-[16px] text-zinc-400">task_alt</span>
            <span>{tr("Đã hoàn tất nghiệm thu (Không hoàn cọc)", "Inspection completed (No refund)")}</span>
          </span>
        </div>
      );
    }

    return (
      <div className={inline ? "" : "mt-3"}>
        {isCash ? (
          isAlreadyPaid ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <span className="material-symbols-outlined text-[16px] text-emerald-600 dark:text-emerald-400">payments</span>
              <span>
                {tr(
                  `Đã chi trả tiền mặt tại quầy${refundAmt > 0 ? ` (${formatCurrency(refundAmt)})` : ""}`,
                  `Cash paid at counter${refundAmt > 0 ? ` (${formatCurrency(refundAmt)})` : ""}`
                )}
              </span>
            </span>
          ) : (
            <button
              type="button"
              disabled={cashPaying}
              onClick={handleConfirmCash}
              className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#047857] hover:bg-[#065f46] px-4 text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">payments</span>
              <span>{cashPaying ? tr("Đang xử lý...", "Processing...") : tr("Xác nhận trả tiền mặt tại quầy", "Confirm counter cash payout")}</span>
            </button>
          )
        ) : isAlreadyPaid ? (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <span className="material-symbols-outlined text-[16px] text-emerald-600 dark:text-emerald-400">check_circle</span>
            <span>
              {tr(
                `Đã hoàn tất chuyển khoản hoàn cọc${refundAmt > 0 ? ` (${formatCurrency(refundAmt)})` : ""}`,
                `Bank refund completed${refundAmt > 0 ? ` (${formatCurrency(refundAmt)})` : ""}`
              )}
            </span>
          </span>
        ) : isRejected ? (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3 py-1.5 text-xs font-semibold text-rose-800 dark:text-rose-300">
            <span className="material-symbols-outlined text-[16px] text-rose-600 dark:text-rose-400">cancel</span>
            <span>{tr("Yêu cầu hoàn cọc đã bị Quản lý từ chối", "Refund request rejected by Manager")}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-900 px-3 py-1.5 text-xs font-semibold text-indigo-800 dark:text-indigo-300">
            <span className="material-symbols-outlined text-[16px] text-indigo-600 dark:text-indigo-400">schedule</span>
            <span>
              {tr(
                `Đang chờ Quản lý chuyển khoản hoàn cọc${refundAmt > 0 ? ` (${formatCurrency(refundAmt)})` : ""}`,
                `Awaiting Manager bank refund${refundAmt > 0 ? ` (${formatCurrency(refundAmt)})` : ""}`
              )}
            </span>
          </span>
        )}
        {cashError && (
          <p role="alert" className="mt-2 rounded-md border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-1.5 text-xs text-red-700 dark:text-red-300">
            {cashError}
          </p>
        )}
      </div>
    );
  }

  if (moveOut.status === "cancelled") return null;

  return (
    <div className={inline ? "space-y-2" : "mt-3 space-y-2"}>
      {isLockedByOther ? (
        <div className="rounded-md border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/35 p-2.5 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-1.5 font-bold mb-0.5">
            <span className="material-symbols-outlined text-[15px] text-amber-700 dark:text-amber-400">lock</span>
            <span>{tr("Đang kiểm tra bởi:", "Being inspected by:")} {lockInfo.userName}</span>
          </div>
          <p className="text-[11px] text-amber-800 dark:text-amber-300/90">
            {t("staff.already_claimed", tr("Đơn này đã được nhân viên khác nhận xử lý.", "This request has already been claimed by another staff member."))}
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleOpenModal}
          className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap bastion-chamfer-sm bg-[#18181B] hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 text-xs font-bold text-white transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">fact_check</span>
          <span>{lockInfo ? tr("Tiếp tục kiểm tra trả kho", "Continue move-out inspection") : tr("Kiểm tra & Nghiệm thu kho", "Inspect & Complete Move-out")}</span>
        </button>
      )}

      {modalOpen && (
        <InspectionFormModal
          inspection={{ ...moveOut, moveOutRequestId: moveOut.id, hasExistingInspection: false }}
          submitMode="moveout"
          isOpen={modalOpen}
          onClose={handleCloseModal}
          onSuccess={(data) => {
            try {
              localStorage.removeItem(lockKey);
            } catch {
              // Ignore
            }
            const resolvedDamage = Number(data.totalDamageCharges ?? data.damageCost ?? 0);
            const resolvedPenalty = Number(data.extraPenalty ?? data.penaltyAmount ?? 0);
            const resolvedRefund = Number(data.refundAmount ?? 0);
            setResult({
              inspectionId: data.inspectionId || data.id || "M-" + Date.now(),
              totalDamageCharges: resolvedDamage,
              refundAmount: resolvedRefund,
              extraPenalty: resolvedPenalty,
              unitStatus: data.unitStatus || (resolvedDamage > 0 ? "maintenance" : "cleaning"),
            });
            if (onCompleted) {
              onCompleted(moveOut.id, {
                status: resolvedPenalty > 0 ? "checkout_pending" : "completed",
                payoutStatus: resolvedPenalty > 0 ? "pending_customer_payment" : "pending_manager_transfer",
                refundAmount: resolvedRefund,
                extraPenaltyAmount: resolvedPenalty,
                refundId: data.refundId ?? moveOut.refundId,
              });
            }
          }}
        />
      )}
    </div>
  );
}
