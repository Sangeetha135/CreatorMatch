import React, { useState, useEffect, useMemo } from "react";
import { useSelector } from "react-redux";
import {
  Container,
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  CircularProgress,
  Alert,
  Snackbar,
  LinearProgress,
  Paper,
  Divider,
  InputAdornment,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import SearchIcon from "@mui/icons-material/Search";
import FilterListIcon from "@mui/icons-material/FilterList";
import {
  CalendarToday,
  Campaign as CampaignIcon,
  AttachMoney,
  ArrowForward as ArrowForwardIcon,
} from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import { format } from "date-fns";
import { formatINR } from "../utils/currency";
import api from "../services/api";
import axios from "axios";
import "./BrowseCampaignsTheme.css";
import { CREATOR_CARD_VARIANTS } from "../constants/creatorBrowseCardTheme";

const FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "ending_soon", label: "Ending Soon" },
  { id: "completed", label: "Completed" },
];

const fadeIn = `@keyframes browseFadeIn {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}`;

function getBrowseStatus(campaign) {
  const now = new Date();
  const startDate = new Date(campaign.startDate);
  const endDate = new Date(campaign.endDate);
  if (endDate < now) return "completed";
  if (startDate > now) return "upcoming";
  if (startDate <= now && endDate >= now) return "active";
  return "unknown";
}

function isEndingSoonBrowse(campaign) {
  if (getBrowseStatus(campaign) !== "active") return false;
  const end = new Date(campaign.endDate);
  const days = Math.ceil((end.getTime() - Date.now()) / 86400000);
  return days >= 0 && days <= 7;
}

function browseBadge(campaign) {
  const s = getBrowseStatus(campaign);
  if (s === "completed") return { label: "Completed", chip: "default" };
  if (s === "upcoming") return { label: "Upcoming", chip: "info" };
  if (isEndingSoonBrowse(campaign)) return { label: "Ending Soon", chip: "warning" };
  return { label: "Active", chip: "success" };
}

