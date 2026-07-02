import React, { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  Fab,
  Drawer,
  Box,
  Typography,
  TextField,
  IconButton,
  Paper,
  Chip,
} from "@mui/material";
import ChatIcon from "@mui/icons-material/Chat";
import CloseIcon from "@mui/icons-material/Close";
import SendIcon from "@mui/icons-material/Send";
import api from "../services/api";

const QUICK = [
  "How do I apply to a campaign?",
  "When do I get paid?",
  "How do invitations work?",
];

export default function HelpChatbot() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([
    {
      role: "bot",
      text: "Hi! Ask me about campaigns, payments, or invitations. For private help, use Contact admin.",
    },
  ]);
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  const send = async (text) => {
    const q = (text || input).trim();
    if (!q) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", text: q }]);
    setLoading(true);
    try {
      const { data } = await api.post("/api/chatbot", { message: q });
      setMessages((m) => [...m, { role: "bot", text: data.reply || "Sorry, no reply." }]);
    } catch {
      setMessages((m) => [
        ...m,
        { role: "bot", text: "Could not reach help service. Try Contact admin." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Fab
        color="primary"
        aria-label="help chatbot"
        onClick={() => setOpen(true)}
        sx={{ position: "fixed", right: 16, bottom: 90, zIndex: 1250 }}
      >
        <ChatIcon />
      </Fab>

      <Drawer anchor="right" open={open} onClose={() => setOpen(false)}>
        <Box sx={{ width: 360, maxWidth: "100vw", height: "100%", display: "flex", flexDirection: "column" }}>
          <Box
            sx={{
              p: 2,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              borderBottom: 1,
              borderColor: "divider",
            }}
          >
            <Typography variant="h6">{t("chatbot.title")}</Typography>
            <IconButton onClick={() => setOpen(false)} aria-label="close">
              <CloseIcon />
            </IconButton>
          </Box>

          <Box sx={{ p: 1.5, flex: 1, overflow: "auto", bgcolor: "action.hover" }}>
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
              {t("chatbot.hint")}
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mb: 2 }}>
              {QUICK.map((q) => (
                <Chip key={q} size="small" label={q} onClick={() => send(q)} />
              ))}
            </Box>
            {messages.map((msg, i) => (
              <Paper
                key={i}
                sx={{
                  p: 1.5,
                  mb: 1,
                  ml: msg.role === "user" ? 2 : 0,
                  mr: msg.role === "user" ? 0 : 2,
                  bgcolor: msg.role === "user" ? "primary.light" : "background.paper",
                }}
              >
                <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                  {msg.text}
                </Typography>
              </Paper>
            ))}
            {loading && (
              <Typography variant="caption" color="text.secondary">
                …
              </Typography>
            )}
            <div ref={bottomRef} />
          </Box>

          <Box sx={{ p: 2, borderTop: 1, borderColor: "divider", display: "flex", gap: 1 }}>
            <TextField
              fullWidth
              size="small"
              placeholder={t("chatbot.placeholder")}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), send())}
              disabled={loading}
            />
            <IconButton color="primary" onClick={() => send()} disabled={loading}>
              <SendIcon />
            </IconButton>
          </Box>
        </Box>
      </Drawer>
    </>
  );
}
