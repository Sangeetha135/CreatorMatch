// Must be set before any Date operations or module imports that use dates.
process.env.TZ = "Asia/Kolkata";

require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const http = require("http");
const socketIo = require("socket.io");
const jwt = require("jsonwebtoken");

const userRoutes = require("./routes/userRoutes");
const campaignRoutes = require("./routes/campaignRoutes");
const youtubeRoutes = require("./routes/youtubeRoutes");
const instagramRoutes = require("./routes/instagramRoutes");
const authRoutes = require("./routes/authRoutes");
const creatorRoutes = require("./routes/creatorRoutes");
const invitationRoutes = require("./routes/invitationRoutes");
const contentRoutes = require("./routes/contentRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const messageRoutes = require("./routes/messageRoutes");
const postRoutes = require("./routes/postRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const adminRoutes = require("./routes/adminRoutes");
const followRoutes = require("./routes/followRoutes");
const miscRoutes = require("./routes/miscRoutes");
const cron = require("node-cron");
const { runPaymentDueReminders } = require("./jobs/paymentDueReminderJob");
const { runWeeklyYouTubeRefresh } = require("./jobs/youtubeWeeklyRefreshJob");

// At the very top, before any other code
console.log("Current working directory:", process.cwd());
console.log(
  "Full path to .env:",
  require("path").resolve(process.cwd(), ".env")
);

// Load environment variables from .env file
require("dotenv").config({ path: path.join(__dirname, ".env") });

// Debug environment variables
console.log("Environment Variables Check from server.js:");
console.log({
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  REDIRECT_URI: process.env.REDIRECT_URI,
});

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"],
  },
});

// Store io instance in app for use in controllers
app.set("io", io);

// Socket.IO authentication middleware
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) {
    return next(new Error("Authentication error"));
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.id;
    next();
  } catch (err) {
    next(new Error("Authentication error"));
  }
});

// Socket.IO connection handling
io.on("connection", (socket) => {
  console.log("User connected:", socket.userId);

  // Join user's room for private messages
  socket.join(socket.userId.toString());

  // Relay chat messages to receiver in real time
  socket.on("sendMessage", (message) => {
    if (message && message.receiver) {
      const receiverId =
        typeof message.receiver === "object"
          ? message.receiver._id
          : message.receiver;
      if (receiverId) {
        socket.to(receiverId.toString()).emit("newMessage", message);
      }
    }
  });

  socket.on("typing", ({ receiverId }) => {
    if (receiverId) {
      socket.to(receiverId.toString()).emit("userTyping", { userId: socket.userId });
    }
  });

  socket.on("markMessagesRead", ({ otherUserId, campaignId }) => {
    if (otherUserId) {
      socket.to(otherUserId.toString()).emit("messagesRead", {
        byUserId: socket.userId,
        campaignId,
      });
    }
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.userId);
  });
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Connect to MongoDB
const Campaign = require("./models/Campaign");
const { syncAllCampaignsStatus } = require("./utils/campaignStatus");

mongoose
  .connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log("Connected to MongoDB");
    try {
      const { processed, updated } = await syncAllCampaignsStatus(Campaign);
      if (updated > 0) {
        console.log(`Campaign status sync: ${updated}/${processed} campaigns updated (e.g. past end date → completed).`);
      }
    } catch (err) {
      console.warn("Campaign status sync on startup failed:", err.message);
    }
  })
  .catch((err) => console.error("MongoDB connection error:", err));

// Routes
app.use("/api/users", userRoutes);
app.use("/api/campaigns", campaignRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/youtube", youtubeRoutes);
app.use("/api/instagram", instagramRoutes);
app.use("/api/creators", creatorRoutes);
app.use("/api/invitations", invitationRoutes);
app.use("/api/content", contentRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/contracts", require("./routes/contractRoutes"));
app.use("/api", followRoutes);
app.use("/api", miscRoutes);

// Serve static files in production
if (process.env.NODE_ENV === "production") {
  app.use(express.static(path.join(__dirname, "../frontend/build")));
  app.get("*", (req, res) => {
    res.sendFile(path.resolve(__dirname, "../frontend/build", "index.html"));
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  res.status(statusCode);
  res.json({
    message: err.message,
    stack: process.env.NODE_ENV === "production" ? null : err.stack,
  });
});

const PORT = process.env.PORT || 5000;

// Use server.listen instead of app.listen
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  try {
    cron.schedule("0 9 * * *", () => {
      runPaymentDueReminders();
    });
    // Weekly Monday refresh for connected YouTube creator channels.
    cron.schedule("0 8 * * 1", async () => {
      try {
        const result = await runWeeklyYouTubeRefresh();
        console.log(
          `Weekly YouTube refresh: ${result.refreshed}/${result.total} refreshed, ${result.failed} failed.`
        );
      } catch (err) {
        console.warn("Weekly YouTube refresh scheduler failed:", err.message);
      }
    });
    setTimeout(() => runPaymentDueReminders(), 60000);
  } catch (e) {
    console.warn("Scheduler:", e.message);
  }
  console.log("Available routes:");
  console.log("- /api/users/*");
  console.log("- /api/campaigns/*");
  console.log("- /api/auth/*");
  console.log("- /api/youtube/*");
  console.log("- /api/instagram/*");
  console.log("- /api/creators/*");
  console.log("- /api/invitations/*");
  console.log("- /api/content/*");
  console.log("- /api/notifications/*");
  console.log("- /api/analytics/*");
  console.log("- /api/messages/*");
  console.log("- /api/posts/*");
  console.log("- /api/payments/*");
  console.log("- /api/admin/*");
  console.log("- /api (follow routes)");
});
