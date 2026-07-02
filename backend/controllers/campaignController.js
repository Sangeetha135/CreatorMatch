const Campaign = require("../models/Campaign");
const Invitation = require("../models/Invitation");
const Notification = require("../models/Notification");
const Content = require("../models/Content");
const asyncHandler = require("express-async-handler");
const Influencer = require("../models/Influencer");
const Brand = require("../models/Brand");
const User = require("../models/User");
const mongoose = require("mongoose");
const Razorpay = require("razorpay");
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});
const Payment = require("../models/Payment");
const Tesseract = require("tesseract.js");
const fs = require("fs");
const path = require("path");
const QRCode = require("qrcode");

/** True if this influencer has been marked paid for the campaign (receipt / OCR or Razorpay succeeded). */
async function getInfluencerPaymentCompletedForCampaign(campaign, userId) {
  if (!campaign?._id || !userId) return false;
  const payments = campaign.payments || [];
  const entry = payments.find(
    (p) => p.creatorId && p.creatorId.toString() === userId.toString()
  );
  if (entry && (entry.isPaid || entry.verifiedByOCR)) return true;
  const rp = await Payment.findOne({
    campaign: campaign._id,
    influencer: userId,
    status: "succeeded",
  })
    .select("_id")
    .lean();
  return !!rp;
}

// Utility: Create Razorpay Order
async function createRazorpayOrder({
  amount,
  campaignId,
  brandId,
  influencerId,
}) {
  const order = await razorpay.orders.create({
    amount: Math.round(amount * 100), // paise
    currency: "INR",
    receipt: `rcptid_${campaignId}`,
    payment_capture: 1,
    notes: { campaignId, brandId, influencerId },
  });
  return order;
}

const {
  syncCampaignStatus,
  invitesAndPaymentsComplete,
} = require("../utils/campaignStatus");
const Contract = require("../models/Contract");
const {
  ensureContractForCampaignAndInfluencer,
  finalizeContractWithInfluencerSignature,
} = require("../utils/contractHelpers");
const { renderContractPdfBuffer } = require("../utils/contractPdf");

/** Latest PDF path from contract.documents (uploads). */
function pickContractPdfUrl(documents) {
  if (!Array.isArray(documents) || documents.length === 0) return null;
  const last = documents[documents.length - 1];
  return last?.url || null;
}

function influencerIdFromApplicationSubdoc(app) {
  if (!app?.influencer) return "";
  const inf = app.influencer;
  return String(inf._id ?? inf);
}

/** True if creator has an accepted application on this campaign (no Invitation row). */
function hasAcceptedApplicationOnCampaign(campaignDoc, influencerId) {
  const id = String(influencerId);
  return (campaignDoc.applications || []).some(
    (a) => a.status === "accepted" && influencerIdFromApplicationSubdoc(a) === id
  );
}

/** Invitation accepted OR application accepted (campaigns can use either pipeline). */
async function isAcceptedCampaignParticipant(campaignDoc, influencerId) {
  const inv = await Invitation.findOne({
    campaign: campaignDoc._id,
    influencer: influencerId,
    status: "accepted",
  })
    .select("_id")
    .lean();
  if (inv) return true;
  return hasAcceptedApplicationOnCampaign(campaignDoc, influencerId);
}

/** Matches frontend `needsPublishedYoutubeLink` for approved rows (post-approval public URL). */
function approvedPieceNeedsPublishedYoutube(c) {
  if (!c) return false;
  if (c.publishedYoutubeUrl) return false;
  if (c.urlType === "youtube") return false;
  return true;
}

/** Per-creator deliverable progress for accepted-campaign UIs (list + detail). */
async function getInfluencerDeliverableSnapshot(campaignDoc, userId) {
  const requiredD = Math.max(1, Number(campaignDoc.numberOfDeliverables) || 1);
  const myRows = await Content.find({
    campaign: campaignDoc._id,
    creator: userId,
  })
    .select("status publishedYoutubeUrl urlType contentUrl")
    .lean();

  const byStatus = {
    draft: 0,
    submitted: 0,
    approved: 0,
    rejected: 0,
    published: 0,
  };
  for (const row of myRows) {
    if (row.status && Object.prototype.hasOwnProperty.call(byStatus, row.status)) {
      byStatus[row.status] += 1;
    }
  }

  const myApproved = myRows.filter((c) => c.status === "approved");
  const enoughApproved = myApproved.length >= requiredD;
  const complete =
    enoughApproved &&
    myApproved.every((row) => !approvedPieceNeedsPublishedYoutube(row));

  return {
    influencerDeliverablesComplete: complete,
    influencerDeliverableCounts: {
      required: requiredD,
      draft: byStatus.draft,
      submitted: byStatus.submitted,
      approved: byStatus.approved,
      rejected: byStatus.rejected,
      published: byStatus.published,
      awaitingReview: byStatus.submitted,
      totalRows: myRows.length,
    },
  };
}

/**
 * Brand payout: enough approved deliverables AND public YouTube links (or legacy youtube review link) on each.
 */
async function creatorEligibleForBrandPayment(campaignId, creatorId) {
  const campaign = await Campaign.findById(campaignId)
    .select("numberOfDeliverables")
    .lean();
  if (!campaign) {
    return { ok: false, message: "Campaign not found." };
  }
  const requiredD = Math.max(1, Number(campaign.numberOfDeliverables) || 1);
  const approvedRows = await Content.find({
    campaign: campaignId,
    creator: creatorId,
    status: "approved",
  })
    .select("publishedYoutubeUrl urlType contentUrl")
    .lean();

  if (approvedRows.length < requiredD) {
    return {
      ok: false,
      message: `Payment requires at least ${requiredD} approved deliverable(s) from this creator. Currently ${approvedRows.length}.`,
    };
  }

  const missingLink = approvedRows.some((row) =>
    approvedPieceNeedsPublishedYoutube(row)
  );
  if (missingLink) {
    return {
      ok: false,
      message:
        "This creator must add a public YouTube link for each approved deliverable (after approval) before you can pay them.",
    };
  }

  return { ok: true };
}

// @desc    Get all campaigns
// @route   GET /api/campaigns
// @access  Private
const getCampaigns = asyncHandler(async (req, res) => {
  const showAccepted = req.query.status === "accepted";
  let query = {};

  // If user is a brand, get their campaigns
  if (req.user.role === "brand") {
    query.brand = req.user._id;
    const raw = req.query.includeCompleted;
    const includeCompleted =
      raw === true || raw === "true" || raw === "1";
    if (!includeCompleted) {
      query.status = { $ne: "completed" };
    }
  } else if (req.user.role === "influencer") {
    if (showAccepted) {
      // For accepted campaigns, find campaigns where the influencer has accepted invitations or applications
      const acceptedInvitations = await Invitation.find({
        influencer: req.user._id,
        status: "accepted",
      }).select("campaign");

      const acceptedCampaignIds = acceptedInvitations.map(
        (inv) => inv.campaign
      );

      // Find campaigns where the influencer has accepted applications
      const acceptedApplicationsCampaigns = await Campaign.find({
        applications: {
          $elemMatch: {
            influencer: req.user._id,
            status: "accepted",
          },
        },
      }).select("_id");

      const acceptedApplicationCampaignIds = acceptedApplicationsCampaigns.map(
        (camp) => camp._id
      );

      // Show only accepted campaigns that are not completed
      query = {
        _id: {
          $in: [...acceptedCampaignIds, ...acceptedApplicationCampaignIds],
        },
        status: { $ne: "completed" }, // Exclude completed campaigns
      };
    } else {
      // For active campaigns, exclude the ones that are accepted or completed
      const acceptedInvitations = await Invitation.find({
        influencer: req.user._id,
        status: "accepted",
      }).select("campaign");

      const acceptedCampaignIds = acceptedInvitations.map(
        (inv) => inv.campaign
      );

      const acceptedApplicationsCampaigns = await Campaign.find({
        applications: {
          $elemMatch: {
            influencer: req.user._id,
            status: "accepted",
          },
        },
      }).select("_id");

      const acceptedApplicationCampaignIds = acceptedApplicationsCampaigns.map(
        (camp) => camp._id
      );

      // Exclude accepted and completed campaigns
      query = {
        _id: {
          $nin: [...acceptedCampaignIds, ...acceptedApplicationCampaignIds],
        },
        status: { $ne: "completed" }, // Exclude completed campaigns
      };
    }
  }

  const campaigns = await Campaign.find(query)
    .populate("brand", "name companyName")
    .populate({
      path: "applications.influencer",
      select: "name email profilePicture profilePictureUrl upiId",
    })
    .sort("-createdAt");

  // Sync status from dates and payments (e.g. past end → completed)
  for (const campaign of campaigns) {
    await syncCampaignStatus(campaign, { save: true });
  }

  // Process campaigns based on user role
  if (req.user.role === "brand") {
    // For brand's campaigns, get invitation details
    const campaignsWithInvitations = await Promise.all(
      campaigns.map(async (campaign) => {
        const campaignObj = campaign.toObject();

        // Get all invitations for this campaign
        const invitations = await Invitation.find({ campaign: campaign._id })
          .populate(
            "influencer",
            "name email profilePicture profilePictureUrl upiId"
          )
          .select("status createdAt responseMessage compensation");

        // Group invitations by status
        campaignObj.invitations = {
          pending: invitations.filter((inv) => inv.status === "pending"),
          accepted: invitations.filter((inv) => inv.status === "accepted"),
          rejected: invitations.filter((inv) => inv.status === "rejected"),
        };

        // Calculate campaign statistics
        campaignObj.statistics = {
          totalInvitations: invitations.length,
          pendingInvitations: campaignObj.invitations.pending.length,
          acceptedInvitations: campaignObj.invitations.accepted.length,
          rejectedInvitations: campaignObj.invitations.rejected.length,
          totalApplications: campaign.applications.length,
          pendingApplications: campaign.applications.filter(
            (app) => app.status === "pending"
          ).length,
          acceptedApplications: campaign.applications.filter(
            (app) => app.status === "accepted"
          ).length,
          rejectedApplications: campaign.applications.filter(
            (app) => app.status === "rejected"
          ).length,
        };

        // Calculate campaign status based on dates (date-only, timezone-safe)
        const now = new Date();
        const startDate = new Date(campaign.startDate);
        const endDate = new Date(campaign.endDate);

        const todayOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startOnly = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
        const endOnly = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
        const MS_PER_DAY = 1000 * 60 * 60 * 24;

        if (todayOnly > endOnly) {
          campaignObj.status = "completed";
        } else if (todayOnly < startOnly) {
          campaignObj.status = "upcoming";
        } else {
          campaignObj.status = campaign.status === "completed" ? "completed" : "active";
        }

        const submissionDeadline = new Date(campaign.contentSubmissionDeadline);
        const submissionOnly = new Date(submissionDeadline.getFullYear(), submissionDeadline.getMonth(), submissionDeadline.getDate());

        campaignObj.timeline = {
          daysUntilStart: Math.max(0, Math.ceil((startOnly - todayOnly) / MS_PER_DAY)),
          daysRemaining: Math.max(0, Math.ceil((endOnly - todayOnly) / MS_PER_DAY)),
          daysUntilSubmission: Math.max(0, Math.ceil((submissionOnly - todayOnly) / MS_PER_DAY)),
          submissionDeadline: campaign.contentSubmissionDeadline,
          startDate: campaign.startDate,
          endDate: campaign.endDate,
        };

        return campaignObj;
      })
    );

    return res.json(campaignsWithInvitations);
  } else {
    // For influencers, process campaigns to include their application and invitation status
    const processedCampaigns = await Promise.all(
      campaigns.map(async (campaign) => {
        const campaignObj = campaign.toObject();

        // Find the influencer's application for this campaign
        const influencerApplication = campaign.applications.find(
          (app) => app.influencer?._id?.toString() === req.user._id.toString()
        );

        // Find the influencer's invitation for this campaign
        const invitation = await Invitation.findOne({
          campaign: campaign._id,
          influencer: req.user._id,
        }).select("status createdAt responseMessage compensation");

        // Add application and invitation status
        campaignObj.userApplication = influencerApplication || null;
        campaignObj.userInvitation = invitation || null;

        // Calculate campaign status based on dates (date-only, timezone-safe)
        const now = new Date();
        const startDate = new Date(campaign.startDate);
        const endDate = new Date(campaign.endDate);

        const todayOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const startOnly = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
        const endOnly = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
        const MS_PER_DAY = 1000 * 60 * 60 * 24;

        if (todayOnly < startOnly) {
          campaignObj.status = "upcoming";
        } else if (todayOnly <= endOnly) {
          campaignObj.status = campaign.status === "completed" ? "completed" : "active";
        } else {
          campaignObj.status = campaign.status === "completed" ? "completed" : "active";
        }

        const submissionDeadline = new Date(campaign.contentSubmissionDeadline);
        const submissionOnly = new Date(submissionDeadline.getFullYear(), submissionDeadline.getMonth(), submissionDeadline.getDate());

        campaignObj.timeline = {
          daysUntilStart: Math.max(0, Math.ceil((startOnly - todayOnly) / MS_PER_DAY)),
          daysRemaining: Math.max(0, Math.ceil((endOnly - todayOnly) / MS_PER_DAY)),
          daysUntilSubmission: Math.max(0, Math.ceil((submissionOnly - todayOnly) / MS_PER_DAY)),
          submissionDeadline: campaign.contentSubmissionDeadline,
          startDate: campaign.startDate,
          endDate: campaign.endDate,
        };

        campaignObj.influencerPaymentCompleted =
          await getInfluencerPaymentCompletedForCampaign(campaign, req.user._id);

        const snap = await getInfluencerDeliverableSnapshot(campaign, req.user._id);
        campaignObj.influencerDeliverablesComplete = snap.influencerDeliverablesComplete;
        campaignObj.influencerDeliverableCounts = snap.influencerDeliverableCounts;

        return campaignObj;
      })
    );

    return res.json(processedCampaigns);
  }
});

