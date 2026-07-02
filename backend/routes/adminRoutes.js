// Admin API routes for managing users, campaigns, reports, payments, contracts
// All routes are protected using isAuthenticated and isAdmin middleware

const express = require("express");
const {
  getAllUsers,
  suspendUser,
  deleteUser,
  getAnalyticsData,
  getReports,
  handleReport,
  getAllCampaigns,
  updateCampaign,
  getPaymentLogs,
  handlePayment,
  getAllReceiptPayments,
  getEscalatedReceiptPayments,
  getPaymentIssues,
  resolvePaymentIssue,
  getBotLogs,
  handleSuspiciousAccount,
  getContracts,
  handleContractDispute,
  manageContracts,
  getContactMessages,
  markContactMessageRead,
} = require("../controllers/adminController");
const { isAuthenticated, isAdmin } = require("../middleware/isAdmin");

const router = express.Router();

// 🔐 User Management
router.get("/users", isAuthenticated, isAdmin, getAllUsers);
router.put("/users/:id/suspend", isAuthenticated, isAdmin, suspendUser);
router.delete("/users/:id/delete", isAuthenticated, isAdmin, deleteUser);

// 📊 Analytics Dashboard
router.get("/analytics", isAuthenticated, isAdmin, getAnalyticsData);

// 🚩 Reports Moderation
router.get("/reports", isAuthenticated, isAdmin, getReports);
router.put("/reports/:id/handle", isAuthenticated, isAdmin, handleReport);

// 📁 Campaign Oversight
router.get("/campaigns", isAuthenticated, isAdmin, getAllCampaigns);
router.put("/campaigns/:id/update", isAuthenticated, isAdmin, updateCampaign);

// 💳 Payments (specific paths before parameterized to avoid 404)
router.get("/payments/receipts/escalated", isAuthenticated, isAdmin, getEscalatedReceiptPayments);
router.get("/payments/receipts", isAuthenticated, isAdmin, getAllReceiptPayments);
router.get("/payments/:paymentId/receipt-image", isAuthenticated, isAdmin, require("../controllers/adminController").serveReceiptImage);
router.get("/payments", isAuthenticated, isAdmin, getPaymentLogs);
router.get("/payment-issues", isAuthenticated, isAdmin, getPaymentIssues);
router.put("/payment-issues/:id/resolve", isAuthenticated, isAdmin, resolvePaymentIssue);
router.put("/payments/:id/handle", isAuthenticated, isAdmin, handlePayment);

// 🤖 Bot Detection
router.get("/bot-logs", isAuthenticated, isAdmin, getBotLogs);
router.put(
  "/bot-logs/:id/handle",
  isAuthenticated,
  isAdmin,
  handleSuspiciousAccount
);

// 💬 Contact Messages
router.get("/contact-messages", isAuthenticated, isAdmin, getContactMessages);
router.put("/contact-messages/:id/read", isAuthenticated, isAdmin, markContactMessageRead);

// 📜 Contract Management
router.get("/contracts", isAuthenticated, isAdmin, getContracts);
router.put(
  "/contracts/:id/dispute",
  isAuthenticated,
  isAdmin,
  handleContractDispute
);

module.exports = router;
