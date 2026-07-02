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

const EditBrandProfile = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [error, setError] = useState(null);
  const [profilePictureUrl, setProfilePictureUrl] = useState("");
  const [form, setForm] = useState({
    name: "",
    companyName: "",
    website: "",
    industry: "",
    description: "",
    logoUrl: "",
    phone: "",
    location: "",
    preferredCategories: "",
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
        setProfilePictureUrl(data.profilePictureUrl || "");
        setForm({
          name: data.name || "",
          companyName: data.companyName || "",
          website: data.website || "",
          industry: data.industry || "",
          description: data.description || "",
          logoUrl: data.logoUrl || "",
          phone: data.phone || "",
          location: data.location || "",
          preferredCategories: Array.isArray(data.preferredCategories)
            ? data.preferredCategories.join(", ")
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
      setProfilePictureUrl(newUrl);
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
      const { data } = await api.put("/api/users/profile", {
        name: form.name.trim(),
        companyName: form.companyName.trim(),
        website: form.website.trim(),
        industry: form.industry.trim(),
        description: form.description.trim(),
        logoUrl: form.logoUrl.trim(),
        phone: form.phone.trim(),
        location: form.location.trim(),
        preferredCategories: form.preferredCategories,
      });

      if (data?.user) {
        dispatch(
          mergeUser({
            name: data.user.name,
            companyName: data.user.companyName,
            profilePictureUrl: data.user.profilePictureUrl,
            profilePicture: data.user.profilePicture,
          })
        );
      }

      navigate("/profile", { replace: true });
    } catch (e) {
      setError(e.response?.data?.message || "Could not save profile");
    } finally {
      setSaving(false);
    }
  };

  if (user && user.role !== "brand") {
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
          Update your brand details. Changes are saved to your account.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit}>
          <Stack spacing={2.5}>
            {/* Profile picture upload */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <Avatar
                src={(() => {
                  const u = profilePictureUrl;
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
              label="Your name"
              value={form.name}
              onChange={handleChange("name")}
              fullWidth
              required
              helperText="Contact name shown on your account"
            />
            <TextField
              label="Company name"
              value={form.companyName}
              onChange={handleChange("companyName")}
              fullWidth
              required
            />
            <TextField
              label="Logo image URL"
              value={form.logoUrl}
              onChange={handleChange("logoUrl")}
              fullWidth
              placeholder="https://..."
            />
            <TextField
              label="Website"
              value={form.website}
              onChange={handleChange("website")}
              fullWidth
              placeholder="https://..."
            />
            <TextField
              label="Industry"
              value={form.industry}
              onChange={handleChange("industry")}
              fullWidth
            />
            <TextField
              label="About / description"
              value={form.description}
              onChange={handleChange("description")}
              fullWidth
              multiline
              minRows={4}
            />
            <TextField
              label="Phone"
              value={form.phone}
              onChange={handleChange("phone")}
              fullWidth
            />
            <TextField
              label="Location"
              value={form.location}
              onChange={handleChange("location")}
              fullWidth
            />
            <TextField
              label="Preferred categories"
              value={form.preferredCategories}
              onChange={handleChange("preferredCategories")}
              fullWidth
              helperText="Comma-separated, e.g. Beauty, Tech, Lifestyle"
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

export default EditBrandProfile;
