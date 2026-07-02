const { google } = require("googleapis");
const { extractYoutubeVideoId } = require("./extractYoutubeVideoId");

function getYoutubeApiKey() {
  return (
    process.env.YOUTUBE_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.YOUTUBE_DATA_API_KEY ||
    ""
  ).trim();
}

/**
 * Fetch public statistics for a video (no OAuth; requires API key).
 */
async function fetchYoutubeVideoPublicStats(videoId) {
  const key = getYoutubeApiKey();
  if (!key) {
    return { error: "no_api_key", message: "YouTube API key not configured" };
  }

  const youtube = google.youtube({ version: "v3", auth: key });
  const res = await youtube.videos.list({
    part: "statistics,snippet",
    id: videoId,
  });

  const item = res.data.items?.[0];
  if (!item) {
    return {
      error: "not_found",
      message: "Video not found or not publicly accessible",
    };
  }

  const s = item.statistics || {};
  const views = parseInt(s.viewCount, 10);
  const likes = s.likeCount != null ? parseInt(s.likeCount, 10) : null;
  const comments = parseInt(s.commentCount, 10);

  return {
    title: item.snippet?.title || "",
    views: Number.isFinite(views) ? views : 0,
    likes: Number.isFinite(likes) ? likes : 0,
    comments: Number.isFinite(comments) ? comments : 0,
  };
}

/**
 * Resolve which video ID to use for metrics (published link first, then legacy YouTube review URL).
 */
function getYoutubeVideoIdForMetrics(contentDoc) {
  if (!contentDoc) return null;
  if (contentDoc.publishedYoutubeVideoId) {
    return contentDoc.publishedYoutubeVideoId;
  }
  if (contentDoc.publishedYoutubeUrl) {
    return extractYoutubeVideoId(contentDoc.publishedYoutubeUrl);
  }
  // Legacy: older submissions used YouTube as the review URL
  if (contentDoc.urlType === "youtube" && contentDoc.contentUrl) {
    return (
      contentDoc.youtubeVideoId || extractYoutubeVideoId(contentDoc.contentUrl)
    );
  }
  return null;
}

/**
 * Persist latest public YouTube stats on a Content document.
 */
async function syncYoutubeMetricsForContent(contentDoc) {
  if (!contentDoc) {
    return { skipped: true };
  }

  const vid = getYoutubeVideoIdForMetrics(contentDoc);

  if (!vid) {
    return { skipped: true, reason: "no_youtube_video" };
  }

  contentDoc.youtubeVideoId = vid;
  if (contentDoc.publishedYoutubeUrl) {
    contentDoc.publishedYoutubeVideoId = vid;
  }

  try {
    const stats = await fetchYoutubeVideoPublicStats(vid);

    if (stats.error === "no_api_key") {
      contentDoc.metricsSync = {
        lastSyncedAt: contentDoc.metricsSync?.lastSyncedAt || null,
        lastError: stats.message,
      };
      await contentDoc.save();
      return { error: "no_api_key", message: stats.message };
    }

    if (stats.error === "not_found") {
      contentDoc.metricsSync = {
        lastSyncedAt: new Date(),
        lastError: stats.message,
      };
      await contentDoc.save();
      return { error: "not_found", message: stats.message };
    }

    contentDoc.metrics = contentDoc.metrics || {};
    contentDoc.metrics.views = stats.views;
    contentDoc.metrics.likes = stats.likes;
    contentDoc.metrics.comments = stats.comments;
    if (stats.title) {
      contentDoc.videoTitle = stats.title;
    }

    contentDoc.metricsSync = {
      lastSyncedAt: new Date(),
      lastError: null,
    };

    await contentDoc.save();
    return { ok: true };
  } catch (err) {
    const msg =
      err.response?.data?.error?.message ||
      err.message ||
      "Failed to fetch YouTube stats";
    contentDoc.metricsSync = {
      lastSyncedAt: contentDoc.metricsSync?.lastSyncedAt || null,
      lastError: msg,
    };
    await contentDoc.save();
    return { error: "fetch_failed", message: msg };
  }
}

module.exports = {
  extractYoutubeVideoId,
  fetchYoutubeVideoPublicStats,
  getYoutubeVideoIdForMetrics,
  syncYoutubeMetricsForContent,
  getYoutubeApiKey,
};
