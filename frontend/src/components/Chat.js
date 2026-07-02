import React, { useState, useEffect, useRef } from "react";
import {
  Box,
  Paper,
  Typography,
  TextField,
  IconButton,
  Avatar,
  Divider,
  CircularProgress,
  Badge,
  InputAdornment,
  Button,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import {
  Send as SendIcon,
  AttachFile as AttachFileIcon,
  Image as ImageIcon,
  InsertDriveFile as FileIcon,
  CheckCircleOutline as ReadIcon,
  Check as SentIcon,
  Done as DeliveredIcon,
} from "@mui/icons-material";
import { useSelector } from "react-redux";
import api from "../services/api";
import io from "socket.io-client";
import MessageBubble from "./messages/MessageBubble";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import useMediaQuery from "@mui/material/useMediaQuery";

const Chat = ({ campaignId, otherUser, campaignTitle, onBack, sx }) => {
  const currentUser = useSelector((state) => state.auth.user);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [attachmentAnchor, setAttachmentAnchor] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewDialog, setPreviewDialog] = useState(false);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const token = localStorage.getItem("token");
  const isMobile = useMediaQuery("(max-width:899px)");

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  /** SOCKET.IO CONNECTION **/
  useEffect(() => {
    const newSocket = io("http://localhost:5000", {
      auth: { token },
    });

    newSocket.on("connect", () => {
      console.log("Connected to socket server");
    });

    newSocket.on("newMessage", (message) => {
      setMessages((prev) => [...prev, message]);
      scrollToBottom();
    });

    newSocket.on("userTyping", ({ userId }) => {
      if (userId === otherUser._id) {
        setIsTyping(true);
        setTimeout(() => setIsTyping(false), 3000);
      }
    });

    setSocket(newSocket);

    return () => newSocket.disconnect();
  }, [token, otherUser._id]);

  /** INITIAL FETCH **/
  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const response = await api.get(
          `/api/messages/${campaignId}/${otherUser._id}`
        );
        setMessages(response.data);
        setLoading(false);
        scrollToBottom();
      } catch (error) {
        console.error("Error fetching messages:", error);
        setLoading(false);
      }
    };

    if (campaignId && otherUser?._id) {
      fetchMessages();
    }
  }, [campaignId, otherUser, token]);

  /** SEND MESSAGE **/
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if ((!newMessage.trim() && !selectedFile) || loading) return;

    try {
      const formData = new FormData();
      if (newMessage.trim()) {
        formData.append("content", newMessage.trim());
      }
      if (selectedFile) {
        formData.append("file", selectedFile);
      }
      formData.append("receiverId", otherUser._id);
      formData.append("campaignId", campaignId);

      const response = await api.post("/api/messages", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setMessages((prev) => [...prev, response.data]);
      setNewMessage("");
      setSelectedFile(null);
      setPreviewDialog(false);
      scrollToBottom();

      // emit via socket so receiver sees immediately
      if (socket) {
        socket.emit("sendMessage", response.data);
      }
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  /** TYPING INDICATOR **/
  const handleTyping = () => {
    if (socket && otherUser?._id) {
      socket.emit("typing", { receiverId: otherUser._id });
    }
  };

  /** ATTACHMENTS **/
  const handleAttachmentClick = (event) => {
    setAttachmentAnchor(event.currentTarget);
  };
  const handleAttachmentClose = () => {
    setAttachmentAnchor(null);
  };
  const handleFileSelect = () => {
    handleAttachmentClose();
    fileInputRef.current.click();
  };
  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPreviewDialog(true);
    }
  };
  const handlePreviewClose = () => {
    setSelectedFile(null);
    setPreviewDialog(false);
  };

  /** STATUS ICON **/
  const getMessageStatus = (message) => {
    if (message.read) {
      return <ReadIcon sx={{ fontSize: 16, color: "success.main" }} />;
    } else if (message.delivered) {
      return <DeliveredIcon sx={{ fontSize: 16, color: "primary.main" }} />;
    } else {
      return <SentIcon sx={{ fontSize: 16, color: "text.secondary" }} />;
    }
  };

  if (loading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="400px"
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Paper
      elevation={0}
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        width: "100%",
        maxWidth: "100%",
        borderRadius: 0,
        ...sx,
      }}
    >
      {/* Campaign ribbon (matches screenshot) */}
      {campaignTitle ? (
        <Box
          sx={{
            position: "sticky",
            top: 0,
            zIndex: 3,
            px: 2,
            py: 1,
            bgcolor: "background.paper",
            borderBottom: "1px solid",
            borderColor: "divider",
          }}
        >
          <Typography variant="body2" color="text.secondary">
            Campaign:{" "}
            <Box component="span" sx={{ fontWeight: 600, color: "primary.main" }}>
              {campaignTitle}
            </Box>
          </Typography>
        </Box>
      ) : null}

      {/* Header */}
      <Box
        sx={{
          position: "sticky",
          top: campaignTitle ? 44 : 0,
          zIndex: 2,
          px: 1.5,
          py: 1,
          bgcolor: "background.paper",
          display: "flex",
          alignItems: "center",
          gap: 1.25,
        }}
      >
        {isMobile && typeof onBack === "function" && (
          <IconButton size="small" onClick={onBack} aria-label="Back to chats">
            <ArrowBackIcon fontSize="small" />
          </IconButton>
        )}
        <Avatar
          src={otherUser.profilePictureUrl || otherUser.profileImage}
          alt={otherUser.name}
          sx={{ width: 36, height: 36 }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Box>
            <Typography variant="h6" noWrap sx={{ fontWeight: 700, lineHeight: 1.15 }}>
              {otherUser.name}
            </Typography>
            {isTyping && (
              <Typography variant="caption" color="text.secondary">
                typing...
              </Typography>
            )}
          </Box>
        </Box>
      </Box>

      {/* Messages */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          px: 2,
          py: 1.5,
          bgcolor: "rgba(0,0,0,0.02)",
          scrollBehavior: "smooth",
        }}
      >
        {messages.map((message) => {
          const senderId =
            message.sender?._id != null ? message.sender._id : message.sender;
          const isMine =
            currentUser?._id != null
              ? String(senderId) === String(currentUser._id)
              : String(senderId) !== String(otherUser._id);
          const avatarSrc =
            message.sender?.profilePictureUrl || message.sender?.profileImage;
          return (
            <MessageBubble
              key={message._id}
              isMine={isMine}
              createdAt={message.createdAt}
              statusIcon={getMessageStatus(message)}
              avatarSrc={avatarSrc}
              avatarAlt={message.sender?.name || ""}
            >
              {message.fileUrl && (
                <Box sx={{ mb: message.content ? 1 : 0 }}>
                  {message.fileType?.startsWith("image/") ? (
                    <img
                      src={message.fileUrl}
                      alt="Shared"
                      style={{ maxWidth: "100%", borderRadius: 8, display: "block" }}
                    />
                  ) : (
                    <Button
                      startIcon={<FileIcon />}
                      variant="outlined"
                      size="small"
                      href={message.fileUrl}
                      target="_blank"
                      sx={{
                        color: isMine ? "common.white" : "primary.main",
                        borderColor: "currentcolor",
                      }}
                    >
                      {message.fileName}
                    </Button>
                  )}
                </Box>
              )}
              {message.content ? (
                <Typography
                  variant="body2"
                  sx={{ whiteSpace: "pre-wrap", color: "inherit" }}
                >
                  {message.content}
                </Typography>
              ) : null}
            </MessageBubble>
          );
        })}
        <div ref={messagesEndRef} />
      </Box>

      {/* Input */}
      <Box
        sx={{
          position: "sticky",
          bottom: 0,
          zIndex: 2,
          px: 1.5,
          py: 0.75,
          bgcolor: "background.paper",
        }}
      >
        <form onSubmit={handleSendMessage}>
          <TextField
            fullWidth
            size="small"
            multiline
            maxRows={3}
            value={newMessage}
            onChange={(e) => {
              setNewMessage(e.target.value);
              handleTyping();
            }}
            placeholder="Type a message..."
            variant="outlined"
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton onClick={handleAttachmentClick}>
                    <AttachFileIcon />
                  </IconButton>
                  <IconButton
                    type="submit"
                    disabled={!newMessage.trim() && !selectedFile}
                  >
                    <SendIcon />
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={{
              "& .MuiOutlinedInput-root": {
                borderRadius: 999,
                bgcolor: "grey.50",
              },
              "& .MuiOutlinedInput-input": {
                py: 0.9,
                fontSize: 14,
              },
            }}
          />
        </form>
      </Box>

      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        style={{ display: "none" }}
        onChange={handleFileChange}
        accept="image/*,.pdf,.doc,.docx"
      />

      {/* Attachment menu */}
      <Menu
        anchorEl={attachmentAnchor}
        open={Boolean(attachmentAnchor)}
        onClose={handleAttachmentClose}
      >
        <MenuItem onClick={handleFileSelect}>
          <ImageIcon sx={{ mr: 1 }} /> Image
        </MenuItem>
        <MenuItem onClick={handleFileSelect}>
          <FileIcon sx={{ mr: 1 }} /> Document
        </MenuItem>
      </Menu>

      {/* File preview */}
      <Dialog
        open={previewDialog}
        onClose={handlePreviewClose}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            width: "1000px",
            maxWidth: "95vw",
          },
        }}
      >
        <DialogTitle>Send File</DialogTitle>
        <DialogContent>
          {selectedFile && selectedFile.type.startsWith("image/") ? (
            <img
              src={URL.createObjectURL(selectedFile)}
              alt="Preview"
              style={{ maxWidth: "100%", maxHeight: 300 }}
            />
          ) : (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <FileIcon />
              <Typography>{selectedFile?.name}</Typography>
            </Box>
          )}
          <TextField
            fullWidth
            multiline
            maxRows={4}
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Add a message..."
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handlePreviewClose}>Cancel</Button>
          <Button onClick={handleSendMessage} variant="contained">
            Send
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
};

export default Chat;
