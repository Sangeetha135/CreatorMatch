const express = require("express");
const {
  followUser,
  unfollowUser,
  getFollowing,
  getFollowers,
  getFollowStatus,
} = require("../controllers/followController");
const auth = require("../middleware/auth");

const router = express.Router();

// Follow a user
router.post("/follow/:userId", auth, followUser);

// Unfollow a user
router.delete("/unfollow/:userId", auth, unfollowUser);

// Get following list
router.get("/following/:userId", auth, getFollowing);

// Get followers list
router.get("/followers/:userId", auth, getFollowers);

// Check follow status
router.get("/follow-status/:userId", auth, getFollowStatus);

module.exports = router;
