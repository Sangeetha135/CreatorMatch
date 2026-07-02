// 

import React, { useState, useEffect } from "react";
import adminService from "../../services/adminService";
import {
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";

// Layout & typography
const pageContainerStyle = {
  display: "flex",
  flexDirection: "column",
  gap: 24,
};

const headerRowStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: 16,
};

const headerTitleWrapperStyle = {
  display: "flex",
  alignItems: "center",
  gap: 8,
};

const headerIconStyle = {
  width: 24,
  height: 24,
  color: "#f59e0b",
};

const headerTitleStyle = {
  fontSize: 20,
  fontWeight: 600,
  color: "#111827",
  margin: 0,
};

const filterSelectStyle = {
  borderRadius: 6,
  border: "1px solid #d1d5db",
  padding: "6px 12px",
  fontSize: 14,
  color: "#111827",
  backgroundColor: "#ffffff",
};

// Loading skeleton
const loadingContainerStyle = {
  display: "flex",
  flexDirection: "column",
  gap: 12,
};

const loadingHeaderSkeletonStyle = {
  height: 40,
  backgroundColor: "#e5e7eb",
  borderRadius: 8,
};

const loadingRowSkeletonStyle = {
  height: 80,
  backgroundColor: "#e5e7eb",
  borderRadius: 8,
};

// Empty state & list card
const emptyStateCardStyle = {
  backgroundColor: "#ffffff",
  borderRadius: 12,
  border: "1px solid #e5e7eb",
  padding: 32,
  textAlign: "center",
  color: "#6b7280",
  fontSize: 14,
  boxShadow: "0 1px 2px rgba(0,0,0,0.05), 0 1px 3px rgba(0,0,0,0.1)",
};

const issuesCardStyle = {
  backgroundColor: "#ffffff",
  borderRadius: 12,
  border: "1px solid #e5e7eb",
  boxShadow: "0 1px 2px rgba(0,0,0,0.05), 0 1px 3px rgba(0,0,0,0.1)",
  overflow: "hidden",
};

const issuesListStyle = {
  listStyle: "none",
  margin: 0,
  padding: 0,
};

const issueItemStyle = {
  padding: "16px 24px",
  borderBottom: "1px solid #e5e7eb",
};

const issueRowStyle = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: 16,
};

const issueMainStyle = {
  flex: 1,
  minWidth: 0,
};

const amountStatusRowStyle = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  marginBottom: 4,
};

const amountTextStyle = {
  fontSize: 16,
  fontWeight: 600,
  color: "#111827",
};

const statusBadgeBaseStyle = {
  display: "inline-flex",
  alignItems: "center",
  padding: "2px 10px",
  borderRadius: 9999,
  fontSize: 12,
  fontWeight: 500,
  textTransform: "capitalize",
};

const openStatusBadgeStyle = {
  ...statusBadgeBaseStyle,
  backgroundColor: "#fef3c7",
  color: "#92400e",
};

const resolvedStatusBadgeStyle = {
  ...statusBadgeBaseStyle,
  backgroundColor: "#dcfce7",
  color: "#166534",
};

const dismissedStatusBadgeStyle = {
  ...statusBadgeBaseStyle,
  backgroundColor: "#e5e7eb",
  color: "#374151",
};

const metaLabelStyle = {
  fontSize: 13,
  color: "#4b5563",
  marginBottom: 2,
};

const descriptionBoxStyle = {
  marginTop: 8,
  fontSize: 14,
  color: "#111827",
  backgroundColor: "#f9fafb",
  padding: 8,
  borderRadius: 8,
};

const adminNotesStyle = {
  marginTop: 4,
  fontSize: 12,
  color: "#6b7280",
};

const metaFooterStyle = {
  marginTop: 4,
  fontSize: 11,
  color: "#9ca3af",
};

// Action buttons
const actionsWrapperStyle = {
  display: "flex",
  gap: 8,
};

const baseButtonStyle = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "6px 12px",
  borderRadius: 8,
  fontSize: 13,
  fontWeight: 500,
  cursor: "pointer",
  borderWidth: 1,
  borderStyle: "solid",
  backgroundColor: "#ffffff",
};

const resolveButtonStyle = {
  ...baseButtonStyle,
  borderColor: "#6ee7b7",
  color: "#166534",
  backgroundColor: "#ecfdf3",
};

const dismissButtonStyle = {
  ...baseButtonStyle,
  borderColor: "#d1d5db",
  color: "#374151",
  backgroundColor: "#ffffff",
};

const disabledButtonStyle = {
  opacity: 0.5,
  cursor: "not-allowed",
};

// Modal styles
const modalOverlayStyle = {
  position: "fixed",
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  backgroundColor: "rgba(0,0,0,0.5)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 50,
  padding: 16,
};

const modalCardStyle = {
  backgroundColor: "#ffffff",
  borderRadius: 12,
  boxShadow: "0 10px 15px rgba(0,0,0,0.1), 0 4px 6px rgba(0,0,0,0.1)",
  maxWidth: 480,
  width: "100%",
  padding: 24,
};

const modalTitleStyle = {
  fontSize: 18,
  fontWeight: 500,
  color: "#111827",
  marginBottom: 8,
};

const modalSubtitleStyle = {
  fontSize: 14,
  color: "#4b5563",
  marginBottom: 16,
};

const modalLabelStyle = {
  display: "block",
  fontSize: 13,
  fontWeight: 500,
  color: "#374151",
  marginBottom: 8,
};

const modalTextareaStyle = {
  width: "100%",
  borderRadius: 8,
  border: "1px solid #d1d5db",
  padding: 8,
  fontSize: 13,
  resize: "vertical",
  minHeight: 72,
};

