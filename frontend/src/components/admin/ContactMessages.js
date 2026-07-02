import React, { useState, useEffect, useCallback } from "react";
import adminService from "../../services/adminService";

const ContactMessages = () => {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState(null);

  const fetchMessages = useCallback(async () => {
    try {
      setLoading(true);
      const data = await adminService.getContactMessages();
      setMessages(data);
    } catch (err) {
      setError("Failed to load contact messages");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  const handleMarkRead = async (id, e) => {
    e.stopPropagation();
    try {
      await adminService.markContactMessageRead(id);
      setMessages((prev) =>
        prev.map((m) => (m._id === id ? { ...m, read: true } : m))
      );
    } catch {
      // ignore
    }
  };

  const handleExpand = async (msg) => {
    if (expanded === msg._id) {
      setExpanded(null);
      return;
    }
    setExpanded(msg._id);
    if (!msg.read) {
      try {
        await adminService.markContactMessageRead(msg._id);
        setMessages((prev) =>
          prev.map((m) => (m._id === msg._id ? { ...m, read: true } : m))
        );
      } catch {
        // ignore
      }
    }
  };

  const filtered = messages.filter((m) => {
    const matchesSearch =
      !search ||
      m.data?.fromName?.toLowerCase().includes(search.toLowerCase()) ||
      m.data?.fromEmail?.toLowerCase().includes(search.toLowerCase()) ||
      m.data?.subject?.toLowerCase().includes(search.toLowerCase()) ||
      m.data?.preview?.toLowerCase().includes(search.toLowerCase());
    const matchesFilter =
      filter === "all" ||
      (filter === "unread" && !m.read) ||
      (filter === "read" && m.read);
    return matchesSearch && matchesFilter;
  });

  const unreadCount = messages.filter((m) => !m.read).length;

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const roleColor = (role) => {
    if (role === "brand") return "#2563EB";
    if (role === "influencer") return "#7C3AED";
    return "#64748B";
  };

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", padding: "40px" }}>
        <div className="admin-loading-spinner" style={{ width: 48, height: 48 }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-alert admin-alert-error" style={{ margin: "20px 0" }}>
        {error}
      </div>
    );
  }

  return (
    <div>
      {/* Header row */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 700, color: "#1e293b" }}>
            Contact Messages
          </h2>
          {unreadCount > 0 && (
            <span style={{
              display: "inline-block",
              marginTop: 4,
              background: "#2563EB",
              color: "white",
              fontSize: "0.75rem",
              fontWeight: 700,
              padding: "2px 10px",
              borderRadius: 20,
            }}>
              {unreadCount} unread
            </span>
          )}
        </div>
        <button className="admin-btn admin-btn-secondary admin-btn-sm" onClick={fetchMessages}>
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="admin-search-container">
        <input
          className="admin-search-input"
          placeholder="Search by name, email or subject..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="admin-filter-select"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All messages</option>
          <option value="unread">Unread</option>
          <option value="read">Read</option>
        </select>
      </div>

      {/* Messages list */}
      {filtered.length === 0 ? (
        <div className="admin-empty-state">
          <svg className="admin-empty-state-icon" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
          <p className="admin-empty-state-title">No messages found</p>
          <p className="admin-empty-state-text">
            {filter !== "all" ? "Try changing the filter" : "No one has contacted admin yet"}
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.map((msg) => (
            <div
              key={msg._id}
              onClick={() => handleExpand(msg)}
              style={{
                background: msg.read ? "#fff" : "#eff6ff",
                border: `1.5px solid ${msg.read ? "#e2e8f0" : "#93c5fd"}`,
                borderRadius: 12,
                padding: "16px 20px",
                cursor: "pointer",
                transition: "box-shadow 0.2s",
                boxShadow: expanded === msg._id ? "0 4px 16px rgba(37,99,235,0.1)" : "0 1px 4px rgba(0,0,0,0.06)",
              }}
            >
              {/* Top row */}
              <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
                {/* Avatar */}
                <div style={{
                  width: 42,
                  height: 42,
                  borderRadius: "50%",
                  background: `linear-gradient(135deg, ${roleColor(msg.data?.fromRole)} 0%, #1d4ed8 100%)`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "white",
                  fontWeight: 700,
                  fontSize: "1rem",
                  flexShrink: 0,
                }}>
                  {(msg.data?.fromName || "?")[0].toUpperCase()}
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: msg.read ? 600 : 800, color: "#1e293b", fontSize: "0.95rem" }}>
                      {msg.data?.fromName || "Unknown"}
                    </span>
                    <span style={{
                      background: roleColor(msg.data?.fromRole) + "18",
                      color: roleColor(msg.data?.fromRole),
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: 12,
                      textTransform: "capitalize",
                    }}>
                      {msg.data?.fromRole || "user"}
                    </span>
                    {!msg.read && (
                      <span style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: "#2563EB",
                        display: "inline-block",
                      }} />
                    )}
                  </div>
                  <div style={{ color: "#64748b", fontSize: "0.82rem", marginTop: 1 }}>
                    {msg.data?.fromEmail}
                  </div>
                  <div style={{ fontWeight: 700, color: "#1e293b", fontSize: "0.9rem", marginTop: 4 }}>
                    {msg.data?.subject}
                  </div>
                  {expanded !== msg._id && (
                    <div style={{
                      color: "#64748b",
                      fontSize: "0.85rem",
                      marginTop: 4,
                      overflow: "hidden",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                    }}>
                      {msg.data?.preview}
                    </div>
                  )}
                </div>

                {/* Right side */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, flexShrink: 0 }}>
                  <span style={{ color: "#94a3b8", fontSize: "0.78rem", whiteSpace: "nowrap" }}>
                    {formatDate(msg.createdAt)}
                  </span>
                  {!msg.read && (
                    <button
                      className="admin-btn admin-btn-secondary admin-btn-sm"
                      style={{ fontSize: "0.75rem", padding: "3px 10px" }}
                      onClick={(e) => handleMarkRead(msg._id, e)}
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>

              {/* Expanded body */}
              {expanded === msg._id && (
                <div style={{
                  marginTop: 14,
                  paddingTop: 14,
                  borderTop: "1px solid #e2e8f0",
                }}>
                  <p style={{
                    color: "#334155",
                    fontSize: "0.9rem",
                    lineHeight: 1.7,
                    margin: 0,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                  }}>
                    {msg.data?.preview}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ContactMessages;
