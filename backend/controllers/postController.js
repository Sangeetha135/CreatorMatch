const asyncHandler = require("express-async-handler");
const Post = require("../models/Post");
const Follow = require("../models/Follow");

// @desc    Create a new post
// @route   POST /api/posts
// @access  Private
const createPost = asyncHandler(async (req, res) => {
  const { content, media } = req.body;

  const hasMedia = media && Array.isArray(media) && media.length > 0;
  const text = typeof content === "string" ? content.trim() : "";
  if (!text && !hasMedia) {
    res.status(400);
    throw new Error("Add text or at least one media item");
  }

  // Validate media if present
  if (media && Array.isArray(media)) {
    media.forEach((item) => {
      if (!item.type || !item.url || !["image", "video"].includes(item.type)) {
        res.status(400);
        throw new Error("Invalid media format");
      }
    });
  }

  const post = await Post.create({
    user: req.user._id,
    content: text || (hasMedia ? " " : ""),
    media: media || [],
  });

  if (post) {
    const populatedPost = await Post.findById(post._id).populate(
      "user",
      "name email profilePictureUrl role"
    );
    res.status(201).json(populatedPost);
  } else {
    res.status(400);
    throw new Error("Invalid post data");
  }
});

// @desc    Get all posts with prioritized feed
// @route   GET /api/posts
// @access  Private
const getAllPosts = asyncHandler(async (req, res) => {
  const currentUserId = req.user._id;

  // Get list of users the current user follows
  const following = await Follow.find({ followerId: currentUserId }).select(
    "followingId"
  );
  const followingIds = following.map((follow) => follow.followingId);

  // Get posts from followed users first
  const followedUsersPosts = await Post.find({
    user: { $in: followingIds },
  })
    .populate("user", "name email profilePictureUrl role")
    .sort({ createdAt: -1 });

  // Get current user's own posts
  const ownPosts = await Post.find({ user: currentUserId })
    .populate("user", "name email profilePictureUrl role")
    .sort({ createdAt: -1 });

  // Get posts from users not followed (excluding duplicates)
  const otherUsersPosts = await Post.find({
    user: { $nin: [...followingIds, currentUserId] },
  })
    .populate("user", "name email profilePictureUrl role")
    .sort({ createdAt: -1 });

  // Combine posts: followed users first, then own posts, then others
  const allPosts = [...followedUsersPosts, ...ownPosts, ...otherUsersPosts];

  // Transform posts to ensure media is properly formatted
  const formattedPosts = allPosts.map((post) => {
    const formattedPost = post.toObject();

    if (formattedPost.media) {
      formattedPost.media = formattedPost.media.map((media) => {
        if (typeof media === "string") {
          return {
            type: "image", // Default to image for legacy data
            url: media,
          };
        }
        return media;
      });
    }

    return formattedPost;
  });

  res.json(formattedPosts);
});

// @desc    Toggle like on a post
// @route   PUT /api/posts/:id/like
// @access  Private
const toggleLike = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);

  if (!post) {
    res.status(404);
    throw new Error("Post not found");
  }

  const likedIndex = post.likes.indexOf(req.user._id);
  if (likedIndex === -1) {
    post.likes.push(req.user._id);
  } else {
    post.likes.splice(likedIndex, 1);
  }

  await post.save();
  const populated = await Post.findById(post._id).populate(
    "user",
    "name email profilePictureUrl role"
  );
  res.json(populated);
});

// @desc    Delete own post
// @route   DELETE /api/posts/:id
// @access  Private
const deletePost = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) {
    res.status(404);
    throw new Error("Post not found");
  }
  if (post.user.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error("Not authorized to delete this post");
  }
  await post.deleteOne();
  res.json({ message: "Post deleted", id: req.params.id });
});

// @desc    Record a share (and return updated post)
// @route   POST /api/posts/:id/share
// @access  Private
const recordShare = asyncHandler(async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) {
    res.status(404);
    throw new Error("Post not found");
  }
  post.shares = (post.shares || 0) + 1;
  await post.save();
  const populated = await Post.findById(post._id).populate(
    "user",
    "name email profilePictureUrl role"
  );
  res.json(populated);
});

module.exports = {
  createPost,
  getAllPosts,
  toggleLike,
  deletePost,
  recordShare,
};
