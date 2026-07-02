import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Container, Typography, TextField, Button, Paper, Box, Alert } from "@mui/material";
import api from "../services/api";

export default function ContactAdmin() {
  const { t } = useTranslation();
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState({ type: "", text: "" });
  const [sending, setSending] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setStatus({ type: "", text: "" });
    setSending(true);
    try {
      await api.post("/api/contact-admin", { subject: "Support Request", message });
      setStatus({ type: "success", text: t("contact.success") });
      setMessage("");
    } catch (err) {
      setStatus({
        type: "error",
        text: err.response?.data?.message || "Failed to send",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Typography variant="h4" gutterBottom>
        {t("contact.title")}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        {t("contact.subtitle")}
      </Typography>

      <Paper sx={{ p: 3 }} component="form" onSubmit={submit}>
        {status.text && (
          <Alert severity={status.type === "success" ? "success" : "error"} sx={{ mb: 2 }}>
            {status.text}
          </Alert>
        )}
        <TextField
          fullWidth
          required
          multiline
          minRows={6}
          label={t("contact.message")}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          margin="normal"
        />
        <Box sx={{ mt: 2 }}>
          <Button type="submit" variant="contained" disabled={sending}>
            {t("contact.send")}
          </Button>
        </Box>
      </Paper>
    </Container>
  );
}
