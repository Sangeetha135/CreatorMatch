import React, { useEffect, useRef, useState } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate, Navigate } from "react-router-dom";
import { mergeUser } from "../../features/auth/authSlice";
import {
  Avatar,
  Box,
  Button,
  Container,
  TextField,
  Typography,
  Paper,
  Stack,
  CircularProgress,
  Alert,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import api from "../../services/api";

const EditInfluencerProfile = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({
    name: "",
    bio: "",
    location: "",
    upiId: "",
    profilePictureUrl: "",
    categories: "",
  });

  useEffect(() => {
    const load = async () => {
      if (!user?.token) {
        setLoading(false);
        return;
      }
      api.defaults.headers.common.Authorization = `Bearer ${user.token}`;
      try {
        const { data } = await api.get("/api/users/profile");
        setForm({
          name: data.name || "",
          bio: data.bio || "",
          location: data.location || "",
          upiId: data.upiId || "",
          profilePictureUrl: data.profilePictureUrl || "",
          categories: Array.isArray(data.categories)
            ? data.categories.join(", ")
            : "",
        });
        setError(null);
      } catch (e) {
        setError(e.response?.data?.message || "Failed to load profile");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user?.token]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("avatar", file);
    setAvatarUploading(true);
    setError(null);
    try {
      if (user?.token) api.defaults.headers.common.Authorization = `Bearer ${user.token}`;
      const { data } = await api.post("/api/users/profile/avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const newUrl = data.profilePictureUrl || data.url || "";
      setForm((prev) => ({ ...prev, profilePictureUrl: newUrl }));
      dispatch(mergeUser({ profilePictureUrl: newUrl, profilePicture: newUrl }));
    } catch (e) {
      setError(e.response?.data?.message || "Failed to upload photo");
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (user?.token) {
        api.defaults.headers.common.Authorization = `Bearer ${user.token}`;
      }
      const categories = form.categories
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
      const { data } = await api.put("/api/users/profile", {
        name: form.name.trim(),
        bio: form.bio.trim(),
        location: form.location.trim(),
        upiId: form.upiId.trim(),
        profilePictureUrl: form.profilePictureUrl.trim(),
        categories,
      });

      if (data?.user) {
        dispatch(mergeUser({
          name: data.user.name,
          profilePictureUrl: data.user.profilePictureUrl,
          profilePicture: data.user.profilePicture,
        }));
      }

      navigate("/profile", { replace: true });
    } catch (e) {
      setError(e.response?.data?.message || "Could not save profile");
    } finally {
      setSaving(false);
    }
  };

  if (user && user.role !== "influencer") {
    return <Navigate to="/profile" replace />;
  }

  if (loading) {
    return (
      <Container maxWidth="md" sx={{ py: 6, display: "flex", justifyContent: "center" }}>
        <CircularProgress />
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate("/profile")}
        sx={{ mb: 2, textTransform: "none" }}
      >
        Back to profile
      </Button>

      <Paper elevation={2} sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}>
        <Typography variant="h5" component="h1" fontWeight={700} gutterBottom>
          Edit profile
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Update your creator profile and payout details.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit}>
          <Stack spacing={2.5}>
            <TextField
              label="Display name"
              value={form.name}
              onChange={handleChange("name")}
              fullWidth
              required
            />
            {/* Profile picture upload */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <Avatar
                src={(() => {
                  const u = form.profilePictureUrl;
                  if (!u) return undefined;
                  if (u.startsWith("http") || u.startsWith("blob:")) return u;
                  const base = (process.env.REACT_APP_API_URL || "http://localhost:5000").replace(/\/$/, "");
                  return `${base}${u.startsWith("/") ? u : `/${u}`}`;
                })()}
                alt={form.name}
                sx={{ width: 72, height: 72, border: "2px solid", borderColor: "divider" }}
              />
              <Box>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  style={{ display: "none" }}
                  onChange={handleAvatarUpload}
                />
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={avatarUploading ? <CircularProgress size={16} /> : <PhotoCameraIcon />}
                  onClick={() => fileInputRef.current?.click()}
                  disabled={avatarUploading}
                  sx={{ textTransform: "none" }}
                >
                  {avatarUploading ? "Uploading…" : "Change photo"}
                </Button>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                  JPG, PNG or GIF · max 5 MB
                </Typography>
              </Box>
            </Box>
            <TextField
              label="Bio"
              value={form.bio}
              onChange={handleChange("bio")}
              fullWidth
              multiline
              minRows={4}
            />
            <TextField
              label="Categories / expertise"
              value={form.categories}
              onChange={handleChange("categories")}
              fullWidth
              helperText="Comma-separated, e.g. Fashion, Gaming, Tech"
            />
            <TextField
              label="Location"
              value={form.location}
              onChange={handleChange("location")}
              fullWidth
            />
            <TextField
              label="UPI ID (for payments)"
              value={form.upiId}
              onChange={handleChange("upiId")}
              fullWidth
            />
          </Stack>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mt: 3 }}>
            <Button
              type="button"
              variant="outlined"
              onClick={() => navigate("/profile")}
              disabled={saving}
              sx={{ textTransform: "none" }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={saving}
              sx={{ textTransform: "none", fontWeight: 600 }}
            >
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </Stack>
        </Box>
      </Paper>
    </Container>
  );
};

export default EditInfluencerProfile;
