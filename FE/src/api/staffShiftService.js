import apiClient from "./apiClient";

const staffShiftService = {
  async getMyShifts(params = {}) {
    const res = await apiClient.get("/staff/shifts", { params });
    const items = res?.data ?? res ?? [];
    return Array.isArray(items) ? items : [];
  },

  async checkIn(shiftId) {
    const res = await apiClient.post(`/staff/shifts/${encodeURIComponent(shiftId)}/check-in`);
    return res?.data ?? res ?? null;
  },

  async checkOut(shiftId) {
    const res = await apiClient.post(`/staff/shifts/${encodeURIComponent(shiftId)}/check-out`);
    return res?.data ?? res ?? null;
  },

  // Group 5: 1-1 Staff Shift Swap
  async getSwapCandidates(requesterShiftId, { sameDayOnly = true } = {}) {
    const res = await apiClient.get("/staff/shift-swaps/candidates", {
      params: {
        requesterShiftId: Number(requesterShiftId),
        sameDayOnly: Boolean(sameDayOnly),
      },
    });
    const items = res?.data ?? res ?? [];
    return Array.isArray(items) ? items : [];
  },

  async getShiftSwaps({ facilityId, status } = {}) {
    const params = {};
    if (facilityId != null && facilityId !== "") params.facilityId = facilityId;
    if (status) params.status = status;
    const res = await apiClient.get("/staff/shift-swaps", { params });
    const items = res?.data ?? res ?? [];
    return Array.isArray(items) ? items : [];
  },

  /** @param {{ requesterShiftId: number, targetShiftId: number, targetEmployeeId: number, reason: string }} payload */
  async createShiftSwap(payload) {
    const res = await apiClient.post("/staff/shift-swaps", payload);
    return res?.data ?? res ?? null;
  },

  /** @param {{ accept: boolean, note?: string }} payload */
  async respondShiftSwap(swapRequestId, payload) {
    const res = await apiClient.post(
      `/staff/shift-swaps/${encodeURIComponent(swapRequestId)}/respond`,
      payload
    );
    return res?.data ?? res ?? null;
  },

  async cancelShiftSwap(swapRequestId) {
    const res = await apiClient.post(
      `/staff/shift-swaps/${encodeURIComponent(swapRequestId)}/cancel`
    );
    return res?.data ?? res ?? null;
  },
};

export default staffShiftService;
