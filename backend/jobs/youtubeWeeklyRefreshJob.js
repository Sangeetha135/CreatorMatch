const { google } = require("googleapis");
const Influencer = require("../models/Influencer");
const { syncUserYoutubeFromInfluencer } = require("../utils/syncUserYoutubeStats");
const { upsertWeeklyYoutubeSnapshot } = require("../utils/youtubeWeeklyHistory");

function createOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.REDIRECT_URI || "http://localhost:5000/api/youtube/oauth2callback"
  );
}

async function refreshSingleInfluencerYouTube(influencer) {
  if (!influencer?.youtube?.channelId || !influencer?.youtube?.oauthTokens?.refreshToken) {
    return { refreshed: false, reason: "missing_channel_or_refresh_token" };
  }

  const oauth2Client = createOAuthClient();
  const prev = influencer.youtube.oauthTokens;
  const expiryMs =
    prev.tokenExpiry instanceof Date
      ? prev.tokenExpiry.getTime()
      : new Date(prev.tokenExpiry || Date.now()).getTime();

  oauth2Client.setCredentials({
    access_token: prev.accessToken,
    refresh_token: prev.refreshToken,
    expiry_date: expiryMs,
  });

  await oauth2Client.getAccessToken();
  const creds = oauth2Client.credentials;

  const youtube = google.youtube({ version: "v3", auth: oauth2Client });
  const channelResponse = await youtube.channels.list({
    part: "snippet,statistics,contentDetails",
    id: influencer.youtube.channelId,
  });

  const channel = channelResponse.data?.items?.[0];
  if (!channel) return { refreshed: false, reason: "channel_not_found" };

  const videoCount = parseInt(channel.statistics?.videoCount, 10) || 1;
  const viewCount = parseInt(channel.statistics?.viewCount, 10) || 0;

  influencer.youtube.channelName = channel.snippet?.title || influencer.youtube.channelName || "";
  influencer.youtube.description = channel.snippet?.description ?? influencer.youtube.description;
  influencer.youtube.customUrl = channel.snippet?.customUrl ?? influencer.youtube.customUrl;
  influencer.youtube.country = channel.snippet?.country ?? influencer.youtube.country;
  influencer.youtube.thumbnails = channel.snippet?.thumbnails ?? influencer.youtube.thumbnails ?? {};
  influencer.youtube.subscriberCount = parseInt(channel.statistics?.subscriberCount, 10) || 0;
  influencer.youtube.totalViews = viewCount;
  influencer.youtube.totalVideos = videoCount;
  influencer.youtube.hiddenSubscriberCount = !!channel.statistics?.hiddenSubscriberCount;
  influencer.youtube.averageViews = viewCount / videoCount;
  influencer.youtube.publishedAt = channel.snippet?.publishedAt
    ? new Date(channel.snippet.publishedAt)
    : influencer.youtube.publishedAt;
  influencer.youtube.lastUpdated = new Date();
  influencer.youtube.oauthTokens = {
    accessToken: creds.access_token,
    refreshToken: creds.refresh_token || prev.refreshToken,
    tokenExpiry: new Date(creds.expiry_date || Date.now()),
    scope: creds.scope || prev.scope,
  };

  upsertWeeklyYoutubeSnapshot(influencer.youtube, new Date());

  await influencer.save();
  await syncUserYoutubeFromInfluencer(influencer.user, influencer.youtube);
  return { refreshed: true };
}

async function runWeeklyYouTubeRefresh() {
  const influencers = await Influencer.find({
    "youtube.channelId": { $exists: true, $ne: null },
    "youtube.oauthTokens.refreshToken": { $exists: true, $ne: null },
  });

  let refreshed = 0;
  let failed = 0;

  for (const influencer of influencers) {
    try {
      const result = await refreshSingleInfluencerYouTube(influencer);
      if (result.refreshed) refreshed += 1;
    } catch (error) {
      failed += 1;
      console.warn(
        `Weekly YouTube refresh failed for influencer ${influencer._id}:`,
        error.message
      );
    }
  }

  return { total: influencers.length, refreshed, failed };
}

module.exports = {
  runWeeklyYouTubeRefresh,
};
