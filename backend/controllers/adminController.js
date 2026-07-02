const path = require("path");
const fs = require("fs");
const User = require("../models/User");
const Campaign = require("../models/Campaign");
const Report = require("../models/Report");
const Contract = require("../models/Contract");
const Transaction = require("../models/Transaction");
const Payment = require("../models/Payment");
const PaymentIssue = require("../models/PaymentIssue");
const Notification = require("../models/Notification");
const Brand = require("../models/Brand");
const Influencer = require("../models/Influencer");
const Post = require("../models/Post");

// 🔐 USER MANAGEMENT

// Get all users with filtering and pagination
exports.getAllUsers = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      role,
      status,
      search,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    // Build filter object
    const filter = {};
    if (role && role !== "all") filter.role = role;
    if (status) filter.isVerified = status === "verified";
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === "desc" ? -1 : 1;

    // Fetch users with pagination
    const users = await User.find(filter)
      .select("-password -verificationCode -resetToken")
      .sort(sortOptions)
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    // Get additional data for each user
    const enrichedUsers = await Promise.all(
      users.map(async (user) => {
        let additionalData = {};

        if (user.role === "brand") {
          const brand = await Brand.findOne({ brand: user._id });
          additionalData = {
            companyName: brand?.companyName,
            industry: brand?.industry,
            totalCampaigns: await Campaign.countDocuments({ brand: user._id }),
          };
        } else if (user.role === "influencer") {
          const influencer = await Influencer.findOne({ user: user._id });
          additionalData = {
            bio: influencer?.bio,
            categories: influencer?.categories || [],
            totalCampaigns: await Campaign.countDocuments({
              influencer: user._id,
            }),
            youtube: influencer?.youtube,
          };
        }

        return {
          ...user,
          ...additionalData,
          lastActive: user.lastActive || null,
        };
      })
    );

    // Get total count for pagination
    const totalUsers = await User.countDocuments(filter);
    const totalPages = Math.ceil(totalUsers / parseInt(limit));

    res.json({
      users: enrichedUsers,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalUsers,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Get users error:", error);
    res
      .status(500)
      .json({ message: "Error fetching users", error: error.message });
  }
};

// Suspend/Activate user
exports.suspendUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body; // action: 'suspend' | 'activate'

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Prevent suspending other admins
    if (user.role === "admin") {
      return res.status(403).json({ message: "Cannot suspend admin users" });
    }

    if (action === "suspend") {
      // Don't change isVerified to allow login but restrict other actions
      user.suspendedAt = new Date();
      user.suspensionReason = reason;
    } else if (action === "activate") {
      user.suspendedAt = undefined;
      user.suspensionReason = undefined;
    }

    await user.save();

    res.json({
      message: `User ${action}d successfully`,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        isVerified: user.isVerified,
        suspendedAt: user.suspendedAt,
        suspensionReason: user.suspensionReason,
      },
    });
  } catch (error) {
    console.error("Suspend user error:", error);
    res
      .status(500)
      .json({ message: "Error updating user status", error: error.message });
  }
};

// Delete user account
exports.deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body; // Optional reason for deletion

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Prevent deleting admin users
    if (user.role === "admin") {
      return res.status(403).json({ message: "Cannot delete admin users" });
    }

    // Store user details for email notification before deletion
    const userEmail = user.email;
    const userName = user.name;

    // Delete user and related data
    await User.findByIdAndDelete(id);

    // Also delete related records based on user role
    if (user.role === "brand") {
      await Brand.deleteMany({ brand: id });
      await Campaign.deleteMany({ brand: id });
    } else if (user.role === "influencer") {
      await Influencer.deleteMany({ user: id });
      // Remove influencer from campaigns
      await Campaign.updateMany(
        { influencer: id },
        { $unset: { influencer: 1 }, status: "cancelled" }
      );
    }

    // Delete other related data
    await Transaction.deleteMany({
      $or: [{ from: id }, { to: id }],
    });
    await Contract.deleteMany({
      $or: [{ brand: id }, { influencer: id }],
    });
    await Report.deleteMany({
      $or: [{ reporter: id }, { reported: id }],
    });

    // Send email notification
    const { sendAccountDeletionEmail } = require("../utils/email");
    try {
      await sendAccountDeletionEmail(userEmail, userName);
    } catch (emailError) {
      console.error("Failed to send deletion email:", emailError);
      // Don't fail the deletion if email fails
    }

    res.json({
      message: "User account deleted successfully",
      deletedUser: {
        _id: id,
        name: userName,
        email: userEmail,
        role: user.role,
        deletedAt: new Date(),
        reason: reason || "No reason provided",
      },
    });
  } catch (error) {
    console.error("Delete user error:", error);
    res
      .status(500)
      .json({ message: "Error deleting user account", error: error.message });
  }
};

