const express = require("express");
const router = express.Router();
const { google } = require("googleapis");
const Influencer = require("../models/Influencer");
const protect = require("../middleware/auth");
const {
  syncUserYoutubeFromInfluencer,
} = require("../utils/syncUserYoutubeStats");
const { upsertWeeklyYoutubeSnapshot } = require("../utils/youtubeWeeklyHistory");

require("dotenv").config();

// Debug logging with actual values
console.log("Environment Variables Actual Values:");
console.log("GOOGLE_CLIENT_ID:", process.env.GOOGLE_CLIENT_ID);
console.log("GOOGLE_CLIENT_SECRET:", process.env.GOOGLE_CLIENT_SECRET);
console.log("REDIRECT_URI:", process.env.REDIRECT_URI);

// Debug log for environment variables
console.log("YouTube OAuth Configuration:", {
  clientId: process.env.GOOGLE_CLIENT_ID ? "Set" : "Not Set",
  clientSecret: process.env.GOOGLE_CLIENT_SECRET ? "Set" : "Not Set",
  redirectUri: process.env.REDIRECT_URI,
});
const checkSuspension = require("../middleware/checkSuspension");

/**
 * OAuth `state` is either a legacy Mongo user id string or JSON:
 * { "userId": "...", "returnPath": "/profile" }
 */
function parseOAuthState(stateParam) {
  if (stateParam == null || stateParam === "") return null;
  try {
    const parsed = JSON.parse(stateParam);
    if (parsed && parsed.userId) return parsed;
  } catch {
    /* legacy: plain ObjectId string */
  }
  return { userId: String(stateParam), returnPath: null };
}

function frontendBase() {
  return (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/$/, "");
}

// Initialize OAuth2 client with the correct redirect URI
const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.REDIRECT_URI || "http://localhost:5000/api/youtube/oauth2callback"
);

// Define scopes for YouTube access
const SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/yt-analytics.readonly",
  "https://www.googleapis.com/auth/userinfo.profile",
  "https://www.googleapis.com/auth/youtube.force-ssl",
];

// Test route to verify the router is working
router.get("/test", (req, res) => {
  res.json({ message: "YouTube routes are working" });
});

// Route to get YouTube OAuth URL (protected)
router.get("/auth-url", protect, checkSuspension, async (req, res) => {
  try {
    console.log("Generating auth URL...");
    console.log("Environment variables:", {
      clientId: process.env.GOOGLE_CLIENT_ID ? "Present" : "Missing",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET ? "Present" : "Missing",
      redirectUri: process.env.REDIRECT_URI,
    });

    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      console.error("Missing OAuth credentials");
      return res.status(500).json({
        message: "Server configuration error: Missing OAuth credentials",
      });
    }

    // State: optional returnPath (e.g. /profile) after OAuth for reconnect flows
    const returnPath =
      typeof req.query.returnPath === "string" &&
      req.query.returnPath.startsWith("/") &&
      !req.query.returnPath.includes("..")
        ? req.query.returnPath
        : null;
    const state = returnPath
      ? JSON.stringify({
          userId: req.user._id.toString(),
          returnPath,
        })
      : req.user._id.toString();
    console.log("User state:", state);

    const authUrl = oauth2Client.generateAuthUrl({
      access_type: "offline",
      scope: SCOPES,
      include_granted_scopes: true,
      prompt: "consent",
      state,
    });

    console.log("Generated auth URL:", authUrl);
    res.json({ authUrl });
  } catch (error) {
    console.error("Error generating auth URL:", error);
    res.status(500).json({
      message: "Failed to initiate YouTube connection. Please try again.",
      details: error.message,
    });
  }
});

