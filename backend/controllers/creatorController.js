const User = require('../models/User');
const Influencer = require('../models/Influencer');
const Campaign = require('../models/Campaign');
const asyncHandler = require('express-async-handler');
const {
  scoreCreatorForCampaign,
  buildRequirementsFromCampaign,
  buildCreatorPayload,
} = require('../utils/creatorMatchScoring');

// @desc    Get all creators/influencers
// @route   GET /api/creators
// @access  Private
const getCreators = asyncHandler(async (req, res) => {
  const creators = await User.find({ role: 'influencer' })
    .select('-password')
    .lean();

  const creatorsWithDetails = await Promise.all(
    creators.map(async (creator) => {
      const influencer = await Influencer.findOne({ user: creator._id }).lean();
      return buildCreatorPayload(creator, influencer);
    })
  );

  res.json(creatorsWithDetails);
});

// @desc    Rank creators for a campaign (match scores + breakdown)
// @route   GET /api/creators/match/:campaignId
// @access  Private — campaign owner (brand) or admin
const getCreatorsForCampaign = asyncHandler(async (req, res) => {
  const campaign = await Campaign.findById(req.params.campaignId).lean();
  if (!campaign) {
    res.status(404);
    throw new Error('Campaign not found');
  }

  const brandId = campaign.brand?.toString?.() ?? String(campaign.brand);
  const isOwner = req.user._id.toString() === brandId;
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    res.status(403);
    throw new Error('Only the campaign brand owner can view ranked creator matches.');
  }

  const requirements = buildRequirementsFromCampaign(campaign);

  const users = await User.find({ role: 'influencer' }).select('-password').lean();
  const ranked = await Promise.all(
    users.map(async (user) => {
      const influencer = await Influencer.findOne({ user: user._id }).lean();
      const payload = buildCreatorPayload(user, influencer);
      const { matchScore, breakdown, matchTier } = scoreCreatorForCampaign(payload, requirements);
      return {
        ...payload,
        matchScore,
        breakdown,
        matchTier,
      };
    })
  );

  ranked.sort((a, b) => b.matchScore - a.matchScore);
  res.json({
    requirements,
    creators: ranked,
  });
});

module.exports = {
  getCreators,
  getCreatorsForCampaign,
};
