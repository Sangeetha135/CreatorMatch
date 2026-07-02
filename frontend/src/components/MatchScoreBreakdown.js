import React from "react";
import {
  Box,
  Typography,
  LinearProgress,
  Tooltip,
  Paper,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";

const criteriaLabels = {
  category: "Content category",
  subscribers: "Subscribers",
  views: "Average views",
  platforms: "Platforms",
  location: "Location",
};

const MatchScoreBreakdown = ({ breakdown }) => {
  const entries = Object.entries(breakdown || {}).filter(
    ([, data]) => data && data.max > 0
  );

  if (entries.length === 0) {
    return (
      <Paper sx={{ p: 2, mt: 2 }}>
        <Typography variant="body2" color="text.secondary">
          No weighted criteria for this campaign (e.g. open targeting). Match
          score reflects overall profile fit when requirements are set.
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper sx={{ p: 2, mt: 2 }}>
      <Typography variant="subtitle1" gutterBottom>
        Match score breakdown
      </Typography>
      {entries.map(([criterion, data]) => {
        const ratio = data.max ? data.score / data.max : 0;
        const strong = ratio >= 0.85;
        const partial = ratio >= 0.35 && ratio < 0.85;
        const barColor = strong
          ? "success.main"
          : partial
            ? "warning.main"
            : "error.main";

        return (
          <Box key={criterion} sx={{ mb: 1.5 }}>
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                mb: 0.5,
                alignItems: "center",
              }}
            >
              <Typography variant="body2" color="text.secondary">
                {criteriaLabels[criterion] || criterion}
              </Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <Typography variant="body2" color="text.secondary">
                  {data.score}/{data.max}
                </Typography>
                {data.detail && (
                  <Tooltip title={data.detail}>
                    <HelpOutlineIcon
                      sx={{ fontSize: 16, color: "text.disabled" }}
                    />
                  </Tooltip>
                )}
                {data.matched ? (
                  <Tooltip title="Target met">
                    <CheckCircleIcon color="success" sx={{ fontSize: 16 }} />
                  </Tooltip>
                ) : (
                  <Tooltip title="Partial or no match">
                    <CancelIcon color="disabled" sx={{ fontSize: 16 }} />
                  </Tooltip>
                )}
              </Box>
            </Box>
            <LinearProgress
              variant="determinate"
              value={Math.min(100, ratio * 100)}
              sx={{
                height: 6,
                borderRadius: 1,
                bgcolor: "action.hover",
                "& .MuiLinearProgress-bar": { bgcolor: barColor },
              }}
            />
          </Box>
        );
      })}
    </Paper>
  );
};

export default MatchScoreBreakdown;
