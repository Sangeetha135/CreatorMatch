import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Snackbar, Alert, Box } from "@mui/material";
import axios from "axios";
import { useUnread } from "../context/UnreadContext";

/**
 * Shows a bottom-right toast for ~10s when a new notification arrives (socket).
 * Click navigates to /notifications.
 */
export default function NotificationToast() {
  const navigate = useNavigate();
  const { socket } = useUnread();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");

  const fetchLatest = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      const { data } = await axios.get("/api/notifications", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const first = Array.isArray(data) && data[0];
      if (first) {
        setMsg(`${first.title}: ${first.message}`);
        setOpen(true);
      }
    } catch {
      setMsg("You have a new notification");
      setOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = () => {
      fetchLatest();
    };
    socket.on("newNotification", onNew);
    return () => socket.off("newNotification", onNew);
  }, [socket, fetchLatest]);

  const goNotifications = () => {
    setOpen(false);
    navigate("/notifications");
  };

  return (
    <Snackbar
      open={open}
      autoHideDuration={10000}
      onClose={() => setOpen(false)}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      sx={{ bottom: { xs: 16 }, right: { xs: 16 } }}
    >
      <Box onClick={goNotifications} sx={{ cursor: "pointer", width: "100%" }}>
        <Alert severity="info" variant="filled" sx={{ width: "100%" }}>
          {msg || "New notification"}
        </Alert>
      </Box>
    </Snackbar>
  );
}
