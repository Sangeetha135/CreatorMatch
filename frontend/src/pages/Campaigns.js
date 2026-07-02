

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchCampaigns } from "../features/campaigns/campaignSlice";
import useAutoRefresh from "../hooks/useAutoRefresh";
import {
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Box,
  Chip,
  Avatar,
  LinearProgress,
  Divider,
  Tooltip,
  useTheme,
  Paper,
  Container,
  keyframes,
  TextField,
  InputAdornment,
  Drawer,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
} from "@mui/material";
import { formatINR } from "../utils/currency";
import {
  CalendarToday,
  Campaign as CampaignIcon,
  AttachMoney,
  ArrowForward as ArrowForwardIcon,
  Search as SearchIcon,
  FilterList as FilterListIcon,
  Close as CloseIcon,
} from "@mui/icons-material";
import { format, startOfDay, endOfDay, parseISO, isValid } from "date-fns";
import { Link as RouterLink } from "react-router-dom";
import "./Campaigns.css";
import "./BrowseCampaignsTheme.css";
import { CREATOR_CARD_VARIANTS } from "../constants/creatorBrowseCardTheme";
import { getUniqueCreatorPipelineStats } from "../utils/campaignPipelineStats";
import CampaignDetailsModal from "../components/CampaignDetailsModal";

const fadeIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

const float = keyframes`
  0% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-5px);
  }
  100% {
    transform: translateY(0px);
  }
`;

const shimmer = keyframes`
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
`;

function getCampaignStatus(campaign) {
  const now = new Date();
  const startDate = new Date(campaign.startDate);
  const endDate = new Date(campaign.endDate);
  if (
    campaign.status === "completed" ||
    campaign.progress?.completion?.status === "completed" ||
    campaign.completed ||
    endDate < now
  ) {
    return "completed";
  }
  if (startDate > now) return "upcoming";
  if (startDate <= now && endDate >= now) return "active";
  return "unknown";
}

function daysUntilEnd(campaign) {
  const end = new Date(campaign.endDate);
  return Math.ceil((end.getTime() - Date.now()) / 86400000);
}

function isEndingSoon(campaign) {
  if (getCampaignStatus(campaign) !== "active") return false;
  const d = daysUntilEnd(campaign);
  return d >= 0 && d <= 7;
}

const FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "ending_soon", label: "Ending Soon" },
  { id: "completed", label: "Completed" },
];

const campaignMatchesSubmissionDateRange = (campaign, dateFromStr, dateToStr) => {
  if (!dateFromStr && !dateToStr) return true;
  const raw = campaign.contentSubmissionDeadline;
  if (!raw) return false;
  const d = new Date(raw);
  if (!isValid(d)) return false;
  const t = d.getTime();
  if (dateFromStr) {
    const parsed = parseISO(dateFromStr);
    if (!isValid(parsed)) return true;
    const fromT = startOfDay(parsed).getTime();
    if (t < fromT) return false;
  }
  if (dateToStr) {
    const parsed = parseISO(dateToStr);
    if (!isValid(parsed)) return true;
    const toT = endOfDay(parsed).getTime();
    if (t > toT) return false;
  }
  return true;
};

/** Campaign payment step for filter sheet (matches Campaign.progress.payment.status enum) */
const getBrandPaymentBucket = (campaign) => {
  const st = campaign.progress?.payment?.status;
  if (st === "completed") return "completed";
  if (st === "active") return "processing";
  return "pending";
};

