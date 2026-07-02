import React from "react";
import { Avatar, Box, Paper, Typography } from "@mui/material";
import { format } from "date-fns";

export default function MessageBubble({
  isMine,
  children,
  createdAt,
  statusIcon,
  avatarSrc,
  avatarAlt,
}) {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "row",
        justifyContent: isMine ? "flex-end" : "flex-start",
        gap: 1,
        mb: 1,
      }}
    >
      {!isMine ? (
        <Avatar src={avatarSrc} alt={avatarAlt} sx={{ width: 28, height: 28, mt: 0.25 }} />
      ) : null}

      <Box sx={{ display: "flex", flexDirection: "column", alignItems: isMine ? "flex-end" : "flex-start" }}>
        <Paper
          sx={{
            px: 1.5,
            py: 1,
            borderRadius: 2,
            bgcolor: isMine ? "primary.main" : "grey.100",
            color: isMine ? "primary.contrastText" : "text.primary",
            maxWidth: "70%",
            boxShadow: "0 1px 2px rgba(0,0,0,0.08)",
            "& .MuiTypography-root": { color: "inherit" },
          }}
        >
          {children}
        </Paper>
        <Box
          sx={{
            mt: 0.25,
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            opacity: 0.75,
          }}
        >
          <Typography variant="caption">
            {createdAt ? format(new Date(createdAt), "HH:mm") : ""}
          </Typography>
          {isMine ? statusIcon : null}
        </Box>
      </Box>

      {isMine ? (
        <Avatar src={avatarSrc} alt={avatarAlt} sx={{ width: 24, height: 24, mt: 0.4 }} />
      ) : null}
    </Box>
  );
}

