const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const checkSuspension = require("../middleware/checkSuspension");
const { contactAdmin, chatbotReply } = require("../controllers/contactController");

router.post("/contact-admin", protect, checkSuspension, contactAdmin);
router.post("/chatbot", chatbotReply);

module.exports = router;
