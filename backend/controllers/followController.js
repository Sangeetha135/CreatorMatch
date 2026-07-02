const Follow = require("../models/Follow");
const User = require("../models/User");
const Notification = require("../models/Notification");

// @desc    Follow a user
// @route   POST /api/follow/:userId
// @access  Private
const followUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const followerId = req.user._id;

    // Check if trying to follow oneself
    if (followerId.toString() === userId) {
      return res.status(400).json({ message: "You cannot follow yourself" });
    }

    // Check if the user to follow exists
    const userToFollow = await User.findById(userId);
    if (!userToFollow) {
      return res.status(404).json({ message: "User not found" });
    }

    // Check if already following
    const existingFollow = await Follow.findOne({
      followerId: followerId,
      followingId: userId,
    });

    if (existingFollow) {
      return res
        .status(400)
        .json({ message: "You are already following this user" });
    }

    // Create new follow relationship
    const follow = new Follow({
      followerId: followerId,
      followingId: userId,
    });

    await follow.save();

    // Create notification for the followed user
    const notification = new Notification({
      recipient: userId,
      type: "FOLLOW",
      title: "New Follower",
      message: `${req.user.name} started following you`,
      data: {
        followerId: followerId,
        followerName: req.user.name,
        followerRole: req.user.role,
      },
    });

    await notification.save();

    // Emit real-time notification if socket.io is available
    const io = req.app.get("io");
    if (io) {
      io.to(userId).emit("newNotification", {
        id: notification._id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        createdAt: notification.createdAt,
        read: notification.read,
      });
    }

    res.status(200).json({
      message: "Successfully followed user",
      follow: {
        _id: follow._id,
        followingId: userId,
        followingName: userToFollow.name,
        followingRole: userToFollow.role,
        createdAt: follow.createdAt,
      },
    });
  } catch (error) {
    console.error("Follow user error:", error);
    res.status(500).json({ message: "Failed to follow user" });
  }
};

// @desc    Unfollow a user
// @route   DELETE /api/unfollow/:userId
// @access  Private
const unfollowUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const followerId = req.user._id;

    // Find and delete the follow relationship
    const follow = await Follow.findOneAndDelete({
      followerId: followerId,
      followingId: userId,
    });

    if (!follow) {
      return res
        .status(400)
        .json({ message: "You are not following this user" });
    }

    res.status(200).json({ message: "Successfully unfollowed user" });
  } catch (error) {
    console.error("Unfollow user error:", error);
    res.status(500).json({ message: "Failed to unfollow user" });
  }
};

// @desc    Get users that the current user is following
// @route   GET /api/following/:userId
// @access  Private
const getFollowing = async (req, res) => {
  try {
    const { userId } = req.params;

    // Check if the user exists
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const following = await Follow.find({ followerId: userId })
      .populate("followingId", "name email role profilePictureUrl bio location")
      .sort("-createdAt");

    const followingList = following.map((follow) => ({
      _id: follow.followingId._id,
      name: follow.followingId.name,
      email: follow.followingId.email,
      role: follow.followingId.role,
      profilePictureUrl: follow.followingId.profilePictureUrl,
      bio: follow.followingId.bio,
      location: follow.followingId.location,
      followedAt: follow.createdAt,
    }));

    res.status(200).json({
      count: followingList.length,
      following: followingList,
    });
  } catch (error) {
    console.error("Get following error:", error);
    res.status(500).json({ message: "Failed to get following list" });
  }
};

// @desc    Get users following the current user
// @route   GET /api/followers/:userId
// @access  Private
const getFollowers = async (req, res) => {
  try {
    const { userId } = req.params;

    // Check if the user exists
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const followers = await Follow.find({ followingId: userId })
      .populate("followerId", "name email role profilePictureUrl bio location")
      .sort("-createdAt");

    const followersList = followers.map((follow) => ({
      _id: follow.followerId._id,
      name: follow.followerId.name,
      email: follow.followerId.email,
      role: follow.followerId.role,
      profilePictureUrl: follow.followerId.profilePictureUrl,
      bio: follow.followerId.bio,
      location: follow.followerId.location,
      followedAt: follow.createdAt,
    }));

    res.status(200).json({
      count: followersList.length,
      followers: followersList,
    });
  } catch (error) {
    console.error("Get followers error:", error);
    res.status(500).json({ message: "Failed to get followers list" });
  }
};

// @desc    Check if current user is following a specific user
// @route   GET /api/follow-status/:userId
// @access  Private
const getFollowStatus = async (req, res) => {
  try {
    const { userId } = req.params;
    const followerId = req.user._id;

    const follow = await Follow.findOne({
      followerId: followerId,
      followingId: userId,
    });

    res.status(200).json({
      isFollowing: !!follow,
      followedAt: follow ? follow.createdAt : null,
    });
  } catch (error) {
    console.error("Get follow status error:", error);
    res.status(500).json({ message: "Failed to get follow status" });
  }
};

module.exports = {
  followUser,
  unfollowUser,
  getFollowing,
  getFollowers,
  getFollowStatus,
};
