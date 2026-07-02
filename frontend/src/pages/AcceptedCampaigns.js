import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { fetchCampaigns } from "../features/campaigns/campaignSlice";
import useAutoRefresh from "../hooks/useAutoRefresh";
import {
  Box,
  Container,
  Typography,
  Grid,
  Card,
  CardContent,
  Button,
  Chip,
  LinearProgress,
  TextField,
  InputAdornment,
  Paper,
  Drawer,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  IconButton,
} from "@mui/material";
import {
  CalendarToday,
  AttachMoney,
  Upload as UploadIcon,
  Add as AddIcon,
  CheckCircle as CheckCircleIcon,
  Pending as PendingIcon,
  Payment as PaymentIcon,
  Search as SearchIcon,
  FilterList as FilterListIcon,
  Close as CloseIcon,
  WorkOutline as WorkOutlineIcon,
  PersonOutline as PersonOutlineIcon,
  Article as ArticleIcon,
} from "@mui/icons-material";
import { format, startOfDay, endOfDay, parseISO } from "date-fns";
import { Link as RouterLink } from "react-router-dom";
import { formatINR } from "../utils/currency";
import ContentSubmissionModal from "../components/ContentSubmissionModal";
import AddPublishedYoutubeLinkModal from "../components/AddPublishedYoutubeLinkModal";
import { CREATOR_CARD_VARIANTS } from "../constants/creatorBrowseCardTheme";
import "./BrowseCampaignsTheme.css";

const FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
];

const isCampaignActiveRow = (campaign) => {
  if (campaign?.status === "completed") return false;
  const end = campaign?.endDate ? new Date(campaign.endDate) : null;
  if (end && new Date() > end) return false;
  return true;
};

/** Same rules as payment chip / isPaymentDoneForMe on each card */
const paymentDoneForUser = (campaign, userId) => {
  if (campaign.influencerPaymentCompleted === true) return true;
  if (!userId || !campaign.payments?.length) return false;
  const row = campaign.payments.find(
    (p) => p.creatorId?.toString() === String(userId)
  );
  return !!(row && (row.isPaid || row.verifiedByOCR));
};

/** Payment bucket for filter sheet — mirrors payment chip logic on cards */
const getPaymentBucket = (campaign, currentUserId) => {
  if (paymentDoneForUser(campaign, currentUserId)) return "done";

  const myDeliverablesDone = campaign.influencerDeliverablesComplete === true;
  if (!myDeliverablesDone) return "awaiting_deliverables";

  if (!campaign.progress?.payment) return "pending";

  switch (campaign.progress.payment.status) {
    case "completed":
      return "done";
    case "active":
      return "processing";
    default:
      return "pending";
  }
};

const campaignMatchesSubmissionDateRange = (campaign, dateFromStr, dateToStr) => {
  if (!dateFromStr && !dateToStr) return true;
  const raw = campaign.contentSubmissionDeadline;
  if (!raw) return false;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return false;
  const t = d.getTime();
  if (dateFromStr) {
    const fromT = startOfDay(parseISO(dateFromStr)).getTime();
    if (t < fromT) return false;
  }
  if (dateToStr) {
    const toT = endOfDay(parseISO(dateToStr)).getTime();
    if (t > toT) return false;
  }
  return true;
};

