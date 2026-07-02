import React, { useState, useEffect, useCallback } from "react";
import {
  Typography,
  Box,
  Paper,
  TextField,
  InputAdornment,
  IconButton,
  Tabs,
  Tab,
  useTheme,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  CircularProgress,
  Link,
  Chip,
} from "@mui/material";
import {
  Search as SearchIcon,
  FilterList as FilterListIcon,
  Add as AddIcon,
  SupportAgent as SupportAgentIcon,
} from "@mui/icons-material";
import ChatList from "../components/ChatList";
import Chat from "../components/Chat";
import axios from "axios";
import { Link as RouterLink } from "react-router-dom";
import { useSelector } from "react-redux";
import { useUnread } from "../context/UnreadContext";
import io from "socket.io-client";
import useMediaQuery from "@mui/material/useMediaQuery";

const Messages = () => {
  const [selectedChat, setSelectedChat] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState(0);
  const [newMessageDialog, setNewMessageDialog] = useState(false);
  const [campaigns, setCampaigns] = useState([]);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [campaignUsers, setCampaignUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [socket, setSocket] = useState(null);
  // Admin user search state
  const [adminUserSearch, setAdminUserSearch] = useState("");
  const [adminUserResults, setAdminUserResults] = useState([]);
  const [adminUserSearchLoading, setAdminUserSearchLoading] = useState(false);
  const theme = useTheme();
  const { user } = useSelector((state) => state.auth);
  const { fetchUnreadMessageCount } = useUnread();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    // Initialize socket connection
    const newSocket = io("http://localhost:5000", {
      auth: { token: localStorage.getItem("token") },
    });

    setSocket(newSocket);

    // Listen for new messages
    newSocket.on("newMessage", async (data) => {
      if (!selectedChat || data.senderId !== selectedChat._id) {
        await fetchUnreadMessageCount();
      }
    });

    // Listen for message read events
    newSocket.on("messagesRead", async () => {
      await fetchUnreadMessageCount();
    });

    // Cleanup on unmount
    return () => {
      if (newSocket) {
        newSocket.disconnect();
      }
    };
  }, [selectedChat, fetchUnreadMessageCount]);

  useEffect(() => {
    // Fetch campaigns when dialog opens
    if (newMessageDialog) {
      fetchCampaigns();
    }
  }, [newMessageDialog]);

  const fetchCampaigns = async () => {
    setLoading(true);
    try {
      const response = await axios.get("/api/campaigns", {
        params: { status: "active" },
      });
      setCampaigns(response.data);
    } catch (error) {
      console.error("Error fetching campaigns:", error);
    }
    setLoading(false);
  };

  const fetchCampaignUsers = async (campaignId) => {
    setLoading(true);
    try {
      const response = await axios.get(`/api/campaigns/${campaignId}/users`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        params: {
          role: user.role === "brand" ? "influencer" : "brand",
        },
      });
      setCampaignUsers(response.data);
    } catch (error) {
      console.error("Error fetching campaign users:", error);
      alert("Failed to load users. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Admin: search users to start a new support conversation
  const searchAdminUsers = useCallback(async (q) => {
    if (!q || q.trim().length < 2) {
      setAdminUserResults([]);
      return;
    }
    setAdminUserSearchLoading(true);
    try {
      const res = await axios.get(`/api/messages/search-users?q=${encodeURIComponent(q)}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      setAdminUserResults(res.data);
    } catch {
      setAdminUserResults([]);
    } finally {
      setAdminUserSearchLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => searchAdminUsers(adminUserSearch), 300);
    return () => clearTimeout(t);
  }, [adminUserSearch, searchAdminUsers]);

  const handleSelectChat = (conversation) => {
    const ou = conversation.otherUser;
    setSelectedChat({
      _id: ou._id,
      name: ou.name,
      profileImage: ou.profileImage,
      profilePictureUrl: ou.profilePictureUrl,
      campaignId: conversation.isAdminSupport ? "admin-support" : conversation.campaignId,
      campaignTitle: conversation.campaignTitle,
      isAdminSupport: conversation.isAdminSupport,
    });

    if (conversation.unreadCount > 0) {
      markMessagesAsRead(conversation.otherUser._id, conversation.isAdminSupport ? "admin-support" : conversation.campaignId);
    }
  };

  const markMessagesAsRead = async (otherUserId, campaignId) => {
    try {
      await axios.post(
        "/api/messages/mark-read",
        {
          otherUserId,
          campaignId,
        },
        {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        }
      );

      if (socket) {
        socket.emit("markMessagesRead", { otherUserId, campaignId });
      }

      await fetchUnreadMessageCount();
    } catch (error) {
      console.error("Error marking messages as read:", error);
    }
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const handleNewMessage = () => {
    setNewMessageDialog(true);
    setAdminUserSearch("");
    setAdminUserResults([]);
  };

  const handleCloseDialog = () => {
    setNewMessageDialog(false);
    setSelectedCampaign(null);
    setCampaignUsers([]);
    setAdminUserSearch("");
    setAdminUserResults([]);
  };

  const handleAdminStartChat = (targetUser) => {
    setSelectedChat({
      _id: targetUser._id,
      name: targetUser.name,
      profilePictureUrl: targetUser.profilePictureUrl,
      campaignId: "admin-support",
      campaignTitle: "Admin Support",
      isAdminSupport: true,
    });
    handleCloseDialog();
  };

  const handleCampaignSelect = (campaign) => {
    setSelectedCampaign(campaign);
    fetchCampaignUsers(campaign._id);
  };

  const handleStartChat = (selectedUser) => {
    handleSelectChat({
      otherUser: {
        _id: selectedUser._id,
        name: selectedUser.name,
        profileImage: selectedUser.profileImage,
        profilePictureUrl: selectedUser.profilePictureUrl,
      },
      campaignId: selectedCampaign._id,
      campaignTitle: selectedCampaign.title,
    });
    handleCloseDialog();
  };

  return (
    <Box
      sx={{
        height: "calc(100vh - 60px)",
        overflow: "hidden",
        bgcolor: "#f0f2f5",
        px: { xs: 0, sm: 1.5 },
        py: { xs: 0, sm: 1.5 },
      }}
    >
      <Box
        sx={{
          height: "100%",
          display: "flex",
          gap: { xs: 1, sm: 1.5 },
          minHeight: 0,
        }}
      >
        {/* LEFT: sidebar (30%) */}
        <Box
          sx={{
            width: { xs: "100%", md: "30%" },
            maxWidth: { md: 420 },
            minWidth: { md: 320 },
            display: { xs: selectedChat ? "none" : "flex", md: "flex" },
            flexDirection: "column",
            bgcolor: "background.paper",
            border: "none",
            borderRadius: { xs: 0, sm: 2 },
            overflow: "hidden",
            boxShadow: { xs: "none", sm: "0 2px 14px rgba(0,0,0,0.06)" },
          }}
        >
          <Box
            sx={{
              position: "sticky",
              top: 0,
              zIndex: 2,
              p: 1.25,
              bgcolor: "background.paper",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 600 }}>
                Messages
              </Typography>
              <Button
                variant="contained"
                startIcon={isAdmin ? <SupportAgentIcon /> : <AddIcon />}
                onClick={handleNewMessage}
                sx={{ textTransform: "none", borderRadius: 2, fontWeight: 600 }}
              >
                {isAdmin ? "Message User" : "New Message"}
              </Button>
            </Box>

            <TextField
              fullWidth
              size="small"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon color="action" />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton size="small">
                      <FilterListIcon color="action" />
                    </IconButton>
                  </InputAdornment>
                ),
              }}
              sx={{
                "& .MuiOutlinedInput-root": { borderRadius: 999, bgcolor: "grey.50" },
                mb: 1,
              }}
            />

            <Tabs
              value={activeTab}
              onChange={handleTabChange}
              variant="fullWidth"
              sx={{
                minHeight: 36,
                "& .MuiTab-root": {
                  minHeight: 36,
                  textTransform: "none",
                  fontWeight: 600,
                  fontSize: 13,
                },
              }}
            >
              <Tab label="All" />
              <Tab label="Unread" />
              <Tab label="Active" />
            </Tabs>
          </Box>

          <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
            <ChatList
              onSelectChat={handleSelectChat}
              selectedChat={selectedChat}
              searchQuery={searchQuery}
              filter={activeTab === 1 ? "unread" : activeTab === 2 ? "active" : "all"}
            />
          </Box>
        </Box>

        {/* RIGHT: chat (70%) */}
        <Box
          sx={{
            flex: 1,
            width: { xs: "100%", md: "70%" },
            display: { xs: selectedChat ? "flex" : "none", md: "flex" },
            flexDirection: "column",
            minWidth: 0,
            bgcolor: "background.paper",
            border: "none",
            borderRadius: { xs: 0, sm: 2 },
            overflow: "hidden",
            boxShadow: { xs: "none", sm: "0 2px 14px rgba(0,0,0,0.06)" },
          }}
        >
          {selectedChat ? (
            <Box sx={{ flex: 1, minHeight: 0 }}>
              <Chat
                campaignId={selectedChat.campaignId}
                otherUser={selectedChat}
                campaignTitle={selectedChat.campaignTitle}
                onBack={isMobile ? () => setSelectedChat(null) : undefined}
              />
            </Box>
          ) : (
            <Box
              sx={{
                flex: 1,
                minHeight: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                bgcolor: "#efeae2",
                p: 3,
              }}
            >
              <Typography variant="h6" sx={{ fontWeight: 500 }} gutterBottom>
                Select a conversation
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {isAdmin
                  ? "Messages from users who contacted admin will appear here."
                  : "Your messages with brands and creators will appear here."}
              </Typography>
              <Button
                variant="contained"
                startIcon={isAdmin ? <SupportAgentIcon /> : <AddIcon />}
                onClick={handleNewMessage}
                sx={{ mt: 2, textTransform: "none", fontWeight: 500, borderRadius: 2 }}
              >
                {isAdmin ? "Message a User" : "Start New Conversation"}
              </Button>
            </Box>
          )}
        </Box>
      </Box>

      {/* New Message Dialog */}
      <Dialog
        open={newMessageDialog}
        onClose={handleCloseDialog}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {isAdmin ? (
            <>
              <SupportAgentIcon color="primary" />
              New Admin Message
            </>
          ) : "New Message"}
        </DialogTitle>
        <DialogContent>
          {isAdmin ? (
            /* Admin: search for any user */
            <>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2 }}>
                Search for a user to start a conversation:
              </Typography>
              <TextField
                fullWidth
                size="small"
                placeholder="Search by name or email..."
                value={adminUserSearch}
                onChange={(e) => setAdminUserSearch(e.target.value)}
                autoFocus
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon color="action" />
                    </InputAdornment>
                  ),
                  endAdornment: adminUserSearchLoading ? (
                    <InputAdornment position="end">
                      <CircularProgress size={18} />
                    </InputAdornment>
                  ) : null,
                }}
                sx={{ mb: 1 }}
              />
              <List disablePadding>
                {adminUserResults.map((u) => (
                  <ListItem
                    key={u._id}
                    button
                    onClick={() => handleAdminStartChat(u)}
                    sx={{
                      borderRadius: 1,
                      mb: 0.5,
                      "&:hover": { backgroundColor: "action.hover" },
                    }}
                  >
                    <ListItemAvatar>
                      <Avatar
                        src={u.profilePictureUrl}
                        alt={u.name}
                        sx={{ width: 38, height: 38 }}
                      />
                    </ListItemAvatar>
                    <ListItemText
                      primary={u.name}
                      secondary={u.email}
                    />
                    <Chip
                      label={u.role}
                      size="small"
                      variant="outlined"
                      color={u.role === "brand" ? "primary" : "secondary"}
                      sx={{ textTransform: "capitalize" }}
                    />
                  </ListItem>
                ))}
                {adminUserSearch.length >= 2 && !adminUserSearchLoading && adminUserResults.length === 0 && (
                  <Box sx={{ py: 2, textAlign: "center" }}>
                    <Typography variant="body2" color="text.secondary">No users found</Typography>
                  </Box>
                )}
              </List>
            </>
          ) : !selectedCampaign ? (
            /* Non-admin: pick a campaign first */
            <>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2 }}>
                Select a campaign to start messaging:
              </Typography>
              {loading ? (
                <Box sx={{ display: "flex", justifyContent: "center", p: 3 }}>
                  <CircularProgress />
                </Box>
              ) : (
                <List>
                  {campaigns.map((campaign) => (
                    <ListItem
                      key={campaign._id}
                      button
                      onClick={() => handleCampaignSelect(campaign)}
                    >
                      <ListItemText
                        primary={
                          <Link
                            component={RouterLink}
                            to={`/campaigns/${campaign._id}`}
                            onClick={(e) => e.stopPropagation()}
                            sx={{ fontWeight: 500 }}
                          >
                            {campaign.title}
                          </Link>
                        }
                        secondary={`Created on ${new Date(campaign.createdAt).toLocaleDateString()}`}
                      />
                    </ListItem>
                  ))}
                </List>
              )}
            </>
          ) : (
            /* Non-admin: pick a user from campaign */
            <>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2 }}>
                Select a {user.role === "brand" ? "creator" : "brand"} to message:
              </Typography>
              {loading ? (
                <Box sx={{ display: "flex", justifyContent: "center", p: 3 }}>
                  <CircularProgress />
                </Box>
              ) : campaignUsers.length > 0 ? (
                <List>
                  {campaignUsers.map((campaignUser) => (
                    <ListItem
                      key={campaignUser._id}
                      button
                      onClick={() => handleStartChat(campaignUser)}
                      sx={{
                        borderRadius: 1,
                        mb: 1,
                        "&:hover": { backgroundColor: "rgba(25, 118, 210, 0.08)" },
                      }}
                    >
                      <ListItemAvatar>
                        <Avatar src={campaignUser.profileImage} />
                      </ListItemAvatar>
                      <ListItemText
                        primary={campaignUser.name}
                        secondary={campaignUser.role === "brand" ? "Brand" : "Creator"}
                      />
                    </ListItem>
                  ))}
                </List>
              ) : (
                <Box sx={{ textAlign: "center", py: 3 }}>
                  <Typography color="text.secondary">
                    No {user.role === "brand" ? "creators" : "brands"} found for this campaign
                  </Typography>
                </Box>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions>
          {!isAdmin && selectedCampaign && (
            <Button onClick={() => setSelectedCampaign(null)}>Back to Campaigns</Button>
          )}
          <Button onClick={handleCloseDialog}>Cancel</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Messages;