// Helper function to add common campaign metadata
const addCampaignMetadata = (campaignObj) => {
  // Ensure progress object exists with default values if not set
  if (!campaignObj.progress) {
    campaignObj.progress = {
      creation: { status: "completed", completedAt: campaignObj.createdAt },
      invitations: { status: "active", completedAt: null },
      content: { status: "pending", completedAt: null },
      payment: { status: "pending", completedAt: null },
      completion: { status: "pending", completedAt: null },
    };
  } else {
    // Ensure invitations stage is always active if not completed
    if (campaignObj.progress.invitations.status === "pending") {
      campaignObj.progress.invitations.status = "active";
    }
  }

  // Add timeline information (date-only, timezone-safe)
  const _now = new Date();
  const MS_PER_DAY = 1000 * 60 * 60 * 24;
  const _today = new Date(_now.getFullYear(), _now.getMonth(), _now.getDate());
  const _start = new Date(campaignObj.startDate);
  const _end = new Date(campaignObj.endDate);
  const _sub = new Date(campaignObj.contentSubmissionDeadline);
  const _startDay = new Date(_start.getFullYear(), _start.getMonth(), _start.getDate());
  const _endDay = new Date(_end.getFullYear(), _end.getMonth(), _end.getDate());
  const _subDay = new Date(_sub.getFullYear(), _sub.getMonth(), _sub.getDate());

  campaignObj.timeline = {
    daysUntilStart: Math.max(0, Math.ceil((_startDay - _today) / MS_PER_DAY)),
    daysRemaining: Math.max(0, Math.ceil((_endDay - _today) / MS_PER_DAY)),
    daysUntilSubmission: Math.max(0, Math.ceil((_subDay - _today) / MS_PER_DAY)),
  };

  return campaignObj;
};

// @desc    Get campaign by ID
// @route   GET /api/campaigns/:id
// @access  Private
const getCampaignById = asyncHandler(async (req, res) => {
  let campaign = await Campaign.findById(req.params.id)
    .populate("brand", "name companyName")
    .populate("applications.influencer", "name email profilePicture upiId");

  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }

  await syncCampaignStatus(campaign, { save: true });
  try {
    await checkAndUpdateCampaignProgress(req.params.id);
  } catch (e) {
    console.error("checkAndUpdateCampaignProgress in getCampaignById:", e);
  }
  campaign = await Campaign.findById(req.params.id)
    .populate("brand", "name companyName")
    .populate("applications.influencer", "name email profilePicture upiId");
  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }
  await syncCampaignStatus(campaign, { save: true });

  // Get all invitations for this campaign
  const invitations = await Invitation.find({ campaign: campaign._id })
    .populate(
      "influencer",
      "name email profilePicture profilePictureUrl upiId"
    )
    .select("status createdAt responseMessage compensation message");

  // Format the campaign data for the frontend
  const formattedCampaign = {
    ...campaign.toObject(),
    campaignRequirements: {
      category: campaign.requirements.preferredCreatorCategory || "",
      minSubscribers: campaign.requirements.minSubscribers || 0,
      minAverageViews: campaign.requirements.minViews || 0,
      platforms: campaign.platforms || [],
      location: campaign.requirements.locationTargeting || "",
    },
    invitations: {
      pending: invitations.filter((inv) => inv.status === "pending"),
      accepted: invitations.filter((inv) => inv.status === "accepted"),
      rejected: invitations.filter((inv) => inv.status === "rejected"),
    },
    statistics: {
      totalInvitations: invitations.length,
      pendingInvitations: invitations.filter((inv) => inv.status === "pending")
        .length,
      acceptedInvitations: invitations.filter(
        (inv) => inv.status === "accepted"
      ).length,
      rejectedInvitations: invitations.filter(
        (inv) => inv.status === "rejected"
      ).length,
      totalApplications: campaign.applications.length,
      pendingApplications: campaign.applications.filter(
        (app) => app.status === "pending"
      ).length,
      acceptedApplications: campaign.applications.filter(
        (app) => app.status === "accepted"
      ).length,
      rejectedApplications: campaign.applications.filter(
        (app) => app.status === "rejected"
      ).length,
    },
    contentGuidelines: campaign.contentGuidelines || {},
    timeline: (() => {
      const _n = new Date();
      const MS = 1000 * 60 * 60 * 24;
      const td = new Date(_n.getFullYear(), _n.getMonth(), _n.getDate());
      const sd = new Date(campaign.startDate);
      const ed = new Date(campaign.endDate);
      const sb = new Date(campaign.contentSubmissionDeadline);
      const sDay = new Date(sd.getFullYear(), sd.getMonth(), sd.getDate());
      const eDay = new Date(ed.getFullYear(), ed.getMonth(), ed.getDate());
      const sbDay = new Date(sb.getFullYear(), sb.getMonth(), sb.getDate());
      return {
        startDate: campaign.startDate,
        endDate: campaign.endDate,
        contentSubmissionDeadline: campaign.contentSubmissionDeadline,
        daysUntilStart: Math.max(0, Math.ceil((sDay - td) / MS)),
        daysRemaining: Math.max(0, Math.ceil((eDay - td) / MS)),
        daysUntilSubmission: Math.max(0, Math.ceil((sbDay - td) / MS)),
      };
    })(),
    progress: campaign.progress || {
      creation: { status: "completed", completedAt: campaign.createdAt },
      invitations: { status: "pending" },
      content: { status: "pending" },
      payment: { status: "pending" },
      completion: { status: "pending" },
    },
  };

  if (req.user.role === "influencer") {
    formattedCampaign.influencerPaymentCompleted =
      await getInfluencerPaymentCompletedForCampaign(campaign, req.user._id);
    const snap = await getInfluencerDeliverableSnapshot(campaign, req.user._id);
    formattedCampaign.influencerDeliverablesComplete =
      snap.influencerDeliverablesComplete;
    formattedCampaign.influencerDeliverableCounts = snap.influencerDeliverableCounts;

    const myContract = await Contract.findOne({
      campaign: campaign._id,
      influencer: req.user._id,
    })
      .select("status signatures.influencer documents")
      .lean();
    formattedCampaign.myContract = myContract
      ? {
          status: myContract.status,
          influencerSigned: !!myContract.signatures?.influencer?.signed,
          pdfUrl: pickContractPdfUrl(myContract.documents),
        }
      : null;
  }

  if (req.user.role === "brand") {
    const creatorIds = new Set();
    for (const app of campaign.applications || []) {
      if (app.status === "accepted" && app.influencer) {
        const raw = app.influencer._id ?? app.influencer;
        if (raw) creatorIds.add(raw.toString());
      }
    }
    for (const inv of invitations) {
      if (inv.status === "accepted" && inv.influencer) {
        const raw = inv.influencer._id ?? inv.influencer;
        if (raw) creatorIds.add(raw.toString());
      }
    }
    const creatorPaymentCompletedMap = {};
    await Promise.all(
      [...creatorIds].map(async (id) => {
        creatorPaymentCompletedMap[id] =
          await getInfluencerPaymentCompletedForCampaign(campaign, id);
      })
    );
    formattedCampaign.creatorPaymentCompletedMap = creatorPaymentCompletedMap;

    const brandId = campaign.brand?._id ?? campaign.brand;
    if (brandId && brandId.toString() === req.user._id.toString()) {
      const contracts = await Contract.find({ campaign: campaign._id })
        .populate("influencer", "name email")
        .select("status documents influencer")
        .lean();
      formattedCampaign.campaignContracts = contracts.map((c) => ({
        _id: c._id,
        influencerName: c.influencer?.name || "Creator",
        influencerId: c.influencer?._id || c.influencer,
        status: c.status,
        pdfUrl: pickContractPdfUrl(c.documents),
      }));
    }

    // Align campaign payment rows with escalated receipt uploads (Payment.verificationStatus)
    const paymentRows = formattedCampaign.payments;
    if (Array.isArray(paymentRows) && paymentRows.length > 0) {
      const escalatedReceipts = await Payment.find({
        campaign: campaign._id,
        verificationStatus: "escalated",
      })
        .select("influencer")
        .lean();
      const escalatedIds = new Set(
        escalatedReceipts.map((p) => String(p.influencer))
      );
      formattedCampaign.payments = paymentRows.map((row) => {
        const cid = String(row.creatorId?._id ?? row.creatorId ?? "");
        const underAdminReview =
          !!row.underAdminReview || (!!cid && escalatedIds.has(cid));
        return { ...row, underAdminReview };
      });
    }
  }

  res.json(formattedCampaign);
});