const BrowseCampaigns = () => {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyCampaignId, setApplyCampaignId] = useState(null);
  const [applyNote, setApplyNote] = useState("");
  const [filterTab, setFilterTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const { user } = useSelector((state) => state.auth);

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const fetchCampaigns = async () => {
    try {
      const response = await axios.get("/api/campaigns/browse", {
        params: {
          includeCompleted: true,
        },
      });
      const campaignsWithAppliedFlag = response.data.map((campaign) => ({
        ...campaign,
        hasApplied: campaign.applications?.some((app) => {
          const infId = app.influencer?._id || app.influencer;
          return (
            infId &&
            String(infId) === String(user._id) &&
            (app.status === "pending" || app.status === "accepted")
          );
        }),
      }));
      setCampaigns(campaignsWithAppliedFlag);
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.message || "Error fetching campaigns");
      setLoading(false);
    }
  };

  const filteredCampaigns = useMemo(() => {
    let list = [...campaigns];
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (c) =>
          (c.title && String(c.title).toLowerCase().includes(q)) ||
          (c.description && String(c.description).toLowerCase().includes(q))
      );
    }
    if (filterTab === "active") {
      list = list.filter((c) => {
        const s = getBrowseStatus(c);
        if (s === "completed") return false;
        if (isEndingSoonBrowse(c)) return false;
        return s === "active" || s === "upcoming";
      });
    } else if (filterTab === "ending_soon") {
      list = list.filter((c) => isEndingSoonBrowse(c));
    } else if (filterTab === "completed") {
      list = list.filter((c) => getBrowseStatus(c) === "completed");
    }
    return list;
  }, [campaigns, filterTab, searchQuery]);

  const openApplyDialog = (campaignId) => {
    setApplyCampaignId(campaignId);
    setApplyNote("");
    setApplyOpen(true);
  };

  const handleSubmitApplication = async () => {
    if (!applyCampaignId) return;
    try {
      await api.post(`/api/campaigns/${applyCampaignId}/apply`, {
        optionalMessage: applyNote.trim(),
      });
      setApplyOpen(false);
      fetchCampaigns();
      setSnackbar({
        open: true,
        message: "Application submitted successfully!",
        severity: "success",
      });
    } catch (err) {
      setSnackbar({
        open: true,
        message: err.response?.data?.message || "Error applying to campaign",
        severity: "error",
      });
    }
  };

  const handleCloseSnackbar = () => {
    setSnackbar({ ...snackbar, open: false });
  };

  if (loading) {
    return (
      <Box className="browse-creators-root" sx={{ minHeight: "60vh" }}>
        <Box className="browse-creators-inner" display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
          <CircularProgress />
        </Box>
      </Box>
    );
  }

  if (error) {
    return (
      <Box className="browse-creators-root">
        <Box className="browse-creators-inner" display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
          <Typography color="error">{error}</Typography>
        </Box>
      </Box>
    );
  }

  return (
    <>
      <style>{fadeIn}</style>
      <Box className="browse-creators-root" sx={{ pb: 6 }}>
        <Box className="browse-creators-inner">
          <Container
            maxWidth="xl"
            sx={{
              py: { xs: 3, md: 4 },
              pl: { xs: 4, sm: 5, md: 6 },
              pr: { xs: 3, sm: 3.5, md: 4 },
            }}
          >
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 2,
                rowGap: 1.5,
                mb: 1,
                justifyContent: "space-between",
              }}
            >
              <Box sx={{ flex: "0 1 auto", minWidth: 0 }}>
                <Typography
                  variant="h4"
                  component="h1"
                  sx={{
                    fontWeight: 400,
                    color: "primary.main",
                    letterSpacing: "-0.02em",
                    lineHeight: 1.15,
                  }}
                >
                  Browse Campaigns
                </Typography>
              </Box>

              <Box
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: 1,
                  justifyContent: "flex-end",
                  flex: { xs: "1 1 100%", md: "1 1 auto" },
                }}
              >
                {FILTER_TABS.map((tab) => (
                  <Button
                    key={tab.id}
                    onClick={() => setFilterTab(tab.id)}
                    size="small"
                    sx={{
                      borderRadius: 999,
                      px: 2,
                      py: 0.65,
                      textTransform: "none",
                      fontWeight: 700,
                      fontSize: "0.8rem",
                      border: "1px solid rgba(0, 0, 0, 0.12)",
                      bgcolor: filterTab === tab.id ? "#2563eb" : "rgba(255,255,255,0.85)",
                      color: filterTab === tab.id ? "#fff" : "text.primary",
                      boxShadow: filterTab === tab.id ? "0 4px 12px rgba(37,99,235,0.35)" : "none",
                      "&:hover": {
                        bgcolor: filterTab === tab.id ? "#1d4ed8" : "rgba(255,255,255,0.95)",
                      },
                    }}
                  >
                    {tab.label}
                  </Button>
                ))}
              </Box>

              <Box
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row" },
                  alignItems: { sm: "center" },
                  gap: 1,
                  flex: { xs: "1 1 100%", lg: "0 1 auto" },
                  maxWidth: { lg: 380 },
                  minWidth: 0,
                  ml: { lg: "auto" },
                }}
              >
                <TextField
                  size="small"
                  placeholder="Search campaigns..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon sx={{ color: "text.disabled" }} />
                      </InputAdornment>
                    ),
                  }}
                  sx={{
                    width: { xs: "100%", sm: 240, md: 260, lg: 280 },
                    maxWidth: "100%",
                    flexShrink: 0,
                    "& .MuiOutlinedInput-root": {
                      borderRadius: 3,
                      bgcolor: "rgba(255,255,255,0.92)",
                      "& fieldset": { borderColor: "rgba(0, 0, 0, 0.15)" },
                    },
                  }}
                />
                <Button
                  variant="outlined"
                  startIcon={<FilterListIcon />}
                  sx={{
                    borderRadius: 3,
                    textTransform: "none",
                    fontWeight: 600,
                    borderColor: "rgba(0, 0, 0, 0.2)",
                    color: "text.primary",
                    bgcolor: "rgba(255,255,255,0.85)",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  Filters
                </Button>
                <Button
                  variant="outlined"
                  onClick={fetchCampaigns}
                  startIcon={<RefreshIcon />}
                  sx={{
                    borderRadius: 3,
                    textTransform: "none",
                    fontWeight: 600,
                    borderColor: "rgba(0, 0, 0, 0.2)",
                    color: "text.primary",
                    bgcolor: "rgba(255,255,255,0.85)",
                    whiteSpace: "nowrap",
                    flexShrink: 0,
                  }}
                >
                  Refresh
                </Button>
              </Box>
            </Box>

            <Typography variant="body2" sx={{ mb: 3, color: "text.secondary", maxWidth: 720 }}>
              Find and collaborate with brands. Your accepted work lives under <strong>My Campaigns</strong> in the nav.
            </Typography>

            {campaigns.length === 0 ? (
              <Box sx={{ textAlign: "center", py: 6 }}>
                <Typography variant="h6" sx={{ color: "text.secondary" }}>
                  No campaigns available at the moment.
                </Typography>
              </Box>
            ) : filteredCampaigns.length === 0 ? (
              <Box sx={{ textAlign: "center", py: 6 }}>
                <Typography variant="h6" sx={{ color: "text.secondary" }}>
                  No campaigns match your filters.
                </Typography>
              </Box>
            ) : (
              <Grid container spacing={3} alignItems="stretch" sx={{ width: "100%", minWidth: 0, maxWidth: "100%" }}>
                {filteredCampaigns.map((campaign, index) => {
                  const variant = CREATOR_CARD_VARIANTS[index % CREATOR_CARD_VARIANTS.length];
                  const status = getBrowseStatus(campaign);
                  const isActive = status === "active";
                  const badge = browseBadge(campaign);
                  const daysLeft =
                    campaign.timeline?.daysRemaining ??
                    Math.max(0, Math.ceil((new Date(campaign.endDate) - Date.now()) / 86400000));
                  const subDays = campaign.timeline?.daysUntilSubmission ?? daysLeft;
                  const progressValue = Math.min(
                    100,
                    ((campaign.timeline?.daysRemaining || 0) / (campaign.timeline?.daysUntilSubmission || 1)) * 100
                  );

                  return (
                    <Grid item xs={12} md={6} key={campaign._id} sx={{ display: "flex", alignItems: "stretch", minWidth: 0 }}>
                      <Box
                        sx={{
                          display: "flex",
                          width: "100%",
                          maxWidth: "100%",
                          minWidth: 0,
                          flex: 1,
                          minHeight: 0,
                          height: "100%",
                          alignSelf: "stretch",
                          borderRadius: 3,
                          overflow: "hidden",
                          boxShadow: "0 8px 32px rgba(30, 58, 95, 0.12)",
                          animation: "browseFadeIn 0.45s ease-out",
                          transition: "transform 0.25s ease, box-shadow 0.25s ease",
                          "&:hover": {
                            transform: "translateY(-4px)",
                            boxShadow: "0 14px 40px rgba(30, 58, 95, 0.18)",
                          },
                        }}
                      >
                        <Box
                          sx={{
                            width: { xs: 16, sm: 20 },
                            flexShrink: 0,
                            background: variant.leftBar,
                            position: "relative",
                            "&::after": {
                              content: '""',
                              position: "absolute",
                              inset: 0,
                              opacity: 0.4,
                              pointerEvents: "none",
                              backgroundImage:
                                "radial-gradient(circle at 25% 20%, rgba(255,255,255,0.95) 0%, transparent 45%), radial-gradient(circle at 70% 60%, rgba(255,255,255,0.5) 0%, transparent 40%)",
                            },
                          }}
                        />
                        <Card
                          elevation={0}
                          sx={{
                            flex: 1,
                            minWidth: 0,
                            maxWidth: "100%",
                            height: "100%",
                            overflow: "hidden",
                            borderRadius: 0,
                            borderTopRightRadius: 12,
                            borderBottomRightRadius: 12,
                            border: "1px solid rgba(255,255,255,0.9)",
                            background: "linear-gradient(180deg, #ffffff 0%, #fafbff 100%)",
                            display: "flex",
                            flexDirection: "column",
                          }}
                        >
                          <CardContent
                            sx={{
                              flex: 1,
                              display: "flex",
                              flexDirection: "column",
                              minWidth: 0,
                              maxWidth: "100%",
                              overflow: "hidden",
                              p: 2.5,
                              pt: 2.5,
                              "&:last-child": { pb: 2.5 },
                            }}
                          >
                            <Box
                              sx={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                gap: 1,
                                mb: 2,
                                flexShrink: 0,
                              }}
                            >
                              <Box sx={{ minWidth: 0, flex: 1 }}>
                                <Typography
                                  variant="h6"
                                  component={RouterLink}
                                  to={`/campaigns/${campaign._id}`}
                                  sx={{
                                    fontWeight: 400,
                                    color: "primary.main",
                                    textDecoration: "none",
                                    display: "-webkit-box",
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: "vertical",
                                    overflow: "hidden",
                                    wordBreak: "break-word",
                                    lineHeight: 1.3,
                                    "&:hover": { color: "primary.dark" },
                                  }}
                                >
                                  {campaign.title}
                                </Typography>
                                <Typography
                                  variant="body2"
                                  sx={{
                                    color: "rgba(15, 39, 68, 0.62)",
                                    mt: 0.75,
                                    display: "-webkit-box",
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: "vertical",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    wordBreak: "break-word",
                                  }}
                                >
                                  {campaign.description || ""}
                                </Typography>
                              </Box>
                              <Chip
                                label={badge.label}
                                color={badge.chip}
                                size="small"
                                sx={{
                                  fontWeight: 400,
                                  flexShrink: 0,
                                  color: badge.chip === "warning" ? "#fff" : undefined,
                                  bgcolor:
                                    badge.chip === "warning"
                                      ? "#f97316"
                                      : badge.chip === "success"
                                        ? "#16a34a"
                                        : undefined,
                                }}
                              />
                            </Box>

                            <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", minWidth: 0, maxWidth: "100%" }}>
                            <Grid
                              container
                              spacing={2}
                              sx={{
                                flex: 1,
                                alignItems: "stretch",
                                mb: 0,
                                minHeight: 0,
                                width: "100%",
                                minWidth: 0,
                                maxWidth: "100%",
                              }}
                            >
                              <Grid item xs={12} sm={6} sx={{ display: "flex", minWidth: 0, maxWidth: "100%" }}>
                                <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25, width: "100%", minWidth: 0, maxWidth: "100%" }}>
                                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                    <CampaignIcon sx={{ color: variant.iconColor, fontSize: 22 }} />
                                    <Typography variant="body2" sx={{ color: "#0f2744", fontWeight: 400 }}>
                                      Type: {campaign.campaignType}
                                    </Typography>
                                  </Box>
                                  <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                    <AttachMoney sx={{ color: variant.iconColor, fontSize: 22 }} />
                                    <Typography variant="body2" sx={{ color: "#0f2744", fontWeight: 400 }}>
                                      Budget: {formatINR(campaign.budget)}
                                    </Typography>
                                  </Box>
                                  <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, minWidth: 0, maxWidth: "100%" }}>
                                    <CalendarToday sx={{ color: variant.iconColor, fontSize: 22, mt: 0.25, flexShrink: 0 }} />
                                    <Typography
                                      variant="body2"
                                      sx={{
                                        color: "#0f2744",
                                        fontWeight: 400,
                                        minWidth: 0,
                                        wordBreak: "break-word",
                                      }}
                                    >
                                      Timeline: {format(new Date(campaign.startDate), "MMM d, yyyy")} –{" "}
                                      {format(new Date(campaign.endDate), "MMM d, yyyy")}
                                    </Typography>
                                  </Box>
                                </Box>
                              </Grid>
                              <Grid item xs={12} sm={6} sx={{ display: "flex", minWidth: 0, maxWidth: "100%" }}>
                                <Paper
                                  elevation={0}
                                  sx={{
                                    p: 2,
                                    borderRadius: 2,
                                    bgcolor: variant.softBg,
                                    border: `1px solid ${variant.softBg}`,
                                    width: "100%",
                                    maxWidth: "100%",
                                    minWidth: 0,
                                    display: "flex",
                                    flexDirection: "column",
                                    flex: 1,
                                    minHeight: 0,
                                    overflow: "hidden",
                                  }}
                                >
                                  <Typography variant="subtitle2" fontWeight={400} sx={{ color: "#0f2744", mb: 1 }}>
                                    {getBrowseStatus(campaign) === "completed" ? "Campaign Info" : "Progress"}
                                  </Typography>
                                  <Typography
                                    variant="h5"
                                    sx={{
                                      fontWeight: 400,
                                      color: variant.accent,
                                      mb: 0.5,
                                      lineHeight: 1.2,
                                    }}
                                  >
                                    {daysLeft} {daysLeft === 1 ? "day" : "days"} left
                                  </Typography>
                                  <Typography
                                    variant="caption"
                                    sx={{ color: "rgba(15,39,68,0.55)", display: "block", mb: 1.25 }}
                                  >
                                    Submission due in: {subDays} {subDays === 1 ? "day" : "days"}
                                  </Typography>
                                  <LinearProgress
                                    variant="determinate"
                                    value={Number.isFinite(progressValue) ? progressValue : 0}
                                    sx={{
                                      height: 8,
                                      borderRadius: 4,
                                      bgcolor: "rgba(255,255,255,0.7)",
                                      "& .MuiLinearProgress-bar": {
                                        borderRadius: 4,
                                        background: variant.progressBar,
                                      },
                                    }}
                                  />
                                </Paper>
                              </Grid>
                            </Grid>
                            </Box>

                            <Divider sx={{ my: 1.5, borderColor: "rgba(15,39,68,0.08)", flexShrink: 0 }} />

                            <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 1, flexShrink: 0 }}>
                              <Button
                                variant="contained"
                                endIcon={<ArrowForwardIcon />}
                                component={RouterLink}
                                to={`/campaigns/${campaign._id}`}
                                sx={{
                                  borderRadius: 2,
                                  textTransform: "none",
                                  px: 2,
                                  py: 1,
                                  fontWeight: 400,
                                  background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 55%, #1e40af 100%)",
                                  boxShadow: "0 4px 14px rgba(37, 99, 235, 0.45)",
                                  "&:hover": {
                                    background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                                  },
                                }}
                              >
                                View Details
                              </Button>
                              {isActive && !campaign.hasApplied && (
                                <Button
                                  variant="contained"
                                  onClick={() => openApplyDialog(campaign._id)}
                                  disabled={status === "completed"}
                                  sx={{
                                    borderRadius: 2,
                                    textTransform: "none",
                                    fontWeight: 400,
                                    bgcolor: "#059669",
                                    "&:hover": { bgcolor: "#047857" },
                                  }}
                                >
                                  Apply Now
                                </Button>
                              )}
                              {campaign.hasApplied && (
                                <Chip label="Applied" color="primary" variant="outlined" sx={{ fontWeight: 400 }} />
                              )}
                            </Box>
                          </CardContent>
                        </Card>
                      </Box>
                    </Grid>
                  );
                })}
              </Grid>
            )}
          </Container>
        </Box>
      </Box>

      <Dialog open={applyOpen} onClose={() => setApplyOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Apply to campaign</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Optional message to the brand (saved with your application).
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={4}
            label="Message (optional)"
            value={applyNote}
            onChange={(e) => setApplyNote(e.target.value)}
            placeholder="Why you’re a good fit, links, or questions…"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApplyOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSubmitApplication}>
            Submit application
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: "100%" }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );
};

export default BrowseCampaigns;
