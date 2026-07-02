import React, { useState, useEffect, useCallback } from "react";
import useAutoRefresh from "../hooks/useAutoRefresh";
import {
  Box,
  Container,
  Typography,
  Paper,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  CircularProgress,
  Link,
} from "@mui/material";
import { Receipt as ReceiptIcon, ReportProblem as ReportIcon } from "@mui/icons-material";
import { Link as RouterLink } from "react-router-dom";
import api from "../services/api";

const MyPayments = () => {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [issueModal, setIssueModal] = useState(null);
  const [issueDescription, setIssueDescription] = useState("");
  const [submitStatus, setSubmitStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchPayments = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/payments/my-payments");
      setPayments(res.data?.payments || []);
    } catch (err) {
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchPayments(); }, [fetchPayments]);
  useAutoRefresh(fetchPayments);

  const openIssueModal = (payment) => {
    setIssueModal(payment);
    setIssueDescription("");
    setSubmitStatus("");
  };

  const submitIssue = async () => {
    if (!issueModal || !issueDescription.trim()) return;
    try {
      setSubmitting(true);
      setSubmitStatus("");
      await api.post("/api/payments/raise-issue", {
        paymentId: issueModal._id,
        description: issueDescription.trim(),
      });
      setSubmitStatus("Issue reported. Admin will review and you will be notified.");
      setTimeout(() => {
        setIssueModal(null);
        fetchPayments();
      }, 2000);
    } catch (err) {
      setSubmitStatus(err.response?.data?.message || "Failed to submit. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusColor = (p) => {
    if (p.verificationStatus === "verified" || p.status === "succeeded") return "success";
    if (p.verificationStatus === "escalated") return "warning";
    if (p.verificationStatus === "failed" || p.status === "failed") return "error";
    return "default";
  };

  const getStatusLabel = (p) => {
    if (p.verificationStatus === "verified" || p.status === "succeeded") return "Paid";
    if (p.verificationStatus === "escalated") return "Under review";
    if (p.verificationStatus === "failed" || p.status === "failed") return "Failed";
    return "Pending";
  };

  if (loading) {
    return (
      <Container maxWidth="md" sx={{ py: 4, textAlign: "center" }}>
        <CircularProgress />
        <Typography sx={{ mt: 2 }}>Loading your payments...</Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Typography variant="h5" gutterBottom>
        My payments
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        If you did not receive a payment, you can raise an issue and an admin will review it.
      </Typography>

      {payments.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: "center" }}>
          <Typography color="text.secondary">No payments yet.</Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} elevation={2}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Campaign</TableCell>
                <TableCell>Amount</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p._id}>
                  <TableCell>
                    {p.campaign?._id ? (
                      <Typography
                        component={RouterLink}
                        to={`/campaigns/${p.campaign._id}`}
                        sx={{
                          color: "primary.main",
                          textDecoration: "none",
                          "&:hover": { textDecoration: "underline" },
                        }}
                      >
                        {p.campaign?.title || "—"}
                      </Typography>
                    ) : (
                      p.campaign?.title || "—"
                    )}
                  </TableCell>
                  <TableCell>₹{p.amount}</TableCell>
                  <TableCell>
                    <Chip label={getStatusLabel(p)} color={getStatusColor(p)} size="small" />
                  </TableCell>
                  <TableCell align="right">
                    <Button
                      size="small"
                      variant="outlined"
                      color="warning"
                      startIcon={<ReportIcon />}
                      onClick={() => openIssueModal(p)}
                    >
                      Didn’t receive? Raise issue
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={!!issueModal} onClose={() => !submitting && setIssueModal(null)} maxWidth="sm" fullWidth>
        <DialogTitle>Report: I didn’t receive this payment</DialogTitle>
        <DialogContent>
          {issueModal && (
            <Box sx={{ pt: 1 }}>
              <Typography variant="body2" color="text.secondary" component="div">
                Campaign:{" "}
                {issueModal.campaign?._id ? (
                  <Link
                    component={RouterLink}
                    to={`/campaigns/${issueModal.campaign._id}`}
                    variant="body2"
                    sx={{ fontWeight: 500 }}
                  >
                    {issueModal.campaign?.title}
                  </Link>
                ) : (
                  issueModal.campaign?.title
                )}{" "}
                · Amount: ₹{issueModal.amount}
              </Typography>
              <TextField
                fullWidth
                multiline
                rows={4}
                label="Describe the issue"
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
                placeholder="e.g. Payment was marked verified but I have not received the amount in my account..."
                sx={{ mt: 2 }}
              />
              {submitStatus && (
                <Alert severity={submitStatus.includes("reported") ? "success" : "error"} sx={{ mt: 2 }}>
                  {submitStatus}
                </Alert>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIssueModal(null)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="warning"
            onClick={submitIssue}
            disabled={submitting || !issueDescription.trim()}
          >
            {submitting ? "Submitting..." : "Submit issue"}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default MyPayments;