// @desc    Create a campaign
// @route   POST /api/campaigns
// @access  Private/Brand
const createCampaign = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    budget,
    campaignType,
    platforms,
    deliverables,
    numberOfDeliverables,
    campaignGoals,
    startDate,
    endDate,
    contentSubmissionDeadline,
    kpis,
    requirements,
    // Content guideline sections
    contentGuidelines,
    dosAndDonts,
    hashtagsAndMentions,
    references,
  } = req.body;

  // Validate required fields
  if (
    !title ||
    !description ||
    !budget ||
    !campaignType ||
    !platforms ||
    !deliverables ||
    !numberOfDeliverables ||
    !campaignGoals ||
    !startDate ||
    !endDate ||
    !contentSubmissionDeadline
  ) {
    res.status(400);
    throw new Error("Please fill in all required fields");
  }

  // Parse numeric values
  const parsedBudget = parseFloat(budget);
  const parsedNumberOfDeliverables = parseInt(numberOfDeliverables);

  if (isNaN(parsedBudget) || parsedBudget <= 0) {
    res.status(400);
    throw new Error("Please provide a valid budget amount");
  }

  if (isNaN(parsedNumberOfDeliverables) || parsedNumberOfDeliverables < 1) {
    res.status(400);
    throw new Error("Please provide a valid number of deliverables");
  }

  // Parse arrays
  const parsedPlatforms = Array.isArray(platforms)
    ? platforms
    : JSON.parse(platforms);
  const parsedDeliverables = Array.isArray(deliverables)
    ? deliverables
    : JSON.parse(deliverables);
  const parsedCampaignGoals = Array.isArray(campaignGoals)
    ? campaignGoals
    : JSON.parse(campaignGoals);

  // Parse requirements
  let parsedRequirements = requirements;
  if (typeof requirements === "string") {
    try {
      parsedRequirements = JSON.parse(requirements);
    } catch (error) {
      console.error("Error parsing requirements:", error);
      parsedRequirements = {
        preferredCreatorCategory: "General",
        locationTargeting: "",
        minSubscribers: 0,
        minViews: 0,
      };
    }
  }

  // Parse content guidelines sections
  let parsedContentGuidelines = contentGuidelines;
  let parsedDosAndDonts = dosAndDonts;
  let parsedHashtagsAndMentions = hashtagsAndMentions;
  let parsedReferences = references;

  // Parse content guidelines if it's a string
  if (typeof contentGuidelines === "string") {
    try {
      parsedContentGuidelines = JSON.parse(contentGuidelines);
    } catch (error) {
      console.error("Error parsing content guidelines:", error);
      parsedContentGuidelines = {
        generalGuidelines: "",
        contentType: "",
        duration: "",
        quality: "",
        tone: "",
        specificRequirements: [],
      };
    }
  }

  // Parse do's and don'ts if it's a string
  if (typeof dosAndDonts === "string") {
    try {
      parsedDosAndDonts = JSON.parse(dosAndDonts);
    } catch (error) {
      console.error("Error parsing dos and donts:", error);
      parsedDosAndDonts = [];
    }
  }

  // Parse hashtags and mentions if it's a string
  if (typeof hashtagsAndMentions === "string") {
    try {
      parsedHashtagsAndMentions = JSON.parse(hashtagsAndMentions);
    } catch (error) {
      console.error("Error parsing hashtags and mentions:", error);
      parsedHashtagsAndMentions = [];
    }
  }

  // Parse references if it's a string
  if (typeof references === "string") {
    try {
      parsedReferences = JSON.parse(references);
    } catch (error) {
      console.error("Error parsing references:", error);
      parsedReferences = [];
    }
  }

  const splitGuidelineLines = (value) => {
    if (value == null) return [];
    if (Array.isArray(value)) return value.map(String).map((s) => s.trim()).filter(Boolean);
    if (typeof value === "string") {
      return value
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  };

  // Form sends a single JSON: { hashtagsMentions, dosAndDonts, referenceLinks } — map to schema keys
  if (parsedContentGuidelines && typeof parsedContentGuidelines === "object") {
    if (!Array.isArray(parsedDosAndDonts) || parsedDosAndDonts.length === 0) {
      parsedDosAndDonts = splitGuidelineLines(parsedContentGuidelines.dosAndDonts);
    }
    if (!Array.isArray(parsedHashtagsAndMentions) || parsedHashtagsAndMentions.length === 0) {
      const raw =
        parsedContentGuidelines.hashtagsMentions ??
        parsedContentGuidelines.hashtagsAndMentions;
      parsedHashtagsAndMentions = splitGuidelineLines(raw);
    }
    if (!Array.isArray(parsedReferences) || parsedReferences.length === 0) {
      const raw =
        parsedContentGuidelines.referenceLinks ?? parsedContentGuidelines.references;
      parsedReferences = splitGuidelineLines(raw);
    }
  }

  // Initialize progress object with proper states
  const now = new Date();
  const progress = {
    creation: { status: "completed", completedAt: now },
    invitations: { status: "active", completedAt: null },
    content: { status: "pending", completedAt: null },
    payment: { status: "pending", completedAt: null },
    completion: { status: "pending", completedAt: null },
  };

  // Calculate initial campaign status based on dates
  // Compare dates only (strip time) so today's start date = active
  const startDateObj = new Date(startDate);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const campaignStart = new Date(startDateObj.getFullYear(), startDateObj.getMonth(), startDateObj.getDate());
  let initialStatus;
  if (campaignStart > todayStart) {
    initialStatus = "upcoming";
  } else {
    initialStatus = "active";
  }

  const brandSignatureName =
    typeof req.body.brandSignatureName === "string"
      ? req.body.brandSignatureName.trim()
      : "";
  if (!brandSignatureName || brandSignatureName.length < 2) {
    res.status(400);
    throw new Error(
      "Please type your full legal name to electronically sign the campaign agreement."
    );
  }

  // Create campaign object
  const campaignData = {
    title,
    description,
    budget: parsedBudget,
    campaignType,
    platforms: parsedPlatforms,
    deliverables: parsedDeliverables,
    numberOfDeliverables: parsedNumberOfDeliverables,
    campaignGoals: parsedCampaignGoals,
    startDate,
    endDate,
    contentSubmissionDeadline,
    kpis,
    requirements: {
      preferredCreatorCategory:
        parsedRequirements.preferredCreatorCategory || "General",
      locationTargeting: parsedRequirements.locationTargeting || "",
      minSubscribers: parsedRequirements.minSubscribers || 0,
      minViews: parsedRequirements.minViews || 0,
    },
    contentGuidelines: {
      general: {
        guidelines: parsedContentGuidelines.generalGuidelines || "",
        contentType: parsedContentGuidelines.contentType || "",
        duration: parsedContentGuidelines.duration || "",
        quality: parsedContentGuidelines.quality || "",
        tone: parsedContentGuidelines.tone || "",
        specificRequirements:
          parsedContentGuidelines.specificRequirements || [],
      },
      dosAndDonts: Array.isArray(parsedDosAndDonts) ? parsedDosAndDonts : [],
      hashtagsAndMentions: Array.isArray(parsedHashtagsAndMentions)
        ? parsedHashtagsAndMentions
        : [],
      references: Array.isArray(parsedReferences) ? parsedReferences : [],
    },
    brand: req.user._id,
    status: initialStatus,
    progress,
    platform: parsedPlatforms[0]?.toLowerCase() || "youtube",
    category: parsedRequirements.preferredCreatorCategory || "General",
    brandContractSignature: {
      signedAt: now,
      signedBy: brandSignatureName,
    },
  };

  try {
    const campaign = await Campaign.create(campaignData);
    res.status(201).json(campaign);
  } catch (error) {
    console.error("Campaign creation error:", error);
    res.status(400);
    throw error;
  }
});

// @desc    Apply to a campaign
// @route   POST /api/campaigns/:id/apply
// @access  Private/Influencer
const applyToCampaign = asyncHandler(async (req, res) => {
  const campaignId = req.params.id;
  const influencerId = req.user._id;
  const optionalMessage =
    typeof req.body?.optionalMessage === "string"
      ? req.body.optionalMessage.trim().slice(0, 2000)
      : "";

  let campaign = await Campaign.findById(campaignId).populate("brand", "name email");
  if (!campaign) {
    throw new Error("Campaign not found");
  }
  await syncCampaignStatus(campaign, { save: true });
  if (campaign.status === "completed" || campaign.status === "cancelled") {
    throw new Error("This campaign is not accepting applications");
  }
  if (new Date() > new Date(campaign.endDate)) {
    throw new Error("Campaign has ended. No longer accepting applications.");
  }
  const openForApplications = ["active", "upcoming", "payment"].includes(
    campaign.status
  );
  if (!openForApplications) {
    throw new Error("This campaign is not accepting applications");
  }

  const session = await Campaign.startSession();
  session.startTransaction();

  try {
    campaign = await Campaign.findById(campaignId)
      .populate("brand", "name email")
      .session(session);

    if (!campaign) {
      throw new Error("Campaign not found");
    }

    if (!["active", "upcoming", "payment"].includes(campaign.status)) {
      throw new Error("This campaign is not accepting applications");
    }

    const existingIdx = campaign.applications.findIndex(
      (app) => app.influencer.toString() === influencerId.toString()
    );
    if (existingIdx !== -1) {
      const existing = campaign.applications[existingIdx];
      if (existing.status === "rejected") {
        campaign.applications.splice(existingIdx, 1);
      } else {
        throw new Error("You have already applied to this campaign");
      }
    }

    // Add application to campaign
    campaign.applications.push({
      influencer: influencerId,
      status: "pending",
      appliedAt: new Date(),
      optionalMessage,
    });

    await campaign.save({ session });

    // Create notification for brand
    await Notification.create(
      [
        {
          recipient: campaign.brand._id,
          type: "CAMPAIGN_APPLICATION",
          title: "New Campaign Application",
          message: optionalMessage
            ? `${req.user.name} applied to "${campaign.title}" with a note.`
            : `${req.user.name} has applied to your campaign "${campaign.title}"`,
          data: {
            campaignId: campaign._id,
            influencerId: influencerId,
            influencerName: req.user.name,
            applicationId:
              campaign.applications[campaign.applications.length - 1]._id,
            optionalMessage: optionalMessage || undefined,
          },
        },
      ],
      { session }
    );

    await session.commitTransaction();
    res.json({ message: "Application submitted successfully" });
  } catch (error) {
    await session.abortTransaction();
    res.status(400);
    throw error;
  } finally {
    session.endSession();
  }
});

// @desc    Accept or reject a creator application
// @route   PUT /api/campaigns/:id/applications/:applicationId/review
// @access  Private/Brand
const reviewCampaignApplication = asyncHandler(async (req, res) => {
  const { id: campaignId, applicationId } = req.params;
  const status = String(req.body?.status || "").toLowerCase();
  if (!["accepted", "rejected"].includes(status)) {
    res.status(400);
    throw new Error('Status must be "accepted" or "rejected"');
  }

  const campaign = await Campaign.findById(campaignId).populate("brand", "name email");
  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }
  if (campaign.brand._id.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Not authorized to review applications for this campaign");
  }

  const app = campaign.applications.id(applicationId);
  if (!app) {
    res.status(404);
    throw new Error("Application not found");
  }
  if (app.status !== "pending") {
    res.status(400);
    throw new Error("This application has already been reviewed");
  }

  const optionalFromCreator = (app.optionalMessage && String(app.optionalMessage).trim()) || "";
  const brandMessage =
    typeof req.body?.message === "string" ? req.body.message.trim() : "";

  app.status = status;
  app.brandReviewMessage = brandMessage;
  await campaign.save();

  const influencerId = app.influencer;
  if (status === "accepted") {
    await ensureContractForCampaignAndInfluencer(campaign, influencerId);
  }

  // Application-only campaigns have no Invitation rows; progress must advance from here too.
  try {
    await checkAndUpdateCampaignProgress(campaignId);
  } catch (e) {
    console.error("checkAndUpdateCampaignProgress after application review:", e);
  }

  const baseMsg =
    status === "accepted"
      ? `Your application for "${campaign.title}" was accepted.`
      : `Your application for "${campaign.title}" was not selected.`;
  const brandPart = brandMessage
    ? ` ${status === "accepted" ? "Message from the brand:" : "Feedback from the brand:"} ${brandMessage}`
    : "";

  await Notification.create({
    recipient: influencerId,
    type: status === "accepted" ? "APPLICATION_ACCEPTED" : "APPLICATION_REJECTED",
    title: status === "accepted" ? "Application accepted" : "Application update",
    message: `${baseMsg}${brandPart}`,
    data: {
      campaignId: campaign._id,
      campaignTitle: campaign.title,
      applicationId: app._id,
      optionalMessageFromCreator: optionalFromCreator || undefined,
      brandMessage: brandMessage || undefined,
    },
  });

  const io = req.app.get("io");
  if (io) {
    io.to(influencerId.toString()).emit("newNotification", {});
  }

  res.json({
    message: `Application ${status}`,
    application: {
      _id: app._id,
      status: app.status,
      influencer: app.influencer,
      brandReviewMessage: app.brandReviewMessage,
    },
  });
});

