import React from "react";
import {
  Box,
  Container,
  Typography,
  Paper,
  Link as MuiLink,
} from "@mui/material";
import { Link } from "react-router-dom";

const section = (title, body) => (
  <Box sx={{ mb: 3 }}>
    <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
      {title}
    </Typography>
    <Typography
      variant="body2"
      color="text.secondary"
      sx={{ whiteSpace: "pre-line" }}
    >
      {body}
    </Typography>
  </Box>
);

/**
 * Terms users accept at registration. Keep in sync with backend TERMS_VERSION when material changes.
 */
const TermsAndConditions = () => {
  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Paper elevation={2} sx={{ p: { xs: 2, sm: 4 } }}>
        <Typography variant="h4" gutterBottom sx={{ fontWeight: 700 }}>
          Terms and Conditions
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Last updated: March 2026 · Service: Creator Match
        </Typography>
        <Typography variant="body2" sx={{ mb: 3 }}>
          By creating an account, you agree to these Terms and our acceptable
          use of the platform.
        </Typography>

        {section(
          "1. The service",
          "Creator Match connects brands and creators for marketing campaigns. We provide tools for discovery, campaigns, content, and payments. We are not a party to agreements between users; you contract directly with each other subject to campaign terms.",
        )}
        {section(
          "2. Accounts",
          "You must provide accurate information, keep credentials secure, and use one account per role as intended. You must be legally able to enter contracts in your jurisdiction. We may suspend or terminate accounts that violate these Terms or harm the community.",
        )}
        {section(
          "3. Campaigns and content",
          "Campaign details, deliverables, and compensation are set between brand and creator. You must honor commitments, submit authentic content, and comply with applicable advertising disclosure rules (e.g. #ad). Prohibited content includes illegal material, harassment, fraud, and IP infringement.",
        )}
        {section(
          "4. Payments",
          "Amounts shown in Indian Rupees (INR) unless stated otherwise. Payment flows may use third-party processors; their terms may apply. You are responsible for taxes and charges where applicable.",
        )}
        {section(
          "5. Privacy and data",
          "You grant the licence needed to operate the service (e.g. hosting profile and campaign data). Do not scrape or misuse other users’ data. See how we handle data in our privacy practices communicated in-app.",
        )}
        {section(
          "6. Limitation of liability",
          "The platform is provided “as is.” To the maximum extent permitted by law, Creator Match and its operators are not liable for indirect or consequential losses arising from use of the service or dealings between users.",
        )}
        {section(
          "7. Changes",
          "We may update these Terms. Continued use after changes constitutes acceptance of the updated Terms. Material changes may be highlighted at login or registration.",
        )}
        {section(
          "8. Contact",
          "For questions about these Terms, use Contact / Support options in the app.",
        )}

        <MuiLink component={Link} to="/register" underline="hover">
          ← Back to registration
        </MuiLink>
      </Paper>
    </Container>
  );
};

export default TermsAndConditions;
