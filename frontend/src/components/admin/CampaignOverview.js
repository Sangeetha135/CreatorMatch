// import React, { useState, useEffect } from "react";
// import {
//   MegaphoneIcon,
//   MagnifyingGlassIcon,
//   EyeIcon,
//   TrashIcon,
//   StopIcon,
//   PlayIcon,
//   ExclamationTriangleIcon,
// } from "@heroicons/react/24/outline";
// import adminService from "../../services/adminService";

// const CampaignOverview = () => {
//   const [campaigns, setCampaigns] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [pagination, setPagination] = useState({});
//   const [filters, setFilters] = useState({
//     page: 1,
//     limit: 10,
//     status: "all",
//     sortBy: "createdAt",
//     sortOrder: "desc",
//   });
//   const [showActionModal, setShowActionModal] = useState(false);
//   const [actionType, setActionType] = useState("");
//   const [actionCampaign, setActionCampaign] = useState(null);
//   const [actionReason, setActionReason] = useState("");

//   useEffect(() => {
//     fetchCampaigns();
//   }, [filters]);

//   const fetchCampaigns = async () => {
//     try {
//       setLoading(true);
//       const data = await adminService.getAllCampaigns(filters);
//       setCampaigns(Array.isArray(data?.campaigns) ? data.campaigns : []);
//       setPagination(data?.pagination || {});
//     } catch (error) {
//       console.error("Error fetching campaigns:", error);
//       setCampaigns([]);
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

//   const handleCampaignAction = (campaign, action) => {
//     setActionCampaign(campaign);
//     setActionType(action);
//     setShowActionModal(true);
//   };

//   const executeAction = async () => {
//     try {
//       await adminService.updateCampaign(
//         actionCampaign._id,
//         actionType,
//         actionReason
//       );
//       await fetchCampaigns(); // Refresh the list
//       setShowActionModal(false);
//       setActionReason("");
//     } catch (error) {
//       console.error("Error executing action:", error);
//     }
//   };

//   const getStatusColor = (status) => {
//     switch (status) {
//       case "active":
//         return "bg-green-100 text-green-800";
//       case "completed":
//         return "bg-blue-100 text-blue-800";
//       case "pending":
//         return "bg-yellow-100 text-yellow-800";
//       case "cancelled":
//         return "bg-red-100 text-red-800";
//       default:
//         return "bg-gray-100 text-gray-800";
//     }
//   };

//   const formatDate = (dateString) => {
//     return new Date(dateString).toLocaleDateString("en-US", {
//       year: "numeric",
//       month: "short",
//       day: "numeric",
//     });
//   };

//   /** Campaigns assign creators via `applications` (and legacy `influencer`), not a single influencer field. */
//   const getAssignedCreatorsDisplay = (campaign) => {
//     const legacyName = campaign.influencer?.name;
//     const fromApps = (campaign.applications || [])
//       .filter((a) => a.status === "accepted")
//       .map((a) => {
//         const inf = a.influencer;
//         if (typeof inf === "object" && inf?.name) return inf.name;
//         return null;
//       })
//       .filter(Boolean);
//     const names = [...new Set([...(legacyName ? [legacyName] : []), ...fromApps])];
//     const pending = (campaign.applications || []).filter((a) => a.status === "pending").length;
//     if (names.length) {
//       return { primary: names.join(", "), sub: pending ? `${pending} pending` : "" };
//     }
//     if (pending) {
//       return { primary: `${pending} pending application(s)`, sub: "" };
//     }
//     return { primary: "Not assigned", sub: "" };
//   };

//   if (loading) {
//     return (
//       <div className="animate-pulse space-y-4">
//         <div className="h-10 bg-gray-200 rounded"></div>
//         {[...Array(5)].map((_, i) => (
//           <div key={i} className="h-20 bg-gray-200 rounded"></div>
//         ))}
//       </div>
//     );
//   }

//   return (
//     <div className="space-y-6">
//       {/* Header */}
//       <div className="flex items-center justify-between">
//         <div className="flex items-center space-x-2">
//           <MegaphoneIcon className="h-6 w-6 text-gray-900" />
//           <h2 className="text-xl font-semibold text-gray-900">
//             Campaign Management
//           </h2>
//         </div>
//         <div className="text-sm text-gray-500">
//           Total: {pagination.totalCampaigns} campaigns
//         </div>
//       </div>