// @desc    Influencer signs collaboration contract (application-accepted flow)
// @route   POST /api/campaigns/:id/sign-contract
// @access  Private/Influencer
const signCreatorContract = asyncHandler(async (req, res) => {
  const { signedName } = req.body;
  if (!signedName || String(signedName).trim().length < 2) {
    res.status(400);
    throw new Error("Please provide your full legal name to sign the agreement.");
  }

  const campaign = await Campaign.findById(req.params.id).populate(
    "brand",
    "name companyName"
  );
  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }

  const influencerId = req.user._id;
  const acceptedApp = campaign.applications?.find(
    (a) =>
      a.influencer.toString() === influencerId.toString() &&
      a.status === "accepted"
  );
  if (!acceptedApp) {
    res.status(403);
    throw new Error(
      "You do not have an accepted application for this campaign."
    );
  }

  const contract = await Contract.findOne({
    campaign: campaign._id,
    influencer: influencerId,
  });
  if (!contract) {
    res.status(404);
    throw new Error("No contract found for this campaign.");
  }
  if (contract.signatures?.influencer?.signed) {
    res.status(400);
    throw new Error("You have already signed this contract.");
  }

  const influencerUser = await User.findById(influencerId).select("name email");
  const updated = await finalizeContractWithInfluencerSignature({
    campaign,
    contract,
    influencerUser,
    invitationCompensation: contract.terms?.compensation?.amount,
    influencerSignedName: signedName,
    session: null,
  });

  res.json({
    message: "Contract signed successfully",
    contract: updated,
  });
});

// @desc    Preview draft agreement PDF before creating a campaign (brand)
// @route   POST /api/campaigns/preview-contract
// @access  Private/Brand
const previewDraftContract = asyncHandler(async (req, res) => {
  if (req.user.role !== "brand") {
    res.status(403);
    throw new Error("Only brands can preview a draft agreement");
  }
  const { title, description, budget, brandSignatureName } = req.body;
  if (!title?.trim() || !description?.trim() || budget == null || budget === "") {
    res.status(400);
    throw new Error(
      "Title, description, and budget are required to preview the contract"
    );
  }
  const parsedBudget = parseFloat(budget);
  if (!Number.isFinite(parsedBudget) || parsedBudget <= 0) {
    res.status(400);
    throw new Error("Please provide a valid budget");
  }
  const user = await User.findById(req.user._id).select("name");
  const brandProfile = await Brand.findOne({ brand: req.user._id }).select(
    "companyName"
  );
  const brandName = brandProfile?.companyName || user?.name || "Brand";
  const buffer = await renderContractPdfBuffer({
    isPreview: true,
    title: title.trim(),
    description: description.trim(),
    compensationAmount: parsedBudget,
    compensationLabel: "campaign budget (INR)",
    brandName,
    influencerName: "To be assigned when you invite a creator",
    brandSignedBy:
      brandSignatureName?.trim() ||
      "(your typed full name will appear when you create the campaign)",
    brandSignedAt: null,
    influencerSignedBy: "(assigned when a creator accepts your invitation)",
    influencerSignedAt: null,
  });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", 'inline; filename="contract-preview.pdf"');
  res.send(buffer);
});

// @desc    Preview agreement PDF for an existing campaign (brand owner or invited/applied creator)
// @route   GET /api/campaigns/:id/contract-preview?invitationId=&influencerId=
// @access  Private
const getContractPreview = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findById(req.params.id).populate(
    "brand",
    "name companyName"
  );
  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }

  const brandName = campaign.brand?.companyName || campaign.brand?.name || "Brand";
  let compensationAmount = Number(campaign.budget) || 0;
  const compensationLabel = "agreed compensation (INR)";

  if (req.user.role === "influencer") {
    let invitation = null;
    if (req.query.invitationId) {
      invitation = await Invitation.findById(req.query.invitationId);
      if (
        invitation &&
        invitation.campaign.toString() !== campaign._id.toString()
      ) {
        res.status(400);
        throw new Error("Invitation does not match this campaign");
      }
    }
    if (!invitation) {
      invitation = await Invitation.findOne({
        campaign: campaign._id,
        influencer: req.user._id,
        status: { $in: ["pending", "accepted"] },
      });
    }
    if (invitation) {
      if (invitation.influencer.toString() !== req.user._id.toString()) {
        res.status(403);
        throw new Error("Not authorized");
      }
      if (invitation.compensation != null) {
        compensationAmount = Number(invitation.compensation);
      }
    } else {
      const app = campaign.applications?.find(
        (a) =>
          a.influencer.toString() === req.user._id.toString() &&
          a.status === "accepted"
      );
      if (!app) {
        res.status(403);
        throw new Error(
          "You do not have access to preview this agreement for this campaign"
        );
      }
    }

    const influencerName = req.user.name || "Creator";
    const bsig = campaign.brandContractSignature;
    const buffer = await renderContractPdfBuffer({
      isPreview: true,
      title: campaign.title,
      description: campaign.description,
      compensationAmount,
      compensationLabel,
      brandName,
      influencerName,
      brandSignedBy: bsig?.signedBy || "—",
      brandSignedAt: bsig?.signedAt || null,
      influencerSignedBy: "(your name will be recorded when you sign)",
      influencerSignedAt: null,
    });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="contract-preview.pdf"');
    return res.send(buffer);
  }

  if (req.user.role === "brand") {
    const brandId = campaign.brand?._id ?? campaign.brand;
    if (brandId.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error("Not authorized");
    }
    let influencerName = "Creator (when you invite a creator)";
    if (req.query.influencerId) {
      const inv = await Invitation.findOne({
        campaign: campaign._id,
        influencer: req.query.influencerId,
      }).populate("influencer", "name");
      if (inv) {
        if (inv.compensation != null) {
          compensationAmount = Number(inv.compensation);
        }
        influencerName = inv.influencer?.name || "Creator";
      } else {
        const u = await User.findById(req.query.influencerId).select("name");
        if (u) influencerName = u.name || "Creator";
      }
    }
    const bsig = campaign.brandContractSignature;
    const buffer = await renderContractPdfBuffer({
      isPreview: true,
      title: campaign.title,
      description: campaign.description,
      compensationAmount,
      compensationLabel,
      brandName,
      influencerName,
      brandSignedBy: bsig?.signedBy || "—",
      brandSignedAt: bsig?.signedAt || null,
      influencerSignedBy: "(creator will sign when they accept)",
      influencerSignedAt: null,
    });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'inline; filename="contract-preview.pdf"');
    return res.send(buffer);
  }

  res.status(403);
  throw new Error("Not authorized to preview this contract");
});

// @desc    Update campaign progress
// @route   PUT /api/campaigns/:id/progress
// @access  Private/Brand
const updateCampaignProgress = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findById(req.params.id);

  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }

  // Verify that the user is the campaign owner
  if (campaign.brand.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Not authorized to update this campaign");
  }

  const { currentStep, completed } = req.body;
  const now = new Date();

  // Ensure campaign.progress exists
  if (!campaign.progress) {
    campaign.progress = {
      creation: { status: "completed", completedAt: campaign.createdAt },
      invitations: { status: "pending", completedAt: null },
      content: { status: "pending", completedAt: null },
      payment: { status: "pending", completedAt: null },
      completion: { status: "pending", completedAt: null },
    };
  }

  // Update campaign progress based on the step
  switch (currentStep) {
    case "creation":
      campaign.progress = {
        ...campaign.progress,
        creation: { status: "completed", completedAt: now },
        invitations: { status: "active", completedAt: null },
        content: { status: "pending", completedAt: null },
        payment: { status: "pending", completedAt: null },
        completion: { status: "pending", completedAt: null },
      };
      break;
    case "invitations":
      campaign.progress = {
        ...campaign.progress,
        creation: { ...campaign.progress.creation }, // Preserve creation state
        invitations: {
          status: completed ? "completed" : "active",
          completedAt: completed ? now : null,
        },
        content: {
          status: completed ? "active" : "pending",
          completedAt: null,
        },
        payment: { status: "pending", completedAt: null },
        completion: { status: "pending", completedAt: null },
      };
      break;
    case "content":
      campaign.progress = {
        ...campaign.progress,
        creation: { ...campaign.progress.creation }, // Preserve creation state
        invitations: { ...campaign.progress.invitations }, // Preserve invitations state
        content: {
          status: completed ? "completed" : "active",
          completedAt: completed ? now : null,
        },
        payment: {
          status: completed ? "active" : "pending",
          completedAt: null,
        },
        completion: { status: "pending", completedAt: null },
      };
      break;
    case "payment": {
      // Only mark campaign completed when ALL accepted creators have been paid
      const acceptedPayments = campaign.payments || [];
      const allPaid = acceptedPayments.length > 0 &&
        acceptedPayments.every(p => p.isPaid === true);

      campaign.progress = {
        ...campaign.progress,
        creation: { ...campaign.progress.creation },
        invitations: { ...campaign.progress.invitations },
        content: { ...campaign.progress.content },
        payment: {
          status: allPaid ? "completed" : "active",
          completedAt: allPaid ? now : null,
        },
        completion: {
          status: allPaid ? "completed" : "pending",
          completedAt: allPaid ? now : null,
        },
      };
      if (allPaid) {
        campaign.status = "completed";
      }
      break;
    }
    case "completion":
      campaign.progress = {
        ...campaign.progress,
        creation: { ...campaign.progress.creation }, // Preserve creation state
        invitations: { ...campaign.progress.invitations }, // Preserve invitations state
        content: { ...campaign.progress.content }, // Preserve content state
        payment: { ...campaign.progress.payment }, // Preserve payment state
        completion: { status: "completed", completedAt: now },
      };
      campaign.status = "completed";
      break;
    default:
      res.status(400);
      throw new Error("Invalid step specified");
  }

  const updatedCampaign = await campaign.save();
  res.json(updatedCampaign);
});

// @desc    Update a campaign
// @route   PUT /api/campaigns/:id
// @access  Private/Brand
const updateCampaign = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findById(req.params.id);

  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }

  // Check if user is the brand that created the campaign
  if (campaign.brand.toString() !== req.user._id.toString()) {
    res.status(401);
    throw new Error("Not authorized to update this campaign");
  }

  // Update campaign fields
  const updatedCampaign = await Campaign.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true, runValidators: true }
  ).populate("brand", "name companyName");

  res.status(200).json(updatedCampaign);
});

// @desc    Delete a campaign
// @route   DELETE /api/campaigns/:id
// @access  Private/Brand
const deleteCampaign = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findById(req.params.id);

  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }

  // Check if user is the brand that created the campaign
  if (campaign.brand.toString() !== req.user._id.toString()) {
    res.status(401);
    throw new Error("Not authorized to delete this campaign");
  }

  await campaign.deleteOne();
  res.status(200).json({ message: "Campaign deleted successfully" });
});

