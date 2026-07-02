const asyncHandler = require('express-async-handler');
const Payment = require('../models/Payment');
const Campaign = require('../models/Campaign');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { simpleVerifyReceipt } = require('../utils/simpleVerification');
const { syncCampaignStatus } = require('../utils/campaignStatus');
const multer = require('multer');
const path = require('path');

// Store receipts in memory — saved to MongoDB, no local disk writes.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif/;
        const extOk = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimeOk = allowedTypes.test(file.mimetype);
        if (mimeOk && extOk) return cb(null, true);
        cb(new Error('Only image files are allowed!'));
    }
});

// @desc    Upload receipt and verify with AI
// @route   POST /api/payments/upload-receipt
// @access  Private
const uploadReceipt = asyncHandler(async (req, res) => {
    upload.single('receipt')(req, res, async (err) => {
        if (err) {
            return res.status(400).json({ message: err.message });
        }

        if (!req.file) {
            return res.status(400).json({ message: 'Please upload a receipt image' });
        }

        const { campaignId, influencerId, amount } = req.body;

        if (!campaignId || !influencerId || !amount) {
            return res.status(400).json({ message: 'Missing required fields' });
        }

        try {
            // Get campaign and influencer details
            const campaign = await Campaign.findById(campaignId)
                .populate('brand', 'name email')
                .populate('applications.influencer', 'name email upiId');

            if (!campaign) {
                return res.status(404).json({ message: 'Campaign not found' });
            }
            await syncCampaignStatus(campaign, { save: true });
            if (campaign.status === 'completed' || campaign.status === 'cancelled') {
                return res.status(400).json({ message: 'Campaign is completed. Receipt upload is not allowed.' });
            }
            if (new Date() > new Date(campaign.endDate)) {
                return res.status(400).json({ message: 'Campaign has ended. Receipt upload is not allowed.' });
            }

            const influencer = campaign.applications
                .find(app => app.influencer._id.toString() === influencerId)
                ?.influencer;

            if (!influencer) {
                return res.status(404).json({ message: 'Influencer not found in campaign' });
            }

            // Expected payment details
            const expectedDetails = {
                upiId: influencer.upiId,
                payeeName: influencer.name,
                amount: parseFloat(amount),
                campaignTitle: campaign.title
            };

            console.log('Expected payment details:', expectedDetails);

            // Verify receipt with simple matching — pass buffer (no disk path needed)
            const verificationResult = await simpleVerifyReceipt(req.file.buffer, expectedDetails, req.file.originalname);

            // Create or update payment record
            let payment = await Payment.findOne({
                campaign: campaignId,
                influencer: influencerId,
                brand: req.user._id
            });

            if (!payment) {
                payment = new Payment({
                    campaign: campaignId,
                    influencer: influencerId,
                    brand: req.user._id,
                    amount: parseFloat(amount),
                    status: 'pending'
                });
            }

            // Store receipt binary in MongoDB — no local disk writes.
            payment.receiptData = req.file.buffer;
            payment.receiptMimeType = req.file.mimetype;
            // Point receiptUrl to the API serving route so admin can view it.
            payment.receiptUrl = `/api/admin/payments/${payment._id}/receipt-image`;
            payment.verificationStatus = verificationResult.recommendation === 'APPROVE' ? 'verified' : 'escalated';
            payment.verificationResult = {
                ...verificationResult,
                verifiedAt: new Date()
            };
            payment.escalatedToAdmin = verificationResult.recommendation === 'ESCALATE';

            await payment.save();

            // Update campaign payment row (brand payment page + "Under review" badge)
            const receiptApiUrl = `/api/admin/payments/${payment._id}/receipt-image`;
            let campaignPayment = campaign.payments.find(
                (p) => p.creatorId.toString() === influencerId
            );

            if (!campaignPayment) {
                campaign.payments.push({
                    creatorId: influencerId,
                    isPaid: false,
                    verifiedByOCR: false,
                    receiptUrl: null,
                    paidAt: null,
                    underAdminReview: verificationResult.recommendation !== "APPROVE",
                });
            } else if (verificationResult.recommendation === "APPROVE") {
                campaignPayment.isPaid = true;
                campaignPayment.verifiedByOCR = true;
                campaignPayment.receiptUrl = receiptApiUrl;
                campaignPayment.paidAt = new Date();
                campaignPayment.underAdminReview = false;
            } else {
                campaignPayment.underAdminReview = true;
                campaignPayment.receiptUrl = receiptApiUrl;
            }

            await campaign.save();
            await syncCampaignStatus(campaign, { save: true });

            // Create notifications
            const notificationData = {
                recipient: influencer._id,
                type: verificationResult.recommendation === 'APPROVE' ? 'PAYMENT_COMPLETED' : 'PAYMENT_ESCALATED',
                title: verificationResult.recommendation === 'APPROVE' ? 'Payment completed' : 'Payment Under Review',
                message: verificationResult.recommendation === 'APPROVE' 
                    ? `Your payment of ₹${amount} for "${campaign.title}" has been verified by the system and marked as done.`
                    : `Your payment of ₹${amount} is under review. You will be notified once verified.`,
                data: {
                    campaignId,
                    paymentId: payment._id,
                    amount,
                    verificationResult
                }
            };

            await Notification.create(notificationData);

            // Emit real-time notification count update to influencer and brand
            const io = req.app.get('io');
            if (io) {
                io.to(influencer._id.toString()).emit('newNotification', {});
                io.to(campaign.brand._id.toString()).emit('newNotification', {});
            }

            // When payment is verified, mark brand notifications so they show "Payment Completed" instead of actions
            if (verificationResult.recommendation === 'APPROVE') {
                const now = new Date();
                await Notification.updateMany(
                    {
                        recipient: campaign.brand._id,
                        $or: [
                            { type: 'CONTENT_SUBMITTED', 'data.creatorId': influencerId, 'data.campaignId': campaignId },
                            { type: 'PAYMENT_REQUIRED', 'data.influencerId': influencerId, 'data.campaignId': campaignId },
                        ],
                    },
                    { $set: { resolvedAt: now, resolution: 'payment_completed' } }
                );
            }

            if (verificationResult.recommendation === 'ESCALATE') {
                const adminUsers = await User.find({ role: 'admin' }).select('_id');
                for (const admin of adminUsers) {
                    await Notification.create({
                        recipient: admin._id,
                        type: 'PAYMENT_ESCALATED',
                        title: 'Receipt verification needs review',
                        message: `Payment of ₹${amount} for campaign "${campaign.title}" has a discrepancy. Please review in Admin → Receipt verification.`,
                        data: {
                            campaignId,
                            paymentId: payment._id,
                            amount,
                            reason: verificationResult.reason,
                            verificationResult,
                        },
                    });
                }
            }

            res.json({
                success: true,
                message: verificationResult.recommendation === 'APPROVE' 
                    ? 'Payment verified successfully!' 
                    : 'Payment submitted for review.',
                verificationResult,
                payment: {
                    id: payment._id,
                    status: payment.verificationStatus,
                    amount: payment.amount,
                    receiptUrl: payment.receiptUrl
                }
            });

        } catch (error) {
            console.error('Receipt upload error:', error);
            res.status(500).json({ 
                message: 'Failed to process receipt',
                error: error.message 
            });
        }
    });
});

