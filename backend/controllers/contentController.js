const asyncHandler = require("express-async-handler");
const Campaign = require("../models/Campaign");
const Content = require("../models/Content");
const Invitation = require("../models/Invitation");
const Notification = require("../models/Notification");
const User = require("../models/User");
const Influencer = require("../models/Influencer");
const {
  checkAndUpdateCampaignProgress,
  getInfluencerPaymentCompletedForCampaign,
} = require("./campaignController");
const {
  ALLOWED_CONTENT_URL_TYPES,
  normalizeContentUrl,
  contentUrlMatchesUrlType,
} = require("../utils/contentUrlValidation");
const { extractYoutubeVideoId } = require("../utils/extractYoutubeVideoId");
const {
  syncYoutubeMetricsForContent,
  getYoutubeVideoIdForMetrics,
} = require("../utils/youtubeContentMetrics");

// @desc    Submit content for a campaign
// @route   POST /api/content/submit
// @access  Private/Influencer
const submitContent = asyncHandler(async (req, res) => {
  const { campaignId, contentUrl, urlType, description } = req.body;

  if (!contentUrl || !urlType || !description) {
    res.status(400);
    throw new Error("Please provide all required fields");
  }

  if (!ALLOWED_CONTENT_URL_TYPES.includes(urlType)) {
    res.status(400);
    throw new Error("Invalid URL type");
  }

  const normalizedUrl = normalizeContentUrl(contentUrl);
  if (!normalizedUrl) {
    res.status(400);
    throw new Error("Please enter a valid URL");
  }
  if (!contentUrlMatchesUrlType(contentUrl, urlType)) {
    res.status(400);
    throw new Error(
      "The link does not match the selected URL type. Pick the type that matches where the link is hosted (e.g. Instagram links when URL Type is Instagram)."
    );
  }

  if (urlType === "youtube") {
    res.status(400);
    throw new Error(
      "Do not submit a YouTube link for review. Use Google Drive, Dropbox, OneDrive, or another option for your draft or preview. After the brand approves, you will add your public YouTube video link from Accepted Campaigns."
    );
  }

  // Start a session for transaction
  const session = await Campaign.startSession();
  session.startTransaction();

  try {
    // Find the campaign and populate brand details
    const campaign = await Campaign.findById(campaignId)
      .populate("brand", "name email")
      .session(session);

    if (!campaign) {
      throw new Error("Campaign not found");
    }
    if (campaign.status === "completed" || campaign.status === "cancelled") {
      throw new Error("Campaign is completed. No more content can be submitted.");
    }
    // `payment` = campaign moved to payout phase (often because another creator finished) —
    // other accepted creators may still owe deliverables; only block non-running states.
    const openForSubmissions = ["active", "payment"].includes(campaign.status);
    if (!openForSubmissions) {
      throw new Error(
        "Content can only be submitted while the campaign is open. This campaign is not accepting submissions right now."
      );
    }
    if (new Date() > new Date(campaign.endDate)) {
      throw new Error("Campaign has ended. No more content can be submitted.");
    }

    let isAuthorized = campaign.applications.some(
      (app) =>
        app.influencer.toString() === req.user._id.toString() &&
        app.status === "accepted"
    );

    if (!isAuthorized) {
      const inv = await Invitation.findOne({
        campaign: campaignId,
        influencer: req.user._id,
        status: "accepted",
      })
        .select("_id")
        .session(session);
      isAuthorized = !!inv;
    }

    if (!isAuthorized) {
      throw new Error("Not authorized to submit content for this campaign");
    }

    if (await getInfluencerPaymentCompletedForCampaign(campaign, req.user._id)) {
      throw new Error(
        "Payment has already been completed for you on this campaign. Further content cannot be submitted."
      );
    }

    const requiredDeliverables = Math.max(
      1,
      Number(campaign.numberOfDeliverables) || 1
    );
    const inFlightCount = await Content.countDocuments({
      campaign: campaignId,
      creator: req.user._id,
      status: { $in: ["submitted", "approved"] },
    }).session(session);

    if (inFlightCount >= requiredDeliverables) {
      throw new Error(
        `This campaign allows ${requiredDeliverables} deliverable(s) per creator. You already have ${inFlightCount} in review or approved. Wait for the brand to review, or if one was rejected you can submit again.`
      );
    }

    // Create content submission (YouTube link is added only after brand approval)
    const content = await Content.create(
      [
        {
          campaign: campaignId,
          creator: req.user._id,
          brand: campaign.brand._id,
          contentUrl: normalizedUrl,
          description,
          platform:
            urlType === "instagram"
              ? "Instagram"
              : "Other",
          deliverableType: "video", // Default type
          urlType,
          status: "submitted",
          submittedAt: new Date(),
        },
      ],
      { session }
    );

    // Update campaign progress if needed
    if (campaign.progress.content.status !== "completed") {
      campaign.progress.content = {
        status: "active",
        completedAt: null,
      };
      await campaign.save({ session });
    }

    // Create notification for brand
    await Notification.create(
      [
        {
          recipient: campaign.brand._id,
          type: "CONTENT_SUBMITTED",
          title: "New Content Submission",
          message: `${req.user.name} has submitted content for campaign: ${campaign.title}`,
          data: {
            campaignId: campaign._id,
            contentId: content[0]._id,
            content: content[0],
            creatorId: req.user._id,
            urlType,
            contentUrl,
            campaignTitle: campaign.title,
            creatorName: req.user.name,
          },
        },
      ],
      { session }
    );

    // Emit real-time notification count update to brand
    const io = req.app.get("io");
    if (io) {
      io.to(campaign.brand._id.toString()).emit("newNotification", {});
    }

    await session.commitTransaction();

    const createdId = content[0]._id;

    const populated = await Content.findById(createdId).populate(
      "creator",
      "name email profilePicture upiId profilePictureUrl"
    );
    res.status(201).json(populated || content[0]);
  } catch (error) {
    console.error("Content submission error:", error);
    await session.abortTransaction();
    res.status(400);
    throw error;
  } finally {
    session.endSession();
  }
});

