const express = require("express");
const router = express.Router();
const axios = require("axios");
const Influencer = require("../models/Influencer");
const protect = require("../middleware/auth");
const checkSuspension = require("../middleware/checkSuspension");

require("dotenv").config();

/** Same Meta app: Facebook App ID / Secret (Instagram Graph uses Facebook Login). */
const APP_ID =
  process.env.FACEBOOK_APP_ID || process.env.INSTAGRAM_APP_ID;
const APP_SECRET =
  process.env.FACEBOOK_APP_SECRET || process.env.INSTAGRAM_APP_SECRET;
const REDIRECT_URI =
  process.env.FACEBOOK_REDIRECT_URI ||
  process.env.INSTAGRAM_REDIRECT_URI ||
  "http://localhost:5000/api/instagram/oauth2callback";

const GRAPH_VERSION = process.env.FACEBOOK_GRAPH_VERSION || "v21.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

/**
 * Facebook Login scopes — Meta deprecated `instagram_basic` (use `instagram_business_basic`).
 * Enable each permission under App Dashboard → Permissions and Features (and Facebook Login product).
 * @see https://developers.facebook.com/docs/permissions/reference
 */
const DEFAULT_FB_SCOPES =
  "pages_show_list,instagram_business_basic";
const SCOPES =
  process.env.FACEBOOK_INSTAGRAM_SCOPES || DEFAULT_FB_SCOPES;

const frontendBase = () =>
  process.env.FRONTEND_URL || "http://localhost:3000";

function redirectWithError(res, code) {
  return res.redirect(
    `${frontendBase()}/register/influencer?instagram_error=${encodeURIComponent(code)}`
  );
}

/**
 * Exchange auth code → short-lived user token → long-lived user token (≈60 days).
 */
async function exchangeCodeForLongLivedUserToken(code) {
  const tokenRes = await axios.get(`${GRAPH_BASE}/oauth/access_token`, {
    params: {
      client_id: APP_ID,
      client_secret: APP_SECRET,
      redirect_uri: REDIRECT_URI,
      code,
    },
  });
  const shortLived = tokenRes.data?.access_token;
  if (!shortLived) {
    throw new Error("No access_token from Facebook");
  }

  const longRes = await axios.get(`${GRAPH_BASE}/oauth/access_token`, {
    params: {
      grant_type: "fb_exchange_token",
      client_id: APP_ID,
      client_secret: APP_SECRET,
      fb_exchange_token: shortLived,
    },
  });
  const longLived = longRes.data?.access_token || shortLived;
  const expiresIn = longRes.data?.expires_in || 5184000;
  const tokenExpiry = new Date(Date.now() + expiresIn * 1000);
  return { accessToken: longLived, tokenExpiry };
}

/**
 * Find first Facebook Page that has an Instagram Business/Creator account linked.
 */
async function findInstagramBusinessAccount(userAccessToken) {
  const accountsRes = await axios.get(`${GRAPH_BASE}/me/accounts`, {
    params: {
      fields: "name,access_token,instagram_business_account{id,username}",
      access_token: userAccessToken,
    },
  });

  const pages = accountsRes.data?.data || [];
  if (!pages.length) {
    return { error: "no_fb_pages" };
  }

  for (const page of pages) {
    const ig = page.instagram_business_account;
    const igId = ig?.id;
    if (!igId || !page.access_token) continue;

    return {
      pageId: page.id || null,
      pageName: page.name || "",
      pageAccessToken: page.access_token,
      instagramBusinessAccountId: igId,
      igUsernameHint: ig.username || null,
    };
  }

  return { error: "no_instagram_linked" };
}

async function fetchInstagramProfileAndMedia(pageAccessToken, igAccountId) {
  const fullFields =
    "id,username,name,profile_picture_url,followers_count,follows_count,media_count";
  const minimalFields = "id,username,media_count";

  let profile = {};
  try {
    const profileRes = await axios.get(`${GRAPH_BASE}/${igAccountId}`, {
      params: { fields: fullFields, access_token: pageAccessToken },
    });
    profile = profileRes.data || {};
  } catch (e) {
    try {
      const profileRes = await axios.get(`${GRAPH_BASE}/${igAccountId}`, {
        params: { fields: minimalFields, access_token: pageAccessToken },
      });
      profile = profileRes.data || {};
    } catch (e2) {
      console.warn("Instagram profile fields error:", e2.response?.data || e2.message);
    }
  }
  const username = profile.username || "";
  const mediaCount = parseInt(profile.media_count || 0, 10);

  let recentMedia = [];
  try {
    const mediaRes = await axios.get(`${GRAPH_BASE}/${igAccountId}/media`, {
      params: {
        fields:
          "id,media_type,permalink,thumbnail_url,like_count,comments_count,timestamp",
        access_token: pageAccessToken,
        limit: 10,
      },
    });
    const list = mediaRes.data?.data || [];
    recentMedia = list.map((m) => ({
      mediaId: m.id,
      mediaType: m.media_type || "IMAGE",
      permalink: m.permalink || "",
      thumbnailUrl: m.thumbnail_url || "",
      likeCount: m.like_count || 0,
      commentsCount: m.comments_count || 0,
      timestamp: m.timestamp ? new Date(m.timestamp) : new Date(),
    }));
  } catch (e) {
    console.warn("Instagram media fetch:", e.message);
  }

  return {
    username,
    profilePictureUrl: profile.profile_picture_url || "",
    followersCount: parseInt(profile.followers_count || 0, 10),
    followsCount: parseInt(profile.follows_count || 0, 10),
    mediaCount,
    recentMedia,
    accountType: "BUSINESS_OR_CREATOR",
  };
}

