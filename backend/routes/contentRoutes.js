const express = require("express");
const router = express.Router();
const { protect, isInfluencer, isBrand } = require("../middleware/authMiddleware");
const checkSuspension = require("../middleware/checkSuspension");
const {
  submitContent,
  getCampaignContent,
  getCampaignContentStats,
  addPublishedYoutubeUrl,
  syncYoutubeMetrics,
  reviewContent,
} = require("../controllers/contentController");

// Content submission routes
router.post("/submit", protect, checkSuspension, isInfluencer, submitContent);

// Route for getting all content for a campaign
router.get("/campaign/:campaignId", protect, checkSuspension, getCampaignContent);

// Route for getting content statistics for a campaign
router.get(
  "/campaign/:campaignId/stats",
  protect,
  checkSuspension,
  getCampaignContentStats
);

// Route for reviewing content (brands only)
router.put(
  "/:contentId/review",
  protect,
  checkSuspension,
  isBrand,
  reviewContent
);

// Refresh public YouTube stats (brand or submitter)
router.post(
  "/:contentId/sync-youtube-metrics",
  protect,
  checkSuspension,
  syncYoutubeMetrics
);

// Published YouTube link (creator, after approval)
router.put(
  "/:contentId/published-youtube",
  protect,
  checkSuspension,
  addPublishedYoutubeUrl
);

module.exports = router;
