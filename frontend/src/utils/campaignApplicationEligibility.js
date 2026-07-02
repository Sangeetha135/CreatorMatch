/**
 * Campaigns that are still allowed to receive creator applications (aligned with backend apply route).
 * Excludes draft/pending, completed, cancelled, and other closed states.
 */
export const CAMPAIGN_STATUSES_OPEN_FOR_APPLICATIONS = [
  "active",
  "upcoming",
  "payment",
];

export function isCampaignOpenForApplications(campaign) {
  if (!campaign?.status) return false;
  return CAMPAIGN_STATUSES_OPEN_FOR_APPLICATIONS.includes(campaign.status);
}
