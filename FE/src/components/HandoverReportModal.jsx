import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "../context/LanguageContext";
import { collectUniqueMediaUrls, resolveMediaUrl } from "../utils/mediaUrl";

const safeLink = (value) => resolveMediaUrl(value);

export default function HandoverReportModal({ record, loading, error, onClose }) {
  const { lang, formatDate, formatCurrency, translateStatus } = useLanguage();
  const text = (vi, en) => lang === "vi" ? vi : en;
  const missing = text("Chưa ghi nhận", "Not recorded");
  const titleId = useId();
  const panel = useRef(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector("button")?.focus();
    const handleKey = (event) => {
      if (event.key === "Escape") close.current();
      if (event.key !== "Tab") return;
      const elements = [...panel.current.querySelectorAll('button:not(:disabled), a[href], [tabindex="0"]')];
      const first = elements[0], last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", handleKey);
      previous?.focus?.();
    };
  }, []);

  const date = (value, withTime = false) => value && !Number.isNaN(new Date(value).getTime())
    ? formatDate(value, withTime ? { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" } : { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" }) : missing;
  const measure = (value, suffix) => value === null || value === undefined ? missing
    : `${new Intl.NumberFormat(lang === "vi" ? "vi-VN" : "en-US").format(value)} ${suffix}`;
  const condition = (value) => ({
    good: text("Tốt", "Good"), clean: text("Sạch sẽ", "Clean"), normal: text("Bình thường", "Normal"),
    fair: text("Trung bình", "Fair"), poor: text("Kém", "Poor"), damaged: text("Hư hỏng", "Damaged"),
    passed: text("Đạt", "Passed"), failed: text("Không đạt", "Failed"),
    completed: text("Đã hoàn tất", "Completed"), pending: text("Chờ kiểm tra", "Pending"),
  }[value] || (value ? translateStatus(value) : missing));
  const type = (value) => ({
    check_in: text("Bàn giao nhận kho", "Move-in handover"), check_out: text("Bàn giao trả kho", "Move-out handover"),
    transfer_in: text("Bàn giao kho chuyển đến", "Transfer-in handover"), transfer_out: text("Bàn giao kho chuyển đi", "Transfer-out handover"),
  }[value] || (value ? translateStatus(value) : missing));
  const inspection = record?.inspection;
  const items = inspection?.items || [];
  const conditionPhotos = collectUniqueMediaUrls(
    inspection?.conditionPhotoUrls,
    items.map((item) => item?.photoUrl)
  );
  const sectionTitle = (number, title) => <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-extrabold tracking-tight text-zinc-950 dark:text-white"><span className="flex h-6 w-6 items-center justify-center rounded-sm border border-[#D4D7DF] bg-[#F4F5F8] font-mono text-[11px] font-bold text-zinc-700 tabular-nums dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-300">{number}</span>{title}</h3>;
  const fields = (rows) => <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">{rows.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-[11px] text-zinc-500 dark:text-zinc-400">{label}</dt><dd className="mt-1 break-words text-xs font-semibold leading-relaxed text-zinc-900 dark:text-zinc-100">{value || missing}</dd></div>)}</dl>;
  const signature = (name, time, reference, label) => <div className="rounded-md border border-[#D4D7DF] bg-white p-4 dark:border-zinc-800 dark:bg-[#18181B]">
    <h4 className="text-xs font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{label}</h4>
    <p className="mt-3 text-sm font-bold text-zinc-950 dark:text-white">{name || missing}</p>
    <p className="mt-2 font-mono text-xs text-zinc-600 tabular-nums dark:text-zinc-400">{text("Thời điểm xác nhận", "Acknowledged at")}: {date(time, true)}</p>
    <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">{reference ? text("Có tham chiếu chữ ký được lưu trong hồ sơ.", "A signature reference is stored in the record.") : text("Chưa có tệp / tham chiếu chữ ký trong hồ sơ.", "No signature file or reference is stored.")}</p>
    {reference && (safeLink(reference) ? <a href={safeLink(reference)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] underline">{text("Xem chữ ký", "View signature")}</a> : <p className="mt-2 break-all font-mono text-[11px] text-zinc-500 dark:text-zinc-400">{reference}</p>)}
  </div>;

  return createPortal(
    <div id="handover-report-overlay" role="dialog" aria-modal="true" aria-labelledby={titleId} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-6">
      <style>{`@media print { @page { size: A4; margin: 15mm; } body > :not(#handover-report-overlay) { display:none !important; } #handover-report-overlay { display:block !important; position:static !important; padding:0 !important; background:white !important; backdrop-filter:none !important; } #handover-report-panel { max-height:none !important; max-width:none !important; overflow:visible !important; border:0 !important; box-shadow:none !important; background:white !important; color:#09090b !important; } .handover-screen-only { display:none !important; } #handover-report-panel section, #handover-report-panel tr { break-inside:avoid; } #handover-report-panel thead { display:table-header-group; } }`}</style>
      <div ref={panel} id="handover-report-panel" className="max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-lg border border-[#D4D7DF] bg-white text-zinc-950 shadow-2xl dark:border-zinc-800 dark:bg-[#121216] dark:text-zinc-100">
        <div className="handover-screen-only sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#E4E6EC] bg-white px-5 py-3 dark:border-zinc-800 dark:bg-[#121216]">
          <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">{text("Hồ sơ bàn giao ô kho", "Storage handover record")}</span>
          <div className="flex gap-2">
            {record && !loading && !error && <button type="button" onClick={() => window.print()} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#D4D7DF] bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:border-[#18181B] hover:bg-[#F4F5F8] dark:border-zinc-700 dark:bg-[#18181B] dark:text-zinc-200 cursor-pointer"><span aria-hidden="true" className="material-symbols-outlined text-base">print</span>{text("In biên bản", "Print report")}</button>}
            <button type="button" id="btn-close-handover-top" aria-label={text("Đóng biên bản", "Close report")} onClick={onClose} className="inline-flex h-9 w-9 items-center justify-center rounded-md text-zinc-500 hover:bg-[#F4F5F8] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100 cursor-pointer"><span aria-hidden="true" className="material-symbols-outlined text-xl">close</span></button>
          </div>
        </div>
        <div className="p-5 sm:p-8">
          <header className="border-b-2 border-[#18181B] dark:border-zinc-700 pb-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="font-display text-xs font-extrabold tracking-wider text-zinc-600 dark:text-zinc-400">THREE KNIGHT</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{text("Số biên bản", "Record No")}: <strong className="font-mono text-zinc-950 tabular-nums dark:text-white">{record?.handoverId ? `#${record.handoverId}` : missing}</strong></p>
            </div>
            <h2 id={titleId} className="mt-4 font-display text-xl font-black tracking-tight sm:text-2xl text-zinc-950 dark:text-white">{text("BIÊN BẢN BÀN GIAO Ô KHO", "STORAGE UNIT HANDOVER REPORT")}</h2>
            {record && <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{type(record.handoverType)} <span className="mx-2 text-zinc-300 dark:text-zinc-700">|</span>{text("Lập lúc", "Created")}: <span className="font-mono tabular-nums">{date(record.createdAt, true)}</span></p>}
          </header>
          {loading ? <p role="status" className="py-12 text-center text-sm text-zinc-500 dark:text-zinc-400">{text("Đang tải hồ sơ bàn giao…", "Loading handover record…")}</p>
            : error || !record ? <div role="alert" className="mt-6 rounded-md border border-amber-200 bg-amber-50 p-5 text-sm leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-200"><p className="font-display font-extrabold">{text("Chưa thể hiển thị biên bản bàn giao", "Handover report unavailable")}</p><p className="mt-2">{error || text("Chưa có biên bản được ghi nhận. Nhân viên cơ sở sẽ lập biên bản sau khi kiểm tra và bàn giao thực tế.", "No handover record is available. Facility staff will prepare it after inspection and handover.")}</p></div>
              : <div className="mt-6 space-y-6">
                <section>{sectionTitle("01", text("Thông tin các bên bàn giao", "Handover parties"))}<div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-md border border-[#D4D7DF] p-4 dark:border-zinc-800 dark:bg-[#18181B]"><p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{text("Đại diện cơ sở", "Facility representative")}</p>{fields([[text("Cơ sở", "Facility"), record.facilityName], [text("Nhân viên phụ trách", "Responsible staff"), record.handledByName], [text("Mã nhân viên", "Employee code"), record.staffEmployeeCode], [text("Địa chỉ cơ sở", "Facility address"), [record.facilityAddress, record.facilityCity].filter(Boolean).join(", ")]])}</div>
                  <div className="rounded-md border border-[#D4D7DF] p-4 dark:border-zinc-800 dark:bg-[#18181B]"><p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">{text("Khách hàng", "Customer")}</p>{fields([[text("Họ và tên", "Full name"), record.customerName], [text("Số điện thoại", "Phone"), record.customerPhone], ["Email", record.customerEmail], [text("Số hợp đồng", "Agreement No"), record.agreementNo]])}</div>
                </div></section>
                <section>{sectionTitle("02", text("Ô kho và thời hạn thuê", "Unit and rental term"))}<div className="rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-4 dark:border-zinc-800 dark:bg-[#18181B]">{fields([[text("Mã ô kho", "Unit code"), record.unitCode], [text("Loại kho", "Unit type"), record.unitTypeName], [text("Khu vực / Tầng", "Zone / Floor"), [record.zoneLabel, record.floorLabel].filter(Boolean).join(" · ")], [text("Diện tích / Thể tích", "Area / Volume"), `${measure(record.areaM2, "m²")} / ${measure(record.volumeM3, "m³")}`], [text("Kích thước (rộng × dài × cao)", "Dimensions (W × L × H)"), record.dimensions], [text("Thời hạn hợp đồng", "Rental term"), `${date(record.rentalStartDate)} → ${date(record.rentalEndDate)}`]])}</div></section>
                <section>{sectionTitle("03", text("Kiểm tra hiện trạng và hạng mục bàn giao", "Condition inspection and checklist"))}
                  {fields([[text("Mã phiếu kiểm tra", "Inspection No"), inspection?.inspectionId ? `#${inspection.inspectionId}` : null], [text("Thời điểm kiểm tra", "Inspected at"), date(inspection?.inspectedAt, true)], [text("Trạng thái kiểm tra", "Inspection status"), condition(inspection?.status)], [text("Đánh giá tổng thể", "Overall condition"), condition(inspection?.overallCondition)]])}
                  <p className="mt-4 whitespace-pre-wrap rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3 text-xs leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-300">{inspection?.summary || text("Chưa ghi nhận nhận xét tổng thể.", "No inspection summary recorded.")}</p>
                  {conditionPhotos.length > 0 && (
                    <div className="mt-4 rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-3.5 dark:border-zinc-800 dark:bg-[#18181B]">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 mb-2.5">
                        {text(`Ảnh chụp hiện trạng ô kho trước bàn giao (${conditionPhotos.length} ảnh đối chiếu)`, `Pre-handover unit condition photos (${conditionPhotos.length} baseline photo(s))`)}
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                        {conditionPhotos.map((rawUrl, idx) => {
                          const href = safeLink(rawUrl);
                          if (!href) return null;
                          return (
                            <a
                              key={rawUrl}
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group block overflow-hidden rounded-md border border-[#D4D7DF] bg-white dark:border-zinc-700 dark:bg-[#121216] hover:border-[#2563EB] transition"
                            >
                              <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                                <img
                                  src={href}
                                  alt={text(`Ảnh hiện trạng bàn giao #${idx + 1}`, `Handover condition photo #${idx + 1}`)}
                                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                />
                              </div>
                              <p className="px-2 py-1 text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 truncate">
                                {text(`Ảnh bàn giao #${idx + 1}`, `Baseline #${idx + 1}`)}
                              </p>
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {items.length ? <div className="mt-4 overflow-x-auto rounded-md border border-[#D4D7DF] dark:border-zinc-800"><table className="w-full min-w-[540px] text-left text-xs"><thead className="bg-[#F4F5F8] text-[11px] text-zinc-500 dark:bg-[#18181B] dark:text-zinc-400"><tr>{["#", text("Hạng mục", "Item"), text("Hiện trạng", "Condition"), text("Ghi chú / Minh chứng", "Notes / Evidence"), text("Chi phí ghi nhận", "Recorded charge")].map(title => <th key={title} className="p-3 font-bold">{title}</th>)}</tr></thead><tbody>{items.map((item, index) => <tr key={item.itemId || index} className="border-t border-[#E4E6EC] dark:border-zinc-800 align-top"><td className="p-3 font-mono text-zinc-400 tabular-nums">{index + 1}</td><td className="p-3 font-semibold text-zinc-950 dark:text-zinc-100">{item.itemName || missing}</td><td className="p-3">{condition(item.condition)}</td><td className="p-3"><p className="whitespace-pre-wrap">{item.notes || missing}</p>{safeLink(item.photoUrl) && <a href={safeLink(item.photoUrl)} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-semibold text-[#2563EB] dark:text-[#60A5FA] underline">{text("Xem ảnh minh chứng", "View evidence photo")}</a>}</td><td className="p-3 text-right font-mono tabular-nums">{item.chargeAmount == null ? missing : formatCurrency(item.chargeAmount)}</td></tr>)}</tbody></table></div>
                    : <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-200">{text("Hồ sơ chưa có danh sách kiểm tra chi tiết. Chưa đủ thông tin để xác nhận từng hạng mục cửa, khóa, tường, sàn, trần, vệ sinh và thiết bị.", "No detailed checklist is recorded. Doors, locks, walls, floor, ceiling, cleanliness and equipment cannot be individually confirmed.")}</p>}
                </section>
                <section>{sectionTitle("04", text("Ghi chú bàn giao & Quy định tự quản tài sản", "Handover notes & Post-handover self-custody"))}
                  <p className="whitespace-pre-wrap rounded-md border border-[#D4D7DF] bg-[#F4F5F8] p-4 text-xs leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-[#18181B] dark:text-zinc-300">{record.handoverNotes || text("Chưa ghi nhận ghi chú bàn giao hoặc tồn tại cần xử lý.", "No handover notes or outstanding issues recorded.")}</p>
                  <div className="mt-3 rounded-md border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs leading-relaxed text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/30 dark:text-indigo-200">
                    <p className="font-bold text-indigo-900 dark:text-indigo-200">
                      {text("Điều khoản tự quản tài sản sau bàn giao:", "Post-Handover Self-Custody Notice:")}
                    </p>
                    <p className="mt-1">
                      {text(
                        "Kể từ thời điểm hoàn tất bàn giao ô kho, hệ thống Three Knight không quản lý, kiểm đếm hoặc xác minh danh mục tài sản khách hàng cất giữ bên trong. Ảnh hiện trạng chụp trước khi bàn giao là căn cứ đối chiếu khi nhận lại kho; nếu phát sinh hư hại lúc trả kho, nhân viên sẽ lập biên bản kèm hình ảnh hiện trường làm bằng chứng.",
                        "Once handover is completed, Three Knight does not track, manage, or verify customer belongings placed inside the unit. The pre-handover condition photos serve as the baseline for move-out comparison; any damage recorded upon return must be backed by photographic evidence."
                      )}
                    </p>
                  </div>
                </section>
                <section>{sectionTitle("05", text("Xác nhận của các bên", "Party acknowledgements"))}<div className="grid gap-4 sm:grid-cols-2">{signature(record.handledByName, record.staffSignedAt, record.staffSignatureRef, text("Đại diện cơ sở", "Facility representative"))}{signature(record.customerName, record.customerSignedAt, record.customerSignatureRef, text("Khách hàng", "Customer"))}</div></section>
                <p className="border-t border-[#E4E6EC] dark:border-zinc-800 pt-4 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">{text("Bản hiển thị phản ánh dữ liệu hiện có trong hồ sơ. Mục “Chưa ghi nhận” không đồng nghĩa đã kiểm tra đạt hoặc đã ký xác nhận. Thời gian hiển thị theo giờ Việt Nam (UTC+7).", "This view reflects the stored record. “Not recorded” does not mean inspected, passed or signed. Times are shown in Vietnam time (UTC+7).")}</p>
              </div>}
        </div>
        <div className="handover-screen-only flex justify-end border-t border-[#E4E6EC] dark:border-zinc-800 px-5 py-4"><button type="button" id="close-handover-modal" onClick={onClose} className="min-h-[40px] bastion-chamfer-sm bg-[#18181B] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#2563EB] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] transition cursor-pointer">{text("Đóng biên bản", "Close report")}</button></div>
      </div>
    </div>, document.body
  );
}
