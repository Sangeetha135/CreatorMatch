import api from "./api";

/**
 * Ranked creators for a campaign — scores and breakdown are computed on the server.
 * @param {string} campaignId
 * @returns {Promise<{ requirements: object, creators: array }>}
 */
export const getCreatorSuggestionsForCampaign = async (campaignId) => {
  const { data } = await api.get(`/api/creators/match/${campaignId}`);
  return data;
};

/** @deprecated Use getCreatorSuggestionsForCampaign — kept for any stray imports */
export const getCreatorSuggestions = async (campaignIdOrLegacy) => {
  if (typeof campaignIdOrLegacy === "string") {
    const data = await getCreatorSuggestionsForCampaign(campaignIdOrLegacy);
    return data.creators;
  }
  throw new Error("getCreatorSuggestions now requires a campaignId string.");
};