// @desc    Get content for a campaign
// @route   GET /api/content/campaign/:campaignId
// @access  Private
const getCampaignContent = asyncHandler(async (req, res) => {
  const { campaignId } = req.params;

  const campaign = await Campaign.findById(campaignId);
  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }

  // Check authorization
  if (
    req.user.role === "brand" &&
    campaign.brand.toString() !== req.user._id.toString()
  ) {
    res.status(403);
    throw new Error("Not authorized to view this campaign's content");
  }

  if (req.user.role === "influencer") {
    const appOk = campaign.applications.some(
      (app) =>
        app.influencer.toString() === req.user._id.toString() &&
        app.status === "accepted"
    );
    if (!appOk) {
      const inv = await Invitation.findOne({
        campaign: campaignId,
        influencer: req.user._id,
        status: "accepted",
      })
        .select("_id")
        .lean();
      if (!inv) {
        res.status(403);
        throw new Error("Not authorized to view this campaign's content");
      }
    }
  }

  const contentQuery = { campaign: campaignId };
  if (req.user.role === "influencer") {
    contentQuery.creator = req.user._id;
  }

  const content = await Content.find(contentQuery)
    .populate("creator", "name email profilePicture profilePictureUrl upiId")
    .sort("-createdAt");

  console.log(
    "Content with populated creators:",
    content.map((c) => ({
      id: c._id,
      creator: {
        id: c.creator._id,
        name: c.creator.name,
        email: c.creator.email,
        upiId: c.creator.upiId,
      },
      status: c.status,
    }))
  );

  res.json(content);
});

