import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useSelector } from "react-redux";
import { useAuth } from "../contexts/AuthContext";
import {
  Dialog,
  Box,
  Typography,
  Button,
  IconButton,
  LinearProgress,
  useTheme,
  alpha,
  Fade,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ArrowBackIosNewIcon from "@mui/icons-material/ArrowBackIosNew";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import WavingHandIcon from "@mui/icons-material/WavingHand";
import HomeIcon from "@mui/icons-material/Home";
import CampaignIcon from "@mui/icons-material/Campaign";
import RateReviewIcon from "@mui/icons-material/RateReview";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import PersonIcon from "@mui/icons-material/Person";
import RocketLaunchIcon from "@mui/icons-material/RocketLaunch";
import ExploreIcon from "@mui/icons-material/Explore";
import AssignmentTurnedInIcon from "@mui/icons-material/AssignmentTurnedIn";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import SecurityIcon from "@mui/icons-material/Security";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import { hasCompletedOnboardingTour, markOnboardingTourComplete } from "../utils/onboardingStorage";

const OPEN_EVENT = "open-platform-tour";

function BulletList({ items }) {
  return (
    <List dense disablePadding sx={{ mt: 1 }}>
      {items.map((text, i) => (
        <ListItem key={i} sx={{ py: 0.35, alignItems: "flex-start" }}>
          <ListItemIcon sx={{ minWidth: 28, mt: 0.35 }}>
            <CheckCircleOutlineIcon color="primary" sx={{ fontSize: 18 }} />
          </ListItemIcon>
          <ListItemText
            primary={text}
            primaryTypographyProps={{ variant: "body2", color: "text.secondary", lineHeight: 1.55 }}
          />
        </ListItem>
      ))}
    </List>
  );
}

function buildSteps(role) {
  const commonWelcome = {
    title: "Welcome aboard",
    subtitle: "Your quick map of this workspace",
    icon: WavingHandIcon,
    gradient: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #a855f7 100%)",
    body:
      "This platform connects brands and creators for sponsored content, campaigns, and collaborations. Use the tour below to learn where everything lives—so you can move with confidence from day one.",
    bullets: [
      "The top bar is your compass: Home, campaigns, messages, and alerts are always one click away.",
      "You can replay this tour anytime from your profile menu → “Platform tour”.",
    ],
  };

  if (role === "admin") {
    return [
      {
        ...commonWelcome,
        title: "Welcome, moderator",
        body:
          "You help keep the marketplace safe and fair. This short guide highlights where moderation and oversight tools live.",
        bullets: [
          "Use the Admin Dashboard for reports, users, and campaign oversight.",
          "Sensitive actions should follow your internal policies—we surface data to support your workflow.",
        ],
      },
      {
        title: "Admin Dashboard",
        subtitle: "Central control room",
        icon: AdminPanelSettingsIcon,
        gradient: "linear-gradient(135deg, #0f766e 0%, #0d9488 45%, #14b8a6 100%)",
        body:
          "Open Admin Dashboard from the top navigation. From there you can review activity, handle escalations, and monitor platform health depending on how your deployment is configured.",
        bullets: [
          "Start here when investigating a report or checking system-wide activity.",
          "Bookmark this area—you’ll return to it often.",
        ],
      },
      {
        title: "Safety & trust",
        subtitle: "Reports and enforcement",
        icon: SecurityIcon,
        gradient: "linear-gradient(135deg, #b45309 0%, #d97706 55%, #f59e0b 100%)",
        body:
          "User safety depends on timely review. Use admin tools to inspect accounts, campaigns, and content issues. Pair platform data with your team’s process for warnings, suspensions, or other actions.",
        bullets: [
          "Cross-check notifications and messages when resolving disputes.",
          "Document outcomes according to your organization’s guidelines.",
        ],
      },
      {
        title: "Support & communication",
        subtitle: "Stay reachable",
        icon: NotificationsActiveIcon,
        gradient: "linear-gradient(135deg, #7c3aed 0%, #8b5cf6 50%, #a78bfa 100%)",
        body:
          "Users may reach out via Contact admin or in-app messaging. Keeping response paths clear builds trust across brands and creators.",
        bullets: [
          "Check messages and notifications regularly for urgent issues.",
          "Use profile settings to keep your admin contact channels accurate.",
        ],
      },
      {
        title: "You’re set",
        subtitle: "Dive into the dashboard",
        icon: RocketLaunchIcon,
        gradient: "linear-gradient(135deg, #059669 0%, #10b981 45%, #34d399 100%)",
        body:
          "That’s the essentials. Head to Admin Dashboard to begin. You can reopen this tour from the profile menu whenever you need a refresher.",
        bullets: ["Tip: Keep this tab pinned during active moderation shifts."],
      },
    ];
  }

  if (role === "brand") {
    return [
      {
        ...commonWelcome,
        title: "Welcome, brand partner",
        body:
          "You’re here to launch campaigns and collaborate with creators. This tour walks through the main screens you’ll use to publish briefs, review applicants, and track progress.",
        bullets: [
          "Campaigns are the core unit: create one, invite or accept creators, then manage deliverables.",
          "Everything important surfaces in Notifications—approvals, submissions, and messages.",
        ],
      },
      {
        title: "Home & discovery",
        subtitle: "Feed, search, and people",
        icon: HomeIcon,
        gradient: "linear-gradient(135deg, #2563eb 0%, #3b82f6 50%, #60a5fa 100%)",
        body:
          "Home is your social hub: see posts from the community, discover creators, and use search to find the right partners. It’s a great place to warm up before opening a formal campaign.",
        bullets: [
          "Follow interesting creators to stay on their radar.",
          "Suggested users and trends help you explore who’s active on the platform.",
        ],
      },
      {
        title: "Campaigns you run",
        subtitle: "Create, list, and edit",
        icon: CampaignIcon,
        gradient: "linear-gradient(135deg, #db2777 0%, #ec4899 45%, #f472b6 100%)",
        body:
          "Use Create campaign to define goals, budget, timelines, and deliverables. Your campaigns list shows everything live and in draft. Open any campaign to see details, invited creators, and status at a glance.",
        bullets: [
          "Clear briefs get better applications—spell out deliverables and brand guidelines.",
          "You can review applications from the campaign page or via Review applications in the nav.",
        ],
      },
      {
        title: "Review applications",
        subtitle: "Choose your collaborators",
        icon: RateReviewIcon,
        gradient: "linear-gradient(135deg, #7c2d12 0%, #ea580c 55%, #fb923c 100%)",
        body:
          "When creators apply (or respond to invites), you’ll accept or decline them here. Optional messages help you give quick feedback—creators see your note in their notifications and on the campaign page.",
        bullets: [
          "Accepted creators may need to sign your collaboration agreement—follow prompts in notifications.",
          "Declined creators still deserve a short reason when possible—it improves trust.",
        ],
      },
      {
        title: "Stay in sync",
        subtitle: "Notifications & messages",
        icon: NotificationsActiveIcon,
        gradient: "linear-gradient(135deg, #4f46e5 0%, #6366f1 50%, #818cf8 100%)",
        body:
          "The bell is for system updates: applications, content submitted for review, payments, and invitations. Messages are for direct chat with creators—use both so nothing slips through.",
        bullets: [
          "Unread badges help you prioritize what needs a click today.",
          "Content submissions often include approve/reject actions right from the notification.",
        ],
      },
      {
        title: "Payments & completion",
        subtitle: "When work is done",
        icon: AccountBalanceWalletIcon,
        gradient: "linear-gradient(135deg, #047857 0%, #059669 50%, #10b981 100%)",
        body:
          "Completed campaigns and payment steps appear as you approve deliverables and process payouts according to your workflow. Use Completed campaigns to review history and My payments (where available) for finance tracking.",
        bullets: [
          "Approve content from notifications or campaign content views when creators submit work.",
          "Keep receipts and payment proof aligned with your finance process.",
        ],
      },
      {
        title: "Profile & help",
        subtitle: "Your identity on the platform",
        icon: PersonIcon,
        gradient: "linear-gradient(135deg, #6d28d9 0%, #7c3aed 50%, #a78bfa 100%)",
        body:
          "Your profile is how creators recognize your brand. Update logo, description, and links so applications feel legitimate. Use Contact admin if you need platform support—the moon icon toggles dark mode for comfortable long sessions.",
        bullets: [
          "Strong profiles attract stronger creator applications.",
          "Terms and policies are linked from the public site—ensure your team is aligned.",
        ],
      },
      {
        title: "You’re ready to launch",
        subtitle: "Next step: create or open a campaign",
        icon: RocketLaunchIcon,
        gradient: "linear-gradient(135deg, #0ea5e9 0%, #06b6d4 45%, #22d3ee 100%)",
        body:
          "You now know the layout: Home for discovery, campaigns for execution, notifications for momentum, and profile for credibility. Start with Create campaign or open an existing draft from your list.",
        bullets: [
          "Replay this tour anytime from your avatar menu → Platform tour.",
          "Good luck with your collaborations!",
        ],
      },
    ];
  }

  // influencer (default)
  return [
    {
      ...commonWelcome,
      title: "Welcome, creator",
      body:
        "You’re here to find brand deals, deliver content, and get paid. This tour shows where to browse opportunities, manage active work, and stay on top of messages and payouts.",
      bullets: [
        "Campaigns are posted by brands—apply or respond to invites that match your niche.",
        "Contracts and deliverables are tied to each campaign—always read the brief before accepting.",
      ],
    },
    {
      title: "Home & community",
      subtitle: "Feed and discovery",
      icon: HomeIcon,
      gradient: "linear-gradient(135deg, #2563eb 0%, #3b82f6 50%, #60a5fa 100%)",
      body:
        "Home is your social layer: see what others post, discover brands, and use search to find collaboration opportunities beyond the formal campaign list.",
      bullets: [
        "Following brands or peers helps you stay visible in the ecosystem.",
        "Trending topics can inspire your next pitch or application note.",
      ],
    },
    {
      title: "Find campaigns",
      subtitle: "Browse & apply",
      icon: ExploreIcon,
      gradient: "linear-gradient(135deg, #db2777 0%, #ec4899 45%, #f472b6 100%)",
      body:
        "Browse campaigns lists open and upcoming sponsorships. Read requirements, compensation, and deadlines carefully. When you apply, add a short optional message—brands use it to understand your fit.",
      bullets: [
        "Only apply to briefs you can realistically deliver on time.",
        "Invitations may arrive in notifications—accept or decline with an optional note.",
      ],
    },
    {
      title: "Active work",
      subtitle: "My campaigns & contracts",
      icon: AssignmentTurnedInIcon,
      gradient: "linear-gradient(135deg, #b45309 0%, #d97706 55%, #fbbf24 100%)",
      body:
        "My campaigns holds everything you’ve joined. From there (and from each campaign page) you’ll submit content, track deliverables, and sign agreements when the brand accepts you.",
      bullets: [
        "Electronic signing may be required—use your legal name when prompted.",
        "Deliver exactly what the brief asks for to avoid revision loops.",
      ],
    },
    {
      title: "Content & payments",
      subtitle: "Submit, revise, get paid",
      icon: AccountBalanceWalletIcon,
      gradient: "linear-gradient(135deg, #047857 0%, #059669 50%, #34d399 100%)",
      body:
        "Upload or link your deliverables per campaign instructions. Brands may approve or request changes—feedback appears in notifications. My payments summarizes compensation status when your org enables it.",
      bullets: [
        "Respond quickly to revision requests to stay in good standing.",
        "Keep tax and payout details accurate in your profile if requested.",
      ],
    },
    {
      title: "Stay responsive",
      subtitle: "Notifications & messages",
      icon: NotificationsActiveIcon,
      gradient: "linear-gradient(135deg, #4f46e5 0%, #6366f1 50%, #a5b4fc 100%)",
      body:
        "The bell aggregates invites, application decisions, content review results, and payment cues. Messages let you chat directly with brands—professional, timely replies build long-term partnerships.",
      bullets: [
        "Treat notification badges as a lightweight to-do list.",
        "Never miss a contract or submission deadline hiding in the feed.",
      ],
    },
    {
      title: "Your creator profile",
      subtitle: "Trust and bookings",
      icon: PersonIcon,
      gradient: "linear-gradient(135deg, #6d28d9 0%, #7c3aed 50%, #c4b5fd 100%)",
      body:
        "Brands review your profile when deciding on applications. Showcase your best platforms, audience, and past work. Use Contact admin if you need help; toggle dark mode with the moon icon if you prefer it.",
      bullets: [
        "A complete profile improves acceptance rates.",
        "Visit other creators’ profiles for inspiration—not to copy.",
      ],
    },
    {
      title: "Go win collaborations",
      subtitle: "Start with Browse campaigns",
      icon: RocketLaunchIcon,
      gradient: "linear-gradient(135deg, #0ea5e9 0%, #06b6d4 45%, #22d3ee 100%)",
      body:
        "You’re oriented: Browse campaigns to find your next brief, My campaigns for active jobs, notifications for anything urgent. Replay this tour from your avatar menu whenever you want a refresher.",
      bullets: [
        "Quality applications beat quantity—tailor each note to the brand.",
        "Good luck—we’re glad you’re here!",
      ],
    },
  ];
}

export default function PlatformOnboardingTour() {
  const theme = useTheme();
  const { user: authUser } = useAuth();
  const reduxUser = useSelector((s) => s.auth.user);
  const user = reduxUser || authUser;
  const userId = user?._id || user?.id;

  const role = user?.role || "influencer";
  const steps = useMemo(() => buildSteps(role), [role]);

  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const total = steps.length;
  const step = steps[stepIndex];
  const Icon = step?.icon || WavingHandIcon;

  const finishTour = useCallback(() => {
    if (userId) markOnboardingTourComplete(userId);
    setOpen(false);
    setStepIndex(0);
  }, [userId]);

  const tryAutoOpen = useCallback(() => {
    if (!userId) return;
    if (hasCompletedOnboardingTour(userId)) return;
    const t = setTimeout(() => setOpen(true), 400);
    return () => clearTimeout(t);
  }, [userId]);

  useEffect(() => {
    return tryAutoOpen();
  }, [tryAutoOpen]);

  useEffect(() => {
    const onReplay = () => {
      if (!userId) return;
      setStepIndex(0);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onReplay);
    return () => window.removeEventListener(OPEN_EVENT, onReplay);
  }, [userId]);

  const goNext = () => {
    if (stepIndex < total - 1) setStepIndex((i) => i + 1);
    else finishTour();
  };

  const goBack = () => {
    if (stepIndex > 0) setStepIndex((i) => i - 1);
  };

  if (!user) return null;

  return (
    <Dialog
      open={open}
      onClose={finishTour}
      maxWidth="md"
      fullWidth
      slotProps={{
        backdrop: {
          sx: { backdropFilter: "blur(8px)", bgcolor: alpha("#000", 0.5) },
        },
      }}
      PaperProps={{
        elevation: 24,
        sx: {
          borderRadius: 3,
          overflow: "hidden",
          maxHeight: "min(92vh, 720px)",
        },
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          minHeight: { sm: 420 },
        }}
      >
        <Box
          sx={{
            width: { xs: "100%", sm: "42%" },
            minHeight: { xs: 160, sm: "auto" },
            background: step.gradient,
            position: "relative",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            p: 3,
            color: "#fff",
          }}
        >
          <IconButton
            onClick={finishTour}
            sx={{
              position: "absolute",
              top: 8,
              right: 8,
              color: "rgba(255,255,255,0.9)",
            }}
            aria-label="Close tour"
          >
            <CloseIcon />
          </IconButton>
          <Box
            sx={{
              width: 100,
              height: 100,
              borderRadius: "24px",
              bgcolor: alpha("#fff", 0.15),
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `0 12px 40px ${alpha("#000", 0.2)}`,
            }}
          >
            <Icon sx={{ fontSize: 52 }} />
          </Box>
          <Typography variant="caption" sx={{ mt: 2, opacity: 0.9, letterSpacing: 1 }}>
            STEP {stepIndex + 1} / {total}
          </Typography>
        </Box>

        <Box
          sx={{
            flex: 1,
            p: { xs: 2.5, sm: 3 },
            display: "flex",
            flexDirection: "column",
            bgcolor: "background.paper",
          }}
        >
          <LinearProgress
            variant="determinate"
            value={((stepIndex + 1) / total) * 100}
            sx={{
              mb: 2,
              height: 6,
              borderRadius: 3,
              bgcolor: alpha(theme.palette.primary.main, 0.12),
              "& .MuiLinearProgress-bar": { borderRadius: 3 },
            }}
          />

          <Fade in key={stepIndex}>
            <Box sx={{ flex: 1, overflow: "auto", pr: 0.5 }}>
              <Typography variant="overline" color="primary" fontWeight={700}>
                {step.subtitle}
              </Typography>
              <Typography variant="h5" fontWeight={800} sx={{ mt: 0.5, mb: 1.5, lineHeight: 1.25 }}>
                {step.title}
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                {step.body}
              </Typography>
              {step.bullets?.length ? <BulletList items={step.bullets} /> : null}
            </Box>
          </Fade>

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
              mt: 2,
              pt: 2,
              borderTop: 1,
              borderColor: "divider",
            }}
          >
            <Button size="small" onClick={finishTour} color="inherit">
              Skip tour
            </Button>
            <Box sx={{ display: "flex", gap: 1 }}>
              <Button
                size="medium"
                onClick={goBack}
                disabled={stepIndex === 0}
                startIcon={<ArrowBackIosNewIcon sx={{ fontSize: 14 }} />}
              >
                Back
              </Button>
              <Button
                size="medium"
                variant="contained"
                onClick={goNext}
                endIcon={
                  stepIndex < total - 1 ? (
                    <ArrowForwardIosIcon sx={{ fontSize: 14 }} />
                  ) : null
                }
              >
                {stepIndex < total - 1 ? "Next" : "Get started"}
              </Button>
            </Box>
          </Box>
        </Box>
      </Box>
    </Dialog>
  );
}

export function dispatchOpenPlatformTour() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}
