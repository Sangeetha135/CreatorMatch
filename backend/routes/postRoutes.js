const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const checkSuspension = require("../middleware/checkSuspension");
const {
  createPost,
  getAllPosts,
  toggleLike,
  deletePost,
  recordShare,
} = require("../controllers/postController");

// Protected routes
router.post("/", protect, checkSuspension, createPost);
router.get("/", protect, checkSuspension, getAllPosts);
router.put("/:id/like", protect, checkSuspension, toggleLike);
router.delete("/:id", protect, checkSuspension, deletePost);
router.post("/:id/share", protect, checkSuspension, recordShare);

module.exports = router;