//       {/* Filters */}
//       <div className="bg-gray-50 p-4 rounded-lg">
//         <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
//           {/* Status Filter */}
//           <select
//             className="rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
//             value={filters.status}
//             onChange={(e) => handleFilterChange("status", e.target.value)}
//           >
//             <option value="all">All Status</option>
//             <option value="pending">Pending</option>
//             <option value="active">Active</option>
//             <option value="completed">Completed</option>
//             <option value="cancelled">Cancelled</option>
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
//             <option value="budget_desc">Highest Budget</option>
//             <option value="budget_asc">Lowest Budget</option>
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

//       {/* Campaigns Table */}
//       <div className="bg-white shadow overflow-hidden sm:rounded-md">
//         <ul className="divide-y divide-gray-200">
//           {campaigns.map((campaign) => {
//             const assigned = getAssignedCreatorsDisplay(campaign);
//             return (
//             <li key={campaign._id} className="px-6 py-4 hover:bg-gray-50">
//               <div className="flex items-center justify-between">
//                 <div className="flex-1 min-w-0">
//                   <div className="flex items-center space-x-3">
//                     <h3 className="text-lg font-medium text-gray-900 truncate">
//                       {campaign.title}
//                     </h3>
//                     <span
//                       className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
//                         campaign.status
//                       )}`}
//                     >
//                       {campaign.status}
//                     </span>
//                   </div>

//                   <div className="mt-2 grid grid-cols-1 md:grid-cols-4 gap-4">
//                     <div>
//                       <p className="text-sm font-medium text-gray-500">Brand</p>
//                       <p className="text-sm text-gray-900">
//                         {campaign.brand?.name || "N/A"}
//                       </p>
//                       <p className="text-xs text-gray-500">
//                         {campaign.brand?.email}
//                       </p>
//                     </div>

//                     <div>
//                       <p className="text-sm font-medium text-gray-500">
//                         Influencer
//                       </p>
//                       <p className="text-sm text-gray-900">
//                         {campaign.influencer?.name || "Not assigned"}
//                       </p>
//                       <p className="text-xs text-gray-500">
//                         {campaign.influencer?.email}
//                       </p>
//                     </div>

//                     <div>
//                       <p className="text-sm font-medium text-gray-500">
//                         Budget
//                       </p>
//                       <p className="text-sm text-gray-900">
//                         ${campaign.budget?.toLocaleString()}
//                       </p>
//                     </div>

//                     <div>
//                       <p className="text-sm font-medium text-gray-500">
//                         Created
//                       </p>
//                       <p className="text-sm text-gray-900">
//                         {formatDate(campaign.createdAt)}
//                       </p>
//                     </div>
//                   </div>

//                   {campaign.description && (
//                     <div className="mt-2">
//                       <p className="text-sm text-gray-600 truncate max-w-2xl">
//                         {campaign.description}
//                       </p>
//                     </div>
//                   )}

//                   {campaign.adminNote && (
//                     <div className="mt-2 p-2 bg-yellow-50 rounded-md">
//                       <p className="text-sm text-yellow-800">
//                         <strong>Admin Note:</strong> {campaign.adminNote}
//                       </p>
//                     </div>
//                   )}
//                 </div>

//                 <div className="flex items-center space-x-2 ml-4">
//                   {campaign.status === "active" && (
//                     <button
//                       onClick={() => handleCampaignAction(campaign, "suspend")}
//                       className="inline-flex items-center p-2 border border-red-300 rounded-md text-red-700 bg-red-50 hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
//                       title="Suspend Campaign"
//                     >
//                       <StopIcon className="h-4 w-4" />
//                     </button>
//                   )}

//                   {(campaign.status === "pending" ||
//                     campaign.status === "cancelled") && (
//                     <button
//                       onClick={() => handleCampaignAction(campaign, "activate")}
//                       className="inline-flex items-center p-2 border border-green-300 rounded-md text-green-700 bg-green-50 hover:bg-green-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
//                       title="Activate Campaign"
//                     >
//                       <PlayIcon className="h-4 w-4" />
//                     </button>
//                   )}

