// import React, { useState, useEffect } from "react";
// import {
//   FlagIcon,
//   ExclamationTriangleIcon,
//   CheckCircleIcon,
//   XMarkIcon,
//   EyeIcon,
//   ShieldExclamationIcon,
// } from "@heroicons/react/24/outline";
// import adminService from "../../services/adminService";

// const ReportsList = () => {
//   const [reports, setReports] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [pagination, setPagination] = useState({});
//   const [filters, setFilters] = useState({
//     page: 1,
//     limit: 10,
//     status: "all",
//     category: "all",
//     severity: "all",
//     sortBy: "createdAt",
//     sortOrder: "desc",
//   });
//   const [showActionModal, setShowActionModal] = useState(false);
//   const [selectedReport, setSelectedReport] = useState(null);
//   const [action, setAction] = useState("");
//   const [actionReason, setActionReason] = useState("");

//   useEffect(() => {
//     fetchReports();
//   }, [filters]);

//   const fetchReports = async () => {
//     try {
//       setLoading(true);
//       const data = await adminService.getReports(filters);
//       setReports(Array.isArray(data?.reports) ? data.reports : []);
//       setPagination(data?.pagination || {});
//     } catch (error) {
//       console.error("Error fetching reports:", error);
//       setReports([]);
//       setPagination({});
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleFilterChange = (key, value) => {
//     setFilters((prev) => ({
//       ...prev,
//       [key]: value,
//       page: 1,
//     }));
//   };

//   const handlePageChange = (newPage) => {
//     setFilters((prev) => ({ ...prev, page: newPage }));
//   };

//   const handleReportAction = (report, actionType) => {
//     setSelectedReport(report);
//     setAction(actionType);
//     setShowActionModal(true);
//   };

//   const executeAction = async () => {
//     try {
//       await adminService.handleReport(selectedReport._id, action, actionReason);
//       await fetchReports(); // Refresh the list
//       setShowActionModal(false);
//       setActionReason("");
//       setAction("");
//     } catch (error) {
//       console.error("Error executing action:", error);
//     }
//   };

//   const getSeverityColor = (severity) => {
//     switch (severity) {
//       case "critical":
//         return "bg-red-100 text-red-800";
//       case "high":
//         return "bg-orange-100 text-orange-800";
//       case "medium":
//         return "bg-yellow-100 text-yellow-800";
//       case "low":
//         return "bg-blue-100 text-blue-800";
//       default:
//         return "bg-gray-100 text-gray-800";
//     }
//   };

//   const getStatusColor = (status) => {
//     switch (status) {
//       case "resolved":
//         return "bg-green-100 text-green-800";
//       case "under_review":
//         return "bg-blue-100 text-blue-800";
//       case "dismissed":
//         return "bg-gray-100 text-gray-800";
//       default:
//         return "bg-yellow-100 text-yellow-800";
//     }
//   };

//   const getCategoryIcon = (category) => {
//     switch (category) {
//       case "spam":
//       case "fake_account":
//         return <ShieldExclamationIcon className="h-5 w-5" />;
//       case "harassment":
//       case "inappropriate_content":
//         return <ExclamationTriangleIcon className="h-5 w-5" />;
//       default:
//         return <FlagIcon className="h-5 w-5" />;
//     }
//   };

//   const formatDate = (dateString) => {
//     return new Date(dateString).toLocaleDateString("en-US", {
//       year: "numeric",
//       month: "short",
//       day: "numeric",
//       hour: "2-digit",
//       minute: "2-digit",
//     });
//   };

//   if (loading) {
//     return (
//       <div className="animate-pulse space-y-4">
//         <div className="h-10 bg-gray-200 rounded"></div>
//         {[...Array(5)].map((_, i) => (
//           <div key={i} className="h-24 bg-gray-200 rounded"></div>
//         ))}
//       </div>
//     );
//   }

//   return (
//     <div className="space-y-6">
//       {/* Header */}
//       <div className="flex items-center justify-between">
//         <div className="flex items-center space-x-2">
//           <FlagIcon className="h-6 w-6 text-gray-900" />
//           <h2 className="text-xl font-semibold text-gray-900">
//             Content Moderation
//           </h2>
//         </div>
//         <div className="text-sm text-gray-500">
//           Total: {pagination.totalReports} reports
//         </div>
//       </div>

//       {/* Filters */}
//       <div className="bg-gray-50 p-4 rounded-lg">
//         <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
//           {/* Status Filter */}
//           <select
//             className="rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
//             value={filters.status}
//             onChange={(e) => handleFilterChange("status", e.target.value)}
//           >
//             <option value="all">All Status</option>
//             <option value="pending">Pending</option>
//             <option value="under_review">Under Review</option>
//             <option value="resolved">Resolved</option>
//             <option value="dismissed">Dismissed</option>
//           </select>

//           {/* Category Filter */}
//           <select
//             className="rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
//             value={filters.category}
//             onChange={(e) => handleFilterChange("category", e.target.value)}
//           >
//             <option value="all">All Categories</option>
//             <option value="spam">Spam</option>
//             <option value="harassment">Harassment</option>
//             <option value="inappropriate_content">Inappropriate Content</option>
//             <option value="fake_account">Fake Account</option>
//             <option value="copyright">Copyright</option>
//             <option value="fraud">Fraud</option>
//             <option value="other">Other</option>
//           </select>

//           {/* Severity Filter */}
//           <select
//             className="rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
//             value={filters.severity}
//             onChange={(e) => handleFilterChange("severity", e.target.value)}
//           >
//             <option value="all">All Severity</option>
//             <option value="critical">Critical</option>
//             <option value="high">High</option>
//             <option value="medium">Medium</option>
//             <option value="low">Low</option>
//           </select>

//           {/* Sort */}
//           <select
//             className="rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
//             value={`${filters.sortBy}_${filters.sortOrder}`}
//             onChange={(e) => {
//               const [sortBy, sortOrder] = e.target.value.split("_");
//               handleFilterChange("sortBy", sortBy);
//               handleFilterChange("sortOrder", sortOrder);
//             }}
//           >
//             <option value="createdAt_desc">Newest First</option>
//             <option value="createdAt_asc">Oldest First</option>
//             <option value="severity_desc">High Severity First</option>
//           </select>

//           {/* Limit */}
//           <select
//             className="rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
//             value={filters.limit}
//             onChange={(e) =>
//               handleFilterChange("limit", parseInt(e.target.value))
//             }
//           >
//             <option value={10}>10 per page</option>
//             <option value={25}>25 per page</option>
//             <option value={50}>50 per page</option>
//           </select>
//         </div>
//       </div>

//       {/* Reports List */}
//       <div className="bg-white shadow overflow-hidden sm:rounded-md">
//         <ul className="divide-y divide-gray-200">
//           {reports.map((report) => (
//             <li key={report._id} className="px-6 py-4 hover:bg-gray-50">
//               <div className="flex items-start justify-between">
//                 <div className="flex-1 min-w-0">
//                   <div className="flex items-center space-x-3 mb-2">
//                     <div
//                       className={`p-1 rounded-full ${getSeverityColor(
//                         report.severity
//                       )}`}
//                     >
//                       {getCategoryIcon(report.category)}
//                     </div>
//                     <h3 className="text-lg font-medium text-gray-900">
//                       {report.category.replace("_", " ").toUpperCase()}
//                     </h3>
//                     <span
//                       className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getSeverityColor(
//                         report.severity
//                       )}`}
//                     >
//                       {report.severity}
//                     </span>
//                     <span
//                       className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
//                         report.status
//                       )}`}
//                     >
//                       {report.status.replace("_", " ")}
//                     </span>
//                   </div>

//                   <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
//                     <div>
//                       <p className="text-sm font-medium text-gray-500">
//                         Reported By
//                       </p>
//                       <p className="text-sm text-gray-900">
//                         {report.reportedBy?.name}
//                       </p>
//                       <p className="text-xs text-gray-500">
//                         {report.reportedBy?.email}
//                       </p>
//                     </div>

//                     <div>
//                       <p className="text-sm font-medium text-gray-500">
//                         Reported User
//                       </p>
//                       <p className="text-sm text-gray-900">
//                         {report.reportedUser?.name || "N/A"}
//                       </p>
//                       <p className="text-xs text-gray-500">
//                         {report.reportedUser?.email}
//                       </p>
//                     </div>

//                     <div>
//                       <p className="text-sm font-medium text-gray-500">
//                         Report Date
//                       </p>
//                       <p className="text-sm text-gray-900">
//                         {formatDate(report.createdAt)}
//                       </p>
//                       {report.reportedContent && (
//                         <p className="text-xs text-gray-500">
//                           Content: {report.reportedContent.contentType}
//                         </p>
//                       )}
//                     </div>
//                   </div>

//                   <div className="mb-2">
//                     <p className="text-sm font-medium text-gray-500">
//                       Description
//                     </p>
//                     <p className="text-sm text-gray-900">
//                       {report.description}
//                     </p>
//                   </div>

//                   {report.adminResponse && (
//                     <div className="mt-3 p-3 bg-blue-50 rounded-md">
//                       <p className="text-sm font-medium text-blue-900">
//                         Admin Action Taken
//                       </p>
//                       <p className="text-sm text-blue-800">
//                         Action: {report.adminResponse.action?.replace("_", " ")}
//                       </p>
//                       {report.adminResponse.actionReason && (
//                         <p className="text-sm text-blue-800">
//                           Reason: {report.adminResponse.actionReason}
//                         </p>
//                       )}
//                       <p className="text-xs text-blue-600">
//                         Reviewed by {report.adminResponse.reviewedBy?.name} on{" "}
//                         {formatDate(report.adminResponse.reviewedAt)}
//                       </p>
//                     </div>
//                   )}
//                 </div>

//                 {report.status === "pending" && (
//                   <div className="flex items-center space-x-2 ml-4">
//                     <button
//                       onClick={() => handleReportAction(report, "no_action")}
//                       className="inline-flex items-center px-3 py-1 border border-gray-300 text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
//                     >
//                       No Action
//                     </button>
//                     <button
//                       onClick={() => handleReportAction(report, "warning")}
//                       className="inline-flex items-center px-3 py-1 border border-yellow-300 text-sm leading-4 font-medium rounded-md text-yellow-700 bg-yellow-50 hover:bg-yellow-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500"
//                     >
//                       Warning
//                     </button>
//                     <button
//                       onClick={() =>
//                         handleReportAction(report, "content_removal")
//                       }
//                       className="inline-flex items-center px-3 py-1 border border-orange-300 text-sm leading-4 font-medium rounded-md text-orange-700 bg-orange-50 hover:bg-orange-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-orange-500"
//                     >
//                       Remove Content
//                     </button>
//                     <button
//                       onClick={() =>
//                         handleReportAction(report, "account_suspension")
//                       }
//                       className="inline-flex items-center px-3 py-1 border border-red-300 text-sm leading-4 font-medium rounded-md text-red-700 bg-red-50 hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
//                     >
//                       Suspend
//                     </button>
//                   </div>
//                 )}
//               </div>
//             </li>
//           ))}
//         </ul>
//       </div>

//       {/* Pagination */}
//       {pagination.totalPages > 1 && (
//         <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6 rounded-lg">
//           <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
//             <div>
//               <p className="text-sm text-gray-700">
//                 Showing{" "}
//                 <span className="font-medium">
//                   {(pagination.currentPage - 1) * filters.limit + 1}
//                 </span>{" "}
//                 to{" "}
//                 <span className="font-medium">
//                   {Math.min(
//                     pagination.currentPage * filters.limit,
//                     pagination.totalReports
//                   )}
//                 </span>{" "}
//                 of{" "}
//                 <span className="font-medium">{pagination.totalReports}</span>{" "}
//                 results
//               </p>
//             </div>
//             <div>
//               <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
//                 <button
//                   onClick={() => handlePageChange(pagination.currentPage - 1)}
//                   disabled={!pagination.hasPrevPage}
//                   className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
//                 >
//                   Previous
//                 </button>
//                 {[...Array(Math.min(pagination.totalPages, 5))].map((_, i) => {
//                   const pageNum = pagination.currentPage - 2 + i;
//                   if (pageNum < 1 || pageNum > pagination.totalPages)
//                     return null;
//                   return (
//                     <button
//                       key={pageNum}
//                       onClick={() => handlePageChange(pageNum)}
//                       className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
//                         pagination.currentPage === pageNum
//                           ? "z-10 bg-blue-50 border-blue-500 text-blue-600"
//                           : "bg-white border-gray-300 text-gray-500 hover:bg-gray-50"
//                       }`}
//                     >
//                       {pageNum}
//                     </button>
//                   );
//                 })}
//                 <button
//                   onClick={() => handlePageChange(pagination.currentPage + 1)}
//                   disabled={!pagination.hasNextPage}
//                   className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
//                 >
//                   Next
//                 </button>
//               </nav>
//             </div>
//           </div>
//         </div>
//       )}

//       {/* Action Modal */}
//       {showActionModal && (
//         <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
//           <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
//             <div className="mt-3">
//               <h3 className="text-lg font-medium text-gray-900 mb-4">
//                 Take Action on Report
//               </h3>

//               <div className="mb-4">
//                 <p className="text-sm text-gray-500">
//                   Report: <strong>{selectedReport?.category}</strong>
//                 </p>
//                 <p className="text-sm text-gray-500">
//                   Action: <strong>{action?.replace("_", " ")}</strong>
//                 </p>
//               </div>

//               <div className="mb-4">
//                 <label className="block text-sm font-medium text-gray-700 mb-2">
//                   Reason for Action
//                 </label>
//                 <textarea
//                   className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
//                   rows={3}
//                   value={actionReason}
//                   onChange={(e) => setActionReason(e.target.value)}
//                   placeholder="Explain the reason for this action..."
//                 />
//               </div>

//               <div className="flex justify-end space-x-3">
//                 <button
//                   onClick={() => setShowActionModal(false)}
//                   className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
//                 >
//                   Cancel
//                 </button>
//                 <button
//                   onClick={executeAction}
//                   className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
//                 >
//                   Confirm Action
//                 </button>
//               </div>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// };

// export default ReportsList;
import React, { useState, useEffect } from "react";
import {
  FlagIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XMarkIcon,
  EyeIcon,
  ShieldExclamationIcon,
} from "@heroicons/react/24/outline";
import adminService from "../../services/adminService";

const ReportsList = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({});
  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    status: "all",
    category: "all",
    severity: "all",
    sortBy: "createdAt",
    sortOrder: "desc",
  });
  const [showActionModal, setShowActionModal] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [action, setAction] = useState("");
  const [actionReason, setActionReason] = useState("");

  useEffect(() => {
    fetchReports();
  }, [filters]);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const data = await adminService.getReports(filters);
      setReports(Array.isArray(data?.reports) ? data.reports : []);
      setPagination(data?.pagination || {});
    } catch (error) {
      console.error("Error fetching reports:", error);
      setReports([]);
      setPagination({});
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: 1,
    }));
  };

  const handlePageChange = (newPage) => {
    setFilters((prev) => ({ ...prev, page: newPage }));
  };

  const handleReportAction = (report, actionType) => {
    setSelectedReport(report);
    setAction(actionType);
    setShowActionModal(true);
  };

  const executeAction = async () => {
    try {
      await adminService.handleReport(selectedReport._id, action, actionReason);
      await fetchReports(); // Refresh the list
      setShowActionModal(false);
      setActionReason("");
      setAction("");
    } catch (error) {
      console.error("Error executing action:", error);
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case "critical":
        return "bg-red-100 text-red-800";
      case "high":
        return "bg-orange-100 text-orange-800";
      case "medium":
        return "bg-yellow-100 text-yellow-800";
      case "low":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "resolved":
        return "bg-green-100 text-green-800";
      case "under_review":
        return "bg-blue-100 text-blue-800";
      case "dismissed":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-yellow-100 text-yellow-800";
    }
  };

  const getCategoryIcon = (category) => {
    switch (category) {
      case "spam":
      case "fake_account":
        return (
          <ShieldExclamationIcon style={{ width: "20px", height: "20px" }} />
        );
      case "harassment":
      case "inappropriate_content":
        return (
          <ExclamationTriangleIcon style={{ width: "20px", height: "20px" }} />
        );
      default:
        return <FlagIcon style={{ width: "20px", height: "20px" }} />;
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <div
        style={{
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div
          style={{
            height: "40px",
            backgroundColor: "#E5E7EB",
            borderRadius: "8px",
          }}
        ></div>
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            style={{
              height: "96px",
              backgroundColor: "#E5E7EB",
              borderRadius: "8px",
            }}
          ></div>
        ))}
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "24px",
      }}
    >
      {/* Header & Summary */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <FlagIcon
              style={{
                width: "24px",
                height: "24px",
                color: "#111827",
              }}
            />
            <h2
              style={{
                fontSize: "20px",
                fontWeight: 600,
                color: "#111827",
                margin: 0,
              }}
            >
              Content Moderation
            </h2>
          </div>
          <div
            style={{
              fontSize: "13px",
              color: "#6B7280",
            }}
          >
            Total: {pagination.totalReports || reports.length} reports
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
            marginTop: "4px",
          }}
        >
          <div
            style={{
              flex: "1 1 160px",
              minWidth: "150px",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "#F3F4F6",
              display: "flex",
              flexDirection: "column",
              gap: "4px",
            }}
          >
            <span
              style={{
                fontSize: "12px",
                color: "#6B7280",
              }}
            >
              Total Reports
            </span>
            <span
              style={{
                fontSize: "18px",
                fontWeight: 600,
                color: "#111827",
              }}
            >
              {pagination.totalReports || reports.length}
            </span>
          </div>
          <div
            style={{
              flex: "1 1 160px",
              minWidth: "150px",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "#FEF3C7",
              display: "flex",
              flexDirection: "column",
              gap: "4px",
            }}
          >
            <span
              style={{
                fontSize: "12px",
                color: "#92400E",
              }}
            >
              Pending
            </span>
            <span
              style={{
                fontSize: "18px",
                fontWeight: 600,
                color: "#92400E",
              }}
            >
              {reports.filter((r) => r.status === "pending").length}
            </span>
          </div>
          <div
            style={{
              flex: "1 1 160px",
              minWidth: "150px",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "#ECFDF3",
              display: "flex",
              flexDirection: "column",
              gap: "4px",
            }}
          >
            <span
              style={{
                fontSize: "12px",
                color: "#166534",
              }}
            >
              Resolved
            </span>
            <span
              style={{
                fontSize: "18px",
                fontWeight: 600,
                color: "#166534",
              }}
            >
              {reports.filter((r) => r.status === "resolved").length}
            </span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div
        style={{
          backgroundColor: "#F9FAFB",
          padding: "16px",
          borderRadius: "12px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          {/* Status Filter */}
          <select
            style={{
              flex: "1 1 160px",
              minWidth: "150px",
              padding: "8px 10px",
              borderRadius: "8px",
              border: "1px solid #D1D5DB",
              fontSize: "14px",
              backgroundColor: "#FFFFFF",
              outline: "none",
            }}
            value={filters.status}
            onChange={(e) => handleFilterChange("status", e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="under_review">Under Review</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
          </select>

          {/* Category Filter */}
          <select
            style={{
              flex: "1 1 160px",
              minWidth: "150px",
              padding: "8px 10px",
              borderRadius: "8px",
              border: "1px solid #D1D5DB",
              fontSize: "14px",
              backgroundColor: "#FFFFFF",
              outline: "none",
            }}
            value={filters.category}
            onChange={(e) => handleFilterChange("category", e.target.value)}
          >
            <option value="all">All Categories</option>
            <option value="spam">Spam</option>
            <option value="harassment">Harassment</option>
            <option value="inappropriate_content">Inappropriate Content</option>
            <option value="fake_account">Fake Account</option>
            <option value="copyright">Copyright</option>
            <option value="fraud">Fraud</option>
            <option value="other">Other</option>
          </select>

          {/* Severity Filter */}
          <select
            style={{
              flex: "1 1 160px",
              minWidth: "150px",
              padding: "8px 10px",
              borderRadius: "8px",
              border: "1px solid #D1D5DB",
              fontSize: "14px",
              backgroundColor: "#FFFFFF",
              outline: "none",
            }}
            value={filters.severity}
            onChange={(e) => handleFilterChange("severity", e.target.value)}
          >
            <option value="all">All Severity</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          {/* Sort */}
          <select
            style={{
              flex: "1 1 160px",
              minWidth: "150px",
              padding: "8px 10px",
              borderRadius: "8px",
              border: "1px solid #D1D5DB",
              fontSize: "14px",
              backgroundColor: "#FFFFFF",
              outline: "none",
            }}
            value={`${filters.sortBy}_${filters.sortOrder}`}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split("_");
              handleFilterChange("sortBy", sortBy);
              handleFilterChange("sortOrder", sortOrder);
            }}
          >
            <option value="createdAt_desc">Newest First</option>
            <option value="createdAt_asc">Oldest First</option>
            <option value="severity_desc">High Severity First</option>
          </select>

          {/* Limit */}
          <select
            style={{
              flex: "1 1 160px",
              minWidth: "150px",
              padding: "8px 10px",
              borderRadius: "8px",
              border: "1px solid #D1D5DB",
              fontSize: "14px",
              backgroundColor: "#FFFFFF",
              outline: "none",
            }}
            value={filters.limit}
            onChange={(e) =>
              handleFilterChange("limit", parseInt(e.target.value))
            }
          >
            <option value={10}>10 per page</option>
            <option value={25}>25 per page</option>
            <option value={50}>50 per page</option>
          </select>
        </div>
      </div>

      {/* Reports List */}
      <div
        style={{
          backgroundColor: "#FFFFFF",
          borderRadius: "12px",
          boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
          overflow: "hidden",
        }}
      >
        <ul
          style={{
            margin: 0,
            padding: 0,
            listStyle: "none",
          }}
        >
          {reports.map((report) => {
            return (
              <li
                key={report._id}
                style={{
                  padding: "16px 24px",
                  borderBottom: "1px solid #E5E7EB",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "16px",
                }}
              >
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      marginBottom: "8px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div
                      style={{
                        padding: "4px",
                        borderRadius: "9999px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor:
                          report.severity === "critical"
                            ? "#FEE2E2"
                            : report.severity === "high"
                              ? "#FFEDD5"
                              : report.severity === "medium"
                                ? "#FEF3C7"
                                : report.severity === "low"
                                  ? "#DBEAFE"
                                  : "#F3F4F6",
                        color:
                          report.severity === "critical"
                            ? "#B91C1C"
                            : report.severity === "high"
                              ? "#C2410C"
                              : report.severity === "medium"
                                ? "#B45309"
                                : report.severity === "low"
                                  ? "#1D4ED8"
                                  : "#374151",
                      }}
                    >
                      {getCategoryIcon(report.category)}
                    </div>
                    <h3
                      style={{
                        fontSize: "16px",
                        fontWeight: 600,
                        color: "#111827",
                        margin: 0,
                      }}
                    >
                      {report.category.replace("_", " ").toUpperCase()}
                    </h3>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "2px 8px",
                        borderRadius: "9999px",
                        fontSize: "11px",
                        fontWeight: 500,
                        backgroundColor:
                          report.severity === "critical"
                            ? "#FEE2E2"
                            : report.severity === "high"
                              ? "#FFEDD5"
                              : report.severity === "medium"
                                ? "#FEF3C7"
                                : report.severity === "low"
                                  ? "#DBEAFE"
                                  : "#F3F4F6",
                        color:
                          report.severity === "critical"
                            ? "#B91C1C"
                            : report.severity === "high"
                              ? "#C2410C"
                              : report.severity === "medium"
                                ? "#B45309"
                                : report.severity === "low"
                                  ? "#1D4ED8"
                                  : "#374151",
                      }}
                    >
                      {report.severity}
                    </span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "2px 8px",
                        borderRadius: "9999px",
                        fontSize: "11px",
                        fontWeight: 500,
                        backgroundColor:
                          report.status === "resolved"
                            ? "#DCFCE7"
                            : report.status === "under_review"
                              ? "#DBEAFE"
                              : report.status === "dismissed"
                                ? "#E5E7EB"
                                : "#FEF3C7",
                        color:
                          report.status === "resolved"
                            ? "#166534"
                            : report.status === "under_review"
                              ? "#1D4ED8"
                              : report.status === "dismissed"
                                ? "#4B5563"
                                : "#92400E",
                        textTransform: "capitalize",
                      }}
                    >
                      {report.status.replace("_", " ")}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "16px",
                      marginBottom: "12px",
                    }}
                  >
                    <div
                      style={{
                        minWidth: "160px",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "13px",
                          fontWeight: 500,
                          color: "#6B7280",
                          margin: 0,
                          marginBottom: "2px",
                        }}
                      >
                        Reported By
                      </p>
                      <p
                        style={{
                          fontSize: "14px",
                          color: "#111827",
                          margin: 0,
                        }}
                      >
                        {report.reportedBy?.name}
                      </p>
                      <p
                        style={{
                          fontSize: "12px",
                          color: "#6B7280",
                          margin: 0,
                        }}
                      >
                        {report.reportedBy?.email}
                      </p>
                    </div>

                    <div
                      style={{
                        minWidth: "160px",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "13px",
                          fontWeight: 500,
                          color: "#6B7280",
                          margin: 0,
                          marginBottom: "2px",
                        }}
                      >
                        Reported User
                      </p>
                      <p
                        style={{
                          fontSize: "14px",
                          color: "#111827",
                          margin: 0,
                        }}
                      >
                        {report.reportedUser?.name || "N/A"}
                      </p>
                      <p
                        style={{
                          fontSize: "12px",
                          color: "#6B7280",
                          margin: 0,
                        }}
                      >
                        {report.reportedUser?.email}
                      </p>
                    </div>

                    <div
                      style={{
                        minWidth: "160px",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "13px",
                          fontWeight: 500,
                          color: "#6B7280",
                          margin: 0,
                          marginBottom: "2px",
                        }}
                      >
                        Report Date
                      </p>
                      <p
                        style={{
                          fontSize: "14px",
                          color: "#111827",
                          margin: 0,
                        }}
                      >
                        {formatDate(report.createdAt)}
                      </p>
                      {report.reportedContent && (
                        <p
                          style={{
                            fontSize: "12px",
                            color: "#6B7280",
                            margin: 0,
                          }}
                        >
                          Content: {report.reportedContent.contentType}
                        </p>
                      )}
                    </div>
                  </div>

                  <div
                    style={{
                      marginBottom: "8px",
                    }}
                  >
                    <p
                      style={{
                        fontSize: "13px",
                        fontWeight: 500,
                        color: "#6B7280",
                        margin: 0,
                        marginBottom: "2px",
                      }}
                    >
                      Description
                    </p>
                    <p
                      style={{
                        fontSize: "14px",
                        color: "#111827",
                        margin: 0,
                      }}
                    >
                      {report.description}
                    </p>
                  </div>

                  {report.adminResponse && (
                    <div
                      style={{
                        marginTop: "8px",
                        padding: "10px 12px",
                        backgroundColor: "#EFF6FF",
                        borderRadius: "8px",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "13px",
                          fontWeight: 500,
                          color: "#1D4ED8",
                          margin: 0,
                          marginBottom: "4px",
                        }}
                      >
                        Admin Action Taken
                      </p>
                      <p
                        style={{
                          fontSize: "14px",
                          color: "#1D4ED8",
                          margin: 0,
                        }}
                      >
                        Action: {report.adminResponse.action?.replace("_", " ")}
                      </p>
                      {report.adminResponse.actionReason && (
                        <p
                          style={{
                            fontSize: "14px",
                            color: "#1D4ED8",
                            margin: 0,
                            marginTop: "2px",
                          }}
                        >
                          Reason: {report.adminResponse.actionReason}
                        </p>
                      )}
                      <p
                        style={{
                          fontSize: "12px",
                          color: "#2563EB",
                          margin: 0,
                          marginTop: "4px",
                        }}
                      >
                        Reviewed by {report.adminResponse.reviewedBy?.name} on{" "}
                        {formatDate(report.adminResponse.reviewedAt)}
                      </p>
                    </div>
                  )}
                </div>

                {report.status === "pending" && (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      marginLeft: "16px",
                    }}
                  >
                    <button
                      onClick={() => handleReportAction(report, "no_action")}
                      style={{
                        padding: "6px 10px",
                        borderRadius: "8px",
                        border: "1px solid #D1D5DB",
                        backgroundColor: "#FFFFFF",
                        color: "#374151",
                        fontSize: "13px",
                        fontWeight: 500,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                      }}
                    >
                      No Action
                    </button>
                    <button
                      onClick={() => handleReportAction(report, "warning")}
                      style={{
                        padding: "6px 10px",
                        borderRadius: "8px",
                        border: "1px solid #FBBF24",
                        backgroundColor: "#FFFBEB",
                        color: "#92400E",
                        fontSize: "13px",
                        fontWeight: 500,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                      }}
                    >
                      Warning
                    </button>
                    <button
                      onClick={() =>
                        handleReportAction(report, "content_removal")
                      }
                      style={{
                        padding: "6px 10px",
                        borderRadius: "8px",
                        border: "1px solid #FDBA74",
                        backgroundColor: "#FFF7ED",
                        color: "#C2410C",
                        fontSize: "13px",
                        fontWeight: 500,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                      }}
                    >
                      Remove Content
                    </button>
                    <button
                      onClick={() =>
                        handleReportAction(report, "account_suspension")
                      }
                      style={{
                        padding: "6px 10px",
                        borderRadius: "8px",
                        border: "1px solid #FCA5A5",
                        backgroundColor: "#FEF2F2",
                        color: "#B91C1C",
                        fontSize: "13px",
                        fontWeight: 500,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                      }}
                    >
                      Suspend
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div
          style={{
            backgroundColor: "#FFFFFF",
            padding: "12px 16px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #E5E7EB",
            borderRadius: "12px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <div>
              <p
                style={{
                  fontSize: "13px",
                  color: "#374151",
                  margin: 0,
                }}
              >
                Showing{" "}
                <span
                  style={{
                    fontWeight: 500,
                  }}
                >
                  {(pagination.currentPage - 1) * filters.limit + 1}
                </span>{" "}
                to{" "}
                <span
                  style={{
                    fontWeight: 500,
                  }}
                >
                  {Math.min(
                    pagination.currentPage * filters.limit,
                    pagination.totalReports,
                  )}
                </span>{" "}
                of{" "}
                <span
                  style={{
                    fontWeight: 500,
                  }}
                >
                  {pagination.totalReports}
                </span>{" "}
                results
              </p>
            </div>
            <div>
              <nav
                style={{
                  position: "relative",
                  display: "inline-flex",
                  borderRadius: "8px",
                  boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
                  overflow: "hidden",
                }}
              >
                <button
                  onClick={() => handlePageChange(pagination.currentPage - 1)}
                  disabled={!pagination.hasPrevPage}
                  style={{
                    padding: "6px 8px",
                    border: "1px solid #D1D5DB",
                    borderRight: "none",
                    backgroundColor: "#FFFFFF",
                    fontSize: "13px",
                    color: "#6B7280",
                    fontWeight: 500,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: pagination.hasPrevPage ? "pointer" : "not-allowed",
                    opacity: pagination.hasPrevPage ? 1 : 0.5,
                    borderTopLeftRadius: "8px",
                    borderBottomLeftRadius: "8px",
                  }}
                >
                  Previous
                </button>
                {[...Array(Math.min(pagination.totalPages, 5))].map((_, i) => {
                  const pageNum = pagination.currentPage - 2 + i;
                  if (pageNum < 1 || pageNum > pagination.totalPages)
                    return null;
                  return (
                    <button
                      key={pageNum}
                      onClick={() => handlePageChange(pageNum)}
                      style={{
                        padding: "6px 10px",
                        border: "1px solid",
                        borderColor:
                          pagination.currentPage === pageNum
                            ? "#3B82F6"
                            : "#D1D5DB",
                        backgroundColor:
                          pagination.currentPage === pageNum
                            ? "#EFF6FF"
                            : "#FFFFFF",
                        fontSize: "13px",
                        color:
                          pagination.currentPage === pageNum
                            ? "#2563EB"
                            : "#6B7280",
                        fontWeight: 500,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        marginLeft: "-1px",
                      }}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                <button
                  onClick={() => handlePageChange(pagination.currentPage + 1)}
                  disabled={!pagination.hasNextPage}
                  style={{
                    padding: "6px 8px",
                    border: "1px solid #D1D5DB",
                    backgroundColor: "#FFFFFF",
                    fontSize: "13px",
                    color: "#6B7280",
                    fontWeight: 500,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: pagination.hasNextPage ? "pointer" : "not-allowed",
                    opacity: pagination.hasNextPage ? 1 : 0.5,
                    borderTopRightRadius: "8px",
                    borderBottomRightRadius: "8px",
                    marginLeft: "-1px",
                  }}
                >
                  Next
                </button>
              </nav>
            </div>
          </div>
        </div>
      )}

      {/* Action Modal */}
      {showActionModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(55,65,81,0.6)",
            overflowY: "auto",
            height: "100%",
            width: "100%",
            zIndex: 50,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              marginTop: "80px",
              padding: "20px",
              border: "1px solid #E5E7EB",
              width: "384px",
              maxWidth: "90%",
              boxShadow: "0 10px 25px rgba(0,0,0,0.15)",
              borderRadius: "12px",
              backgroundColor: "#FFFFFF",
            }}
          >
            <div
              style={{
                marginTop: "4px",
              }}
            >
              <h3
                style={{
                  fontSize: "18px",
                  fontWeight: 600,
                  color: "#111827",
                  margin: 0,
                  marginBottom: "12px",
                }}
              >
                Take Action on Report
              </h3>

              <div
                style={{
                  marginBottom: "12px",
                }}
              >
                <p
                  style={{
                    fontSize: "14px",
                    color: "#6B7280",
                    margin: 0,
                    marginBottom: "4px",
                  }}
                >
                  Report: <strong>{selectedReport?.category}</strong>
                </p>
                <p
                  style={{
                    fontSize: "14px",
                    color: "#6B7280",
                    margin: 0,
                  }}
                >
                  Action: <strong>{action?.replace("_", " ")}</strong>
                </p>
              </div>

              <div
                style={{
                  marginBottom: "12px",
                }}
              >
                <label
                  style={{
                    display: "block",
                    fontSize: "14px",
                    fontWeight: 500,
                    color: "#374151",
                    marginBottom: "6px",
                  }}
                >
                  Reason for Action
                </label>
                <textarea
                  style={{
                    width: "100%",
                    borderRadius: "8px",
                    border: "1px solid #D1D5DB",
                    padding: "8px 10px",
                    fontSize: "14px",
                    resize: "vertical",
                    outline: "none",
                  }}
                  rows={3}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Explain the reason for this action..."
                />
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "8px",
                }}
              >
                <button
                  onClick={() => setShowActionModal(false)}
                  style={{
                    padding: "8px 12px",
                    fontSize: "14px",
                    fontWeight: 500,
                    color: "#374151",
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #D1D5DB",
                    borderRadius: "8px",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={executeAction}
                  style={{
                    padding: "8px 12px",
                    fontSize: "14px",
                    fontWeight: 500,
                    color: "#FFFFFF",
                    backgroundColor: "#2563EB",
                    border: "1px solid transparent",
                    borderRadius: "8px",
                    cursor: "pointer",
                  }}
                >
                  Confirm Action
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportsList;