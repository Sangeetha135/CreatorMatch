import api from "../utils/axiosConfig";

/**
 * Brand: preview PDF before submitting create-campaign form.
 */
export async function fetchDraftContractPreview({
  title,
  description,
  budget,
  brandSignatureName,
}) {
  const { data } = await api.post(
    "/api/campaigns/preview-contract",
    { title, description, budget, brandSignatureName },
    { responseType: "blob" }
  );
  return data;
}

/**
 * Brand or creator: preview PDF for an existing campaign.
 * @param {string} campaignId
 * @param {{ invitationId?: string, influencerId?: string }} query
 */
export async function fetchCampaignContractPreview(campaignId, query = {}) {
  const params = new URLSearchParams();
  if (query.invitationId) params.set("invitationId", query.invitationId);
  if (query.influencerId) params.set("influencerId", query.influencerId);
  const qs = params.toString();
  const { data } = await api.get(
    `/api/campaigns/${campaignId}/contract-preview${qs ? `?${qs}` : ""}`,
    { responseType: "blob" }
  );
  return data;
}
