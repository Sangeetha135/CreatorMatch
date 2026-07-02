/**
 * Raw API statistics sum invitations + applications and double-count the same person.
 * Use getUniqueCreatorPipelineStats(campaign) for brand UI totals.
 */
export function getCombinedPipelineStats(statistics) {
  if (!statistics) {
    return { total: 0, accepted: 0, pending: 0, rejected: 0 };
  }
  return {
    total:
      (statistics.totalInvitations || 0) +
      (statistics.totalApplications || 0),
    accepted:
      (statistics.acceptedInvitations || 0) +
      (statistics.acceptedApplications || 0),
    pending:
      (statistics.pendingInvitations || 0) +
      (statistics.pendingApplications || 0),
    rejected:
      (statistics.rejectedInvitations || 0) +
      (statistics.rejectedApplications || 0),
  };
}

function influencerIdFromRef(ref) {
  if (!ref) return null;
  const id = ref._id ?? ref;
  return id != null ? String(id) : null;
}

/**
 * One row per unique influencer across invitations and applications.
 * Precedence: accepted > pending > rejected (so invite+app for same person counts once).
 */
export function getUniqueCreatorPipelineStats(campaign) {
  if (!campaign) {
    return { total: 0, accepted: 0, pending: 0, rejected: 0 };
  }

  const rank = { rejected: 1, pending: 2, accepted: 3 };

  const merge = (map, id, status) => {
    if (!id) return;
    const prev = map.get(id);
    if (!prev || rank[status] > rank[prev]) map.set(id, status);
  };

  const byId = new Map();

  (campaign.invitations?.pending || []).forEach((inv) => {
    merge(byId, influencerIdFromRef(inv.influencer), "pending");
  });
  (campaign.invitations?.accepted || []).forEach((inv) => {
    merge(byId, influencerIdFromRef(inv.influencer), "accepted");
  });
  (campaign.invitations?.rejected || []).forEach((inv) => {
    merge(byId, influencerIdFromRef(inv.influencer), "rejected");
  });

  (campaign.applications || []).forEach((app) => {
    const st = app.status;
    if (st === "pending") merge(byId, influencerIdFromRef(app.influencer), "pending");
    else if (st === "accepted")
      merge(byId, influencerIdFromRef(app.influencer), "accepted");
    else if (st === "rejected")
      merge(byId, influencerIdFromRef(app.influencer), "rejected");
  });

  let accepted = 0;
  let pending = 0;
  let rejected = 0;
  for (const st of byId.values()) {
    if (st === "accepted") accepted++;
    else if (st === "pending") pending++;
    else if (st === "rejected") rejected++;
  }

  return {
    total: byId.size,
    accepted,
    pending,
    rejected,
  };
}
