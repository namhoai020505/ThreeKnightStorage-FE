import apiClient from "./apiClient";

const staffQrService = {
  /**
   * STT 7: Quét QR nhận diện: Check-in, Transfer Out/In, Move Out, Ra vào
   * POST /api/staff/qr/verify
   * @param {{ qrCode: string }} payload
   */
  async verify(payload) {
    const body = typeof payload === "string" ? { qrCode: payload } : payload;
    const response = await apiClient.post("/staff/qr/verify", body);
    if (response?.success !== true) {
      throw new Error(response?.message || response?.errors?.join(", ") || "Unable to verify QR code.");
    }
    return response.data;
  },

  async getTransferHandovers(facilityId) {
    const params = facilityId ? { facilityId } : undefined;
    const response = await apiClient.get("/staff/transfer-handovers", { params });
    if (response?.success !== true) {
      throw new Error(response?.message || "Unable to load cross-facility transfer handovers.");
    }
    return Array.isArray(response.data) ? response.data : [];
  },

  /**
   * STT 8: Xác nhận hành động QR (kích hoạt kho, dọn kho, nhận kho chuyển, trả kho)
   * POST /api/staff/qr/confirm-action
   */
  async confirmAction({
    actionType,
    reservationId,
    agreementId,
    transferRequestId,
    moveOutId,
    unitId,
    notes,
    hasDamage = false,
    damageCost = null,
    photoUrls = null,
  }) {
    const toNullableId = (val) => {
      const num = Number(val);
      return Number.isFinite(num) && num > 0 ? num : null;
    };

    const body = {
      actionType: actionType || "",
      reservationId: toNullableId(reservationId),
      agreementId: toNullableId(agreementId),
      transferRequestId: toNullableId(transferRequestId),
      moveOutId: toNullableId(moveOutId),
      unitId: toNullableId(unitId),
      notes: notes?.trim() || "",
      hasDamage: Boolean(hasDamage),
      damageCost: hasDamage && damageCost !== "" && damageCost != null ? Number(damageCost) : null,
      photoUrls: Array.isArray(photoUrls) && photoUrls.length > 0 ? photoUrls : null,
    };
    const response = await apiClient.post("/staff/qr/confirm-action", body);
    if (response?.success !== true) {
      throw new Error(response?.message || response?.errors?.join(", ") || "Unable to confirm QR action.");
    }
    return response.data;
  },
};

export default staffQrService;
