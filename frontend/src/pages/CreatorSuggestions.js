import React, { useState, useEffect } from "react";
import { useParams, Link as RouterLink } from "react-router-dom";
import {
  Box,
  Container,
  Typography,
  Card,
  CardContent,
  Grid,
  Chip,
  Avatar,
  LinearProgress,
  Button,
  IconButton,
  Collapse,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Divider,
  Paper,
} from "@mui/material";
import {
  CheckCircle as CheckCircleIcon,
  LocationOn as LocationOnIcon,
  Visibility as VisibilityIcon,
  People as PeopleIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Campaign as CampaignIcon,
  CalendarToday as CalendarTodayIcon,
  Assignment as AssignmentIcon,
} from "@mui/icons-material";
import CurrencyRupeeIcon from "@mui/icons-material/CurrencyRupee";
import { format, isValid, parseISO } from "date-fns";

import { getCreatorSuggestionsForCampaign } from "../services/creatorSuggestionService";
import { sendInvitation, getInvitations } from "../services/invitationService";
import MatchScoreBreakdown from "../components/MatchScoreBreakdown";
import api from "../services/api";
import { formatINR } from "../utils/currency";

const CreatorSuggestions = () => {
  const { id: campaignId } = useParams();
  const [suggestedCreators, setSuggestedCreators] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedCard, setExpandedCard] = useState(null);
  const [error, setError] = useState(null);
  const [campaign, setCampaign] = useState(null);
  const [invitationDialog, setInvitationDialog] = useState({
    open: false,
    creator: null,
    message: "",
    compensation: "",
    sending: false,
    error: null,
  });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data: campaignData } = await api.get(`/api/campaigns/${campaignId}`);
        setCampaign(campaignData);

        const { creators } = await getCreatorSuggestionsForCampaign(campaignId);

        let invitedCreatorIds = new Set();
        try {
          const invitations = await getInvitations();
          const campaignInvitations = Array.isArray(invitations)
            ? invitations.filter(
                (inv) =>
                  (inv.campaign?._id || inv.campaign)?.toString() === campaignId
              )
            : [];
          campaignInvitations.forEach((inv) => {
            const infId = inv.influencer?._id || inv.influencer;
            if (infId) invitedCreatorIds.add(infId.toString());
          });
        } catch (e) {
          console.warn("Could not fetch invitations for campaign", e);
        }

        const appliedCreatorIds = new Set();
        (campaignData.applications || []).forEach((app) => {
          const infId = app.influencer?._id || app.influencer;
          if (infId) appliedCreatorIds.add(infId.toString());
        });

        const creatorsWithInvitationStatus = creators.map((c) => ({
          ...c,
          invitationSent:
            invitedCreatorIds.has(c.id?.toString()) || c.invitationSent,
          hasApplied: appliedCreatorIds.has(c.id?.toString()),
        }));
        setSuggestedCreators(creatorsWithInvitationStatus);
      } catch (error) {
        console.error("Error fetching data:", error);
        setError(
          error.response?.data?.message || "Failed to load campaign or creators"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [campaignId]);

  const formatNumber = (num) => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + "M";
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + "K";
    }
    return num;
  };

  const handleExpandClick = (creatorId) => {
    setExpandedCard(expandedCard === creatorId ? null : creatorId);
  };

  const handleContactCreator = (creator) => {
    // Personalized default message
    const defaultMessage = `Hi ${creator.name},

I'm reaching out regarding our campaign "${campaign.title}". Based on your content and audience, we believe you would be a perfect fit for this collaboration.

Campaign Details:
${campaign.description}

Requirements:
${campaign.requirements || "To be discussed"}

We would love to work with you on this campaign.

Looking forward to your response!`;

    setInvitationDialog({
      open: true,
      creator,
      message: defaultMessage,
      compensation: campaign.budget || "",
      sending: false,
      error: null,
    });
  };

  const handleCloseDialog = () => {
    setInvitationDialog({
      ...invitationDialog,
      open: false,
      error: null,
    });
  };

  const handleSendInvitation = async () => {
    const { creator, message, compensation } = invitationDialog;
    if (!message.trim() || !compensation) {
      setInvitationDialog({
        ...invitationDialog,
        error: "Please fill in all fields",
      });
      return;
    }

    setInvitationDialog({
      ...invitationDialog,
      sending: true,
      error: null,
    });

    try {
      await sendInvitation(
        campaignId,
        creator.id,
        message,
        parseFloat(compensation)
      );

      // Close dialog
      setInvitationDialog({
        open: false,
        creator: null,
        message: "",
        compensation: "",
        sending: false,
        error: null,
      });

      // Mark invitation as sent
      setSuggestedCreators((prevCreators) =>
        prevCreators.map((c) =>
          c.id === creator.id ? { ...c, invitationSent: true } : c
        )
      );
    } catch (error) {
      setInvitationDialog({
        ...invitationDialog,
        sending: false,
        error: error.message || "Failed to send invitation",
      });
    }
  };

  const campaignClosed =
    campaign &&
    (campaign.status === "completed" ||
      (campaign.endDate && new Date(campaign.endDate) < new Date()));

  const formatDateRange = (startDate, endDate) => {
    const s = startDate ? parseISO(startDate) : null;
    const e = endDate ? parseISO(endDate) : null;
    if (!s || !isValid(s) || !e || !isValid(e)) return "Not specified";
    if (s.getFullYear() === e.getFullYear()) {
      return `${format(s, "M/d/yyyy")} – ${format(e, "M/d/yyyy")}`;
    }
    return `${format(s, "M/d/yyyy")} – ${format(e, "M/d/yyyy")}`;
  };

  return (
    <Box
      sx={{
        minHeight: "calc(100vh - 64px)",
        background:
          "radial-gradient(circle at 15% 10%, rgba(59, 130, 246, 0.10), transparent 45%), radial-gradient(circle at 80% 20%, rgba(168, 85, 247, 0.10), transparent 40%), radial-gradient(circle at 40% 90%, rgba(16, 185, 129, 0.08), transparent 45%), linear-gradient(180deg, #f7f9ff 0%, #f5f7fb 100%)",
      }}
    >
    <Container maxWidth="lg" sx={{ py: 4 }}>
      {campaign && (
        <Box sx={{ mb: 4 }}>
          <Typography
            variant="h4"
            gutterBottom
            component={RouterLink}
            to={`/campaigns/${campaignId}`}
            sx={{
              color: "primary.main",
              textDecoration: "none",
              "&:hover": { textDecoration: "underline" },
              fontWeight: 700,
            }}
          >
            {campaign.title}
          </Typography>
          <Typography
            variant="subtitle1"
            color="text.secondary"
            paragraph
            sx={{
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
              maxWidth: 900,
            }}
          >
            {campaign.description || ""}
          </Typography>

          <Grid container spacing={2} sx={{ mb: 3, alignItems: "stretch" }}>
            <Grid item xs={12} md={3} sx={{ display: "flex" }}>
              <Paper
                elevation={0}
                sx={{
                  width: "100%",
                  borderRadius: 2.5,
                  px: 2,
                  py: 1.75,
                  border: "1px solid rgba(15,39,68,0.10)",
                  bgcolor: "rgba(255,255,255,0.85)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                  <CurrencyRupeeIcon sx={{ color: "primary.main" }} />
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    Budget
                  </Typography>
                </Box>
                <Typography variant="body1" sx={{ fontWeight: 700 }}>
                  {formatINR(campaign.budget)}
                </Typography>
              </Paper>
            </Grid>
            <Grid item xs={12} md={3} sx={{ display: "flex" }}>
              <Paper
                elevation={0}
                sx={{
                  width: "100%",
                  borderRadius: 2.5,
                  px: 2,
                  py: 1.75,
                  border: "1px solid rgba(15,39,68,0.10)",
                  bgcolor: "rgba(255,255,255,0.85)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                  <CampaignIcon sx={{ color: "primary.main" }} />
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    Type
                  </Typography>
                </Box>
                <Typography variant="body1" color="text.secondary">
                  {campaign.campaignType || "—"}
                </Typography>
              </Paper>
            </Grid>
            <Grid item xs={12} md={3} sx={{ display: "flex" }}>
              <Paper
                elevation={0}
                sx={{
                  width: "100%",
                  borderRadius: 2.5,
                  px: 2,
                  py: 1.75,
                  border: "1px solid rgba(15,39,68,0.10)",
                  bgcolor: "rgba(255,255,255,0.85)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                  <CalendarTodayIcon sx={{ color: "primary.main" }} />
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    Deliverables
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {formatDateRange(campaign.startDate, campaign.endDate)}
                </Typography>
              </Paper>
            </Grid>
            <Grid item xs={12} md={3} sx={{ display: "flex" }}>
              <Paper
                elevation={0}
                sx={{
                  width: "100%",
                  borderRadius: 2.5,
                  px: 2,
                  py: 1.75,
                  border: "1px solid rgba(15,39,68,0.10)",
                  bgcolor: "rgba(255,255,255,0.85)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                  <AssignmentIcon sx={{ color: "primary.main" }} />
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    Items
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {Number(campaign.numberOfDeliverables || 0)}{" "}
                  {Number(campaign.numberOfDeliverables || 0) === 1 ? "item" : "items"}
                </Typography>
              </Paper>
            </Grid>
          </Grid>

          <Paper
            elevation={0}
            sx={{
              borderRadius: 2.5,
              border: "1px solid rgba(15,39,68,0.10)",
              bgcolor: "rgba(255,255,255,0.85)",
              backdropFilter: "blur(8px)",
              overflow: "hidden",
            }}
          >
            <Box sx={{ px: 2.5, py: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                Campaign Requirements
              </Typography>
            </Box>
            <Divider />
            <Box sx={{ p: 2.5 }}>
              <Grid container spacing={2} sx={{ alignItems: "stretch" }}>
                <Grid item xs={12} sm={4}>
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary">
                      Category
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {campaign.campaignRequirements?.category || "Any"}
                    </Typography>
                  </Paper>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary">
                      Lifestyle
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {campaign.campaignRequirements?.lifestyle || "Any"}
                    </Typography>
                  </Paper>
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary">
                      Minimum Average Views
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {campaign.campaignRequirements?.minAverageViews?.toLocaleString?.() ||
                        "Any"}
                    </Typography>
                  </Paper>
                </Grid>
              </Grid>

              <Divider sx={{ my: 2 }} />

              <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1 }}>
                Platforms
              </Typography>
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                {(campaign.platforms || []).map((platform) => (
                  <Chip
                    key={platform}
                    label={platform}
                    size="small"
                    sx={{ bgcolor: "rgba(37,99,235,0.08)", borderColor: "rgba(37,99,235,0.25)" }}
                    variant="outlined"
                  />
                ))}
              </Box>
            </Box>
          </Paper>

          {campaign.contentGuidelines && (
            <Box sx={{ mt: 3 }}>
              <Typography variant="h6" gutterBottom>
                Content Guidelines
              </Typography>
              <Grid container spacing={2}>
                {campaign.contentGuidelines.dosAndDonts && (
                  <Grid item xs={12} md={6}>
                    <Card>
                      <CardContent>
                        <Typography
                          variant="subtitle2"
                          color="text.secondary"
                          gutterBottom
                        >
                          Do's and Don'ts
                        </Typography>
                        <Typography variant="body2">
                          {campaign.contentGuidelines.dosAndDonts}
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                )}
                {campaign.contentGuidelines.hashtagsMentions && (
                  <Grid item xs={12} md={6}>
                    <Card>
                      <CardContent>
                        <Typography
                          variant="subtitle2"
                          color="text.secondary"
                          gutterBottom
                        >
                          Required Hashtags and Mentions
                        </Typography>
                        <Typography variant="body2">
                          {campaign.contentGuidelines.hashtagsMentions}
                        </Typography>
                      </CardContent>
                    </Card>
                  </Grid>
                )}
              </Grid>
            </Box>
          )}
        </Box>
      )}

      <Divider sx={{ my: 4 }} />

      <Typography variant="h5" gutterBottom sx={{ mb: 3, fontWeight: 800 }}>
        Suggested Creators
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ width: "100%", mt: 4 }}>
          <LinearProgress />
        </Box>
      ) : (
        <Box
          sx={{
            display: "grid",
            gap: 2.5,
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, minmax(0, 1fr))",
              md: "repeat(3, minmax(0, 1fr))",
            },
            alignItems: "stretch",
          }}
        >
          {suggestedCreators.map((creator) => (
            <Box key={creator.id} sx={{ display: "flex", minWidth: 0 }}>
              <Card
                sx={{
                  height: "100%",
                  width: "100%",
                  display: "flex",
                  flexDirection: "column",
                  position: "relative",
                  borderRadius: 2.5,
                  border: "1px solid rgba(15,39,68,0.10)",
                  overflow: "hidden",
                  "&:hover": {
                    boxShadow: "0 14px 40px rgba(15,39,68,0.12)",
                    transform: "translateY(-2px)",
                    transition: "all 0.3s",
                  },
                }}
              >
                <Box
                  sx={{
                    position: "absolute",
                    top: 16,
                    right: 16,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-end",
                    gap: 0.5,
                  }}
                >
                  <Chip
                    size="small"
                    label={
                      creator.matchTier === "strong"
                        ? "Strong fit"
                        : creator.matchTier === "good"
                          ? "Good fit"
                          : "Stretch"
                    }
                    color={
                      creator.matchTier === "strong"
                        ? "success"
                        : creator.matchTier === "good"
                          ? "primary"
                          : "default"
                    }
                    sx={{ fontWeight: 600 }}
                  />
                  <Box
                    sx={{
                      bgcolor: "primary.main",
                      color: "white",
                      borderRadius: "12px",
                      px: 2,
                      py: 0.5,
                      fontWeight: 800,
                    }}
                  >
                    {creator.matchScore}% match
                  </Box>
                </Box>

                <CardContent>
                  <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
                    <Avatar
                      src={creator.avatar}
                      sx={{ width: 56, height: 56, mr: 2, boxShadow: "0 8px 18px rgba(15,39,68,0.10)" }}
                    />
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.15 }}>
                        {creator.name}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.25 }}>
                        {creator.handle || creator.username || creator.niche || ""}
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ mb: 2 }}>
                    <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                      <PeopleIcon sx={{ mr: 1, color: "primary.main" }} />
                      <Typography variant="body2">
                        {formatNumber(
                          creator.effectiveSubscribers ?? creator.subscribers
                        )}{" "}
                        reach (YouTube)
                      </Typography>
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                      <VisibilityIcon sx={{ mr: 1, color: "primary.main" }} />
                      <Typography variant="body2">
                        {formatNumber(creator.avgViews)} avg. views (YouTube)
                      </Typography>
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "center" }}>
                      <LocationOnIcon sx={{ mr: 1, color: "primary.main" }} />
                      <Typography variant="body2">
                        {creator.location}
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ mb: 2 }}>
                    <Typography variant="subtitle2" gutterBottom>
                      Platforms
                    </Typography>
                    <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                      {(creator.platforms || []).map((platform) => (
                        <Chip
                          key={platform}
                          label={platform}
                          size="small"
                          color="primary"
                          variant="outlined"
                        />
                      ))}
                    </Box>
                  </Box>

                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      mt: 2,
                    }}
                  >
                    <Button
                      variant="contained"
                      startIcon={<CheckCircleIcon />}
                      onClick={() => handleContactCreator(creator)}
                      disabled={
                        creator.invitationSent ||
                        creator.hasApplied ||
                        campaignClosed
                      }
                      sx={{
                        flex: 1,
                        mr: 1,
                        textTransform: "none",
                        borderRadius: 2,
                        fontWeight: 800,
                        background:
                          creator.invitationSent || creator.hasApplied || campaignClosed
                            ? undefined
                            : "linear-gradient(135deg, #2563eb 0%, #1d4ed8 55%, #1e40af 100%)",
                        boxShadow:
                          creator.invitationSent || creator.hasApplied || campaignClosed
                            ? "none"
                            : "0 10px 22px rgba(37, 99, 235, 0.25)",
                        "&:hover": {
                          background:
                            creator.invitationSent || creator.hasApplied || campaignClosed
                              ? undefined
                              : "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
                        },
                      }}
                    >
                      {campaignClosed
                        ? "Campaign closed"
                        : creator.hasApplied
                          ? "Already applied"
                          : creator.invitationSent
                            ? "Invitation Sent"
                            : "Contact Creator"}
                    </Button>
                    <IconButton
                      onClick={() => handleExpandClick(creator.id)}
                      sx={{
                        transform:
                          expandedCard === creator.id
                            ? "rotate(180deg)"
                            : "rotate(0deg)",
                        transition: "transform 0.3s",
                        border: "1px solid rgba(15,39,68,0.12)",
                        borderRadius: 2,
                      }}
                    >
                      {expandedCard === creator.id ? (
                        <ExpandLessIcon />
                      ) : (
                        <ExpandMoreIcon />
                      )}
                    </IconButton>
                  </Box>

                  <Collapse in={expandedCard === creator.id}>
                    <MatchScoreBreakdown breakdown={creator.breakdown || {}} />
                  </Collapse>
                </CardContent>
              </Card>
            </Box>
          ))}
        </Box>
      )}

      <Dialog
        open={invitationDialog.open}
        onClose={handleCloseDialog}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Contact {invitationDialog.creator?.name}</DialogTitle>
        <DialogContent>
          {invitationDialog.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {invitationDialog.error}
            </Alert>
          )}
          <TextField
            autoFocus
            margin="dense"
            label="Message"
            type="text"
            fullWidth
            multiline
            rows={8}
            value={invitationDialog.message}
            onChange={(e) =>
              setInvitationDialog({
                ...invitationDialog,
                message: e.target.value,
              })
            }
            sx={{ mb: 2 }}
          />
          <TextField
            margin="dense"
            label="Compensation ($)"
            type="number"
            fullWidth
            value={invitationDialog.compensation}
            onChange={(e) =>
              setInvitationDialog({
                ...invitationDialog,
                compensation: e.target.value,
              })
            }
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            onClick={handleSendInvitation}
            variant="contained"
            disabled={invitationDialog.sending}
          >
            {invitationDialog.sending ? "Sending..." : "Send Invitation"}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
    </Box>
  );
};

export default CreatorSuggestions;
