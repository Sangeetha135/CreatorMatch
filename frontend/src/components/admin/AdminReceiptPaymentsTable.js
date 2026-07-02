// import React, { useState, useEffect } from "react";
// import adminService from "../../services/adminService";
// import {
//   CreditCardIcon,
//   ExclamationTriangleIcon,
//   CheckCircleIcon,
//   XCircleIcon,
// } from "@heroicons/react/24/outline";

// const AdminReceiptPaymentsTable = () => {
//   const [payments, setPayments] = useState([]);
//   const [pagination, setPagination] = useState({});
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState(null);
//   const [filterEscalated, setFilterEscalated] = useState("all"); // "all" | "escalated"
//   const [page, setPage] = useState(1);
//   const limit = 20;

//   useEffect(() => {
//     fetchPayments();
//   }, [filterEscalated, page]);

//   const fetchPayments = async () => {
//     try {
//       setLoading(true);
//       setError(null);
//       const params = {
//         page,
//         limit,
//         sortBy: "createdAt",
//         sortOrder: "desc",
//       };
//       if (filterEscalated === "escalated") params.escalated = "true";
//       const data = await adminService.getAllReceiptPayments(params);
//       setPayments(Array.isArray(data?.payments) ? data.payments : []);
//       setPagination(data?.pagination || {});
//     } catch (err) {
//       console.error("Error fetching receipt payments:", err);
//       const status = err.response?.status;
//       const msg = err.response?.data?.message || err.message;
//       setError(
//         status === 404
//           ? "Payments API not found. Ensure the backend is running and REACT_APP_API_URL points to it (e.g. http://localhost:5000)."
//           : msg || "Failed to load payments"
//       );
//       setPayments([]);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const formatDate = (d) => {
//     if (!d) return "—";
//     try {
//       return new Date(d).toLocaleDateString("en-IN", {
//         day: "2-digit",
//         month: "short",
//         year: "numeric",
//         hour: "2-digit",
//         minute: "2-digit",
//       });
//     } catch {
//       return "—";
//     }
//   };

//   const getStatusBadge = (payment) => {
//     const status = payment.verificationStatus || payment.status || "pending";
//     switch (status) {
//       case "verified":
//         return (
//           <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
//             <CheckCircleIcon className="w-4 h-4 mr-1" />
//             Verified
//           </span>
//         );
//       case "escalated":
//         return (
//           <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
//             <ExclamationTriangleIcon className="w-4 h-4 mr-1" />
//             Escalated
//           </span>
//         );
//       case "failed":
//         return (
//           <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
//             <XCircleIcon className="w-4 h-4 mr-1" />
//             Failed
//           </span>
//         );
//       default:
//         return (
//           <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
//             Pending
//           </span>
//         );
//     }
//   };

//   if (error) {
//     return (
//       <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
//         <p className="text-red-700">{error}</p>
//         <button
//           type="button"
//           onClick={fetchPayments}
//           className="mt-2 text-sm text-red-600 underline"
//         >
//           Retry
//         </button>
//       </div>
//     );
//   }

//   return (
//     <div className="space-y-4">
//       <div className="flex flex-wrap items-center justify-between gap-4">
//         <h2 className="text-lg font-semibold text-gray-900">
//           Brand–Influencer Payments
//         </h2>
//         <div className="flex items-center gap-2">
//           <span className="text-sm text-gray-600">Show:</span>
//           <select
//             value={filterEscalated}
//             onChange={(e) => {
//               setFilterEscalated(e.target.value);
//               setPage(1);
//             }}
//             className="rounded-md border border-gray-300 shadow-sm px-3 py-1.5 text-sm focus:ring-primary focus:border-primary"
//           >
//             <option value="all">All payments</option>
//             <option value="escalated">Escalated only</option>
//           </select>
//           {pagination.totalEscalated != null && (
//             <span className="text-sm text-gray-500">
//               ({pagination.totalEscalated} escalated)
//             </span>
//           )}
//         </div>
//       </div>

