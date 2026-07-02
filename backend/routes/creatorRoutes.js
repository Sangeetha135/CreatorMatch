const express = require("express");
const router = express.Router();
const {
  getCreators,
  getCreatorsForCampaign,
} = require("../controllers/creatorController");
const { protect } = require("../middleware/authMiddleware");
const checkSuspension = require("../middleware/checkSuspension");

// Get all creators
router.route("/").get(protect, checkSuspension, getCreators);

// Ranked match for a specific campaign (owner or admin)
router
  .route("/match/:campaignId")
  .get(protect, checkSuspension, getCreatorsForCampaign);

module.exports = router;