// 📊 ANALYTICS DASHBOARD

exports.getAnalyticsData = async (req, res) => {
  try {
    // Get counts
    const totalUsers = await User.countDocuments();
    const totalBrands = await User.countDocuments({ role: "brand" });
    const totalInfluencers = await User.countDocuments({ role: "influencer" });
    const totalAdmins = await User.countDocuments({ role: "admin" });

    const totalCampaigns = await Campaign.countDocuments();
    const activeCampaigns = await Campaign.countDocuments({ status: "active" });
    const completedCampaigns = await Campaign.countDocuments({
      status: "completed",
    });
    const pendingCampaigns = await Campaign.countDocuments({
      status: "pending",
    });

    const totalReports = await Report.countDocuments();
    const pendingReports = await Report.countDocuments({ status: "pending" });

    const totalTransactions = await Transaction.countDocuments();
    const pendingTransactions = await Transaction.countDocuments({
      status: "pending",
    });
    const escalatedReceiptPayments = await Payment.countDocuments({
      verificationStatus: "escalated",
    });

    // Calculate revenue (platform fees)
    const revenueData = await Transaction.aggregate([
      { $match: { status: "completed", type: "platform_fee" } },
      { $group: { _id: null, totalRevenue: { $sum: "$amount" } } },
    ]);
    const totalRevenue = revenueData[0]?.totalRevenue || 0;

    // Last 12 calendar months of new user signups (zero-filled for months with none)
    const now = new Date();
    const monthKeys = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthKeys.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
        year: d.getFullYear(),
        month: d.getMonth() + 1,
      });
    }
    const signupCounts = await User.aggregate([
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          count: { $sum: 1 },
        },
      },
    ]);
    const countMap = new Map(
      signupCounts.map((c) => [
        `${c._id.year}-${String(c._id.month).padStart(2, "0")}`,
        c.count,
      ])
    );
    const userGrowth = monthKeys.map(({ key }) => ({
      month: key,
      users: countMap.get(key) || 0,
    }));

    // Get top performing campaigns
    const topCampaigns = await Campaign.find({ status: "completed" })
      .populate("brand", "name")
      .populate("influencer", "name")
      .sort({ budget: -1 })
      .limit(5)
      .select("title budget description brand influencer");

    // Get recent activity
    const recentActivity = await Promise.all([
      User.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .select("name role createdAt"),
      Campaign.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate("brand", "name")
        .select("title status createdAt brand"),
      Report.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .populate("reportedBy", "name")
        .select("category status createdAt reportedBy"),
    ]);

    res.json({
      overview: {
        totalUsers,
        totalBrands,
        totalInfluencers,
        totalAdmins,
        totalCampaigns,
        activeCampaigns,
        completedCampaigns,
        pendingCampaigns,
        totalReports,
        pendingReports,
        totalTransactions,
        pendingTransactions,
        totalRevenue,
        escalatedReceiptPayments,
      },
      charts: {
        userGrowth,
      },
      topCampaigns,
      recentActivity: {
        newUsers: recentActivity[0],
        newCampaigns: recentActivity[1],
        newReports: recentActivity[2],
      },
    });
  } catch (error) {
    console.error("Analytics error:", error);
    res
      .status(500)
      .json({ message: "Error fetching analytics", error: error.message });
  }
};

// 🚩 REPORTS & MODERATION

exports.getReports = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      category,
      severity,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    // Build filter
    const filter = {};
    if (status && status !== "all") filter.status = status;
    if (category && category !== "all") filter.category = category;
    if (severity && severity !== "all") filter.severity = severity;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === "desc" ? -1 : 1;

    const reports = await Report.find(filter)
      .populate("reportedBy", "name email role")
      .populate("reportedUser", "name email role")
      .populate("adminResponse.reviewedBy", "name")
      .sort(sortOptions)
      .skip(skip)
      .limit(parseInt(limit));

    const totalReports = await Report.countDocuments(filter);

    res.json({
      reports,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalReports / parseInt(limit)),
        totalReports,
      },
    });
  } catch (error) {
    console.error("Get reports error:", error);
    res
      .status(500)
      .json({ message: "Error fetching reports", error: error.message });
  }
};

