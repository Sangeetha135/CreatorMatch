import React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@mui/material";
import { ArrowBack as ArrowBackIcon } from "@mui/icons-material";

const hideOnPaths = new Set(["/", "/home", "/login", "/register"]);

export default function BackButton() {
  const navigate = useNavigate();
  const location = useLocation();

  if (hideOnPaths.has(location.pathname)) return null;

  return (
    <Button
      size="small"
      startIcon={<ArrowBackIcon />}
      onClick={() => {
        if (window.history.length > 1) navigate(-1);
        else navigate("/home");
      }}
      sx={{ mb: 1 }}
    >
      Back
    </Button>
  );
}