// @desc    Get content statistics for a campaign
// @route   GET /api/content/campaign/:campaignId/stats
// @access  Private
const getCampaignContentStats = asyncHandler(async (req, res) => {
  const { campaignId } = req.params;

  const campaign = await Campaign.findById(campaignId);
  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }

  // Check authorization
  if (
    req.user.role === "brand" &&
    campaign.brand.toString() !== req.user._id.toString()
  ) {
    res.status(403);
    throw new Error("Not authorized to view this campaign's content");
  }

  if (req.user.role === "influencer") {
    const appOk = campaign.applications.some(
      (app) =>
        app.influencer.toString() === req.user._id.toString() &&
        app.status === "accepted"
    );
    if (!appOk) {
      const inv = await Invitation.findOne({
        campaign: campaignId,
        influencer: req.user._id,
        status: "accepted",
      })
        .select("_id")
        .lean();
      if (!inv) {
        res.status(403);
        throw new Error("Not authorized to view this campaign's content");
      }
    }
  }

  const statsContentQuery = { campaign: campaignId };
  if (req.user.role === "influencer") {
    statsContentQuery.creator = req.user._id;
  }

  const content = await Content.find(statsContentQuery)
    .populate("creator", "name email profilePicture profilePictureUrl upiId")
    .sort("-createdAt");

  // Get accepted influencers for this campaign
  const acceptedInfluencers = campaign.applications
    .filter((app) => app.status === "accepted")
    .map((app) => app.influencer.toString());

  // Group content by creator to get latest submission per creator
  const latestContentByCreator = content.reduce((acc, curr) => {
    if (
      !acc[curr.creator._id.toString()] ||
      new Date(curr.createdAt) >
        new Date(acc[curr.creator._id.toString()].createdAt)
    ) {
      acc[curr.creator._id.toString()] = curr;
    }
    return acc;
  }, {});

  const stats = {
    total: acceptedInfluencers.length,
    submitted: Object.keys(latestContentByCreator).length,
    approved: Object.values(latestContentByCreator).filter(
      (c) => c.status === "approved"
    ).length,
    rejected: Object.values(latestContentByCreator).filter(
      (c) => c.status === "rejected"
    ).length,
    pending: Object.values(latestContentByCreator).filter(
      (c) => c.status === "submitted"
    ).length,
    allApproved: acceptedInfluencers.every((id) => {
      const c = latestContentByCreator[id];
      return c && c.status === "approved";
    }),
    contentByStatus: {
      approved: Object.values(latestContentByCreator).filter(
        (c) => c.status === "approved"
      ),
      rejected: Object.values(latestContentByCreator).filter(
        (c) => c.status === "rejected"
      ),
      submitted: Object.values(latestContentByCreator).filter(
        (c) => c.status === "submitted"
      ),
      draft: Object.values(latestContentByCreator).filter(
        (c) => c.status === "draft"
      ),
    },
  };

  res.json(stats);
});

// @desc    Add public YouTube URL after brand approved the deliverable (for analytics)
// @route   PUT /api/content/:contentId/published-youtube
// @access  Private (submitter only; content must be approved)
const addPublishedYoutubeUrl = asyncHandler(async (req, res) => {
  const { contentId } = req.params;
  const raw =
    typeof req.body?.publishedYoutubeUrl === "string"
      ? req.body.publishedYoutubeUrl.trim()
      : "";
  if (!raw) {
    res.status(400);
    throw new Error("publishedYoutubeUrl is required");
  }

  const normalized = normalizeContentUrl(raw);
  if (!normalized || !contentUrlMatchesUrlType(normalized, "youtube")) {
    res.status(400);
    throw new Error("Please provide a valid YouTube video URL");
  }

  const vid = extractYoutubeVideoId(normalized);
  if (!vid) {
    res.status(400);
    throw new Error("Could not read a video ID from that YouTube URL");
  }

  const content = await Content.findById(contentId);
  if (!content) {
    res.status(404);
    throw new Error("Content not found");
  }

  if (content.creator.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Only the creator can add the published YouTube link");
  }

  if (content.status !== "approved") {
    res.status(400);
    throw new Error(
      "Add your public YouTube link only after the brand approves this submission."
    );
  }

  const campaign = await Campaign.findById(content.campaign);
  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }

  content.publishedYoutubeUrl = normalized;
  content.publishedYoutubeVideoId = vid;
  content.publishedYoutubeAddedAt = new Date();
  await content.save();

  try {
    const fresh = await Content.findById(contentId);
    if (fresh) {
      await syncYoutubeMetricsForContent(fresh);
    }
  } catch (syncErr) {
    console.warn("YouTube sync after published URL:", syncErr.message);
  }

  try {
    await Notification.create([
      {
        recipient: campaign.brand,
        type: "PUBLISHED_YOUTUBE_ADDED",
        title: "Creator added YouTube link",
        message: `${req.user.name} added the public YouTube video for "${campaign.title}".`,
        data: {
          campaignId: campaign._id,
          contentId: content._id,
          publishedYoutubeUrl: normalized,
        },
      },
    ]);
    const io = req.app.get("io");
    if (io) {
      io.to(campaign.brand.toString()).emit("newNotification", {});
    }
  } catch (notifyErr) {
    console.warn("Notification after published YouTube URL:", notifyErr.message);
  }

  const populated = await Content.findById(contentId).populate(
    "creator",
    "name email profilePicture upiId profilePictureUrl"
  );
  res.json(populated);
});

