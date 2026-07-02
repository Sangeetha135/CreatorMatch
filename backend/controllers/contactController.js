const asyncHandler = require("express-async-handler");
const { sendContactAdminEmail } = require("../utils/email");
const User = require("../models/User");
const Notification = require("../models/Notification");
const Message = require("../models/Message");

const FAQ = [
  {
    keys: ["apply", "application", "campaign"],
    reply:
      "To apply: go to Browse campaigns, open a campaign, add an optional note, and submit. Brands review applications from their dashboard.",
  },
  {
    keys: ["pay", "payment", "paid", "money"],
    reply:
      "Payments: after your content is approved, the brand pays via the campaign payment flow (UPI / receipt). You can track status under My payments and Notifications.",
  },
  {
    keys: ["invite", "invitation"],
    reply:
      "Invitations: brands can invite you from campaign suggestions. You’ll see invitations under Notifications and can accept with an optional message.",
  },
  {
    keys: ["content", "submit", "deliverable"],
    reply:
      "Content: open the campaign → Content management (brand) or submit from your creator flow. Follow the brand’s guidelines and deadlines.",
  },
  {
    keys: ["password", "login", "account"],
    reply:
      "Account issues: use Forgot password on the login page. For other problems, use Contact admin from the menu.",
  },
];

exports.contactAdmin = asyncHandler(async (req, res) => {
  const { subject, message } = req.body;
  if (!subject || !String(subject).trim()) {
    res.status(400);
    throw new Error("Subject is required");
  }
  if (!message || !String(message).trim()) {
    res.status(400);
    throw new Error("Message is required");
  }
  const subjectTrim = String(subject).trim().slice(0, 200);
  const bodyTrim = String(message).trim().slice(0, 8000);
  const ok = await sendContactAdminEmail({
    fromEmail: req.user.email,
    fromName: req.user.name,
    userRole: req.user.role,
    subject: subjectTrim,
    body: bodyTrim,
  });
  if (!ok) {
    res.status(503);
    throw new Error("Email could not be sent. Check server email configuration.");
  }

  const admins = await User.find({ role: "admin" }).select("_id").lean();
  const io = req.app.get("io");
  const preview = bodyTrim.slice(0, 400);

  for (const admin of admins) {
    // Create notification
    const n = await Notification.create({
      recipient: admin._id,
      type: "CONTACT_ADMIN",
      title: `Contact: ${subjectTrim}`,
      message: `${req.user.name} (${req.user.email}): ${preview}`,
      data: {
        fromUserId: req.user._id,
        fromName: req.user.name,
        fromEmail: req.user.email,
        fromRole: req.user.role,
        subject: subjectTrim,
        preview,
      },
    });

    // Create a real chat message so admin can see it in /messages and reply
    const chatContent = `[Subject: ${subjectTrim}]\n\n${bodyTrim}`;
    const chatMsg = await Message.create({
      sender: req.user._id,
      receiver: admin._id,
      campaignId: null,
      isAdminSupport: true,
      content: chatContent,
    });

    const populatedMsg = await Message.findById(chatMsg._id)
      .populate("sender", "name email profilePictureUrl role")
      .populate("receiver", "name email profilePictureUrl role");

    if (io) {
      io.to(admin._id.toString()).emit("newNotification", {
        id: n._id,
        type: n.type,
        title: n.title,
        message: n.message,
        createdAt: n.createdAt,
        read: n.read,
      });
      // Also push the chat message to admin in real time
      io.to(admin._id.toString()).emit("newMessage", populatedMsg);
    }
  }

  res.json({ message: "Your message was sent to the admin team." });
});

exports.chatbotReply = asyncHandler(async (req, res) => {
  const text = String(req.body.message || "")
    .toLowerCase()
    .trim();
  if (!text) {
    return res.json({
      reply:
        "Hi! Ask me about campaigns, payments, invitations, or content. You can also use Contact admin for private help.",
    });
  }
  for (const row of FAQ) {
    if (row.keys.some((k) => text.includes(k))) {
      return res.json({ reply: row.reply });
    }
  }
  res.json({
    reply:
      "I can help with topics like: applying to campaigns, payments, invitations, and submitting content. Try rephrasing, or use Contact admin in the menu to email our team.",
  });
});
