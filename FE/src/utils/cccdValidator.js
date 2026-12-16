// Quy tắc Nghị định 137/2015/NĐ-CP & Thông tư 07/2016/TT-BCA: [XXX][Y][ZZ][NNNNNN]
// Đồng bộ 100% với BE (VietnamCccdConstants.cs & VietnamCccdValidator.cs)

export const VIETNAM_CCCD_PROVINCE_CODES = Object.freeze({
  "001": "Hà Nội",
  "002": "Hà Giang",
  "004": "Cao Bằng",
  "006": "Bắc Kạn",
  "008": "Tuyên Quang",
  "010": "Lào Cai",
  "011": "Điện Biên",
  "012": "Lai Châu",
  "014": "Sơn La",
  "015": "Yên Bái",
  "017": "Hòa Bình",
  "019": "Thái Nguyên",
  "020": "Lạng Sơn",
  "022": "Quảng Ninh",
  "024": "Bắc Giang",
  "025": "Phú Thọ",
  "026": "Vĩnh Phúc",
  "027": "Bắc Ninh",
  "030": "Hải Dương",
  "031": "Hải Phòng",
  "033": "Hưng Yên",
  "034": "Thái Bình",
  "035": "Hà Nam",
  "036": "Nam Định",
  "037": "Ninh Bình",
  "038": "Thanh Hóa",
  "040": "Nghệ An",
  "042": "Hà Tĩnh",
  "044": "Quảng Bình",
  "045": "Quảng Trị",
  "046": "Thừa Thiên Huế",
  "048": "Đà Nẵng",
  "049": "Quảng Nam",
  "051": "Quảng Ngãi",
  "052": "Bình Định",
  "054": "Phú Yên",
  "056": "Khánh Hòa",
  "058": "Ninh Thuận",
  "060": "Bình Thuận",
  "062": "Kon Tum",
  "064": "Gia Lai",
  "066": "Đắk Lắk",
  "067": "Đắk Nông",
  "068": "Lâm Đồng",
  "070": "Bình Phước",
  "072": "Tây Ninh",
  "074": "Bình Dương",
  "075": "Đồng Nai",
  "077": "Bà Rịa - Vũng Tàu",
  "079": "TP. Hồ Chí Minh",
  "080": "Long An",
  "082": "Tiền Giang",
  "083": "Bến Tre",
  "084": "Trà Vinh",
  "086": "Vĩnh Long",
  "087": "Đồng Tháp",
  "089": "An Giang",
  "091": "Kiên Giang",
  "092": "Cần Thơ",
  "093": "Hậu Giang",
  "094": "Sóc Trăng",
  "095": "Bạc Liêu",
  "096": "Cà Mau",
});

/**
 * Kiểm tra xem giá trị identityNumber có phải dạng đã bị BE mask (VD: ********8901) hay không.
 * BE mask identityNumber trong AuthUserDto (/login, /google-login, /verify-otp, /me) và trả đủ 12 số ở /v1/profile.
 */
export function isMaskedIdentityNumber(rawValue) {
  const val = String(rawValue || "").trim();
  if (!val) return false;
  return /^\*{4,}\d{2,6}$/.test(val);
}

/**
 * Kiểm tra tài khoản đã có CCCD đăng ký hợp lệ hay chưa (chấp nhận cả CCCD 12 số đầy đủ lẫn CCCD đã mask từ BE AuthUserDto).
 */
export function hasRegisteredIdentityNumber(rawValue) {
  const val = String(rawValue || "").trim();
  if (!val) return false;
  return isMaskedIdentityNumber(val) || validateVietnamCccd(val).valid;
}

/**
 * Kiểm tra định dạng CCCD 12 chữ số Việt Nam theo chuẩn Nghị định 137/2015/NĐ-CP & Thông tư 07/2016/TT-BCA.
 * @param {string} rawCccd
 * @param {{ isVi?: boolean, expectedGender?: "male"|"female", expectedBirthYear?: number }} [options]
 * @returns {{ valid: boolean, message: string, provinceCode?: string, provinceName?: string, gender?: "male"|"female", birthYear?: number }}
 */
export function validateVietnamCccd(rawCccd, options = {}) {
  const { isVi = true, expectedGender, expectedBirthYear } = options;
  const cccd = String(rawCccd || "").trim();

  if (!cccd) {
    return {
      valid: false,
      message: isVi
        ? "Vui lòng nhập số CCCD (gồm đúng 12 chữ số)."
        : "Please enter your 12-digit Citizen ID (CCCD).",
    };
  }

  if (!/^\d{12}$/.test(cccd)) {
    return {
      valid: false,
      message: isVi
        ? "Số CCCD phải gồm đúng 12 chữ số (0–9)."
        : "Citizen ID (CCCD) must be exactly 12 digits (0–9).",
    };
  }

  const provinceCode = cccd.slice(0, 3);
  const provinceName = VIETNAM_CCCD_PROVINCE_CODES[provinceCode];
  if (!provinceName) {
    return {
      valid: false,
      message: isVi
        ? `Mã tỉnh/thành phố '${provinceCode}' (3 số đầu) không thuộc 63 tỉnh/thành Việt Nam hợp lệ.`
        : `Province code '${provinceCode}' (first 3 digits) is not a valid Vietnam province code.`,
    };
  }

  const yDigit = Number(cccd[3]);
  const zz = Number(cccd.slice(4, 6));
  const centuryOffset = Math.floor(yDigit / 2);
  const birthYear = 1900 + centuryOffset * 100 + zz;
  const gender = yDigit % 2 === 0 ? "male" : "female";
  const currentYear = new Date().getFullYear();

  if (birthYear < 1900 || birthYear > currentYear) {
    return {
      valid: false,
      message: isVi
        ? `Mã thế kỷ/giới tính và năm sinh (vị trí 4–6, suy ra năm ${birthYear}) không hợp lệ.`
        : `Century/gender and birth year digits (derived year ${birthYear}) are invalid.`,
    };
  }

  if (expectedGender && expectedGender !== gender) {
    return {
      valid: false,
      message: isVi
        ? "Chữ số thứ 4 của CCCD không khớp giới tính (Nam số chẵn, Nữ số lẻ)."
        : "The 4th digit of CCCD does not match the selected gender.",
    };
  }

  if (expectedBirthYear && expectedBirthYear !== birthYear) {
    return {
      valid: false,
      message: isVi
        ? `Năm sinh trên CCCD (${birthYear}) không khớp năm sinh đã nhập (${expectedBirthYear}).`
        : `Birth year in CCCD (${birthYear}) does not match entered year (${expectedBirthYear}).`,
    };
  }

  const randomSuffix = cccd.slice(6, 12);
  if (randomSuffix === "000000") {
    return {
      valid: false,
      message: isVi
        ? "6 chữ số cuối của CCCD không được là 000000."
        : "The last 6 digits of CCCD cannot be 000000.",
    };
  }

  return {
    valid: true,
    message: "",
    provinceCode,
    provinceName,
    gender,
    birthYear,
  };
}