// @desc    Get users associated with a campaign
// @route   GET /api/campaigns/:id/users
// @access  Private
const getCampaignUsers = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findById(req.params.id)
    .populate("brand", "name email profileImage role")
    .populate("applications.influencer", "name email profileImage role");

  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }

  // Get all invitations for this campaign
  const invitations = await Invitation.find({
    campaign: campaign._id,
  }).populate("influencer", "name email profileImage role");

  let users = [];

  if (req.user.role === "brand") {
    // If user is a brand, return all influencers from applications and invitations
    const applicationInfluencers = campaign.applications.map(
      (app) => app.influencer
    );
    const invitationInfluencers = invitations.map((inv) => inv.influencer);
    // Combine and remove duplicates
    users = [
      ...new Map(
        [...applicationInfluencers, ...invitationInfluencers].map((user) => [
          user._id.toString(),
          user,
        ])
      ).values(),
    ];
  } else {
    // If user is an influencer, return only the brand
    users = [campaign.brand];
  }

  res.json(users);
});

// Helper function to check if all content is submitted and approved
const checkContentCompletion = async (campaignId, session) => {
  // Get all accepted influencers for this campaign
  const campaign = await Campaign.findById(campaignId).session(session);
  if (!campaign) return false;

  const acceptedInfluencers = campaign.applications
    .filter((app) => app.status === "accepted")
    .map((app) => app.influencer.toString());

  if (acceptedInfluencers.length === 0) return false;

  // Get all content submissions for this campaign
  const content = await Content.find({
    campaign: campaignId,
    creator: { $in: acceptedInfluencers },
  }).session(session);

  // Check if all influencers have submitted and had their content approved
  const approvedContent = content.filter((c) => c.status === "approved");
  const allContentSubmitted = acceptedInfluencers.every((influencerId) =>
    content.some((c) => c.creator.toString() === influencerId)
  );
  const allContentApproved = acceptedInfluencers.every((influencerId) =>
    approvedContent.some((c) => c.creator.toString() === influencerId)
  );

  return allContentApproved && allContentSubmitted;
};

// Helper function to update campaign progress
const updateCampaignProgressHelper = async (campaignId, session) => {
  const campaign = await Campaign.findById(campaignId).session(session);
  if (!campaign) return;

  console.log("Checking campaign progress for:", campaignId);

  // Get all invitations
  const invitations = await Invitation.find({ campaign: campaignId }).session(
    session
  );
  const stats = {
    total: invitations.length,
    accepted: invitations.filter((inv) => inv.status === "accepted").length,
    rejected: invitations.filter((inv) => inv.status === "rejected").length,
    pending: invitations.filter((inv) => inv.status === "pending").length,
  };

  console.log("Invitation statistics:", stats);
  console.log("Current campaign progress:", campaign.progress);

  // Detailed logging for debugging the "all rejected" case
  if (stats.total > 0 && stats.pending === 0) {
    console.log("All invitations have been handled (no pending)");
    if (stats.accepted === 0 && stats.rejected > 0) {
      console.log("ALL INVITATIONS REJECTED CONDITION MET!");
      console.log("Campaign brand ID:", campaign.brand);
    }
  }

  // Check content completion
  const contentCompleted = await checkContentCompletion(campaignId, session);
  console.log("Content completion status:", contentCompleted);

  // Update progress based on conditions
  let progressUpdated = false;
  const now = new Date();

  // Update invitation stage
  if (
    stats.total > 0 &&
    stats.pending === 0 &&
    stats.accepted > 0 &&
    campaign.progress.invitations.status !== "completed"
  ) {
    campaign.progress.invitations = {
      status: "completed",
      completedAt: now,
    };
    campaign.progress.content = {
      status: "active",
      completedAt: null,
    };
    progressUpdated = true;
    console.log("Updated invitation stage to completed");
  }

  // Update content stage
  if (contentCompleted && campaign.progress.content.status !== "completed") {
    campaign.progress.content = {
      status: "completed",
      completedAt: now,
    };
    campaign.progress.payment = {
      status: "active",
      completedAt: null,
    };
    progressUpdated = true;
    console.log("Updated content stage to completed");
  }

  // Check if campaign should be completed (end date wins; otherwise all invites resolved + each accepted paid)
  const endDate = new Date(campaign.endDate);
  const isAfterEndDate = now > endDate;
  const paymentWorkDone = await invitesAndPaymentsComplete(campaign);
  const shouldMarkFullCompletion =
    isAfterEndDate ||
    (paymentWorkDone &&
      campaign.progress.invitations.status === "completed" &&
      campaign.progress.content.status === "completed");

  if (
    shouldMarkFullCompletion &&
    campaign.progress.completion.status !== "completed" &&
    campaign.status !== "completed"
  ) {
    campaign.progress.completion = {
      status: "completed",
      completedAt: now,
    };
    campaign.status = "completed";
    progressUpdated = true;
    console.log("Updated campaign to completed status");

    // Update influencer stats
    const acceptedApplications = campaign.applications.filter(
      (app) => app.status === "accepted"
    );
    const influencerIds = acceptedApplications.map((app) => app.influencer);

    // Update User model stats
    await User.updateMany(
      { _id: { $in: influencerIds } },
      { $inc: { "analytics.completedCampaigns": 1 } },
      { session }
    );

    // Update Influencer model stats
    for (const influencerId of influencerIds) {
      const influencer = await Influencer.findOne({
        user: influencerId,
      }).session(session);
      if (influencer) {
        if (!influencer.campaignStats) {
          influencer.campaignStats = {
            totalCampaigns: 1,
            completedCampaigns: 1,
            totalEarnings: 0,
            averageRating: 0,
          };
        } else {
          influencer.campaignStats.totalCampaigns++;
          influencer.campaignStats.completedCampaigns++;
        }
        await influencer.save({ session });
      }
    }

    // Create completion notifications
    const notifications = influencerIds.map((influencerId) => ({
      recipient: influencerId,
      type: "CAMPAIGN_COMPLETED",
      title: "Campaign Completed!",
      message: `The campaign "${campaign.title}" has been completed. Thank you for your participation!`,
      data: {
        campaignId: campaign._id,
        status: "completed",
      },
    }));

    if (notifications.length > 0) {
      await Notification.create(notifications, { session });
    }
  }

  if (progressUpdated) {
    await campaign.save({ session });
  }

  return campaign;
};

