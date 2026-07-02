import React, { useState, useEffect } from "react";
import {
  Container,
  Typography,
  Box,
  Card,
  CardContent,
  Grid,
  IconButton,
  Button,
  useTheme,
  Chip,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Link,
} from "@mui/material";
import { useSelector } from "react-redux";
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
} from "../services/notificationService";
import { respondToInvitation } from "../services/invitationService";
import { reviewContent } from "../services/contentService";
import NotificationsIcon from "@mui/icons-material/Notifications";
import CampaignIcon from "@mui/icons-material/Campaign";
import ArticleIcon from "@mui/icons-material/Article";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import MonetizationOnIcon from "@mui/icons-material/MonetizationOn";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import { useNavigate } from "react-router-dom";
import { formatINR } from "../utils/currency";
import ContractPreviewModal from "../components/ContractPreviewModal";
import { fetchCampaignContractPreview } from "../services/contractPreviewService";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import io from "socket.io-client";

const Notifications = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const { user } = useSelector((state) => state.auth);
  const theme = useTheme();
  const navigate = useNavigate();
  const [responseDialog, setResponseDialog] = useState({
    open: false,
    type: null,
    notificationId: null,
    message: "",
    action: null,
    signatureName: "",
  });
  const [contractPreviewOpen, setContractPreviewOpen] = useState(false);
  const [contractPreviewUrl, setContractPreviewUrl] = useState(null);
  const [contractPreviewLoading, setContractPreviewLoading] = useState(false);

  useEffect(() => {
    fetchNotifications();
  }, []);

  // Refetch when user returns to the tab so resolution updates are visible
  useEffect(() => {
    const onFocus = () => fetchNotifications();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  // Real-time: refetch when a new notification arrives via socket
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;
    const socket = io("http://localhost:5000", { auth: { token } });
    socket.on("newNotification", () => {
      fetchNotifications();
    });
    return () => socket.disconnect();
  }, []);

  useEffect(() => {
    const count = notifications.filter((n) => !n.read).length;
    setUnreadCount(count);
  }, [notifications]);

  const fetchNotifications = async () => {
    try {
      const data = await getNotifications();

      setNotifications(Array.isArray(data) ? data : []);
      setError(null);
    } catch (error) {
      setError(
        error.message ||
          "Failed to fetch notifications. Please try again later."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (notificationId) => {
    try {
      await markAsRead(notificationId);
      setNotifications(
        notifications.map((n) =>
          n._id === notificationId ? { ...n, read: true } : n
        )
      );
      setError(null);
    } catch (error) {
      setError(
        error.message || "Failed to mark notification as read. Please try again."
      );
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await markAllAsRead();
      setNotifications(notifications.map((n) => ({ ...n, read: true })));
      setError(null);
    } catch (error) {
      setError(
        error.message ||
          "Failed to mark all notifications as read. Please try again."
      );
    }
  };

  const handleInvitationResponse = async (
    notificationId,
    status,
    message = "",
    influencerSignatureName = ""
  ) => {
    try {
      const notification = notifications.find((n) => n._id === notificationId);
      if (!notification || !notification.data?.invitationId) return;

      if (status === "accepted" && (!influencerSignatureName || influencerSignatureName.trim().length < 2)) {
        setError("Please enter your full legal name to sign the agreement.");
        return;
      }

      await respondToInvitation(
        notification.data.invitationId,
        status,
        message,
        status === "accepted" ? influencerSignatureName.trim() : ""
      );
      await handleMarkAsRead(notificationId);
      await fetchNotifications();
      setResponseDialog({
        open: false,
        type: null,
        notificationId: null,
        message: "",
        action: null,
        signatureName: "",
      });
    } catch (error) {
      setError(
        error.message || "Failed to respond to invitation. Please try again."
      );
    }
  };

  const handleContentReview = async (notificationId, status, feedback = "") => {
    try {
      const notification = notifications.find((n) => n._id === notificationId);
      if (!notification?.data?.contentId) {
        throw new Error("Content ID not found in notification data");
      }

      await reviewContent(notification.data.contentId, status, feedback);
      await handleMarkAsRead(notificationId);
      await fetchNotifications();
      handleCloseDialog();
    } catch (error) {
      setError(error.message || "Failed to review content. Please try again.");
    }
  };

  const openResponseDialog = (type, notificationId, action) => {
    setResponseDialog({
      open: true,
      type,
      notificationId,
      message: "",
      action,
      signatureName: "",
    });
  };

  const handleCloseDialog = () => {
    setResponseDialog({
      open: false,
      type: null,
      notificationId: null,
      message: "",
      action: null,
      signatureName: "",
    });
  };

  const handleCloseContractPreview = () => {
    if (contractPreviewUrl) URL.revokeObjectURL(contractPreviewUrl);
    setContractPreviewUrl(null);
    setContractPreviewOpen(false);
  };

  const handlePreviewInvitationContract = async () => {
    const notification = notifications.find((n) => n._id === responseDialog.notificationId);
    if (!notification?.data?.campaignId) {
      setError("Campaign not found for this invitation.");
      return;
    }
    setContractPreviewLoading(true);
    setError(null);
    try {
      const blob = await fetchCampaignContractPreview(notification.data.campaignId, {
        invitationId: notification.data.invitationId,
      });
      if (contractPreviewUrl) URL.revokeObjectURL(contractPreviewUrl);
      setContractPreviewUrl(URL.createObjectURL(blob));
      setContractPreviewOpen(true);
    } catch (e) {
      setError(
        e.response?.data?.message || e.message || "Could not load agreement preview."
      );
    } finally {
      setContractPreviewLoading(false);
    }
  };

  const handleViewCampaign = (campaignId, notificationId) => {
    if (!campaignId) return;
    if (notificationId) handleMarkAsRead(notificationId);
    navigate(`/campaigns/${campaignId}`);
  };

  const handleEditCampaign = (campaignId, notificationId) => {
    if (notificationId) handleMarkAsRead(notificationId);
    navigate(`/campaigns/${campaignId}/edit`);
  };

  const handleFindInfluencers = (notificationId) => {
    if (notificationId) handleMarkAsRead(notificationId);
    navigate("/influencers");
  };

  const getOptionalStatusChip = (notification) => {
    const resolution = notification?.resolution;
    const paymentStatus =
      notification?.data?.paymentStatus ||
      notification?.data?.payment_state ||
      notification?.data?.status;
    const titleText = `${notification?.title || ""}`.toLowerCase();
    const messageText = `${notification?.message || ""}`.toLowerCase();

    // Explicit status labels from payload (if any)
    const statusLabel =
      notification?.data?.statusLabel ||
      notification?.data?.status_label ||
      notification?.data?.badge;

    if (typeof statusLabel === "string" && statusLabel.trim()) {
      const label = statusLabel.trim();
      const lower = label.toLowerCase();
      const color =
        lower.includes("complete") || lower.includes("paid") || lower.includes("accept")
          ? "success"
          : lower.includes("reject") || lower.includes("fail")
            ? "error"
            : lower.includes("pending") || lower.includes("review") || lower.includes("required")
              ? "warning"
              : "default";

      return (
        <Chip
          label={label}
          size="small"
          color={color}
          variant={color === "default" ? "outlined" : "filled"}
          sx={{ borderRadius: 20, px: 0.25 }}
        />
      );
    }

    // Payment statuses (brand + creator)
    if (
      resolution === "payment_completed" ||
      paymentStatus === "payment_completed" ||
      paymentStatus === "completed" ||
      titleText.includes("payment completed") ||
      messageText.includes("payment completed")
    ) {
      return (
        <Chip
          label="Payment Completed"
          size="small"
          color="success"
          variant="filled"
          sx={{ borderRadius: 20, px: 0.25 }}
        />
      );
    }

    // Creator-side: payment pending / under review / required
    if (
      notification?.type === "PAYMENT_REQUIRED" ||
      titleText.includes("payment required") ||
      messageText.includes("payment required") ||
      titleText.includes("payment pending") ||
      messageText.includes("payment pending")
    ) {
      return (
        <Chip
          label="Payment Pending"
          size="small"
          color="warning"
          variant="filled"
          sx={{ borderRadius: 20, px: 0.25 }}
        />
      );
    }

    if (titleText.includes("under review") || messageText.includes("under review")) {
      return (
        <Chip
          label="Under Review"
          size="small"
          color="warning"
          variant="filled"
          sx={{ borderRadius: 20, px: 0.25 }}
        />
      );
    }

    // Acceptance/Completion statuses (creator + brand)
    if (
      notification?.type === "INVITATION_ACCEPTED" ||
      notification?.type === "APPLICATION_ACCEPTED"
    ) {
      return (
        <Chip
          label="Accepted"
          size="small"
          color="success"
          variant="filled"
          sx={{ borderRadius: 20, px: 0.25 }}
        />
      );
    }

    if (
      notification?.type === "INVITATION_REJECTED" ||
      notification?.type === "APPLICATION_REJECTED"
    ) {
      return (
        <Chip
          label="Rejected"
          size="small"
          color="error"
          variant="filled"
          sx={{ borderRadius: 20, px: 0.25 }}
        />
      );
    }

    // Invitation/application created (useful for creators too)
    if (
      notification?.type === "CAMPAIGN_INVITATION" ||
      titleText.includes("invitation") ||
      messageText.includes("invitation")
    ) {
      return (
        <Chip
          label="Invitation"
          size="small"
          color="info"
          variant="filled"
          sx={{ borderRadius: 20, px: 0.25 }}
        />
      );
    }

    if (
      notification?.type === "CAMPAIGN_APPLICATION" ||
      titleText.includes("application") ||
      messageText.includes("application")
    ) {
      return (
        <Chip
          label="Application"
          size="small"
          color="info"
          variant="filled"
          sx={{ borderRadius: 20, px: 0.25 }}
        />
      );
    }

    if (
      notification?.type === "CONTENT_APPROVED" ||
      resolution === "content_approved" ||
      paymentStatus === "content_approved" ||
      titleText.includes("approved") ||
      messageText.includes("approved")
    ) {
      return (
        <Chip label="Content Approved" size="small" color="primary" variant="filled" sx={{ borderRadius: 20, px: 0.25 }} />
      );
    }

    if (
      notification?.type === "CONTENT_REJECTED" ||
      resolution === "content_rejected" ||
      titleText.includes("rejected") ||
      messageText.includes("rejected")
    ) {
      return (
        <Chip
          label="Rejected"
          size="small"
          color="error"
          variant="filled"
          sx={{ borderRadius: 20, px: 0.25 }}
        />
      );
    }

    if (notification?.type === "CONTENT_SUBMITTED") {
      return (
        <Chip
          label="Under Review"
          size="small"
          color="warning"
          variant="filled"
          sx={{ borderRadius: 20, px: 0.25 }}
        />
      );
    }

    return null;
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case "CAMPAIGN_INVITATION":
        return <CampaignIcon />;
      case "CONTENT_SUBMITTED":
      case "CONTENT_APPROVED":
      case "CONTENT_REJECTED":
        return <ArticleIcon />;
      case "INVITATION_ACCEPTED":
        return <CheckCircleIcon color="success" />;
      case "INVITATION_REJECTED":
        return <CancelIcon color="error" />;
      case "ALL_INVITATIONS_REJECTED":
        return <ErrorIcon color="error" />;
      case "ALL_INVITATIONS_ACCEPTED":
        return <PeopleIcon color="success" />;
      case "FOLLOW":
        return <PeopleIcon color="primary" />;
      case "CONTACT_ADMIN":
        return <MailOutlineIcon color="info" />;
      case "CAMPAIGN_APPLICATION":
      case "APPLICATION_ACCEPTED":
      case "APPLICATION_REJECTED":
        return <PeopleIcon color="primary" />;
      default:
        return <NotificationsIcon />;
    }
  };

  const getNotificationColor = (type) => {
    switch (type) {
      case "CAMPAIGN_INVITATION":
        return theme.palette.primary.main;
      case "CONTENT_SUBMITTED":
        return theme.palette.info.main;
      case "CONTENT_APPROVED":
        return theme.palette.success.main;
      case "CONTENT_REJECTED":
        return theme.palette.error.main;
      case "INVITATION_ACCEPTED":
        return theme.palette.success.main;
      case "INVITATION_REJECTED":
        return theme.palette.error.main;
      case "PAYMENT_REQUIRED":
        return theme.palette.warning.main;
      case "ALL_INVITATIONS_REJECTED":
        return theme.palette.error.main;
      case "ALL_INVITATIONS_ACCEPTED":
        return theme.palette.success.main;
      case "FOLLOW":
        return theme.palette.primary.main;
      case "CONTACT_ADMIN":
        return theme.palette.info.main;
      case "CAMPAIGN_APPLICATION":
      case "APPLICATION_ACCEPTED":
      case "APPLICATION_REJECTED":
        return theme.palette.primary.main;
      default:
        return theme.palette.grey[500];
    }
  };

  const renderNotificationActions = (notification) => {
    // For notifications that still require an action, always show the action
    // buttons regardless of read status.  Only suppress buttons for purely
    // informational notifications once they have been read.
    const requiresAction =
      (notification.type === "CONTENT_SUBMITTED" && !notification.resolution) ||
      (notification.type === "CAMPAIGN_INVITATION" && !notification.resolution);

    if (notification.read && !requiresAction) return null;

    switch (notification.type) {
      case "CAMPAIGN_INVITATION":
        return (
          <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
            <Button
              variant="contained"
              color="success"
              size="small"
              startIcon={<CheckCircleIcon />}
              onClick={() =>
                openResponseDialog("invitation", notification._id, "accept")
              }
            >
              Accept
            </Button>
            <Button
              variant="contained"
              color="error"
              size="small"
              startIcon={<CancelIcon />}
              onClick={() =>
                openResponseDialog("invitation", notification._id, "reject")
              }
            >
              Decline
            </Button>
          </Stack>
        );
      case "ALL_INVITATIONS_REJECTED":
        return (
          <Stack direction="row" spacing={1} sx={{ mt: 2, justifyContent: "flex-end" }}>
            <Button
              variant="outlined"
              size="small"
              color="primary"
              startIcon={<CheckCircleIcon />}
              onClick={() => handleMarkAsRead(notification._id)}
              sx={{ borderRadius: 2, px: 2 }}
            >
              Mark as Read
            </Button>
          </Stack>
        );
      case "CONTENT_SUBMITTED":
        if (notification.resolution === "payment_completed") {
          return (
            <Chip label="Payment Completed" color="success" size="small" sx={{ mt: 2 }} />
          );
        }
        if (notification.resolution === "content_approved") {
          return (
            <Chip label="Content Approved" color="primary" size="small" sx={{ mt: 2 }} />
          );
        }
        return (
          <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
            <Button
              variant="contained"
              color="success"
              size="small"
              startIcon={<CheckCircleIcon />}
              onClick={() => handleContentReview(notification._id, "approved")}
            >
              Approve
            </Button>
            <Button
              variant="contained"
              color="error"
              size="small"
              startIcon={<CancelIcon />}
              onClick={() => handleContentReview(notification._id, "rejected")}
            >
              Reject
            </Button>
            <Button
              variant="outlined"
              size="small"
              component="a"
              href={notification.data.contentUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              View Content
            </Button>
          </Stack>
        );
      case "PAYMENT_REQUIRED":
        if (notification.resolution === "payment_completed") {
          return (
            <Chip label="Payment Completed" color="success" size="small" sx={{ mt: 2 }} />
          );
        }
        return (
          <Button
            variant="outlined"
            size="small"
            sx={{ mt: 2 }}
            onClick={() => notification.data?.campaignId && navigate(`/campaigns/${notification.data.campaignId}`)}
          >
            Go to campaign
          </Button>
        );
      default:
        return null;
    }
  };

  const renderNotificationDetails = (notification) => {
    switch (notification.type) {
      case "CAMPAIGN_INVITATION":
        return (
          <Box sx={{ mt: 1 }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <MonetizationOnIcon color="primary" />
              <Typography variant="body2">
                Compensation: {formatINR(notification.data.compensation)}
              </Typography>
            </Stack>
          </Box>
        );
      case "ALL_INVITATIONS_REJECTED":
        return (
          <Box sx={{ mt: 1 }}>
            <Box
              sx={{
                p: 3,
                bgcolor: "rgba(244, 67, 54, 0.08)",
                borderRadius: 2,
                mb: 2,
                border: "1px solid rgba(244, 67, 54, 0.2)",
              }}
            >
              <Box sx={{ display: "flex", alignItems: "center", mb: 1.5 }}>
                <ErrorIcon color="error" sx={{ mr: 1.5, fontSize: 28 }} />
                <Typography variant="subtitle1" color="error.dark" fontWeight="600">
                  All Invitations Rejected
                </Typography>
              </Box>
              <Typography variant="body1" color="text.primary" sx={{ ml: 4.5, mb: 1 }}>
                All <strong>{notification.data.rejectedCount}</strong> invitations for
                this campaign have been rejected.
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ ml: 4.5 }}>
                You may want to invite more influencers or review your campaign details.
              </Typography>
            </Box>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12}>
                <Button
                  variant="contained"
                  size="medium"
                  color="primary"
                  fullWidth
                  startIcon={<CampaignIcon />}
                  onClick={() =>
                    handleViewCampaign(notification.data.campaignId, notification._id)
                  }
                >
                  View Campaign Details
                </Button>
              </Grid>
            </Grid>
          </Box>
        );
      case "CONTENT_SUBMITTED":
        return (
          <Box sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Campaign: {notification.data.campaignTitle}
            </Typography>
            {notification.data.contentUrl && (
              <Box sx={{ mt: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Content URL:
                </Typography>
                <Link
                  href={notification.data.contentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ display: "block", wordBreak: "break-all", color: theme.palette.primary.main }}
                >
                  {notification.data.contentUrl}
                </Link>
              </Box>
            )}
          </Box>
        );
      case "APPLICATION_ACCEPTED":
      case "APPLICATION_REJECTED":
        return (
          <Box sx={{ mt: 1 }}>
            {notification.data?.campaignTitle && (
              <Typography variant="body2" color="text.secondary">
                Campaign: {notification.data.campaignTitle}
              </Typography>
            )}
            {notification.data?.optionalMessageFromCreator ? (
              <Box sx={{ mt: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  Your message with the application
                </Typography>
                <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                  {notification.data.optionalMessageFromCreator}
                </Typography>
              </Box>
            ) : null}
            {notification.data?.brandMessage ? (
              <Box sx={{ mt: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  Message from the brand
                </Typography>
                <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                  {notification.data.brandMessage}
                </Typography>
              </Box>
            ) : null}
          </Box>
        );
      case "CONTENT_REJECTED":
        return (
          <Box sx={{ mt: 1 }}>
            {notification.data?.campaignTitle && (
              <Typography variant="body2" color="text.secondary">
                Campaign: {notification.data.campaignTitle}
              </Typography>
            )}
            {notification.data?.feedback ? (
              <Box sx={{ mt: 1 }}>
                <Typography variant="caption" color="text.secondary">
                  Brand feedback
                </Typography>
                <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                  {notification.data.feedback}
                </Typography>
              </Box>
            ) : null}
          </Box>
        );
      case "INVITATION_REJECTED":
        return notification.data?.responseMessage ? (
          <Box sx={{ mt: 1 }}>
            <Typography variant="caption" color="text.secondary">
              Message from the creator
            </Typography>
            <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
              {notification.data.responseMessage}
            </Typography>
          </Box>
        ) : null;
      case "CONTACT_ADMIN":
        return (
          <Box sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              From: {notification.data?.fromName} ({notification.data?.fromEmail}) —{" "}
              {notification.data?.fromRole}
            </Typography>
            {notification.data?.subject && (
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                Subject: {notification.data.subject}
              </Typography>
            )}
            {notification.data?.preview && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1, whiteSpace: "pre-wrap" }}>
                {notification.data.preview}
              </Typography>
            )}
          </Box>
        );
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Typography>Loading notifications...</Typography>
      </Container>
    );
  }

  if (error) {
    return (
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Typography color="error">{error}</Typography>
      </Container>
    );
  }

  return (
    <Box sx={{ bgcolor: theme.palette.grey[50], minHeight: "calc(100vh - 60px)" }}>
      <Container
        maxWidth={false}
        sx={{ maxWidth: 900, mx: "auto", p: 2.5 }}
      >
        <Box
          sx={{
            mb: 2.25,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 2,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Typography variant="h5" sx={{ fontWeight: 600 }}>
                Notifications
              </Typography>
              <InfoOutlinedIcon sx={{ fontSize: 18, color: "text.secondary" }} />
              {unreadCount > 0 && (
                <Chip label={unreadCount} color="primary" size="small" sx={{ ml: 0.5 }} />
              )}
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {user?.role === "brand"
                ? "Stay updated with campaign responses and content submissions"
                : "Stay updated with your campaign invitations and content reviews"}
            </Typography>
          </Box>
          {unreadCount > 0 && (
            <Button
              variant="outlined"
              onClick={handleMarkAllAsRead}
              startIcon={<CheckCircleIcon />}
              sx={{
                textTransform: "uppercase",
                fontWeight: 600,
                borderRadius: 999,
                px: 2,
              }}
            >
              Mark all as read
            </Button>
          )}
        </Box>

        <Grid container spacing={2} alignItems="stretch">
          {notifications.length === 0 ? (
            <Grid item xs={12} sx={{ display: "flex" }}>
              <Card sx={{ borderRadius: 3, boxShadow: theme.shadows[1], width: "100%" }}>
                <CardContent sx={{ textAlign: "center", py: 4.5 }}>
                  <NotificationsIcon
                    sx={{ fontSize: 48, color: "text.secondary", mb: 2 }}
                  />
                  <Typography variant="h6" color="text.secondary">
                    No notifications yet
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ) : (
            notifications.map((notification) => (
              <Grid item xs={12} key={notification._id} sx={{ display: "flex" }}>
                <Card
                  sx={{
                    opacity: notification.read ? 0.8 : 1,
                    borderRadius: 3,
                    boxShadow: theme.shadows[1],
                    borderLeft: `4px solid ${getNotificationColor(notification.type)}`,
                    "&:hover": { boxShadow: theme.shadows[3], transform: "translateY(-2px)" },
                    width: "100%",
                    minHeight: 132,
                    display: "flex",
                    bgcolor: "common.white",
                    transition: "box-shadow 180ms ease, transform 180ms ease",
                  }}
                >
                  <CardContent sx={{ p: 2.5, display: "flex", flex: 1 }}>
                    <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2, flex: 1 }}>
                      <Box
                        sx={{
                          width: 40,
                          height: 40,
                          borderRadius: "50%",
                          bgcolor: `${getNotificationColor(notification.type)}14`,
                          color: getNotificationColor(notification.type),
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flex: "0 0 auto",
                          mt: 0.25,
                        }}
                      >
                        {getNotificationIcon(notification.type)}
                      </Box>
                      <Box sx={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
                        <Box
                          sx={{
                            display: "flex",
                            justifyContent: "space-between",
                            mb: 0.5,
                            gap: 1.5,
                          }}
                        >
                          <Typography
                            variant="subtitle1"
                            sx={{ fontWeight: 700, lineHeight: 1.25 }}
                          >
                            {notification.title}
                          </Typography>
                          <Box sx={{ display: "flex", alignItems: "center", gap: 1, flex: "0 0 auto" }}>
                            <Chip
                              label={notification.read ? "Read" : "New"}
                              size="small"
                              color={notification.read ? "default" : "primary"}
                              variant={notification.read ? "outlined" : "filled"}
                              sx={{ borderRadius: 20, px: 0.25 }}
                            />
                          </Box>
                        </Box>
                        <Typography variant="body2" sx={{ color: "#6b7280", mb: 1.25 }}>
                          {notification.message}
                        </Typography>
                        <Box sx={{ flex: 1, minHeight: 0 }}>
                          {renderNotificationDetails(notification)}
                          {renderNotificationActions(notification)}
                        </Box>
                        {getOptionalStatusChip(notification) ? (
                          <Box sx={{ mt: 1 }}>
                            {getOptionalStatusChip(notification)}
                          </Box>
                        ) : null}
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ mt: 1.5, display: "block" }}
                        >
                          {new Date(notification.createdAt).toLocaleString()}
                        </Typography>
                      </Box>
                      {!notification.read && (
                        <IconButton
                          size="small"
                          onClick={() => handleMarkAsRead(notification._id)}
                          sx={{ mt: 0.25 }}
                        >
                          <CheckCircleIcon />
                        </IconButton>
                      )}
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            ))
          )}
        </Grid>

      <Dialog open={responseDialog.open} onClose={handleCloseDialog}>
        <DialogTitle>
          {responseDialog.type === "invitation"
            ? `${responseDialog.action === "accept" ? "Accept" : "Decline"} Campaign Invitation`
            : responseDialog.type === "content"
              ? "Reject content"
              : `${responseDialog.action === "approve" ? "Approve" : "Reject"} Content`}
        </DialogTitle>
        <DialogContent>
          {responseDialog.type === "invitation" && responseDialog.action === "accept" && (
            <>
              <Button
                variant="outlined"
                fullWidth
                sx={{ mb: 2 }}
                onClick={handlePreviewInvitationContract}
                disabled={contractPreviewLoading}
              >
                {contractPreviewLoading ? "Loading preview…" : "Preview agreement (PDF) first"}
              </Button>
              <TextField
                autoFocus
                margin="dense"
                label="Full legal name (electronic signature) *"
                fullWidth
                value={responseDialog.signatureName}
                onChange={(e) =>
                  setResponseDialog({ ...responseDialog, signatureName: e.target.value })
                }
                sx={{ mb: 2 }}
                helperText="Required to generate your collaboration agreement PDF with the brand."
              />
            </>
          )}
          {(responseDialog.type === "invitation" || responseDialog.type === "content") && (
            <TextField
              autoFocus={responseDialog.type !== "invitation" || responseDialog.action !== "accept"}
              margin="dense"
              label={
                responseDialog.type === "invitation"
                  ? "Response message (optional)"
                  : "Feedback for the creator (optional)"
              }
              fullWidth
              multiline
              rows={4}
              value={responseDialog.message}
              onChange={(e) => setResponseDialog({ ...responseDialog, message: e.target.value })}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            onClick={() => {
              if (responseDialog.type === "invitation") {
                handleInvitationResponse(
                  responseDialog.notificationId,
                  responseDialog.action === "accept" ? "accepted" : "rejected",
                  responseDialog.message,
                  responseDialog.action === "accept" ? responseDialog.signatureName : ""
                );
              } else if (responseDialog.type === "content") {
                handleContentReview(
                  responseDialog.notificationId,
                  "rejected",
                  responseDialog.message
                );
              } else {
                handleContentReview(
                  responseDialog.notificationId,
                  responseDialog.action === "approve" ? "approved" : "rejected"
                );
              }
            }}
            variant="contained"
            color={
              responseDialog.action === "accept" || responseDialog.action === "approve"
                ? "success"
                : "error"
            }
          >
            {responseDialog.action === "accept" || responseDialog.action === "approve"
              ? "Confirm"
              : "Submit"}
          </Button>
        </DialogActions>
      </Dialog>

      <ContractPreviewModal
        open={contractPreviewOpen}
        onClose={handleCloseContractPreview}
        pdfBlobUrl={contractPreviewUrl}
        title="Collaboration agreement — preview"
      />
      </Container>
    </Box>
  );
};

export default Notifications;
