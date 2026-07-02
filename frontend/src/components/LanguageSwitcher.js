import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Fab, Menu, MenuItem, Tooltip, Box, Typography } from "@mui/material";
import TranslateIcon from "@mui/icons-material/Translate";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "hi", label: "हिन्दी" },
  { code: "ta", label: "தமிழ்" },
  { code: "te", label: "తెలుగు" },
  { code: "kn", label: "ಕನ್ನಡ" },
  { code: "ml", label: "മലയാളം" },
  { code: "bn", label: "বাংলা" },
  { code: "mr", label: "मराठी" },
];

/**
 * Floating control — bottom-right (above system toasts). Picks Indian languages.
 */
export default function LanguageSwitcher() {
  const { i18n, t } = useTranslation();
  const [anchor, setAnchor] = useState(null);

  return (
    <Box
      sx={{
        position: "fixed",
        right: 16,
        bottom: 88,
        zIndex: 1250,
      }}
    >
      <Tooltip title={t("lang.choose")}>
        <Fab
          color="secondary"
          size="medium"
          aria-label={t("lang.choose")}
          onClick={(e) => setAnchor(e.currentTarget)}
        >
          <TranslateIcon />
        </Fab>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Box sx={{ px: 2, py: 1, maxWidth: 220 }}>
          <Typography variant="caption" color="text.secondary">
            {t("lang.choose")}
          </Typography>
        </Box>
        {LANGUAGES.map((l) => (
          <MenuItem
            key={l.code}
            selected={i18n.language === l.code}
            onClick={() => {
              i18n.changeLanguage(l.code);
              setAnchor(null);
            }}
          >
            {l.label}
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}
