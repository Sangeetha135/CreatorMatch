const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
    campaign: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Campaign',
        required: true
    },
    brand: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    influencer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    amount: {
        type: Number,
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'succeeded', 'failed'],
        default: 'pending'
    },
    razorpayOrderId: {
        type: String
    },
    razorpayPaymentId: {
        type: String
    },
    currency: {
        type: String,
        default: 'usd'
    },
    error: {
        type: String
    },
    // Receipt stored as binary in MongoDB — no local disk writes.
    receiptData: { type: Buffer },
    receiptMimeType: { type: String },
    /** Legacy/public URL kept for reference; set to the API serving route. */
    receiptUrl: {
        type: String
    },
    verificationStatus: {
        type: String,
        enum: ['pending', 'verified', 'failed', 'escalated'],
        default: 'pending'
    },
    verificationResult: {
        isValid: { type: Boolean },
        confidence: { type: Number },
        verificationDetails: {
            amountMatched: { type: Boolean },
            payeeMatched: { type: Boolean },
            upiIdMatched: { type: Boolean },
            dateValid: { type: Boolean }
        },
        extractedDetails: {
            amount: { type: String },
            payee: { type: String },
            upiId: { type: String },
            date: { type: String },
            transactionId: { type: String }
        },
        reason: { type: String },
        recommendation: { type: String },
        extractedText: { type: String },
        verifiedAt: { type: Date }
    },
    escalatedToAdmin: {
        type: Boolean,
        default: false
    },
    adminReviewNotes: {
        type: String
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Payment', paymentSchema); 