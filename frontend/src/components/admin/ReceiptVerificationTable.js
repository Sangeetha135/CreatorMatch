// 

import React, { useState, useEffect } from "react";
import {
  DocumentMagnifyingGlassIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";
import adminService from "../../services/adminService";
import api from "../../services/api";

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
  gap: 12,
};

const headerLeftStyle = {
  display: "flex",
  alignItems: "center",
  gap: 8,
};

const headerIconStyle = {
  width: 24,
  height: 24,
  color: "#111827",
};

const headerTitleStyle = {
  fontSize: 20,
  fontWeight: 600,
  color: "#111827",
  margin: 0,
};

const headerMetaTextStyle = {
  fontSize: 13,
  color: "#6b7280",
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
  height: 96,
  backgroundColor: "#e5e7eb",
  borderRadius: 8,
};

// Empty state card
const emptyStateCardStyle = {
  backgroundColor: "#ffffff",
  padding: 32,
  borderRadius: 12,
  boxShadow: "0 1px 2px rgba(0,0,0,0.05), 0 1px 3px rgba(0,0,0,0.1)",
  border: "1px solid #e5e7eb",
  textAlign: "center",
  color: "#6b7280",
  fontSize: 14,
};

// List container & items
const listCardStyle = {
  backgroundColor: "#ffffff",
  boxShadow: "0 1px 2px rgba(0,0,0,0.05), 0 1px 3px rgba(0,0,0,0.1)",
  borderRadius: 12,
  border: "1px solid #e5e7eb",
  overflow: "hidden",
};

const listStyle = {
  listStyle: "none",
  margin: 0,
  padding: 0,
};

const listItemStyle = {
  padding: "16px 24px",
  borderBottom: "1px solid #e5e7eb",
};

const listItemRowStyle = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: 16,
};

const leftColumnStyle = {
  flex: 1,
  minWidth: 0,
};

const amountRowStyle = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  marginBottom: 8,
};

const amountTextStyle = {
  fontSize: 18,
  fontWeight: 600,
  color: "#111827",
};

const escalatedBadgeStyle = {
  display: "inline-flex",
  alignItems: "center",
  padding: "2px 10px",
  borderRadius: 9999,
  fontSize: 12,
  fontWeight: 500,
  backgroundColor: "#fffbeb",
  color: "#92400e",
};

const labelTextStyle = {
  fontSize: 13,
  fontWeight: 500,
  color: "#6b7280",
  marginBottom: 2,
};

const valueTextStyle = {
  fontSize: 14,
  color: "#111827",
};

const detailsGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: 8,
  fontSize: 14,
};

const reasonBoxStyle = {
  marginTop: 8,
  fontSize: 14,
  color: "#92400e",
  backgroundColor: "#fffbeb",
  padding: 8,
  borderRadius: 8,
};

const metricsRowStyle = {
  marginTop: 8,
  display: "flex",
  flexWrap: "wrap",
  gap: 8,
  fontSize: 12,
  color: "#4b5563",
};

// Buttons
const actionsColumnStyle = {
  display: "flex",
  alignItems: "center",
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
  transition: "background-color 0.15s ease, box-shadow 0.15s ease",
};

const viewButtonStyle = {
  ...baseButtonStyle,
  borderColor: "#d1d5db",
  color: "#374151",
};

const approveButtonStyle = {
  ...baseButtonStyle,
  borderColor: "#6ee7b7",
  color: "#166534",
  backgroundColor: "#ecfdf3",
};

const rejectButtonStyle = {
  ...baseButtonStyle,
  borderColor: "#fecaca",
  color: "#b91c1c",
  backgroundColor: "#fef2f2",
};

const disabledButtonStyle = {
  opacity: 0.5,
  cursor: "not-allowed",
};

// Modal styles
const overlayDarkStyle = {
  position: "fixed",
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  backgroundColor: "rgba(0, 0, 0, 0.6)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 50,
  padding: 16,
};

const overlayLightStyle = {
  position: "fixed",
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  backgroundColor: "rgba(75, 85, 99, 0.5)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 50,
  padding: 16,
};

const receiptModalStyle = {
  backgroundColor: "#ffffff",
  borderRadius: 12,
  boxShadow: "0 10px 15px rgba(0,0,0,0.1), 0 4px 6px rgba(0,0,0,0.1)",
  maxWidth: 800,
  width: "100%",
  maxHeight: "90vh",
  overflow: "hidden",
  display: "flex",
  flexDirection: "column",
};

const receiptModalHeaderStyle = {
  padding: 8,
  display: "flex",
  justifyContent: "flex-end",
};