//       {loading ? (
//         <div className="flex justify-center py-8">
//           <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600" />
//         </div>
//       ) : (
//         <>
//           <div className="overflow-x-auto rounded-lg border border-gray-200">
//             <table className="min-w-full divide-y divide-gray-200">
//               <thead className="bg-gray-50">
//                 <tr>
//                   <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Campaign
//                   </th>
//                   <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Brand
//                   </th>
//                   <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Influencer
//                   </th>
//                   <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Amount
//                   </th>
//                   <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Status
//                   </th>
//                   <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Date
//                   </th>
//                 </tr>
//               </thead>
//               <tbody className="bg-white divide-y divide-gray-200">
//                 {payments.length === 0 ? (
//                   <tr>
//                     <td
//                       colSpan={6}
//                       className="px-4 py-8 text-center text-gray-500"
//                     >
//                       No payments found.
//                     </td>
//                   </tr>
//                 ) : (
//                   payments.map((payment) => (
//                     <tr key={payment._id} className="hover:bg-gray-50">
//                       <td className="px-4 py-3 text-sm text-gray-900">
//                         {payment.campaign?.title || "—"}
//                       </td>
//                       <td className="px-4 py-3 text-sm text-gray-900">
//                         {payment.brand?.name || payment.brand?.email || "—"}
//                       </td>
//                       <td className="px-4 py-3 text-sm text-gray-900">
//                         {payment.influencer?.name ||
//                           payment.influencer?.email ||
//                           "—"}
//                       </td>
//                       <td className="px-4 py-3 text-sm text-right font-medium">
//                         ₹{payment.amount != null ? Number(payment.amount) : "—"}
//                       </td>
//                       <td className="px-4 py-3 text-sm">
//                         {getStatusBadge(payment)}
//                       </td>
//                       <td className="px-4 py-3 text-sm text-gray-500">
//                         {formatDate(payment.createdAt)}
//                       </td>
//                     </tr>
//                   ))
//                 )}
//               </tbody>
//             </table>
//           </div>
//           {pagination.totalPages > 1 && (
//             <div className="flex items-center justify-between pt-2">
//               <p className="text-sm text-gray-600">
//                 Page {pagination.currentPage} of {pagination.totalPages} (
//                 {pagination.total} total)
//               </p>
//               <div className="flex gap-2">
//                 <button
//                   type="button"
//                   disabled={pagination.currentPage <= 1}
//                   onClick={() => setPage((p) => Math.max(1, p - 1))}
//                   className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50"
//                 >
//                   Previous
//                 </button>
//                 <button
//                   type="button"
//                   disabled={pagination.currentPage >= pagination.totalPages}
//                   onClick={() =>
//                     setPage((p) => Math.min(pagination.totalPages, p + 1))
//                   }
//                   className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50"
//                 >
//                   Next
//                 </button>
//               </div>
//             </div>
//           )}
//         </>
//       )}
//     </div>
//   );
// };

// export default AdminReceiptPaymentsTable;


import React, { useState, useEffect } from "react";
import adminService from "../../services/adminService";
import {
  CreditCardIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
} from "@heroicons/react/24/outline";

// Shared inline styles
const containerStyle = {
  display: "flex",
  flexDirection: "column",
  gap: 16,
};

const headerRowStyle = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 16,
};

const titleStyle = {
  fontSize: 18,
  fontWeight: 600,
  color: "#111827",
  margin: 0,
};

const headerRightStyle = {
  display: "flex",
  alignItems: "center",
  gap: 8,
};

const labelTextStyle = {
  fontSize: 14,
  color: "#4b5563",
};

const selectStyle = {
  borderRadius: 6,
  border: "1px solid #d1d5db",
  padding: "6px 12px",
  fontSize: 14,
  color: "#111827",
  backgroundColor: "#ffffff",
};

const mutedTextStyle = {
  fontSize: 13,
  color: "#6b7280",
};

const errorBoxStyle = {
  padding: 16,
  backgroundColor: "#fef2f2",
  border: "1px solid #fecaca",
  borderRadius: 12,
};