// @desc    Get current user's (influencer) payments for raising issues
// @route   GET /api/payments/my-payments
// @access  Private
const getMyPayments = asyncHandler(async (req, res) => {
    const payments = await Payment.find({ influencer: req.user._id })
        .populate('campaign', 'title status')
        .populate('brand', 'name email')
        .sort({ createdAt: -1 })
        .lean();
    res.json({ payments });
});

// @desc    Get payment verification status
// @route   GET /api/payments/:paymentId/verification
// @access  Private
const getPaymentVerification = asyncHandler(async (req, res) => {
    const payment = await Payment.findById(req.params.paymentId)
        .populate('campaign', 'title')
        .populate('influencer', 'name email')
        .populate('brand', 'name email');

    if (!payment) {
        return res.status(404).json({ message: 'Payment not found' });
    }

    res.json({
        payment,
        verificationStatus: payment.verificationStatus,
        verificationResult: payment.verificationResult
    });
});

// @desc    Admin review payment (for escalated payments)
// @route   PUT /api/payments/:paymentId/admin-review
// @access  Private/Admin
const adminReviewPayment = asyncHandler(async (req, res) => {
    const { action, notes } = req.body; // action: 'approve' or 'reject'

    const payment = await Payment.findById(req.params.paymentId)
        .populate('campaign', 'title')
        .populate('influencer', 'name email')
        .populate('brand', 'name email');

    if (!payment) {
        return res.status(404).json({ message: 'Payment not found' });
    }

    if (payment.verificationStatus !== 'escalated') {
        return res.status(400).json({ message: 'Payment is not escalated for review' });
    }

    // Update payment status based on admin action
    if (action === 'approve') {
        payment.verificationStatus = 'verified';
        payment.status = 'succeeded';
        
        // Update campaign payment status
        const campaign = await Campaign.findById(payment.campaign._id);
        const campaignPayment = campaign.payments.find(p => 
            p.creatorId.toString() === payment.influencer._id.toString()
        );
        
        if (campaignPayment) {
            campaignPayment.isPaid = true;
            campaignPayment.verifiedByOCR = true;
            campaignPayment.paidAt = new Date();
            campaignPayment.underAdminReview = false;
            await campaign.save();
        }
    } else if (action === 'reject') {
        payment.verificationStatus = 'failed';
        payment.status = 'failed';
        const campaignReject = await Campaign.findById(payment.campaign._id);
        const rowReject = campaignReject?.payments?.find(
            (p) => p.creatorId.toString() === payment.influencer._id.toString()
        );
        if (rowReject) {
            rowReject.underAdminReview = false;
            await campaignReject.save();
        }
    }

    payment.adminReviewNotes = notes;
    await payment.save();

    // Mark brand notifications as payment completed so they no longer show actions
    if (action === 'approve') {
        const campaignId = payment.campaign?._id || payment.campaign;
        const influencerId = payment.influencer?._id || payment.influencer;
        const brandId = payment.brand?._id || payment.brand;
        if (campaignId && influencerId && brandId) {
            await Notification.updateMany(
                {
                    recipient: brandId,
                    $or: [
                        { type: 'CONTENT_SUBMITTED', 'data.creatorId': influencerId, 'data.campaignId': campaignId },
                        { type: 'PAYMENT_REQUIRED', 'data.influencerId': influencerId, 'data.campaignId': campaignId },
                    ],
                },
                { $set: { resolvedAt: new Date(), resolution: 'payment_completed' } }
            );
        }
    }

    const campaignTitle =
        payment.campaign?.title ||
        (await Campaign.findById(payment.campaign).select("title"))?.title ||
        "your campaign";

    if (action === "approve") {
        await Notification.create({
            recipient: payment.influencer._id,
            type: "PAYMENT_COMPLETED",
            title: "Payment completed",
            message: `Your payment of ₹${payment.amount} for "${campaignTitle}" has been verified by admin and marked as done.`,
            data: {
                paymentId: payment._id,
                amount: payment.amount,
                campaignId: payment.campaign?._id || payment.campaign,
                notes,
            },
        });
    } else {
        await Notification.create({
            recipient: payment.influencer._id,
            type: "PAYMENT_REJECTED",
            title: "Payment not approved",
            message: `Your payment of ₹${payment.amount} was not approved. Reason: ${notes || "Not specified"}`,
            data: {
                paymentId: payment._id,
                amount: payment.amount,
                notes,
            },
        });

        const brandId = payment.brand?._id || payment.brand;
        if (brandId) {
            await Notification.create({
                recipient: brandId,
                type: "PAYMENT_RECEIPT_REJECTED",
                title: "Payment receipt rejected — pay again",
                message: `Admin rejected the payment receipt for "${campaignTitle}" (${payment.influencer?.name || "creator"}). Reason: ${notes || "Not specified"}. Please pay the creator again and upload a new valid receipt.`,
                data: {
                    paymentId: payment._id,
                    campaignId: payment.campaign?._id || payment.campaign,
                    influencerId: payment.influencer?._id || payment.influencer,
                    reason: notes,
                },
            });
        }
    }

    const io = req.app.get("io");
    if (io && payment.influencer?._id) {
        io.to(payment.influencer._id.toString()).emit("newNotification", {});
    }
    if (io && action === "reject") {
        const bid = payment.brand?._id || payment.brand;
        if (bid) io.to(bid.toString()).emit("newNotification", {});
    }

    res.json({
        success: true,
        message: `Payment ${action}d successfully`,
        payment
    });
});