// @desc    Refresh public YouTube stats for a submitted video (API key)
// @route   POST /api/content/:contentId/sync-youtube-metrics
// @access  Private (brand owner of campaign or submitter)
const syncYoutubeMetrics = asyncHandler(async (req, res) => {
  const { contentId } = req.params;

  const content = await Content.findById(contentId);
  if (!content) {
    res.status(404);
    throw new Error("Content not found");
  }

  if (!getYoutubeVideoIdForMetrics(content)) {
    res.status(400);
    throw new Error(
      "No public YouTube video linked yet. The creator adds this after you approve their deliverable."
    );
  }

  const campaign = await Campaign.findById(content.campaign);
  if (!campaign) {
    res.status(404);
    throw new Error("Campaign not found");
  }

  const isBrandOwner =
    req.user.role === "brand" &&
    campaign.brand.toString() === req.user._id.toString();
  const isSubmitter =
    content.creator.toString() === req.user._id.toString();

  if (!isBrandOwner && !isSubmitter) {
    res.status(403);
    throw new Error("Not authorized to refresh this content");
  }

  const result = await syncYoutubeMetricsForContent(content);
  const updated = await Content.findById(contentId).populate(
    "creator",
    "name email profilePicture upiId profilePictureUrl"
  );

  if (result.skipped && result.reason === "no_youtube_video") {
    res.status(400).json({
      message:
        "No YouTube video to sync. Add a published YouTube link first (after approval).",
      content: updated,
      result,
    });
    return;
  }

  let message = "YouTube stats updated";
  if (result.error === "no_api_key") {
    message =
      result.message ||
      "YouTube API key not configured (set YOUTUBE_API_KEY on the server).";
  } else if (result.error === "not_found") {
    message = result.message || "Video not found or not public.";
  } else if (result.error === "no_video_id") {
    message = "Could not read a video ID from the URL.";
  } else if (result.error === "fetch_failed") {
    message = result.message || "Could not refresh YouTube stats.";
  }

  res.json({
    message,
    content: updated,
    result,
  });
});

