import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useLocation, Link } from "react-router-dom";
import {
  Box,
  TextField,
  Button,
  Typography,
  Container,
  Paper,
  Stepper,
  Step,
  StepLabel,
  Alert,
  Avatar,
  styled,
  Chip,
  IconButton,
  Autocomplete,
  InputAdornment,
  FormControlLabel,
  Checkbox,
} from "@mui/material";
import { Person, YouTube, PhotoCamera, Add, Visibility, VisibilityOff } from "@mui/icons-material";
import {
  registerInfluencer,
  verifyEmail,
  resendVerificationCode,
  mergeUser,
} from "../../features/auth/authSlice";
import api from "../../services/api";
import authService from "../../services/authService";

// Styled components
const StyledPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(4),
  marginTop: theme.spacing(8),
  marginBottom: theme.spacing(8),
  borderRadius: theme.shape.borderRadius,
  boxShadow: "0 8px 32px rgba(0, 0, 0, 0.1)",
  backdropFilter: "blur(8px)",
  backgroundColor: "rgba(255, 255, 255, 0.9)",
  position: "relative",
  overflow: "hidden",
  "&::before": {
    content: '""',
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "4px",
    background: "linear-gradient(90deg, #FF0000 0%, #FF4B4B 100%)",
  },
}));

const StyledTextField = styled(TextField)(({ theme }) => ({
  marginBottom: theme.spacing(2),
}));

const StyledAvatar = styled(Avatar)(({ theme }) => ({
  margin: theme.spacing(1),
  backgroundColor: theme.palette.error.main,
  width: 56,
  height: 56,
}));

const steps = [
  "Basic Information",
  "Email Verification",
  "YouTube Authentication",
  "Profile Details",
];

// Add expertise options
const expertiseOptions = [
  "Lifestyle",
  "Fashion",
  "Beauty",
  "Technology",
  "Gaming",
  "Food",
  "Travel",
  "Fitness",
  "Health",
  "Education",
  "Business",
  "Entertainment",
  "Music",
  "Art",
  "Photography",
  "Sports",
  "Parenting",
  "Pets",
];

const VisuallyHiddenInput = styled("input")({
  clip: "rect(0 0 0 0)",
  clipPath: "inset(50%)",
  height: 1,
  overflow: "hidden",
  position: "absolute",
  bottom: 0,
  left: 0,
  whiteSpace: "nowrap",
  width: 1,
});

