import React, { useState, useEffect } from "react";
import { formatINR } from "../utils/currency";
import {
  Modal,
  Box,
  Avatar,
  Typography,
  Button,
  Paper,
  IconButton,
  Grid,
  Divider,
  Chip,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Stack,
  TextField,
} from "@mui/material";
import {
  Close as CloseIcon,
  Edit as EditIcon,
  CheckCircle,
  PendingActions,
  Block,
  Campaign as CampaignIcon,
  Group as GroupIcon,
  Assessment as AssessmentIcon,
  Done as DoneIcon,
  Add as AddIcon,
  Send as SendIcon,
  Upload as UploadIcon,
  Star as StarIcon,
  RadioButtonUnchecked as PendingIcon,
  PlayCircleOutline as ActiveIcon,
  Payment as PaymentIcon,
} from "@mui/icons-material";
import { format } from "date-fns";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { updateCampaignProgress } from "../slices/campaignSlice";
import { initiatePayment } from "../features/campaigns/campaignSlice";
import api from "../services/api";
import { getUniqueCreatorPipelineStats } from "../utils/campaignPipelineStats";

/** DB stores hashtags/references as arrays; older UI used string keys — normalize for display */
function getContentGuidelinesDisplay(campaign) {
  const cg = campaign?.contentGuidelines || {};
  const rawTags = cg.hashtagsAndMentions ?? cg.hashtagsMentions;
  const rawRefs = cg.references ?? cg.referenceLinks;
  const dos = cg.dosAndDonts;

  let hashtagsText = "Not specified";
  if (Array.isArray(rawTags) && rawTags.length) {
    hashtagsText = rawTags.join(", ");
  } else if (typeof rawTags === "string" && rawTags.trim()) {
    hashtagsText = rawTags.trim();
  }

  let dosText = "Not specified";
  if (Array.isArray(dos) && dos.length) {
    dosText = dos.join("\n");
  } else if (typeof dos === "string" && dos.trim()) {
    dosText = dos.trim();
  }

  let refList = [];
  if (Array.isArray(rawRefs)) {
    refList = rawRefs
      .map(String)
      .map((s) => s.trim())
      .filter(Boolean);
  } else if (typeof rawRefs === "string" && rawRefs.trim()) {
    refList = rawRefs
      .split(/[\n\r]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  return { hashtagsText, dosText, refList };
}

const style = {
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  width: "92%",
  maxWidth: 720,
  maxHeight: "90vh",
  bgcolor: "background.paper",
  borderRadius: 3,
  boxShadow: 24,
  p: { xs: 2.5, sm: 3.5 },
  overflow: "auto",
};

const CampaignDetailsModal = ({
  open,
  onClose,
  campaign,
  onEdit,
  onApplicationSuccess,
}) => {
  // Ensure campaign is properly initialized with default values
  const campaignData = campaign || {
    userInvitation: null,
    userApplication: null,
    // Add other default properties as needed
  };

  // Use optional chaining to safely access properties
  const invitationStatus = campaignData?.userInvitation?.status;

  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const isInfluencer = user?.role === "influencer";
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [confirmationAction, setConfirmationAction] = useState(null);
  const { payment } = useSelector((state) => state.campaigns);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyNote, setApplyNote] = useState("");
  const [applySubmitting, setApplySubmitting] = useState(false);
  const [applyError, setApplyError] = useState("");

  const formatDate = (dateString) => {
    if (!dateString) return "Not set";
    try {
      return format(new Date(dateString), "MMM d, yyyy");
    } catch (error) {
      return "Invalid date";
    }
  };

  const getCurrentStep = () => {
    if (campaign?.progress?.completion?.status === "completed")
      return "completion";
    if (campaign?.progress?.payment?.status === "completed") return "payment";
    if (campaign?.progress?.payment?.status === "active") return "payment";
    if (
      campaign?.progress?.content?.status === "completed" ||
      campaign?.progress?.content?.status === "active"
    )
      return "content";
    if (
      campaign?.progress?.invitations?.status === "completed" ||
      campaign?.progress?.invitations?.status === "active"
    )
      return "invitations";
    return "creation";
  };

  const handleNextStep = async () => {
    const currentStep = getCurrentStep();

    try {
      await dispatch(
        updateCampaignProgress({
          campaignId: campaign._id,
          currentStep,
          completed: true,
        }),
      ).unwrap();
    } catch (error) {
      console.error("Error updating campaign progress:", error);
      // You might want to show an error message to the user here
    }
  };

  const handleStepAction = async (action) => {
    switch (action) {
      case "invite":
        await updateCampaignProgress("invitations", false);
        navigate(`/campaigns/${campaign?._id}/suggestions`);
        break;
      case "review":
        navigate(`/review-applications?campaignId=${campaign?._id}`, {
          state: { campaignId: campaign?._id },
        });
        break;
      case "content":
        await updateCampaignProgress("content", false);
        navigate(`/campaigns/${campaign?._id}/content`);
        break;
      case "complete":
        setConfirmationAction("complete");
        setConfirmationOpen(true);
        break;
      default:
        break;
    }
  };

  const handleConfirmation = async () => {
    try {
      if (confirmationAction === "complete") {
        await dispatch(
          updateCampaignProgress({
            campaignId: campaign._id,
            currentStep: "completion",
            completed: true,
          }),
        ).unwrap();
      }
      setConfirmationOpen(false);
    } catch (error) {
      console.error("Error completing campaign:", error);
      // You might want to show an error message to the user here
    }
  };

  const handlePayInfluencer = () => {
    const influencerId =
      campaign.userInvitation?.influencer || campaign.userInvitation?._id;
    const amount = campaign.userInvitation?.compensation || campaign.budget;
    dispatch(
      initiatePayment({ campaignId: campaign._id, influencerId, amount }),
    );
    setShowPaymentModal(true);
  };

  useEffect(() => {
    const influencerId =
      campaignData.userInvitation?.influencer ||
      campaignData.userInvitation?._id;
    if (showPaymentModal && payment.order && payment.keyId) {
      const options = {
        key: payment.keyId,
        amount: payment.order.amount,
        currency: payment.order.currency,
        name: "Creator Match",
        description: "Payment for campaign",
        order_id: payment.order.id,
        handler: function (response) {
          setPaymentSuccess(true);
          setShowPaymentModal(false);
        },
        prefill: {
          name: user?.name,
          email: user?.email,
        },
        notes: {
          campaignId: campaign._id,
          influencerId: influencerId,
        },
        theme: { color: "#3399cc" },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    }
    // eslint-disable-next-line
  }, [showPaymentModal, payment.order, payment.keyId]);

  const getStepStatus = (step) => {
    if (!campaign?.progress) {
      // Set default status for new campaigns
      if (step === "creation") return "completed";
      if (step === "invitations") return "active";
      return "pending";
    }

    const status = campaign.progress[step]?.status;

    // Ensure invitations stage is active by default after creation
    if (
      step === "invitations" &&
      !status &&
      campaign.progress?.creation?.status === "completed"
    ) {
      return "active";
    }

    return status || "pending";
  };

  const steps = [
    {
      label: "Campaign Creation",
      description: "Initial campaign setup with basic details and requirements",
      status: getStepStatus("creation"),
      icon: <CampaignIcon />,
      date: formatDate(campaign?.createdAt),
      actions: [],
    },
    {
      label: "Influencer Invitations",
      description: "Find and invite suitable content creators",
      status: getStepStatus("invitations"),
      icon: <GroupIcon />,
      stats: getUniqueCreatorPipelineStats(campaign),
      actions: [
        {
          label: "Find Creators",
          icon: <AddIcon />,
          onClick: () => handleStepAction("invite"),
          disabled: getStepStatus("completion") === "completed",
        },
        {
          label: "Review Applications",
          icon: <AssessmentIcon />,
          onClick: () => handleStepAction("review"),
          disabled: getStepStatus("completion") === "completed",
        },
      ],
    },
    {
      label: "Content Creation",
      description: "Influencers create and submit content",
      status: getStepStatus("content"),
      icon: <AssessmentIcon />,
      deadline: campaign?.contentSubmissionDeadline,
      actions: [
        {
          label: "Manage Content",
          icon: <AssessmentIcon />,
          onClick: () => handleStepAction("content"),
          disabled: getStepStatus("completion") === "completed",
        },
      ],
    },
    {
      label: "Payment",
      description: "Process payment to influencers",
      status: getStepStatus("payment"),
      icon: <PaymentIcon />,
      actions: [
        {
          label: "Process Payments",
          icon: <PaymentIcon />,
          onClick: () => navigate(`/campaigns/${campaign?._id}/payment`),
          disabled: getStepStatus("payment") !== "active",
        },
      ],
    },
    {
      label: "Campaign Completion",
      description: "Review content and campaign results",
      status: getStepStatus("completion"),
      icon: <DoneIcon />,
      actions: [
        {
          label: "Complete Campaign",
          icon: <StarIcon />,
          onClick: () => handleStepAction("complete"),
          disabled:
            getStepStatus("completion") === "completed" ||
            getStepStatus("content") !== "completed",
        },
      ],
    },
  ];

  const completedStepsCount = steps.filter(
    (s) => s.status === "completed",
  ).length;
  const progressPct = steps.length
    ? Math.min(100, Math.round((completedStepsCount / steps.length) * 100))
    : 0;

  const statusChipLabel = (status) => {
    if (status === "completed") return "Completed";
    if (status === "active") return "Active";
    return "Upcoming";
  };

  const statusChipColor = (status) => {
    if (status === "completed") return "success";
    if (status === "active") return "primary";
    return "default";
  };

  const renderStepContent = (step, index) => {
    const content = (() => {
      switch (index) {
        case 0:
          return (
            <Box>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Created on {step.date}
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2">Campaign Type</Typography>
                  <Typography>
                    {campaign?.campaignType || "Not specified"}
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="subtitle2">Budget</Typography>
                  <Typography>{formatINR(campaign?.budget || 0)}</Typography>
                </Grid>
              </Grid>
            </Box>
          );
        case 1:
          return (
            <Box>
              <Grid container spacing={2}>
                <Grid item xs={3}>
                  <Box sx={{ textAlign: "center" }}>
                    <Typography variant="h6">{step.stats.total}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Total
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      display="block"
                    >
                      Unique creators (invited or applied)
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={3}>
                  <Box sx={{ textAlign: "center" }}>
                    <Typography variant="h6" color="success.main">
                      {step.stats.accepted}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Accepted
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={3}>
                  <Box sx={{ textAlign: "center" }}>
                    <Typography variant="h6" color="warning.main">
                      {step.stats.pending}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Pending
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={3}>
                  <Box sx={{ textAlign: "center" }}>
                    <Typography variant="h6" color="error.main">
                      {step.stats.rejected}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Rejected
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </Box>
          );
        case 2:
          return (
            <Box>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Submission Deadline: {formatDate(step.deadline)}
              </Typography>
            </Box>
          );
        case 3:
          return (
            <Box>
              <Typography variant="body2" color="text.secondary">
                Payment is being processed.
              </Typography>
            </Box>
          );
        case 4:
          return (
            <Box>
              <Typography variant="body2" color="text.secondary">
                {campaign?.progressStatus === "completed"
                  ? "Campaign has been completed successfully."
                  : "Campaign will be marked as completed once all content is submitted and approved."}
              </Typography>
            </Box>
          );
        default:
          return null;
      }
    })();

    return (
      <Box>
        {content}
        {step.actions && (
          <Box
            sx={{
              mt: 2,
              display: "flex",
              gap: 1,
              justifyContent: "flex-end",
              flexWrap: "wrap",
            }}
          >
            {step.actions.map((action, actionIndex) => (
              <Button
                key={actionIndex}
                variant="contained"
                startIcon={action.icon}
                onClick={action.onClick}
                disabled={action.disabled}
                size="small"
              >
                {action.label}
              </Button>
            ))}
          </Box>
        )}
      </Box>
    );
  };

  const getMyApplication = () => {
    if (!campaign?.applications || !user?._id) return null;
    return campaign.applications.find(
      (a) =>
        (a.influencer?._id || a.influencer)?.toString?.() ===
        user._id.toString(),
    );
  };

  const canApplyAsInfluencer =
    isInfluencer &&
    campaign?.status === "active" &&
    campaign?.endDate &&
    new Date(campaign.endDate) > new Date();

  const handleSubmitApplication = async () => {
    setApplyError("");
    setApplySubmitting(true);
    try {
      await api.post(`/api/campaigns/${campaign._id}/apply`, {
        optionalMessage: applyNote.trim(),
      });
      setApplyOpen(false);
      setApplyNote("");
      onApplicationSuccess?.();
    } catch (e) {
      setApplyError(
        e.response?.data?.message || "Could not submit application",
      );
    } finally {
      setApplySubmitting(false);
    }
  };

  const guid = getContentGuidelinesDisplay(campaign);
  const myApp = getMyApplication();

  const renderInfluencerView = () => (
    <Box sx={{ mt: 2 }}>
      <Grid container spacing={3}>
        {/* Campaign Overview */}
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Campaign Overview
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">
                  Brand
                </Typography>
                <Typography gutterBottom>
                  {campaign?.brand?.name || campaign?.brand?.companyName}
                </Typography>

                <Typography variant="subtitle2" color="text.secondary">
                  Campaign Type
                </Typography>
                <Typography gutterBottom>{campaign?.campaignType}</Typography>

                <Typography variant="subtitle2" color="text.secondary">
                  Budget
                </Typography>
                <Typography gutterBottom>
                  {formatINR(campaign?.budget)}
                  {campaign?.userInvitation && (
                    <Chip
                      label={`Your compensation: ${formatINR(campaign.userInvitation.compensation)}`}
                      color="success"
                      size="small"
                      sx={{ ml: 1 }}
                    />
                  )}
                </Typography>
              </Grid>
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">
                  Timeline
                </Typography>
                <Typography gutterBottom>
                  Start: {formatDate(campaign?.startDate)}
                  <br />
                  End: {formatDate(campaign?.endDate)}
                </Typography>

                <Typography variant="subtitle2" color="text.secondary">
                  Content Submission Deadline
                </Typography>
                <Typography gutterBottom>
                  {formatDate(campaign?.contentSubmissionDeadline)}
                </Typography>

                <Typography variant="subtitle2" color="text.secondary">
                  Status
                </Typography>
                <Chip
                  label={(() => {
                    const endDate = campaign?.endDate
                      ? new Date(campaign.endDate)
                      : null;
                    const s =
                      endDate && new Date() > endDate
                        ? "completed"
                        : campaign?.status || "active";
                    return s.charAt(0).toUpperCase() + s.slice(1);
                  })()}
                  color={
                    campaign?.endDate && new Date() > new Date(campaign.endDate)
                      ? "default"
                      : campaign?.status === "active"
                        ? "success"
                        : "default"
                  }
                />
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Deliverables and Requirements */}
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Deliverables & Requirements
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">
                  Platforms
                </Typography>
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
                  {campaign?.platforms?.map((platform, index) => (
                    <Chip key={index} label={platform} />
                  ))}
                </Box>

                <Typography variant="subtitle2" color="text.secondary">
                  Deliverables
                </Typography>
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
                  {campaign?.deliverables?.map((deliverable, index) => (
                    <Chip key={index} label={deliverable} />
                  ))}
                </Box>

                <Typography variant="subtitle2" color="text.secondary">
                  Number of Deliverables
                </Typography>
                <Typography gutterBottom>
                  {campaign?.numberOfDeliverables}
                </Typography>
              </Grid>
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">
                  Campaign Goals
                </Typography>
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
                  {campaign?.campaignGoals?.map((goal, index) => (
                    <Chip key={index} label={goal} />
                  ))}
                </Box>

                <Typography variant="subtitle2" color="text.secondary">
                  KPIs
                </Typography>
                <Typography gutterBottom>
                  {campaign?.kpis || "Not specified"}
                </Typography>
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Content Guidelines */}
        <Grid item xs={12}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Content Guidelines
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">
                  Hashtags & Mentions
                </Typography>
                <Typography gutterBottom sx={{ whiteSpace: "pre-wrap" }}>
                  {guid.hashtagsText}
                </Typography>

                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                  sx={{ mt: 2 }}
                >
                  Dos and Don&apos;ts
                </Typography>
                <Typography gutterBottom sx={{ whiteSpace: "pre-wrap" }}>
                  {guid.dosText}
                </Typography>
              </Grid>
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" color="text.secondary">
                  Reference Links
                </Typography>
                {guid.refList.length > 0 ? (
                  <Box component="ul" sx={{ mt: 0 }}>
                    {guid.refList.map((link, index) => (
                      <li key={index}>
                        <a
                          href={
                            link.startsWith("http") ? link : `https://${link}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {link}
                        </a>
                      </li>
                    ))}
                  </Box>
                ) : (
                  <Typography>No reference links provided</Typography>
                )}
              </Grid>
            </Grid>
          </Paper>
        </Grid>

        {/* Campaign Assets */}
        {campaign?.campaignAssets && (
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                Campaign Assets
              </Typography>
              <Button
                variant="outlined"
                href={campaign.campaignAssets}
                target="_blank"
                rel="noopener noreferrer"
              >
                Download Campaign Assets
              </Button>
            </Paper>
          </Grid>
        )}
        {/* Accepted Influencers */}
        {user?.role === "brand" && campaign?.applications && (
          <Grid item xs={12}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                Accepted Influencers
              </Typography>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                {campaign.applications
                  .filter((app) => app.status === "accepted")
                  .map((app, index) => (
                    <Box
                      key={index}
                      sx={{
                        display: "flex",
                        alignItems: "center",
                        gap: 2,
                        p: 1,
                        border: "1px solid #e0e0e0",
                        borderRadius: 1,
                      }}
                    >
                      <Avatar
                        src={app.influencer?.profilePictureUrl}
                        sx={{ width: 32, height: 32 }}
                      >
                        {app.influencer?.name?.[0]?.toUpperCase()}
                      </Avatar>
                      <Box sx={{ flex: 1 }}>
                        <Typography
                          variant="subtitle2"
                          sx={{ fontWeight: "bold" }}
                        >
                          {app.influencer?.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {app.influencer?.email}
                        </Typography>
                        {app.influencer?.upiId && (
                          <Typography
                            variant="caption"
                            color="primary.main"
                            sx={{ fontWeight: "bold", display: "block" }}
                          >
                            UPI: {app.influencer.upiId}
                          </Typography>
                        )}
                      </Box>
                    </Box>
                  ))}
              </Box>
            </Paper>
          </Grid>
        )}

        {/* Payment button for brand */}
        {user?.role === "brand" &&
          campaign?.progress?.content?.status === "completed" &&
          campaign?.progress?.payment?.status === "pending" && (
            <Button
              variant="contained"
              color="primary"
              onClick={handlePayInfluencer}
              sx={{ mt: 2 }}
            >
              Pay Influencer
            </Button>
          )}
        {/* Payment success message */}
        {paymentSuccess && (
          <Alert severity="success" sx={{ mt: 2 }}>
            Payment successful! The influencer will be notified.
          </Alert>
        )}

        {canApplyAsInfluencer && (
          <Grid item xs={12}>
            <Paper sx={{ p: 2, bgcolor: "action.hover" }}>
              <Typography variant="subtitle1" gutterBottom>
                Apply to this campaign
              </Typography>
              {!myApp ? (
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => setApplyOpen(true)}
                >
                  Apply for this campaign
                </Button>
              ) : (
                <Chip
                  label={`Your application: ${myApp.status}`}
                  color={
                    myApp.status === "accepted"
                      ? "success"
                      : myApp.status === "rejected"
                        ? "error"
                        : "warning"
                  }
                />
              )}
            </Paper>
          </Grid>
        )}
      </Grid>
    </Box>
  );

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        aria-labelledby="campaign-details-modal"
      >
        <Box sx={style}>
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              mb: 2,
            }}
          >
            <Typography variant="h5" component="h2">
              {campaign?.title}
            </Typography>
            <IconButton onClick={onClose} size="small">
              <CloseIcon />
            </IconButton>
          </Box>

          <Typography
            variant="body1"
            color="text.secondary"
            paragraph
            sx={{ mb: 0 }}
          >
            {campaign?.description}
          </Typography>

          {isInfluencer ? (
            renderInfluencerView()
          ) : (
            <>
              <Box sx={{ mb: 3, mt: 1 }}>
                <LinearProgress
                  variant="determinate"
                  value={progressPct}
                  sx={{
                    height: 6,
                    borderRadius: 999,
                    bgcolor: "action.hover",
                    "& .MuiLinearProgress-bar": { borderRadius: 999 },
                  }}
                />
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mt: 1,
                  }}
                >
                  <Typography variant="caption" color="text.secondary">
                    Progress : {completedStepsCount} / {steps.length} steps
                    completed
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ fontWeight: 700 }}
                  >
                    {progressPct}%
                  </Typography>
                </Box>
              </Box>

              <Box component="section" aria-label="Campaign progress">
                {steps.map((step, index) => (
                  <Box
                    key={step.label}
                    sx={{
                      display: "flex",
                      gap: 2,
                      pb: index < steps.length - 1 ? 2.5 : 0,
                    }}
                  >
                    <Box
                      sx={{
                        width: 40,
                        flexShrink: 0,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                      }}
                    >
                      <Avatar
                        sx={{
                          width: 36,
                          height: 36,
                          bgcolor:
                            step.status === "completed"
                              ? "success.main"
                              : step.status === "active"
                                ? "primary.main"
                                : "grey.200",
                          color: "common.white",
                        }}
                      >
                        {step.status === "completed" ? (
                          <CheckCircle sx={{ fontSize: 22 }} />
                        ) : step.status === "active" ? (
                          <ActiveIcon sx={{ fontSize: 22 }} />
                        ) : (
                          <PendingIcon
                            sx={{ fontSize: 22, color: "grey.600" }}
                          />
                        )}
                      </Avatar>
                      {index < steps.length - 1 && (
                        <Box
                          sx={{
                            width: 2,
                            flexGrow: 1,
                            minHeight: 56,
                            bgcolor: "divider",
                            mt: 0.5,
                          }}
                        />
                      )}
                    </Box>

                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          gap: 2,
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            variant="subtitle1"
                            sx={{ fontWeight: 700 }}
                          >
                            {step.label}
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            {step.description}
                          </Typography>
                        </Box>
                        <Chip
                          size="small"
                          label={statusChipLabel(step.status)}
                          color={statusChipColor(step.status)}
                          variant={
                            step.status === "pending" ? "outlined" : "filled"
                          }
                          sx={{ borderRadius: 20, flexShrink: 0 }}
                        />
                      </Box>

                      {step.status === "active" && (
                        <Paper
                          variant="outlined"
                          sx={{
                            mt: 2,
                            p: 2,
                            borderRadius: 2,
                            bgcolor: "grey.50",
                          }}
                        >
                          {renderStepContent(step, index)}
                        </Paper>
                      )}
                    </Box>
                  </Box>
                ))}
              </Box>

              {getCurrentStep() !== "completion" &&
                campaign?.progress?.completion?.status !== "completed" && (
                  <Box
                    sx={{ mt: 3, display: "flex", justifyContent: "flex-end" }}
                  >
                    <Button
                      variant="outlined"
                      color="primary"
                      onClick={handleNextStep}
                      endIcon={<ActiveIcon />}
                    >
                      Move to next step
                    </Button>
                  </Box>
                )}
            </>
          )}

          <Dialog
            open={confirmationOpen}
            onClose={() => setConfirmationOpen(false)}
          >
            <DialogTitle>Confirm Action</DialogTitle>
            <DialogContent>
              <Typography>
                Are you sure you want to mark this campaign as complete? This
                action cannot be undone.
              </Typography>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirmationOpen(false)}>Cancel</Button>
              <Button
                onClick={handleConfirmation}
                variant="contained"
                color="primary"
              >
                Confirm
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
      </Modal>

      <Dialog
        open={applyOpen}
        onClose={() => !applySubmitting && setApplyOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Apply to campaign</DialogTitle>
        <DialogContent>
          {applyError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {applyError}
            </Alert>
          )}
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
            disabled={applySubmitting}
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setApplyOpen(false)}
            disabled={applySubmitting}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSubmitApplication}
            disabled={applySubmitting}
          >
            {applySubmitting ? "Submitting…" : "Submit application"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default CampaignDetailsModal;