// Middleware to check and update campaign progress
const checkAndUpdateCampaignProgress = async (campaignId, session = null) => {
  const useSession = session || (await mongoose.startSession());
  if (!session) useSession.startTransaction();

  try {
    console.log(`Checking progress for campaign ${campaignId}`);
    const campaign = await Campaign.findById(campaignId).session(useSession);
    if (!campaign) {
      console.log("Campaign not found");
      return false;
    }

    // Get all invitations for the campaign
    const invitations = await Invitation.find({ campaign: campaignId }).session(
      useSession
    );
    // Calculate invitation statistics
    const stats = {
      total: invitations.length,
      accepted: invitations.filter((inv) => inv.status === "accepted").length,
      rejected: invitations.filter((inv) => inv.status === "rejected").length,
      pending: invitations.filter((inv) => inv.status === "pending").length,
    };

    const applications = campaign.applications || [];
    const appStats = {
      total: applications.length,
      accepted: applications.filter((a) => a.status === "accepted").length,
      rejected: applications.filter((a) => a.status === "rejected").length,
      pending: applications.filter((a) => a.status === "pending").length,
    };

    console.log("Invitation statistics:", stats);
    console.log("Application statistics:", appStats);
    console.log("Current campaign progress:", campaign.progress);

    let progressUpdated = false;

    // Initialize progress object if it doesn't exist or is incomplete
    if (
      !campaign.progress ||
      !campaign.progress.creation ||
      !campaign.progress.completion
    ) {
      campaign.progress = {
        creation: { status: "completed", completedAt: campaign.createdAt },
        invitations: {
          status:
            stats.total > 0 || appStats.total > 0 ? "active" : "pending",
          completedAt: null,
        },
        content: { status: "pending", completedAt: null },
        payment: { status: "pending", completedAt: null },
        completion: { status: "pending", completedAt: null },
      };
      progressUpdated = true;
    }

    // Check if invitation stage should be completed
    if (stats.total > 0 && stats.pending === 0 && stats.accepted > 0) {
      console.log(
        `Campaign ${campaign._id}: All invitations handled (${stats.accepted} accepted, ${stats.rejected} rejected)`
      );
      if (campaign.progress.invitations.status !== "completed") {
        campaign.progress.invitations = {
          status: "completed",
          completedAt: new Date(),
        };
        campaign.progress.content = {
          status: "active",
          completedAt: null,
        };
        progressUpdated = true;
        // Create notifications for accepted influencers
        const acceptedInvitations = invitations.filter(
          (inv) => inv.status === "accepted"
        );
        const notifications = acceptedInvitations.map((invitation) => ({
          recipient: invitation.influencer,
          type: "CAMPAIGN_CONTENT_STAGE",
          title: "Campaign Content Stage Started",
          message: `The campaign "${campaign.title}" has moved to the content stage. You can now start submitting your content.`,
          data: {
            campaignId: campaign._id,
            stage: "content",
          },
        }));

        if (notifications.length > 0) {
          await Notification.create(notifications, { session: useSession });
        }
      }
    }
    // Apply-to-campaign flow: no Invitation docs; complete "invitations" stage when all apps resolved
    else if (
      stats.total === 0 &&
      appStats.total > 0 &&
      appStats.pending === 0 &&
      appStats.accepted > 0
    ) {
      console.log(
        `Campaign ${campaign._id}: Application pipeline — all applications handled (${appStats.accepted} accepted, ${appStats.rejected} rejected)`
      );
      if (campaign.progress.invitations.status !== "completed") {
        campaign.progress.invitations = {
          status: "completed",
          completedAt: new Date(),
        };
        campaign.progress.content = {
          status: "active",
          completedAt: null,
        };
        progressUpdated = true;
        const acceptedApps = applications.filter((a) => a.status === "accepted");
        const notifications = acceptedApps.map((a) => ({
          recipient: a.influencer,
          type: "CAMPAIGN_CONTENT_STAGE",
          title: "Campaign Content Stage Started",
          message: `The campaign "${campaign.title}" has moved to the content stage. You can now start submitting your content.`,
          data: {
            campaignId: campaign._id,
            stage: "content",
          },
        }));
        if (notifications.length > 0) {
          await Notification.create(notifications, { session: useSession });
        }
      }
    }
    // Check if all invitations were rejected (no pending, no accepted)
    else if (stats.total > 0 && stats.pending === 0 && stats.accepted === 0) {
      console.log(
        `Campaign ${campaign._id}: All invitations rejected (${stats.rejected} rejected)`
      );

      // First check if notification was already sent
      if (
        campaign.notificationFlags &&
        campaign.notificationFlags.allInvitationsRejectedSent
      ) {
        console.log(
          "ALL_INVITATIONS_REJECTED notification already sent, skipping"
        );
      } else {
        // Check if a notification already exists in the database
        const existingNotification = await Notification.findOne({
          type: "ALL_INVITATIONS_REJECTED",
          "data.campaignId": campaign._id,
        }).session(useSession);

        if (existingNotification) {
          console.log(
            "ALL_INVITATIONS_REJECTED notification already exists in database, skipping"
          );

          // Still set the flag even though we didn't create the notification
          campaign.notificationFlags = campaign.notificationFlags || {};
          campaign.notificationFlags.allInvitationsRejectedSent = true;
        } else {
          console.log(
            "Creating ALL_INVITATIONS_REJECTED notification for brand"
          );

          try {
            // Make sure we have the brand reference
            let brandId = campaign.brand;

            if (typeof brandId === "object" && brandId._id) {
              brandId = brandId._id;
            }

            if (!brandId) {
              // If brand is not available, get the brand ID from the campaign
              const fullCampaign = await Campaign.findById(campaignId)
                .select("brand")
                .session(useSession);
              if (!fullCampaign || !fullCampaign.brand) {
                console.error("Cannot find brand for campaign", campaignId);
                return false;
              }
              brandId = fullCampaign.brand;
            }

            console.log("Creating notification for brand:", brandId);

            // Create notification for brand
            await Notification.create(
              [
                {
                  recipient: brandId,
                  type: "ALL_INVITATIONS_REJECTED",
                  title: "All Invitations Rejected",
                  message: `All invitations (${stats.rejected}) for your campaign "${campaign.title}" have been rejected. You may want to invite more influencers or review your campaign details.`,
                  data: {
                    campaignId: campaign._id,
                    stats: stats,
                    rejectedCount: stats.rejected,
                  },
                },
              ],
              { session: useSession }
            );

            // Set flag to prevent duplicate notifications
            campaign.notificationFlags = campaign.notificationFlags || {};
            campaign.notificationFlags.allInvitationsRejectedSent = true;

            console.log("Notification created successfully");
          } catch (error) {
            console.error(
              "Failed to create ALL_INVITATIONS_REJECTED notification:",
              error
            );
          }
        }
      }

      progressUpdated = true;
    }
    // All applications rejected (apply flow, no invitations)
    else if (
      stats.total === 0 &&
      appStats.total > 0 &&
      appStats.pending === 0 &&
      appStats.accepted === 0
    ) {
      console.log(
        `Campaign ${campaign._id}: All applications rejected (${appStats.rejected} rejected)`
      );
      if (
        campaign.notificationFlags &&
        campaign.notificationFlags.allApplicationsRejectedSent
      ) {
        console.log(
          "ALL_APPLICATIONS_REJECTED notification already sent, skipping"
        );
      } else {
        const existingNotification = await Notification.findOne({
          type: "ALL_APPLICATIONS_REJECTED",
          "data.campaignId": campaign._id,
        }).session(useSession);

        if (existingNotification) {
          campaign.notificationFlags = campaign.notificationFlags || {};
          campaign.notificationFlags.allApplicationsRejectedSent = true;
        } else {
          let brandId = campaign.brand;
          if (typeof brandId === "object" && brandId._id) {
            brandId = brandId._id;
          }
          if (!brandId) {
            const fullCampaign = await Campaign.findById(campaignId)
              .select("brand")
              .session(useSession);
            brandId = fullCampaign?.brand;
          }
          if (brandId) {
            await Notification.create(
              [
                {
                  recipient: brandId,
                  type: "ALL_APPLICATIONS_REJECTED",
                  title: "All applications rejected",
                  message: `All creator applications (${appStats.rejected}) for "${campaign.title}" were rejected. You may want to adjust requirements or promote the campaign.`,
                  data: {
                    campaignId: campaign._id,
                    stats: appStats,
                    rejectedCount: appStats.rejected,
                  },
                },
              ],
              { session: useSession }
            );
          }
          campaign.notificationFlags = campaign.notificationFlags || {};
          campaign.notificationFlags.allApplicationsRejectedSent = true;
        }
      }
      progressUpdated = true;
    }

    // Content / payment: same rules for invited and applied creators. Do not wait for
    // all invitations to be resolved — if anyone is accepted (invite or application),
    // they participate. Payment stage opens when at least one such creator has met
    // numberOfDeliverables approved submissions (not when everyone has).
    let acceptedInfluencers = [
      ...new Set([
        ...invitations
          .filter((inv) => inv.status === "accepted")
          .map((inv) => inv.influencer.toString()),
        ...applications
          .filter((a) => a.status === "accepted")
          .map((a) => influencerIdFromApplicationSubdoc(a))
          .filter(Boolean),
      ]),
    ];

    if (acceptedInfluencers.length > 0) {
      console.log("Accepted influencers (invites + applications):", acceptedInfluencers);

      const content = await Content.find({
        campaign: campaignId,
      }).session(useSession);

      console.log("All content found:", content.length, "items");
      console.log(
        "Content creators:",
        content.map((c) => ({
          creator: c.creator.toString(),
          status: c.status,
        }))
      );

      const requiredPerCreator = campaign.numberOfDeliverables || 1;

      const approvedCountByCreator = acceptedInfluencers.reduce((acc, id) => {
        acc[id] = content.filter(
          (c) => c.creator.toString() === id && c.status === "approved"
        ).length;
        return acc;
      }, {});

      /** Enough approved rows + public YouTube link on each (same as brand payout). */
      const creatorFullyReadyForBrandPayment = (id) => {
        const rows = content.filter(
          (c) =>
            c.creator.toString() === id && c.status === "approved"
        );
        if (rows.length < requiredPerCreator) return false;
        return rows.every((row) => !approvedPieceNeedsPublishedYoutube(row));
      };

      const submittedCreators = acceptedInfluencers.filter((id) =>
        content.some((c) => c.creator.toString() === id)
      );

      const totalApprovedPieces = Object.values(approvedCountByCreator).reduce(
        (a, b) => a + b,
        0
      );

      console.log(
        "Approved content per creator:",
        approvedCountByCreator,
        "required each:",
        requiredPerCreator
      );

      const hasAnyCreatorReadyForPayment = acceptedInfluencers.some(
        (id) => creatorFullyReadyForBrandPayment(id)
      );

      const hasAllApproved =
        acceptedInfluencers.length > 0 &&
        acceptedInfluencers.every((id) => creatorFullyReadyForBrandPayment(id));

      const contentStats = {
        total: acceptedInfluencers.length,
        submitted: submittedCreators.length,
        approved: totalApprovedPieces,
        requiredPerCreator,
        approvedCountByCreator,
        submittedCreators,
        acceptedInfluencers,
        hasAllSubmitted: acceptedInfluencers.every((id) =>
          submittedCreators.includes(id)
        ),
        hasAllApproved,
        hasAnyCreatorReadyForPayment,
      };

      console.log(`Content stats: ${JSON.stringify(contentStats)}`);

      // Payment stage: at least one accepted participant fully approved (per deliverable count)
      if (hasAnyCreatorReadyForPayment) {
        // Guard 1: never revert a campaign that has already reached "payment" or "completed".
        // Guard 2: use a persistent flag + DB check to prevent duplicate notifications even
        // under concurrent requests (race conditions).
        const paymentNotifFlagSet =
          campaign.notificationFlags &&
          campaign.notificationFlags.paymentReadyNotificationSent;

        if (
          !["payment", "completed"].includes(campaign.status) &&
          !paymentNotifFlagSet
        ) {
          // Double-check the DB in case of race conditions
          const existingPaymentReadyNotif = await Notification.findOne({
            type: "PAYMENT_REQUIRED",
            recipient: campaign.brand,
            "data.campaignId": campaign._id,
            "data.acceptedInfluencers": { $exists: true },
          }).session(useSession);

          if (existingPaymentReadyNotif) {
            console.log(
              "Campaign Ready for Payment notification already exists in DB, skipping."
            );
            campaign.notificationFlags = campaign.notificationFlags || {};
            campaign.notificationFlags.paymentReadyNotificationSent = true;
            progressUpdated = true;
          } else {
            console.log(
              "At least one creator has all required deliverables approved — opening payment stage."
            );
            campaign.progress.payment = {
              status: "active",
              completedAt: null,
            };
            campaign.status = "payment";
            progressUpdated = true;

            campaign.notificationFlags = campaign.notificationFlags || {};
            campaign.notificationFlags.paymentReadyNotificationSent = true;

            await Notification.create(
              [
                {
                  recipient: campaign.brand,
                  type: "PAYMENT_REQUIRED",
                  title: "Campaign Ready for Payment",
                  message: `At least one creator has completed all required deliverables and public YouTube links for "${campaign.title}". You can pay creators who are ready; others can finish later.`,
                  data: {
                    campaignId: campaign._id,
                    acceptedInfluencers: acceptedInfluencers,
                  },
                },
              ],
              { session: useSession }
            );
          }
        }
      }

      // Content "completed" only when: every accepted participant has deliverables met AND
      // no pending invitations/applications (recruitment settled). Otherwise the stepper
      // would show content done while a creator still has not accepted/rejected.
      const recruitmentSettled =
        (stats.total === 0 || stats.pending === 0) &&
        (appStats.total === 0 || appStats.pending === 0);

      if (hasAllApproved && recruitmentSettled) {
        if (campaign.progress.content.status !== "completed") {
          console.log(
            "All accepted creators have required deliverables; recruitment settled — content stage completed."
          );
          campaign.progress.content = {
            status: "completed",
            completedAt: new Date(),
          };
          progressUpdated = true;
        }
      } else {
        if (campaign.progress.content.status === "completed") {
          campaign.progress.content = {
            status: "active",
            completedAt: null,
          };
          progressUpdated = true;
          console.log(
            "Content stage set back to active: pending invites/apps or not all accepted creators done."
          );
        }
        if (contentStats.submitted > 0 && campaign.progress.content.status !== "active") {
          console.log(
            "Some content has been submitted. Setting content stage to active."
          );
          campaign.progress.content = {
            status: "active",
            completedAt: null,
          };
          progressUpdated = true;
        }
      }
    }

    if (progressUpdated) {
      console.log("Saving updated campaign progress:", campaign.progress);
      await campaign.save({ session: useSession });
    }

    if (!session) {
      await useSession.commitTransaction();
    }
    return progressUpdated;
  } catch (error) {
    console.error("Error in checkAndUpdateCampaignProgress:", error);
    if (!session) {
      await useSession.abortTransaction();
    }
    throw error;
  } finally {
    if (!session) {
      useSession.endSession();
    }
  }
};

// @desc    Update campaign status
// @route   PUT /api/campaigns/:id/status
// @access  Private/Brand
const updateCampaignStatus = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { campaignId, status } = req.body;
    const campaign = await Campaign.findById(campaignId).session(session);

    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" });
    }

    // Store previous status to check if we're transitioning to completed
    const previousStatus = campaign.status;

    campaign.status = status;
    await campaign.save({ session });

    // Check and update progress after status change
    await checkAndUpdateCampaignProgress(campaignId);

    // If campaign is newly marked as completed, update stats for both brand and influencers
    if (status === "completed" && previousStatus !== "completed") {
      console.log(
        `Campaign ${campaignId} marked as completed. Updating stats.`
      );

      // Get all influencers with accepted applications
      const acceptedApplications = campaign.applications.filter(
        (app) => app.status === "accepted"
      );
      const influencerIds = acceptedApplications.map((app) => app.influencer);

      // Update User model stats for influencers
      await User.updateMany(
        { _id: { $in: influencerIds } },
        { $inc: { "analytics.completedCampaigns": 1 } },
        { session }
      );

      // Update Influencer model stats
      for (const influencerId of influencerIds) {
        const influencer = await Influencer.findOne({
          user: influencerId,
        }).session(session);

        if (influencer) {
          // Initialize campaignStats if it doesn't exist
          if (!influencer.campaignStats) {
            influencer.campaignStats = {
              totalCampaigns: 1,
              completedCampaigns: 1,
              totalEarnings: 0,
              averageRating: 0,
            };
          } else {
            // Increment stats
            influencer.campaignStats.totalCampaigns++;
            influencer.campaignStats.completedCampaigns++;
          }

          await influencer.save({ session });
          console.log(`Updated stats for influencer ${influencerId}`);
        }
      }

      // Update Brand stats
      const brand = await Brand.findOne({ brand: campaign.brand }).session(
        session
      );
      if (brand) {
        // Initialize campaignStats if it doesn't exist
        if (!brand.campaignStats) {
          brand.campaignStats = {
            totalCampaigns: 1,
            activeCampaigns: 0,
            completedCampaigns: 1,
            totalInfluencers: influencerIds.length,
            totalReach: 0,
          };
        } else {
          // Decrement active campaigns (if it was active before)
          if (previousStatus === "active") {
            brand.campaignStats.activeCampaigns = Math.max(
              0,
              (brand.campaignStats.activeCampaigns || 0) - 1
            );
          }

          // Increment completed campaigns
          brand.campaignStats.totalCampaigns =
            (brand.campaignStats.totalCampaigns || 0) + 1;
          brand.campaignStats.completedCampaigns =
            (brand.campaignStats.completedCampaigns || 0) + 1;
          brand.campaignStats.totalInfluencers =
            (brand.campaignStats.totalInfluencers || 0) + influencerIds.length;
        }

        await brand.save({ session });
        console.log(`Updated stats for brand ${campaign.brand}`);
      }

      // Create notifications for all involved influencers
      const notifications = influencerIds.map((influencerId) => ({
        recipient: influencerId,
        type: "CAMPAIGN_COMPLETED",
        title: "Campaign Completed!",
        message: `The campaign "${campaign.title}" has been marked as completed. Thank you for your participation!`,
        data: {
          campaignId: campaign._id,
          status: status,
        },
      }));

      await Notification.create(notifications, { session });
    } else if (status === "active" && previousStatus !== "active") {
      // If campaign is newly marked as active, update brand stats
      const brand = await Brand.findOne({ brand: campaign.brand }).session(
        session
      );
      if (brand) {
        if (!brand.campaignStats) {
          brand.campaignStats = {
            totalCampaigns: 1,
            activeCampaigns: 1,
            completedCampaigns: 0,
            totalInfluencers: 0,
            totalReach: 0,
          };
        } else {
          brand.campaignStats.totalCampaigns =
            (brand.campaignStats.totalCampaigns || 0) + 1;
          brand.campaignStats.activeCampaigns =
            (brand.campaignStats.activeCampaigns || 0) + 1;
        }

        await brand.save({ session });
        console.log(
          `Updated stats for brand ${campaign.brand} - new active campaign`
        );
      }
    }

    await session.commitTransaction();
    res.json({ message: "Campaign status updated successfully", campaign });
  } catch (err) {
    await session.abortTransaction();
    console.error("Error updating campaign status:", err);
    res.status(500).json({ message: "Error updating campaign status" });
  } finally {
    session.endSession();
  }
};