function applyCampaignListFilters(list, { filterTab, searchQuery, appliedSheet }) {
  let result = [...list];
  const paymentFilter =
    appliedSheet.payment === "none" ? "pending" : appliedSheet.payment;
  const hasDateFilter = Boolean(appliedSheet.dateFrom || appliedSheet.dateTo);
  if (hasDateFilter) {
    result = result.filter((c) =>
      campaignMatchesSubmissionDateRange(c, appliedSheet.dateFrom, appliedSheet.dateTo)
    );
  }
  if (paymentFilter !== "all") {
    result = result.filter((c) => getBrandPaymentBucket(c) === paymentFilter);
  }
  const q = searchQuery.trim().toLowerCase();
  if (q) {
    result = result.filter(
      (c) =>
        (c.title && String(c.title).toLowerCase().includes(q)) ||
        (c.description && String(c.description).toLowerCase().includes(q))
    );
  }
  if (filterTab === "active") {
    result = result.filter((c) => {
      const s = getCampaignStatus(c);
      if (s === "completed") return false;
      if (isEndingSoon(c)) return false;
      return s === "active" || s === "upcoming";
    });
  } else if (filterTab === "ending_soon") {
    result = result.filter((c) => isEndingSoon(c));
  } else if (filterTab === "completed") {
    result = result.filter((c) => getCampaignStatus(c) === "completed");
  }
  return result;
}

function creatorBadge(campaign) {
  const s = getCampaignStatus(campaign);
  if (s === "completed") return { label: "Completed", chip: "default" };
  if (s === "upcoming") return { label: "Upcoming", chip: "info" };
  if (isEndingSoon(campaign)) return { label: "Ending Soon", chip: "warning" };
  return { label: "Active", chip: "success" };
}

