import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  AppBar,
  Toolbar,
  Button,
  Box,
  Typography,
  Avatar,
  Menu,
  MenuItem,
  IconButton,
  Badge,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Divider,
  useMediaQuery,
} from "@mui/material";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { logout } from "../features/auth/authSlice";
import NotificationsIcon from "@mui/icons-material/Notifications";
import EmailIcon from "@mui/icons-material/Email";
import io from "socket.io-client";
import { useUnread } from "../context/UnreadContext";
import { useAuth } from "../contexts/AuthContext";
import { useThemeMode } from "../contexts/ThemeContext";
import PersonIcon from "@mui/icons-material/Person";
import LogoutIcon from "@mui/icons-material/Logout";
import ContactSupportIcon from "@mui/icons-material/ContactSupport";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import TourIcon from "@mui/icons-material/Tour";
import { dispatchOpenPlatformTour } from "./PlatformOnboardingTour";
import MenuIcon from "@mui/icons-material/Menu";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import HomeIcon from "@mui/icons-material/Home";
import CampaignIcon from "@mui/icons-material/Campaign";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import PaymentsIcon from "@mui/icons-material/Payments";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutline";
import { useLocation } from "react-router-dom";

const AuthNavbar = () => {
  const { t } = useTranslation();
  const [anchorEl, setAnchorEl] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [socket, setSocket] = useState(null);
  const { user } = useSelector((state) => state.auth);
  const { refreshUserFromStorage } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const isDesktop = useMediaQuery("(min-width:900px)");
  const {
    unreadMessages,
    unreadNotifications,
    fetchUnreadMessageCount,
    fetchUnreadNotificationCount,
  } = useUnread();

  // Setup socket connection
  useEffect(() => {
    if (user) {
      const newSocket = io("http://localhost:5000", {
        auth: { token: localStorage.getItem("token") },
      });

      setSocket(newSocket);

      newSocket.on("newMessage", () => {
        fetchUnreadMessageCount();
      });

      newSocket.on("newNotification", () => {
        fetchUnreadNotificationCount();
      });

      // Initial fetch
      fetchUnreadMessageCount();
      fetchUnreadNotificationCount();

      return () => newSocket.disconnect();
    }
  }, [user, fetchUnreadMessageCount, fetchUnreadNotificationCount]);

  // Menu handling
  const handleMenu = (event) => setAnchorEl(event.currentTarget);
  const handleClose = () => setAnchorEl(null);
  const handleMobileToggle = () => setMobileOpen((v) => !v);
  const handleMobileClose = () => setMobileOpen(false);

  // Navigation handlers
  const handleLogout = () => {
    if (socket) socket.disconnect();
    dispatch(logout());
    refreshUserFromStorage();
    navigate("/login", { replace: true });
    handleClose();
    handleMobileClose();
  };

  const handleProfile = () => {
    navigate("/profile");
    handleClose();
    handleMobileClose();
  };

  const isMenuOpen = Boolean(anchorEl);

  const hideBackOnPaths = new Set(["/", "/home", "/login", "/register"]);
  const showBackArrow = !hideBackOnPaths.has(location.pathname);

  /** Exact match for `/campaigns` (browse) so `/campaigns/accepted` etc. are not highlighted. */
  const isNavLinkActive = (to) => {
    const p = location.pathname;
    if (to === "/home") return p === "/home" || p === "/";
    if (to === "/campaigns") return p === "/campaigns";
    return p === to || p.startsWith(`${to}/`);
  };

  // Resolve profile picture URL — handles both absolute URLs and relative API paths.
  const resolveAvatarUrl = (url) => {
    if (!url) return null;
    if (
      url.startsWith("http") ||
      url.startsWith("blob:") ||
      url.startsWith("data:")
    )
      return url;
    const base = (
      process.env.REACT_APP_API_URL || "http://localhost:5000"
    ).replace(/\/$/, "");
    return `${base}${url.startsWith("/") ? url : `/${url}`}`;
  };
  const avatarSrc =
    resolveAvatarUrl(user?.profilePictureUrl) ||
    resolveAvatarUrl(user?.profilePicture) ||
    null;
  const renderAvatarMenuButton = (
    <IconButton onClick={handleMenu} sx={{ padding: 0 }}>
      <Avatar
        key={avatarSrc}
        src={avatarSrc}
        alt={user?.name}
        sx={{ width: 40, height: 40 }}
      />
    </IconButton>
  );

  const navItems = (() => {
    const items = [{ label: t("nav.home"), to: "/home", icon: <HomeIcon /> }];

    if (user?.role === "admin") {
      items.push({
        label: "Admin Dashboard",
        to: "/admin/dashboard",
        icon: <AdminPanelSettingsIcon />,
      });
    }

    if (user?.role === "brand") {
      items.push(
        {
          label: t("nav.createCampaign"),
          to: "/campaigns/create",
          icon: <AddCircleOutlineIcon />,
        },
        {
          label: "Review applications",
          to: "/review-applications",
          icon: <FactCheckIcon />,
        },
        { label: t("nav.campaigns"), to: "/campaigns", icon: <CampaignIcon /> },
        {
          label: t("nav.completed"),
          to: "/campaigns/completed",
          icon: <DoneAllIcon />,
        },
      );
    } else if (user?.role === "influencer") {
      items.push(
        { label: "Browse Campaigns", to: "/campaigns", icon: <CampaignIcon /> },
        {
          label: "My Campaigns",
          to: "/campaigns/accepted",
          icon: <CampaignIcon />,
        },
        {
          label: "Completed Campaigns",
          to: "/campaigns/completed",
          icon: <DoneAllIcon />,
        },
        { label: "My Payments", to: "/my-payments", icon: <PaymentsIcon /> },
      );
    }

    return items;
  })();

  const mobileDrawer = (
    <Box sx={{ width: 300 }} role="presentation" onKeyDown={handleMobileClose}>
      <Box sx={{ px: 2, py: 2 }}>
        <Typography
          variant="subtitle1"
          sx={{ fontWeight: 800, lineHeight: 1.2 }}
        >
          {t("appName")}
        </Typography>
        <Typography variant="body2" sx={{ opacity: 0.85 }}>
          {user?.name}
        </Typography>
      </Box>
      <Divider />
      <List sx={{ py: 0 }}>
        {navItems.map((item) => {
          const active = isNavLinkActive(item.to);
          return (
            <ListItemButton
              key={item.to}
              component={Link}
              to={item.to}
              onClick={handleMobileClose}
              selected={active}
              sx={{
                "& .MuiListItemText-primary": {
                  fontWeight: active ? 400 : 600,
                  color: active ? "primary.main" : undefined,
                },
              }}
            >
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          );
        })}
      </List>
      <Divider />
      <List sx={{ py: 0 }}>
        <ListItemButton
          component={Link}
          to="/messages"
          onClick={handleMobileClose}
        >
          <ListItemIcon>
            <Badge badgeContent={unreadMessages} color="error">
              <ChatBubbleOutlineIcon />
            </Badge>
          </ListItemIcon>
          <ListItemText primary="Messages" />
        </ListItemButton>
        <ListItemButton
          component={Link}
          to="/notifications"
          onClick={handleMobileClose}
        >
          <ListItemIcon>
            <Badge badgeContent={unreadNotifications} color="error">
              <NotificationsIcon />
            </Badge>
          </ListItemIcon>
          <ListItemText primary="Notifications" />
        </ListItemButton>
        <Divider />
        {user?.role !== "admin" && (
          <ListItemButton onClick={handleProfile}>
            <ListItemIcon>
              <PersonIcon />
            </ListItemIcon>
            <ListItemText primary={t("nav.profile")} />
          </ListItemButton>
        )}
        {user?.role !== "admin" && (
          <ListItemButton
            onClick={() => {
              dispatchOpenPlatformTour();
              handleMobileClose();
            }}
          >
            <ListItemIcon>
              <TourIcon />
            </ListItemIcon>
            <ListItemText primary="Platform tour" />
          </ListItemButton>
        )}
        {user?.role !== "admin" && (
          <ListItemButton
            component={Link}
            to="/contact-admin"
            onClick={handleMobileClose}
          >
            <ListItemIcon>
              <ContactSupportIcon />
            </ListItemIcon>
            <ListItemText primary={t("nav.contactAdmin")} />
          </ListItemButton>
        )}
        <Divider />
        <ListItemButton onClick={handleLogout}>
          <ListItemIcon>
            <LogoutIcon />
          </ListItemIcon>
          <ListItemText primary={t("nav.logout")} />
        </ListItemButton>
      </List>
    </Box>
  );

  return (
    <AppBar position="fixed">
      <Toolbar>
        {showBackArrow && (
          <IconButton
            edge="start"
            color="inherit"
            aria-label="Go back"
            onClick={() => {
              if (window.history.length > 1) navigate(-1);
              else navigate("/home");
            }}
            sx={{ mr: 0.5 }}
          >
            <ArrowBackIcon />
          </IconButton>
        )}
        {!isDesktop && (
          <IconButton
            edge="start"
            onClick={handleMobileToggle}
            aria-label="Open navigation menu"
            sx={{ mr: 1 }}
          >
            <MenuIcon />
          </IconButton>
        )}
        {/* Branding / Logo */}
        <Typography
          variant="h6"
          component={Link}
          to="/home"
          sx={{
            flexGrow: 1,
            textDecoration: "none",
            color: "inherit",
            fontWeight: 900,
            letterSpacing: "-0.02em",
          }}
        >
          {t("appName")}
        </Typography>

        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          {isDesktop && (
            <Box
              sx={{ display: "flex", alignItems: "center", gap: 0.5, ml: 1 }}
            >
              {navItems.map((item) => {
                const active = isNavLinkActive(item.to);
                return (
                  <Button
                    key={item.to}
                    color="inherit"
                    component={Link}
                    to={item.to}
                    sx={{
                      textTransform: "none",
                      fontWeight: active ? 400 : 700,
                      borderRadius: 999,
                      px: 1.5,
                      color: active ? "#90caf9" : "inherit",
                    }}
                  >
                    {item.label}
                  </Button>
                );
              })}
            </Box>
          )}

          {/* Messages */}
          <IconButton color="inherit" component={Link} to="/messages">
            <Badge badgeContent={unreadMessages} color="error">
              <EmailIcon />
            </Badge>
          </IconButton>

          {/* Notifications */}
          <IconButton color="inherit" component={Link} to="/notifications">
            <Badge badgeContent={unreadNotifications} color="error">
              <NotificationsIcon />
            </Badge>
          </IconButton>

          {/* Profile Menu */}
          {renderAvatarMenuButton}
          <Menu
            anchorEl={anchorEl}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            keepMounted
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            open={isMenuOpen}
            onClose={handleClose}
          >
            {user?.role !== "admin" && (
              <MenuItem onClick={handleProfile}>
                <IconButton size="small" color="inherit">
                  <PersonIcon fontSize="small" />
                </IconButton>
                <p>{t("nav.profile")}</p>
              </MenuItem>
            )}
            {user?.role !== "admin" && (
              <MenuItem
                onClick={() => {
                  dispatchOpenPlatformTour();
                  handleClose();
                }}
              >
                <IconButton size="small" color="inherit">
                  <TourIcon fontSize="small" />
                </IconButton>
                <p>Platform tour</p>
              </MenuItem>
            )}
            {user?.role !== "admin" && (
              <MenuItem
                component={Link}
                to="/contact-admin"
                onClick={handleClose}
              >
                <IconButton size="small" color="inherit">
                  <ContactSupportIcon fontSize="small" />
                </IconButton>
                <p>{t("nav.contactAdmin")}</p>
              </MenuItem>
            )}
            <MenuItem onClick={handleLogout}>
              <IconButton size="small" color="inherit">
                <LogoutIcon fontSize="small" />
              </IconButton>
              <p>{t("nav.logout")}</p>
            </MenuItem>
          </Menu>
        </Box>
      </Toolbar>
      <Drawer
        anchor="left"
        open={mobileOpen}
        onClose={handleMobileClose}
        ModalProps={{ keepMounted: true }}
        PaperProps={{
          sx: {
            bgcolor: "primary.main",
            color: "common.white",
            "& .MuiDivider-root": { borderColor: "rgba(255,255,255,0.18)" },
            "& .MuiListItemIcon-root": { color: "common.white", minWidth: 40 },
            "& .MuiListItemText-primary": { fontWeight: 700 },
            "& .MuiListItemButton-root": {
              borderRadius: 1,
              mx: 1,
              my: 0.25,
              "&:hover": { bgcolor: "rgba(255,255,255,0.12)" },
            },
            "& .MuiBadge-badge": {
              boxShadow: "0 0 0 2px rgba(25,118,210,0.9)",
            },
          },
        }}
      >
        {mobileDrawer}
      </Drawer>
    </AppBar>
  );
};

export default AuthNavbar;
