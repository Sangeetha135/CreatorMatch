const express = require('express');
const router = express.Router();
const { protect, isAdmin } = require('../middleware/authMiddleware');
const {
    uploadReceipt,
    getPaymentVerification,
    getMyPayments,
    adminReviewPayment,
    raisePaymentIssue,
} = require('../controllers/paymentController');

// @route   POST /api/payments/upload-receipt
// @desc    Upload receipt and verify
// @access  Private
router.post('/upload-receipt', protect, uploadReceipt);

// @route   POST /api/payments/raise-issue
// @desc    Influencer reports not receiving payment
// @access  Private
router.post('/raise-issue', protect, raisePaymentIssue);

// @route   GET /api/payments/my-payments
// @desc    Get payments for logged-in influencer (for raising issues)
// @access  Private
router.get('/my-payments', protect, getMyPayments);

// @route   GET /api/payments/:paymentId/verification
// @desc    Get payment verification status
// @access  Private
router.get('/:paymentId/verification', protect, getPaymentVerification);

// @route   PUT /api/payments/:paymentId/admin-review
// @desc    Admin review payment (for escalated payments)
// @access  Private/Admin
router.put('/:paymentId/admin-review', protect, isAdmin, adminReviewPayment);

module.exports = router; 