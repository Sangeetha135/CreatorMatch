import React, { useEffect, useState, useCallback } from "react";
import useAutoRefresh from "../hooks/useAutoRefresh";
import { useParams, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import api from "../services/api";
import {
  Container,
  Box,
  Typography,
  Grid,
  Button,
  Chip,
  LinearProgress,
  Paper,
  Avatar,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Snackbar,
  Alert,
  Stack,
} from "@mui/material";
import {
  InfoOutlined as InfoOutlinedIcon,
  Campaign as CampaignIcon,
  AttachMoney as AttachMoneyIcon,
  Send as SendIcon,
} from "@mui/icons-material";
import { format } from "date-fns";
import { formatINR } from "../utils/currency";
import { apiAssetUrl } from "../utils/apiAssetUrl";
import ContractPreviewModal from "../components/ContractPreviewModal";
import { fetchCampaignContractPreview } from "../services/contractPreviewService";
import { isCampaignOpenForApplications } from "../utils/campaignApplicationEligibility";

const CampaignDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);

  const [campaign, setCampaign] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Payment-related states
  const [showPayment, setShowPayment] = useState(false);
  const [qrUrl, setQrUrl] = useState("");
  const [timer, setTimer] = useState(180);
  const [timerActive, setTimerActive] = useState(false);
  const [receiptFile, setReceiptFile] = useState(null);
  const [uploadStatus, setUploadStatus] = useState("");
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyNote, setApplyNote] = useState("");
  const [applySnackbar, setApplySnackbar] = useState({ open: false, message: "", severity: "success" });
  const [reviewBusy, setReviewBusy] = useState(null);
  const [reviewDialog, setReviewDialog] = useState({
    open: false,
    applicationId: null,
    status: null,
    message: "",
  });
  const [signContractName, setSignContractName] = useState("");
  const [signBusy, setSignBusy] = useState(false);
  const [contractPreviewOpen, setContractPreviewOpen] = useState(false);
  const [contractPreviewUrl, setContractPreviewUrl] = useState(null);
  const [contractPreviewLoading, setContractPreviewLoading] = useState(false);

  const fetchCampaign = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      const response = await api.get(`/api/campaigns/${id}`);
      if (!response.data) throw new Error("Campaign not found or no data returned");
      setCampaign(response.data);
      setError(null);
    } catch (err) {
      console.error("Error fetching campaign:", err);
      setError(err.response?.data?.message || "Failed to fetch campaign details");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) {
      setError("Campaign ID is missing or invalid");
      setLoading(false);
      return;
    }
    fetchCampaign();
  }, [id, fetchCampaign]);

  useAutoRefresh(fetchCampaign);

  useEffect(() => {
    let interval;
    if (timerActive && timer > 0) {
      interval = setInterval(() => setTimer((t) => t - 1), 1000);
    } else if (timer === 0) {
      setTimerActive(false);
    }
    return () => clearInterval(interval);
  }, [timerActive, timer]);

  const formatDate = (dateString) => {
    if (!dateString) return "Not set";
    try {
      return format(new Date(dateString), "MMMM d, yyyy");
    } catch (error) {
      return "Invalid date";
    }
  };

  const handleStartPayment = async () => {
    const creator = campaign.applications?.find(
      (app) => app.status === "accepted"
    );
    if (!creator) return;
    const creatorId = creator.influencer?._id ?? creator.influencer;
    const amount = campaign.budget;
    setUploadStatus("");
    try {
      const res = await api.post("/api/campaigns/payment/generate-qr", {
        creatorId,
        amount,
        campaignId: campaign._id,
      });
      setQrUrl(res.data.qrDataUrl || "");
      setShowPayment(true);
      setTimer(180);
      setTimerActive(true);
    } catch (err) {
      setQrUrl("");
      setUploadStatus(
        err.response?.data?.message || "Could not start payment. Try again."
      );
    }
  };

  const handleReceiptChange = (e) => {
    setReceiptFile(e.target.files[0]);
  };

  const getMyApplication = () => {
    if (!campaign?.applications || !user?._id) return null;
    return campaign.applications.find(
      (a) =>
        (a.influencer?._id || a.influencer)?.toString?.() === user._id.toString()
    );
  };

  const canApplyAsInfluencer =
    user?.role === "influencer" &&
    isCampaignOpenForApplications(campaign) &&
    campaign?.endDate &&
    new Date(campaign.endDate) > new Date();

  const handleReviewApplication = async (applicationId, status, message = "") => {
    setReviewBusy(`${applicationId}-${status}`);
    try {
      await api.put(`/api/campaigns/${campaign._id}/applications/${applicationId}/review`, {
        status,
        message: typeof message === "string" ? message.trim() : "",
      });
      setReviewDialog({
        open: false,
        applicationId: null,
        status: null,
        message: "",
      });
      fetchCampaign();
    } catch (err) {
      setApplySnackbar({
        open: true,
        message: err.response?.data?.message || "Could not update application.",
        severity: "error",
      });
    } finally {
      setReviewBusy(null);
    }
  };

  const openReviewDialog = (applicationId, status) => {
    setReviewDialog({
      open: true,
      applicationId,
      status,
      message: "",
    });
  };

  const handleCloseContractPreview = () => {
    if (contractPreviewUrl) URL.revokeObjectURL(contractPreviewUrl);
    setContractPreviewUrl(null);
    setContractPreviewOpen(false);
  };

  const openCampaignContractPreview = async (query = {}) => {
    if (!campaign?._id) return;
    setContractPreviewLoading(true);
    try {
      const blob = await fetchCampaignContractPreview(campaign._id, query);
      if (contractPreviewUrl) URL.revokeObjectURL(contractPreviewUrl);
      const nextUrl = URL.createObjectURL(blob);
      setContractPreviewUrl(nextUrl);
      setContractPreviewOpen(true);
    } catch (err) {
      setApplySnackbar({
        open: true,
        message: err.response?.data?.message || err.message || "Could not load preview.",
        severity: "error",
      });
    } finally {
      setContractPreviewLoading(false);
    }
  };

  const handleSignApplicationContract = async () => {
    const name = signContractName.trim();
    if (name.length < 2) {
      setApplySnackbar({
        open: true,
        message: "Please enter your full legal name.",
        severity: "error",
      });
      return;
    }
    setSignBusy(true);
    try {
      await api.post(`/api/campaigns/${campaign._id}/sign-contract`, {
        signedName: name,
      });
      setSignContractName("");
      setApplySnackbar({
        open: true,
        message: "Contract signed. A PDF copy is stored on your agreement.",
        severity: "success",
      });
      fetchCampaign();
    } catch (err) {
      setApplySnackbar({
        open: true,
        message: err.response?.data?.message || "Could not sign contract.",
        severity: "error",
      });
    } finally {
      setSignBusy(false);
    }
  };

  const handleSubmitApplication = async () => {
    try {
      await api.post(`/api/campaigns/${campaign._id}/apply`, {
        optionalMessage: applyNote.trim(),
      });
      setApplyOpen(false);
      setApplyNote("");
      setApplySnackbar({
        open: true,
        message: "Application submitted successfully.",
        severity: "success",
      });
      fetchCampaign();
    } catch (err) {
      setApplySnackbar({
        open: true,
        message: err.response?.data?.message || "Could not apply.",
        severity: "error",
      });
    }
  };

  const handleUploadReceipt = async () => {
    if (!receiptFile) return;
    const creator = campaign.applications?.find(
      (app) => app.status === "accepted"
    );
    const influencerId = creator?.influencer?._id ?? creator?.influencer;
    if (!influencerId) {
      setUploadStatus("No accepted creator found.");
      return;
    }
    setUploadStatus("Uploading and verifying...");
    const formData = new FormData();
    formData.append("receipt", receiptFile);
    formData.append("campaignId", campaign._id);
    formData.append("influencerId", influencerId);
    formData.append("amount", campaign.budget ?? 0);
    try {
      const response = await api.post("/api/payments/upload-receipt", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const result = response.data?.verificationResult;
      if (result?.recommendation === "APPROVE") {
        setUploadStatus("Payment verified successfully.");
      } else {
        setUploadStatus("Escalated to admin for review. Influencer will be notified.");
      }
      setReceiptFile(null);
      fetchCampaign(); // refresh campaign data
    } catch (err) {
      setUploadStatus("Upload failed: " + (err.response?.data?.message || err.message));
    }
  };

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <LinearProgress />
        <Box sx={{ mt: 2, textAlign: "center" }}>
          <Typography>Loading campaign details...</Typography>
        </Box>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Box sx={{ textAlign: "center", py: 4 }}>
          <Typography variant="h6" color="error">
            {error}
          </Typography>
          <Button
            variant="contained"
            onClick={() => navigate("/campaigns")}
            sx={{ mt: 2 }}
          >
            Go Back to Campaigns
          </Button>
        </Box>
      </Container>
    );
  }

  if (!campaign) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Box sx={{ textAlign: "center", py: 4 }}>
          <Typography variant="h6" color="text.secondary">
            Campaign not found
          </Typography>
          <Button
            variant="contained"
            onClick={() => navigate("/campaigns")}
            sx={{ mt: 2 }}
          >
            Go Back to Campaigns
          </Button>
        </Box>
      </Container>
    );
  }

  const myApp = getMyApplication();
  const showApplyCta =
    canApplyAsInfluencer && (!myApp || myApp.status === "rejected");

  return (
    <Container
      maxWidth={false}
      sx={{
        py: 4,
        px: { xs: 2, sm: 3, md: 4 },
        width: "100%",
        maxWidth: "100%",
        boxSizing: "border-box",
      }}
    >
      <Box sx={{ mb: 4 }}>
        {(() => {
          const endDate = campaign.endDate ? new Date(campaign.endDate) : null;
          const rawStatus = endDate && new Date() > endDate ? "completed" : (campaign.status || "active");
          const statusLabel =
            rawStatus === "active" ? "Active" : rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1);
          const statusColor = rawStatus === "active" ? "success" : rawStatus === "completed" ? "default" : "default";
          const createdBy =
            campaign.brand?.name || campaign.brand?.companyName || "Unknown Brand";
          const myAppLabel = myApp?.status ? `Application: ${myApp.status}` : null;

          return (
            <Paper
              elevation={0}
              sx={{
                p: { xs: 2, sm: 2.5 },
                borderRadius: 3,
                border: "1px solid rgba(15,39,68,0.08)",
                background:
                  "linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(250,252,255,0.92) 100%)",
                boxShadow: "0 10px 30px rgba(15,39,68,0.08)",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 1.25 }}>
                {myAppLabel ? (
                  <Chip
                    size="small"
                    label={myAppLabel}
                    color={
                      myApp.status === "accepted"
                        ? "success"
                        : myApp.status === "rejected"
                          ? "error"
                          : "warning"
                    }
                    sx={{ fontWeight: 500 }}
                  />
                ) : null}
                <Chip size="small" label={statusLabel} color={statusColor} sx={{ fontWeight: 500 }} />
              </Box>

              <Grid container spacing={2} alignItems="center">
                <Grid item xs={12} md={7}>
                  <Typography
                    variant="h4"
                    component="h1"
                    sx={{ fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.1, mb: 0.75 }}
                  >
                    {campaign.title}
                  </Typography>
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {campaign.campaignType || "Campaign"}
                    {" · "}
                    Created by {createdBy}
                  </Typography>
                </Grid>

                <Grid item xs={12} md={5}>
                  <Box
                    sx={{
                      display: "flex",
                      gap: 1.25,
                      justifyContent: { xs: "flex-start", md: "flex-end" },
                      flexWrap: "wrap",
                    }}
                  >
                    {showApplyCta ? (
                      <Button
                        variant="contained"
                        color="primary"
                        onClick={() => setApplyOpen(true)}
                        sx={{
                          borderRadius: 999,
                          textTransform: "none",
                          px: 2.25,
                          boxShadow: "0 8px 20px rgba(37,99,235,0.22)",
                        }}
                      >
                        Apply for this campaign
                      </Button>
                    ) : null}
                    {user?.role === "influencer" && myApp?.status === "accepted" ? (
                      <Button
                        variant="contained"
                        startIcon={<SendIcon />}
                        onClick={() => navigate(`/campaigns/${campaign._id}/content`)}
                        sx={{ borderRadius: 999, textTransform: "none", px: 2.25, boxShadow: "0 8px 20px rgba(37,99,235,0.22)" }}
                      >
                        Submit Content
                      </Button>
                    ) : null}
                    {user?.role === "brand" && campaign.brand?._id === user?._id ? (
                      <>
                        <Button
                          variant="outlined"
                          onClick={() =>
                            navigate(`/review-applications?campaignId=${campaign._id}`, {
                              state: { campaignId: campaign._id },
                            })
                          }
                          sx={{
                            borderRadius: 999,
                            textTransform: "none",
                            px: 2.25,
                            bgcolor: "rgba(255,255,255,0.75)",
                          }}
                        >
                          Review applications
                        </Button>
                        <Button
                          variant="outlined"
                          onClick={() => openCampaignContractPreview({})}
                          disabled={contractPreviewLoading}
                          sx={{
                            borderRadius: 999,
                            textTransform: "none",
                            px: 2.25,
                            bgcolor: "rgba(255,255,255,0.75)",
                          }}
                        >
                          {contractPreviewLoading ? "Loading…" : "Preview agreement (PDF)"}
                        </Button>
                      </>
                    ) : null}
                  </Box>
                </Grid>
              </Grid>
            </Paper>
          );
        })()}

        {user?.role === "influencer" &&
          myApp?.status === "accepted" &&
          campaign.myContract &&
          !campaign.myContract.influencerSigned && (
            <Paper
              sx={{
                mt: 2,
                p: 2,
                border: "1px solid",
                borderColor: "warning.main",
                bgcolor: "rgba(255, 152, 0, 0.06)",
              }}
              variant="outlined"
            >
              <Typography variant="subtitle1" gutterBottom fontWeight={600}>
                Sign collaboration agreement
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Your application was accepted. Preview the agreement, then type your full legal name to sign. A PDF will
                be generated with campaign details, compensation (INR), ethical terms, and platform disclaimer.
              </Typography>
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", mb: 1 }}>
                <Button
                  variant="outlined"
                  size="small"
                  onClick={() => openCampaignContractPreview({})}
                  disabled={contractPreviewLoading}
                >
                  {contractPreviewLoading ? "Loading…" : "Preview agreement (PDF)"}
                </Button>
              </Box>
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
                <TextField
                  size="small"
                  label="Full legal name"
                  value={signContractName}
                  onChange={(e) => setSignContractName(e.target.value)}
                  sx={{ minWidth: 280 }}
                />
                <Button
                  variant="contained"
                  color="warning"
                  onClick={handleSignApplicationContract}
                  disabled={signBusy}
                >
                  {signBusy ? "Signing…" : "Sign contract"}
                </Button>
              </Box>
            </Paper>
          )}

        {user?.role === "influencer" && campaign.myContract?.pdfUrl && (
          <Box sx={{ mt: 2 }}>
            <Button
              component="a"
              href={apiAssetUrl(campaign.myContract.pdfUrl)}
              target="_blank"
              rel="noopener noreferrer"
              variant="outlined"
              color="primary"
            >
              View signed agreement (PDF)
            </Button>
          </Box>
        )}

        {user?.role === "brand" &&
          campaign.brand?._id === user?._id &&
          Array.isArray(campaign.campaignContracts) &&
          campaign.campaignContracts.length > 0 && (
            <Paper sx={{ mt: 2, p: 2 }} variant="outlined">
              <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                Collaboration agreements
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Signed PDFs for each creator on this campaign (opens in a new tab).
              </Typography>
              <Stack spacing={1.5}>
                {campaign.campaignContracts.map((row) => (
                  <Box
                    key={row._id}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 2,
                      flexWrap: "wrap",
                    }}
                  >
                    <Typography variant="body2">{row.influencerName}</Typography>
                    {row.pdfUrl ? (
                      <Button
                        component="a"
                        href={apiAssetUrl(row.pdfUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        size="small"
                        variant="contained"
                      >
                        View PDF
                      </Button>
                    ) : (
                      <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                        <Chip size="small" label="Awaiting signatures" variant="outlined" />
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() =>
                            openCampaignContractPreview({
                              influencerId: row.influencerId,
                            })
                          }
                          disabled={contractPreviewLoading}
                        >
                          Preview
                        </Button>
                      </Box>
                    )}
                  </Box>
                ))}
              </Stack>
            </Paper>
          )}
      </Box>

      {/* Applications row (horizontal) */}
      {user?.role === "brand" &&
        campaign.brand?._id === user?._id &&
        Array.isArray(campaign.applications) &&
        campaign.applications.length > 0 && (
          <Paper sx={{ p: 3, borderRadius: 3, mb: 2 }}>
            <Typography variant="h6" gutterBottom>
              Creator Applications
            </Typography>
            <Box
              sx={{
                display: "flex",
                gap: 2,
                overflowX: "auto",
                pb: 0.5,
                scrollSnapType: "x mandatory",
              }}
            >
              {campaign.applications.map((app) => {
                const inf = app.influencer;
                const name = inf?.name || "Creator";
                const pic =
                  inf?.profilePicture ||
                  inf?.profilePictureUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}`;
                return (
                  <Paper
                    key={app._id || `${app.influencer}-${app.appliedAt}`}
                    variant="outlined"
                    sx={{
                      p: 2,
                      borderRadius: 3,
                      minWidth: 320,
                      maxWidth: 360,
                      scrollSnapAlign: "start",
                      flex: "0 0 auto",
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2 }}>
                      <Avatar src={pic} alt={name} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }} noWrap>
                          {name}
                        </Typography>
                        <Chip
                          size="small"
                          label={app.status}
                          sx={{ mt: 0.5, mb: app.optionalMessage ? 1 : 0 }}
                          color={
                            app.status === "accepted"
                              ? "success"
                              : app.status === "rejected"
                                ? "error"
                                : "default"
                          }
                        />
                        {app.optionalMessage ? (
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ whiteSpace: "pre-wrap" }}
                          >
                            {app.optionalMessage}
                          </Typography>
                        ) : null}
                        {app.status === "pending" && app._id && (
                          <Box sx={{ mt: 1.5, display: "flex", gap: 1, flexWrap: "wrap" }}>
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              disabled={!!reviewBusy}
                              onClick={() => openReviewDialog(app._id, "accepted")}
                            >
                              Accept
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              disabled={!!reviewBusy}
                              onClick={() => openReviewDialog(app._id, "rejected")}
                            >
                              Decline
                            </Button>
                          </Box>
                        )}
                      </Box>
                    </Box>
                  </Paper>
                );
              })}
            </Box>
          </Paper>
        )}

      <Grid container spacing={2} alignItems="stretch" sx={{ width: "100%", minWidth: 0 }}>
        <Grid item xs={12} md={9} sx={{ display: "flex", minWidth: 0 }}>
          <Paper sx={{ p: 3, borderRadius: 3, width: "100%" }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.25 }}>
              <Box
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: 2,
                  bgcolor: "rgba(37,99,235,0.10)",
                  display: "grid",
                  placeItems: "center",
                  color: "primary.main",
                }}
              >
                <InfoOutlinedIcon fontSize="small" />
              </Box>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                Campaign Overview
              </Typography>
            </Box>

            <Typography variant="body2" sx={{ color: "text.secondary", mb: 2, whiteSpace: "pre-wrap" }}>
              {campaign.description?.trim() ? campaign.description : "No description provided."}
            </Typography>

            <Grid container spacing={2}>
              <Grid item xs={12} md={6} sx={{ pr: { md: 2 }, borderRight: { md: "1px solid" }, borderColor: { md: "divider" } }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1 }}>
                  Campaign Goals
                </Typography>
                <Box sx={{ mb: 2, display: "flex", flexWrap: "wrap", gap: 1 }}>
                  {(campaign.campaignGoals || []).map((goal, index) => (
                    <Chip key={`${goal}-${index}`} label={goal} size="small" />
                  ))}
                  {!campaign.campaignGoals?.length ? (
                    <Typography variant="body2" color="text.secondary">
                      Not specified
                    </Typography>
                  ) : null}
                </Box>

                <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1 }}>
                  Platforms
                </Typography>
                <Box sx={{ mb: 2, display: "flex", flexWrap: "wrap", gap: 1 }}>
                  {(campaign.platforms || []).map((platform, index) => (
                    <Chip key={`${platform}-${index}`} label={platform} size="small" />
                  ))}
                  {!campaign.platforms?.length ? (
                    <Typography variant="body2" color="text.secondary">
                      Not specified
                    </Typography>
                  ) : null}
                </Box>

                <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1 }}>
                  Deliverables
                </Typography>
                {campaign.numberOfDeliverables != null ? (
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                    {campaign.numberOfDeliverables} deliverable{campaign.numberOfDeliverables === 1 ? "" : "s"} required
                  </Typography>
                ) : null}
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                  {(campaign.deliverables || []).map((deliverable, index) => (
                    <Chip key={`${deliverable}-${index}`} label={deliverable} size="small" />
                  ))}
                  {!campaign.deliverables?.length ? (
                    <Typography variant="body2" color="text.secondary">
                      Not specified
                    </Typography>
                  ) : null}
                </Box>
              </Grid>

              <Grid item xs={12} md={6} sx={{ pl: { md: 2 } }}>
                {campaign.contentGuidelines && (
                  <>
                    {(() => {
                      const raw = campaign.contentGuidelines.dosAndDonts;
                      const items = Array.isArray(raw)
                        ? raw
                        : typeof raw === "string" && raw.trim()
                          ? raw
                            .split(/[\n,]+/)
                            .map((s) => s.trim())
                            .filter(Boolean)
                          : [];

                      if (!items.length) return null;

                      const dont = [];
                      const doList = [];
                      items.forEach((txt) => {
                        const t = String(txt || "").trim();
                        const lower = t.toLowerCase();
                        const looksLikeDont =
                          lower.startsWith("don't") ||
                          lower.startsWith("dont") ||
                          lower.startsWith("do not") ||
                          lower.startsWith("avoid") ||
                          lower.includes(" not ");
                        (looksLikeDont ? dont : doList).push(t);
                      });

                      const pick = (arr) => arr.slice(0, 4);
                      const doPick = pick(doList);
                      const dontPick = pick(dont);

                      return (
                        <Paper
                          variant="outlined"
                          sx={{
                            p: 2,
                            borderRadius: 2,
                            mb: 2,
                            background:
                              "linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(246,249,255,0.95) 100%)",
                          }}
                        >
                          <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1 }}>
                            Guidelines
                          </Typography>
                          <Grid container spacing={1.5}>
                            <Grid item xs={12} sm={6}>
                              <Paper
                                elevation={0}
                                sx={{
                                  p: 1.5,
                                  borderRadius: 2,
                                  border: "1px solid rgba(34,197,94,0.18)",
                                  bgcolor: "rgba(34,197,94,0.06)",
                                }}
                              >
                                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.75, color: "#166534" }}>
                                  Do
                                </Typography>
                                <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
                                  {doPick.length ? (
                                    doPick.map((t, idx) => (
                                      <Chip
                                        key={`${t}-${idx}`}
                                        size="small"
                                        label={t}
                                        sx={{ justifyContent: "flex-start", maxWidth: "100%" }}
                                      />
                                    ))
                                  ) : (
                                    <Typography variant="body2" color="text.secondary">
                                      Follow brand guidelines
                                    </Typography>
                                  )}
                                </Box>
                              </Paper>
                            </Grid>
                            <Grid item xs={12} sm={6}>
                              <Paper
                                elevation={0}
                                sx={{
                                  p: 1.5,
                                  borderRadius: 2,
                                  border: "1px solid rgba(239,68,68,0.18)",
                                  bgcolor: "rgba(239,68,68,0.05)",
                                }}
                              >
                                <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.75, color: "#991b1b" }}>
                                  Don&apos;t
                                </Typography>
                                <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
                                  {dontPick.length ? (
                                    dontPick.map((t, idx) => (
                                      <Chip
                                        key={`${t}-${idx}`}
                                        size="small"
                                        label={t}
                                        variant="outlined"
                                        sx={{ justifyContent: "flex-start", maxWidth: "100%" }}
                                      />
                                    ))
                                  ) : (
                                    <Typography variant="body2" color="text.secondary">
                                      Avoid inappropriate content
                                    </Typography>
                                  )}
                                </Box>
                              </Paper>
                            </Grid>
                          </Grid>
                        </Paper>
                      );
                    })()}

                    {campaign.contentGuidelines.hashtagsAndMentions?.length > 0 && (
                      <Box sx={{ mb: 2 }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1 }}>
                          Hashtags &amp; Mentions
                        </Typography>
                        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                          {campaign.contentGuidelines.hashtagsAndMentions.slice(0, 10).map((tag, index) => (
                            <Chip key={`${tag}-${index}`} label={tag} size="small" variant="outlined" />
                          ))}
                        </Box>
                      </Box>
                    )}

                    {campaign.contentGuidelines.references?.length > 0 && (
                      <Box sx={{ mb: 0 }}>
                        <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1 }}>
                          Reference Links
                        </Typography>
                        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                          {campaign.contentGuidelines.references.slice(0, 6).map((ref, index) => (
                            <Typography key={`${ref}-${index}`} component="li" variant="body2" sx={{ mb: 0.5 }}>
                              <a
                                href={ref.startsWith("http") ? ref : `https://${ref}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {ref}
                              </a>
                            </Typography>
                          ))}
                        </Box>
                      </Box>
                    )}
                  </>
                )}
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        <Grid item xs={12} md={3} sx={{ display: "flex", minWidth: 0 }}>
          <Paper
            id="campaign-details-card"
            sx={{ p: 3, borderRadius: 3, width: "100%", display: "flex", flexDirection: "column" }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.25 }}>
              <Box
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: 2,
                  bgcolor: "rgba(15,39,68,0.06)",
                  display: "grid",
                  placeItems: "center",
                  color: "text.secondary",
                }}
              >
                <CampaignIcon fontSize="small" />
              </Box>
              <Typography variant="h6" sx={{ fontWeight: 800 }}>
                Campaign Details
              </Typography>
            </Box>

            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, mb: 2 }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Box
                  sx={{
                    width: 32,
                    height: 32,
                    borderRadius: 2,
                    bgcolor: "rgba(34,197,94,0.10)",
                    display: "grid",
                    placeItems: "center",
                    color: "#16a34a",
                  }}
                >
                  <AttachMoneyIcon fontSize="small" />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Budget
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {formatINR(campaign.budget)}
                  </Typography>
                </Box>
              </Box>
            </Paper>

            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1 }}>
                Timeline
              </Typography>
              <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {formatDate(campaign.startDate)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Start Date
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.2 }}>
                  →
                </Typography>
                <Box sx={{ minWidth: 0, textAlign: "right" }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {formatDate(campaign.endDate)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    End Date
                  </Typography>
                </Box>
              </Box>
            </Paper>

            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
              <Typography variant="caption" color="text.secondary" display="block">
                Content Submission Deadline
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 800 }}>
                {formatDate(campaign.contentSubmissionDeadline)}
              </Typography>
            </Paper>

            {user?.role === "brand" && campaign.brand?._id === user?._id && (
              <Button
                variant="outlined"
                fullWidth
                onClick={() => navigate(`/campaigns/${campaign._id}/suggestions`)}
                sx={{ mt: 2, borderRadius: 2, textTransform: "none" }}
              >
                Find Influencers
              </Button>
            )}
          </Paper>
        </Grid>
      </Grid>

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

      <Dialog
        open={reviewDialog.open}
        onClose={() =>
          !reviewBusy &&
          setReviewDialog({ open: false, applicationId: null, status: null, message: "" })
        }
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {reviewDialog.status === "accepted" ? "Accept application" : "Decline application"}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Optional message to the creator (shown in their notification and on this campaign page).
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={4}
            label="Message (optional)"
            value={reviewDialog.message}
            onChange={(e) => setReviewDialog((d) => ({ ...d, message: e.target.value }))}
            placeholder="Feedback, next steps, or a short note…"
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() =>
              setReviewDialog({ open: false, applicationId: null, status: null, message: "" })
            }
            disabled={!!reviewBusy}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color={reviewDialog.status === "accepted" ? "success" : "error"}
            disabled={!!reviewBusy || !reviewDialog.applicationId || !reviewDialog.status}
            onClick={() =>
              handleReviewApplication(reviewDialog.applicationId, reviewDialog.status, reviewDialog.message)
            }
          >
            {reviewBusy ? "Saving…" : reviewDialog.status === "accepted" ? "Accept" : "Decline"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={applySnackbar.open}
        autoHideDuration={6000}
        onClose={() => setApplySnackbar((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity={applySnackbar.severity}
          onClose={() => setApplySnackbar((s) => ({ ...s, open: false }))}
        >
          {applySnackbar.message}
        </Alert>
      </Snackbar>


      <ContractPreviewModal
        open={contractPreviewOpen}
        onClose={handleCloseContractPreview}
        pdfBlobUrl={contractPreviewUrl}
        title="Collaboration agreement — preview"
      />
    </Container>
  );
};

export default CampaignDetail;
