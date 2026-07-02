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
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import BarChartIcon from "@mui/icons-material/BarChart";
import SendIcon from "@mui/icons-material/Send";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import HourglassEmptyIcon from "@mui/icons-material/HourglassEmpty";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import BusinessIcon from "@mui/icons-material/Business";
import LanguageIcon from "@mui/icons-material/Language";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import LabelOutlinedIcon from "@mui/icons-material/LabelOutlined";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import api from "../../services/api";
import { formatINR } from "../../utils/currency";
import FollowList from "../../components/FollowList";
import "./BrandProfile.css";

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
    const withProto = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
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
      <Box
        sx={{
          color: "primary.main",
          opacity: 0.9,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          mt: 0.25,
        }}
      >
        {icon}
      </Box>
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

const BrandProfile = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const [profileData, setProfileData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchProfileData = async () => {
      try {
        if (user?.token) {
          api.defaults.headers.common["Authorization"] = `Bearer ${user.token}`;
        }

        const profileResponse = await api.get("/api/users/profile");
        let statsPayload = {
          totalCampaigns: 0,
          activeCampaigns: 0,
          completedCampaigns: 0,
          pendingCampaigns: 0,
          cancelledCampaigns: 0,
          totalInfluencers: 0,
          totalEarnings: 0,
          successRate: 0,
        };
        try {
          const statsResponse = await api.get(
            `/api/users/campaign-stats/${user._id}`
          );
          statsPayload = {
            totalCampaigns: statsResponse.data.totalCampaigns || 0,
            activeCampaigns: statsResponse.data.activeCampaigns || 0,
            completedCampaigns: statsResponse.data.completedCampaigns || 0,
            pendingCampaigns: statsResponse.data.pendingCampaigns || 0,
            cancelledCampaigns: statsResponse.data.cancelledCampaigns || 0,
            totalInfluencers: statsResponse.data.totalInfluencers || 0,
            totalEarnings: statsResponse.data.totalEarnings || 0,
            successRate: statsResponse.data.successRate || 0,
          };
        } catch (statsErr) {
          console.warn("Campaign stats unavailable:", statsErr);
        }

        const combinedData = {
          ...profileResponse.data,
          campaignStats: {
            ...statsPayload,
            totalReach: profileResponse.data.campaignStats?.totalReach || 0,
          },
        };

        setProfileData(combinedData);
        setLoading(false);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to fetch profile data");
        setLoading(false);
      }
    };

    if (user?._id) {
      fetchProfileData();
    }
  }, [user]);

  const total = safeGet(profileData, "campaignStats.totalCampaigns");
  const active = safeGet(profileData, "campaignStats.activeCampaigns");
  const completed = safeGet(profileData, "campaignStats.completedCampaigns");
  const pending = safeGet(profileData, "campaignStats.pendingCampaigns");
  const budget = safeGet(profileData, "campaignStats.totalEarnings");
  const successRate = safeGet(profileData, "campaignStats.successRate");

  const categoryLabel =
    (profileData?.preferredCategories || []).length > 0
      ? (profileData.preferredCategories || []).join(", ")
      : profileData?.industry || "—";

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
                  profileData?.logoUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    profileData?.companyName || "Brand"
                  )}&background=${encodeURIComponent(theme.palette.primary.main)}&color=fff`
                }
                alt={profileData?.companyName}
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
                    {profileData?.companyName}
                  </Typography>
                  {profileData?.isVerified && (
                    <MdVerified
                      style={{
                        color: theme.palette.primary.main,
                        fontSize: 28,
                        flexShrink: 0,
                      }}
                      title="Verified brand"
                    />
                  )}
                </Stack>
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent={{ xs: "center", sm: "flex-start" }}
                  spacing={0.75}
                  sx={{ mt: 1, color: "text.secondary" }}
                >
                  <BusinessIcon fontSize="small" />
                  <Typography variant="body1">
                    {profileData?.industry || "Industry not specified"}
                  </Typography>
                </Stack>
                {profileData?.website && (
                  <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent={{ xs: "center", sm: "flex-start" }}
                    spacing={0.75}
                    sx={{ mt: 0.75 }}
                  >
                    <LanguageIcon fontSize="small" sx={{ color: "text.secondary" }} />
                    <Typography
                      component="a"
                      variant="body1"
                      href={
                        profileData.website.startsWith("http")
                          ? profileData.website
                          : `https://${profileData.website}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      sx={{
                        color: "primary.main",
                        textDecoration: "none",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 0.5,
                        "&:hover": { textDecoration: "underline" },
                      }}
                    >
                      {formatWebsiteDisplay(profileData.website)}
                      <OpenInNewIcon sx={{ fontSize: 16, opacity: 0.8 }} />
                    </Typography>
                  </Stack>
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
                Total Budget
              </Typography>
            </Stack>
            <Stack direction="row" alignItems="center" spacing={0.25} sx={{ flexShrink: 0 }}>
              <Typography variant="h5" fontWeight={800} color="primary.dark">
                {formatINR(budget)}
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

      <Grid container spacing={3} alignItems="flex-start">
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
              <CampaignOutlinedIcon color="warning" />
              <Typography variant="h6" component="h2" fontWeight={700}>
                About {profileData?.companyName || "your brand"}
              </Typography>
            </Stack>
            <Divider sx={{ mb: 2 }} />
            <Typography variant="body1" color="text.primary" sx={{ lineHeight: 1.7 }}>
              {profileData?.description || "No description available yet."}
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
                    Category
                  </Typography>
                  <Typography variant="body2" fontWeight={500}>
                    {categoryLabel}
                  </Typography>
                </Box>
              </Stack>
            </Stack>

            {profileData?.phone && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                Phone: {profileData.phone}
              </Typography>
            )}
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <FollowList
            userId={user?._id}
            userName={profileData?.companyName || user?.name}
            followersOnly
          />
        </Grid>
      </Grid>
    </Container>
  );
};

export default BrandProfile;