const modalActionsRowStyle = {
  display: "flex",
  justifyContent: "flex-end",
  gap: 8,
  marginTop: 16,
};

const modalCancelButtonStyle = {
  padding: "8px 16px",
  fontSize: 13,
  fontWeight: 500,
  color: "#374151",
  backgroundColor: "#ffffff",
  borderRadius: 8,
  border: "1px solid #d1d5db",
  cursor: "pointer",
};

const modalConfirmResolveButtonStyle = {
  padding: "8px 16px",
  fontSize: 13,
  fontWeight: 500,
  color: "#ffffff",
  backgroundColor: "#16a34a",
  borderRadius: 8,
  border: "none",
  cursor: "pointer",
};

const modalConfirmDismissButtonStyle = {
  padding: "8px 16px",
  fontSize: 13,
  fontWeight: 500,
  color: "#ffffff",
  backgroundColor: "#4b5563",
  borderRadius: 8,
  border: "none",
  cursor: "pointer",
};

const PaymentIssuesTable = () => {
  const [issues, setIssues] = useState([]);
  const [pagination, setPagination] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState({ status: "open", page: 1, limit: 20 });
  const [modal, setModal] = useState(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchIssues();
  }, [filter]);

  const fetchIssues = async () => {
    try {
      setLoading(true);
      const data = await adminService.getPaymentIssues(filter);
      setIssues(Array.isArray(data?.issues) ? data.issues : []);
      setPagination(data?.pagination || {});
    } catch (err) {
      console.error(err);
      setIssues([]);
    } finally {
      setLoading(false);
    }
  };

  const handleResolve = (issue, action) => {
    setModal({ issue, action });
    setNotes("");
  };

  const submitResolve = async () => {
    if (!modal) return;
    try {
      setSubmitting(true);
      await adminService.resolvePaymentIssue(
        modal.issue._id,
        modal.action,
        notes,
      );
      setModal(null);
      setNotes("");
      fetchIssues();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (d) =>
    d ? new Date(d).toLocaleDateString("en-US", { dateStyle: "medium" }) : "—";

  if (loading) {
    return (
      <div style={loadingContainerStyle}>
        <div style={loadingHeaderSkeletonStyle} />
        {[...Array(5)].map((_, i) => (
          <div key={i} style={loadingRowSkeletonStyle} />
        ))}
      </div>
    );
  }

  return (
    <div style={pageContainerStyle}>
      <div style={headerRowStyle}>
        <div style={headerTitleWrapperStyle}>
          <ExclamationTriangleIcon style={headerIconStyle} />
          <h2 style={headerTitleStyle}>
            Payment issues (influencer didn’t receive payment)
          </h2>
        </div>
        <select
          value={filter.status}
          onChange={(e) =>
            setFilter((f) => ({ ...f, status: e.target.value, page: 1 }))
          }
          style={filterSelectStyle}
        >
          <option value="all">All</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
        </select>
      </div>

      {issues.length === 0 ? (
        <div style={emptyStateCardStyle}>No payment issues found.</div>
      ) : (
        <div style={issuesCardStyle}>
          <ul style={issuesListStyle}>
            {issues.map((issue) => (
              <li key={issue._id} style={issueItemStyle}>
                <div style={issueRowStyle}>
                  <div style={issueMainStyle}>
                    <div style={amountStatusRowStyle}>
                      <span style={amountTextStyle}>
                        ₹{issue.payment?.amount ?? issue.amount}
                      </span>
                      <span
                        style={
                          issue.status === "open"
                            ? openStatusBadgeStyle
                            : issue.status === "resolved"
                              ? resolvedStatusBadgeStyle
                              : dismissedStatusBadgeStyle
                        }
                      >
                        {issue.status}
                      </span>
                    </div>
                    <p style={metaLabelStyle}>
                      Campaign: {issue.campaign?.title}
                    </p>
                    <p style={metaLabelStyle}>
                      Influencer: {issue.influencer?.name} (
                      {issue.influencer?.email})
                    </p>
                    <p style={descriptionBoxStyle}>{issue.description}</p>
                    {issue.adminNotes && (
                      <p style={adminNotesStyle}>Admin: {issue.adminNotes}</p>
                    )}
                    <p style={metaFooterStyle}>
                      Raised {formatDate(issue.createdAt)}
                      {issue.resolvedAt &&
                        ` · Resolved ${formatDate(issue.resolvedAt)}`}
                    </p>
                  </div>
                  {issue.status === "open" && (
                    <div style={actionsWrapperStyle}>
                      <button
                        type="button"
                        onClick={() => handleResolve(issue, "resolve")}
                        style={resolveButtonStyle}
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolve(issue, "dismiss")}
                        style={dismissButtonStyle}
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {modal && (
        <div style={modalOverlayStyle}>
          <div style={modalCardStyle}>
            <h3 style={modalTitleStyle}>
              {modal.action === "resolve" ? "Resolve" : "Dismiss"} issue
            </h3>
            <p style={modalSubtitleStyle}>
              ₹{modal.issue.payment?.amount} – {modal.issue.campaign?.title}
            </p>
            <label style={modalLabelStyle}>
              Notes (influencer will be notified)
            </label>
            <textarea
              style={modalTextareaStyle}
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add notes for the influencer..."
            />
            <div style={modalActionsRowStyle}>
              <button
                type="button"
                onClick={() => setModal(null)}
                style={modalCancelButtonStyle}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitResolve}
                disabled={submitting}
                style={{
                  ...(modal.action === "resolve"
                    ? modalConfirmResolveButtonStyle
                    : modalConfirmDismissButtonStyle),
                  ...(submitting ? disabledButtonStyle : {}),
                }}
              >
                {submitting ? "Saving..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentIssuesTable;