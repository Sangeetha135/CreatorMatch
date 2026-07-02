import React, { useState, useEffect } from "react";
import { useParams, useLocation } from "react-router-dom";
import {
  Container,
  Box,
  Typography,
  Avatar,
  Paper,
  Grid,
  Chip,
  Divider,
  CircularProgress,
  Stack,
  Tabs,
  Tab,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import { MdVerified } from "react-icons/md";
import BusinessIcon from "@mui/icons-material/Business";
import LanguageIcon from "@mui/icons-material/Language";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import BarChartIcon from "@mui/icons-material/BarChart";
import SendIcon from "@mui/icons-material/Send";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import TranslateOutlinedIcon from "@mui/icons-material/TranslateOutlined";
import StarOutlineIcon from "@mui/icons-material/StarOutline";
import RecordVoiceOverOutlinedIcon from "@mui/icons-material/RecordVoiceOverOutlined";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import LabelOutlinedIcon from "@mui/icons-material/LabelOutlined";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { FaYoutube } from "react-icons/fa";
import api from "../services/api";
import { formatINR } from "../utils/currency";
import { useAuth } from "../contexts/AuthContext";
import FollowButton from "../components/FollowButton";
import FollowList from "../components/FollowList";
import YouTubeAnalytics from "../components/YouTubeAnalytics/YouTubeAnalytics";
import "./Profile/BrandProfile.css";

const safeGet = (obj, path, defaultValue = 0) => {
  try {
    const result = path.split(".").reduce((o, key) => (o || {})[key], obj);
    return result !== undefined ? result : defaultValue;
  } catch (e) {
    return defaultValue;
  }
};

function formatWebsiteDisplay(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const u = new URL(withProto);
    return (u.hostname + u.pathname).replace(/\/$/, "") || trimmed;
  } catch {
    return trimmed.replace(/^https?:\/\//i, "");
  }
}

function StatTile({ icon, valueLine, subtitle, bgcolor }) {
  const theme = useTheme();
  return (
    <Paper
      elevation={0}
      sx={{
        p: 2,
        borderRadius: 2,
        height: "100%",
        bgcolor,
        border: `1px solid ${alpha(theme.palette.divider, 0.35)}`,
        display: "flex",
        alignItems: "flex-start",
        gap: 1.5,
      }}
    >
      <Box sx={{ color: "primary.main", opacity: 0.9, display: "flex", mt: 0.25 }}>{icon}</Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h5" fontWeight={700} lineHeight={1.2}>{valueLine}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{subtitle}</Typography>
      </Box>
    </Paper>
  );
}

const UserProfile = () => {
  const theme = useTheme();
  const { userId } = useParams();
  const location = useLocation();
  const { user: currentUser } = useAuth();

  const [profile, setProfile] = useState(null);
  const [campaignStats, setCampaignStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [detailTab, setDetailTab] = useState(0);

  const isOwnProfile =
    location.pathname === "/profile" ||
    (currentUser?._id && userId && String(currentUser._id) === String(userId));

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true);
        const targetId = isOwnProfile ? currentUser?._id : userId;
        const [profileRes, statsRes] = await Promise.allSettled([
          api.get(`/api/users/profile/${targetId}`),
          api.get(`/api/users/campaign-stats/${targetId}`),
        ]);
        const profileData = profileRes.status === "fulfilled" ? profileRes.value.data : null;
        const statsData = statsRes.status === "fulfilled" ? statsRes.value.data : {};
        if (!profileData) throw new Error("Profile not found");
        setProfile({ ...profileData, campaignStats: statsData });
        setCampaignStats(statsData);
        setError(null);
      } catch (err) {
        setError(err.response?.data?.message || err.message || "Failed to load profile");
        setProfile(null);
      } finally {
        setLoading(false);
      }
    };

    if (userId || location.pathname === "/profile") fetchProfile();
  }, [userId, location.pathname, currentUser]);

  const pastel = {
    blue: alpha(theme.palette.primary.main, 0.1),
    green: alpha(theme.palette.success.main, 0.12),
    teal: alpha(theme.palette.info.main, 0.12),
    purple: alpha(theme.palette.secondary.main, 0.12),
  };

  const stats = campaignStats || {};
  const total = stats.totalCampaigns || stats.total || 0;
  const active = stats.activeCampaigns || stats.active || 0;
  const completed = stats.completedCampaigns || stats.completed || 0;
  const pending = stats.pendingCampaigns || stats.pending || 0;
  const earnings = stats.totalEarnings || 0;
  const successRate = stats.successRate || 0;

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 6, display: "flex", justifyContent: "center" }}>
        <CircularProgress />
      </Container>
    );
  }

  if (error || !profile) {
    return (
      <Container maxWidth="lg" sx={{ py: 6 }}>
        <Paper sx={{ p: 3, textAlign: "center" }}>
          <Typography variant="h6" color="error">{error || "Profile not found"}</Typography>
        </Paper>
      </Container>
    );
  }

  const isInfluencer = profile.role === "influencer";
  const isBrand = profile.role === "brand";

  const displayName = isBrand
    ? profile.companyName || profile.name
    : profile.name;

  const avatarSrc = profile.profilePictureUrl || profile.profilePicture || profile.logoUrl ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName || "User")}&background=${encodeURIComponent(theme.palette.primary.main)}&color=fff`;

  const categoryLabel = isInfluencer
    ? (profile.categories || []).join(", ") || "—"
    : (profile.preferredCategories || []).join(", ") || profile.industry || "—";

  const formatNumber = (num) => {
    if (!num) return 0;
    const n = parseInt(num, 10);
    if (isNaN(n)) return 0;
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return n;
  };

  const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

  return (
    <Container maxWidth="lg" className="brand-profile-page" sx={{ py: { xs: 2, sm: 3 } }}>
      {/* Banner + Avatar + Name */}
      <Paper elevation={2} sx={{ borderRadius: 3, overflow: "hidden", mb: 3, boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}>
        <Box
          className="brand-profile-banner"
          sx={{
            height: { xs: 120, sm: 150 },
            background: `linear-gradient(125deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 45%, ${alpha(theme.palette.primary.light, 0.95)} 100%)`,
            position: "relative",
          }}
        />

        <Box sx={{ px: { xs: 2, sm: 3 }, pb: 3, pt: 0 }}>
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", lg: "row" },
              alignItems: { xs: "center", lg: "flex-start" },
              justifyContent: "space-between",
              gap: 2,
              mt: { xs: -7, sm: -8 },
            }}
          >
            <Box
              sx={{
                display: "flex",
                flexDirection: { xs: "column", sm: "row" },
                alignItems: { xs: "center", sm: "flex-start" },
                gap: { xs: 2, sm: 3 },
                width: "100%",
              }}
            >
              <Avatar
                src={avatarSrc}
                alt={displayName}
                sx={{
                  width: { xs: 100, sm: 120 },
                  height: { xs: 100, sm: 120 },
                  border: "4px solid",
                  borderColor: "background.paper",
                  boxShadow: 2,
                  flexShrink: 0,
                }}
              />

              <Box sx={{ textAlign: { xs: "center", sm: "left" }, pt: { sm: 8, xs: 0 }, flex: 1, minWidth: 0 }}>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent={{ xs: "center", sm: "flex-start" }}
                  spacing={1}
                  flexWrap="wrap"
                  useFlexGap
                >
                  <Typography variant="h4" component="h1" fontWeight={700}>{displayName}</Typography>
                  {profile.isVerified && (
                    <MdVerified style={{ color: theme.palette.primary.main, fontSize: 28, flexShrink: 0 }} title="Verified" />
                  )}
                  <Chip
                    label={isInfluencer ? "Influencer" : "Brand"}
                    size="small"
                    sx={{
                      bgcolor: isInfluencer ? "primary.main" : "secondary.main",
                      color: "white",
                      fontWeight: 600,
                    }}
                  />
                </Stack>

                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent={{ xs: "center", sm: "flex-start" }}
                  flexWrap="wrap"
                  useFlexGap
                  sx={{ mt: 1, color: "text.secondary", gap: 1.5 }}
                >
                  {profile.location && (
                    <Stack direction="row" alignItems="center" spacing={0.5}>
                      <PlaceOutlinedIcon fontSize="small" />
                      <Typography variant="body1">{profile.location}</Typography>
                    </Stack>
                  )}
                  {isInfluencer && profile.languages?.length > 0 && (
                    <Stack direction="row" alignItems="center" spacing={0.5}>
                      <TranslateOutlinedIcon fontSize="small" />
                      <Typography variant="body1">{profile.languages.join(", ")}</Typography>
                    </Stack>
                  )}
                  {isInfluencer && profile.rating > 0 && (
                    <Stack direction="row" alignItems="center" spacing={0.5}>
                      <StarOutlineIcon fontSize="small" />
                      <Typography variant="body1">
                        {profile.rating.toFixed(1)} ({profile.totalReviews || 0} reviews)
                      </Typography>
                    </Stack>
                  )}
                  {isBrand && profile.industry && (
                    <Stack direction="row" alignItems="center" spacing={0.5}>
                      <BusinessIcon fontSize="small" />
                      <Typography variant="body1">{profile.industry}</Typography>
                    </Stack>
                  )}
                </Stack>

                {isInfluencer && profile.youtube?.channelName && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    <FaYoutube style={{ verticalAlign: "middle", marginRight: 6 }} />
                    {profile.youtube.channelName}
                  </Typography>
                )}

                {isBrand && profile.website && (
                  <Stack direction="row" alignItems="center" justifyContent={{ xs: "center", sm: "flex-start" }} spacing={0.75} sx={{ mt: 0.75 }}>
                    <LanguageIcon fontSize="small" sx={{ color: "text.secondary" }} />
                    <Typography
                      component="a"
                      variant="body1"
                      href={profile.website.startsWith("http") ? profile.website : `https://${profile.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      sx={{ color: "primary.main", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 0.5, "&:hover": { textDecoration: "underline" } }}
                    >
                      {formatWebsiteDisplay(profile.website)}
                      <OpenInNewIcon sx={{ fontSize: 16, opacity: 0.8 }} />
                    </Typography>
                  </Stack>
                )}
              </Box>
            </Box>

            {/* Follow button (only for other users) */}
            {!isOwnProfile && currentUser && userId && String(currentUser._id) !== String(userId) && (
              <Box sx={{ pt: { xs: 2, sm: 3, lg: 11 }, alignSelf: { xs: "stretch", lg: "flex-start" } }}>
                <FollowButton userId={userId} userName={displayName} />
              </Box>
            )}
          </Box>
        </Box>
      </Paper>

      {/* Stat tiles */}
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatTile icon={<BarChartIcon sx={{ fontSize: 32 }} />} valueLine={`${total} Total`} subtitle="Total Campaigns" bgcolor={pastel.blue} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatTile icon={<SendIcon sx={{ fontSize: 30 }} />} valueLine={`${active}`} subtitle="Active Campaigns" bgcolor={pastel.green} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatTile icon={<CheckCircleOutlineIcon sx={{ fontSize: 32 }} />} valueLine={`${completed}`} subtitle="Completed Campaigns" bgcolor={pastel.teal} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatTile icon={<HourglassEmptyIcon sx={{ fontSize: 32 }} />} valueLine={`${pending}`} subtitle="Pending Campaigns" bgcolor={pastel.purple} />
        </Grid>
      </Grid>

      {/* Earnings + Success Rate */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} md={4}>
          <Paper
            elevation={0}
            sx={{
              p: 2.5, borderRadius: 2, height: "100%", minHeight: 88,
              background: `linear-gradient(95deg, ${alpha(theme.palette.warning.light, 0.55)} 0%, ${alpha("#ffcc80", 0.45)} 40%, ${alpha(theme.palette.warning.main, 0.28)} 100%)`,
              border: `1px solid ${alpha(theme.palette.warning.dark, 0.12)}`,
              display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5,
            }}
          >
            <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
              <AccountBalanceWalletOutlinedIcon sx={{ fontSize: 34, color: theme.palette.warning.dark, flexShrink: 0 }} />
              <Typography variant="subtitle1" fontWeight={700}>{isInfluencer ? "Total Earnings" : "Total Budget"}</Typography>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={0.25} sx={{ flexShrink: 0 }}>
              <Typography variant="h5" fontWeight={800} color="primary.dark">{formatINR(earnings)}</Typography>
              <ChevronRightIcon sx={{ color: "primary.dark", opacity: 0.7 }} />
            </Stack>
          </Paper>
        </Grid>
        <Grid item xs={12} md={8}>
          <Paper
            elevation={0}
            sx={{
              p: 2.5, borderRadius: 2, height: "100%", minHeight: 88,
              background: `linear-gradient(100deg, ${alpha(theme.palette.primary.light, 0.5)} 0%, ${alpha(theme.palette.primary.main, 0.22)} 45%, ${alpha(theme.palette.info.light, 0.42)} 100%)`,
              border: `1px solid ${alpha(theme.palette.primary.main, 0.15)}`,
              display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2,
            }}
          >
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{ position: "relative", zIndex: 1 }}>
              <TrendingUpIcon sx={{ fontSize: 36, color: "primary.main" }} />
              <Typography variant="subtitle1" fontWeight={700}>Success Rate</Typography>
            </Stack>
            <Typography variant="h5" fontWeight={800}>
              {Number.isFinite(Number(successRate)) ? `${Number(successRate).toFixed(1)}%` : `${successRate ?? 0}%`}
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* About + Follows */}
      <Grid container spacing={3} alignItems="flex-start" sx={{ mb: 3 }}>
        <Grid item xs={12} md={8}>
          <Paper elevation={2} sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2, boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
              {isInfluencer
                ? <RecordVoiceOverOutlinedIcon color="warning" />
                : <CampaignOutlinedIcon color="warning" />
              }
              <Typography variant="h6" fontWeight={700}>
                About {displayName}
              </Typography>
            </Stack>
            <Divider sx={{ mb: 2 }} />
            <Typography variant="body1" color="text.primary" sx={{ lineHeight: 1.7 }}>
              {(isInfluencer ? profile.bio : profile.description) || "No description available."}
            </Typography>

            <Divider sx={{ my: 3 }} />

            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}
              divider={<Divider orientation="vertical" flexItem sx={{ display: { xs: "none", sm: "block" } }} />}
            >
              <Stack direction="row" alignItems="flex-start" spacing={1} sx={{ flex: 1 }}>
                <LabelOutlinedIcon sx={{ color: "text.secondary", mt: 0.25 }} />
                <Box>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {isInfluencer ? "Categories" : "Category"}
                  </Typography>
                  <Typography variant="body2" fontWeight={500}>{categoryLabel}</Typography>
                </Box>
              </Stack>
              {isInfluencer && profile.location && (
                <Stack direction="row" alignItems="flex-start" spacing={1} sx={{ flex: 1 }}>
                  <PlaceOutlinedIcon sx={{ color: "text.secondary", mt: 0.25 }} />
                  <Box>
                    <Typography variant="caption" color="text.secondary" display="block">Location</Typography>
                    <Typography variant="body2" fontWeight={500}>{profile.location}</Typography>
                  </Box>
                </Stack>
              )}
            </Stack>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <FollowList
            userId={userId || currentUser?._id}
            userName={displayName}
            followersOnly
          />
        </Grid>
      </Grid>

      {/* Analytics tab (influencers only) */}
      {isInfluencer && (
        <Paper elevation={2} sx={{ borderRadius: 2, overflow: "hidden" }}>
          <Tabs
            value={detailTab}
            onChange={(_, v) => setDetailTab(v)}
            sx={{ borderBottom: 1, borderColor: "divider", "& .MuiTab-root": { textTransform: "none", fontWeight: 600 } }}
          >
            <Tab label="Analytics" />
            {profile.youtube?.analytics?.topPerformingVideos?.length > 0 && <Tab label="Top Videos" />}
          </Tabs>

          <Box sx={{ p: { xs: 2, sm: 3 } }}>
            {detailTab === 0 && (
              profile.youtube ? (
                <YouTubeAnalytics analytics={profile.youtube} />
              ) : (
                <Typography variant="body1" color="text.secondary" align="center" sx={{ py: 4 }}>
                  No YouTube analytics available.
                </Typography>
              )
            )}

            {detailTab === 1 && (
              <Box>
                {(profile.youtube?.analytics?.topPerformingVideos || []).map((video, index) => (
                  <Paper key={index} variant="outlined" sx={{ p: 2, mb: 1.5, borderRadius: 2 }}>
                    <Typography variant="subtitle1" fontWeight={600} gutterBottom>{video.title}</Typography>
                    <Stack direction="row" spacing={2} flexWrap="wrap" sx={{ mb: 1 }}>
                      <Typography variant="caption" color="text.secondary">{formatNumber(video.views)} views</Typography>
                      <Typography variant="caption" color="text.secondary">{formatNumber(video.likes)} likes</Typography>
                      <Typography variant="caption" color="text.secondary">{formatNumber(video.comments)} comments</Typography>
                    </Stack>
                    <Typography variant="caption" color="text.secondary">{formatDate(video.publishedAt)}</Typography>
                  </Paper>
                ))}
              </Box>
            )}
          </Box>
        </Paper>
      )}
    </Container>
  );
};

export default UserProfile;
