/**
 * Sync campaign status from dates and payment state.
 * - Past end date → completed (campaign window closed).
 * - Before end date → completed only when there are no pending invitations and every
 *   accepted creator has been paid (UPI receipt on campaign.payments or succeeded Razorpay Payment).
 * - Before start date → upcoming; between start and end → active when not completed.
 * @param {Object} campaign - Mongoose campaign document
 * @param {Object} [options] - { save: true } to persist changes
 * @returns {Object} campaign (possibly updated and saved)
 */
const Invitation = require("../models/Invitation");
const Payment = require("../models/Payment");

/**
 * Accepted applications: no pending apps; each accepted influencer must be marked paid.
 */
async function applicationsAndPaymentsComplete(campaign) {
  const apps = campaign.applications || [];
  const pending = apps.filter((a) => a.status === "pending").length;
  if (pending > 0) return false;

  const accepted = apps.filter((a) => a.status === "accepted");
  if (accepted.length === 0) return false;

  for (const app of accepted) {
    const infId = app.influencer?._id || app.influencer;
    const paid = await isCreatorPaidForCampaign(campaign, infId);
    if (!paid) return false;
  }
  return true;
}

/**
 * True when all invitations are resolved (no pending) and each accepted creator is paid.
 * Pending invites → false.
 * No invitations → use application pipeline (creators who applied instead of being invited).
 * All invited creators rejected (accepted list empty, pending 0) → true.
 */
async function invitesAndPaymentsComplete(campaign) {
  if (!campaign?._id) return false;

  const invitations = await Invitation.find({ campaign: campaign._id });
  const pending = invitations.filter((i) => i.status === "pending").length;
  if (pending > 0) return false;

  if (invitations.length === 0) {
    return applicationsAndPaymentsComplete(campaign);
  }

  const accepted = invitations.filter((i) => i.status === "accepted");
  if (accepted.length === 0) {
    return true;
  }

  for (const inv of accepted) {
    const paid = await isCreatorPaidForCampaign(campaign, inv.influencer);
    if (!paid) return false;
  }
  return true;
}

async function isCreatorPaidForCampaign(campaign, influencerId) {
  const id = influencerId?.toString ? influencerId.toString() : String(influencerId);
  const rows = campaign.payments || [];
  const entry = rows.find((p) => p.creatorId && p.creatorId.toString() === id);
  if (entry && (entry.isPaid || entry.verifiedByOCR)) return true;

  const razorpay = await Payment.findOne({
    campaign: campaign._id,
    influencer: influencerId,
    status: "succeeded",
  })
    .select("_id")
    .lean();
  return !!razorpay;
}

async function syncCampaignStatus(campaign, options = { save: true }) {
  if (!campaign || !campaign._id) return campaign;
  if (campaign.status === "cancelled") return campaign;

  const now = new Date();
  const MS_PER_DAY = 1000 * 60 * 60 * 24;

  // Strip time so comparisons are date-only (avoids UTC vs local timezone mismatch)
  const todayOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const _sd = new Date(campaign.startDate);
  const _ed = new Date(campaign.endDate);
  const startDate = new Date(_sd.getFullYear(), _sd.getMonth(), _sd.getDate());
  const endDate = new Date(_ed.getFullYear(), _ed.getMonth(), _ed.getDate());

  let changed = false;

  if (todayOnly > endDate) {
    if (campaign.status !== "completed") {
      campaign.status = "completed";
      if (!campaign.progress) campaign.progress = {};
      campaign.progress.payment = {
        status: "completed",
        completedAt: campaign.progress?.payment?.completedAt || now,
      };
      campaign.progress.completion = {
        status: "completed",
        completedAt: campaign.progress?.completion?.completedAt || new Date(),
      };
      changed = true;
    }
    if (changed && options.save && typeof campaign.save === "function") {
      await campaign.save();
    }
    return campaign;
  }

  if (campaign.status === "completed") {
    // Brand marked the workflow complete in the UI — do not undo that on list fetch.
    if (campaign.progress?.completion?.status === "completed") {
      if (changed && options.save && typeof campaign.save === "function") {
        await campaign.save();
      }
      return campaign;
    }
    const shouldStayComplete = await invitesAndPaymentsComplete(campaign);
    if (!shouldStayComplete) {
      campaign.status =
        campaign.progress?.content?.status === "completed" ? "payment" : "active";
      if (!campaign.progress) campaign.progress = {};
      campaign.progress.completion = {
        status: "pending",
        completedAt: null,
      };
      campaign.progress.payment = {
        status: "active",
        completedAt: null,
      };
      changed = true;
    }
    if (changed && options.save && typeof campaign.save === "function") {
      await campaign.save();
    }
    return campaign;
  }

  const workComplete = await invitesAndPaymentsComplete(campaign);
  if (workComplete) {
    campaign.status = "completed";
    if (!campaign.progress) campaign.progress = {};
    campaign.progress.payment = {
      status: "completed",
      completedAt: campaign.progress?.payment?.completedAt || now,
    };
    campaign.progress.completion = {
      status: "completed",
      completedAt: campaign.progress?.completion?.completedAt || now,
    };
    changed = true;
  } else {
    const status = campaign.status;
    if (todayOnly < startDate) {
      if (status === "pending" || status === "active") {
        campaign.status = "upcoming";
        changed = true;
      }
    } else {
      if (status === "pending" || status === "upcoming") {
        campaign.status = "active";
        changed = true;
      }
    }
  }

  if (changed && options.save && typeof campaign.save === "function") {
    await campaign.save();
  }
  return campaign;
}

/**
 * Sync status for all campaigns that are not already completed/cancelled.
 * Use on startup or cron so past-end-date campaigns get marked completed.
 */
async function syncAllCampaignsStatus(CampaignModel) {
  const campaigns = await CampaignModel.find({
    status: { $nin: ["completed", "cancelled"] },
  });
  let updated = 0;
  for (const campaign of campaigns) {
    const before = campaign.status;
    await syncCampaignStatus(campaign, { save: true });
    if (campaign.status !== before) updated++;
  }
  return { processed: campaigns.length, updated };
}

module.exports = {
  syncCampaignStatus,
  syncAllCampaignsStatus,
  invitesAndPaymentsComplete,
};
