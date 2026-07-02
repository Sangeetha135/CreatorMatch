const express = require("express");
const router = express.Router();
const {
  registerBrand,
  registerInfluencer,
  loginUser,
  verifyEmailAndProceed,
  verifyEmail,
  resendVerificationCode,
  register,
  login,
  getProfile,
  updateProfile,
  uploadProfileAvatar,
  serveProfileAvatar,
  changePassword,
  updateSocialMediaData,
  updateAnalytics,
  forgotPassword,
  resetPassword,
  searchUsers,
  getUserProfile,
  getCampaignStats,
} = require("../controllers/userController");
const { protect } = require("../middleware/authMiddleware");
const auth = require("../middleware/auth");
const checkSuspension = require("../middleware/checkSuspension");
const multer = require("multer");

// Store avatars in memory — saved to MongoDB, no disk writes needed.
const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) return cb(null, true);
    cb(new Error("Only image files are allowed for avatars"));
  },
});

// Public routes
router.post("/register/brand", registerBrand);
router.post("/register/influencer", registerInfluencer);
router.post("/login", loginUser);
router.post("/verify-email", verifyEmail);
router.post("/verify-email-proceed", verifyEmailAndProceed);
router.post("/resend-verification", resendVerificationCode);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.get("/search", searchUsers);

// Protected routes - with suspension check
router.get("/profile", protect, checkSuspension, getProfile);
router.put("/profile", protect, checkSuspension, updateProfile);
router.post(
  "/profile/avatar",
  protect,
  checkSuspension,
  uploadAvatar.single("avatar"),
  uploadProfileAvatar
);
router.put("/change-password", protect, checkSuspension, changePassword);

// Social media and analytics routes
router.put("/social-media", protect, checkSuspension, updateSocialMediaData);
router.put("/analytics", protect, checkSuspension, updateAnalytics);

// Campaign statistics route
router.get(
  "/campaign-stats/:userId",
  protect,
  checkSuspension,
  getCampaignStats
);

// Get user profile by ID
router.get("/profile/:userId", getUserProfile);

// Serve a user's profile picture stored in MongoDB (public — no auth needed for display)
router.get("/:userId/avatar", serveProfileAvatar);

module.exports = router;