// @desc    Influencer raises issue: didn't receive payment
// @route   POST /api/payments/raise-issue
// @access  Private (influencer)
const raisePaymentIssue = asyncHandler(async (req, res) => {
    const { paymentId, description } = req.body;
    if (!paymentId || !description || !description.trim()) {
        return res.status(400).json({ message: 'Payment ID and description are required' });
    }
    const payment = await Payment.findById(paymentId)
        .populate('campaign', 'title')
        .populate('influencer', 'name email')
        .populate('brand', 'name email');
    if (!payment) {
        return res.status(404).json({ message: 'Payment not found' });
    }
    if (payment.influencer._id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'You can only raise issues for your own payments' });
    }
    const PaymentIssue = require("../models/PaymentIssue");
    const existing = await PaymentIssue.findOne({ payment: paymentId, status: "open" });
    if (existing) {
        return res.status(400).json({ message: 'You already have an open issue for this payment' });
    }
    const issue = await PaymentIssue.create({
        payment: paymentId,
        campaign: payment.campaign._id,
        influencer: req.user._id,
        brand: payment.brand._id,
        description: description.trim(),
        status: 'open',
    });
    const admins = await User.find({ role: "admin" }).select("_id");
    for (const admin of admins) {
        await Notification.create({
            recipient: admin._id,
            type: 'PAYMENT_ISSUE_RAISED',
            title: 'Payment issue raised',
            message: `${payment.influencer.name} reported not receiving payment of ₹${payment.amount} for campaign "${payment.campaign.title}".`,
            data: { issueId: issue._id, paymentId, campaignId: payment.campaign._id, amount: payment.amount },
        });
    }
    res.status(201).json({
        success: true,
        message: 'Issue reported. Admin will review and resolve.',
        issue: { _id: issue._id, status: issue.status },
    });
});

module.exports = {
    uploadReceipt,
    getPaymentVerification,
    getMyPayments,
    adminReviewPayment,
    raisePaymentIssue,
}; 