//                   <button
//                     onClick={() => handleCampaignAction(campaign, "delete")}
//                     className="inline-flex items-center p-2 border border-red-300 rounded-md text-red-700 bg-red-50 hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
//                     title="Delete Campaign"
//                   >
//                     <TrashIcon className="h-4 w-4" />
//                   </button>
//                 </div>
//               </div>
//             </li>
//             );
//           })}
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
//                     pagination.totalCampaigns
//                   )}
//                 </span>{" "}
//                 of{" "}
//                 <span className="font-medium">{pagination.totalCampaigns}</span>{" "}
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
//               <div className="flex items-center space-x-2 mb-4">
//                 <ExclamationTriangleIcon className="h-6 w-6 text-yellow-500" />
//                 <h3 className="text-lg font-medium text-gray-900">
//                   {actionType === "delete"
//                     ? "Delete Campaign"
//                     : actionType === "suspend"
//                     ? "Suspend Campaign"
//                     : "Activate Campaign"}
//                 </h3>
//               </div>

//               <p className="text-sm text-gray-500 mb-4">
//                 Campaign: <strong>{actionCampaign?.title}</strong>
//               </p>

//               <div className="mb-4">
//                 <label className="block text-sm font-medium text-gray-700 mb-2">
//                   Reason
//                 </label>
//                 <textarea
//                   className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
//                   rows={3}
//                   value={actionReason}
//                   onChange={(e) => setActionReason(e.target.value)}
//                   placeholder="Enter reason for this action..."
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
//                   className={`px-4 py-2 text-sm font-medium text-white rounded-md ${
//                     actionType === "delete"
//                       ? "bg-red-600 hover:bg-red-700"
//                       : actionType === "suspend"
//                       ? "bg-yellow-600 hover:bg-yellow-700"
//                       : "bg-green-600 hover:bg-green-700"
//                   }`}
//                 >
//                   Confirm {actionType}
//                 </button>
//               </div>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// };

// export default CampaignOverview;

