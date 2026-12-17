import axios from "axios";
import apiClient from "../../api/apiClient";
import appConfig from "../../config/appConfig";
import STORAGE_KEYS from "../../constants/storageKeys";
import { enc, unwrap, unwrapRequired } from "./apiResponse";

function cleanParams(params = {}) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== "" && value != null)
  );
}

function parseFilenameFromDisposition(disposition, fallbackName) {
  if (!disposition) return fallbackName;
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const simpleMatch = /filename="?([^";]+)"?/i.exec(disposition);
  return simpleMatch?.[1]?.trim() || fallbackName;
}

export const operationsApi = {
  // 1. System Dashboard Overview
  async getDashboardOverview() {
    const res = await apiClient.get("/v1/operations/dashboard/overview");
    return unwrapRequired(res, "Failed to load operations dashboard overview.");
  },

  // 2. System-Wide Facilities Management
  async getFacilities(params = {}) {
    const res = await apiClient.get("/v1/operations/facilities", {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Failed to load facilities.");
  },

  async getFacilityDetail(id) {
    const res = await apiClient.get(`/v1/operations/facilities/${enc(id)}`);
    return unwrapRequired(res, "Failed to load facility detail.");
  },

  async createFacility(body) {
    const res = await apiClient.post("/v1/operations/facilities", body);
    return unwrapRequired(res, "Failed to create facility.");
  },

  async updateFacility(id, body) {
    const res = await apiClient.put(`/v1/operations/facilities/${enc(id)}`, body);
    return unwrapRequired(res, "Failed to update facility.");
  },

  async updateFacilityStatus(id, body) {
    const payload = { status: body?.status };
    if (body?.reason && String(body.reason).trim()) {
      payload.reason = String(body.reason).trim();
    }
    const res = await apiClient.put(`/v1/operations/facilities/${enc(id)}/status`, payload);
    return unwrapRequired(res, "Failed to update facility status.");
  },

  // 3. General Rental Policies & Dynamic Transfer Limits
  async getPolicies(params = {}) {
    const res = await apiClient.get("/v1/operations/policies", {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Failed to load rental policies.");
  },

  async createPolicy(body) {
    const res = await apiClient.post("/v1/operations/policies", body);
    return unwrapRequired(res, "Failed to publish policy version.");
  },

  async getTransferLimits(effectiveOn) {
    const res = await apiClient.get("/v1/operations/policies/transfer-limits", {
      params: cleanParams({ effectiveOn }),
    });
    return unwrapRequired(res, "Failed to load transfer limits policy.");
  },

  async upsertTransferLimits(body) {
    const res = await apiClient.put("/v1/operations/policies/transfer-limits", body);
    return unwrapRequired(res, "Failed to update transfer limits policy.");
  },

  // 4. Facility Rates (Direct CRUD by Business Operations Manager) & Rate Change Approvals
  async getRates(params = {}) {
    const res = await apiClient.get("/v1/operations/pricing/rates", {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Failed to load facility rates.");
  },

  async upsertRate(body) {
    const res = await apiClient.put("/v1/operations/pricing/rates", body);
    return unwrapRequired(res, "Failed to save facility rate.");
  },

  async bulkSyncRates(body) {
    const res = await apiClient.post("/v1/operations/pricing/rates/bulk-sync", body);
    return unwrap(res, "Failed to bulk sync facility rates.") ?? [];
  },

  async getRateChangeRequests(params = {}) {
    const res = await apiClient.get("/v1/operations/pricing/rate-change-requests", {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Failed to load rate change requests.");
  },

  async createRateChangeRequest(body) {
    const res = await apiClient.post("/v1/operations/pricing/rate-change-requests", body);
    return unwrapRequired(res, "Failed to submit rate change request.");
  },

  async approveRateChangeRequest(id, body = {}) {
    const res = await apiClient.post(
      `/v1/operations/pricing/rate-change-requests/${enc(id)}/approve`,
      body
    );
    return unwrapRequired(res, "Failed to approve rate change request.");
  },

  async rejectRateChangeRequest(id, body) {
    const res = await apiClient.post(
      `/v1/operations/pricing/rate-change-requests/${enc(id)}/reject`,
      body
    );
    return unwrapRequired(res, "Failed to reject rate change request.");
  },

  async cancelRateChangeRequest(id, body = {}) {
    const res = await apiClient.post(
      `/v1/operations/pricing/rate-change-requests/${enc(id)}/cancel`,
      body
    );
    return unwrapRequired(res, "Failed to cancel rate change request.");
  },

  // 5. System Fees, Transfer Processing Fee & Old-Unit Cleaning Fees
  async getFees(params = {}) {
    const res = await apiClient.get("/v1/operations/pricing/fees", {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Failed to load fee rules.");
  },

  async upsertFee(body) {
    const res = await apiClient.put("/v1/operations/pricing/fees", body);
    return unwrapRequired(res, "Failed to save fee rule.");
  },

  async getTransferFeeOverview(effectiveOn) {
    const res = await apiClient.get("/v1/operations/pricing/transfer-fees", {
      params: cleanParams({ effectiveOn }),
    });
    return unwrapRequired(res, "Failed to load transfer fee configuration.");
  },

  async upsertTransferProcessingFee(body) {
    const res = await apiClient.put("/v1/operations/pricing/transfer-processing-fee", body);
    return unwrapRequired(res, "Failed to update transfer processing fee.");
  },

  async upsertCleaningFee(body) {
    const res = await apiClient.put("/v1/operations/pricing/cleaning-fees", body);
    return unwrapRequired(res, "Failed to update old-unit cleaning fee.");
  },

  // 6. Promotions & Fee Waivers
  async getPromotions(params = {}) {
    const res = await apiClient.get("/v1/operations/promotions", {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Failed to load promotions.");
  },

  async createPromotion(body) {
    const res = await apiClient.post("/v1/operations/promotions", body);
    return unwrapRequired(res, "Failed to create promotion.");
  },

  async updatePromotionStatus(id, body) {
    const res = await apiClient.put(`/v1/operations/promotions/${enc(id)}/status`, body);
    return unwrapRequired(res, "Failed to update promotion status.");
  },

  // 7. System-Wide Reports & CSV Export
  async getSystemReport(params = {}) {
    const res = await apiClient.get("/v1/operations/reports/system", {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Failed to load system report.");
  },

  async exportSystemReportCsv(params = {}) {
    const token =
      sessionStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) ||
      localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);

    const response = await axios.get(`${appConfig.api.baseUrl}/v1/operations/reports/system/export`, {
      params: cleanParams(params),
      responseType: "blob",
      timeout: appConfig.api.timeoutMs,
      withCredentials: true,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    const fallbackName = `system-report-${new Date().toISOString().slice(0, 10)}.csv`;
    const fileName = parseFilenameFromDisposition(
      response.headers?.["content-disposition"],
      fallbackName
    );
    const blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { fileName, size: blob.size };
  },

  // 8. Shared Peak Access Hours Analytics & Shift Scheduling
  async getPeakAccessHours(params = {}) {
    const res = await apiClient.get("/v1/operations/analytics/peak-access-hours", {
      params: cleanParams(params),
    });
    return unwrapRequired(res, "Failed to load peak access hours analytics.");
  },

  async getFacilityShifts(facilityId) {
    const res = await apiClient.get(`/v1/operations/facilities/${enc(facilityId)}/shifts`);
    return unwrap(res, "Failed to load facility shifts.") ?? [];
  },

  async createFacilityShift(facilityId, body) {
    const res = await apiClient.post(`/v1/operations/facilities/${enc(facilityId)}/shifts`, body);
    return unwrapRequired(res, "Failed to create facility shift.");
  },

  async getShiftRoster(facilityId, params = {}) {
    const res = await apiClient.get(`/v1/operations/facilities/${enc(facilityId)}/shift-roster`, {
      params: cleanParams(params),
    });
    return unwrap(res, "Failed to load shift roster.") ?? [];
  },

  async assignShift(facilityId, body) {
    const res = await apiClient.post(`/v1/operations/facilities/${enc(facilityId)}/shift-assignments`, body);
    return unwrapRequired(res, "Failed to assign shift.");
  },

  async deleteShiftAssignment(facilityId, shiftId, employeeId) {
    const res = await apiClient.delete(
      `/v1/operations/facilities/${enc(facilityId)}/shift-assignments/${enc(shiftId)}/${enc(employeeId)}`
    );
    return unwrap(res, "Failed to delete shift assignment.");
  },

  async batchSaveShiftAssignments(facilityId, body) {
    const res = await apiClient.post(
      `/v1/operations/facilities/${enc(facilityId)}/shift-assignments/batch-save`,
      body
    );
    return unwrapRequired(res, "Failed to batch save shift assignments.");
  },

  async getFacilityStaff(facilityId) {
    const res = await apiClient.get(`/v1/operations/facilities/${enc(facilityId)}/staff`);
    return unwrap(res, "Failed to load facility staff.") ?? [];
  },
};

export default operationsApi;
