import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { MdVerified } from "react-icons/md";
import {
  Box,
  Typography,
  Paper,
  Grid,
  Avatar,
  Button,
  Container,
  Divider,
  Stack,
  CircularProgress,
  Tabs,
  Tab,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import BarChartIcon from "@mui/icons-material/BarChart";
import SendIcon from "@mui/icons-material/Send";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import TranslateOutlinedIcon from "@mui/icons-material/TranslateOutlined";
import StarOutlineIcon from "@mui/icons-material/StarOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import RecordVoiceOverOutlinedIcon from "@mui/icons-material/RecordVoiceOverOutlined";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import LabelOutlinedIcon from "@mui/icons-material/LabelOutlined";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { FaYoutube, FaTiktok } from "react-icons/fa";
import api from "../../services/api";
import FollowList from "../../components/FollowList";
import YouTubeAnalytics from "../../components/YouTubeAnalytics/YouTubeAnalytics";
import { formatINR } from "../../utils/currency";
import "./BrandProfile.css";

const safeGet = (obj, path, defaultValue = 0) => {
  try {
    const result = path.split(".").reduce((o, key) => (o || {})[key], obj);
    return result !== undefined ? result : defaultValue;
  } catch (e) {
    return defaultValue;
  }
};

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
        <Typography variant="h5" fontWeight={700} lineHeight={1.2}>
          {valueLine}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {subtitle}
        </Typography>
      </Box>
    </Paper>
  );
}

const emptyCampaignStats = () => ({
  totalCampaigns: 0,
  activeCampaigns: 0,
  completedCampaigns: 0,
  pendingCampaigns: 0,
  totalEarnings: 0,
  successRate: 0,
});