const errorTextStyle = {
  color: "#b91c1c",
  margin: 0,
  fontSize: 14,
};

const retryButtonStyle = {
  marginTop: 8,
  fontSize: 14,
  color: "#b91c1c",
  textDecoration: "underline",
  background: "none",
  border: "none",
  padding: 0,
  cursor: "pointer",
};

const loadingWrapperStyle = {
  display: "flex",
  justifyContent: "center",
  padding: "32px 0",
};

const loadingSpinnerStyle = {
  width: 40,
  height: 40,
  borderRadius: "9999px",
  borderWidth: 3,
  borderStyle: "solid",
  borderColor: "#e5e7eb",
  borderTopColor: "#4f46e5",
};

const tableWrapperStyle = {
  overflowX: "auto",
  borderRadius: 12,
  border: "1px solid #e5e7eb",
  backgroundColor: "#ffffff",
};

const tableStyle = {
  width: "100%",
  borderCollapse: "collapse",
};

const tableHeadStyle = {
  backgroundColor: "#f9fafb",
};

const headerCellStyle = {
  padding: "12px 16px",
  textAlign: "left",
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: "0.05em",
  textTransform: "uppercase",
  color: "#6b7280",
  borderBottom: "1px solid #e5e7eb",
};

const amountHeaderCellStyle = {
  ...headerCellStyle,
  textAlign: "right",
};

const bodyRowStyle = {
  borderBottom: "1px solid #e5e7eb",
};

const cellStyle = {
  padding: "12px 16px",
  fontSize: 14,
  color: "#111827",
};

const amountCellStyle = {
  ...cellStyle,
  textAlign: "right",
  fontWeight: 500,
};

const emptyCellStyle = {
  padding: "32px 16px",
  textAlign: "center",
  fontSize: 14,
  color: "#6b7280",
};

const dateCellStyle = {
  ...cellStyle,
  color: "#6b7280",
};

const paginationBarStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  paddingTop: 8,
};

const paginationTextStyle = {
  fontSize: 14,
  color: "#4b5563",
};

const paginationButtonsStyle = {
  display: "flex",
  gap: 8,
};

const paginationButtonBaseStyle = (disabled) => ({
  padding: "4px 12px",
  borderRadius: 6,
  border: "1px solid #d1d5db",
  fontSize: 14,
  color: "#374151",
  backgroundColor: "#ffffff",
  cursor: disabled ? "not-allowed" : "pointer",
  opacity: disabled ? 0.5 : 1,
});

const badgeBaseStyle = {
  display: "inline-flex",
  alignItems: "center",
  padding: "2px 10px",
  borderRadius: 9999,
  fontSize: 12,
  fontWeight: 500,
};

const badgeIconStyle = {
  width: 16,
  height: 16,
  marginRight: 4,
};

