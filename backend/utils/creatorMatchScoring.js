/**
 * Scores how well an influencer fits a campaign's requirements.
 * Subscribers and average views are weighted strongly; when the campaign sets
 * no minimum, we still rank by reach using a log scale so counts matter.
 */

const WEIGHTS = {
  category: 16,
  subscribers: 28,
  views: 28,
  platforms: 16,
  location: 12,
};

function norm(s) {
  return String(s || "")
    .toLowerCase()
    .trim();
}

function tokenOverlap(a, b) {
  const wa = norm(a)
    .split(/[\s,/&]+/)
    .filter((w) => w.length > 2);
  const wb = norm(b)
    .split(/[\s,/&]+/)
    .filter((w) => w.length > 2);
  if (!wa.length || !wb.length) return false;
  return wa.some((w) => wb.some((x) => x.includes(w) || w.includes(x)));
}

function scoreCategory(reqCategory, categories, bio) {
  const max = WEIGHTS.category;
  if (!reqCategory || !String(reqCategory).trim()) {
    return { key: "category", score: 0, max: 0, matched: true, detail: "Any category" };
  }
  const rc = norm(reqCategory);
  const list = Array.isArray(categories) ? categories : [];
  const cats = list.map(norm).filter(Boolean);
  const bioN = norm(bio || "");

  for (const c of cats) {
    if (!c) continue;
    if (c === rc || c.includes(rc) || rc.includes(c)) {
      return { key: "category", score: max, max, matched: true, detail: "Category match" };
    }
  }
  for (const c of cats) {
    if (tokenOverlap(rc, c)) {
      return {
        key: "category",
        score: Math.round(max * 0.72),
        max,
        matched: false,
        detail: "Close category fit",
      };
    }
  }
  if (bioN && (bioN.includes(rc) || rc.split(/\s+/).some((w) => w.length > 3 && bioN.includes(w)))) {
    return {
      key: "category",
      score: Math.round(max * 0.45),
      max,
      matched: false,
      detail: "Mentioned in bio",
    };
  }
  return { key: "category", score: 0, max, matched: false, detail: "Different focus" };
}

/**
 * Subscribers: if campaign sets a minimum → proportional score vs that bar.
 * If no minimum → score by log reach so higher counts rank better anyway.
 */
function scoreSubscribers(actual, minRequired) {
  const max = WEIGHTS.subscribers;
  const min = Number(minRequired) || 0;
  const act = Number(actual) || 0;

  if (min > 0) {
    const ratio = Math.min(act / min, 1.25);
    const score = Math.round(Math.min(ratio, 1) * max);
    return {
      key: "subscribers",
      score,
      max,
      matched: act >= min,
      detail:
        act >= min
          ? `Meets ${min.toLocaleString()}+ subscribers`
          : `${act.toLocaleString()} subs vs ${min.toLocaleString()} required`,
    };
  }

  if (act <= 0) {
    return {
      key: "subscribers",
      score: 0,
      max,
      matched: false,
      detail: "No subscriber / follower data",
    };
  }
  const score = Math.round(Math.min(Math.log10(act + 1) / 7, 1) * max);
  return {
    key: "subscribers",
    score,
    max,
    matched: act >= 100000,
    detail: `${act.toLocaleString()} reach (no min. set — ranked by size)`,
  };
}

/**
 * Average views: same pattern — strong weight vs campaign min, or log scale if open.
 */
function scoreViews(actual, minRequired) {
  const max = WEIGHTS.views;
  const min = Number(minRequired) || 0;
  const act = Number(actual) || 0;

  if (min > 0) {
    const ratio = Math.min(act / min, 1.25);
    const score = Math.round(Math.min(ratio, 1) * max);
    return {
      key: "views",
      score,
      max,
      matched: act >= min,
      detail:
        act >= min
          ? `Meets ${min.toLocaleString()}+ avg. views`
          : `${act.toLocaleString()} vs ${min.toLocaleString()} avg. views required`,
    };
  }

  if (act <= 0) {
    return {
      key: "views",
      score: 0,
      max,
      matched: false,
      detail: "No average view data",
    };
  }
  const score = Math.round(Math.min(Math.log10(act + 1) / 6, 1) * max);
  return {
    key: "views",
    score,
    max,
    matched: act >= 50000,
    detail: `${act.toLocaleString()} avg. views (no min. set — ranked by engagement)`,
  };
}