// Take action on a report
exports.handleReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, actionReason } = req.body;

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({ message: "Report not found" });
    }

    // Update report status
    report.status = "resolved";
    report.adminResponse = {
      reviewedBy: req.user._id,
      action,
      actionReason,
      reviewedAt: new Date(),
    };

    // Take action on reported user if necessary
    if (report.reportedUser && action !== "no_action") {
      const reportedUser = await User.findById(report.reportedUser);
      if (reportedUser) {
        switch (action) {
          case "warning":
            // Could implement a warnings system
            break;
          case "account_suspension":
            reportedUser.isVerified = false;
            reportedUser.suspendedAt = new Date();
            reportedUser.suspensionReason = `Report: ${actionReason}`;
            await reportedUser.save();
            break;
          case "account_ban":
            reportedUser.isVerified = false;
            reportedUser.bannedAt = new Date();
            reportedUser.banReason = `Report: ${actionReason}`;
            await reportedUser.save();
            break;
        }
      }
    }

    await report.save();

    res.json({ message: "Report handled successfully", report });
  } catch (error) {
    console.error("Handle report error:", error);
    res
      .status(500)
      .json({ message: "Error handling report", error: error.message });
  }
};

// 📁 CAMPAIGN OVERSIGHT

exports.getAllCampaigns = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const filter = {};
    if (status && status !== "all") filter.status = status;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === "desc" ? -1 : 1;

    const campaigns = await Campaign.find(filter)
      .populate("brand", "name email")
      .populate("influencer", "name email")
      .populate({
        path: "applications.influencer",
        select: "name email profilePicture",
      })
      .sort(sortOptions)
      .skip(skip)
      .limit(parseInt(limit));

    const totalCampaigns = await Campaign.countDocuments(filter);

    res.json({
      campaigns,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalCampaigns / parseInt(limit)),
        totalCampaigns,
      },
    });
  } catch (error) {
    console.error("Get campaigns error:", error);
    res
      .status(500)
      .json({ message: "Error fetching campaigns", error: error.message });
  }
};

// Delete or modify campaign
exports.updateCampaign = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body; // action: 'delete' | 'suspend' | 'activate'

    const campaign = await Campaign.findById(id);
    if (!campaign) {
      return res.status(404).json({ message: "Campaign not found" });
    }

    switch (action) {
      case "delete":
        await Campaign.findByIdAndDelete(id);
        break;
      case "suspend":
        campaign.status = "cancelled";
        campaign.adminNote = reason;
        await campaign.save();
        break;
      case "activate":
        campaign.status = "active";
        await campaign.save();
        break;
    }

    res.json({ message: `Campaign ${action}d successfully` });
  } catch (error) {
    console.error("Update campaign error:", error);
    res
      .status(500)
      .json({ message: "Error updating campaign", error: error.message });
  }
};

// 💳 PAYMENT MONITORING

// Get all receipt-based payments (brand–influencer), with optional filter for escalated
exports.getAllReceiptPayments = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      sortBy = "createdAt",
      sortOrder = "desc",
      escalated,
    } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === "desc" ? -1 : 1;

    const filter = {};
    if (escalated === "true" || escalated === true) {
      filter.verificationStatus = "escalated";
    }

    const payments = await Payment.find(filter)
      .populate("campaign", "title status")
      .populate("influencer", "name email upiId")
      .populate("brand", "name email")
      .sort(sortOptions)
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    const total = await Payment.countDocuments(filter);
    const totalEscalated = await Payment.countDocuments({
      verificationStatus: "escalated",
    });

    res.json({
      payments,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / parseInt(limit)),
        total,
        totalEscalated,
      },
    });
  } catch (error) {
    console.error("Get all receipt payments error:", error);
    res.status(500).json({
      message: "Error fetching payments",
      error: error.message,
    });
  }
};

// Get receipt-based payments escalated for admin review
exports.getEscalatedReceiptPayments = async (req, res) => {
  try {
    const { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc" } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === "desc" ? -1 : 1;

    const payments = await Payment.find({ verificationStatus: "escalated" })
      .populate("campaign", "title status")
      .populate("influencer", "name email upiId")
      .populate("brand", "name email")
      .sort(sortOptions)
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    const total = await Payment.countDocuments({ verificationStatus: "escalated" });

    res.json({
      payments,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / parseInt(limit)),
        totalEscalated: total,
      },
    });
  } catch (error) {
    console.error("Get escalated receipt payments error:", error);
    res.status(500).json({
      message: "Error fetching escalated payments",
      error: error.message,
    });
  }
};

