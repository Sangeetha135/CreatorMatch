import React, { useMemo, useEffect } from "react";
import { useSelector } from "react-redux";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider, createTheme, CssBaseline, Box } from "@mui/material";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { ThemeModeProvider, useThemeMode } from "./contexts/ThemeContext";
import Login from "./pages/Login";
import RegisterChoice from "./pages/Register/RegisterChoice";
import BrandRegister from "./pages/BrandRegister";
import InfluencerRegister from "./pages/Register/InfluencerRegister";
import VerifyEmail from "./pages/VerifyEmail";
import BrandDashboard from "./pages/BrandDashboard";
import CreatorDashboard from "./pages/CreatorDashboard";
import PrivateRoute from "./components/PrivateRoute";
import Campaigns from "./pages/Campaigns";
import CreateCampaign from "./pages/CreateCampaign";
import Home from "./pages/Home";
import Profile from "./pages/Profile/Profile";
import EditProfileGate from "./pages/Profile/EditProfileGate";
import UserProfile from "./pages/UserProfile";
import AuthNavbar from "./components/AuthNavbar";
import GuestNavbar from "./components/GuestNavbar";
import CreatorSuggestions from "./pages/CreatorSuggestions";
import Notifications from "./pages/Notifications";
import AcceptedCampaigns from "./pages/AcceptedCampaigns";
import LandingPage from "./pages/LandingPage";
import BrowseCampaigns from "./pages/BrowseCampaigns";
import Messages from "./pages/Messages";
import { UnreadProvider } from "./context/UnreadContext";
import CompletedCampaigns from "./pages/CompletedCampaigns";
import MyPayments from "./pages/MyPayments";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import CampaignDetail from "./pages/CampaignDetail";
import ContentManagement from "./pages/ContentManagement";
import CampaignPayment from "./pages/CampaignPayment";
import AdminDashboard from "./pages/AdminDashboard";
import ProtectedAdminRoute from "./routes/ProtectedAdminRoute";
import Unauthorized from "./pages/Unauthorized";
import BackButton from "./components/BackButton";
import NotificationToast from "./components/NotificationToast";
import GoogleTranslateWidget from "./components/GoogleTranslateWidget";
import HelpChatbot from "./components/HelpChatbot";
import ContactAdmin from "./pages/ContactAdmin";
import TermsAndConditions from "./pages/TermsAndConditions";
import ReviewApplications from "./pages/ReviewApplications";
import PlatformOnboardingTour from "./components/PlatformOnboardingTour";

/** Same as GoogleTranslateWidget — alias so `<LanguageSwitcher />` is defined for ESLint/stale merges */
const LanguageSwitcher = GoogleTranslateWidget;