// @desc    Get completed campaigns
// @route   GET /api/campaigns/completed
// @access  Private
const getCompletedCampaigns = async (req, res) => {
  try {
    const userId = req.user._id;
    const userRole = req.user.role;

    let query;
    if (userRole === "brand") {
      // For brands, get campaigns where they are the owner and status is completed
      query = {
        brand: userId,
        status: "completed",
      };
    } else {
      // For influencers, get campaigns where they have an accepted application and status is completed
      query = {
        status: "completed",
        applications: {
          $elemMatch: {
            influencer: userId,
            status: "accepted",
          },
        },
      };
    }

    // First get the campaigns
    const campaigns = await Campaign.find(query)
      .populate("brand", "companyName logoUrl industry")
      .populate({
        path: "applications.influencer",
        select: "name profilePictureUrl",
      })
      .sort({ completedDate: -1 });

    // Then fetch approved content for each campaign
    const enhancedCampaigns = await Promise.all(
      campaigns.map(async (campaign) => {
        const campaignObj = campaign.toObject();

        // Fetch approved content submissions for this campaign
        const approvedContent = await Content.find({
          campaign: campaign._id,
          status: "approved",
        }).populate("creator", "name profilePictureUrl");

        // Get the specific influencer's compensation if it's an influencer
        if (userRole === "influencer") {
          const influencerApplication = campaign.applications?.find((app) => {
            // Handle cases where influencer might not be populated
            const appInfluencerId =
              app.influencer?._id?.toString() || app.influencer?.toString();
            return appInfluencerId === userId && app.status === "accepted";
          });
          campaignObj.compensation =
            influencerApplication?.compensation || campaign.budget;
        }

        // Format dates
        campaignObj.startDate = campaign.startDate;
        campaignObj.endDate = campaign.endDate;
        campaignObj.completedDate =
          campaign.completedDate || campaign.updatedAt;

        // Add approved content with creator information
        campaignObj.approvedContent = approvedContent.map((content) => {
          // Ensure creator exists before accessing its properties
          const creator = content.creator || {};
          return {
            _id: content._id,
            contentUrl: content.contentUrl,
            contentType: content.contentType,
            description: content.description,
            creator: {
              _id: creator._id || null,
              name: creator.name || "Unknown Creator",
              profilePictureUrl: creator.profilePictureUrl || null,
            },
            submittedAt: content.createdAt,
          };
        });

        return campaignObj;
      })
    );

    res.json(enhancedCampaigns);
  } catch (error) {
    console.error("Error fetching completed campaigns:", error);
    res.status(500).json({ message: "Error fetching completed campaigns" });
  }
};

// @desc    Update progress for all past campaigns
// @route   POST /api/campaigns/update-all-progress
// @access  Private/Admin
const updateAllCampaignsProgress = asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // Get all campaigns
    const campaigns = await Campaign.find({}).session(session);
    console.log(`Found ${campaigns.length} campaigns to process`);

    let updatedCount = 0;
    for (const campaign of campaigns) {
      // Get all invitations for the campaign
      const invitations = await Invitation.find({
        campaign: campaign._id,
      }).session(session);

      // Calculate invitation statistics
      const stats = {
        total: invitations.length,
        accepted: invitations.filter((inv) => inv.status === "accepted").length,
        rejected: invitations.filter((inv) => inv.status === "rejected").length,
        pending: invitations.filter((inv) => inv.status === "pending").length,
      };

      console.log(`Campaign ${campaign._id}: ${JSON.stringify(stats)}`);

      // Check if we should complete the invitation stage
      if (stats.total > 0 && stats.pending === 0 && stats.accepted > 0) {
        // Only update if not already completed
        if (campaign.progress?.invitations?.status !== "completed") {
          campaign.progress = {
            ...campaign.progress,
            invitations: {
              status: "completed",
              completedAt: new Date(),
            },
            content: {
              status: "active",
              completedAt: null,
            },
          };
          await campaign.save({ session });
          updatedCount++;
        }
      }
    }

    await session.commitTransaction();
    res.json({
      message: "Campaign progress update completed",
      totalProcessed: campaigns.length,
      updatedCount: updatedCount,
    });
  } catch (error) {
    await session.abortTransaction();
    console.error("Error updating campaign progress:", error);
    res.status(500).json({ message: "Error updating campaign progress" });
  } finally {
    session.endSession();
  }
});

const handleInvitation = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { invitationId, action } = req.body;
    console.log(`Handling invitation ${invitationId} with action ${action}`);

    const invitation = await Invitation.findById(invitationId)
      .populate("campaign")
      .session(session);

    if (!invitation) {
      return res.status(404).json({ message: "Invitation not found" });
    }

    // Verify the invitation belongs to the current user
    if (invitation.influencer.toString() !== req.user._id.toString()) {
      return res
        .status(403)
        .json({ message: "Not authorized to handle this invitation" });
    }

    console.log(`Updating invitation status to ${action}`);
    invitation.status = action;
    invitation.respondedAt = new Date();
    await invitation.save({ session });

    // Check and update campaign progress
    console.log(
      `Checking campaign progress for ${invitation.campaign._id} after invitation update`
    );
    const progressUpdated = await checkAndUpdateCampaignProgress(
      invitation.campaign._id,
      session
    );
    console.log(`Campaign progress updated: ${progressUpdated}`);

    await session.commitTransaction();
    res.json({ message: "Invitation handled successfully", invitation });
  } catch (error) {
    await session.abortTransaction();
    console.error("Error handling invitation:", error);
    res.status(500).json({ message: "Error handling invitation" });
  } finally {
    session.endSession();
  }
};

// @desc    Test sending a rejection notification
// @route   POST /api/campaigns/test-rejection
// @access  Private
const testRejectionNotification = asyncHandler(async (req, res) => {
  try {
    const { campaignId } = req.body;

    if (!campaignId) {
      return res.status(400).json({ message: "Campaign ID is required" });
    }

    const campaign = await Campaign.findById(campaignId);
    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" });
    }

    console.log("Found campaign:", campaign._id, "with brand:", campaign.brand);

    // Create a direct rejection notification
    const notification = await Notification.create({
      recipient: campaign.brand,
      type: "ALL_INVITATIONS_REJECTED",
      title: "All Invitations Rejected (Debug)",
      message: `All invitations for your campaign "${campaign.title}" have been rejected. You may want to invite more influencers or review your campaign details.`,
      data: {
        campaignId: campaign._id,
        rejectedCount: 2,
      },
    });

    console.log("Created test notification:", notification);

    res.json({
      success: true,
      campaign: campaign._id,
      brand: campaign.brand,
      notification,
    });
  } catch (error) {
    console.error("Error in testRejectionNotification:", error);
    res.status(500).json({
      message: "Error creating test notification",
      error: error.message,
    });
  }
});

// @desc    Recalculate and update all campaign statistics
// @route   POST /api/campaigns/recalculate-stats
// @access  Private/Admin
const recalculateCampaignStats = asyncHandler(async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    console.log("Starting campaign statistics recalculation");

    // Get all brands and influencers
    const brands = await Brand.find({}).session(session);
    const influencers = await Influencer.find({}).session(session);

    console.log(
      `Found ${brands.length} brands and ${influencers.length} influencers`
    );

    // Create lookup maps for faster access
    const brandMap = brands.reduce((map, brand) => {
      map[brand.brand.toString()] = brand;
      return map;
    }, {});
    const influencerMap = influencers.reduce((map, influencer) => {
      map[influencer.user.toString()] = influencer;
      return map;
    }, {});
    // Initialize empty stats for all brands and influencers
    for (const brand of brands) {
      brand.campaignStats = {
        totalCampaigns: 0,
        activeCampaigns: 0,
        completedCampaigns: 0,
        totalInfluencers: 0,
        totalReach: 0,
      };
    }
    for (const influencer of influencers) {
      influencer.campaignStats = {
        totalCampaigns: 0,
        completedCampaigns: 0,
        totalEarnings: 0,
        averageRating: 0,
      };
    }

    // Get all campaigns
    const campaigns = await Campaign.find({}).session(session);
    console.log(`Found ${campaigns.length} campaigns to process`);

    // Process each campaign and update relevant stats
    for (const campaign of campaigns) {
      const brandId = campaign.brand.toString();
      const brand = brandMap[brandId];

      if (brand) {
        console.log(
          `Updating stats for brand ${brandId} from campaign ${campaign._id}`
        );

        // Update brand stats based on campaign status
        brand.campaignStats.totalCampaigns++;

        if (campaign.status === "active") {
          brand.campaignStats.activeCampaigns++;
        } else if (campaign.status === "completed") {
          brand.campaignStats.completedCampaigns++;
        }

        // Get accepted applications
        const acceptedApplications = campaign.applications.filter(
          (app) => app.status === "accepted"
        );
        const influencerUserIds = acceptedApplications.map((app) =>
          app.influencer.toString()
        );

        console.log(
          `Campaign ${campaign._id} has ${influencerUserIds.length} accepted influencers`
        );

        brand.campaignStats.totalInfluencers += influencerUserIds.length;

        // Update stats for each involved influencer
        for (const influencerUserId of influencerUserIds) {
          const influencer = influencerMap[influencerUserId];

          if (influencer) {
            console.log(
              `Updating stats for influencer ${influencerUserId} from campaign ${campaign._id}`
            );

            // Update influencer stats
            influencer.campaignStats.totalCampaigns++;

            if (campaign.status === "completed") {
              influencer.campaignStats.completedCampaigns++;
              influencer.campaignStats.totalEarnings += campaign.budget || 0;
            }
          } else {
            console.log(`Influencer ${influencerUserId} not found in map`);
          }
        }
      } else {
        console.log(`Brand ${brandId} not found in map`);
      }
    }
    // Save all updated brands
    let updatedBrands = 0;
    for (const brand of brands) {
      console.log(`Saving brand ${brand.brand} stats:`, brand.campaignStats);
      await brand.save({ session });
      updatedBrands++;
    }
    // Save all updated influencers
    let updatedInfluencers = 0;
    for (const influencer of influencers) {
      console.log(
        `Saving influencer ${influencer.user} stats:`,
        influencer.campaignStats
      );
      await influencer.save({ session });
      updatedInfluencers++;
    }

    await session.commitTransaction();

    res.json({
      message: "Campaign statistics recalculated successfully",
      stats: {
        processedCampaigns: campaigns.length,
        updatedBrands,
        updatedInfluencers,
      },
    });
  } catch (error) {
    await session.abortTransaction();
    console.error("Error recalculating campaign stats:", error);
    res.status(500).json({
      message: "Error recalculating campaign statistics",
      error: error.message,
    });
  } finally {
    session.endSession();
  }
});

