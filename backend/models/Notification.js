const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  type: {
    type: String,
    required: true,
    enum: [
      "CONTENT_SUBMITTED",
      "CONTENT_APPROVED",
      "CONTENT_DELIVERABLE_PROGRESS",
      "CONTENT_REJECTED",
      "CAMPAIGN_INVITATION",
      "INVITATION_ACCEPTED",
      "INVITATION_REJECTED",
      "APPLICATION_ACCEPTED",
      "APPLICATION_REJECTED",
      "CONTENT_APPROVED_CAMPAIGN_COMPLETED",
      "CAMPAIGN_COMPLETED",
      "CAMPAIGN_CONTENT_STAGE",
      "INVITATION_RESPONSE",
      "ALL_INVITATIONS_REJECTED",
      "PAYMENT_REQUIRED",
      "PAYMENT_VERIFIED",
      "PAYMENT_ESCALATED",
      "PAYMENT_APPROVED",
      "PAYMENT_REJECTED",
      "PAYMENT_RECEIVED",
      "PAYMENT_COMPLETED",
      "PAYMENT_RECEIPT_REJECTED",
      "PAYMENT_ISSUE_RAISED",
      "PAYMENT_ISSUE_RESOLVED",
      "FOLLOW",
      "CONTACT_ADMIN",
      "CAMPAIGN_APPLICATION",
    ],
  },
  title: {
    type: String,
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  data: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
  read: {
    type: Boolean,
    default: false,
  },
  resolvedAt: {
    type: Date,
    default: null,
  },
  resolution: {
    type: String,
    enum: ["content_approved", "payment_completed", null],
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Index for querying notifications by recipient and read status
notificationSchema.index({ recipient: 1, read: 1 });
// Index for sorting by creation date
notificationSchema.index({ createdAt: -1 });

const Notification = mongoose.model("Notification", notificationSchema);

module.exports = Notification;
