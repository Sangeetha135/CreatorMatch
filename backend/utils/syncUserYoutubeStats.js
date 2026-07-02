const User = require("../models/User");

/**
 * Mirror Influencer.youtube stats onto User.socialMedia.youtube so any feature
 * reading the User document (search, admin, legacy) sees refreshed numbers.
 */
async function syncUserYoutubeFromInfluencer(userId, yt) {
  if (!userId || !yt) return;
  const channelId = yt.channelId;
  if (!channelId) return;

  const videoCount =
    yt.totalVideos ??
    yt.contentStats?.totalVideos ??
    0;

  await User.findByIdAndUpdate(userId, {
    $set: {
      "socialMedia.youtube.channelId": channelId,
      "socialMedia.youtube.title": yt.channelName || "",
      "socialMedia.youtube.subscribers": yt.subscriberCount ?? 0,
      "socialMedia.youtube.totalViews": yt.totalViews ?? 0,
      "socialMedia.youtube.averageViews": yt.averageViews ?? 0,
      "socialMedia.youtube.videoCount": videoCount,
      "socialMedia.youtube.lastUpdated": yt.lastUpdated || new Date(),
    },
  });
}

module.exports = { syncUserYoutubeFromInfluencer };
