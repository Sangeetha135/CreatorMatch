import React, { useState, useEffect } from "react";
import { Button, CircularProgress } from "@mui/material";
import { Person, PersonAdd } from "@mui/icons-material";
import followService from "../../services/followService";
import { useAuth } from "../../contexts/AuthContext";
import "./FollowButton.css";

const FollowButton = ({
  userId,
  userName,
  onFollowChange,
  size = "medium",
  sx: sxProp,
}) => {
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    checkFollowStatus();
  }, [userId]);

  const checkFollowStatus = async () => {
    if (!userId || !user || userId === user._id) {
      setCheckingStatus(false);
      return;
    }

    try {
      setCheckingStatus(true);
      const status = await followService.getFollowStatus(userId);
      setIsFollowing(status.isFollowing);
    } catch (error) {
      console.error("Error checking follow status:", error);
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!user || userId === user._id) return;

    setLoading(true);
    try {
      if (isFollowing) {
        await followService.unfollowUser(userId);
        setIsFollowing(false);
      } else {
        await followService.followUser(userId);
        setIsFollowing(true);
      }

      // Notify parent component about the follow state change
      if (onFollowChange) {
        onFollowChange(!isFollowing);
      }
    } catch (error) {
      console.error("Error toggling follow:", error);
      // Could add a toast notification here
    } finally {
      setLoading(false);
    }
  };

  // Don't show the button if it's the user's own profile
  if (!user || userId === user._id || checkingStatus) {
    return checkingStatus ? <CircularProgress size={24} /> : null;
  }

  return (
    <Button
      variant={isFollowing ? "outlined" : "contained"}
      color="primary"
      size={size}
      onClick={handleFollowToggle}
      disabled={loading}
      startIcon={
        loading ? (
          <CircularProgress size={size === "small" ? 12 : 16} />
        ) : isFollowing ? (
          <Person fontSize={size === "small" ? "small" : "medium"} />
        ) : (
          <PersonAdd fontSize={size === "small" ? "small" : "medium"} />
        )
      }
      className={`follow-button ${
        isFollowing ? "following" : "follow"
      } ${size}`}
      sx={{
        minWidth: size === "small" ? "80px" : "120px",
        fontSize: size === "small" ? "0.75rem" : "0.875rem",
        padding: size === "small" ? "4px 12px" : "6px 16px",
        ...sxProp,
      }}
    >
      {loading ? "" : isFollowing ? "Following" : "Follow"}
    </Button>
  );
};

export default FollowButton;