const receiptCloseButtonStyle = {
  fontSize: 13,
  color: "#6b7280",
  background: "none",
  border: "none",
  cursor: "pointer",
};

const receiptImageStyle = {
  width: "100%",
  height: "100%",
  maxHeight: "calc(90vh - 40px)",
  objectFit: "contain",
  backgroundColor: "#f9fafb",
};

const reviewModalStyle = {
  position: "relative",
  backgroundColor: "#ffffff",
  padding: 24,
  borderRadius: 12,
  boxShadow: "0 10px 15px rgba(0,0,0,0.1), 0 4px 6px rgba(0,0,0,0.1)",
  maxWidth: 480,
  width: "100%",
};

const reviewTitleStyle = {
  fontSize: 18,
  fontWeight: 500,
  color: "#111827",
  marginBottom: 8,
};

const reviewSubtitleStyle = {
  fontSize: 14,
  color: "#4b5563",
  marginBottom: 16,
};

const reviewLabelStyle = {
  display: "block",
  fontSize: 13,
  fontWeight: 500,
  color: "#374151",
  marginBottom: 8,
};

const textareaStyle = {
  width: "100%",
  borderRadius: 8,
  border: "1px solid #d1d5db",
  padding: 8,
  fontSize: 13,
  resize: "vertical",
  minHeight: 72,
};

const reviewActionsRowStyle = {
  display: "flex",
  justifyContent: "flex-end",
  gap: 8,
  marginTop: 16,
};

const cancelButtonStyle = {
  padding: "8px 16px",
  fontSize: 13,
  fontWeight: 500,
  color: "#374151",
  backgroundColor: "#ffffff",
  borderRadius: 8,
  border: "1px solid #d1d5db",
  cursor: "pointer",
};

const confirmApproveButtonStyle = {
  padding: "8px 16px",
  fontSize: 13,
  fontWeight: 500,
  color: "#ffffff",
  backgroundColor: "#16a34a",
  borderRadius: 8,
  border: "none",
  cursor: "pointer",
};

const confirmRejectButtonStyle = {
  padding: "8px 16px",
  fontSize: 13,
  fontWeight: 500,
  color: "#ffffff",
  backgroundColor: "#dc2626",
  borderRadius: 8,
  border: "none",
  cursor: "pointer",
};