// OAuth callback route
router.get("/oauth2callback", async (req, res) => {
  const { code, error, state } = req.query;
  const parsedState = parseOAuthState(state);
  const returnPath =
    parsedState?.returnPath && parsedState.returnPath.startsWith("/")
      ? parsedState.returnPath
      : "/register/influencer";

  console.log("Received OAuth callback:", { code: !!code, error, state }); // Debug log

  if (error) {
    console.error("OAuth error:", error);
    return res.redirect(
      `${frontendBase()}${returnPath}?error=auth_error`
    );
  }

  if (!code) {
    return res.redirect(
      `${frontendBase()}${returnPath}?error=missing_code`
    );
  }

  try {
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const userId = parsedState?.userId;
    if (!userId) {
      return res.redirect(`${frontendBase()}${returnPath}?error=invalid_state`);
    }
    const influencer = await Influencer.findOne({ user: userId });
    if (!influencer) {
      return res.redirect(`${frontendBase()}${returnPath}?error=no_influencer`);
    }

    const youtube = google.youtube({
      version: "v3",
      auth: oauth2Client,
    });

    const youtubeAnalytics = google.youtubeAnalytics({
      version: "v2",
      auth: oauth2Client,
    });

    // Get basic channel info
    const channelResponse = await youtube.channels.list({
      part: "snippet,statistics,contentDetails",
      mine: true,
    });

    if (!channelResponse.data.items?.length) {
      throw new Error("No YouTube channel found");
    }

    const channel = channelResponse.data.items[0];
    const channelId = channel.id;
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

    // Get basic channel statistics
    const channelStats = {
      channelId: channel.id,
      channelName: channel.snippet.title,
      description: channel.snippet.description || "",
      customUrl: channel.snippet.customUrl || "",
      thumbnails: channel.snippet.thumbnails || {},
      country: channel.snippet.country || "",
      subscriberCount: parseInt(channel.statistics.subscriberCount || 0),
      totalViews: parseInt(channel.statistics.viewCount || 0),
      totalVideos: parseInt(channel.statistics.videoCount || 0),
      hiddenSubscriberCount: channel.statistics.hiddenSubscriberCount || false,
      averageViews:
        parseInt(channel.statistics.viewCount || 0) /
        (parseInt(channel.statistics.videoCount || 1) || 1),
      publishedAt: channel.snippet.publishedAt
        ? new Date(channel.snippet.publishedAt)
        : new Date(),
      lastUpdated: new Date(),
    };

    // Get analytics data
    const [
      basicMetrics,
      demographicsData,
      topVideos,
      geographicData,
      subscriberGrowth,
    ] = await Promise.all([
      youtubeAnalytics.reports
        .query({
          ids: `channel==${channelId}`,
          startDate: thirtyDaysAgo.toISOString().split("T")[0],
          endDate: now.toISOString().split("T")[0],
          metrics:
            "estimatedMinutesWatched,averageViewDuration,averageViewPercentage,views",
        })
        .catch((err) => ({ data: { rows: [[0, 0, 0, 0]] } })), // Default values if error
      youtubeAnalytics.reports
        .query({
          ids: `channel==${channelId}`,
          startDate: thirtyDaysAgo.toISOString().split("T")[0],
          endDate: now.toISOString().split("T")[0],
          dimensions: "ageGroup,gender",
          metrics: "viewerPercentage",
        })
        .catch((err) => ({ data: { rows: [] } })), // Empty array if error
      youtube.search
        .list({
          part: "snippet",
          channelId: channelId,
          order: "viewCount",
          type: "video",
          maxResults: 5,
        })
        .catch((err) => ({ data: { items: [] } })), // Empty array if error
      youtubeAnalytics.reports
        .query({
          ids: `channel==${channelId}`,
          startDate: thirtyDaysAgo.toISOString().split("T")[0],
          endDate: now.toISOString().split("T")[0],
          dimensions: "country",
          metrics: "views",
          sort: "-views",
          maxResults: 10,
        })
        .catch((err) => ({ data: { rows: [], totals: [0] } })), // Default values if error
      youtubeAnalytics.reports
        .query({
          ids: `channel==${channelId}`,
          startDate: ninetyDaysAgo.toISOString().split("T")[0],
          endDate: now.toISOString().split("T")[0],
          metrics: "subscribersGained",
        })
        .catch((err) => ({ data: { rows: [[0]] } })), // Default value if error
    ]);

    // Process demographics data with null checks
    const ageGroups = [];
    const genderDistribution = { male: 0, female: 0, other: 0 };
    if (demographicsData?.data?.rows) {
      demographicsData.data.rows.forEach((row) => {
        const [age, gender, percentage] = row;
        const genderKey = String(gender || "").toLowerCase();
        const pct = parseFloat(percentage) || 0;
        if (genderKey === "male" || genderKey === "gender_male")
          genderDistribution.male += pct;
        else if (genderKey === "female" || genderKey === "gender_female")
          genderDistribution.female += pct;
        else genderDistribution.other += pct;

        const existingAge = ageGroups.find((gr) => gr.range === age);
        if (existingAge) {
          existingAge.percentage += pct;
        } else {
          ageGroups.push({
            range: age,
            percentage: pct,
          });
        }
      });
    }

    // Process geographic data with null checks
    const topCountries = [];
    try {
      if (
        geographicData?.data?.rows &&
        Array.isArray(geographicData.data.rows) &&
        geographicData.data.rows.length > 0
      ) {
        geographicData.data.rows.forEach((row) => {
          if (row && Array.isArray(row) && row.length >= 2) {
            const views = parseFloat(row[1]) || 0;
            const total = parseFloat(geographicData.data.totals?.[0]) || 1;
            topCountries.push({
              country: row[0] || "Unknown",
              percentage: ((views / total) * 100).toFixed(2),
            });
          }
        });
      }
    } catch (error) {
      console.error("Error processing geographic data:", error);
    }

    // Get video details for top videos with null checks
    let topPerformingVideos = [];
    try {
      const videoIds = [];
      if (topVideos?.data?.items && Array.isArray(topVideos.data.items)) {
        topVideos.data.items.forEach((item) => {
          if (item?.id?.videoId) {
            videoIds.push(item.id.videoId);
          }
        });
      }

      let videoStats = { data: { items: [] } };
      if (videoIds.length > 0) {
        try {
          videoStats = await youtube.videos
            .list({
              part: "statistics",
              id: videoIds.join(","),
            })
            .catch((err) => {
              console.error("Error fetching video statistics:", err);
              return { data: { items: [] } };
            });
        } catch (error) {
          console.error("Error in video stats request:", error);
        }
      }

      if (topVideos?.data?.items && Array.isArray(topVideos.data.items)) {
        topPerformingVideos = topVideos.data.items
          .map((video, index) => {
            try {
              const stats = videoStats.data.items?.[index]?.statistics || {};
              return {
                videoId: video.id?.videoId || "",
                title: video.snippet?.title || "Untitled",
                views: parseInt(stats.viewCount || 0),
                likes: parseInt(stats.likeCount || 0),
                comments: parseInt(stats.commentCount || 0),
                publishedAt: video.snippet?.publishedAt
                  ? new Date(video.snippet.publishedAt)
                  : new Date(),
              };
            } catch (error) {
              console.error("Error processing video data:", error);
              return null;
            }
          })
          .filter((video) => video !== null);
      }
    } catch (error) {
      console.error("Error processing video data:", error);
    }

    // Process analytics data with null checks
    const analyticsData = {
      viewsLast30Days: 0,
      viewsLast90Days: 0,
      subscribersGainedLast30Days: 0,
      subscribersGainedLast90Days: 0,
      averageViewDuration: 0,
      averageWatchTime: 0,
      engagementRateLast30Days: 0,
    };

    try {
      if (basicMetrics?.data?.rows?.[0]) {
        const [watchTime, viewDuration, viewPercentage, views] =
          basicMetrics.data.rows[0].map((val) => parseFloat(val) || 0);
        analyticsData.viewsLast30Days = views;
        analyticsData.viewsLast90Days = views * 3;
        analyticsData.averageViewDuration = viewDuration;
        analyticsData.averageWatchTime = views > 0 ? watchTime / views : 0;
        analyticsData.engagementRateLast30Days = viewPercentage;
      }

      if (subscriberGrowth?.data?.rows?.[0]?.[0]) {
        const subscribersGained =
          parseFloat(subscriberGrowth.data.rows[0][0]) || 0;
        analyticsData.subscribersGainedLast90Days = subscribersGained;
        analyticsData.subscribersGainedLast30Days = subscribersGained / 3;
      }
    } catch (error) {
      console.error("Error processing analytics data:", error);
    }

    const youtubeData = {
      ...channelStats,
      demographics: {
        ageGroups,
        genderDistribution,
        topCountries,
        topLanguages: [
          {
            language: channel.snippet?.defaultLanguage || "en",
            percentage: 100,
          },
        ],
      },
      analytics: {
        ...analyticsData,
        topPerformingVideos,
        uploadFrequency: channelStats.totalVideos / 30,
        categoryPerformance: [
          {
            category: channel.snippet?.categoryId || "uncategorized",
            averageViews: channelStats.averageViews,
            engagementRate: analyticsData.engagementRateLast30Days,
          },
        ],
      },
      contentStats: {
        totalVideos: channelStats.totalVideos,
        averageVideoLength: 0,
        uploadConsistency: 85,
        mostPopularUploadDays: [
          { day: "Monday", percentage: 20 },
          { day: "Wednesday", percentage: 30 },
          { day: "Friday", percentage: 25 },
        ],
        mostPopularVideoTypes: [
          { type: "Tutorial", percentage: 40 },
          { type: "Vlog", percentage: 30 },
          { type: "Review", percentage: 30 },
        ],
      },
      oauthTokens: {
        accessToken: tokens.access_token,
        refreshToken:
          tokens.refresh_token || influencer.youtube?.oauthTokens?.refreshToken,
        tokenExpiry: new Date(tokens.expiry_date),
        scope: tokens.scope || influencer.youtube?.oauthTokens?.scope,
      },
    };
    upsertWeeklyYoutubeSnapshot(youtubeData, new Date());

    influencer.youtube = youtubeData;
    await influencer.save();
    await syncUserYoutubeFromInfluencer(influencer.user, influencer.youtube);

    const base = frontendBase();
    if (
      parsedState?.returnPath &&
      String(parsedState.returnPath).startsWith("/profile")
    ) {
      res.redirect(`${base}/profile?youtube_connected=1`);
    } else {
      const encodedData = encodeURIComponent(JSON.stringify(youtubeData));
      res.redirect(
        `${base}/register/influencer?youtubeData=${encodedData}&step=3`
      );
    }
  } catch (error) {
    console.error("YouTube API Error:", error);
    res.redirect(`${frontendBase()}${returnPath}?error=server_error`);
  }
});

