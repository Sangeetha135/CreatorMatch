/**
 * Count content rows for one creator on this campaign (all statuses).
 */
export function countContentByCreatorForCampaign(contentList, creatorId) {
  const id = String(creatorId);
  const rows = (contentList || []).filter(
    (c) => String(c.creator?._id ?? c.creator) === id
  );
  return {
    approved: rows.filter((x) => x.status === "approved").length,
    submitted: rows.filter((x) => x.status === "submitted").length,
    rejected: rows.filter((x) => x.status === "rejected").length,
    draft: rows.filter((x) => x.status === "draft").length,
    total: rows.length,
  };
}

/**
 * For each creator, keep the most recently created content row (handles resubmissions).
 */
export function latestContentByCreator(contentList) {
  const map = {};
  if (!Array.isArray(contentList)) return map;
  for (const c of contentList) {
    const creator = c.creator;
    const creatorId =
      creator && creator._id != null
        ? String(creator._id)
        : creator != null
          ? String(creator)
          : null;
    if (!creatorId) continue;
    const prev = map[creatorId];
    if (
      !prev ||
      new Date(c.createdAt || c.updatedAt || 0) >
        new Date(prev.createdAt || prev.updatedAt || 0)
    ) {
      map[creatorId] = c;
    }
  }
  return map;
}