const Campaigns = () => {
  const dispatch = useDispatch();
  const { campaigns, loading, error } = useSelector((state) => state.campaigns);
  const { user } = useSelector((state) => state.auth);
  const theme = useTheme();
  const [filterTab, setFilterTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [campaignFilterDrawerOpen, setCampaignFilterDrawerOpen] = useState(false);
  const [campaignProgressOpen, setCampaignProgressOpen] = useState(false);
  const [campaignProgressCampaign, setCampaignProgressCampaign] = useState(null);
  const [sheetDraft, setSheetDraft] = useState({
    dateFrom: "",
    dateTo: "",
    payment: "all",
  });
  const [appliedSheet, setAppliedSheet] = useState({
    dateFrom: "",
    dateTo: "",
    payment: "all",
  });

  const loadCampaigns = useCallback(() => {
    dispatch(fetchCampaigns({ includeCompleted: user?.role === "brand" }));
  }, [dispatch, user?.role]);

  useEffect(() => { loadCampaigns(); }, [loadCampaigns]);
  useAutoRefresh(loadCampaigns);

  useEffect(() => {
    const empty = { dateFrom: "", dateTo: "", payment: "all" };
    setSheetDraft(empty);
    setAppliedSheet(empty);
  }, [user?._id, user?.id]);

  const filteredCreatorCampaigns = useMemo(
    () =>
      applyCampaignListFilters(campaigns, {
        filterTab,
        searchQuery,
        appliedSheet,
      }),
    [campaigns, filterTab, searchQuery, appliedSheet]
  );

  const filteredBrandCampaigns = useMemo(() => {
    if (user?.role !== "brand") return [];
    return applyCampaignListFilters(campaigns, {
      filterTab,
      searchQuery,
      appliedSheet,
    });
  }, [campaigns, user?.role, filterTab, searchQuery, appliedSheet]);

  const activeSheetFilterCount =
    (appliedSheet.dateFrom ? 1 : 0) +
    (appliedSheet.dateTo ? 1 : 0) +
    (appliedSheet.payment !== "all" ? 1 : 0);

  const openCampaignFilterSheet = () => {
    setSheetDraft(appliedSheet);
    setCampaignFilterDrawerOpen(true);
  };

  const applyCampaignFilterSheet = () => {
    let { dateFrom, dateTo, payment } = sheetDraft;
    if (dateFrom && dateTo && dateFrom > dateTo) {
      [dateFrom, dateTo] = [dateTo, dateFrom];
    }
    const next = { dateFrom, dateTo, payment };
    setSheetDraft(next);
    setAppliedSheet(next);
    setCampaignFilterDrawerOpen(false);
  };

  const clearCampaignFilterSheet = () => {
    const empty = { dateFrom: "", dateTo: "", payment: "all" };
    setSheetDraft(empty);
    setAppliedSheet(empty);
    setCampaignFilterDrawerOpen(false);
  };

  const openCampaignProgressModal = (campaign) => {
    setCampaignProgressCampaign(campaign);
    setCampaignProgressOpen(true);
  };

  const closeCampaignProgressModal = () => {
    setCampaignProgressOpen(false);
    setCampaignProgressCampaign(null);
  };

  const renderCampaignFilterDrawer = () => (
    <Drawer
      anchor="right"
      open={campaignFilterDrawerOpen}
      onClose={() => setCampaignFilterDrawerOpen(false)}
      ModalProps={{ keepMounted: false }}
      PaperProps={{
        sx: {
          width: { xs: "100%", sm: "min(100vw, 640px)" },
          maxWidth: "100vw",
          p: 0,
        },
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          px: 2,
          py: 1.5,
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 800 }}>
          Filters
        </Typography>
        <IconButton
          aria-label="Close filters"
          onClick={() => setCampaignFilterDrawerOpen(false)}
          size="small"
        >
          <CloseIcon />
        </IconButton>
      </Box>
      <Box sx={{ p: 2 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} md={6} sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              Submission deadline
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
              Optional. Filters by content submission due date.
            </Typography>
            <TextField
              fullWidth
              size="small"
              label="From"
              type="date"
              value={sheetDraft.dateFrom}
              onChange={(e) => setSheetDraft((d) => ({ ...d, dateFrom: e.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              fullWidth
              size="small"
              label="To"
              type="date"
              value={sheetDraft.dateTo}
              onChange={(e) => setSheetDraft((d) => ({ ...d, dateTo: e.target.value }))}
              InputLabelProps={{ shrink: true }}
              sx={{ mt: 1.5 }}
            />
          </Grid>
          <Grid item xs={12} md={6} sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              Payment step
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
              Filter by payout progress for this campaign. Works without a date range.
            </Typography>
            <FormControl fullWidth size="small">
              <InputLabel id="campaign-payment-filter-label">Payment step</InputLabel>
              <Select
                labelId="campaign-payment-filter-label"
                label="Payment step"
                value={sheetDraft.payment}
                onChange={(e) => setSheetDraft((d) => ({ ...d, payment: e.target.value }))}
              >
                <MenuItem value="all">All</MenuItem>
                <MenuItem value="pending">Pending</MenuItem>
                <MenuItem value="processing">Processing</MenuItem>
                <MenuItem value="completed">Completed</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 2.5 }}>
          <Button
            variant="contained"
            fullWidth
            sx={{ textTransform: "none" }}
            onClick={applyCampaignFilterSheet}
          >
            Apply filters
          </Button>
          <Button variant="text" fullWidth sx={{ textTransform: "none" }} onClick={clearCampaignFilterSheet}>
            Clear all
          </Button>
        </Box>
      </Box>
    </Drawer>
  );

  if (loading) {
    return (
      <Box sx={{ width: "100%", mt: 4 }}>
        <LinearProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 2, color: "error.main" }}>
        <Typography variant="h6">{error}</Typography>
      </Box>
    );
  }

  const getStatusColor = (status) => {
    switch (status) {
      case "upcoming":
        return "info";
      case "active":
        return "success";
      case "completed":
        return "secondary";
      default:
        return "default";
    }
  };

  const renderStatistics = (campaign) => {
    const pipe = getUniqueCreatorPipelineStats(campaign);
    return (
      <Grid container spacing={2} sx={{ mt: 1 }}>
        <Grid item xs={3}>
          <Paper
            elevation={0}
            sx={{
              p: 2,
              textAlign: "center",
              bgcolor: "background.default",
              transition: "all 0.3s ease-in-out",
              "&:hover": {
                transform: "translateY(-3px)",
                boxShadow: theme.shadows[4],
              },
            }}
          >
            <Typography variant="h6" color="primary">
              {pipe.total}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Total
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block">
              Unique creators (invited or applied)
            </Typography>
          </Paper>
        </Grid>
        <Grid item xs={3}>
          <Paper
            elevation={0}
            sx={{
              p: 2,
              textAlign: "center",
              bgcolor: "success.light",
              transition: "all 0.3s ease-in-out",
              "&:hover": {
                transform: "translateY(-3px)",
                boxShadow: theme.shadows[4],
              },
            }}
          >
            <Typography variant="h6" color="success.dark">
              {pipe.accepted}
            </Typography>
            <Typography variant="body2" color="success.dark">
              Accepted
            </Typography>
          </Paper>
        </Grid>
        <Grid item xs={3}>
          <Paper
            elevation={0}
            sx={{
              p: 2,
              textAlign: "center",
              bgcolor: "warning.light",
              transition: "all 0.3s ease-in-out",
              "&:hover": {
                transform: "translateY(-3px)",
                boxShadow: theme.shadows[4],
              },
            }}
          >
            <Typography variant="h6" color="warning.dark">
              {pipe.pending}
            </Typography>
            <Typography variant="body2" color="warning.dark">
              Pending
            </Typography>
          </Paper>
        </Grid>
        <Grid item xs={3}>
          <Paper
            elevation={0}
            sx={{
              p: 2,
              textAlign: "center",
              bgcolor: "error.light",
              transition: "all 0.3s ease-in-out",
              "&:hover": {
                transform: "translateY(-3px)",
                boxShadow: theme.shadows[4],
              },
            }}
          >
            <Typography variant="h6" color="error.dark">
              {pipe.rejected}
            </Typography>
            <Typography variant="body2" color="error.dark">
              Rejected
            </Typography>
          </Paper>
        </Grid>
      </Grid>
    );
  };

  const renderAcceptedCreators = (campaign) => {
    const merged = new Map();
    (campaign.invitations?.accepted || []).forEach((invitation) => {
      const id = invitation.influencer?._id || invitation.influencer;
      if (!id) return;
      const key = String(id);
      if (!merged.has(key)) {
        merged.set(key, {
          key: `inv-${invitation._id}`,
          name: invitation.influencer?.name,
          avatar: invitation.influencer?.profilePicture,
        });
      }
    });
    (campaign.applications || [])
      .filter((a) => a.status === "accepted")
      .forEach((app) => {
        const id = app.influencer?._id || app.influencer;
        if (!id) return;
        const key = String(id);
        if (!merged.has(key)) {
          merged.set(key, {
            key: `app-${app._id}`,
            name: app.influencer?.name,
            avatar: app.influencer?.profilePicture,
          });
        }
      });
    const list = [...merged.values()];
    if (list.length === 0) return null;
    return (
      <Box sx={{ mt: 2 }}>
        <Typography variant="subtitle2" gutterBottom color="primary">
          Accepted creators
        </Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {list.map((row) => (
            <Tooltip key={row.key} title={row.name || "Creator"}>
              <Chip
                avatar={<Avatar src={row.avatar || ""} />}
                label={row.name || "Unknown"}
                color="success"
                variant="outlined"
                size="small"
                sx={{
                  "& .MuiChip-label": { fontWeight: 500 },
                  borderColor: "success.main",
                  transition: "all 0.3s ease-in-out",
                  "&:hover": {
                    transform: "scale(1.05)",
                    boxShadow: theme.shadows[2],
                  },
                }}
              />
            </Tooltip>
          ))}
        </Box>
      </Box>
    );
  };

  const renderInvitedInfluencers = (campaign) => {
    const pending = campaign.invitations?.pending || [];
    if (pending.length === 0) return null;
    return (
      <Box sx={{ mt: 2 }}>
        <Typography variant="subtitle2" gutterBottom color="primary">
          Pending invitations
        </Typography>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          {pending.map((invitation) => (
            <Tooltip
              key={invitation._id}
              title={`${invitation.influencer?.name || "Unknown Influencer"} — Pending`}
            >
              <Chip
                avatar={<Avatar src={invitation.influencer?.profilePicture || ""} />}
                label={invitation.influencer?.name || "Unknown"}
                color="warning"
                variant="outlined"
                size="small"
                sx={{
                  "& .MuiChip-label": { fontWeight: 500 },
                  borderColor: "warning.main",
                  transition: "all 0.3s ease-in-out",
                  "&:hover": {
                    transform: "scale(1.05)",
                    boxShadow: theme.shadows[2],
                  },
                }}
              />
            </Tooltip>
          ))}
        </Box>
      </Box>
    );
  };

  const renderCreatorBrowseCard = (campaign, index) => {
    const variant = CREATOR_CARD_VARIANTS[index % CREATOR_CARD_VARIANTS.length];
    const badge = creatorBadge(campaign);
    const daysLeft = campaign.timeline?.daysRemaining ?? 0;
    const subDays = campaign.timeline?.daysUntilSubmission ?? 0;
    const progressValue = Math.min(
      100,
      ((campaign.timeline?.daysRemaining || 0) /
        (campaign.timeline?.daysUntilSubmission || 1)) *
        100
    );

    return (
      <Grid
        item
        xs={12}
        md={6}
        key={campaign._id}
        sx={{
          display: "flex",
          alignItems: "stretch",
          minWidth: 0,
        }}
      >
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
            animation: `${fadeIn} 0.45s ease-out`,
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
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              borderRadius: 0,
              borderTopRightRadius: 12,
              borderBottomRightRadius: 12,
              border: "1px solid rgba(255,255,255,0.9)",
              background: "linear-gradient(180deg, #ffffff 0%, #fafbff 100%)",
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
                      {getCampaignStatus(campaign) === "completed" ? "Campaign Info" : "Progress"}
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
                    <Typography variant="caption" sx={{ color: "rgba(15,39,68,0.55)", display: "block", mb: 1.25 }}>
                      Submission due in: {subDays} {subDays === 1 ? "day" : "days"}
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      value={progressValue}
                      sx={{
                        height: 8,
                        borderRadius: 4,
                        bgcolor: "rgba(255,255,255,0.7)",
                        "& .MuiLinearProgress-bar": {
                          borderRadius: 4,
                          background: variant.progressBar,
                          backgroundSize: "200% 100%",
                          animation: `${shimmer} 2.5s linear infinite`,
                        },
                      }}
                    />
                  </Paper>
                </Grid>
              </Grid>
              </Box>

              <Divider sx={{ my: 1.5, borderColor: "rgba(15,39,68,0.08)", flexShrink: 0 }} />

              <Box sx={{ display: "flex", justifyContent: "flex-end", flexShrink: 0 }}>
                <Button
                  variant="contained"
                  endIcon={<ArrowForwardIcon />}
                  component={RouterLink}
                  to={`/campaigns/${campaign._id}`}
                  sx={{
                    borderRadius: 2,
                    textTransform: "none",
                    px: 2.5,
                    py: 1,
                    fontWeight: 400,
                    background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 55%, #1e40af 100%)",
                    boxShadow: "0 4px 14px rgba(37, 99, 235, 0.45)",
                    "&:hover": {
                      background: "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                      boxShadow: "0 6px 20px rgba(37, 99, 235, 0.5)",
                    },
                  }}
                >
                  View Details
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Box>
      </Grid>
    );
  };

  const renderCampaignCard = (campaign) => (
    <Grid item xs={12} md={6} key={campaign._id}>
      <Card
        sx={{
          mb: 3,
          position: "relative",
          borderRadius: 2,
          transition: "all 0.3s ease-in-out",
          animation: `${fadeIn} 0.5s ease-out`,
          "&:hover": {
            transform: "translateY(-4px)",
            boxShadow: theme.shadows[8],
          },
        }}
      >
        <CardContent>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              mb: 2,
            }}
          >
            <Box>
              <Typography
                variant="h5"
                component={RouterLink}
                to={`/campaigns/${campaign._id}`}
                gutterBottom
                sx={{
                  fontWeight: 600,
                  color: "primary.main",
                  animation: `${float} 3s ease-in-out infinite`,
                  textDecoration: "none",
                  display: "inline-block",
                  "&:hover": { textDecoration: "underline" },
                }}
              >
                {campaign.title}
              </Typography>
              <Typography variant="body1" color="text.secondary" gutterBottom>
                {campaign.description}
              </Typography>
            </Box>
            <Chip
              label={(() => {
                const s = getCampaignStatus(campaign) || campaign.status || "active";
                return s.charAt(0).toUpperCase() + s.slice(1);
              })()}
              color={getStatusColor(getCampaignStatus(campaign) || campaign.status)}
              sx={{
                ml: 2,
                fontWeight: 500,
                "& .MuiChip-label": { px: 2 },
                transition: "all 0.3s ease-in-out",
                "&:hover": {
                  transform: "scale(1.05)",
                },
              }}
            />
          </Box>

          <Grid container spacing={3} sx={{ mb: 2 }}>
            <Grid item xs={12} md={6}>
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  bgcolor: "background.default",
                  transition: "all 0.3s ease-in-out",
                  "&:hover": {
                    transform: "translateY(-3px)",
                    boxShadow: theme.shadows[4],
                  },
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
                  <CampaignIcon sx={{ mr: 1, color: "primary.main" }} />
                  <Typography variant="body1" fontWeight={500}>
                    Type: {campaign.campaignType}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
                  <AttachMoney sx={{ mr: 1, color: "primary.main" }} />
                  <Typography variant="body1" fontWeight={500}>
                    Budget: {formatINR(campaign.budget)}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", alignItems: "center" }}>
                  <CalendarToday sx={{ mr: 1, color: "primary.main" }} />
                  <Typography variant="body1" fontWeight={500}>
                    Timeline: {format(new Date(campaign.startDate), "MMM d, yyyy")} -{" "}
                    {format(new Date(campaign.endDate), "MMM d, yyyy")}
                  </Typography>
                </Box>
              </Paper>
            </Grid>
            <Grid item xs={12} md={6}>
              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  bgcolor: "background.default",
                  transition: "all 0.3s ease-in-out",
                  "&:hover": {
                    transform: "translateY(-3px)",
                    boxShadow: theme.shadows[4],
                  },
                }}
              >
                <Typography variant="subtitle1" gutterBottom fontWeight={600}>
                  Campaign Progress
                </Typography>
                <Box
                  sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 2,
                    mb: 1,
                  }}
                >
                  <Typography variant="body2" color="text.secondary">
                    Days remaining: {campaign.timeline?.daysRemaining ?? 0}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Submission due in: {campaign.timeline?.daysUntilSubmission ?? 0} days
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={Math.min(
                    100,
                    ((campaign.timeline?.daysRemaining || 0) /
                      (campaign.timeline?.daysUntilSubmission || 1)) *
                      100
                  )}
                  sx={{
                    height: 8,
                    borderRadius: 4,
                    bgcolor: "background.paper",
                    "& .MuiLinearProgress-bar": {
                      background: `linear-gradient(45deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
                      backgroundSize: "200% 200%",
                      animation: `${shimmer} 2s linear infinite`,
                    },
                  }}
                />
              </Paper>
            </Grid>
          </Grid>

          <Divider sx={{ my: 2 }} />

          {user?.role === "brand" && (
            <>
              {renderStatistics(campaign)}
              <Box sx={{ mt: 2 }}>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  Deliverables
                </Typography>
                <Typography variant="body2">
                  {Number(campaign.numberOfDeliverables) > 0
                    ? `${campaign.numberOfDeliverables} required per accepted creator`
                    : "Deliverable count not set — see campaign details"}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                  Track submissions and approvals in Content Management.
                </Typography>
              </Box>
              {renderAcceptedCreators(campaign)}
              {renderInvitedInfluencers(campaign)}
            </>
          )}

          <Box sx={{ mt: 2, display: "flex", justifyContent: "flex-end", gap: 2 }}>
            <Button
              variant="contained"
              color="primary"
              endIcon={<ArrowForwardIcon />}
              onClick={() => openCampaignProgressModal(campaign)}
              sx={{
                borderRadius: 2,
                textTransform: "none",
                px: 3,
                color: "white",
                backgroundSize: "200% 200%",
                transition: "all 0.3s ease-in-out",
                "&:hover": {
                  backgroundSize: "200% 200%",
                  transform: "translateY(-2px)",
                  boxShadow: "0 4px 20px rgba(0,0,0,0.2)",
                },
              }}
            >
              View Details
            </Button>
          </Box>
        </CardContent>
      </Card>
    </Grid>
  );

  if (user?.role === "influencer") {
    return (
      <>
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
                mb: 3,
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
                  onClick={openCampaignFilterSheet}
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
                  {activeSheetFilterCount > 0 ? ` (${activeSheetFilterCount})` : ""}
                </Button>
              </Box>
            </Box>

            <Typography variant="body2" sx={{ mb: 3, color: "text.secondary", maxWidth: 720 }}>
              Find and collaborate with brands.
            </Typography>

            {campaigns.length === 0 ? (
              <Box sx={{ textAlign: "center", py: 6 }}>
                <Typography variant="h6" sx={{ color: "text.secondary" }}>
                  No campaigns to show right now.
                </Typography>
              </Box>
            ) : filteredCreatorCampaigns.length === 0 ? (
              <Box sx={{ textAlign: "center", py: 6 }}>
                <Typography variant="h6" sx={{ color: "text.secondary" }}>
                  No campaigns match your filters.
                </Typography>
              </Box>
            ) : (
              <Grid container spacing={3} alignItems="stretch" sx={{ width: "100%", minWidth: 0, maxWidth: "100%" }}>
                {filteredCreatorCampaigns.map((c, i) => renderCreatorBrowseCard(c, i))}
              </Grid>
            )}
          </Container>
        </Box>
      </Box>
      {renderCampaignFilterDrawer()}
      </>
    );
  }

  if (user?.role === "brand") {
    return (
      <>
        <Box className="browse-creators-root" sx={{ pb: 6 }}>
          <Box className="browse-creators-inner">
            <Container
              maxWidth={false}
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
                  mb: 2,
                  justifyContent: "space-between",
                }}
              >
                <Box sx={{ flex: "1 1 280px", minWidth: 0 }}>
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
                    Campaigns
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary", maxWidth: 560 }}>
                    Manage your campaigns, review applications, and track progress.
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
                    flex: { xs: "1 1 100%", lg: "1 1 420px" },
                    minWidth: { lg: 280 },
                    maxWidth: { lg: 520 },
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
                      flex: 1,
                      minWidth: 0,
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
                    onClick={openCampaignFilterSheet}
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
                    {activeSheetFilterCount > 0 ? ` (${activeSheetFilterCount})` : ""}
                  </Button>
                </Box>
              </Box>

              {campaigns.length === 0 ? (
                <Box sx={{ textAlign: "center", py: 8 }}>
                  <Typography variant="h6" color="text.secondary">
                    No campaigns available. Create your first campaign!
                  </Typography>
                </Box>
              ) : filteredBrandCampaigns.length === 0 ? (
                <Box sx={{ textAlign: "center", py: 8 }}>
                  <Typography variant="h6" color="text.secondary">
                    No campaigns match your filters.
                  </Typography>
                </Box>
              ) : (
                <Grid container spacing={3} alignItems="stretch" sx={{ width: "100%", minWidth: 0 }}>
                  {filteredBrandCampaigns.map((c) => renderCampaignCard(c))}
                </Grid>
              )}
            </Container>
          </Box>
        </Box>

        {renderCampaignFilterDrawer()}
        <CampaignDetailsModal
          open={campaignProgressOpen}
          onClose={closeCampaignProgressModal}
          campaign={campaignProgressCampaign}
        />
      </>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography
          variant="h4"
          component="h1"
          sx={{
            fontWeight: 700,
            color: "primary.main",
            backgroundSize: "200% 200%",
            animation: `${float} 3s ease-in-out infinite`,
          }}
        >
          Browse Campaigns
        </Typography>
      </Box>
      {campaigns.length === 0 ? (
        <Box sx={{ textAlign: "center", py: 4 }}>
          <Typography variant="h6" color="text.secondary">
            No campaigns to show right now.
          </Typography>
        </Box>
      ) : (
        <Grid container spacing={3}>
          {campaigns.map(renderCampaignCard)}
        </Grid>
      )}
    </Container>
  );
};

export default Campaigns;