// @desc    Review content submission
// @route   PUT /api/content/:contentId/review
// @access  Private/Brand
const reviewContent = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const feedbackRaw =
    typeof req.body?.feedback === "string" ? req.body.feedback.trim() : "";
  const { contentId } = req.params;

  if (!contentId) {
    res.status(400);
    throw new Error("Content ID is required");
  }

  const session = await Content.startSession();
  session.startTransaction();

  try {
    const content = await Content.findById(contentId)
      .populate("campaign")
      .populate("creator", "name email")
      .session(session);

    if (!content) {
      throw new Error("Content not found");
    }

    // Verify that the user is the brand owner of the campaign
    if (content.campaign.brand.toString() !== req.user._id.toString()) {
      throw new Error("Not authorized to review this content");
    }

    // Update content status
    content.status = status;
    content.reviewedAt = new Date();
    if (status === "rejected") {
      content.feedback = feedbackRaw;
    } else if (status === "approved") {
      content.feedback = "";
    }
    await content.save({ session });

    console.log(`Content ${contentId} status updated to ${status}`);

    // Get the campaign ID for updating progress
    const campaignId = content.campaign._id;

    // If content is approved, add to payment tracking
    if (status === "approved") {
      const campaign = await Campaign.findById(content.campaign._id)
        .populate("applications.influencer")
        .session(session);

      // Add this creator to payment tracking if not already present
      const existingPayment = campaign.payments.find(
        (p) => p.creatorId.toString() === content.creator._id.toString()
      );

      if (!existingPayment) {
        campaign.payments.push({
          creatorId: content.creator._id,
          isPaid: false,
          verifiedByOCR: false,
          receiptUrl: null,
          paidAt: null,
          underAdminReview: false,
        });
      }

      await campaign.save({ session });

      const requiredDeliverables = Math.max(
        1,
        Number(campaign.numberOfDeliverables) || 1
      );
      const approvedForCreator = await Content.countDocuments({
        campaign: campaign._id,
        creator: content.creator._id,
        status: "approved",
      }).session(session);
      const remaining = Math.max(0, requiredDeliverables - approvedForCreator);

      const influencerMessage =
        remaining > 0
          ? `Your deliverable was approved (${approvedForCreator} of ${requiredDeliverables} complete for "${campaign.title}"). ${remaining} more required before this campaign is fully complete on your side.`
          : `All required deliverables are approved for "${campaign.title}". Payment will be processed soon.`;

      await Notification.create(
        [
          {
            recipient: content.creator._id,
            type: "CONTENT_APPROVED",
            title: "Deliverable approved",
            message: influencerMessage,
            data: {
              campaignId: campaign._id,
              contentId: content._id,
              status: status,
              approvedCount: approvedForCreator,
              requiredDeliverables,
              remainingDeliverables: remaining,
            },
          },
        ],
        { session }
      );

      // Mark CONTENT_SUBMITTED notification as resolved (so brand no longer sees Approve/Reject)
      const contentIdStr = content._id.toString();
      const brandId = campaign.brand._id;
      await Notification.updateMany(
        {
          type: "CONTENT_SUBMITTED",
          recipient: brandId,
          $or: [
            { "data.contentId": content._id },
            { "data.contentId": contentIdStr },
            {
              "data.campaignId": campaignId,
              "data.creatorId": content.creator._id,
            },
          ],
        },
        { $set: { resolvedAt: new Date(), resolution: "content_approved" } },
        { session }
      );

      if (remaining > 0) {
        await Notification.create(
          [
            {
              recipient: campaign.brand._id,
              type: "CONTENT_DELIVERABLE_PROGRESS",
              title: "Deliverable approved — more pending",
              message: `${content.creator.name}: ${approvedForCreator} of ${requiredDeliverables} deliverable(s) approved for "${campaign.title}". ${remaining} still required from this influencer.`,
              data: {
                campaignId: campaign._id,
                influencerId: content.creator._id,
                approvedCount: approvedForCreator,
                requiredDeliverables,
                remainingDeliverables: remaining,
              },
            },
          ],
          { session }
        );
      } else {
        // Only send per-creator payment notification once — skip if already sent for this creator.
        const existingPaymentNotif = await Notification.findOne({
          type: "PAYMENT_REQUIRED",
          recipient: campaign.brand._id,
          "data.campaignId": campaign._id,
          "data.influencerId": content.creator._id,
          resolvedAt: null,
        }).session(session);

        if (!existingPaymentNotif) {
          await Notification.create(
            [
              {
                recipient: campaign.brand._id,
                type: "PAYMENT_REQUIRED",
                title: "Payment required",
                message: `All deliverables from ${content.creator.name} for "${campaign.title}" are approved. Please process payment.`,
                data: {
                  campaignId: campaign._id,
                  influencerId: content.creator._id,
                },
              },
            ],
            { session }
          );
        }
      }
    } else if (status === "rejected") {
      const campaignForPayment = await Campaign.findById(
        content.campaign._id
      ).session(session);
      if (campaignForPayment?.payments?.length) {
        const creatorStr = content.creator._id.toString();
        campaignForPayment.payments = campaignForPayment.payments.filter(
          (p) => p.creatorId.toString() !== creatorStr
        );
        await campaignForPayment.save({ session });
      }

      // Create rejection notification
      const rejectMsg = feedbackRaw
        ? `Your content for campaign "${content.campaign.title}" requires changes. Feedback: ${feedbackRaw}`
        : `Your content for campaign "${content.campaign.title}" requires changes.`;
      await Notification.create(
        [
          {
            recipient: content.creator._id,
            type: "CONTENT_REJECTED",
            title: "Content Needs Revision",
            message: rejectMsg,
            data: {
              campaignId: content.campaign._id,
              contentId: content._id,
              campaignTitle: content.campaign.title,
              status: status,
              feedback: feedbackRaw || undefined,
            },
          },
        ],
        { session }
      );
    }

    // Call the campaign progress update function
    await checkAndUpdateCampaignProgress(campaignId, session);

    await session.commitTransaction();
    res.json(content);
  } catch (error) {
    await session.abortTransaction();
    res.status(400);
    throw error;
  } finally {
    session.endSession();
  }
});