// GET /api/instagram/auth-url — Facebook Login (Instagram data via linked IG Business account)
router.get("/auth-url", protect, checkSuspension, async (req, res) => {
  try {
    if (!APP_ID || !APP_SECRET) {
      return res.status(500).json({
        message:
          "Server configuration error: Set FACEBOOK_APP_ID and FACEBOOK_APP_SECRET (or INSTAGRAM_APP_ID / INSTAGRAM_APP_SECRET) in .env",
      });
    }
    const state = req.user._id.toString();
    const authUrl =
      `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth` +
      `?client_id=${encodeURIComponent(APP_ID)}` +
      `&redirect_uri=${encodeURIComponent(REDIRECT_URI)}` +
      `&scope=${encodeURIComponent(SCOPES)}` +
      `&response_type=code` +
      `&state=${encodeURIComponent(state)}`;
    res.json({ authUrl });
  } catch (error) {
    console.error("Error generating Facebook/Instagram auth URL:", error);
    res.status(500).json({
      message: "Failed to initiate Instagram connection. Please try again.",
      details: error.message,
    });
  }
});

// GET /api/instagram/oauth2callback — Facebook OAuth callback
router.get("/oauth2callback", async (req, res) => {
  const { code, error, error_reason, state } = req.query;

  if (error) {
    console.error("Facebook OAuth error:", error, error_reason);
    return redirectWithError(res, "auth_error");
  }

  if (!code) {
    return redirectWithError(res, "missing_code");
  }

  try {
    const { accessToken: userAccessToken, tokenExpiry } =
      await exchangeCodeForLongLivedUserToken(code);

    const igContext = await findInstagramBusinessAccount(userAccessToken);
    if (igContext.error === "no_fb_pages") {
      return redirectWithError(res, "no_fb_pages");
    }
    if (igContext.error === "no_instagram_linked") {
      return redirectWithError(res, "no_instagram_linked");
    }

    const {
      pageAccessToken,
      instagramBusinessAccountId,
      pageId,
    } = igContext;

    const fetched = await fetchInstagramProfileAndMedia(
      pageAccessToken,
      instagramBusinessAccountId
    );

    const instagramData = {
      instagramUserId: instagramBusinessAccountId,
      username: fetched.username,
      profilePictureUrl: fetched.profilePictureUrl,
      accountType: fetched.accountType,
      followersCount: fetched.followersCount,
      followsCount: fetched.followsCount,
      mediaCount: fetched.mediaCount,
      recentMedia: fetched.recentMedia,
      connectionSource: "facebook_graph",
      facebookPageId: pageId || "",
      oauthTokens: {
        /** Page token — required for Instagram Graph calls on this IG account */
        accessToken: pageAccessToken,
        /** Long-lived user token — refresh Page list / tokens later */
        userAccessToken,
        tokenExpiry,
      },
      lastUpdated: new Date(),
    };

    const influencer = await Influencer.findOne({ user: state });
    if (!influencer) {
      throw new Error("Influencer not found");
    }

    influencer.instagram = instagramData;
    await influencer.save();

    const encodedData = encodeURIComponent(JSON.stringify(instagramData));
    res.redirect(
      `${frontendBase()}/register/influencer?instagramData=${encodedData}&step=3`
    );
  } catch (err) {
    console.error("Facebook/Instagram API Error:", err.response?.data || err);
    return redirectWithError(res, "server_error");
  }
});

// POST /api/instagram/refresh-data
router.post("/refresh-data", protect, checkSuspension, async (req, res) => {
  try {
    const influencer = await Influencer.findOne({ user: req.user._id });
    if (!influencer?.instagram?.oauthTokens?.accessToken) {
      return res
        .status(404)
        .json({ message: "Influencer or Instagram tokens not found" });
    }

    const ig = influencer.instagram;
    const igAccountId = ig.instagramUserId;
    let pageToken = ig.oauthTokens.accessToken;
    let userToken = ig.oauthTokens.userAccessToken;

    if (!igAccountId) {
      return res.status(400).json({ message: "Missing Instagram account id" });
    }

    // Try to refresh page token via /me/accounts if we have a user token
    if (userToken) {
      try {
        const ctx = await findInstagramBusinessAccount(userToken);
        if (!ctx.error && ctx.pageAccessToken && ctx.instagramBusinessAccountId) {
          pageToken = ctx.pageAccessToken;
          influencer.instagram.oauthTokens.accessToken = pageToken;
          if (ctx.pageId) influencer.instagram.facebookPageId = ctx.pageId;
        }
      } catch (e) {
        console.warn("Instagram token refresh (pages) skipped:", e.message);
      }
    }

    const fetched = await fetchInstagramProfileAndMedia(pageToken, igAccountId);

    influencer.instagram = {
      ...influencer.instagram.toObject
        ? influencer.instagram.toObject()
        : influencer.instagram,
      username: fetched.username || influencer.instagram.username,
      profilePictureUrl:
        fetched.profilePictureUrl || influencer.instagram.profilePictureUrl,
      followersCount: fetched.followersCount,
      followsCount: fetched.followsCount,
      mediaCount: fetched.mediaCount,
      recentMedia: fetched.recentMedia,
      lastUpdated: new Date(),
    };
    await influencer.save();

    res.json({
      message: "Instagram data updated successfully",
      data: influencer.instagram,
    });
  } catch (error) {
    console.error("Error refreshing Instagram data:", error);
    res.status(500).json({ message: "Failed to refresh Instagram data" });
  }
});

module.exports = router;