const InfluencerRegister = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();

  // Initialize step from localStorage or default to 0
  const [activeStep, setActiveStep] = useState(() => {
    const savedStep = localStorage.getItem("registrationStep");
    return savedStep ? parseInt(savedStep, 10) : 0;
  });
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    acceptTerms: false,
  });
  const [verificationCode, setVerificationCode] = useState("");
  const [formErrors, setFormErrors] = useState({});
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [profileImageFile, setProfileImageFile] = useState(null);
  const [profilePicturePreview, setProfilePicturePreview] = useState(null);
  const [profileData, setProfileData] = useState({
    bio: "",
    expertise: [],
    socialLinks: {
      twitter: "",
      tiktok: "",
    },
    profilePictureUrl: "",
    location: "",
    upiId: "",
  });

  const { error } = useSelector((state) => state.auth);

  useEffect(() => {
    return () => {
      if (profilePicturePreview) URL.revokeObjectURL(profilePicturePreview);
    };
  }, [profilePicturePreview]);

  // Handle YouTube success/error redirects
  useEffect(() => {
    const checkAuthStatus = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const youtubeData = urlParams.get("youtubeData");
      const error = urlParams.get("error");
      const isAwaitingYouTube =
        localStorage.getItem("awaitingYouTubeAuth") === "true";

      if (isAwaitingYouTube) {
        if (error) {
          console.error("YouTube auth error:", error);
          setFormErrors({ youtube: `YouTube authorization failed: ${error}` });
          localStorage.removeItem("awaitingYouTubeAuth");
        } else if (youtubeData) {
          try {
            const decodedData = JSON.parse(decodeURIComponent(youtubeData));
            setFormData((prev) => ({ ...prev, youtube: decodedData }));
            setActiveStep(3);
            localStorage.setItem("registrationStep", "3");
            localStorage.removeItem("awaitingYouTubeAuth");
            navigate("/register/influencer", { state: { activeStep: 3 } });
          } catch (e) {
            setFormErrors({ youtube: "Failed to process YouTube data" });
          }
        }
      }
    };

    checkAuthStatus();
  }, [location, navigate]);

  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = "Name is required";
    if (!formData.email.trim()) errors.email = "Email is required";
    if (!formData.password.trim()) errors.password = "Password is required";

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) errors.email = "Invalid email format";

    if (formData.password.length < 6)
      errors.password = "Password must be at least 6 characters";

    if (!formData.acceptTerms)
      errors.acceptTerms = "You must accept the Terms and Conditions";

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      const result = await dispatch(
        registerInfluencer({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          acceptTerms: formData.acceptTerms,
        })
      ).unwrap();

      if (result) {
        // Store token and user data
        if (result.token) {
          authService.setToken(result.token);
          authService.setUser({
            id: result.userId,
            name: result.name,
            email: result.email,
            role: result.role,
            isVerified: result.isVerified,
          });
        }
        setRegistrationSuccess(true);
        setUserId(result.userId);
        handleNext();
      }
    } catch (err) {
      setFormErrors({
        submit: err.message || "Registration failed. Please try again.",
      });
    }
  };

  const handleVerifyEmail = async (e) => {
    e.preventDefault();
    if (!verificationCode) {
      setFormErrors({ verification: "Please enter the verification code" });
      return;
    }

    try {
      const result = await dispatch(
        verifyEmail({
          email: formData.email,
          code: verificationCode,
        })
      ).unwrap();

      if (result.isVerified) {
        // Store the token and user data
        if (result.token) {
          authService.setToken(result.token);
          authService.setUser({
            id: result.userId,
            name: result.name,
            email: result.email,
            role: result.role,
            isVerified: true,
          });
        }
        handleNext();
      }
    } catch (err) {
      setFormErrors({
        verification: err.message || "Verification failed. Please try again.",
      });
    }
  };

  const handleResendCode = async () => {
    try {
      await dispatch(
        resendVerificationCode({ email: formData.email })
      ).unwrap();
      setFormErrors({ resend: "Verification code sent successfully! Check your email." });
    } catch (err) {
      setFormErrors({ resend: err.message || "Failed to resend code" });
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    if (name.includes(".")) {
      const [parent, child] = name.split(".");
      setProfileData((prev) => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: value,
        },
      }));
    } else {
      setProfileData((prev) => ({
        ...prev,
        [name]: value,
      }));
    }
  };

  const handleProfilePictureChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setProfileImageFile(file);
      setProfilePicturePreview(URL.createObjectURL(file));
      setProfileData((prev) => ({
        ...prev,
        profilePictureUrl: "",
      }));
    }
  };

  const handleExpertiseChange = (event, newValue) => {
    setProfileData((prev) => ({
      ...prev,
      expertise: newValue,
    }));
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const token = authService.getToken();
      if (!token) {
        throw new Error("No authentication token found");
      }

      let pictureUrl = profileData.profilePictureUrl?.trim() || "";
      if (profileImageFile) {
        const fd = new FormData();
        fd.append("avatar", profileImageFile);
        const uploadRes = await api.post("/api/users/profile/avatar", fd, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
        });
        pictureUrl =
          uploadRes.data?.profilePictureUrl ||
          uploadRes.data?.url ||
          pictureUrl;
      }

      const response = await api.put(
        "/api/users/profile",
        {
          name: formData.name,
          bio: profileData.bio,
          categories: profileData.expertise,
          socialLinks: profileData.socialLinks,
          profilePictureUrl: pictureUrl,
          location: profileData.location,
          upiId: profileData.upiId,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data) {
        // Sync Redux state so the navbar immediately picks up the profile picture.
        dispatch(mergeUser({
          ...response.data.user,
          profilePictureUrl: pictureUrl,
          profilePicture: pictureUrl,
        }));
        // Keep localStorage in sync too.
        const userData = authService.getUser();
        authService.setUser({
          ...userData,
          ...response.data.user,
          profilePictureUrl: pictureUrl,
          profilePicture: pictureUrl,
        });
        navigate("/dashboard");
      }
    } catch (error) {
      setFormErrors({
        submit:
          error.response?.data?.message || "Failed to complete profile setup",
      });
    } finally {
      setLoading(false);
    }
  };

  const renderStepContent = (step) => {
    switch (step) {
      case 0:
        return (
          <Box component="form" onSubmit={handleSubmit} sx={{ mt: 4 }}>
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                mb: 3,
              }}
            >
              <StyledAvatar>
                <Person fontSize="large" />
              </StyledAvatar>
              <Typography variant="h5" component="h2">
                Personal Information
              </Typography>
            </Box>
            <StyledTextField
              required
              fullWidth
              label="Full Name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              error={!!formErrors.name}
              helperText={formErrors.name}
            />
            <StyledTextField
              required
              fullWidth
              label="Email Address"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              error={!!formErrors.email}
              helperText={formErrors.email}
            />
            <StyledTextField
              required
              fullWidth
              label="Password"
              name="password"
              type={showPassword ? "text" : "password"}
              value={formData.password}
              onChange={handleChange}
              error={!!formErrors.password}
              helperText={formErrors.password}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((prev) => !prev)}
                      onMouseDown={(e) => e.preventDefault()}
                      edge="end"
                    >
                      {showPassword ? <VisibilityOff /> : <Visibility />}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
            <FormControlLabel
              control={
                <Checkbox
                  name="acceptTerms"
                  checked={formData.acceptTerms}
                  onChange={handleChange}
                  color="error"
                />
              }
              label={
                <Typography variant="body2" component="span">
                  I have read and agree to the{" "}
                  <Link to="/terms" style={{ fontWeight: 600 }}>
                    Terms and Conditions
                  </Link>
                </Typography>
              }
              sx={{ alignSelf: "flex-start", mt: 1 }}
            />
            {formErrors.acceptTerms && (
              <Typography color="error" variant="caption" display="block">
                {formErrors.acceptTerms}
              </Typography>
            )}
            <Button
              type="submit"
              fullWidth
              variant="contained"
              color="error"
              sx={{ mt: 3, mb: 2 }}
              disabled={loading}
            >
              {loading ? "Registering..." : "Continue"}
            </Button>
          </Box>
        );
      case 1:
        return (
          <Box component="form" onSubmit={handleVerifyEmail} sx={{ mt: 4 }}>
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                mb: 3,
              }}
            >
              <StyledAvatar>
                <Person fontSize="large" />
              </StyledAvatar>
              <Typography variant="h5" component="h2">
                Email Verification
              </Typography>
            </Box>
            <Typography variant="body1" align="center" sx={{ mb: 3 }}>
              Please enter the verification code sent to {formData.email}
            </Typography>
            <StyledTextField
              required
              fullWidth
              label="Verification Code"
              placeholder="Enter 6-digit code from your email"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              error={!!formErrors.verification}
              helperText={formErrors.verification}
              inputProps={{ maxLength: 6, inputMode: "numeric", autoComplete: "one-time-code" }}
            />
            <Button
              type="submit"
              fullWidth
              variant="contained"
              color="error"
              sx={{ mt: 3, mb: 2 }}
              disabled={loading}
            >
              {loading ? "Verifying..." : "Verify Email"}
            </Button>
            <Button
              fullWidth
              variant="outlined"
              color="error"
              onClick={handleResendCode}
              disabled={loading}
            >
              Resend Verification Code
            </Button>
            {formErrors.resend && (
              <Alert
                severity={
                  formErrors.resend.includes("successfully")
                    ? "success"
                    : "error"
                }
                sx={{ mt: 2 }}
              >
                {formErrors.resend}
              </Alert>
            )}
          </Box>
        );
      case 2:
        return (
          <Box sx={{ mt: 4, textAlign: "center" }}>
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                mb: 3,
              }}
            >
              <StyledAvatar sx={{ backgroundColor: "#333" }}>
                <YouTube fontSize="large" />
              </StyledAvatar>
              <Typography variant="h5" component="h2">
                Connect your channels
              </Typography>
            </Box>
            <Typography variant="body1" sx={{ mb: 4 }}>
              Connect at least your YouTube channel so brands can see your reach.
            </Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2, alignItems: "center" }}>
              <Button
                variant="contained"
                color="error"
                startIcon={<YouTube />}
                onClick={handleYouTubeConnect}
                disabled={loading}
                sx={{
                  py: 1.5,
                  px: 4,
                  backgroundColor: "#FF0000",
                  "&:hover": { backgroundColor: "#D90000" },
                }}
              >
                Connect YouTube Channel
              </Button>
            </Box>
            {formErrors.youtube && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {formErrors.youtube}
              </Alert>
            )}
          </Box>
        );
      case 3:
        return renderProfileDetailsStep();
      default:
        return null;
    }
  };

  const handleYouTubeConnect = async () => {
    try {
      setLoading(true);
      setFormErrors({});
      const token = authService.getToken();
      if (!token) throw new Error("Authentication token not found");
      const response = await api.get("/api/youtube/auth-url", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.data?.authUrl) {
        localStorage.setItem("registrationStep", "2");
        localStorage.setItem("awaitingYouTubeAuth", "true");
        window.location.href = response.data.authUrl;
      } else throw new Error("Failed to get YouTube authorization URL");
    } catch (error) {
      setFormErrors({
        youtube: error.message || "Failed to connect to YouTube. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    const nextStep = activeStep + 1;
    setActiveStep(nextStep);
    localStorage.setItem("registrationStep", nextStep.toString());
  };

  const handleBack = () => {
    const prevStep = activeStep - 1;
    setActiveStep(prevStep);
    localStorage.setItem("registrationStep", prevStep.toString());
  };

  // Add profile details step renderer
  const renderProfileDetailsStep = () => {
    return (
      <Box component="form" onSubmit={handleProfileSubmit} noValidate>
        <Box
          sx={{
            mb: 3,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <Avatar
            src={
              profilePicturePreview ||
              profileData.profilePictureUrl ||
              `https://ui-avatars.com/api/?background=random&name=${
                encodeURIComponent(formData.name || "User")
              }`
            }
            sx={{ width: 100, height: 100, mb: 1 }}
            alt="Profile Picture"
            onError={(e) => {
              e.target.src = `https://ui-avatars.com/api/?background=random&name=${
                encodeURIComponent(formData.name || "User")
              }`;
            }}
          />
          <Button variant="outlined" component="label" sx={{ mt: 1 }}>
            Upload photo
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={handleProfilePictureChange}
            />
          </Button>
          <StyledTextField
            fullWidth
            label="Or paste profile picture URL"
            name="profilePictureUrl"
            value={profileData.profilePictureUrl}
            onChange={(e) => {
              setProfileImageFile(null);
              setProfilePicturePreview(null);
              setProfileData((prev) => ({
                ...prev,
                profilePictureUrl: e.target.value,
              }));
            }}
            placeholder="https://..."
            sx={{ mt: 2 }}
          />
        </Box>

        <StyledTextField
          fullWidth
          label="Location"
          name="location"
          value={profileData.location}
          onChange={(e) =>
            setProfileData((prev) => ({ ...prev, location: e.target.value }))
          }
          placeholder="City, Country"
          sx={{ mb: 2 }}
        />

        <StyledTextField
          fullWidth
          multiline
          rows={2}
          maxRows={3}
          label="Bio"
          name="bio"
          value={profileData.bio}
          onChange={(e) =>
            setProfileData((prev) => ({ ...prev, bio: e.target.value }))
          }
          placeholder="Tell us about yourself..."
        />

        <Autocomplete
          multiple
          options={expertiseOptions}
          value={profileData.expertise}
          onChange={handleExpertiseChange}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Areas of Expertise"
              placeholder="Select your areas of expertise"
              margin="normal"
            />
          )}
          renderTags={(value, getTagProps) =>
            value.map((option, index) => {
              const tagProps = getTagProps({ index });
              // Extract key from props and pass it directly
              const { key, ...otherProps } = tagProps;
              return (
                <Chip
                  key={key}
                  {...otherProps}
                  label={option}
                  color="primary"
                  variant="outlined"
                />
              );
            })
          }
        />

        {/* <StyledTextField
          fullWidth
          label="TikTok Profile"
          name="tiktok"
          value={profileData.socialLinks.tiktok}
          onChange={(e) => setProfileData(prev => ({
            ...prev,
            socialLinks: { ...prev.socialLinks, tiktok: e.target.value }
          }))}
          placeholder="@username"
        /> */}

        <StyledTextField
          required
          fullWidth
          label="UPI ID"
          name="upiId"
          value={profileData.upiId}
          onChange={e => setProfileData(prev => ({ ...prev, upiId: e.target.value }))}
          placeholder="e.g. creator@upi"
          sx={{ mt: 2 }}
        />

        <Button
          type="submit"
          fullWidth
          variant="contained"
          color="primary"
          disabled={loading}
          sx={{ mt: 3 }}
        >
          Complete Profile
        </Button>

        {formErrors.submit && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {formErrors.submit}
          </Alert>
        )}
      </Box>
    );
  };

  // Clean up function
  useEffect(() => {
    return () => {
      // Only clean up if we're not in the middle of YouTube OAuth
      if (!localStorage.getItem("awaitingYouTubeAuth")) {
        localStorage.removeItem("registrationStep");
      }
    };
  }, []);

  return (
    <Container maxWidth="sm">
      <StyledPaper>
        <Typography
          component="h1"
          variant="h4"
          align="center"
          color="error"
          gutterBottom
        >
          Join as a Creator
        </Typography>
        <Typography
          variant="subtitle1"
          align="center"
          color="text.secondary"
          gutterBottom
        >
          Connect with brands and grow your influence
        </Typography>
        <Box sx={{ width: "100%", mt: 4 }}>
          <Stepper activeStep={activeStep} alternativeLabel>
            {steps.map((label, index) => (
              <Step key={label} completed={index < activeStep}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
        </Box>
        {renderStepContent(activeStep)}
        {(error || formErrors.submit) && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error || formErrors.submit}
          </Alert>
        )}
      </StyledPaper>
    </Container>
  );
};

export default InfluencerRegister;