const ReceiptVerificationTable = () => {
  const [payments, setPayments] = useState([]);
  const [pagination, setPagination] = useState({});
  const [loading, setLoading] = useState(true);
  const [reviewModal, setReviewModal] = useState(null);
  const [actionNotes, setActionNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [receiptPreview, setReceiptPreview] = useState(null);

  useEffect(() => {
    fetchEscalated();
  }, []);

  const fetchEscalated = async () => {
    try {
      setLoading(true);
      const data = await adminService.getEscalatedReceiptPayments({
        page: 1,
        limit: 20,
      });
      setPayments(Array.isArray(data?.payments) ? data.payments : []);
      setPagination(data?.pagination || {});
    } catch (error) {
      console.error("Error fetching escalated payments:", error);
      setPayments([]);
    } finally {
      setLoading(false);
    }
  };

  const openReceiptPreview = async (paymentId) => {
    try {
      const res = await api.get(
        `/api/admin/payments/${paymentId}/receipt-image`,
        { responseType: "blob" },
      );
      const url = URL.createObjectURL(res.data);
      setReceiptPreview(url);
    } catch (e) {
      console.error("Error loading receipt:", e);
      setReceiptPreview(null);
    }
  };

  const closeReceiptPreview = () => {
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptPreview(null);
  };

  const openReviewModal = (payment, action) => {
    setReviewModal({ payment, action });
    setActionNotes("");
  };

  const submitReview = async () => {
    if (!reviewModal) return;
    try {
      setSubmitting(true);
      await adminService.reviewReceiptPayment(
        reviewModal.payment._id,
        reviewModal.action,
        actionNotes,
      );
      setReviewModal(null);
      setActionNotes("");
      await fetchEscalated();
    } catch (error) {
      console.error("Review error:", error);
    } finally {
      setSubmitting(false);
    }
  };

  const v = (payment) => payment.verificationResult || {};
  const details = (p) => v(p).verificationDetails || {};
  const extracted = (p) => v(p).extractedDetails || {};

  if (loading) {
    return (
      <div style={loadingContainerStyle}>
        <div style={loadingHeaderSkeletonStyle} />
        {[...Array(3)].map((_, i) => (
          <div key={i} style={loadingRowSkeletonStyle} />
        ))}
      </div>
    );
  }

  return (
    <div style={pageContainerStyle}>
      <div style={headerRowStyle}>
        <div style={headerLeftStyle}>
          <DocumentMagnifyingGlassIcon style={headerIconStyle} />
          <h2 style={headerTitleStyle}>Receipt verification (escalated)</h2>
        </div>
        <div style={headerMetaTextStyle}>
          {pagination.totalEscalated ?? 0} need manual review
        </div>
      </div>

      {payments.length === 0 ? (
        <div style={emptyStateCardStyle}>
          No escalated payments. All receipt verifications are clear.
        </div>
      ) : (
        <div style={listCardStyle}>
          <ul style={listStyle}>
            {payments.map((payment) => (
              <li key={payment._id} style={listItemStyle}>
                <div style={listItemRowStyle}>
                  <div style={leftColumnStyle}>
                    <div style={amountRowStyle}>
                      <span style={amountTextStyle}>₹{payment.amount}</span>
                      <span style={escalatedBadgeStyle}>Escalated</span>
                    </div>
                    <div style={detailsGridStyle}>
                      <div>
                        <p style={labelTextStyle}>Campaign</p>
                        <p style={valueTextStyle}>{payment.campaign?.title}</p>
                      </div>
                      <div>
                        <p style={labelTextStyle}>Brand</p>
                        <p style={valueTextStyle}>{payment.brand?.name}</p>
                      </div>
                      <div>
                        <p style={labelTextStyle}>Influencer</p>
                        <p style={valueTextStyle}>{payment.influencer?.name}</p>
                      </div>
                    </div>
                    {v(payment).reason && (
                      <p style={reasonBoxStyle}>{v(payment).reason}</p>
                    )}
                    <div style={metricsRowStyle}>
                      <span>
                        Amount match:{" "}
                        {details(payment).amountMatched ? "✓" : "✗"}
                      </span>
                      <span>
                        UPI match: {details(payment).upiIdMatched ? "✓" : "✗"}
                      </span>
                      <span>
                        Name match: {details(payment).payeeMatched ? "✓" : "✗"}
                      </span>
                      <span>Confidence: {v(payment).confidence ?? "—"}%</span>
                      {extracted(payment).amount && (
                        <span>
                          Extracted amount: {extracted(payment).amount}
                        </span>
                      )}
                    </div>
                  </div>
                  <div style={actionsColumnStyle}>
                    <button
                      type="button"
                      onClick={() => openReceiptPreview(payment._id)}
                      style={viewButtonStyle}
                    >
                      View receipt
                    </button>
                    <button
                      type="button"
                      onClick={() => openReviewModal(payment, "approve")}
                      style={approveButtonStyle}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => openReviewModal(payment, "reject")}
                      style={rejectButtonStyle}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Receipt image modal */}
      {receiptPreview && (
        <div style={overlayDarkStyle} onClick={closeReceiptPreview}>
          <div style={receiptModalStyle} onClick={(e) => e.stopPropagation()}>
            <div style={receiptModalHeaderStyle}>
              <button
                type="button"
                onClick={closeReceiptPreview}
                style={receiptCloseButtonStyle}
              >
                Close
              </button>
            </div>
            <img src={receiptPreview} alt="Receipt" style={receiptImageStyle} />
          </div>
        </div>
      )}

      {/* Review action modal */}
      {reviewModal && (
        <div style={overlayLightStyle}>
          <div style={reviewModalStyle}>
            <h3 style={reviewTitleStyle}>
              {reviewModal.action === "approve" ? "Approve" : "Reject"} payment
            </h3>
            <p style={reviewSubtitleStyle}>
              ₹{reviewModal.payment.amount} –{" "}
              {reviewModal.payment.campaign?.title}
            </p>
            <label style={reviewLabelStyle}>
              Notes (required for reject, optional for approve)
            </label>
            <textarea
              style={textareaStyle}
              rows={3}
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
              placeholder={
                reviewModal.action === "reject"
                  ? "Reason for rejection..."
                  : "Optional notes..."
              }
            />
            <div style={reviewActionsRowStyle}>
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                style={cancelButtonStyle}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitReview}
                disabled={
                  submitting ||
                  (reviewModal.action === "reject" && !actionNotes.trim())
                }
                style={{
                  ...(reviewModal.action === "approve"
                    ? confirmApproveButtonStyle
                    : confirmRejectButtonStyle),
                  ...(submitting ||
                    (reviewModal.action === "reject" && !actionNotes.trim())
                    ? disabledButtonStyle
                    : {}),
                }}
              >
                {submitting ? "Saving..." : `Confirm ${reviewModal.action}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReceiptVerificationTable;