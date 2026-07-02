import React, { useState, useEffect } from "react";
import {
  Modal,
  Box,
  Typography,
  TextField,
  Button,
  Alert,
  IconButton,
  Stack,
  CircularProgress,
} from "@mui/material";
import { Close as CloseIcon } from "@mui/icons-material";
import axios from "../utils/axiosConfig";
import { savePublishedYoutubeUrl } from "../services/contentService";
import { needsPublishedYoutubeLink } from "../utils/contentYoutube";
import {
  normalizeContentUrl,
  isValidHttpUrl,
  contentUrlMatchesUrlType,
} from "../utils/contentUrlValidation";

const style = {
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  width: 520,
  maxWidth: "92vw",
  maxHeight: "90vh",
  bgcolor: "background.paper",
  boxShadow: 24,
  p: 3,
  borderRadius: 2,
  overflowY: "auto",
};

/**
 * After brand approval: creator pastes the public YouTube watch URL for analytics.
 */
export default function AddPublishedYoutubeLinkModal({
  open,
  onClose,
  campaign,
  onSaved,
}) {
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [urls, setUrls] = useState({});
  const [error, setError] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [rowError, setRowError] = useState({});

  useEffect(() => {
    if (!open || !campaign?._id) return undefined;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await axios.get(`/api/content/campaign/${campaign._id}`);
        const list = (res.data || []).filter(needsPublishedYoutubeLink);
        if (!cancelled) {
          setItems(list);
          setUrls({});
          setRowError({});
        }
      } catch (e) {
        if (!cancelled) {
          setError(e.response?.data?.message || "Could not load your submissions");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, campaign?._id]);

  const handleSave = async (contentId) => {
    const raw = (urls[contentId] || "").trim();
    setRowError((r) => ({ ...r, [contentId]: "" }));
    if (!raw) {
      setRowError((r) => ({ ...r, [contentId]: "Enter a YouTube URL" }));
      return;
    }
    const normalized = normalizeContentUrl(raw);
    if (!normalized || !isValidHttpUrl(raw) || !contentUrlMatchesUrlType(raw, "youtube")) {
      setRowError((r) => ({
        ...r,
        [contentId]: "Use a valid YouTube video link (watch, shorts, or youtu.be).",
      }));
      return;
    }
    try {
      setSavingId(contentId);
      await savePublishedYoutubeUrl(contentId, normalized);
      onSaved?.();
      setItems((prev) => prev.filter((x) => String(x._id) !== String(contentId)));
      setUrls((u) => {
        const next = { ...u };
        delete next[contentId];
        return next;
      });
    } catch (e) {
      const msg =
        typeof e === "string" ? e : e?.response?.data?.message || e?.message || "Could not save";
      setRowError((r) => ({
        ...r,
        [contentId]: msg,
      }));
    } finally {
      setSavingId(null);
    }
  };

  const handleClose = () => {
    if (!savingId) {
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={handleClose}>
      <Box sx={style}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 2 }}>
          <Typography variant="h6" component="h2">
            Public YouTube link
          </Typography>
          <IconButton size="small" onClick={handleClose} disabled={!!savingId}>
            <CloseIcon />
          </IconButton>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          For: <strong>{campaign?.title}</strong>
          <br />
          This campaign requires{" "}
          <strong>{Math.max(1, Number(campaign?.numberOfDeliverables) || 1)}</strong> deliverable(s). Each approved
          deliverable gets its own <strong>public YouTube link</strong> below (one video per approval — same count as
          deliverables).
          <br />
          <br />
          Add the link only after the video is <strong>live on YouTube</strong> (watch or Shorts URL).
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress size={32} />
          </Box>
        ) : items.length === 0 ? (
          <Alert severity="success">
            Nothing pending. When the brand approves a deliverable that wasn&apos;t submitted as YouTube, you&apos;ll
            add your video link here.
          </Alert>
        ) : (
          <Stack spacing={2}>
            {items.map((c) => (
              <Box
                key={c._id}
                sx={{
                  p: 2,
                  border: "1px solid",
                  borderColor: "divider",
                  borderRadius: 1,
                }}
              >
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                  Approved deliverable · submitted {c.submittedAt ? new Date(c.submittedAt).toLocaleDateString() : "—"}
                </Typography>
                <Typography variant="body2" color="text.secondary" noWrap sx={{ mb: 1 }}>
                  Review link:{" "}
                  <a href={c.contentUrl} target="_blank" rel="noopener noreferrer">
                    Open
                  </a>
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  label="YouTube video URL"
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={urls[c._id] || ""}
                  onChange={(e) =>
                    setUrls((prev) => ({ ...prev, [c._id]: e.target.value }))
                  }
                  error={!!rowError[c._id]}
                  helperText={rowError[c._id]}
                />
                <Button
                  variant="contained"
                  size="small"
                  sx={{ mt: 1 }}
                  disabled={savingId === c._id}
                  onClick={() => handleSave(c._id)}
                  startIcon={savingId === c._id ? <CircularProgress size={16} /> : null}
                >
                  {savingId === c._id ? "Saving…" : "Save & fetch stats"}
                </Button>
              </Box>
            ))}
          </Stack>
        )}

        <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2 }}>
          <Button onClick={handleClose} disabled={!!savingId}>
            Close
          </Button>
        </Box>
      </Box>
    </Modal>
  );
}