exports.getPaymentLogs = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      type,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const filter = {};
    if (status && status !== "all") filter.status = status;
    if (type && type !== "all") filter.type = type;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === "desc" ? -1 : 1;

    const transactions = await Transaction.find(filter)
      .populate("payer", "name email role")
      .populate("recipient", "name email role")
      .populate("campaign", "title")
      .sort(sortOptions)
      .skip(skip)
      .limit(parseInt(limit));

    const totalTransactions = await Transaction.countDocuments(filter);

    // Get payment summary
    const paymentSummary = await Transaction.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          totalAmount: { $sum: "$amount" },
        },
      },
    ]);

    res.json({
      transactions,
      summary: paymentSummary,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalTransactions / parseInt(limit)),
        totalTransactions,
      },
    });
  } catch (error) {
    console.error("Get payments error:", error);
    res
      .status(500)
      .json({ message: "Error fetching payment logs", error: error.message });
  }
};

// Handle payment disputes or manual actions
exports.handlePayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body; // action: 'refund' | 'approve' | 'dispute'

    const transaction = await Transaction.findById(id);
    if (!transaction) {
      return res.status(404).json({ message: "Transaction not found" });
    }

    switch (action) {
      case "refund":
        transaction.status = "cancelled";
        transaction.adminNotes = `Manual refund: ${reason}`;
        // Here you would integrate with Stripe to process the actual refund
        break;
      case "approve":
        transaction.status = "completed";
        transaction.adminNotes = `Manually approved: ${reason}`;
        break;
      case "dispute":
        transaction.dispute.isDisputed = true;
        transaction.dispute.disputeReason = reason;
        transaction.dispute.disputeDate = new Date();
        transaction.status = "disputed";
        break;
    }

    await transaction.save();

    res.json({
      message: `Payment ${action} processed successfully`,
      transaction,
    });
  } catch (error) {
    console.error("Handle payment error:", error);
    res
      .status(500)
      .json({ message: "Error handling payment", error: error.message });
  }
};

// 🤖 BOT DETECTION

exports.getBotLogs = async (req, res) => {
  try {
    // This would typically integrate with your bot detection system
    // For now, we'll look for suspicious patterns in user data

    const suspiciousUsers = await User.aggregate([
      {
        $match: {
          role: "influencer",
          $or: [
            { "socialMedia.youtube.subscribers": { $gt: 100000 } }, // High follower count
            { createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }, // New accounts
          ],
        },
      },
      {
        $lookup: {
          from: "influencers",
          localField: "_id",
          foreignField: "user",
          as: "profile",
        },
      },
      {
        $project: {
          name: 1,
          email: 1,
          createdAt: 1,
          "socialMedia.youtube.subscribers": 1,
          "socialMedia.youtube.engagementRate": 1,
          suspicionScore: {
            $add: [
              {
                $cond: [
                  { $gt: ["$socialMedia.youtube.subscribers", 500000] },
                  30,
                  0,
                ],
              },
              {
                $cond: [
                  { $lt: ["$socialMedia.youtube.engagementRate", 0.01] },
                  25,
                  0,
                ],
              },
              {
                $cond: [
                  {
                    $gte: [
                      "$createdAt",
                      new Date(Date.now() - 24 * 60 * 60 * 1000),
                    ],
                  },
                  20,
                  0,
                ],
              },
            ],
          },
        },
      },
      { $match: { suspicionScore: { $gte: 20 } } },
      { $sort: { suspicionScore: -1 } },
      { $limit: 50 },
    ]);

    res.json({
      suspiciousAccounts: suspiciousUsers,
      totalFlagged: suspiciousUsers.length,
      lastUpdated: new Date(),
    });
  } catch (error) {
    console.error("Bot detection error:", error);
    res.status(500).json({
      message: "Error fetching bot detection logs",
      error: error.message,
    });
  }
};

// Take action on suspicious account
exports.handleSuspiciousAccount = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    switch (action) {
      case "verify":
        // Mark as legitimate
        user.botVerificationStatus = "verified";
        break;
      case "flag":
        user.botVerificationStatus = "flagged";
        user.flagReason = reason;
        break;
      case "ban":
        user.isVerified = false;
        user.bannedAt = new Date();
        user.banReason = `Bot detection: ${reason}`;
        break;
    }

    await user.save();

    res.json({ message: `Account ${action} action completed`, user });
  } catch (error) {
    console.error("Handle suspicious account error:", error);
    res.status(500).json({
      message: "Error handling suspicious account",
      error: error.message,
    });
  }
};

// 📜 CONTRACT MANAGEMENT

