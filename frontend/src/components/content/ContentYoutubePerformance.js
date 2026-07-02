import React, { useState } from "react";
import {
  Box,
  Typography,
  Chip,
  IconButton,
  Tooltip,
  Collapse,
  alpha,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  Refresh as RefreshIcon,
  YouTube as YouTubeIcon,
} from "@mui/icons-material";
import { formatDistanceToNow } from "date-fns";
import { syncYoutubeMetrics } from "../../services/contentService";
import { contentShowsYoutubeAnalytics } from "../../utils/contentYoutube";

function formatCount(n) {
  const v = Number(n || 0);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  return v.toLocaleString();
}

/**
 * Compact, optional expand — YouTube public stats for a campaign submission.
 */
export default function ContentYoutubePerformance({
  content,
  onUpdated,
  defaultExpanded = false,
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [busy, setBusy] = useState(false);

  if (!contentShowsYoutubeAnalytics(content)) return null;

  const watchUrl =
    content.publishedYoutubeUrl ||
    (content.urlType === "youtube" ? content.contentUrl : null);

  const m = content.metrics || {};
  const last = content.metricsSync?.lastSyncedAt;
  const err = content.metricsSync?.lastError;

  const handleRefresh = async (e) => {
    e?.stopPropagation?.();
    try {
      setBusy(true);
      const data = await syncYoutubeMetrics(content._id);
      if (data?.content && onUpdated) {
        onUpdated(data.content);
      }
    } catch (e2) {
      console.warn(e2);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box
      sx={{
        py: 1,
        px: 1.5,
        bgcolor: (theme) => alpha(theme.palette.error.main, 0.04),
        borderTop: "1px solid",
        borderColor: "divider",
      }}
    >
      <Box
        onClick={() => setExpanded((e) => !e)}
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          cursor: "pointer",
          userSelect: "none",
        }}
      >
        <YouTubeIcon color="error" fontSize="small" />
        <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
          Video performance
          {content.videoTitle ? (
            <Typography
              component="span"
              variant="caption"
              display="block"
              color="text.primary"
              sx={{ fontWeight: 500, mt: 0.25 }}
              noWrap
            >
              {content.videoTitle}
            </Typography>
          ) : null}
        </Typography>
        <Chip
          size="small"
          label={`${formatCount(m.views)} views`}
          sx={{ height: 22, "& .MuiChip-label": { px: 1, fontSize: "0.7rem" } }}
        />
        <Tooltip title="Refresh from YouTube">
          <span>
            <IconButton
              size="small"
              onClick={handleRefresh}
              disabled={busy}
              aria-label="Refresh YouTube stats"
            >
              <RefreshIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <ExpandMoreIcon
          fontSize="small"
          sx={{
            transform: expanded ? "rotate(180deg)" : "none",
            transition: "transform 0.2s",
            color: "text.secondary",
          }}
        />
      </Box>

      <Collapse in={expanded}>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 1, pl: 0.5 }}>
          <Chip size="small" variant="outlined" label={`${formatCount(m.likes)} likes`} />
          <Chip size="small" variant="outlined" label={`${formatCount(m.comments)} comments`} />
          {watchUrl ? (
            <Typography variant="caption" sx={{ width: "100%", mt: 0.5 }}>
              <a href={watchUrl} target="_blank" rel="noopener noreferrer">
                Open on YouTube
              </a>
            </Typography>
          ) : null}
          {last ? (
            <Typography variant="caption" color="text.secondary" sx={{ width: "100%", mt: 0.5 }}>
              Updated {formatDistanceToNow(new Date(last), { addSuffix: true })}
            </Typography>
          ) : (
            <Typography variant="caption" color="text.secondary" sx={{ width: "100%", mt: 0.5 }}>
              Tap refresh to pull latest public stats (server needs a YouTube Data API key).
            </Typography>
          )}
          {err ? (
            <Typography variant="caption" color="warning.main" sx={{ width: "100%" }}>
              {err}
            </Typography>
          ) : null}
        </Box>
      </Collapse>
    </Box>
  );
}