// @desc    Initiate payment from brand to influencer for a campaign
// @route   POST /api/campaigns/:id/pay
// @access  Private/Brand
const initiatePayment = asyncHandler(async (req, res) => {
  const campaignId = req.params.id;
  const brandId = req.user._id;
  const { influencerId, amount } = req.body;

  if (req.user.role !== "brand") {
    return res
      .status(403)
      .json({ message: "Only brands can initiate payment." });
  }

  let campaign = await Campaign.findById(campaignId);
  if (!campaign || String(campaign.brand) !== String(brandId)) {
    return res
      .status(404)
      .json({ message: "Campaign not found or not owned by brand." });
  }
  await syncCampaignStatus(campaign, { save: true });
  if (campaign.status === "completed" || campaign.status === "cancelled") {
    return res
      .status(400)
      .json({ message: "Campaign is completed. No further payments can be initiated." });
  }
  if (new Date() > new Date(campaign.endDate)) {
    return res
      .status(400)
      .json({ message: "Campaign has ended. No further payments can be initiated." });
  }

  const influencer = await User.findById(influencerId);
  if (!influencer) {
    return res.status(404).json({ message: "Influencer not found." });
  }

  const participantOk = await isAcceptedCampaignParticipant(
    campaign,
    influencerId
  );
  if (!participantOk) {
    return res.status(400).json({
      message:
        "This creator is not an accepted participant for this campaign.",
    });
  }

  await checkAndUpdateCampaignProgress(campaignId);
  campaign = await Campaign.findById(campaignId);
  await syncCampaignStatus(campaign, { save: true });

  if (campaign.status !== "payment") {
    return res.status(400).json({
      message: "Campaign is not in the payment stage yet.",
    });
  }

  const payGate = await creatorEligibleForBrandPayment(campaignId, influencerId);
  if (!payGate.ok) {
    return res.status(400).json({ message: payGate.message });
  }

  // Create Razorpay Order
  let order;
  try {
    order = await createRazorpayOrder({
      amount,
      campaignId,
      brandId,
      influencerId,
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: "Razorpay error", error: err.message });
  }

  // Create Payment record
  const payment = await Payment.create({
    campaign: campaignId,
    brand: brandId,
    influencer: influencerId,
    amount,
    status: "pending",
    razorpayOrderId: order.id,
    currency: "INR",
  });

  campaign.progress.payment = { status: "active", completedAt: null };
  await campaign.save();

  res.json({
    order,
    paymentId: payment._id,
    keyId: process.env.RAZORPAY_KEY_ID,
  });
});

// @desc    Razorpay webhook for payment confirmation
// @route   POST /api/campaigns/razorpay/webhook
// @access  Public
const razorpayWebhook = asyncHandler(async (req, res) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const crypto = require("crypto");
  const signature = req.headers["x-razorpay-signature"];
  const body = JSON.stringify(req.body);
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(body)
    .digest("hex");
  if (signature !== expectedSignature) {
    return res.status(400).send("Invalid signature");
  }
  const event = req.body;
  if (event.event === "payment.captured") {
    const paymentEntity = event.payload.payment.entity;
    const orderId = paymentEntity.order_id;
    const paymentDoc = await Payment.findOne({ razorpayOrderId: orderId });
    if (paymentDoc) {
      paymentDoc.status = "succeeded";
      paymentDoc.razorpayPaymentId = paymentEntity.id;
      await paymentDoc.save();
      const campaign = await Campaign.findById(paymentDoc.campaign);
      if (campaign) {
        const allPaid = await invitesAndPaymentsComplete(campaign);
        if (allPaid) {
          campaign.progress.payment = {
            status: "completed",
            completedAt: new Date(),
          };
          campaign.progress.completion = {
            status: "completed",
            completedAt: new Date(),
          };
          campaign.status = "completed";
        } else {
          campaign.progress.payment = {
            status: "active",
            completedAt: null,
          };
        }
        await campaign.save();
      }
      const camp = await Campaign.findById(paymentDoc.campaign).select("title");
      await Notification.create({
        recipient: paymentDoc.influencer,
        type: "PAYMENT_COMPLETED",
        title: "Payment completed",
        message: camp
          ? `Your payment for "${camp.title}" has been received and marked as done.`
          : "Your payment has been received and marked as done.",
        data: { campaignId: paymentDoc.campaign, amount: paymentDoc.amount },
      });
    }
  }
  res.json({ received: true });
});

// POST /api/payment/upload-receipt
exports.uploadPaymentReceipt = async (req, res) => {
  try {
    const { campaignId, creatorId, amount } = req.body;
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }
    const imagePath = req.file.path;
    // Get creator UPI ID
    const creator = await User.findById(creatorId);
    if (!creator || !creator.upiId) {
      fs.unlinkSync(imagePath);
      return res.status(400).json({ message: "Creator or UPI ID not found" });
    }
    // OCR with Tesseract.js
    const {
      data: { text },
    } = await Tesseract.recognize(imagePath, "eng");
    // Validate UPI ID and amount
    const upiMatch = text.includes(creator.upiId);
    const amountMatch = text.includes(amount.toString());
    // Update campaign payments array
    const campaign = await Campaign.findById(campaignId);
    if (!campaign) {
      fs.unlinkSync(imagePath);
      return res.status(404).json({ message: "Campaign not found" });
    }
    let paymentEntry = campaign.payments.find(
      (p) => p.creatorId.toString() === creatorId
    );
    if (!paymentEntry) {
      paymentEntry = { creatorId, isPaid: false, verifiedByOCR: false };
      campaign.payments.push(paymentEntry);
    }
    paymentEntry.receiptUrl = imagePath;
    paymentEntry.verifiedByOCR = upiMatch && amountMatch;
    paymentEntry.isPaid = upiMatch && amountMatch;
    if (paymentEntry.isPaid) paymentEntry.paidAt = new Date();
    await campaign.save();
    // Delete image after OCR
    fs.unlinkSync(imagePath);
    if (upiMatch && amountMatch) {
      // Notify creator
      await Notification.create({
        recipient: creatorId,
        type: "PAYMENT_COMPLETED",
        title: "Payment completed",
        message: `Your payment for "${campaign.title}" has been verified and marked as done.`,
        data: { campaignId, paidAt: paymentEntry.paidAt },
      });
    }
    if (upiMatch && amountMatch) {
      const allPaid = await invitesAndPaymentsComplete(campaign);
      if (allPaid) {
        campaign.status = "completed";
        campaign.progress.payment = {
          status: "completed",
          completedAt: new Date(),
        };
        campaign.progress.completion = {
          status: "completed",
          completedAt: new Date(),
        };
        await campaign.save();
        for (const payment of campaign.payments) {
          await Notification.create({
            recipient: payment.creatorId,
            type: "CAMPAIGN_COMPLETED",
            title: "Campaign Completed!",
            message: `The campaign ${campaign.title} has been marked as completed. Thank you for your participation!`,
            data: { campaignId: campaign._id, status: "completed" },
          });
        }
      }
      return res.json({ message: "Payment verified and marked as paid." });
    } else {
      return res.status(400).json({
        message:
          "OCR failed to verify UPI ID or amount. Please check the receipt.",
      });
    }
  } catch (error) {
    if (req.file && req.file.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res
      .status(500)
      .json({ message: error.message || "Failed to process payment receipt." });
  }
};

// POST /api/campaigns/payment/generate-qr
exports.generateUpiQr = async (req, res) => {
  try {
    const { creatorId, amount, campaignId } = req.body;
    if (!creatorId || amount == null || !campaignId) {
      return res.status(400).json({
        message: "creatorId, amount, and campaignId are required.",
      });
    }

    let campaign = await Campaign.findById(campaignId);
    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" });
    }
    if (String(campaign.brand) !== String(req.user._id)) {
      return res.status(403).json({ message: "Not authorized for this campaign." });
    }

    const participantOk = await isAcceptedCampaignParticipant(
      campaign,
      creatorId
    );
    if (!participantOk) {
      return res.status(400).json({
        message:
          "This creator is not an accepted participant for this campaign.",
      });
    }

    await checkAndUpdateCampaignProgress(campaignId);
    campaign = await Campaign.findById(campaignId);
    await syncCampaignStatus(campaign, { save: true });

    if (campaign.status !== "payment") {
      return res.status(400).json({
        message: "Campaign is not in the payment stage yet.",
      });
    }

    const payGate = await creatorEligibleForBrandPayment(campaignId, creatorId);
    if (!payGate.ok) {
      return res.status(400).json({ message: payGate.message });
    }

    const creator = await User.findById(creatorId);
    if (!creator || !creator.upiId) {
      return res.status(404).json({ message: "Creator or UPI ID not found" });
    }
    // Format UPI string with proper encoding and validation
    const upiId = creator.upiId.trim();
    const payeeName = creator.name.trim();
    const amountStr = amount.toString();

    // Create UPI string with proper formatting - using alternative format for better compatibility
    const upiString = `upi://pay?pa=${upiId}&pn=${encodeURIComponent(
      payeeName
    )}&am=${amountStr}&cu=INR&mc=0000&tr=CampaignPayment`;
    const qrDataUrl = await QRCode.toDataURL(upiString);
    res.json({ qrDataUrl, upiString });
  } catch (error) {
    res
      .status(500)
      .json({ message: error.message || "Failed to generate UPI QR code." });
  }
};

const getCampaignDetails = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findById(req.params.id);
  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }

  await syncCampaignStatus(campaign, { save: true });

  // Find the user's invitation for this campaign
  const userInvitation = await Invitation.findOne({
    campaign: campaign._id,
    influencer: req.user._id,
  });

  // Add userInvitation to the response
  const campaignData = {
    ...campaign.toObject(),
    userInvitation: userInvitation || null,
  };

  if (req.user.role === "influencer") {
    campaignData.influencerPaymentCompleted =
      await getInfluencerPaymentCompletedForCampaign(campaign, req.user._id);
  }

  res.json(campaignData);
});

module.exports = {
  getCampaigns,
  getCampaignById,
  createCampaign,
  applyToCampaign,
  reviewCampaignApplication,
  signCreatorContract,
  previewDraftContract,
  getContractPreview,
  updateCampaignProgress,
  updateCampaign,
  deleteCampaign,
  getCampaignUsers,
  updateCampaignStatus,
  getCompletedCampaigns,
  updateAllCampaignsProgress,
  checkAndUpdateCampaignProgress,
  handleInvitation,
  testRejectionNotification,
  recalculateCampaignStats,
  initiatePayment,
  razorpayWebhook,
  uploadPaymentReceipt: exports.uploadPaymentReceipt,
  generateUpiQr: exports.generateUpiQr,
  getCampaignDetails,
  getInfluencerPaymentCompletedForCampaign,
};
