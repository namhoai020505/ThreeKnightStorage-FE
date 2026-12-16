import { useEffect, useRef } from "react";
import { FileText, KeyRound, ShieldCheck, ScrollText, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

export const LEGAL_DOC_IDS = Object.freeze({
  TERMS: "terms",
  PRIVACY: "privacy",
  RENTAL_TERMS: "rental-terms",
  PIN_GUIDE: "pin-guide",
});

export const LEGAL_DOCS = {
  [LEGAL_DOC_IDS.TERMS]: {
    id: LEGAL_DOC_IDS.TERMS,
    icon: FileText,
    vi: {
      title: "Điều khoản dịch vụ",
      shortTitle: "Điều khoản dịch vụ",
      updated: "Cập nhật: 2026",
      intro:
        "Khi đăng ký tài khoản hoặc sử dụng hệ thống kho tự quản thông minh Three Knight, bạn đồng ý tuân thủ các điều khoản sử dụng dịch vụ dưới đây.",
      sections: [
        {
          heading: "1. Phạm vi dịch vụ & tài khoản",
          items: [
            "Three Knight cung cấp dịch vụ cho thuê ô kho tự quản số hóa, đặt chỗ trực tuyến, thanh toán VietQR và mở khóa ra vào 24/7 bằng mã PIN cá nhân.",
            "Khách hàng cam kết cung cấp thông tin chính xác (Họ tên, Số điện thoại, CCCD/CMND) để xác thực hợp đồng và làm thủ tục nhận kho (check-in).",
            "Khách hàng tự chịu trách nhiệm bảo mật thông tin đăng nhập và mã PIN truy cập ô kho của mình.",
          ],
        },
        {
          heading: "2. Hàng hóa cấm lưu trữ & Quy định tự quản sau bàn giao",
          items: [
            "Nghiêm cấm lưu trữ chất dễ cháy nổ, hóa chất độc hại, vũ khí, hàng quốc cấm hoặc hàng hóa vi phạm pháp luật Việt Nam.",
            "Không lưu trữ động vật sống, thực phẩm tươi sống dễ hư hỏng, hàng có mùi hôi hoặc gây ảnh hưởng đến các ô kho lân cận.",
            "Sau khi hoàn tất thủ tục bàn giao ô kho (handover), hệ thống Three Knight không quản lý, kiểm đếm hoặc xác minh danh mục đồ đạc bên trong; khách hàng toàn quyền và tự chịu trách nhiệm quản lý tài sản lưu trữ trong ô kho.",
          ],
        },
        {
          heading: "3. Thanh toán, tiền cọc, bàn giao & quá hạn",
          items: [
            "Tiền thuê kỳ đầu và tiền cọc bảo đảm được thanh toán trực tuyến qua VietQR trước khi hoàn tất đặt chỗ.",
            "Trước khi bàn giao ô kho, nhân viên cơ sở bắt buộc chụp ảnh hiện trạng ô kho làm căn cứ đối chiếu khi nhận lại kho.",
            "Hợp đồng quá hạn thanh toán có thể bị tạm khóa mã PIN truy cập cho đến khi khách hàng hoàn tất công nợ theo thông báo trên hệ thống.",
            "Tiền cọc sẽ được đối chiếu và hoàn trả sau khi hoàn tất quy trình trả kho & biên bản nghiệm thu hiện trạng ô kho (mọi ghi nhận hư hại khi trả kho phải đính kèm hình ảnh hiện trường làm bằng chứng).",
          ],
        },
        {
          heading: "4. Khiếu nại & hỗ trợ",
          items: [
            "Mọi yêu cầu hỗ trợ kỹ thuật, bảo trì hoặc khiếu nại sự cố được tiếp nhận trực tiếp qua mục Hỗ trợ (Support Tickets) hoặc Hotline 24/7 của Three Knight.",
            "Các yêu cầu bồi thường (nếu có) được thẩm định dựa trên chứng từ hợp lệ, biên bản kiểm tra thực tế và quy định hợp đồng thuê kho.",
          ],
        },
      ],
    },
    en: {
      title: "Terms of Service",
      shortTitle: "Terms of Service",
      updated: "Updated: 2026",
      intro:
        "By creating an account or using the Three Knight smart self-storage platform, you agree to comply with the following terms of service.",
      sections: [
        {
          heading: "1. Scope of Service & Account Verification",
          items: [
            "Three Knight provides digital self-storage unit rentals, online reservations, VietQR payment settlement, and 24/7 keyless PIN access.",
            "Customers must provide accurate identity details (Full Name, Phone Number, National ID/CCCD) for contract execution and on-site check-in.",
            "Customers are responsible for safeguarding their account credentials and personal unit access PIN.",
          ],
        },
        {
          heading: "2. Prohibited Items & Post-Handover Self-Custody",
          items: [
            "Flammable, explosive, hazardous chemicals, weapons, illegal substances, or any items prohibited under Vietnamese law are strictly forbidden.",
            "Live animals, perishable food, or odorous/leaking materials that may damage adjacent storage units are not permitted.",
            "Once the storage unit is handed over, Three Knight does not manage, track, or verify the contents placed inside; the customer retains sole custody and responsibility for all stored belongings.",
          ],
        },
        {
          heading: "3. Payments, Handover Photos, Deposit & Overdue Policy",
          items: [
            "Initial rent and security deposit are settled via VietQR to confirm the reservation.",
            "Before unit handover, facility staff must photograph the unit condition as a visual baseline for move-out comparison.",
            "Overdue rental agreements may have unit PIN access temporarily suspended until outstanding balances are settled.",
            "Security deposits are reconciled and refunded upon move-out inspection; any recorded damage upon return must be supported by photographic evidence.",
          ],
        },
        {
          heading: "4. Support & Claims",
          items: [
            "Maintenance, operational assistance, and incident claims can be submitted via Support Tickets or the 24/7 Hotline.",
            "Compensation claims are reviewed based on documented evidence, inspection records, and applicable rental agreement clauses.",
          ],
        },
      ],
    },
  },
  [LEGAL_DOC_IDS.PRIVACY]: {
    id: LEGAL_DOC_IDS.PRIVACY,
    icon: ShieldCheck,
    vi: {
      title: "Chính sách bảo mật",
      shortTitle: "Chính sách bảo mật",
      updated: "Cập nhật: 2026",
      intro:
        "Three Knight cam kết bảo vệ quyền riêng tư và dữ liệu cá nhân của khách hàng trong suốt quá trình đăng ký, thuê kho và vận hành ra vào.",
      sections: [
        {
          heading: "1. Dữ liệu chúng tôi thu thập",
          items: [
            "Thông tin tài khoản & định danh: Họ tên, email, số điện thoại, địa chỉ, số CCCD/CMND và thông tin liên hệ khẩn cấp.",
            "Thông tin giao dịch & hợp đồng: Lịch sử đặt chỗ, hóa đơn, giao dịch thanh toán VietQR, thông tin xuất hóa đơn VAT (nếu bạn cung cấp).",
            "Dữ liệu vận hành an ninh: Lịch sử cấp/mở mã PIN, ảnh biên bản bàn giao nhận kho và trả kho.",
          ],
        },
        {
          heading: "2. Mục đích sử dụng dữ liệu",
          items: [
            "Xác thực danh tính khi lập hợp đồng, check-in nhận kho và bảo vệ tài sản lưu trữ tại cơ sở.",
            "Gửi thông báo quan trọng về hợp đồng, lịch gia hạn, hóa đơn, mã PIN và cảnh báo an ninh.",
            "Hỗ trợ xử lý sự cố kỹ thuật, đối soát thanh toán và thực hiện nghĩa vụ pháp lý theo yêu cầu cơ quan chức năng.",
          ],
        },
        {
          heading: "3. Lưu trữ & bảo vệ thông tin",
          items: [
            "Dữ liệu truyền tải được mã hóa chuẩn TLS; quyền truy cập dữ liệu nội bộ được phân quyền nghiêm ngặt theo vai trò và ghi nhận nhật ký kiểm toán (Audit Log).",
            "Three Knight không bán hoặc chia sẻ thông tin cá nhân của khách hàng cho bên thứ ba vì mục đích quảng cáo.",
          ],
        },
        {
          heading: "4. Quyền của khách hàng",
          items: [
            "Bạn có thể xem và cập nhật thông tin cá nhân trực tiếp tại trang Hồ sơ cá nhân (/profile).",
            "Nếu có yêu cầu liên quan đến bảo mật tài khoản hoặc dữ liệu cá nhân, vui lòng liên hệ qua trang Hỗ trợ hoặc email namhoai020505@gmail.com.",
          ],
        },
      ],
    },
    en: {
      title: "Privacy Policy",
      shortTitle: "Privacy Policy",
      updated: "Updated: 2026",
      intro:
        "Three Knight is committed to protecting your privacy and personal data throughout registration, unit rental, and 24/7 facility access.",
      sections: [
        {
          heading: "1. Information We Collect",
          items: [
            "Account & identity details: Full name, email address, phone number, address, National ID (CCCD), and emergency contact.",
            "Contract & billing records: Reservations, agreements, invoices, VietQR payment confirmations, and optional VAT billing details.",
            "Facility security records: Access PIN logs and check-in/move-out handover inspection photos.",
          ],
        },
        {
          heading: "2. How We Use Your Data",
          items: [
            "Verify customer identity for contract execution, check-in handover, and on-site security.",
            "Deliver essential notifications regarding contracts, renewals, invoices, PIN access, and security alerts.",
            "Resolve support tickets, reconcile payments, and fulfill applicable legal obligations.",
          ],
        },
        {
          heading: "3. Data Protection & Access Control",
          items: [
            "All traffic is encrypted in transit via TLS; internal staff access is strictly role-based and tracked in system audit logs.",
            "Three Knight never sells or shares your personal information with third parties for marketing purposes.",
          ],
        },
        {
          heading: "4. Your Rights",
          items: [
            "You can review and update your profile details directly in your Profile page (/profile).",
            "For privacy or account security inquiries, contact our support team or email namhoai020505@gmail.com.",
          ],
        },
      ],
    },
  },
  [LEGAL_DOC_IDS.RENTAL_TERMS]: {
    id: LEGAL_DOC_IDS.RENTAL_TERMS,
    icon: ScrollText,
    vi: {
      title: "Điều khoản thuê kho",
      shortTitle: "Điều khoản thuê kho",
      updated: "Áp dụng cho hợp đồng thuê ô kho Three Knight",
      intro:
        "Vui lòng đọc kỹ các điều khoản thuê ô kho trước khi xác nhận đặt chỗ và thanh toán.",
      sections: [
        {
          heading: "1. Thời hạn thuê, tiền thuê & tiền cọc",
          items: [
            "Thời hạn thuê tối thiểu là 01 tháng; khách hàng có thể chọn kỳ hạn nhiều tháng hoặc gia hạn trực tuyến trước ngày hết hạn.",
            "Tiền cọc bảo đảm tương đương 01 tháng tiền thuê (theo chính sách hiện hành) và sẽ được hoàn trả sau khi nghiệm thu trả kho đúng quy định.",
          ],
        },
        {
          heading: "2. Quy định sử dụng, hàng hóa cấm & tự quản tài sản sau bàn giao",
          items: [
            "Ô kho chỉ dùng để lưu trữ đồ đạc, tài sản hợp pháp; không sử dụng làm nơi cư trú, kinh doanh trực tiếp hoặc sản xuất.",
            "Cấm tuyệt đối chất cháy nổ, hàng nguy hiểm, chất cấm, thực phẩm tươi sống dễ hỏng và động vật sống.",
            "Sau khi bàn giao ô kho (handover), hệ thống Three Knight không quản lý, kiểm đếm hay xác minh đồ đạc khách hàng cất giữ bên trong; khách hàng tự đóng gói, bảo quản và tự khóa cửa ô kho sau mỗi lần ra vào.",
          ],
        },
        {
          heading: "3. Gia hạn, quá hạn & chuyển kho",
          items: [
            "Hệ thống tự động nhắc trước khi hợp đồng đến hạn; nếu quá hạn thanh toán, mã PIN mở kho sẽ bị tạm khóa và có thể phát sinh phí quá hạn theo chính sách.",
            "Khách hàng có thể gửi yêu cầu chuyển đổi ô kho (cùng cơ sở hoặc khác cơ sở) trong giới hạn quy định của hợp đồng.",
          ],
        },
        {
          heading: "4. Ảnh hiện trạng bàn giao, trả kho & bằng chứng hư hại",
          items: [
            "Trước khi bàn giao ô kho cho khách hàng, nhân viên cơ sở bắt buộc chụp ảnh tình trạng ô kho trống làm căn cứ đối chiếu khi nhận lại kho.",
            "Khi trả kho, khách hàng cần dọn sạch toàn bộ đồ đạc, rác thải (tình trạng broom-swept) và đặt lịch nghiệm thu với nhân viên cơ sở.",
            "Nếu phát sinh hư hại hoặc cần vệ sinh khi trả kho, nhân viên sẽ đối chiếu với ảnh bàn giao ban đầu, lập biên bản và bắt buộc đính kèm hình ảnh hiện trường làm bằng chứng trước khi khấu trừ và tất toán tiền cọc.",
          ],
        },
      ],
    },
    en: {
      title: "Storage Rental Terms",
      shortTitle: "Rental Terms",
      updated: "Applicable to Three Knight storage agreements",
      intro:
        "Please review the storage unit rental terms carefully before confirming your reservation and payment.",
      sections: [
        {
          heading: "1. Rental Term, Rent & Security Deposit",
          items: [
            "Minimum rental term is 1 month; you may select multi-month plans or renew online prior to expiry.",
            "A refundable security deposit (typically 1 month's rent under active policy) is reconciled upon move-out inspection.",
          ],
        },
        {
          heading: "2. Proper Use, Prohibited Goods & Post-Handover Self-Custody",
          items: [
            "Storage units are for lawful personal or business storage only — residential occupancy or on-site commercial operations are prohibited.",
            "Flammable/explosive items, hazardous materials, illegal goods, perishables, and live animals are strictly prohibited.",
            "Once handed over, Three Knight does not manage, inventory, or verify items placed inside the unit; customers are solely responsible for packaging, safeguarding, and securing the unit door after every visit.",
          ],
        },
        {
          heading: "3. Renewal, Overdue & Unit Transfers",
          items: [
            "Automated reminders are sent prior to expiry; overdue balances trigger temporary PIN suspension and applicable late fees.",
            "Unit transfers (same-facility or cross-facility) can be requested within active policy transfer limits.",
          ],
        },
        {
          heading: "4. Handover Baseline Photos, Move-Out & Damage Evidence",
          items: [
            "Prior to unit handover, facility staff must photograph the unit condition as a visual baseline for return comparison.",
            "Units must be completely emptied and left broom-swept prior to staff handover inspection.",
            "If damage or cleaning issues are found upon move-out, staff compare against the pre-handover baseline photos and must attach on-site photo evidence to the inspection report before deposit settlement.",
          ],
        },
      ],
    },
  },
  [LEGAL_DOC_IDS.PIN_GUIDE]: {
    id: LEGAL_DOC_IDS.PIN_GUIDE,
    icon: KeyRound,
    vi: {
      title: "Hướng dẫn nhận kho & mở khóa bằng mã PIN",
      shortTitle: "Hướng dẫn nhận kho & PIN",
      updated: "Quy trình nhận kho số hóa 24/7",
      intro:
        "Hệ thống Three Knight sử dụng quy trình nhận kho xác thực QR/CCCD và cấp mã PIN cá nhân giúp bạn chủ động ra vào 24/7.",
      sections: [
        {
          heading: "Bước 1: Thanh toán đặt chỗ qua VietQR",
          items: [
            "Sau khi bấm Xác nhận thuê kho, hệ thống tạo mã VietQR thanh toán tức thì. Khi giao dịch thành công, hợp đồng và mã QR nhận kho được kích hoạt.",
          ],
        },
        {
          heading: "Bước 2: Check-in nhận kho tại cơ sở",
          items: [
            "Đến cơ sở đúng ngày nhận kho dự kiến (trong khung giờ có nhân viên trực), xuất trình mã QR đặt chỗ và CCCD để nhân viên đối chiếu & lập biên bản bàn giao hiện trạng ô kho.",
          ],
        },
        {
          heading: "Bước 3: Nhận & sử dụng mã PIN mở khóa 24/7",
          items: [
            "Ngay sau khi check-in hoàn tất, mã PIN cá nhân của bạn sẽ hiển thị tại mục Mã PIN mở kho (/access-control).",
            "Nhập mã PIN tại bàn phím khóa điện tử cửa cổng và ô kho để ra vào 24/7. Không chia sẻ mã PIN cho người không có thẩm quyền.",
          ],
        },
        {
          heading: "Bước 4: Lưu ý an toàn & hỗ trợ khẩn cấp",
          items: [
            "Luôn kiểm tra cửa kho đã chốt kín trước khi rời đi. Nếu quên mã PIN hoặc khóa gặp sự cố, vui lòng mở mục Mã PIN mở kho hoặc gọi Hotline 24/7: 0789 472 868.",
          ],
        },
      ],
    },
    en: {
      title: "Check-in & Keyless PIN Access Guide",
      shortTitle: "Check-in & PIN Guide",
      updated: "24/7 Digital Keyless Access Process",
      intro:
        "Three Knight combines verified QR/ID check-in with personal PIN access so you can enter your storage unit 24/7.",
      sections: [
        {
          heading: "Step 1: Instant VietQR Reservation Payment",
          items: [
            "After confirming your booking, settle via VietQR. Once confirmed, your rental agreement and check-in QR pass are activated automatically.",
          ],
        },
        {
          heading: "Step 2: On-Site Check-In Handover",
          items: [
            "Visit the facility on your scheduled move-in date during staffed hours, present your reservation QR and National ID (CCCD), and complete the unit handover check with staff.",
          ],
        },
        {
          heading: "Step 3: Retrieve & Use Your 24/7 Personal PIN",
          items: [
            "Immediately after check-in, your personal PIN appears under PIN Code (/access-control).",
            "Enter your PIN at the facility gate and unit smart keypad for 24/7 entry. Keep your PIN strictly confidential.",
          ],
        },
        {
          heading: "Step 4: Security & 24/7 Assistance",
          items: [
            "Always verify your unit latch is fully closed before leaving. For PIN issues or urgent lock assistance, open PIN Code or call our 24/7 Hotline: 0789 472 868.",
          ],
        },
      ],
    },
  },
};

export function LegalPolicyContent({ activeDocId, onSelectDoc, docIds = [LEGAL_DOC_IDS.TERMS, LEGAL_DOC_IDS.PRIVACY] }) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const resolvedId = LEGAL_DOCS[activeDocId] ? activeDocId : docIds[0] || LEGAL_DOC_IDS.TERMS;
  const doc = LEGAL_DOCS[resolvedId];
  const copy = isVi ? doc.vi : doc.en;
  const Icon = doc.icon;

  return (
    <div className="space-y-4">
      {docIds.length > 1 && (
        <div
          role="tablist"
          aria-label={isVi ? "Danh mục điều khoản" : "Policy documents"}
          className="flex flex-wrap gap-1.5 border-b border-zinc-200 pb-3 dark:border-zinc-800"
        >
          {docIds.map((id) => {
            const item = LEGAL_DOCS[id];
            if (!item) return null;
            const ItemIcon = item.icon;
            const itemCopy = isVi ? item.vi : item.en;
            const selected = id === resolvedId;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onSelectDoc?.(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  selected
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                    : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                <ItemIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{itemCopy.shortTitle}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-blue-600 dark:border-zinc-800 dark:bg-zinc-800/80 dark:text-blue-400">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="text-base font-extrabold tracking-tight text-zinc-950 dark:text-white">
            {copy.title}
          </h3>
          <p className="mt-0.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">{copy.updated}</p>
        </div>
      </div>

      <p className="rounded-xl border border-zinc-200/80 bg-zinc-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/50 dark:text-zinc-300">
        {copy.intro}
      </p>

      <div className="space-y-3.5">
        {copy.sections.map((section) => (
          <div key={section.heading} className="space-y-1.5">
            <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{section.heading}</h4>
            <ul className="space-y-1.5 pl-4 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300 list-disc">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LegalPolicyModal({
  open,
  activeDocId,
  docIds = [LEGAL_DOC_IDS.TERMS, LEGAL_DOC_IDS.PRIVACY],
  onSelectDoc,
  onClose,
}) {
  const { lang } = useLanguage();
  const isVi = lang === "vi";
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={isVi ? "Điều khoản và chính sách Three Knight" : "Three Knight Terms & Policies"}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="flex max-h-[85dvh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-[#D4D7DF] bg-white shadow-[0_24px_60px_rgba(9,9,11,0.28)] dark:border-zinc-800 dark:bg-[#121216]">
        <div className="flex items-center justify-between border-b border-zinc-800 bg-[#18181B] px-5 py-3.5 text-white">
          <span className="font-display text-xs font-bold uppercase tracking-wider text-zinc-200">
            Three Knight · {isVi ? "Pháp lý & Hướng dẫn" : "Legal & Guide"}
          </span>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={isVi ? "Đóng" : "Close"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-700 bg-[#09090B] text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          <LegalPolicyContent
            activeDocId={activeDocId}
            docIds={docIds}
            onSelectDoc={onSelectDoc}
          />
        </div>

        <div className="flex items-center justify-end border-t border-[#D4D7DF] bg-[#F4F5F8] px-5 py-3 dark:border-zinc-800 dark:bg-[#18181B]">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center justify-center bastion-chamfer-sm bg-[#18181B] px-5 text-xs font-bold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#2563EB] dark:text-white dark:hover:bg-[#3B82F6] cursor-pointer"
          >
            {isVi ? "Đã hiểu & Đóng" : "Got it & Close"}
          </button>
        </div>
      </div>
    </div>
  );
}
