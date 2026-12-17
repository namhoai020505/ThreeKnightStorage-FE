import apiClient from "./apiClient";

export default {
  /**
   * Báo cáo kết quả xử lý ticket
   * POST /api/staff/tickets/{id}/report
   * @param {string|number} id
   * @param {{ result: 'Resolved' | 'Severe_Need_Relocation', note: string, evidenceUrls?: string[] }} payload
   */
  async reportTicket(id, { result, note, evidenceUrls = [] }) {
    const isSevere = String(result).toLowerCase().includes("severe");
    const notes = note?.trim() || "";
    const photos = Array.isArray(evidenceUrls) ? evidenceUrls : evidenceUrls ? [evidenceUrls] : [];
    const payload = {
      reportNotes: notes,
      note: notes,
      assessmentLevel: isSevere ? "severe_need_relocation" : "resolved",
      result: isSevere ? "Severe_Need_Relocation" : "Resolved",
      evidenceImageUrls: photos,
      evidenceUrls: photos,
    };
    try {
      const response = await apiClient.post(`/staff/tickets/${encodeURIComponent(id)}/report`, payload);
      if (response?.success === true) return response.data;
    } catch (err) {
      if (err.status !== 404) throw err;
    }
    const response = await apiClient.post(`/staff/support-tickets/${encodeURIComponent(id)}/report`, payload);
    if (response?.success !== true) {
      throw new Error(response?.message || response?.errors?.join(", ") || "Unable to submit ticket report.");
    }
    return response.data;
  },
  /**
   * Complete / resolve ticket
   * STT 6: PUT /api/staff/tickets/{id}/complete
   */
  async completeTicket(id, payload = {}) {
    const body = {
      resolution: payload.resolution?.trim() || "Work completed",
    };
    try {
      const response = await apiClient.put(`/staff/tickets/${encodeURIComponent(id)}/complete`, body);
      if (response?.success === true) return response.data;
    } catch (err) {
      if (err.status !== 404) throw err;
    }
    // Fallback to legacy support-tickets resolve
    const response = await apiClient.put(`/staff/support-tickets/${encodeURIComponent(id)}/resolve`, body);
    if (response?.success !== true) {
      throw new Error(response?.message || response?.errors?.join(", ") || "Unable to complete this ticket.");
    }
    return response.data;
  },

  async resolveTicket(id, payload = {}) {
    return this.completeTicket(id, payload);
  },

  /**
   * Lấy danh sách biểu phí sự cố đang có hiệu lực hôm nay (lost_key_fee, damage_fee, maintenance_fee)
   * GET /api/staff/fee-rules
   */
  async getEffectiveFeeRules(facilityId) {
    const params = facilityId ? { facilityId } : undefined;
    const response = await apiClient.get("/staff/fee-rules", { params });
    if (response?.success !== true) {
      return [];
    }
    return Array.isArray(response.data) ? response.data : [];
  },

  /**
   * Propose incident/damage charge
   * STT 5: POST /api/staff/tickets/{id}/propose-charge
   */
  async proposeCharge(id, { amount, reason, description, photoUrl, chargeType, feeRuleId }) {
    const payload = {
      amount: Number(amount),
      reason: reason?.trim() || description?.trim() || "Incident fee",
      description: description?.trim() || "",
      photoUrl: photoUrl?.trim() || undefined,
      chargeType: chargeType || undefined,
      feeRuleId: feeRuleId ? Number(feeRuleId) : undefined,
    };
    try {
      const response = await apiClient.post(`/staff/tickets/${encodeURIComponent(id)}/propose-charge`, payload);
      if (response?.success === true) return response.data;
    } catch (err) {
      if (err.status !== 404) throw err;
    }
    const response = await apiClient.post(`/staff/support-tickets/${encodeURIComponent(id)}/propose-charge`, payload);
    if (response?.success !== true) {
      throw new Error(response?.message || response?.errors?.join(", ") || "Unable to propose this charge.");
    }
    if (!response.data || response.data.id == null) throw new Error("The server did not return the proposed charge.");
    return response.data;
  },

  /**
   * Send ticket message
   * POST /api/staff/tickets/{id}/messages
   */
  async sendMessage(id, { body, isInternal }) {
    const response = await apiClient.post(`/staff/tickets/${encodeURIComponent(id)}/messages`, {
      body,
      isInternal,
    });
    if (response?.success !== true) {
      throw new Error(response?.message || response?.errors?.join(", ") || "Unable to send this message.");
    }
    if (!response.data || response.data.id == null) throw new Error("The server did not return the sent message.");
    return response.data;
  },

  /**
   * Get ticket messages history
   * GET /api/staff/tickets/{id}/messages
   */
  async getMessages(id) {
    if (!id) return [];
    try {
      const response = await apiClient.get(`/staff/tickets/${encodeURIComponent(id)}/messages`);
      if (response?.success === true && Array.isArray(response.data)) return response.data;
    } catch {
      // ignore
    }
    return [];
  },

  /**
   * Staff accepts / claims assignment
   * STT 4: PUT /api/staff/tickets/{id}/assign
   */
  async assignTicket(id) {
    try {
      const response = await apiClient.put(`/staff/tickets/${encodeURIComponent(id)}/assign`);
      if (response?.success === true) return response.data;
    } catch (err) {
      if (err.status !== 404) throw err;
    }
    const response = await apiClient.put(`/staff/support-tickets/${encodeURIComponent(id)}/assign`);
    if (response?.success !== true) {
      throw new Error(response?.message || response?.errors?.join(", ") || "Unable to assign this ticket.");
    }
    return response.data;
  },

  /**
   * Get tickets list
   * STT 3: GET /api/staff/tickets?facilityId=&category=&status=&onlyAssignedToMe=
   */
  async getTickets({ facilityId, category, status, onlyAssignedToMe } = {}) {
    const params = {};
    if (facilityId != null && facilityId !== "") params.facilityId = facilityId;
    if (category?.trim()) params.category = category.trim();
    if (status?.trim()) params.status = status.trim();
    if (onlyAssignedToMe != null && onlyAssignedToMe !== "") params.onlyAssignedToMe = onlyAssignedToMe;

    try {
      const response = await apiClient.get("/staff/tickets", { params });
      if (response?.success === true) {
        const data = response.data;
        if (Array.isArray(data)) return data;
        if (Array.isArray(data?.items)) return data.items;
        return [];
      }
    } catch (err) {
      if (err.status !== 404) throw err;
    }

    // Fallback to /staff/support-tickets if backend has not migrated route yet
    const response = await apiClient.get("/staff/support-tickets", { params });
    if (response?.success !== true) {
      throw new Error(response?.message || response?.errors?.join(", ") || "Unable to load support tickets.");
    }
    if (response.data == null) return [];
    if (Array.isArray(response.data)) return response.data;
    if (Array.isArray(response.data?.items)) return response.data.items;
    return [];
  },
};