function scorePlatforms(required, creatorPlatforms) {
  const max = WEIGHTS.platforms;
  const req = Array.isArray(required) ? required.filter(Boolean) : [];
  if (!req.length) {
    return { key: "platforms", score: 0, max: 0, matched: true, detail: "Any platform" };
  }
  const cp = (creatorPlatforms || []).map((p) => norm(p));
  let met = 0;
  for (const p of req) {
    const pn = norm(p);
    if (cp.some((c) => c.includes(pn) || pn.includes(c) || c === pn)) met += 1;
  }
  const ratio = met / req.length;
  const score = Math.round(ratio * max);
  return {
    key: "platforms",
    score,
    max,
    matched: ratio >= 1,
    detail: `${met}/${req.length} required platforms`,
  };
}

function scoreLocation(reqLoc, creatorLoc) {
  const max = WEIGHTS.location;
  if (!reqLoc || !String(reqLoc).trim()) {
    return { key: "location", score: 0, max: 0, matched: true, detail: "Any location" };
  }
  const a = norm(reqLoc);
  const b = norm(creatorLoc);
  if (!b) {
    return { key: "location", score: 0, max, matched: false, detail: "Creator location not set" };
  }
  if (a === b || a.includes(b) || b.includes(a)) {
    return { key: "location", score: max, max, matched: true, detail: "Location match" };
  }
  if (tokenOverlap(a, b)) {
    return {
      key: "location",
      score: Math.round(max * 0.55),
      max,
      matched: false,
      detail: "Partial region overlap",
    };
  }
  return { key: "location", score: 0, max, matched: false, detail: "Different region" };
}

function scoreCreatorForCampaign(creator, requirements) {
  const parts = [
    scoreCategory(requirements.category, creator.categories, creator.description),
    scoreSubscribers(creator.effectiveSubscribers ?? creator.subscribers, requirements.minSubscribers),
    scoreViews(creator.avgViews, requirements.minAverageViews),
    scorePlatforms(requirements.platforms, creator.platforms),
    scoreLocation(requirements.location, creator.location),
  ];

  let earned = 0;
  let possible = 0;
  const breakdown = {};

  for (const p of parts) {
    if (p.max <= 0) continue;
    earned += p.score;
    possible += p.max;
    breakdown[p.key] = {
      score: p.score,
      max: p.max,
      matched: p.matched,
      detail: p.detail,
    };
  }

  const matchScore = possible > 0 ? Math.round((earned / possible) * 100) : 0;

  let matchTier = "stretch";
  if (matchScore >= 78) matchTier = "strong";
  else if (matchScore >= 52) matchTier = "good";

  return { matchScore, breakdown, matchTier, earned, possible };
}

function buildRequirementsFromCampaign(campaign) {
  const r = campaign.requirements || {};
  return {
    category: r.preferredCreatorCategory || "",
    minSubscribers: Number(r.minSubscribers) || 0,
    minAverageViews: Number(r.minViews) || 0,
    platforms: Array.isArray(campaign.platforms) ? campaign.platforms : [],
    location: r.locationTargeting || "",
  };
}

function buildCreatorPayload(user, influencer) {
  const platforms = [];
  if (influencer?.youtube && (influencer.youtube.subscriberCount != null || influencer.youtube.channelId)) {
    platforms.push("YouTube");
  }
  if (influencer?.instagram?.username) {
    platforms.push("Instagram");
  }

  const ytSubs = influencer?.youtube?.subscriberCount || 0;
  const igFollowers = influencer?.instagram?.followersCount || 0;
  const effectiveSubscribers = Math.max(ytSubs, igFollowers);

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    avatar: user.profilePictureUrl || user.profilePicture,
    subscribers: ytSubs,
    effectiveSubscribers,
    avgViews: influencer?.youtube?.averageViews || 0,
    platforms,
    categories: Array.isArray(influencer?.categories) ? influencer.categories : [],
    category: influencer?.categories?.[0] || "",
    location: influencer?.location || "",
    description: influencer?.bio || "",
    instagramFollowers: igFollowers,
  };
}

module.exports = {
  scoreCreatorForCampaign,
  buildRequirementsFromCampaign,
  buildCreatorPayload,
  WEIGHTS,
};