function AppContent() {
  const { user: authContextUser } = useAuth();
  const reduxUser = useSelector((state) => state.auth.user);
  const user = reduxUser || authContextUser;
  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: "light",
          background: { default: "#fafafa", paper: "#ffffff" },
        },
      }),
    []
  );

  useEffect(() => {
    document.body.classList.remove("theme-dark");
  }, []);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <UnreadProvider>
        <Router>
          {user ? <AuthNavbar /> : <GuestNavbar />}
          <Box
            sx={{
              pt: "60px",
              minHeight: "100vh",
              bgcolor: "background.default",
              color: "text.primary",
            }}
          >
            {/* Back navigation is now handled in the navbar as an icon-only arrow. */}
            {user && <NotificationToast />}
            {user && <PlatformOnboardingTour />}
            <LanguageSwitcher />
            <HelpChatbot />
            <Routes>
              <Route
                path="/"
                element={user ? <Navigate to="/home" /> : <LandingPage />}
              />
              <Route
                path="/home"
                element={
                  <PrivateRoute>
                    <Home />
                  </PrivateRoute>
                }
              />
              <Route path="/login" element={<Login />} />
              <Route path="/terms" element={<TermsAndConditions />} />
              <Route path="/register" element={<RegisterChoice />} />
              <Route path="/register/brand" element={<BrandRegister />} />
              <Route
                path="/register/influencer"
                element={<InfluencerRegister />}
              />
              <Route path="/verify-email" element={<VerifyEmail />} />
              <Route path="/youtube-success" element={<InfluencerRegister />} />
              <Route path="/youtube-error" element={<InfluencerRegister />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route
                path="/reset-password/:token"
                element={<ResetPassword />}
              />
              <Route path="/profile/:userId" element={<UserProfile />} />

              {/* Protected Dashboard Routes */}
              <Route
                path="/brand/dashboard"
                element={
                  <PrivateRoute>
                    <BrandDashboard />
                  </PrivateRoute>
                }
              />
              <Route
                path="/creator/dashboard"
                element={
                  <PrivateRoute>
                    <CreatorDashboard />
                  </PrivateRoute>
                }
              />
              {/* Redirect /dashboard based on user role */}
              <Route
                path="/dashboard"
                element={
                  <PrivateRoute>
                    <DashboardRouter />
                  </PrivateRoute>
                }
              />

              {/* Campaign Routes */}
              <Route path="/campaigns" element={<Campaigns />} />
              <Route path="/campaigns/create" element={<CreateCampaign />} />
              <Route
                path="/campaigns/accepted"
                element={
                  <PrivateRoute>
                    <AcceptedCampaigns />
                  </PrivateRoute>
                }
              />
              <Route
                path="/campaigns/completed"
                element={<CompletedCampaigns />}
              />
              <Route
                path="/my-payments"
                element={
                  <PrivateRoute>
                    <MyPayments />
                  </PrivateRoute>
                }
              />
              <Route
                path="/campaigns/:id/suggestions"
                element={
                  <PrivateRoute>
                    <CreatorSuggestions />
                  </PrivateRoute>
                }
              />
              <Route path="/campaigns/:id" element={<CampaignDetail />} />
              <Route
                path="/campaigns/:campaignId/content"
                element={
                  <PrivateRoute>
                    <ContentManagement />
                  </PrivateRoute>
                }
              />
              <Route
                path="/campaigns/:campaignId/payment"
                element={
                  <PrivateRoute>
                    <CampaignPayment />
                  </PrivateRoute>
                }
              />

              {/* Other Protected Routes */}
              <Route
                path="/notifications"
                element={
                  <PrivateRoute>
                    <Notifications />
                  </PrivateRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <PrivateRoute>
                    <Profile />
                  </PrivateRoute>
                }
              />
              <Route
                path="/profile/edit"
                element={
                  <PrivateRoute>
                    <EditProfileGate />
                  </PrivateRoute>
                }
              />
              <Route
                path="/browse-campaigns"
                element={
                  <PrivateRoute>
                    <BrowseCampaigns />
                  </PrivateRoute>
                }
              />
              <Route
                path="/messages"
                element={
                  <PrivateRoute>
                    <Messages />
                  </PrivateRoute>
                }
              />

              {/* Admin Routes */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedAdminRoute>
                    <AdminDashboard />
                  </ProtectedAdminRoute>
                }
              />
              <Route path="/unauthorized" element={<Unauthorized />} />
              <Route
                path="/contact-admin"
                element={
                  <PrivateRoute>
                    <ContactAdmin />
                  </PrivateRoute>
                }
              />
              <Route
                path="/review-applications"
                element={
                  <PrivateRoute>
                    <ReviewApplications />
                  </PrivateRoute>
                }
              />
            </Routes>
          </Box>
        </Router>
      </UnreadProvider>
    </ThemeProvider>
  );
}

function App() {
  return (
    <AuthProvider>
      <ThemeModeProvider>
        <AppContent />
      </ThemeModeProvider>
    </AuthProvider>
  );
}

// Unified DashboardRouter
function DashboardRouter() {
  const { user } = useAuth();

  if (user?.role === "influencer") {
    return <Navigate to="/creator/dashboard" replace />;
  }
  if (user?.role === "brand") {
    return <Navigate to="/brand/dashboard" replace />;
  }
  if (user?.role === "admin") {
    return <Navigate to="/admin/dashboard" replace />;
  }

  // Fallback
  return <Navigate to="/login" replace />;
}

export default App;