import React, { useState, useEffect, useCallback } from "react";
import {
  MegaphoneIcon,
  MagnifyingGlassIcon,
  EyeIcon,
  TrashIcon,
  StopIcon,
  PlayIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";
import adminService from "../../services/adminService";
import { formatINR } from "../../utils/currency";

const CampaignOverview = () => {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({});
  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    status: "all",
    sortBy: "createdAt",
    sortOrder: "desc",
  });
  const [showActionModal, setShowActionModal] = useState(false);
  const [actionType, setActionType] = useState("");
  const [actionCampaign, setActionCampaign] = useState(null);
  const [actionReason, setActionReason] = useState("");
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(null);

  const fetchCampaigns = useCallback(async () => {
    try {
      setLoading(true);
      const data = await adminService.getAllCampaigns(filters);
      setCampaigns(Array.isArray(data?.campaigns) ? data.campaigns : []);
      setPagination(data?.pagination || {});
    } catch (error) {
      console.error("Error fetching campaigns:", error);
      setCampaigns([]);
      setPagination({});
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") fetchCampaigns();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [fetchCampaigns]);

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

  const handleCampaignAction = (campaign, action) => {
    setActionCampaign(campaign);
    setActionType(action);
    setShowActionModal(true);
  };

  const executeAction = async () => {
    try {
      await adminService.updateCampaign(
        actionCampaign._id,
        actionType,
        actionReason,
      );
      await fetchCampaigns(); // Refresh the list
      setShowActionModal(false);
      setActionReason("");
    } catch (error) {
      console.error("Error executing action:", error);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "active":
        return {
          backgroundColor: "#DCFCE7",
          color: "#166534",
        };
      case "completed":
        return {
          backgroundColor: "#DBEAFE",
          color: "#1D4ED8",
        };
      case "pending":
        return {
          backgroundColor: "#FEF9C3",
          color: "#92400E",
        };
      case "cancelled":
        return {
          backgroundColor: "#FEE2E2",
          color: "#B91C1C",
        };
      default:
        return {
          backgroundColor: "#F3F4F6",
          color: "#374151",
        };
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  /** Creators are linked via accepted `applications` (and legacy `influencer`), not only `campaign.influencer`. */
  const getAssignedCreatorsDisplay = (campaign) => {
    const legacyName = campaign.influencer?.name;
    const fromApps = (campaign.applications || [])
      .filter((a) => a.status === "accepted")
      .map((a) => {
        const inf = a.influencer;
        if (typeof inf === "object" && inf?.name) return inf.name;
        return null;
      })
      .filter(Boolean);
    const names = [
      ...new Set([...(legacyName ? [legacyName] : []), ...fromApps]),
    ];
    const pending = (campaign.applications || []).filter(
      (a) => a.status === "pending",
    ).length;
    if (names.length) {
      return {
        primary: names.join(", "),
        sub: pending ? `${pending} pending` : "",
      };
    }
    if (pending) {
      return { primary: `${pending} pending application(s)`, sub: "" };
    }
    return { primary: "Not assigned", sub: "" };
  };

  const pageButtonBaseStyle = {
    padding: "8px 14px",
    border: "1px solid #D1D5DB",
    backgroundColor: "#F9FAFB",
    fontSize: "0.875rem",
    color: "#6B7280",
    cursor: "pointer",
    fontWeight: 500,
  };

  const disabledPageButtonStyle = {
    ...pageButtonBaseStyle,
  };

  const activePageButtonStyle = {
    ...pageButtonBaseStyle,
    backgroundColor: "#EFF6FF",
    borderColor: "#3B82F6",
    color: "#1D4ED8",
    fontWeight: 600,
  };

  const openDetailsModal = (campaign) => {
    setSelectedCampaign(campaign);
    setShowDetailsModal(true);
  };

  const closeDetailsModal = () => {
    setShowDetailsModal(false);
    setSelectedCampaign(null);
  };

  if (loading) {
    return (
      <div
        style={{
          padding: "24px",
        }}
      >
        <div
          style={{
            height: "40px",
            borderRadius: "8px",
            backgroundColor: "#E5E7EB",
            marginBottom: "16px",
          }}
        ></div>
        {[...Array(5)].map((_, i) => (
          <div
            key={i}
            style={{
              height: "80px",
              borderRadius: "8px",
              backgroundColor: "#E5E7EB",
              marginBottom: "12px",
            }}
          ></div>
        ))}
      </div>
    );
  }

  const detailAssigned = selectedCampaign
    ? getAssignedCreatorsDisplay(selectedCampaign)
    : { primary: "", sub: "" };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "24px",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <MegaphoneIcon
            style={{
              width: "24px",
              height: "24px",
              color: "#111827",
            }}
          />
          <h2
            style={{
              fontSize: "1.25rem",
              lineHeight: "1.75rem",
              fontWeight: 600,
              color: "#111827",
              margin: 0,
            }}
          >
            Campaign Management
          </h2>
        </div>
        <div
          style={{
            fontSize: "0.875rem",
            color: "#6B7280",
          }}
        >
          Total: {pagination.totalCampaigns} campaigns
        </div>
      </div>

      {/* Filters */}
      <div
        style={{
          backgroundColor: "#F9FAFB",
          padding: "16px",
          borderRadius: "12px",
          border: "1px solid #E5E7EB",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "12px",
          }}
        >
          {/* Status Filter */}
          <select
            style={{
              width: "100%",
              padding: "8px 10px",
              borderRadius: "8px",
              border: "1px solid #D1D5DB",
              fontSize: "0.875rem",
              color: "#374151",
              outline: "none",
              boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
              backgroundColor: "#FFFFFF",
            }}
            value={filters.status}
            onChange={(e) => handleFilterChange("status", e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          {/* Sort */}
          <select
            style={{
              width: "100%",
              padding: "8px 10px",
              borderRadius: "8px",
              border: "1px solid " + "#D1D5DB",
              fontSize: "0.875rem",
              color: "#374151",
              outline: "none",
              boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
              backgroundColor: "#FFFFFF",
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
            <option value="budget_desc">Highest Budget</option>
            <option value="budget_asc">Lowest Budget</option>
          </select>

          {/* Limit */}
          <select
            style={{
              width: "100%",
              padding: "8px 10px",
              borderRadius: "8px",
              border: "1px solid #D1D5DB",
              fontSize: "0.875rem",
              color: "#374151",
              outline: "none",
              boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
              backgroundColor: "#FFFFFF",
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

      {/* Campaigns Table */}
      <div
        style={{
          backgroundColor: "#FFFFFF",
          borderRadius: "12px",
          border: "1px solid #E5E7EB",
          boxShadow: "0 1px 2px rgba(15,23,42,0.08)",
          overflow: "hidden",
        }}
      >
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
          }}
        >
          {campaigns.map((campaign) => {
            const assigned = getAssignedCreatorsDisplay(campaign);
            const acceptedEmails = (campaign.applications || [])
              .filter((a) => a.status === "accepted")
              .map((a) =>
                typeof a.influencer === "object" ? a.influencer?.email : null,
              )
              .filter(Boolean);
            const creatorDetail =
              assigned.sub ||
              [...new Set(acceptedEmails)].join(", ") ||
              campaign.influencer?.email ||
              "";
            return (
            <li
              key={campaign._id}
              style={{
                padding: "16px 24px",
                borderBottom: "1px solid #E5E7EB",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: "16px",
                  flexWrap: "wrap",
                }}
                onClick={() => openDetailsModal(campaign)}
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
                      gap: "12px",
                      marginBottom: "8px",
                    }}
                  >
                    <h3
                      style={{
                        fontSize: "1rem",
                        lineHeight: "1.5rem",
                        fontWeight: 500,
                        color: "#111827",
                        margin: 0,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {campaign.title}
                    </h3>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        padding: "2px 10px",
                        borderRadius: "999px",
                        fontSize: "0.75rem",
                        fontWeight: 500,
                        textTransform: "capitalize",
                        ...getStatusColor(campaign.status),
                      }}
                    >
                      {campaign.status}
                    </span>
                  </div>

                  <div
                    style={{
                      marginTop: "8px",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "16px",
                    }}
                  >
                    <div>
                      <p
                        style={{
                          fontSize: "0.875rem",
                          fontWeight: 500,
                          color: "#6B7280",
                          margin: 0,
                          marginBottom: "2px",
                        }}
                      >
                        Brand
                      </p>
                      <p
                        style={{
                          fontSize: "0.875rem",
                          color: "#111827",
                          margin: 0,
                        }}
                      >
                        {campaign.brand?.name || "N/A"}
                      </p>
                      <p
                        style={{
                          fontSize: "0.75rem",
                          color: "#6B7280",
                          margin: 0,
                        }}
                      >
                        {campaign.brand?.email}
                      </p>
                    </div>

                    <div style={{ minWidth: "140px", maxWidth: "280px" }}>
                      <p
                        style={{
                          fontSize: "0.875rem",
                          fontWeight: 500,
                          color: "#6B7280",
                          margin: 0,
                          marginBottom: "2px",
                        }}
                      >
                        Creator(s)
                      </p>
                      <p
                        style={{
                          fontSize: "0.875rem",
                          color: "#111827",
                          margin: 0,
                        }}
                      >
                        {assigned.primary}
                      </p>
                      {creatorDetail && (
                        <p
                          style={{
                            fontSize: "0.75rem",
                            color: "#6B7280",
                            margin: 0,
                          }}
                        >
                          {creatorDetail}
                        </p>
                      )}
                    </div>

                    <div>
                      <p
                        style={{
                          fontSize: "0.875rem",
                          fontWeight: 500,
                          color: "#6B7280",
                          margin: 0,
                          marginBottom: "2px",
                        }}
                      >
                        Budget
                      </p>
                      <p
                        style={{
                          fontSize: "0.875rem",
                          color: "#111827",
                          margin: 0,
                        }}
                      >
                        {formatINR(campaign.budget)}
                      </p>
                    </div>

                    <div>
                      <p
                        style={{
                          fontSize: "0.875rem",
                          fontWeight: 500,
                          color: "#6B7280",
                          margin: 0,
                          marginBottom: "2px",
                        }}
                      >
                        Created
                      </p>
                      <p
                        style={{
                          fontSize: "0.875rem",
                          color: "#111827",
                          margin: 0,
                        }}
                      >
                        {formatDate(campaign.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    marginLeft: "16px",
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  {campaign.status === "active" && (
                    <button
                      onClick={() => handleCampaignAction(campaign, "suspend")}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "6px",
                        borderRadius: "8px",
                        border: "1px solid #FCA5A5",
                        backgroundColor: "#FEF2F2",
                        color: "#B91C1C",
                        cursor: "pointer",
                      }}
                      title="Suspend Campaign"
                    >
                      <StopIcon
                        style={{
                          width: "16px",
                          height: "16px",
                        }}
                      />
                    </button>
                  )}

                  {(campaign.status === "pending" ||
                    campaign.status === "cancelled") && (
                      <button
                        onClick={() => handleCampaignAction(campaign, "activate")}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: "6px",
                          borderRadius: "8px",
                          border: "1px solid #86EFAC",
                          backgroundColor: "#ECFDF5",
                          color: "#166534",
                          cursor: "pointer",
                        }}
                        title="Activate Campaign"
                      >
                        <PlayIcon
                          style={{
                            width: "16px",
                            height: "16px",
                          }}
                        />
                      </button>
                    )}

                  <button
                    onClick={() => handleCampaignAction(campaign, "delete")}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "6px",
                      borderRadius: "8px",
                      border: "1px solid #FCA5A5",
                      backgroundColor: "#FEF2F2",
                      color: "#B91C1C",
                      cursor: "pointer",
                    }}
                    title="Delete Campaign"
                  >
                    <TrashIcon
                      style={{
                        width: "16px",
                        height: "16px",
                      }}
                    />
                  </button>
                </div>
              </div>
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
            borderRadius: "12px",
            borderTop: "1px solid #E5E7EB",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flex: 1,
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <div>
              <p
                style={{
                  fontSize: "0.875rem",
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
                    pagination.totalCampaigns,
                  )}
                </span>{" "}
                of{" "}
                <span
                  style={{
                    fontWeight: 500,
                  }}
                >
                  {pagination.totalCampaigns}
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
                  onClick={() => {
                    if (pagination.currentPage <= 1) return;
                    handlePageChange(pagination.currentPage - 1);
                  }}
                  style={{
                    ...(pagination.currentPage > 1
                      ? pageButtonBaseStyle
                      : disabledPageButtonStyle),
                    borderRadius: "8px 0 0 8px",
                  }}
                >
                  Previous
                </button>
                {[...Array(Math.min(pagination.totalPages, 5))].map((_, i) => {
                  const pageNum = pagination.currentPage - 2 + i;
                  if (pageNum < 1 || pageNum > pagination.totalPages) {
                    return null;
                  }

                  const isActive = pagination.currentPage === pageNum;

                  return (
                    <button
                      key={pageNum}
                      onClick={() => handlePageChange(pageNum)}
                      style={
                        isActive ? activePageButtonStyle : pageButtonBaseStyle
                      }
                    >
                      {pageNum}
                    </button>
                  );
                })}
                <button
                  onClick={() => {
                    if (pagination.currentPage >= pagination.totalPages) return;
                    handlePageChange(pagination.currentPage + 1);
                  }}
                  style={{
                    ...(pagination.currentPage < pagination.totalPages
                      ? pageButtonBaseStyle
                      : disabledPageButtonStyle),
                    borderRadius: "0 8px 8px 0",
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
            backgroundColor: "rgba(75,85,99,0.5)",
            overflowY: "auto",
            width: "100%",
            height: "100%",
            zIndex: 50,
          }}
        >
          <div
            style={{
              position: "relative",
              margin: "80px auto 24px",
              padding: "20px",
              maxWidth: "420px",
              backgroundColor: "#FFFFFF",
              borderRadius: "12px",
              boxShadow: "0 10px 25px rgba(15,23,42,0.12)",
              border: "1px solid #E5E7EB",
            }}
          >
            <div style={{ marginTop: "4px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  marginBottom: "12px",
                }}
              >
                <ExclamationTriangleIcon
                  style={{
                    width: "24px",
                    height: "24px",
                    color: "#F59E0B",
                  }}
                />
                <h3
                  style={{
                    fontSize: "1.125rem",
                    lineHeight: "1.75rem",
                    fontWeight: 500,
                    color: "#111827",
                    margin: 0,
                  }}
                >
                  {actionType === "delete"
                    ? "Delete Campaign"
                    : actionType === "suspend"
                      ? "Suspend Campaign"
                      : "Activate Campaign"}
                </h3>
              </div>

              <p
                style={{
                  fontSize: "0.875rem",
                  color: "#6B7280",
                  marginBottom: "16px",
                }}
              >
                Campaign: <strong>{actionCampaign?.title}</strong>
              </p>

              <div style={{ marginBottom: "16px" }}>
                <label
                  style={{
                    display: "block",
                    fontSize: "0.875rem",
                    fontWeight: 500,
                    color: "#374151",
                    marginBottom: "8px",
                  }}
                >
                  Reason
                </label>
                <textarea
                  style={{
                    width: "100%",
                    borderRadius: "8px",
                    border: "1px solid #D1D5DB",
                    padding: "8px 10px",
                    fontSize: "0.875rem",
                    color: "#111827",
                    outline: "none",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
                    resize: "vertical",
                    minHeight: "80px",
                  }}
                  rows={3}
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Enter reason for this action..."
                />
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "12px",
                }}
              >
                <button
                  onClick={() => setShowActionModal(false)}
                  style={{
                    padding: "8px 14px",
                    fontSize: "0.875rem",
                    fontWeight: 500,
                    color: "#374151",
                    backgroundColor: "#FFFFFF",
                    borderRadius: "8px",
                    border: "1px solid #D1D5DB",
                    cursor: "pointer",
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={executeAction}
                  style={{
                    padding: "8px 14px",
                    fontSize: "0.875rem",
                    fontWeight: 500,
                    color: "#FFFFFF",
                    borderRadius: "8px",
                    border: "none",
                    cursor: "pointer",
                    backgroundColor:
                      actionType === "delete"
                        ? "#DC2626"
                        : actionType === "suspend"
                          ? "#D97706"
                          : "#16A34A",
                  }}
                >
                  Confirm {actionType}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {showDetailsModal && selectedCampaign && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15,23,42,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 40,
            padding: "16px",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "640px",
              backgroundColor: "#FFFFFF",
              borderRadius: "16px",
              boxShadow: "0 20px 40px rgba(15,23,42,0.25)",
              border: "1px solid #E5E7EB",
              padding: "20px 24px 24px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "16px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <MegaphoneIcon
                  style={{ width: "22px", height: "22px", color: "#111827" }}
                />
                <h3
                  style={{
                    margin: 0,
                    fontSize: "1.125rem",
                    fontWeight: 600,
                    color: "#111827",
                  }}
                >
                  {selectedCampaign.title}
                </h3>
              </div>
              <button
                onClick={closeDetailsModal}
                style={{
                  border: "none",
                  backgroundColor: "transparent",
                  cursor: "pointer",
                  fontSize: "0.875rem",
                  color: "#6B7280",
                  padding: "4px 8px",
                }}
              >
                Close
              </button>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "16px",
                marginBottom: "12px",
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "2px 10px",
                  borderRadius: "999px",
                  fontSize: "0.75rem",
                  fontWeight: 500,
                  textTransform: "capitalize",
                  ...getStatusColor(selectedCampaign.status),
                }}
              >
                {selectedCampaign.status}
              </span>
              {selectedCampaign.budget != null && (
                <span
                  style={{
                    fontSize: "0.875rem",
                    color: "#111827",
                  }}
                >
                  Budget: {formatINR(selectedCampaign.budget)}
                </span>
              )}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                gap: "16px",
                marginBottom: "12px",
              }}
            >
              <div>
                <p
                  style={{
                    fontSize: "0.75rem",
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    color: "#6B7280",
                    margin: 0,
                    marginBottom: "4px",
                  }}
                >
                  Brand
                </p>
                <p style={{ fontSize: "0.9rem", margin: 0, color: "#111827" }}>
                  {selectedCampaign.brand?.name || "N/A"}
                </p>
                {selectedCampaign.brand?.email && (
                  <p
                    style={{
                      fontSize: "0.8rem",
                      margin: 0,
                      color: "#6B7280",
                    }}
                  >
                    {selectedCampaign.brand.email}
                  </p>
                )}
              </div>

              <div>
                <p
                  style={{
                    fontSize: "0.75rem",
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    color: "#6B7280",
                    margin: 0,
                    marginBottom: "4px",
                  }}
                >
                  Creator(s)
                </p>
                <p style={{ fontSize: "0.9rem", margin: 0, color: "#111827" }}>
                  {detailAssigned.primary}
                </p>
                {detailAssigned.sub && (
                  <p
                    style={{
                      fontSize: "0.8rem",
                      margin: 0,
                      color: "#6B7280",
                    }}
                  >
                    {detailAssigned.sub}
                  </p>
                )}
                {(selectedCampaign.applications || [])
                  .filter((a) => a.status === "accepted")
                  .map((a) =>
                    typeof a.influencer === "object" && a.influencer ? (
                      <p
                        key={String(a._id || a.influencer._id)}
                        style={{
                          fontSize: "0.8rem",
                          margin: "4px 0 0 0",
                          color: "#6B7280",
                        }}
                      >
                        {a.influencer.email
                          ? `${a.influencer.name || "Creator"} · ${a.influencer.email}`
                          : a.influencer.name}
                      </p>
                    ) : null,
                  )}
                {!selectedCampaign.applications?.some(
                  (a) => a.status === "accepted",
                ) &&
                  selectedCampaign.influencer?.email && (
                    <p
                      style={{
                        fontSize: "0.8rem",
                        margin: 0,
                        color: "#6B7280",
                      }}
                    >
                      {selectedCampaign.influencer.email}
                    </p>
                  )}
              </div>

              <div>
                <p
                  style={{
                    fontSize: "0.75rem",
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    color: "#6B7280",
                    margin: 0,
                    marginBottom: "4px",
                  }}
                >
                  Created
                </p>
                {selectedCampaign.createdAt && (
                  <p
                    style={{
                      fontSize: "0.9rem",
                      margin: 0,
                      color: "#111827",
                    }}
                  >
                    {formatDate(selectedCampaign.createdAt)}
                  </p>
                )}
              </div>

              {selectedCampaign.startDate && (
                <div>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      color: "#6B7280",
                      margin: 0,
                      marginBottom: "4px",
                    }}
                  >
                    Start Date
                  </p>
                  <p
                    style={{
                      fontSize: "0.9rem",
                      margin: 0,
                      color: "#111827",
                    }}
                  >
                    {formatDate(selectedCampaign.startDate)}
                  </p>
                </div>
              )}

              {selectedCampaign.endDate && (
                <div>
                  <p
                    style={{
                      fontSize: "0.75rem",
                      textTransform: "uppercase",
                      letterSpacing: "0.04em",
                      color: "#6B7280",
                      margin: 0,
                      marginBottom: "4px",
                    }}
                  >
                    End Date
                  </p>
                  <p
                    style={{
                      fontSize: "0.9rem",
                      margin: 0,
                      color: "#111827",
                    }}
                  >
                    {formatDate(selectedCampaign.endDate)}
                  </p>
                </div>
              )}
            </div>

            {selectedCampaign.description && (
              <div
                style={{
                  marginTop: "8px",
                  paddingTop: "8px",
                  borderTop: "1px solid #E5E7EB",
                }}
              >
                <p
                  style={{
                    fontSize: "0.8rem",
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    color: "#6B7280",
                    margin: 0,
                    marginBottom: "4px",
                  }}
                >
                  Description
                </p>
                <p
                  style={{
                    fontSize: "0.9rem",
                    color: "#111827",
                    margin: 0,
                    whiteSpace: "pre-line",
                  }}
                >
                  {selectedCampaign.description}
                </p>
              </div>
            )}

            {selectedCampaign.adminNote && (
              <div
                style={{
                  marginTop: "8px",
                  paddingTop: "8px",
                  borderTop: "1px solid #E5E7EB",
                }}
              >
                <p
                  style={{
                    fontSize: "0.8rem",
                    textTransform: "uppercase",
                    letterSpacing: "0.04em",
                    color: "#92400E",
                    margin: 0,
                    marginBottom: "4px",
                  }}
                >
                  Admin Note
                </p>
                <p
                  style={{
                    fontSize: "0.9rem",
                    color: "#92400E",
                    margin: 0,
                    whiteSpace: "pre-line",
                  }}
                >
                  {selectedCampaign.adminNote}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CampaignOverview;