const AcceptedCampaigns = () => {
  const dispatch = useDispatch();
  const { campaigns, loading, error } = useSelector((state) => state.campaigns);
  const { user } = useSelector((state) => state.auth);
  const [contentModal, setContentModal] = useState({
    open: false,
    campaign: null,
  });
  const [youtubeModal, setYoutubeModal] = useState({
    open: false,
    campaign: null,
  });
  const [filterTab, setFilterTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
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

  const currentUserId = user?._id ?? user?.id;

  const loadCampaigns = useCallback(() => {
    dispatch(fetchCampaigns({ status: "accepted" }));
  }, [dispatch]);

  useEffect(() => { loadCampaigns(); }, [loadCampaigns]);
  useAutoRefresh(loadCampaigns);

  const acceptedCampaigns = campaigns;

  const filteredCampaigns = useMemo(() => {
    let list = Array.isArray(acceptedCampaigns) ? [...acceptedCampaigns] : [];
    if (filterTab === "active") {
      list = list.filter(isCampaignActiveRow);
    }
    const hasDateFilter = Boolean(appliedSheet.dateFrom || appliedSheet.dateTo);
    if (hasDateFilter) {
      list = list.filter((c) =>
        campaignMatchesSubmissionDateRange(c, appliedSheet.dateFrom, appliedSheet.dateTo)
      );
    }
    if (appliedSheet.payment !== "all") {
      list = list.filter(
        (c) => getPaymentBucket(c, currentUserId) === appliedSheet.payment
      );
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) =>
        (c.title && String(c.title).toLowerCase().includes(q)) ||
        (c.description && String(c.description).toLowerCase().includes(q))
    );
  }, [acceptedCampaigns, filterTab, searchQuery, appliedSheet, currentUserId]);

  const handleSubmitContent = (campaign) => {
    setContentModal({ open: true, campaign });
  };

  const handleCloseContentModal = () => {
    setContentModal({ open: false, campaign: null });
  };

  const handleCloseYoutubeModal = () => {
    setYoutubeModal({ open: false, campaign: null });
  };

  const openFilterSheet = () => {
    setSheetDraft(appliedSheet);
    setFilterDrawerOpen(true);
  };

  const applyFilterSheet = () => {
    let { dateFrom, dateTo, payment } = sheetDraft;
    if (dateFrom && dateTo && dateFrom > dateTo) {
      [dateFrom, dateTo] = [dateTo, dateFrom];
    }
    const next = { dateFrom, dateTo, payment };
    setSheetDraft(next);
    setAppliedSheet(next);
    setFilterDrawerOpen(false);
  };

  const clearFilterSheet = () => {
    const empty = { dateFrom: "", dateTo: "", payment: "all" };
    setSheetDraft(empty);
    setAppliedSheet(empty);
    setFilterDrawerOpen(false);
  };

  const activeSheetFilterCount =
    (appliedSheet.dateFrom ? 1 : 0) +
    (appliedSheet.dateTo ? 1 : 0) +
    (appliedSheet.payment !== "all" ? 1 : 0);

  const isPaymentDoneForMe = (campaign) => paymentDoneForUser(campaign, currentUserId);

  const requirementsText = (campaign) => {
    const g = campaign.contentGuidelines?.general?.guidelines;
    const dos = campaign.contentGuidelines?.dosAndDonts;
    if (g && String(g).trim()) return String(g).trim();
    if (Array.isArray(dos) && dos.length) return dos.join(" · ");
    if (typeof dos === "string" && dos.trim()) return dos.trim();
    return "No specific requirements listed.";
  };

  const renderPaymentStatus = (campaign) => {
    const doneForMe = isPaymentDoneForMe(campaign);

    if (doneForMe) {
      return (
        <Chip
          icon={<CheckCircleIcon />}
          label="Payment Done"
          color="success"
          variant="outlined"
          size="small"
          sx={{ mt: 1.5, fontWeight: 600 }}
        />
      );
    }

    if (!campaign.progress?.payment) return null;

    const myDeliverablesDone = campaign.influencerDeliverablesComplete === true;

    const getStatusInfo = () => {
      if (!myDeliverablesDone) {
        return {
          label: "Payment Pending",
          color: "info",
          icon: <PaymentIcon />,
        };
      }

      switch (campaign.progress.payment.status) {
        case "completed":
          return {
            label: "Payment Received",
            color: "success",
            icon: <CheckCircleIcon />,
          };
        case "active":
          return {
            label: "Payment Processing",
            color: "warning",
            icon: <PendingIcon />,
          };
        default:
          return {
            label: "Payment Pending",
            color: "info",
            icon: <PaymentIcon />,
          };
      }
    };

    const status = getStatusInfo();

    return (
      <Chip
        icon={status.icon}
        label={status.label}
        color={status.color}
        variant="outlined"
        size="small"
        sx={{ mt: 1.5, fontWeight: 600 }}
      />
    );
  };

  const renderDeliverableBlock = (campaign, variant) => {
    const dc = campaign.influencerDeliverableCounts;
    if (!dc || typeof dc.required !== "number") {
      return null;
    }

    const approved = dc.approved ?? 0;
    const required = Math.max(1, dc.required);
    const awaiting = dc.awaitingReview ?? dc.submitted ?? 0;
    const rejected = dc.rejected ?? 0;
    const pct = Math.min(100, Math.round((approved / required) * 100));
    const complete = approved >= required;

    return (
      <Box sx={{ mt: 2 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1, color: "#0f2744" }}>
          Deliverable Progress
        </Typography>
        <Typography
          variant="body2"
          sx={{
            fontWeight: 700,
            mb: 1,
            color: complete ? "#16a34a" : "text.primary",
          }}
        >
          {approved} / {required} completed
        </Typography>
        <LinearProgress
          variant="determinate"
          value={pct}
          sx={{
            height: 8,
            borderRadius: 4,
            bgcolor: "rgba(15,39,68,0.08)",
            "& .MuiLinearProgress-bar": {
              borderRadius: 4,
              background: complete ? "linear-gradient(90deg, #34d399, #059669)" : variant.progressBar,
            },
          }}
        />
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>
          {awaiting} pending · {rejected} rejected
        </Typography>
      </Box>
    );
  };

  const renderCampaignCard = (campaign, index) => {
    const variant = CREATOR_CARD_VARIANTS[index % CREATOR_CARD_VARIANTS.length];
    const endDate = campaign.endDate ? new Date(campaign.endDate) : null;
    const displayStatus =
      endDate && new Date() > endDate ? "completed" : campaign.status || "active";
    const statusLabel =
      displayStatus === "active"
        ? "Active"
        : displayStatus.charAt(0).toUpperCase() + displayStatus.slice(1);
    const statusChipColor = displayStatus === "active" ? "success" : "default";

    const isUpcoming = campaign.status === "upcoming";
    const isCompleted =
      campaign.status === "completed" ||
      (campaign.endDate && new Date() > new Date(campaign.endDate));
    const paymentDone = isPaymentDoneForMe(campaign);
    const deliverablesComplete = Boolean(campaign.influencerDeliverablesComplete);
    const allowContentActions =
      !paymentDone && !deliverablesComplete && !isCompleted && !isUpcoming;

    const brandName =
      campaign.brand?.name || campaign.brand?.companyName || "Brand";

    return (
      <Grid
        item
        xs={12}
        sm={6}
        key={campaign._id}
        sx={{ display: "flex", alignItems: "stretch", minWidth: 0 }}
      >
        <Box
          sx={{
            display: "flex",
            width: "100%",
            minWidth: 0,
            height: "100%",
            borderRadius: 3,
            overflow: "hidden",
            boxShadow: "0 8px 32px rgba(30, 58, 95, 0.12)",
          }}
        >
          <Box
            sx={{
              width: { xs: 14, sm: 18 },
              flexShrink: 0,
              background: variant.leftBar,
            }}
          />
          <Card
            elevation={0}
            sx={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              borderRadius: 0,
              borderTopRightRadius: 12,
              borderBottomRightRadius: 12,
              border: "1px solid rgba(255,255,255,0.9)",
              background: "linear-gradient(180deg, #ffffff 0%, #fafbff 100%)",
            }}
          >
            <CardContent sx={{ flex: 1, display: "flex", flexDirection: "column", p: 2.5, pt: 2 }}>
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 1,
                  mb: 1.25,
                }}
              >
                <Typography
                  variant="h6"
                  component={RouterLink}
                  to={`/campaigns/${campaign._id}`}
                  sx={{
                    fontWeight: 700,
                    color: "primary.main",
                    textDecoration: "none",
                    lineHeight: 1.25,
                    "&:hover": { color: "primary.dark" },
                  }}
                >
                  {campaign.title}
                </Typography>
                <Box sx={{ display: "flex", gap: 0.75, flexShrink: 0, flexWrap: "wrap", justifyContent: "flex-end" }}>
                  <Chip size="small" label={statusLabel} color={statusChipColor} sx={{ fontWeight: 600 }} />
                  <Chip
                    size="small"
                    label={campaign.userInvitation ? "Invited" : "Applied"}
                    color="primary"
                    variant="outlined"
                    sx={{ fontWeight: 600 }}
                  />
                </Box>
              </Box>

              <Typography
                variant="body2"
                color="text.secondary"
                sx={{
                  mb: 2,
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                {campaign.description || "—"}
              </Typography>

              <Paper
                elevation={0}
                sx={{
                  p: 2,
                  borderRadius: 2,
                  bgcolor: variant.softBg,
                  border: `1px solid rgba(15,39,68,0.06)`,
                  mb: 2,
                }}
              >
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="caption" sx={{ fontWeight: 800, color: "#0f2744", display: "block", mb: 1 }}>
                      Campaign Info
                    </Typography>
                    <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, mb: 1.25 }}>
                      <WorkOutlineIcon sx={{ fontSize: 20, color: variant.iconColor, mt: 0.15 }} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary" display="block">
                          Budget
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {formatINR(campaign.budget)}
                          {campaign.userInvitation?.compensation != null ? (
                            <Box component="span" sx={{ color: "success.main", display: "block", fontSize: "0.8rem" }}>
                              Your pay: {formatINR(campaign.userInvitation.compensation)}
                            </Box>
                          ) : null}
                        </Typography>
                      </Box>
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, mb: 1.25 }}>
                      <PersonOutlineIcon sx={{ fontSize: 20, color: variant.iconColor, mt: 0.15 }} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary" display="block">
                          Brand
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {brandName}
                        </Typography>
                      </Box>
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
                      <CalendarToday sx={{ fontSize: 20, color: variant.iconColor, mt: 0.15 }} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary" display="block">
                          Submission due
                        </Typography>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {campaign.contentSubmissionDeadline
                            ? format(new Date(campaign.contentSubmissionDeadline), "MMM d, yyyy")
                            : "—"}
                        </Typography>
                      </Box>
                    </Box>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <Typography variant="caption" sx={{ fontWeight: 800, color: "#0f2744", display: "block", mb: 1 }}>
                      Requirements
                    </Typography>
                    <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
                      <ArticleIcon sx={{ fontSize: 20, color: variant.iconColor, mt: 0.15, flexShrink: 0 }} />
                      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.5 }}>
                        {requirementsText(campaign)}
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>
              </Paper>

              {renderDeliverableBlock(campaign, variant)}

              <Box
                sx={{
                  display: "flex",
                  gap: 1.25,
                  flexWrap: "wrap",
                  mt: 2,
                  justifyContent: { xs: "stretch", sm: "flex-start" },
                }}
              >
                <Button
                  variant="contained"
                  color="primary"
                  startIcon={<UploadIcon />}
                  onClick={() => handleSubmitContent(campaign)}
                  disabled={!allowContentActions}
                  sx={{
                    borderRadius: 999,
                    textTransform: "none",
                    fontWeight: 700,
                    px: 2,
                    flex: { xs: "1 1 100%", sm: "0 1 auto" },
                  }}
                >
                  {paymentDone
                    ? "Payment complete"
                    : deliverablesComplete
                      ? "Deliverables complete"
                      : isCompleted
                        ? "Campaign ended"
                        : isUpcoming
                          ? "Submit when active"
                          : "Submit Content"}
                </Button>
                <Button
                  variant="outlined"
                  color="primary"
                  startIcon={<AddIcon />}
                  onClick={() => setYoutubeModal({ open: true, campaign })}
                  disabled={!allowContentActions}
                  sx={{
                    borderRadius: 999,
                    textTransform: "none",
                    fontWeight: 700,
                    px: 2,
                    flex: { xs: "1 1 100%", sm: "0 1 auto" },
                  }}
                >
                  {deliverablesComplete ? "YouTube links added" : "Add YouTube link"}
                </Button>
              </Box>

              {renderPaymentStatus(campaign)}

              {campaign.progress?.content?.status === "completed" &&
                !campaign.progress?.payment?.status && (
                  <Typography variant="body2" color="warning.main" sx={{ mt: 1 }}>
                    Content approved. Awaiting payment from brand.
                  </Typography>
                )}
            </CardContent>
          </Card>
        </Box>
      </Grid>
    );
  };

  if (loading) {
    return (
      <Box className="browse-creators-root" sx={{ minHeight: "50vh" }}>
        <Box sx={{ pt: 4, px: 2 }}>
          <LinearProgress />
        </Box>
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
                  Accepted Campaigns
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary", maxWidth: 560 }}>
                  Track progress, submit content, and manage collaborations.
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
                  onClick={openFilterSheet}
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

            {filteredCampaigns.length === 0 ? (
              <Box sx={{ textAlign: "center", py: 8 }}>
                <Typography variant="h6" color="text.secondary">
                  {acceptedCampaigns.length === 0
                    ? "You haven't been accepted to any campaigns yet."
                    : "No campaigns match your filters."}
                </Typography>
              </Box>
            ) : (
              <Grid container spacing={3} alignItems="stretch" sx={{ width: "100%", minWidth: 0 }}>
                {filteredCampaigns.map((campaign, index) => renderCampaignCard(campaign, index))}
              </Grid>
            )}
          </Container>
        </Box>
      </Box>

      <Drawer
        anchor="right"
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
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
          <IconButton aria-label="Close filters" onClick={() => setFilterDrawerOpen(false)} size="small">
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
                Payment state
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                Works on its own — no date range required.
              </Typography>
              <FormControl fullWidth size="small">
                <InputLabel id="accepted-payment-filter-label">Payment state</InputLabel>
                <Select
                  labelId="accepted-payment-filter-label"
                  label="Payment state"
                  value={sheetDraft.payment}
                  onChange={(e) =>
                    setSheetDraft((d) => ({ ...d, payment: e.target.value }))
                  }
                >
                  <MenuItem value="all">All</MenuItem>
                  <MenuItem value="done">Paid / Done</MenuItem>
                  <MenuItem value="awaiting_deliverables">Awaiting deliverables</MenuItem>
                  <MenuItem value="processing">Payment processing</MenuItem>
                  <MenuItem value="pending">Payment pending</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>

          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mt: 2.5 }}>
            <Button variant="contained" fullWidth sx={{ textTransform: "none" }} onClick={applyFilterSheet}>
              Apply filters
            </Button>
            <Button variant="text" fullWidth sx={{ textTransform: "none" }} onClick={clearFilterSheet}>
              Clear all
            </Button>
          </Box>
        </Box>
      </Drawer>

      <ContentSubmissionModal
        open={contentModal.open}
        onClose={handleCloseContentModal}
        campaign={contentModal.campaign}
      />

      <AddPublishedYoutubeLinkModal
        open={youtubeModal.open}
        onClose={handleCloseYoutubeModal}
        campaign={youtubeModal.campaign}
        onSaved={() => dispatch(fetchCampaigns({ status: "accepted" }))}
      />
    </>
  );
};

export default AcceptedCampaigns;
