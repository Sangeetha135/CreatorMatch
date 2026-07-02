import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Tabs,
  Tab,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Avatar,
  Paper,
  CircularProgress,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
} from "@mui/material";
import { Person, Business, Close as CloseIcon } from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import followService from "../../services/followService";
import FollowButton from "../FollowButton";
import "./FollowList.css";

function capitalizeRole(role) {
  if (!role) return "";
  return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
}

const FollowList = ({
  userId,
  userName,
  followersOnly = false,
  followersPreviewLimit = 3,
}) => {
  const [activeTab, setActiveTab] = useState(0);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    loadFollowData();
  }, [userId]);

  const loadFollowData = async () => {
    if (!userId) return;

    setLoading(true);
    setError(null);

    try {
      const [followersData, followingData] = await Promise.all([
        followService.getFollowers(userId),
        followService.getFollowing(userId),
      ]);

      setFollowers(followersData.followers || []);
      setFollowing(followingData.following || []);
    } catch (err) {
      console.error("Error loading follow data:", err);
      setError("Failed to load followers and following data");
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (event, newValue) => {
    setActiveTab(newValue);
  };

  const handleUserClick = (user) => {
    navigate(`/profile/${user._id}`);
  };

  const renderBrandFollowerRow = (rowUser, { isLastInList = false } = {}) => (
    <Box
      key={rowUser._id}
      sx={{
        display: "flex",
        alignItems: "flex-start",
        gap: 1.5,
        px: 2,
        py: 1.75,
        borderBottom: isLastInList ? "none" : 1,
        borderColor: "divider",
      }}
    >
      <Avatar
        src={rowUser.profilePictureUrl}
        alt={rowUser.name}
        sx={{ width: 48, height: 48, flexShrink: 0 }}
      >
        {!rowUser.profilePictureUrl && rowUser.name?.[0]}
      </Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 0.5,
            rowGap: 0.25,
          }}
        >
          <Typography
            variant="body1"
            fontWeight={700}
            onClick={() => handleUserClick(rowUser)}
            sx={{
              cursor: "pointer",
              "&:hover": { textDecoration: "underline", color: "primary.main" },
            }}
          >
            {rowUser.name}
          </Typography>
          {rowUser.location?.trim() && (
            <>
              <Typography
                component="span"
                variant="caption"
                sx={{ color: "text.secondary", px: 0.25 }}
              >
                ·
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {rowUser.location}
              </Typography>
            </>
          )}
        </Box>
        <Chip
          icon={rowUser.role === "brand" ? <Business sx={{ fontSize: 14 }} /> : <Person sx={{ fontSize: 14 }} />}
          label={capitalizeRole(rowUser.role)}
          size="small"
          className={`role-chip ${rowUser.role}`}
          sx={{ mt: 0.75, height: 22, fontSize: "0.7rem", fontWeight: 600 }}
        />
      </Box>
      <Box sx={{ flexShrink: 0, pt: 0.25 }}>
        <FollowButton
          userId={rowUser._id}
          userName={rowUser.name}
          size="small"
          onFollowChange={() => loadFollowData()}
          sx={{
            textTransform: "uppercase",
            letterSpacing: 0.5,
            fontWeight: 700,
            fontSize: "0.65rem",
            minWidth: 96,
            py: 0.5,
          }}
        />
      </Box>
    </Box>
  );

  const renderUserList = (users) => {
    if (users.length === 0) {
      return (
        <Box className="empty-state">
          <Typography variant="body2" color="textSecondary">
            {activeTab === 0 ? "No followers yet" : "Not following anyone yet"}
          </Typography>
        </Box>
      );
    }

    return (
      <List className="follow-list">
        {users.map((user) => (
          <ListItem key={user._id} className="follow-list-item" divider>
            <ListItemAvatar>
              <Avatar
                src={user.profilePictureUrl}
                alt={user.name}
                className="user-avatar"
              >
                {!user.profilePictureUrl && user.name[0]}
              </Avatar>
            </ListItemAvatar>

            <ListItemText
              className="user-info"
              primary={
                <Box className="user-primary-info">
                  <Typography
                    variant="body1"
                    className="user-name"
                    onClick={() => handleUserClick(user)}
                  >
                    {user.name}
                  </Typography>
                  <Chip
                    icon={user.role === "brand" ? <Business /> : <Person />}
                    label={user.role}
                    size="small"
                    className={`role-chip ${user.role}`}
                  />
                </Box>
              }
              secondary={
                <Box className="user-secondary-info">
                  {user.bio && (
                    <Typography variant="body2" className="user-bio">
                      {user.bio}
                    </Typography>
                  )}
                  {user.location && (
                    <Typography variant="caption" color="textSecondary">
                      📍 {user.location}
                    </Typography>
                  )}
                </Box>
              }
            />

            <Box className="follow-action">
              <FollowButton
                userId={user._id}
                userName={user.name}
                onFollowChange={() => loadFollowData()}
              />
            </Box>
          </ListItem>
        ))}
      </List>
    );
  };

  if (loading) {
    return (
      <Box className="loading-container">
        <CircularProgress />
        <Typography variant="body2" color="textSecondary">
          Loading followers and following...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box className="error-container">
        <Typography variant="body1" color="error">
          {error}
        </Typography>
        <Button onClick={loadFollowData} variant="outlined">
          Try Again
        </Button>
      </Box>
    );
  }

  if (followersOnly) {
    // Which list is active in the embedded card
    const activeList = activeTab === 0 ? followers : following;
    const preview = activeList.slice(0, followersPreviewLimit);
    const hasMore = activeList.length > followersPreviewLimit;
    const modalTitle = activeTab === 0
      ? `All followers (${followers.length})`
      : `All following (${following.length})`;

    return (
      <>
        <Paper
          className="follow-list-container follow-list-embedded"
          elevation={2}
          sx={{ borderRadius: 2, overflow: "hidden" }}
        >
          {/* Tabs header */}
          <Tabs
            value={activeTab}
            onChange={handleTabChange}
            variant="fullWidth"
            indicatorColor="primary"
            textColor="primary"
            sx={{
              borderBottom: 1,
              borderColor: "divider",
              minHeight: 44,
              "& .MuiTab-root": { minHeight: 44, fontWeight: 700, fontSize: "0.82rem" },
            }}
          >
            <Tab label={`Followers (${followers.length})`} />
            <Tab label={`Following (${following.length})`} />
          </Tabs>

          <Box
            className="follow-content follow-brand-preview"
            sx={{ maxHeight: hasMore ? 320 : "none", overflow: "hidden" }}
          >
            {activeList.length === 0 ? (
              <Box className="empty-state">
                <Typography variant="body2" color="text.secondary" sx={{ py: 2, textAlign: "center" }}>
                  {activeTab === 0 ? "No followers yet" : "Not following anyone yet"}
                </Typography>
              </Box>
            ) : (
              <>
                {preview.map((u, idx) =>
                  renderBrandFollowerRow(u, {
                    isLastInList: idx === preview.length - 1,
                  })
                )}
              </>
            )}
          </Box>

          {hasMore && (
            <Box
              sx={{
                borderTop: 1,
                borderColor: "divider",
                py: 1.25,
                textAlign: "center",
                bgcolor: "grey.50",
              }}
            >
              <Button
                variant="text"
                color="primary"
                size="small"
                onClick={() => setModalOpen(true)}
                sx={{ textTransform: "none", fontWeight: 600 }}
              >
                View all {activeTab === 0 ? "followers" : "following"}
              </Button>
            </Box>
          )}
        </Paper>

        <Dialog
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          fullWidth
          maxWidth="sm"
          scroll="paper"
        >
          <DialogTitle
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              pr: 1,
            }}
          >
            <Typography variant="h6" component="span" fontWeight={600}>
              {modalTitle}
            </Typography>
            <IconButton aria-label="close" onClick={() => setModalOpen(false)} size="small">
              <CloseIcon />
            </IconButton>
          </DialogTitle>
          <DialogContent dividers sx={{ px: 0, py: 0 }}>
            <Box sx={{ maxHeight: "min(70vh, 520px)", overflowY: "auto" }}>
              {activeList.map((u, idx) =>
                renderBrandFollowerRow(u, {
                  isLastInList: idx === activeList.length - 1,
                })
              )}
            </Box>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <Paper className="follow-list-container">
      <Box className="follow-tabs">
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="fullWidth"
          indicatorColor="primary"
        >
          <Tab
            label={`Followers (${followers.length})`}
            className="follow-tab"
          />
          <Tab
            label={`Following (${following.length})`}
            className="follow-tab"
          />
        </Tabs>
      </Box>

      <Box className="follow-content">
        {activeTab === 0
          ? renderUserList(followers)
          : renderUserList(following)}
      </Box>
    </Paper>
  );
};

export default FollowList;