const InfluencerProfile = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const [profileData, setProfileData] = useState(null);
  const [campaignStats, setCampaignStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [detailTab, setDetailTab] = useState(0);
  const [contentSubTab, setContentSubTab] = useState("youtube");
  const [refreshingYouTube, setRefreshingYouTube] = useState(false);
  const [refreshError, setRefreshError] = useState(null);
  const [reconnectRequired, setReconnectRequired] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      setRefreshError(null);
      setError(null);
      if (user?.token) {
        api.defaults.headers.common.Authorization = `Bearer ${user.token}`;
      }
      const profileResponse = await api.get("/api/users/profile");
      setProfileData(profileResponse.data);
      try {
        const statsResponse = await api.get(`/api/users/campaign-stats/${user._id}`);
        setCampaignStats(statsResponse.data);
      } catch (statsErr) {
        console.warn("Campaign stats unavailable:", statsErr);
        setCampaignStats(emptyCampaignStats());
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to fetch data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?._id) fetchData();
  }, [user?._id]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("youtube_connected") === "1") {
      fetchData();
      setReconnectRequired(false);
      setRefreshError(null);
      window.history.replaceState({}, "", window.location.pathname + window.location.hash);
    }
  }, []);

  const reconnectYouTube = async () => {
    try {
      setRefreshError(null);
      const { data } = await api.get("/api/youtube/auth-url", {
        params: { returnPath: "/profile" },
      });
      if (data.authUrl) window.location.href = data.authUrl;
    } catch (err) {
      setRefreshError(err.response?.data?.message || "Could not start YouTube reconnect");
    }
  };

  const refreshYouTubeData = async () => {
    if (refreshingYouTube || !profileData?.youtube) return;
    try {
      setRefreshingYouTube(true);
      setRefreshError(null);
      setReconnectRequired(false);
      await api.post("/api/youtube/refresh-data");
      const profileResponse = await api.get("/api/users/profile");
      setProfileData(profileResponse.data);
    } catch (err) {
      setRefreshError(err.response?.data?.message || "Failed to refresh YouTube stats");
      setReconnectRequired(!!err.response?.data?.reconnectRequired);
    } finally {
      setRefreshingYouTube(false);
    }
  };

  const formatNumber = (num) => {
    if (num === undefined || num === null) return 0;
    const number = parseInt(num, 10);
    if (isNaN(number)) return 0;
    if (number >= 1000000) return `${(number / 1000000).toFixed(1)}M`;
    if (number >= 1000) return `${(number / 1000).toFixed(1)}K`;
    return number;
  };

  const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

  const getEngagementRate = (platform) => {
    const data = profileData?.socialMedia?.[platform];
    if (!data) return 0;
    if (platform === "tiktok") {
      const followers = data.followers || 0;
      const engagement =
        data.recentVideos?.reduce(
          (sum, video) => sum + (video.likes || 0) + (video.comments || 0) + (video.shares || 0),
          0
        ) || 0;
      return followers > 0 ? ((engagement / followers) * 100).toFixed(2) : 0;
    }
    return 0;
  };

  const stats = campaignStats || emptyCampaignStats();
  const total = safeGet({ campaignStats: stats }, "campaignStats.totalCampaigns");
  const active = safeGet({ campaignStats: stats }, "campaignStats.activeCampaigns");
  const completed = safeGet({ campaignStats: stats }, "campaignStats.completedCampaigns");
  const pending = safeGet({ campaignStats: stats }, "campaignStats.pendingCampaigns");
  const earnings = safeGet({ campaignStats: stats }, "campaignStats.totalEarnings");
  const successRate = safeGet({ campaignStats: stats }, "campaignStats.successRate");

  const categoryLabel =
    (profileData?.categories || []).length > 0
      ? profileData.categories.join(", ")
      : "—";

  const pastel = {
    blue: alpha(theme.palette.primary.main, 0.1),
    green: alpha(theme.palette.success.main, 0.12),
    teal: alpha(theme.palette.info.main, 0.12),
    purple: alpha(theme.palette.secondary.main, 0.12),
  };

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 6, display: "flex", justifyContent: "center" }}>
        <CircularProgress />
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ py: 6 }}>
        <Typography color="error" align="center">
          {error}
        </Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" className="brand-profile-page" sx={{ py: { xs: 2, sm: 3 } }}>
      <Paper
        elevation={2}
        sx={{
          borderRadius: 3,
          overflow: "hidden",
          mb: 3,
          boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
        }}
      >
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
                src={
                  profileData?.profilePictureUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    profileData?.name || "Creator"
                  )}&background=${encodeURIComponent(theme.palette.primary.main)}&color=fff`
                }
                alt={profileData?.name}
                sx={{
                  width: { xs: 100, sm: 120 },
                  height: { xs: 100, sm: 120 },
                  border: "4px solid",
                  borderColor: "background.paper",
                  boxShadow: 2,
                  flexShrink: 0,
                }}
              />
              <Box
                sx={{
                  textAlign: { xs: "center", sm: "left" },
                  pt: { sm: 8, xs: 0 },
                  flex: 1,
                  minWidth: 0,
                }}
              >
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent={{ xs: "center", sm: "flex-start" }}
                  spacing={1}
                  flexWrap="wrap"
                  useFlexGap
                >
                  <Typography variant="h4" component="h1" fontWeight={700}>
                    {profileData?.name}
                  </Typography>
                  {profileData?.isVerified && (
                    <MdVerified
                      style={{
                        color: theme.palette.primary.main,
                        fontSize: 28,
                        flexShrink: 0,
                      }}
                      title="Verified creator"
                    />
                  )}
                </Stack>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent={{ xs: "center", sm: "flex-start" }}
                  spacing={0.75}
                  flexWrap="wrap"
                  useFlexGap
                  sx={{ mt: 1, color: "text.secondary", gap: 1.5 }}
                >
                  {profileData?.location && (
                    <Stack direction="row" alignItems="center" spacing={0.5}>
                      <PlaceOutlinedIcon fontSize="small" />
                      <Typography variant="body1">{profileData.location}</Typography>
                    </Stack>
                  )}
                  {profileData?.languages?.length > 0 && (
                    <Stack direction="row" alignItems="center" spacing={0.5}>
                      <TranslateOutlinedIcon fontSize="small" />
                      <Typography variant="body1">{profileData.languages.join(", ")}</Typography>
                    </Stack>
                  )}
                  {profileData?.rating > 0 && (
                    <Stack direction="row" alignItems="center" spacing={0.5}>
                      <StarOutlineIcon fontSize="small" />
                      <Typography variant="body1">
                        {profileData.rating.toFixed(1)} ({profileData.totalReviews || 0} reviews)
                      </Typography>
                    </Stack>
                  )}
                </Stack>
                {profileData?.youtube?.channelName && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    <FaYoutube style={{ verticalAlign: "middle", marginRight: 6 }} />
                    {profileData.youtube.channelName}
                  </Typography>
                )}
              </Box>
            </Box>

            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1}
              sx={{
                pt: { xs: 2, sm: 3, lg: 11 },
                mt: { xs: 0, lg: 1 },
                alignSelf: { xs: "stretch", lg: "flex-start" },
                width: { xs: "100%", lg: "auto" },
              }}
            >
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<EditOutlinedIcon />}
                onClick={() => navigate("/profile/edit")}
                sx={{
                  textTransform: "none",
                  fontWeight: 600,
                  borderColor: "divider",
                  color: "text.primary",
                }}
              >
                Edit profile
              </Button>
              <Button
                variant="contained"
                startIcon={<SendIcon />}
                onClick={() => navigate("/campaigns")}
                sx={{ textTransform: "none", fontWeight: 600 }}
              >
                View campaigns
              </Button>
            </Stack>
          </Box>
        </Box>
      </Paper>

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatTile
            icon={<BarChartIcon sx={{ fontSize: 32 }} />}
            valueLine={`${total} Total`}
            subtitle="Total Campaigns"
            bgcolor={pastel.blue}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatTile
            icon={<SendIcon sx={{ fontSize: 30 }} />}
            valueLine={`${active}`}
            subtitle="Active Campaigns"
            bgcolor={pastel.green}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatTile
            icon={<CheckCircleOutlineIcon sx={{ fontSize: 32 }} />}
            valueLine={`${completed}`}
            subtitle="Completed Campaigns"
            bgcolor={pastel.teal}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatTile
            icon={<HourglassEmptyIcon sx={{ fontSize: 32 }} />}
            valueLine={`${pending}`}
            subtitle="Pending Campaigns"
            bgcolor={pastel.purple}
          />
        </Grid>
      </Grid>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper
            elevation={0}
            sx={{
              p: 2.5,
              borderRadius: 2,
              height: "100%",
              minHeight: 88,
              position: "relative",
              overflow: "hidden",
              background: `linear-gradient(95deg, ${alpha(theme.palette.warning.light, 0.55)} 0%, ${alpha("#ffcc80", 0.45)} 40%, ${alpha(theme.palette.warning.main, 0.28)} 100%)`,
              border: `1px solid ${alpha(theme.palette.warning.dark, 0.12)}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1.5,
            }}
          >
            <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
              <AccountBalanceWalletOutlinedIcon
                sx={{ fontSize: 34, color: theme.palette.warning.dark, flexShrink: 0 }}
              />
              <Typography variant="subtitle1" fontWeight={700} color="text.primary">
                Total Earnings
              </Typography>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={0.25} sx={{ flexShrink: 0 }}>
              <Typography variant="h5" fontWeight={800} color="primary.dark">
                {formatINR(earnings)}
              </Typography>
              <ChevronRightIcon sx={{ color: "primary.dark", opacity: 0.7 }} />
            </Stack>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 8 }}>
          <Paper
            elevation={0}
            sx={{
              p: 2.5,
              borderRadius: 2,
              height: "100%",
              minHeight: 88,
              position: "relative",
              overflow: "hidden",
              background: `linear-gradient(100deg, ${alpha(theme.palette.primary.light, 0.5)} 0%, ${alpha(theme.palette.primary.main, 0.22)} 45%, ${alpha(theme.palette.info.light, 0.42)} 100%)`,
              border: `1px solid ${alpha(theme.palette.primary.main, 0.15)}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
              "&::before": {
                content: '""',
                position: "absolute",
                right: { xs: "-5%", md: "2%" },
                bottom: 0,
                width: { xs: "55%", md: "42%" },
                height: "75%",
                opacity: 0.2,
                pointerEvents: "none",
                backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 140 70'%3E%3Cpath d='M0 58 L18 52 L36 54 L54 38 L72 32 L90 22 L108 18 L126 8 L140 4' fill='none' stroke='%232196f3' stroke-width='2.5'/%3E%3C/svg%3E")`,
                backgroundRepeat: "no-repeat",
                backgroundPosition: "right bottom",
                backgroundSize: "contain",
              },
            }}
          >
            <Stack direction="row" alignItems="center" spacing={1.5} sx={{ position: "relative", zIndex: 1 }}>
              <TrendingUpIcon sx={{ fontSize: 36, color: "primary.main" }} />
              <Typography variant="subtitle1" fontWeight={700} color="text.primary">
                Success Rate
              </Typography>
            </Stack>
            <Typography variant="h5" fontWeight={800} sx={{ position: "relative", zIndex: 1 }}>
              {(() => {
                const sr = Number(successRate);
                return Number.isFinite(sr) ? `${sr.toFixed(1)}%` : `${successRate ?? 0}%`;
              })()}
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      <Grid container spacing={3} alignItems="flex-start" sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Paper
            elevation={2}
            sx={{
              p: { xs: 2, sm: 3 },
              borderRadius: 2,
              height: "100%",
              boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
            }}
          >
            <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
              <RecordVoiceOverOutlinedIcon color="warning" />
              <Typography variant="h6" component="h2" fontWeight={700}>
                About {profileData?.name || "you"}
              </Typography>
            </Stack>
            <Divider sx={{ mb: 2 }} />
            <Typography variant="body1" color="text.primary" sx={{ lineHeight: 1.7 }}>
              {profileData?.bio || "No bio yet. Tell brands what you create and what you stand for."}
            </Typography>

            <Divider sx={{ my: 3 }} />

            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              divider={
                <Divider orientation="vertical" flexItem sx={{ display: { xs: "none", sm: "block" } }} />
              }
            >
              <Stack direction="row" alignItems="flex-start" spacing={1} sx={{ flex: 1 }}>
                <EmailOutlinedIcon sx={{ color: "text.secondary", mt: 0.25 }} />
                <Box>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Email
                  </Typography>
                  <Typography variant="body2" fontWeight={500}>
                    {profileData?.email}
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" alignItems="flex-start" spacing={1} sx={{ flex: 1 }}>
                <LabelOutlinedIcon sx={{ color: "text.secondary", mt: 0.25 }} />
                <Box>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Categories
                  </Typography>
                  <Typography variant="body2" fontWeight={500}>
                    {categoryLabel}
                  </Typography>
                </Box>
              </Stack>
            </Stack>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <FollowList
            userId={user?._id}
            userName={profileData?.name || user?.name}
            followersOnly
          />
        </Grid>
      </Grid>

      <Paper elevation={2} sx={{ borderRadius: 2, overflow: "hidden" }}>
        <Tabs
          value={detailTab}
          onChange={(_, v) => setDetailTab(v)}
          variant="fullWidth"
          sx={{
            borderBottom: 1,
            borderColor: "divider",
            "& .MuiTab-root": { textTransform: "none", fontWeight: 600 },
          }}
        >
          <Tab label="Analytics" />
          <Tab label="Content" />
        </Tabs>

        <Box sx={{ p: { xs: 2, sm: 3 } }}>
          {detailTab === 0 && (
            <Box>
              {profileData?.youtube ? (
                <>
                  {refreshError && (
                    <Typography color="error" sx={{ mb: 1 }}>
                      {refreshError}
                    </Typography>
                  )}
                  <YouTubeAnalytics
                    analytics={profileData.youtube}
                    onRefresh={refreshYouTubeData}
                    refreshing={refreshingYouTube}
                    onReconnect={reconnectYouTube}
                    showReconnect={reconnectRequired}
                  />
                </>
              ) : (
                <Typography variant="body1" color="text.secondary" align="center" sx={{ py: 4 }}>
                  Connect your YouTube channel to see analytics here.
                </Typography>
              )}
            </Box>
          )}

          {detailTab === 1 && (
            <Box>
              <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                {profileData?.youtube && (
                  <Button
                    size="small"
                    variant={contentSubTab === "youtube" ? "contained" : "outlined"}
                    onClick={() => setContentSubTab("youtube")}
                    startIcon={<FaYoutube />}
                    sx={{ textTransform: "none" }}
                  >
                    YouTube
                  </Button>
                )}
                {profileData?.socialMedia?.tiktok && (
                  <Button
                    size="small"
                    variant={contentSubTab === "tiktok" ? "contained" : "outlined"}
                    onClick={() => setContentSubTab("tiktok")}
                    startIcon={<FaTiktok />}
                    sx={{ textTransform: "none" }}
                  >
                    TikTok
                  </Button>
                )}
              </Stack>

              {contentSubTab === "youtube" &&
                profileData?.youtube?.analytics?.topPerformingVideos?.map((video, index) => (
                  <Paper key={index} variant="outlined" sx={{ p: 2, mb: 1.5, borderRadius: 2 }}>
                    <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                      {video.title}
                    </Typography>
                    <Stack direction="row" spacing={2} flexWrap="wrap" sx={{ mb: 1 }}>
                      <Typography variant="caption" color="text.secondary">
                        {formatNumber(video.views)} views
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatNumber(video.likes)} likes
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatNumber(video.comments)} comments
                      </Typography>
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(video.publishedAt)}
                    </Typography>
                  </Paper>
                ))}

              {contentSubTab === "tiktok" && profileData?.socialMedia?.tiktok && (
                <Typography variant="body2" color="text.secondary">
                  {formatNumber(profileData.socialMedia.tiktok.followers)} followers ·{" "}
                  {getEngagementRate("tiktok")}% engagement
                </Typography>
              )}

              {!profileData?.youtube?.analytics?.topPerformingVideos?.length &&
                contentSubTab === "youtube" && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    align="center"
                    sx={{ py: 3 }}
                  >
                    No recent YouTube content to show yet.
                  </Typography>
                )}
            </Box>
          )}
        </Box>
      </Paper>
    </Container>
  );
};

export default InfluencerProfile;