// Create new content
const createContent = async (req, res) => {
  try {
    const {
      campaignId,
      deliverableType,
      platform,
      contentUrl,
      thumbnailUrl,
      caption,
      hashtags,
      mentions,
    } = req.body;

    // Verify campaign exists and user is part of it
    const campaign = await Campaign.findById(campaignId);
    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" });
    }

    if (!campaign.influencers.includes(req.user._id)) {
      return res
        .status(403)
        .json({
          message: "You are not authorized to submit content for this campaign",
        });
    }

    const content = await Content.create({
      campaign: campaignId,
      creator: req.user._id,
      deliverableType,
      platform,
      contentUrl,
      thumbnailUrl,
      caption,
      hashtags,
      mentions,
    });

    await content.populate("creator", "name email profileImage");
    await content.populate("campaign", "title brand");

    res.status(201).json(content);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Get content created by the logged-in user
const getMyContent = async (req, res) => {
  try {
    const content = await Content.find({ creator: req.user._id })
      .populate("campaign", "title brand")
      .sort("-createdAt");

    res.json(content);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Update content status
const updateContentStatus = async (req, res) => {
  try {
    const { contentId } = req.params;
    const { status, feedback } = req.body;

    const content = await Content.findById(contentId);
    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    // Verify user is authorized (campaign owner or content creator)
    const campaign = await Campaign.findById(content.campaign);
    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" });
    }

    const isAuthorized =
      campaign.brand.equals(req.user._id) ||
      content.creator.equals(req.user._id);
    if (!isAuthorized) {
      return res
        .status(403)
        .json({ message: "Not authorized to update this content" });
    }

    content.status = status;
    if (feedback) {
      content.feedback = feedback;
    }

    if (status === "published") {
      content.publishedAt = new Date();
    }

    await content.save();
    await content.populate("creator", "name email profileImage");
    await content.populate("campaign", "title brand");

    res.json(content);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Update content metrics
const updateMetrics = async (req, res) => {
  try {
    const { contentId } = req.params;
    const { metrics } = req.body;

    const content = await Content.findById(contentId);
    if (!content) {
      return res.status(404).json({ message: "Content not found" });
    }

    // Only content creator can update metrics
    if (!content.creator.equals(req.user._id)) {
      return res
        .status(403)
        .json({ message: "Not authorized to update metrics" });
    }

    content.metrics = { ...content.metrics, ...metrics };
    await content.save();

    res.json(content);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

module.exports = {
  submitContent,
  getCampaignContent,
  getCampaignContentStats,
  addPublishedYoutubeUrl,
  syncYoutubeMetrics,
  reviewContent,
  createContent,
  getMyContent,
  updateContentStatus,
  updateMetrics,
};
