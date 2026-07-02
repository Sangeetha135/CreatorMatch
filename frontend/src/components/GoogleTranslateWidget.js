import React, { useEffect, useState } from "react";
import { Fab, Popover, Box, Typography } from "@mui/material";
import TranslateIcon from "@mui/icons-material/Translate";

/** Hide Google's top bar / iframe / tooltips so they don't cover the site (translation still works). */
function hideGoogleTranslateChrome() {
  const selectors = [
    "iframe.goog-te-banner-frame",
    ".goog-te-banner-frame",
    ".goog-te-banner-frame.skiptranslate",
    ".skiptranslate.goog-te-banner-frame",
    "#goog-gt-tt",
    ".goog-te-balloon-frame",
    ".goog-te-menu-frame",
    ".goog-te-banner",
  ];
  selectors.forEach((sel) => {
    try {
      document.querySelectorAll(sel).forEach((el) => {
        el.style.setProperty("display", "none", "important");
        el.style.setProperty("height", "0", "important");
        el.style.setProperty("visibility", "hidden", "important");
        el.style.setProperty("max-height", "0", "important");
        el.style.setProperty("overflow", "hidden", "important");
      });
    } catch (_) {
      /* ignore */
    }
  });
  document.body.style.setProperty("top", "0", "important");
  document.body.style.setProperty("position", "relative", "important");
  document.documentElement.style.setProperty("margin-top", "0", "important");
  document.documentElement.style.setProperty("padding-top", "0", "important");
}

/**
 * Google Website Translator via FAB + popover. Top bar is hidden via CSS + MutationObserver.
 */
export default function GoogleTranslateWidget() {
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);

  const tryInit = () => {
    try {
      if (!window.google?.translate?.TranslateElement) return;
      const el = document.getElementById("google_translate_element");
      if (!el || el.childNodes.length) return;
      new window.google.translate.TranslateElement(
        {
          pageLanguage: "en",
          includedLanguages:
            "hi,ta,te,kn,ml,mr,bn,gu,pa,ur,as,or,sd,ne,sa",
          layout: window.google.translate.TranslateElement.InlineLayout.SIMPLE,
          autoDisplay: false,
        },
        "google_translate_element"
      );
    } catch (e) {
      console.warn("Google Translate init:", e);
    }
  };

  useEffect(() => {
    window.googleTranslateElementInit = () => {
      tryInit();
    };

    const existing = document.querySelector(
      'script[src*="translate.google.com"]'
    );
    if (!existing) {
      const s = document.createElement("script");
      s.src =
        "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
      s.async = true;
      document.body.appendChild(s);
    } else if (window.google?.translate) {
      tryInit();
    }
  }, []);

  useEffect(() => {
    if (open) tryInit();
  }, [open]);

  useEffect(() => {
    hideGoogleTranslateChrome();
    const observer = new MutationObserver(() => hideGoogleTranslateChrome());
    observer.observe(document.documentElement, { childList: true, subtree: true });
    const t = window.setInterval(hideGoogleTranslateChrome, 400);
    return () => {
      observer.disconnect();
      window.clearInterval(t);
    };
  }, []);

  return (
    <>
      <Fab
        color="primary"
        aria-label="translate page"
        onClick={(e) =>
          setAnchorEl((prev) => (prev ? null : e.currentTarget))
        }
        sx={{ position: "fixed", right: 16, bottom: 160, zIndex: 1250 }}
      >
        <TranslateIcon />
      </Fab>

      <Popover
        open={open}
        onClose={() => setAnchorEl(null)}
        anchorEl={anchorEl}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "bottom", horizontal: "right" }}
        keepMounted
        slotProps={{
          paper: {
            sx: { p: 1.5, minWidth: 220, maxWidth: 280, mt: 0.5 },
          },
        }}
      >
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
          Translate page
        </Typography>
        <Box sx={{ "& .goog-te-gadget": { fontSize: "0.875rem" } }}>
          <div id="google_translate_element" />
        </Box>
      </Popover>
    </>
  );
}