exports.getContracts = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const filter = {};
    if (status && status !== "all") filter.status = status;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === "desc" ? -1 : 1;

    const contracts = await Contract.find(filter)
      .populate("campaign", "title status")
      .populate("brand", "name email")
      .populate("influencer", "name email")
      .sort(sortOptions)
      .skip(skip)
      .limit(parseInt(limit));

    const totalContracts = await Contract.countDocuments(filter);

    res.json({
      contracts,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalContracts / parseInt(limit)),
        totalContracts,
      },
    });
  } catch (error) {
    console.error("Get contracts error:", error);
    res
      .status(500)
      .json({ message: "Error fetching contracts", error: error.message });
  }
};

// Handle contract disputes
exports.handleContractDispute = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, resolution } = req.body;

    const contract = await Contract.findById(id);
    if (!contract) {
      return res.status(404).json({ message: "Contract not found" });
    }

    if (contract.disputes && contract.disputes.length > 0) {
      const activeDispute = contract.disputes.find((d) => d.status === "open");
      if (activeDispute) {
        activeDispute.status = "resolved";
        activeDispute.resolution = resolution;
        activeDispute.resolvedAt = new Date();

        if (action === "cancel_contract") {
          contract.status = "cancelled";
        }

        await contract.save();
      }
    }

    res.json({ message: "Contract dispute resolved", contract });
  } catch (error) {
    console.error("Handle contract dispute error:", error);
    res.status(500).json({
      message: "Error handling contract dispute",
      error: error.message,
    });
  }
};

// Legacy function name for compatibility
exports.manageContracts = exports.getContracts;

// Payment issues (influencer "didn't receive payment")
exports.getPaymentIssues = async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const filter = {};
    if (status && status !== "all") filter.status = status;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const issues = await PaymentIssue.find(filter)
      .populate("payment")
      .populate("campaign", "title")
      .populate("influencer", "name email")
      .populate("brand", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();
    const total = await PaymentIssue.countDocuments(filter);
    res.json({
      issues,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / parseInt(limit)),
        total,
      },
    });
  } catch (error) {
    console.error("Get payment issues error:", error);
    res.status(500).json({ message: "Error fetching payment issues", error: error.message });
  }
};

exports.resolvePaymentIssue = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, adminNotes } = req.body;
    const issue = await PaymentIssue.findById(id)
      .populate("payment")
      .populate("influencer", "name email")
      .populate("campaign", "title");
    if (!issue) return res.status(404).json({ message: "Payment issue not found" });
    if (issue.status !== "open") {
      return res.status(400).json({ message: "Issue is already resolved or dismissed" });
    }
    issue.status = action === "dismiss" ? "dismissed" : "resolved";
    issue.adminNotes = adminNotes || "";
    issue.resolvedAt = new Date();
    issue.resolvedBy = req.user._id;
    await issue.save();
    await Notification.create({
      recipient: issue.influencer._id,
      type: "PAYMENT_ISSUE_RESOLVED",
      title: "Payment issue updated",
      message:
        action === "dismiss"
          ? `Your payment issue for campaign "${issue.campaign.title}" was reviewed. ${adminNotes || "No additional details."}`
          : `Your payment issue for campaign "${issue.campaign.title}" has been resolved. ${adminNotes || ""}`,
      data: { issueId: issue._id, action, adminNotes },
    });
    res.json({ message: "Issue updated", issue });
  } catch (error) {
    console.error("Resolve payment issue error:", error);
    res.status(500).json({ message: "Error resolving issue", error: error.message });
  }
};

// Serve receipt image for admin (for escalated payment review)
exports.getContactMessages = async (req, res) => {
  try {
    const messages = await Notification.find({ type: "CONTACT_ADMIN" })
      .sort({ createdAt: -1 })
      .lean();
    res.json(messages);
  } catch (error) {
    console.error("Get contact messages error:", error);
    res.status(500).json({ message: "Error fetching contact messages" });
  }
};

exports.markContactMessageRead = async (req, res) => {
  try {
    const { id } = req.params;
    await Notification.findByIdAndUpdate(id, { read: true });
    res.json({ message: "Marked as read" });
  } catch (error) {
    res.status(500).json({ message: "Error updating message" });
  }
};

exports.serveReceiptImage = async (req, res) => {
  try {
    const { paymentId } = req.params;
    const payment = await Payment.findById(paymentId);
    if (!payment) {
      return res.status(404).json({ message: "Receipt not found" });
    }

    // Prefer binary stored in MongoDB
    if (payment.receiptData) {
      const mime = payment.receiptMimeType || "image/jpeg";
      res.setHeader("Content-Type", mime);
      return res.send(payment.receiptData);
    }

    return res.status(404).json({ message: "Receipt image not available" });
  } catch (error) {
    console.error("Serve receipt image error:", error);
    res.status(500).json({ message: "Error loading receipt image" });
  }
};
