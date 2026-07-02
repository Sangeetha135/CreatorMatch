import React, { useState, useEffect, useCallback } from "react";
import useAutoRefresh from "../hooks/useAutoRefresh";
import {
  Box,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Typography,
  Badge,
  Paper,
  CircularProgress,
  Chip,
} from "@mui/material";
import {
  CheckCircleOutline as ReadIcon,
  RadioButtonUnchecked as UnreadIcon,
  Campaign as CampaignIcon,
} from "@mui/icons-material";
import { format, isToday, isYesterday } from "date-fns";
import { Link as RouterLink } from "react-router-dom";
import axios from "axios";

const ChatList = ({ onSelectChat, selectedChat, searchQuery, filter, sx }) => {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem("token");

  const fetchConversations = useCallback(async () => {
    try {
      const response = await axios.get("/api/messages/conversations", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setConversations(response.data);
      setLoading(false);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchConversations(); }, [fetchConversations]);
  useAutoRefresh(fetchConversations, 300000);

  const formatMessageDate = (date) => {
    if (isToday(new Date(date))) {
      return format(new Date(date), "HH:mm");
    } else if (isYesterday(new Date(date))) {
      return "Yesterday";
    } else {
      return format(new Date(date), "MMM d");
    }
  };

  const filteredConversations = conversations
    .filter((conversation) => {
      if (searchQuery) {
        const searchLower = searchQuery.toLowerCase();
        return (
          conversation.otherUser.name.toLowerCase().includes(searchLower) ||
          conversation.campaignTitle?.toLowerCase().includes(searchLower) ||
          (conversation.lastMessage?.content || "")
            .toLowerCase()
            .includes(searchLower)
        );
      }
      return true;
    })
    .filter((conversation) => {
      const unread = conversation.unreadCount ?? 0;
      switch (filter) {
        case "unread":
          return unread > 0;
        case "active":
          return Boolean(conversation.lastMessage);
        default:
          return true;
      }
    });

  if (loading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="200px"
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Paper elevation={0} sx={{ height: "100%", overflow: "auto", borderRadius: 0, ...sx }}>
      <List disablePadding>
        {filteredConversations.map((conversation) => (
          <ListItem
            key={
              conversation._id ||
              `${conversation.otherUser?._id}-${conversation.campaignId}`
            }
            button
            onClick={() => onSelectChat(conversation)}
            selected={selectedChat?._id === conversation.otherUser?._id}
            sx={{
              px: 1.5,
              py: 1.25,
              transition: "background-color 160ms ease",
              "&:hover": { backgroundColor: "action.hover" },
              "&.Mui-selected": {
                backgroundColor: "rgba(25, 118, 210, 0.10)",
                "&:hover": {
                  backgroundColor: "rgba(25, 118, 210, 0.14)",
                },
              },
            }}
          >
            <ListItemAvatar>
              <Badge
                color="error"
                badgeContent={conversation.unreadCount ?? 0}
                invisible={!(conversation.unreadCount > 0)}
              >
                <Avatar
                  src={
                    conversation.otherUser.profilePictureUrl ||
                    conversation.otherUser.profileImage
                  }
                  alt={conversation.otherUser.name}
                />
              </Badge>
            </ListItemAvatar>
            <ListItemText
              primary={
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <Typography variant="subtitle2" noWrap>
                    {conversation.otherUser.name}
                  </Typography>
                  {conversation.campaignTitle && conversation.campaignId && (
                    <Chip
                      component={RouterLink}
                      to={`/campaigns/${conversation.campaignId}`}
                      icon={<CampaignIcon sx={{ fontSize: 16 }} />}
                      label={conversation.campaignTitle}
                      size="small"
                      variant="outlined"
                      sx={{ maxWidth: 120 }}
                      onClick={(e) => e.stopPropagation()}
                      clickable
                    />
                  )}
                  {conversation.campaignTitle && !conversation.campaignId && (
                    <Chip
                      icon={<CampaignIcon sx={{ fontSize: 16 }} />}
                      label={conversation.campaignTitle}
                      size="small"
                      variant="outlined"
                      sx={{ maxWidth: 120 }}
                    />
                  )}
                </Box>
              }
              secondary={
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  {conversation.lastMessage?.read ? (
                    <ReadIcon sx={{ fontSize: 12, color: "success.main" }} />
                  ) : (
                    <UnreadIcon
                      sx={{ fontSize: 12, color: "text.secondary" }}
                    />
                  )}
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    noWrap
                    sx={{ flex: 1 }}
                  >
                    {conversation.lastMessage?.content || "No messages yet"}
                  </Typography>
                </Box>
              }
            />
            {conversation.lastMessage && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ minWidth: 50, textAlign: "right" }}
              >
                {formatMessageDate(conversation.lastMessage.createdAt)}
              </Typography>
            )}
          </ListItem>
        ))}
        {filteredConversations.length === 0 && (
          <Box sx={{ p: 3, textAlign: "center" }}>
            <Typography variant="body2" color="text.secondary">
              {searchQuery
                ? "No conversations match your search"
                : filter === "unread"
                ? "No unread messages"
                : filter === "active"
                ? "No active conversations"
                : "No conversations yet"}
            </Typography>
          </Box>
        )}
      </List>
    </Paper>
  );
};

export default ChatList;