const AdminReceiptPaymentsTable = () => {
  const [payments, setPayments] = useState([]);
  const [pagination, setPagination] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filterEscalated, setFilterEscalated] = useState("all"); // "all" | "escalated"
  const [page, setPage] = useState(1);
  const limit = 20;

  useEffect(() => {
    fetchPayments();
  }, [filterEscalated, page]);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      setError(null);
      const params = {
        page,
        limit,
        sortBy: "createdAt",
        sortOrder: "desc",
      };
      if (filterEscalated === "escalated") params.escalated = "true";
      const data = await adminService.getAllReceiptPayments(params);
      setPayments(Array.isArray(data?.payments) ? data.payments : []);
      setPagination(data?.pagination || {});
    } catch (err) {
      console.error("Error fetching receipt payments:", err);
      const status = err.response?.status;
      const msg = err.response?.data?.message || err.message;
      setError(
        status === 404
          ? "Payments API not found. Ensure the backend is running and REACT_APP_API_URL points to it (e.g. http://localhost:5000)."
          : msg || "Failed to load payments",
      );
      setPayments([]);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (d) => {
    if (!d) return "—";
    try {
      return new Date(d).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "—";
    }
  };

  const getStatusBadge = (payment) => {
    const status = payment.verificationStatus || payment.status || "pending";
    switch (status) {
      case "verified":
        return (
          <span
            style={{
              ...badgeBaseStyle,
              backgroundColor: "#dcfce7",
              color: "#166534",
            }}
          >
            <CheckCircleIcon style={badgeIconStyle} />
            Verified
          </span>
        );
      case "escalated":
        return (
          <span
            style={{
              ...badgeBaseStyle,
              backgroundColor: "#fffbeb",
              color: "#92400e",
            }}
          >
            <ExclamationTriangleIcon style={badgeIconStyle} />
            Escalated
          </span>
        );
      case "failed":
        return (
          <span
            style={{
              ...badgeBaseStyle,
              backgroundColor: "#fee2e2",
              color: "#b91c1c",
            }}
          >
            <XCircleIcon style={badgeIconStyle} />
            Failed
          </span>
        );
      default:
        return (
          <span
            style={{
              ...badgeBaseStyle,
              backgroundColor: "#f3f4f6",
              color: "#374151",
            }}
          >
            Pending
          </span>
        );
    }
  };

  if (error) {
    return (
      <div style={errorBoxStyle}>
        <p style={errorTextStyle}>{error}</p>
        <button type="button" onClick={fetchPayments} style={retryButtonStyle}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <div style={headerRowStyle}>
        <h2 style={titleStyle}>Brand–Influencer Payments</h2>
        <div style={headerRightStyle}>
          <span style={labelTextStyle}>Show:</span>
          <select
            value={filterEscalated}
            onChange={(e) => {
              setFilterEscalated(e.target.value);
              setPage(1);
            }}
            style={selectStyle}
          >
            <option value="all">All payments</option>
            <option value="escalated">Escalated only</option>
          </select>
          {pagination.totalEscalated != null && (
            <span style={mutedTextStyle}>
              ({pagination.totalEscalated} escalated)
            </span>
          )}
        </div>
      </div>

      {loading ? (
        <div style={loadingWrapperStyle}>
          <div style={loadingSpinnerStyle} />
        </div>
      ) : (
        <>
          <div style={tableWrapperStyle}>
            <table style={tableStyle}>
              <thead style={tableHeadStyle}>
                <tr>
                  <th style={headerCellStyle}>Campaign</th>
                  <th style={headerCellStyle}>Brand</th>
                  <th style={headerCellStyle}>Influencer</th>
                  <th style={amountHeaderCellStyle}>Amount</th>
                  <th style={headerCellStyle}>Status</th>
                  <th style={headerCellStyle}>Date</th>
                </tr>
              </thead>
              <tbody>
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={emptyCellStyle}>
                      No payments found.
                    </td>
                  </tr>
                ) : (
                  payments.map((payment) => (
                    <tr
                      key={payment._id}
                      style={bodyRowStyle}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = "#f9fafb";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = "transparent";
                      }}
                    >
                      <td style={cellStyle}>
                        {payment.campaign?.title || "—"}
                      </td>
                      <td style={cellStyle}>
                        {payment.brand?.name || payment.brand?.email || "—"}
                      </td>
                      <td style={cellStyle}>
                        {payment.influencer?.name ||
                          payment.influencer?.email ||
                          "—"}
                      </td>
                      <td style={amountCellStyle}>
                        ₹{payment.amount != null ? Number(payment.amount) : "—"}
                      </td>
                      <td style={cellStyle}>{getStatusBadge(payment)}</td>
                      <td style={dateCellStyle}>
                        {formatDate(payment.createdAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {pagination.totalPages > 1 && (
            <div style={paginationBarStyle}>
              <p style={paginationTextStyle}>
                Page {pagination.currentPage} of {pagination.totalPages} (
                {pagination.total} total)
              </p>
              <div style={paginationButtonsStyle}>
                <button
                  type="button"
                  disabled={pagination.currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  style={paginationButtonBaseStyle(pagination.currentPage <= 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.currentPage >= pagination.totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                  style={paginationButtonBaseStyle(
                    pagination.currentPage >= pagination.totalPages,
                  )}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AdminReceiptPaymentsTable;