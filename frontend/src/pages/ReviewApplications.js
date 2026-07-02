import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import useAutoRefresh from "../hooks/useAutoRefresh";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Container,
  Typography,
  Box,
  Paper,
  Button,
  Avatar,
  Chip,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from "@mui/material";
import { fetchCampaigns } from "../features/campaigns/campaignSlice";
import api from "../services/api";

function sameId(a, b) {
  if (a == null || b == null) return false;
  return String(a) === String(b);
}

export default function ReviewApplications() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user } = useSelector((state) => state.auth);
  const { campaigns, loading, error } = useSelector((state) => state.campaigns);

  const filterCampaignId =
    location.state?.campaignId || searchParams.get("campaignId") || undefined;

  const [actionError, setActionError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [reviewDialog, setReviewDialog] = useState({
    open: false,
    campaignId: null,
    applicationId: null,
    status: null,
    message: "",
  });

  const loadCampaigns = useCallback(() => {
    if (user?.role === "brand") {
      dispatch(fetchCampaigns({ includeCompleted: true }));
    }
  }, [dispatch, user?.role]);

  useEffect(() => { loadCampaigns(); }, [loadCampaigns]);
  useAutoRefresh(loadCampaigns);

  const brandCampaigns = useMemo(() => {
    if (!campaigns?.length || user?.role !== "brand") return [];
    const mine = campaigns.filter(
      (c) => sameId(c.brand?._id, user._id) || sameId(c.brand, user._id)
    );
    if (filterCampaignId) {
      return mine.filter((c) => sameId(c._id, filterCampaignId));
    }
    return mine;
  }, [campaigns, user, filterCampaignId]);

  const review = async (campaignId, applicationId, status, message = "") => {
    setActionError(null);
    setBusyId(`${campaignId}-${applicationId}`);
    try {
      await api.put(`/api/campaigns/${campaignId}/applications/${applicationId}/review`, {
        status,
        message: typeof message === "string" ? message.trim() : "",
      });
      setReviewDialog({
        open: false,
        campaignId: null,
        applicationId: null,
        status: null,
        message: "",
      });
      dispatch(fetchCampaigns({ includeCompleted: true }));
    } catch (e) {
      setActionError(e.response?.data?.message || e.message || "Could not update application");
    } finally {
      setBusyId(null);
    }
  };

  const openReviewDialog = (campaignId, applicationId, status) => {
    setReviewDialog({
      open: true,
      campaignId,
      applicationId,
      status,
      message: "",
    });
  };

  if (user?.role !== "brand") {
    return (
      <Container sx={{ py: 4 }}>
        <Alert severity="info">This page is for brand accounts.</Alert>
      </Container>
    );
  }

  if (loading && !campaigns?.length) {
    return (
      <Container sx={{ py: 4, textAlign: "center" }}>
        <CircularProgress />
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Typography variant="h4" gutterBottom>
        Review applications
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        View all creator applications. Accept or decline pending ones; creators are notified in-app.
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {actionError && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}

      {(() => {
        const campaignsWithApps = brandCampaigns
          .map((campaign) => ({
            campaign,
            apps: (campaign.applications || []).filter((a) => !a?.invitationId),
          }))
          .filter((row) => row.apps.length > 0);

        if (campaignsWithApps.length === 0 && !loading) {
          return (
            <Typography color="text.secondary">
              No applications to review.
            </Typography>
          );
        }

        return campaignsWithApps.map(({ campaign, apps }) => (
          <Paper key={campaign._id} sx={{ p: 2.5, mb: 3, borderRadius: 3 }}>
            <Typography
              variant="h6"
              gutterBottom
              onClick={() => navigate(`/campaigns/${campaign._id}`)}
              sx={{
                cursor: "pointer",
                color: "primary.main",
                "&:hover": { textDecoration: "underline" },
                width: "fit-content",
              }}
            >
              {campaign.title}
            </Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {apps.map((app) => {
                const inf = app.influencer;
                const name = inf?.name || "Creator";
                const pic =
                  inf?.profilePictureUrl ||
                  inf?.profilePicture ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}`;
                const id = app._id;
                const busy = busyId === `${campaign._id}-${id}`;
                const status = app.status || "pending";
                return (
                  <Paper
                    key={id || `${campaign._id}-${name}-${app.appliedAt}`}
                    variant="outlined"
                    sx={{ p: 2, borderRadius: 3 }}
                  >
                    <Box sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}>
                      <Avatar src={pic} alt={name} />
                      <Box sx={{ flex: 1 }}>
                        <Typography fontWeight="600">{name}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {inf?.email}
                        </Typography>
                        {app.optionalMessage ? (
                          <Typography variant="body2" sx={{ mt: 1, whiteSpace: "pre-wrap" }}>
                            {app.optionalMessage}
                          </Typography>
                        ) : null}
                        {(status === "accepted" || status === "rejected") && app.brandReviewMessage ? (
                          <Box sx={{ mt: 1 }}>
                            <Typography variant="caption" color="text.secondary">
                              Your message to the creator
                            </Typography>
                            <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                              {app.brandReviewMessage}
                            </Typography>
                          </Box>
                        ) : null}
                        {status === "pending" && id && (
                          <Box sx={{ mt: 2, display: "flex", gap: 1 }}>
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              disabled={busy}
                              onClick={() => openReviewDialog(campaign._id, id, "accepted")}
                            >
                              Accept
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              disabled={busy}
                              onClick={() => openReviewDialog(campaign._id, id, "rejected")}
                            >
                              Decline
                            </Button>
                            {busy && <CircularProgress size={22} />}
                          </Box>
                        )}
                      </Box>
                      <Chip
                        size="small"
                        label={status}
                        color={
                          status === "accepted"
                            ? "success"
                            : status === "rejected"
                              ? "error"
                              : "warning"
                        }
                      />
                    </Box>
                  </Paper>
                );
              })}
            </Box>
          </Paper>
        ));
      })()}

      <Dialog
        open={reviewDialog.open}
        onClose={() =>
          !busyId &&
          setReviewDialog({
            open: false,
            campaignId: null,
            applicationId: null,
            status: null,
            message: "",
          })
        }
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {reviewDialog.status === "accepted" ? "Accept application" : "Decline application"}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Optional message to the creator (shown in their notification).
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={4}
            label="Message (optional)"
            value={reviewDialog.message}
            onChange={(e) => setReviewDialog((d) => ({ ...d, message: e.target.value }))}
            placeholder="Feedback or a short note…"
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() =>
              setReviewDialog({
                open: false,
                campaignId: null,
                applicationId: null,
                status: null,
                message: "",
              })
            }
            disabled={!!busyId}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color={reviewDialog.status === "accepted" ? "success" : "error"}
            disabled={
              !!busyId || !reviewDialog.applicationId || !reviewDialog.campaignId || !reviewDialog.status
            }
            onClick={() =>
              review(
                reviewDialog.campaignId,
                reviewDialog.applicationId,
                reviewDialog.status,
                reviewDialog.message
              )
            }
          >
            {busyId ? "Saving…" : reviewDialog.status === "accepted" ? "Accept" : "Decline"}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
