import React, { useState } from "react";
import {
  AppBar,
  Toolbar,
  Button,
  Box,
  Typography,
  IconButton,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Divider,
  useMediaQuery,
} from "@mui/material";
import { Link } from "react-router-dom";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import { useThemeMode } from "../contexts/ThemeContext";
import MenuIcon from "@mui/icons-material/Menu";
import HomeIcon from "@mui/icons-material/Home";
import LoginIcon from "@mui/icons-material/Login";
import HowToRegIcon from "@mui/icons-material/HowToReg";

const GuestNavbar = () => {
  const { mode, toggleMode } = useThemeMode();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isDesktop = useMediaQuery("(min-width:900px)");
  const toggleDrawer = () => setMobileOpen((v) => !v);
  const closeDrawer = () => setMobileOpen(false);

  const drawer = (
    <Box sx={{ width: 300 }} role="presentation" onKeyDown={closeDrawer}>
      <Box sx={{ px: 2, py: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 900 }}>
          Creator Match
        </Typography>
        <Typography variant="body2" sx={{ opacity: 0.85 }}>
          Welcome
        </Typography>
      </Box>
      <Divider />
      <List sx={{ py: 0 }}>
        <ListItemButton component={Link} to="/" onClick={closeDrawer}>
          <ListItemIcon>
            <HomeIcon />
          </ListItemIcon>
          <ListItemText primary="Home" />
        </ListItemButton>
        <ListItemButton component={Link} to="/login" onClick={closeDrawer}>
          <ListItemIcon>
            <LoginIcon />
          </ListItemIcon>
          <ListItemText primary="Login" />
        </ListItemButton>
        <ListItemButton component={Link} to="/register" onClick={closeDrawer}>
          <ListItemIcon>
            <HowToRegIcon />
          </ListItemIcon>
          <ListItemText primary="Register" />
        </ListItemButton>
      </List>
    </Box>
  );

  return (
    <AppBar position="fixed">
      <Toolbar>
        {!isDesktop && (
          <IconButton
            edge="start"
            onClick={toggleDrawer}
            aria-label="Open navigation menu"
            sx={{ mr: 1 }}
          >
            <MenuIcon />
          </IconButton>
        )}
        <Typography
          variant="h6"
          component={Link}
          to="/"
          sx={{
            flexGrow: 1,
            textDecoration: "none",
            color: "inherit",
            fontWeight: 900,
            letterSpacing: "-0.02em",
          }}
        >
          Creator Match
        </Typography>
        {isDesktop && (
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button
              color="inherit"
              component={Link}
              to="/login"
              sx={{
                textTransform: "none",
                fontWeight: 700,
                borderRadius: 999,
                px: 1.5,
              }}
            >
              Login
            </Button>
            <Button
              variant="contained"
              color="primary"
              component={Link}
              to="/register"
              sx={{
                textTransform: "none",
                fontWeight: 800,
                borderRadius: 999,
                px: 2,
              }}
            >
              Register
            </Button>
          </Box>
        )}
      </Toolbar>
      <Drawer
        anchor="left"
        open={mobileOpen}
        onClose={closeDrawer}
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
          },
        }}
      >
        {drawer}
      </Drawer>
    </AppBar>
  );
};

export default GuestNavbar;