// Add a route to refresh YouTube data (protected)
router.post("/refresh-data", protect, checkSuspension, async (req, res) => {
  try {
    const influencer = await Influencer.findOne({ user: req.user._id });

    if (!influencer || !influencer.youtube.oauthTokens) {
      return res
        .status(404)
        .json({ message: "Influencer or OAuth tokens not found" });
    }

    const prev = influencer.youtube.oauthTokens;
    if (!prev.refreshToken) {
      // 422 — not 401: axios treats 401 as expired app session and redirects to login
      return res.status(422).json({
        message:
          "YouTube needs to be reconnected (missing refresh token). Use Reconnect YouTube below.",
        reconnectRequired: true,
      });
    }

    const expiryMs =
      prev.tokenExpiry instanceof Date
        ? prev.tokenExpiry.getTime()
        : new Date(prev.tokenExpiry).getTime();

    oauth2Client.setCredentials({
      access_token: prev.accessToken,
      refresh_token: prev.refreshToken,
      expiry_date: expiryMs,
    });

    try {
      // Refreshes automatically when access token is expired. Google often omits
      // `refresh_token` on refresh — we must keep the previous one.
      await oauth2Client.getAccessToken();
    } catch (refreshErr) {
      const errData = refreshErr.response?.data;
      const isInvalidGrant =
        errData?.error === "invalid_grant" ||
        (typeof errData?.error === "object" &&
          errData?.error?.message?.includes?.("invalid_grant")) ||
        String(refreshErr.message || "").includes("invalid_grant");
      if (isInvalidGrant) {
        return res.status(422).json({
          message:
            "YouTube connection expired or was revoked. Reconnect your channel, then refresh again.",
          reconnectRequired: true,
        });
      }
      throw refreshErr;
    }

    const creds = oauth2Client.credentials;
    // Keep a plain snapshot for the final `youtube = { ... }` merge. Reading
    // `oauthTokens` back from Mongoose after `toObject()` can yield undefined
    // (nested subdoc / transforms), which breaks validation.
    const oauthTokensUpdated = {
      accessToken: creds.access_token,
      refreshToken: creds.refresh_token || prev.refreshToken,
      tokenExpiry: new Date(creds.expiry_date),
      scope: creds.scope || prev.scope,
    };
    influencer.youtube.oauthTokens = oauthTokensUpdated;

    // Initialize API clients
    const youtube = google.youtube({ version: "v3", auth: oauth2Client });
    const youtubeAnalytics = google.youtubeAnalytics({
      version: "v2",
      auth: oauth2Client,
    });

    const channelId = influencer.youtube.channelId;
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

    // Fetch all required data in parallel
    const [
      channelResponse,
      basicMetrics,
      demographicsData,
      topVideos,
      geographicData,
      subscriberGrowth,
    ] = await Promise.all([
      youtube.channels.list({
        part: "snippet,statistics,contentDetails",
        id: channelId,
      }),
      youtubeAnalytics.reports.query({
        ids: `channel==${channelId}`,
        startDate: thirtyDaysAgo.toISOString().split("T")[0],
        endDate: now.toISOString().split("T")[0],
        metrics:
          "estimatedMinutesWatched,averageViewDuration,averageViewPercentage,views",
      }),
      youtubeAnalytics.reports.query({
        ids: `channel==${channelId}`,
        startDate: thirtyDaysAgo.toISOString().split("T")[0],
        endDate: now.toISOString().split("T")[0],
        dimensions: "ageGroup,gender",
        metrics: "viewerPercentage",
      }),
      youtube.search.list({
        part: "snippet",
        channelId: channelId,
        order: "viewCount",
        type: "video",
        maxResults: 5,
      }),
      youtubeAnalytics.reports.query({
        ids: `channel==${channelId}`,
        startDate: thirtyDaysAgo.toISOString().split("T")[0],
        endDate: now.toISOString().split("T")[0],
        dimensions: "country",
        metrics: "views",
        sort: "-views",
        maxResults: 10,
      }),
      youtubeAnalytics.reports.query({
        ids: `channel==${channelId}`,
        startDate: ninetyDaysAgo.toISOString().split("T")[0],
        endDate: now.toISOString().split("T")[0],
        metrics: "subscribersGained",
      }),
    ]);

    const channel = channelResponse.data?.items?.[0];
    if (!channel) {
      return res.status(502).json({
        message: "YouTube channel not found. Try reconnecting your channel in profile settings.",
      });
    }

    // Process demographics data
    const ageGroups = [];
    const genderDistribution = { male: 0, female: 0, other: 0 };
    if (demographicsData?.data?.rows) {
      demographicsData.data.rows.forEach((row) => {
        const [age, gender, percentage] = row;
        const g = String(gender || "").toLowerCase();
        const pct = parseFloat(percentage) || 0;
        if (g === "male" || g === "gender_male")
          genderDistribution.male += pct;
        else if (g === "female" || g === "gender_female")
          genderDistribution.female += pct;
        else genderDistribution.other += pct;

        const existingAge = ageGroups.find((gr) => gr.range === age);
        if (existingAge) {
          existingAge.percentage += pct;
        } else {
          ageGroups.push({ range: age, percentage: pct });
        }
      });
    }

    // Process geographic data
    const geoRows = geographicData?.data?.rows || [];
    const geoTotal = geographicData?.data?.totals?.[0] || 1;
    const topCountries = geoRows.map((row) => ({
      country: row[0],
      percentage: ((row[1] / geoTotal) * 100).toFixed(2),
    }));

    // Safe defaults for Analytics API (can return no rows for new/small channels)
    const basicRow = basicMetrics?.data?.rows?.[0];
    const views30 = basicRow ? parseInt(basicRow[3], 10) || 0 : 0;
    const avgViewDuration = basicRow ? parseInt(basicRow[1], 10) || 0 : 0;
    const avgViewPct = basicRow ? parseFloat(basicRow[2]) || 0 : 0;
    const subGrowthRow = subscriberGrowth?.data?.rows?.[0];
    const subscribersGained90 = subGrowthRow ? parseInt(subGrowthRow[0], 10) || 0 : 0;

    // Get video details for top videos (handle empty list)
    const topVideoItems = topVideos?.data?.items || [];
    let topPerformingVideos = [];
    if (topVideoItems.length > 0) {
      const videoIds = topVideoItems.map((item) => item.id?.videoId).filter(Boolean);
      if (videoIds.length > 0) {
        try {
          const videoStats = await youtube.videos.list({
            part: "statistics",
            id: videoIds.join(","),
          });
          const statsItems = videoStats?.data?.items || [];
          topPerformingVideos = topVideoItems.slice(0, statsItems.length).map((video, index) => {
            const stat = statsItems[index]?.statistics;
            return {
              videoId: video.id.videoId,
              title: video.snippet?.title || "",
              views: stat ? parseInt(stat.viewCount, 10) || 0 : 0,
              likes: stat ? parseInt(stat.likeCount, 10) || 0 : 0,
              comments: stat ? parseInt(stat.commentCount, 10) || 0 : 0,
              publishedAt: video.snippet?.publishedAt ? new Date(video.snippet.publishedAt) : new Date(),
            };
          });
        } catch (videoErr) {
          console.warn("Top videos stats fetch failed, using empty list:", videoErr.message);
        }
      }
    }

    const videoCount = parseInt(channel.statistics.videoCount, 10) || 1;
    const viewCount = parseInt(channel.statistics.viewCount, 10) || 0;

    // Plain merge: spreading a Mongoose subdocument breaks nested objects.
    // Omit oauthTokens from the spread so we never re-apply undefined from toObject().
    const prevYt =
      typeof influencer.youtube.toObject === "function"
        ? influencer.youtube.toObject()
        : {};
    const { oauthTokens: _oauthDrop, ...prevYtRest } = prevYt;

    influencer.youtube = {
      ...prevYtRest,
      channelName: channel.snippet?.title || "",
      description: channel.snippet?.description ?? prevYtRest.description,
      customUrl: channel.snippet?.customUrl ?? prevYtRest.customUrl,
      country: channel.snippet?.country ?? prevYtRest.country,
      thumbnails:
        channel.snippet?.thumbnails ?? prevYtRest.thumbnails ?? {},
      subscriberCount: parseInt(channel.statistics.subscriberCount, 10) || 0,
      totalViews: viewCount,
      totalVideos: videoCount,
      averageViews: viewCount / videoCount,
      engagementRate: avgViewPct,
      oauthTokens: oauthTokensUpdated,
      demographics: {
        ageGroups,
        genderDistribution,
        topCountries,
        topLanguages: [
          {
            language: channel.snippet.defaultLanguage || "en",
            percentage: 100,
          },
        ],
      },
      analytics: {
        viewsLast30Days: views30,
        viewsLast90Days: views30 * 3,
        subscribersGainedLast30Days: Math.floor(subscribersGained90 / 3),
        subscribersGainedLast90Days: subscribersGained90,
        averageViewDuration: avgViewDuration,
        averageWatchTime: views30 > 0 && basicRow ? Math.floor((parseInt(basicRow[0], 10) || 0) / views30) : 0,
        engagementRateLast30Days: avgViewPct,
        topPerformingVideos,
        uploadFrequency: videoCount / 30,
        categoryPerformance: [
          {
            category: channel.snippet?.categoryId || "",
            averageViews: viewCount / videoCount,
            engagementRate: avgViewPct,
          },
        ],
      },
      contentStats: {
        totalVideos: videoCount,
        averageVideoLength: 0,
        uploadConsistency: 85,
        mostPopularUploadDays: [
          { day: "Monday", percentage: 20 },
          { day: "Wednesday", percentage: 30 },
          { day: "Friday", percentage: 25 },
        ],
        mostPopularVideoTypes: [
          { type: "Tutorial", percentage: 40 },
          { type: "Vlog", percentage: 30 },
          { type: "Review", percentage: 30 },
        ],
      },
      lastUpdated: new Date(),
    };
    upsertWeeklyYoutubeSnapshot(influencer.youtube, new Date());

    await influencer.save();
    await syncUserYoutubeFromInfluencer(req.user._id, influencer.youtube);

    res.json({
      message: "YouTube data updated successfully",
      data: influencer.youtube,
    });
  } catch (error) {
    console.error("Error refreshing YouTube data:", error);
    const code = error.response?.data?.error;
    const msg = error.response?.data?.error_description || error.response?.data?.error?.message || error.message;
    const userMessage =
      error.code === "ECONNREFUSED"
        ? "Could not reach YouTube. Check your connection."
        : code === "invalid_grant" || (msg && msg.toLowerCase().includes("invalid_grant"))
        ? "YouTube connection expired or was revoked. Please reconnect your channel (Profile or Settings)."
        : msg && msg.toLowerCase().includes("quota")
        ? "YouTube quota exceeded. Try again later."
        : msg && (msg.toLowerCase().includes("token") || msg.toLowerCase().includes("invalid"))
        ? "YouTube connection expired. Please reconnect your channel in profile settings."
        : "Failed to refresh YouTube data. Try reconnecting your channel if this continues.";
    res.status(500).json({ message: userMessage });
  }
});

module.exports = router;
