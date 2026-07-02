import React, { useState, useEffect } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  Grid,
} from "@mui/material";
import { formatINR } from "../../utils/currency";
import {
  getInvitations,
  respondToInvitation,
} from "../../services/invitationService";
import ContractPreviewModal from "../ContractPreviewModal";
import { fetchCampaignContractPreview } from "../../services/contractPreviewService";

const InvitationList = () => {
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [responseDialog, setResponseDialog] = useState({
    open: false,
    invitation: null,
    status: null,
    message: "",
    signatureName: "",
    sending: false,
    error: null,
  });
  const [contractPreviewOpen, setContractPreviewOpen] = useState(false);
  const [contractPreviewUrl, setContractPreviewUrl] = useState(null);
  const [contractPreviewLoading, setContractPreviewLoading] = useState(false);

  useEffect(() => {
    fetchInvitations();
  }, []);

  const fetchInvitations = async () => {
    try {
      const data = await getInvitations();
      setInvitations(data);
    } catch (error) {
      setError("Failed to fetch invitations");
    } finally {
      setLoading(false);
    }
  };

  const handleRespond = (invitation, status) => {
    setResponseDialog({
      open: true,
      invitation,
      status,
      message: "",
      signatureName: "",
      sending: false,
      error: null,
    });
  };

  const handleCloseDialog = () => {
    setResponseDialog((prev) => ({
      ...prev,
      open: false,
      error: null,
    }));
  };

  const handleCloseContractPreview = () => {
    if (contractPreviewUrl) URL.revokeObjectURL(contractPreviewUrl);
    setContractPreviewUrl(null);
    setContractPreviewOpen(false);
  };

  const handlePreviewInvitationContract = async () => {
    const inv = responseDialog.invitation;
    if (!inv?.campaign?._id || !inv._id) return;
    setContractPreviewLoading(true);
    setResponseDialog((prev) => ({ ...prev, error: null }));
    try {
      const blob = await fetchCampaignContractPreview(inv.campaign._id, {
        invitationId: inv._id,
      });
      if (contractPreviewUrl) URL.revokeObjectURL(contractPreviewUrl);
      setContractPreviewUrl(URL.createObjectURL(blob));
      setContractPreviewOpen(true);
    } catch (e) {
      setResponseDialog((prev) => ({
        ...prev,
        error: e.response?.data?.message || e.message || "Could not load preview.",
      }));
    } finally {
      setContractPreviewLoading(false);
    }
  };

  const handleSubmitResponse = async () => {
    const { invitation, status, message, signatureName } = responseDialog;

    if (status === "accepted") {
      const sig = (signatureName || "").trim();
      if (sig.length < 2) {
        setResponseDialog((prev) => ({
          ...prev,
          error: "Please enter your full legal name to sign the agreement.",
        }));
        return;
      }
    }

    setResponseDialog((prev) => ({
      ...prev,
      sending: true,
      error: null,
    }));

    try {
      await respondToInvitation(
        invitation._id,
        status,
        message,
        status === "accepted" ? (signatureName || "").trim() : ""
      );

      // update local state
      setInvitations((prevInvitations) =>
        prevInvitations.map((inv) =>
          inv._id === invitation._id
            ? { ...inv, status, responseMessage: message }
            : inv
        )
      );

      setResponseDialog({
        open: false,
        invitation: null,
        status: null,
        message: "",
        signatureName: "",
        sending: false,
        error: null,
      });
    } catch (error) {
      setResponseDialog((prev) => ({
        ...prev,
        sending: false,
        error: error.message || "Failed to respond to invitation",
      }));
    }
  };

  if (loading) {
    return <Typography>Loading invitations...</Typography>;
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Campaign Invitations
      </Typography>

      <Grid container spacing={2}>
        {invitations.length === 0 ? (
          <Grid item xs={12}>
            <Typography color="textSecondary">No invitations yet</Typography>
          </Grid>
        ) : (
          invitations.map((invitation) => (
            <Grid item xs={12} key={invitation._id}>
              <Card>
                <CardContent>
                  <Typography
                    variant="h6"
                    gutterBottom
                    component={RouterLink}
                    to={`/campaigns/${invitation.campaign._id}`}
                    sx={{
                      color: "primary.main",
                      textDecoration: "none",
                      "&:hover": { textDecoration: "underline" },
                    }}
                  >
                    {invitation.campaign.title}
                  </Typography>

                  <Typography color="textSecondary" gutterBottom>
                    From: {invitation.brand.name}
                  </Typography>

                  <Typography variant="body2" paragraph>
                    {invitation.message}
                  </Typography>

                  <Typography color="primary" gutterBottom>
                    Compensation: {formatINR(invitation.compensation)}
                  </Typography>

                  <Box sx={{ mt: 2 }}>
                    {invitation.status === "pending" ? (
                      <Box sx={{ display: "flex", gap: 1 }}>
                        <Button
                          variant="contained"
                          color="primary"
                          onClick={() => handleRespond(invitation, "accepted")}
                        >
                          Accept
                        </Button>
                        <Button
                          variant="outlined"
                          color="error"
                          onClick={() => handleRespond(invitation, "rejected")}
                        >
                          Decline
                        </Button>
                      </Box>
                    ) : (
                      <Box>
                        <Typography
                          color={
                            invitation.status === "accepted"
                              ? "success.main"
                              : "error.main"
                          }
                        >
                          Status:{" "}
                          {invitation.status.charAt(0).toUpperCase() +
                            invitation.status.slice(1)}
                        </Typography>
                        {invitation.responseMessage ? (
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ mt: 1, whiteSpace: "pre-wrap" }}
                          >
                            <strong>Your message sent:</strong>{" "}
                            {invitation.responseMessage}
                          </Typography>
                        ) : null}
                      </Box>
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))
        )}
      </Grid>

      <Dialog
        open={responseDialog.open}
        onClose={handleCloseDialog}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {responseDialog.status === "accepted" ? "Accept" : "Decline"} Invitation
        </DialogTitle>
        <DialogContent>
          {responseDialog.error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {responseDialog.error}
            </Alert>
          )}
          {responseDialog.status === "accepted" && (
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
                type="text"
                fullWidth
                value={responseDialog.signatureName}
                onChange={(e) =>
                  setResponseDialog((prev) => ({
                    ...prev,
                    signatureName: e.target.value,
                  }))
                }
                sx={{ mb: 2 }}
                helperText="Required to complete the collaboration agreement PDF."
              />
            </>
          )}
          <TextField
            autoFocus={responseDialog.status !== "accepted"}
            margin="dense"
            label="Message (Optional)"
            type="text"
            fullWidth
            multiline
            rows={4}
            value={responseDialog.message}
            onChange={(e) =>
              setResponseDialog((prev) => ({
                ...prev,
                message: e.target.value,
              }))
            }
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button
            onClick={handleSubmitResponse}
            variant="contained"
            color={responseDialog.status === "accepted" ? "primary" : "error"}
            disabled={responseDialog.sending}
          >
            {responseDialog.sending ? "Sending..." : "Confirm"}
          </Button>
        </DialogActions>
      </Dialog>

      <ContractPreviewModal
        open={contractPreviewOpen}
        onClose={handleCloseContractPreview}
        pdfBlobUrl={contractPreviewUrl}
        title="Collaboration agreement — preview"
      />
    </Box>
  );
};

export default InvitationList;
