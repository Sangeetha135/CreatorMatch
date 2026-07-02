// import React, { useState, useEffect } from "react";
// import {
//   DocumentTextIcon,
//   ExclamationTriangleIcon,
//   CheckCircleIcon,
//   XCircleIcon,
//   ClockIcon,
//   EyeIcon,
// } from "@heroicons/react/24/outline";
// import adminService from "../../services/adminService";

// const ContractManager = () => {
//   const [contracts, setContracts] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [pagination, setPagination] = useState({});
//   const [filters, setFilters] = useState({
//     page: 1,
//     limit: 10,
//     status: "all",
//     sortBy: "createdAt",
//     sortOrder: "desc",
//   });
//   const [showDisputeModal, setShowDisputeModal] = useState(false);
//   const [selectedContract, setSelectedContract] = useState(null);
//   const [disputeAction, setDisputeAction] = useState("");
//   const [resolution, setResolution] = useState("");

//   useEffect(() => {
//     fetchContracts();
//   }, [filters]);

//   const fetchContracts = async () => {
//     try {
//       setLoading(true);
//       const data = await adminService.getContracts(filters);
//       setContracts(data.contracts);
//       setPagination(data.pagination);
//     } catch (error) {
//       console.error("Error fetching contracts:", error);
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

//   const handleDisputeAction = (contract) => {
//     setSelectedContract(contract);
//     setShowDisputeModal(true);
//   };

//   const executeDisputeAction = async () => {
//     try {
//       await adminService.handleContractDispute(
//         selectedContract._id,
//         disputeAction,
//         resolution
//       );
//       await fetchContracts(); // Refresh the list
//       setShowDisputeModal(false);
//       setDisputeAction("");
//       setResolution("");
//     } catch (error) {
//       console.error("Error executing dispute action:", error);
//     }
//   };

//   const getStatusColor = (status) => {
//     switch (status) {
//       case "signed":
//         return "bg-green-100 text-green-800";
//       case "completed":
//         return "bg-blue-100 text-blue-800";
//       case "pending":
//         return "bg-yellow-100 text-yellow-800";
//       case "disputed":
//         return "bg-red-100 text-red-800";
//       case "cancelled":
//         return "bg-gray-100 text-gray-800";
//       default:
//         return "bg-gray-100 text-gray-800";
//     }
//   };

//   const getTemplateColor = (type) => {
//     switch (type) {
//       case "premium":
//         return "bg-purple-100 text-purple-800";
//       case "custom":
//         return "bg-indigo-100 text-indigo-800";
//       default:
//         return "bg-gray-100 text-gray-800";
//     }
//   };

//   const getStatusIcon = (status) => {
//     switch (status) {
//       case "signed":
//       case "completed":
//         return <CheckCircleIcon className="h-5 w-5 text-green-500" />;
//       case "disputed":
//         return <ExclamationTriangleIcon className="h-5 w-5 text-red-500" />;
//       case "cancelled":
//         return <XCircleIcon className="h-5 w-5 text-gray-500" />;
//       default:
//         return <ClockIcon className="h-5 w-5 text-yellow-500" />;
//     }
//   };

//   const formatDate = (dateString) => {
//     return new Date(dateString).toLocaleDateString("en-US", {
//       year: "numeric",
//       month: "short",
//       day: "numeric",
//     });
//   };

//   const formatCurrency = (amount) => {
//     return new Intl.NumberFormat("en-US", {
//       style: "currency",
//       currency: "USD",
//     }).format(amount);
//   };

//   const hasActiveDispute = (contract) => {
//     return (
//       contract.disputes && contract.disputes.some((d) => d.status === "open")
//     );
//   };

//   const getCompletedMilestones = (milestones) => {
//     if (!milestones) return 0;
//     return milestones.filter((m) => m.completed).length;
//   };

//   if (loading) {
//     return (
//       <div className="animate-pulse space-y-4">
//         <div className="h-10 bg-gray-200 rounded"></div>
//         {[...Array(5)].map((_, i) => (
//           <div key={i} className="h-32 bg-gray-200 rounded"></div>
//         ))}
//       </div>
//     );
//   }

//   return (
//     <div className="space-y-6">
//       {/* Header */}
//       <div className="flex items-center justify-between">
//         <div className="flex items-center space-x-2">
//           <DocumentTextIcon className="h-6 w-6 text-gray-900" />
//           <h2 className="text-xl font-semibold text-gray-900">
//             Contract Management
//           </h2>
//         </div>
//         <div className="text-sm text-gray-500">
//           Total: {pagination.totalContracts} contracts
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
//             <option value="signed">Signed</option>
//             <option value="completed">Completed</option>
//             <option value="disputed">Disputed</option>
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
//             <option value="status_asc">Status A-Z</option>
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

//       {/* Contracts List */}
//       <div className="bg-white shadow overflow-hidden sm:rounded-md">
//         <ul className="divide-y divide-gray-200">
//           {contracts.map((contract) => (
//             <li key={contract._id} className="px-6 py-4 hover:bg-gray-50">
//               <div className="flex items-start justify-between">
//                 <div className="flex-1 min-w-0">
//                   <div className="flex items-center space-x-3 mb-3">
//                     {getStatusIcon(contract.status)}
//                     <h3 className="text-lg font-medium text-gray-900">
//                       {contract.campaign?.title || "Deleted Campaign"}
//                     </h3>
//                     <span
//                       className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(
//                         contract.status
//                       )}`}
//                     >
//                       {contract.status}
//                     </span>
//                     <span
//                       className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getTemplateColor(
//                         contract.templateType
//                       )}`}
//                     >
//                       {contract.templateType}
//                     </span>
//                   </div>

//                   <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
//                     <div>
//                       <p className="text-sm font-medium text-gray-500">Brand</p>
//                       <p className="text-sm text-gray-900">
//                         {contract.brand?.name}
//                       </p>
//                       <p className="text-xs text-gray-500">
//                         {contract.brand?.email}
//                       </p>
//                     </div>

//                     <div>
//                       <p className="text-sm font-medium text-gray-500">
//                         Influencer
//                       </p>
//                       <p className="text-sm text-gray-900">
//                         {contract.influencer?.name}
//                       </p>
//                       <p className="text-xs text-gray-500">
//                         {contract.influencer?.email}
//                       </p>
//                     </div>

//                     <div>
//                       <p className="text-sm font-medium text-gray-500">
//                         Compensation
//                       </p>
//                       <p className="text-sm text-gray-900">
//                         {formatCurrency(
//                           contract.terms?.compensation?.amount || 0
//                         )}
//                       </p>
//                       <p className="text-xs text-gray-500">
//                         {contract.terms?.compensation?.paymentSchedule}
//                       </p>
//                     </div>

//                     <div>
//                       <p className="text-sm font-medium text-gray-500">
//                         Created
//                       </p>
//                       <p className="text-sm text-gray-900">
//                         {formatDate(contract.createdAt)}
//                       </p>
//                       {contract.terms?.timeline && (
//                         <p className="text-xs text-gray-500">
//                           Ends: {formatDate(contract.terms.timeline.endDate)}
//                         </p>
//                       )}
//                     </div>
//                   </div>

//                   {/* Timeline and Milestones */}
//                   {contract.terms?.timeline?.milestones &&
//                     contract.terms.timeline.milestones.length > 0 && (
//                       <div className="mb-3">
//                         <div className="flex items-center justify-between mb-2">
//                           <p className="text-sm font-medium text-gray-500">
//                             Milestones Progress
//                           </p>
//                           <span className="text-xs text-gray-500">
//                             {getCompletedMilestones(
//                               contract.terms.timeline.milestones
//                             )}
//                             /{contract.terms.timeline.milestones.length}{" "}
//                             completed
//                           </span>
//                         </div>
//                         <div className="w-full bg-gray-200 rounded-full h-2">
//                           <div
//                             className="bg-blue-600 h-2 rounded-full"
//                             style={{
//                               width: `${
//                                 (getCompletedMilestones(
//                                   contract.terms.timeline.milestones
//                                 ) /
//                                   contract.terms.timeline.milestones.length) *
//                                 100
//                               }%`,
//                             }}
//                           ></div>
//                         </div>
//                       </div>
//                     )}

//                   {/* Signatures */}
//                   <div className="mb-3">
//                     <p className="text-sm font-medium text-gray-500 mb-2">
//                       Signatures
//                     </p>
//                     <div className="flex space-x-4">
//                       <div className="flex items-center space-x-2">
//                         {contract.signatures?.brand?.signed ? (
//                           <CheckCircleIcon className="h-4 w-4 text-green-500" />
//                         ) : (
//                           <ClockIcon className="h-4 w-4 text-yellow-500" />
//                         )}
//                         <span className="text-sm text-gray-600">
//                           Brand:{" "}
//                           {contract.signatures?.brand?.signed
//                             ? "Signed"
//                             : "Pending"}
//                         </span>
//                       </div>
//                       <div className="flex items-center space-x-2">
//                         {contract.signatures?.influencer?.signed ? (
//                           <CheckCircleIcon className="h-4 w-4 text-green-500" />
//                         ) : (
//                           <ClockIcon className="h-4 w-4 text-yellow-500" />
//                         )}
//                         <span className="text-sm text-gray-600">
//                           Influencer:{" "}
//                           {contract.signatures?.influencer?.signed
//                             ? "Signed"
//                             : "Pending"}
//                         </span>
//                       </div>
//                     </div>
//                   </div>

//                   {/* Deliverables */}
//                   {contract.terms?.deliverables &&
//                     contract.terms.deliverables.length > 0 && (
//                       <div className="mb-3">
//                         <p className="text-sm font-medium text-gray-500 mb-1">
//                           Deliverables
//                         </p>
//                         <ul className="text-sm text-gray-600 space-y-1">
//                           {contract.terms.deliverables
//                             .slice(0, 3)
//                             .map((deliverable, index) => (
//                               <li key={index} className="flex items-start">
//                                 <span className="inline-block w-2 h-2 bg-gray-400 rounded-full mr-2 mt-2 flex-shrink-0"></span>
//                                 {deliverable}
//                               </li>
//                             ))}
//                           {contract.terms.deliverables.length > 3 && (
//                             <li className="text-xs text-gray-500">
//                               +{contract.terms.deliverables.length - 3} more
//                               deliverables
//                             </li>
//                           )}
//                         </ul>
//                       </div>
//                     )}

//                   {/* Disputes */}
//                   {contract.disputes && contract.disputes.length > 0 && (
//                     <div className="mt-3 space-y-2">
//                       {contract.disputes.map((dispute, index) => (
//                         <div
//                           key={index}
//                           className={`p-3 rounded-md ${
//                             dispute.status === "open"
//                               ? "bg-red-50 border border-red-200"
//                               : "bg-gray-50 border border-gray-200"
//                           }`}
//                         >
//                           <div className="flex items-start justify-between">
//                             <div className="flex-1">
//                               <p className="text-sm font-medium text-gray-900">
//                                 Dispute #{index + 1}
//                                 <span
//                                   className={`ml-2 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
//                                     dispute.status === "open"
//                                       ? "bg-red-100 text-red-800"
//                                       : dispute.status === "resolved"
//                                       ? "bg-green-100 text-green-800"
//                                       : "bg-gray-100 text-gray-800"
//                                   }`}
//                                 >
//                                   {dispute.status}
//                                 </span>
//                               </p>
//                               <p className="text-sm text-gray-600 mt-1">
//                                 {dispute.description}
//                               </p>
//                               {dispute.resolution && (
//                                 <p className="text-sm text-green-700 mt-2">
//                                   <strong>Resolution:</strong>{" "}
//                                   {dispute.resolution}
//                                 </p>
//                               )}
//                               <p className="text-xs text-gray-500 mt-1">
//                                 Raised on {formatDate(dispute.raisedAt)}
//                                 {dispute.resolvedAt &&
//                                   ` • Resolved on ${formatDate(
//                                     dispute.resolvedAt
//                                   )}`}
//                               </p>
//                             </div>
//                           </div>
//                         </div>
//                       ))}
//                     </div>
//                   )}

//                   {/* Admin Notes */}
//                   {contract.adminNotes && (
//                     <div className="mt-3 p-2 bg-blue-50 rounded-md">
//                       <p className="text-sm text-blue-800">
//                         <strong>Admin Notes:</strong> {contract.adminNotes}
//                       </p>
//                     </div>
//                   )}
//                 </div>

//                 <div className="flex flex-col items-end space-y-2 ml-4">
//                   {hasActiveDispute(contract) && (
//                     <button
//                       onClick={() => handleDisputeAction(contract)}
//                       className="inline-flex items-center px-3 py-1 border border-red-300 text-sm leading-4 font-medium rounded-md text-red-700 bg-red-50 hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
//                     >
//                       <ExclamationTriangleIcon className="h-4 w-4 mr-1" />
//                       Resolve Dispute
//                     </button>
//                   )}

//                   <button className="inline-flex items-center px-3 py-1 border border-gray-300 text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
//                     <EyeIcon className="h-4 w-4 mr-1" />
//                     View Details
//                   </button>
//                 </div>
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
//                     pagination.totalContracts
//                   )}
//                 </span>{" "}
//                 of{" "}
//                 <span className="font-medium">{pagination.totalContracts}</span>{" "}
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

//       {/* Dispute Resolution Modal */}
//       {showDisputeModal && (
//         <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
//           <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
//             <div className="mt-3">
//               <h3 className="text-lg font-medium text-gray-900 mb-4">
//                 Resolve Contract Dispute
//               </h3>

//               <div className="mb-4">
//                 <p className="text-sm text-gray-500">
//                   Contract: <strong>{selectedContract?.campaign?.title}</strong>
//                 </p>
//                 {selectedContract?.disputes && (
//                   <div className="mt-2 p-2 bg-gray-50 rounded">
//                     <p className="text-sm text-gray-700">
//                       <strong>Dispute:</strong>{" "}
//                       {
//                         selectedContract.disputes.find(
//                           (d) => d.status === "open"
//                         )?.description
//                       }
//                     </p>
//                   </div>
//                 )}
//               </div>

//               <div className="mb-4">
//                 <label className="block text-sm font-medium text-gray-700 mb-2">
//                   Action
//                 </label>
//                 <select
//                   className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
//                   value={disputeAction}
//                   onChange={(e) => setDisputeAction(e.target.value)}
//                 >
//                   <option value="">Select action...</option>
//                   <option value="resolve">Resolve in favor of brand</option>
//                   <option value="resolve_influencer">
//                     Resolve in favor of influencer
//                   </option>
//                   <option value="cancel_contract">Cancel contract</option>
//                   <option value="mediate">Require mediation</option>
//                 </select>
//               </div>

//               <div className="mb-4">
//                 <label className="block text-sm font-medium text-gray-700 mb-2">
//                   Resolution Details
//                 </label>
//                 <textarea
//                   className="w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500"
//                   rows={4}
//                   value={resolution}
//                   onChange={(e) => setResolution(e.target.value)}
//                   placeholder="Provide detailed resolution and reasoning..."
//                 />
//               </div>

//               <div className="flex justify-end space-x-3">
//                 <button
//                   onClick={() => setShowDisputeModal(false)}
//                   className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
//                 >
//                   Cancel
//                 </button>
//                 <button
//                   onClick={executeDisputeAction}
//                   disabled={!disputeAction || !resolution}
//                   className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
//                 >
//                   Resolve Dispute
//                 </button>
//               </div>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// };

// export default ContractManager;



import React, { useState, useEffect } from "react";
import {
  DocumentTextIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  EyeIcon,
  DocumentArrowDownIcon,
} from "@heroicons/react/24/outline";
import adminService from "../../services/adminService";
import { formatINR } from "../../utils/currency";
import { apiAssetUrl } from "../../utils/apiAssetUrl";

function contractPdfHref(contract) {
  const docs = contract?.documents;
  if (!Array.isArray(docs) || !docs.length) return null;
  const last = docs[docs.length - 1];
  return last?.url ? apiAssetUrl(last.url) : null;
}

const ContractManager = () => {
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({});
  const [filters, setFilters] = useState({
    page: 1,
    limit: 10,
    status: "all",
    sortBy: "createdAt",
    sortOrder: "desc",
  });
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [selectedContract, setSelectedContract] = useState(null);
  const [disputeAction, setDisputeAction] = useState("");
  const [resolution, setResolution] = useState("");
  const [viewContract, setViewContract] = useState(null);

  useEffect(() => {
    fetchContracts();
  }, [filters]);

  const fetchContracts = async () => {
    try {
      setLoading(true);
      const data = await adminService.getContracts(filters);
      setContracts(data.contracts);
      setPagination(data.pagination);
    } catch (error) {
      console.error("Error fetching contracts:", error);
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

  const handleDisputeAction = (contract) => {
    setSelectedContract(contract);
    setShowDisputeModal(true);
  };

  const executeDisputeAction = async () => {
    try {
      await adminService.handleContractDispute(
        selectedContract._id,
        disputeAction,
        resolution,
      );
      await fetchContracts(); // Refresh the list
      setShowDisputeModal(false);
      setDisputeAction("");
      setResolution("");
    } catch (error) {
      console.error("Error executing dispute action:", error);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "signed":
        return "bg-green-100 text-green-800";
      case "completed":
        return "bg-blue-100 text-blue-800";
      case "pending":
        return "bg-yellow-100 text-yellow-800";
      case "disputed":
        return "bg-red-100 text-red-800";
      case "cancelled":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getTemplateColor = (type) => {
    switch (type) {
      case "premium":
        return "bg-purple-100 text-purple-800";
      case "custom":
        return "bg-indigo-100 text-indigo-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case "signed":
      case "completed":
        return (
          <CheckCircleIcon
            style={{ width: "20px", height: "20px", color: "#22C55E" }}
          />
        );
      case "disputed":
        return (
          <ExclamationTriangleIcon
            style={{ width: "20px", height: "20px", color: "#EF4444" }}
          />
        );
      case "cancelled":
        return (
          <XCircleIcon
            style={{ width: "20px", height: "20px", color: "#6B7280" }}
          />
        );
      default:
        return (
          <ClockIcon
            style={{ width: "20px", height: "20px", color: "#F59E0B" }}
          />
        );
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "—";
    const d = new Date(dateString);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const formatCurrency = (amount) => formatINR(amount);

  const hasActiveDispute = (contract) => {
    return (
      contract.disputes && contract.disputes.some((d) => d.status === "open")
    );
  };

  const getCompletedMilestones = (milestones) => {
    if (!milestones) return 0;
    return milestones.filter((m) => m.completed).length;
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
              height: "128px",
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
      {/* Header */}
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
            <DocumentTextIcon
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
              Contract Management
            </h2>
          </div>
          <div
            style={{
              fontSize: "13px",
              color: "#6B7280",
            }}
          >
            Total: {pagination.totalContracts || contracts.length} contracts
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div
            style={{
              flex: "1 1 160px",
              minWidth: "150px",
              padding: "10px 12px",
              borderRadius: "10px",
              backgroundColor: "#F3F4F6",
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
              Active Contracts
            </span>
            <span
              style={{
                fontSize: "18px",
                fontWeight: 600,
                color: "#111827",
              }}
            >
              {contracts.filter((c) => c.status === "signed").length}
            </span>
          </div>
          <div
            style={{
              flex: "1 1 160px",
              minWidth: "150px",
              padding: "10px 12px",
              borderRadius: "10px",
              backgroundColor: "#ECFDF3",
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
              Completed
            </span>
            <span
              style={{
                fontSize: "18px",
                fontWeight: 600,
                color: "#166534",
              }}
            >
              {contracts.filter((c) => c.status === "completed").length}
            </span>
          </div>
          <div
            style={{
              flex: "1 1 160px",
              minWidth: "150px",
              padding: "10px 12px",
              borderRadius: "10px",
              backgroundColor: "#FEF2F2",
              display: "flex",
              flexDirection: "column",
              gap: "4px",
            }}
          >
            <span
              style={{
                fontSize: "12px",
                color: "#B91C1C",
              }}
            >
              Disputed
            </span>
            <span
              style={{
                fontSize: "18px",
                fontWeight: 600,
                color: "#B91C1C",
              }}
            >
              {contracts.filter((c) => c.status === "disputed").length}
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
            <option value="signed">Signed</option>
            <option value="completed">Completed</option>
            <option value="disputed">Disputed</option>
            <option value="cancelled">Cancelled</option>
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
            <option value="status_asc">Status A-Z</option>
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

      {/* Contracts List */}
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
          {contracts.map((contract) => {
            const pdfHref = contractPdfHref(contract);
            return (
            <li
              key={contract._id}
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
                    marginBottom: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  {getStatusIcon(contract.status)}
                  <h3
                    style={{
                      fontSize: "16px",
                      fontWeight: 600,
                      color: "#111827",
                      margin: 0,
                    }}
                  >
                    {contract.campaign?.title || "Deleted Campaign"}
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
                        contract.status === "signed"
                          ? "#DCFCE7"
                          : contract.status === "completed"
                            ? "#DBEAFE"
                            : contract.status === "pending"
                              ? "#FEF3C7"
                              : contract.status === "disputed"
                                ? "#FEE2E2"
                                : "#E5E7EB",
                      color:
                        contract.status === "signed"
                          ? "#166534"
                          : contract.status === "completed"
                            ? "#1D4ED8"
                            : contract.status === "pending"
                              ? "#92400E"
                              : contract.status === "disputed"
                                ? "#B91C1C"
                                : "#4B5563",
                      textTransform: "capitalize",
                    }}
                  >
                    {contract.status}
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
                        contract.templateType === "premium"
                          ? "#F3E8FF"
                          : contract.templateType === "custom"
                            ? "#E0E7FF"
                            : "#F3F4F6",
                      color:
                        contract.templateType === "premium"
                          ? "#6B21A8"
                          : contract.templateType === "custom"
                            ? "#3730A3"
                            : "#4B5563",
                      textTransform: "capitalize",
                    }}
                  >
                    {contract.templateType}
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
                      Brand
                    </p>
                    <p
                      style={{
                        fontSize: "14px",
                        color: "#111827",
                        margin: 0,
                      }}
                    >
                      {contract.brand?.name}
                    </p>
                    <p
                      style={{
                        fontSize: "12px",
                        color: "#6B7280",
                        margin: 0,
                      }}
                    >
                      {contract.brand?.email}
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
                      Influencer
                    </p>
                    <p
                      style={{
                        fontSize: "14px",
                        color: "#111827",
                        margin: 0,
                      }}
                    >
                      {contract.influencer?.name}
                    </p>
                    <p
                      style={{
                        fontSize: "12px",
                        color: "#6B7280",
                        margin: 0,
                      }}
                    >
                      {contract.influencer?.email}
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
                      Compensation
                    </p>
                    <p
                      style={{
                        fontSize: "14px",
                        color: "#111827",
                        margin: 0,
                      }}
                    >
                      {formatCurrency(
                        contract.terms?.compensation?.amount || 0,
                      )}
                    </p>
                    <p
                      style={{
                        fontSize: "12px",
                        color: "#6B7280",
                        margin: 0,
                      }}
                    >
                      {contract.terms?.compensation?.paymentSchedule}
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
                      Created
                    </p>
                    <p
                      style={{
                        fontSize: "14px",
                        color: "#111827",
                        margin: 0,
                      }}
                    >
                      {formatDate(contract.createdAt)}
                    </p>
                  </div>
                </div>

                {/* Timeline and Milestones */}
                {contract.terms?.timeline?.milestones &&
                  contract.terms.timeline.milestones.length > 0 && (
                    <div
                      style={{
                        marginBottom: "12px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginBottom: "6px",
                        }}
                      >
                        <p
                          style={{
                            fontSize: "13px",
                            fontWeight: 500,
                            color: "#6B7280",
                            margin: 0,
                          }}
                        >
                          Milestones Progress
                        </p>
                        <span
                          style={{
                            fontSize: "12px",
                            color: "#6B7280",
                          }}
                        >
                          {getCompletedMilestones(
                            contract.terms.timeline.milestones,
                          )}
                          /{contract.terms.timeline.milestones.length} completed
                        </span>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          backgroundColor: "#E5E7EB",
                          borderRadius: "9999px",
                          height: "8px",
                        }}
                      >
                        <div
                          style={{
                            backgroundColor: "#2563EB",
                            height: "8px",
                            borderRadius: "9999px",
                            width: `${(getCompletedMilestones(
                              contract.terms.timeline.milestones,
                            ) /
                              contract.terms.timeline.milestones.length) *
                              100
                              }%`,
                          }}
                        ></div>
                      </div>
                    </div>
                  )}

                {/* Signatures */}
                <div
                  style={{
                    marginBottom: "12px",
                  }}
                >
                  <p
                    style={{
                      fontSize: "13px",
                      fontWeight: 500,
                      color: "#6B7280",
                      margin: 0,
                      marginBottom: "6px",
                    }}
                  >
                    Signatures
                  </p>
                  <div
                    style={{
                      display: "flex",
                      gap: "16px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      {contract.signatures?.brand?.signed ? (
                        <CheckCircleIcon
                          style={{
                            width: "16px",
                            height: "16px",
                            color: "#22C55E",
                          }}
                        />
                      ) : (
                        <ClockIcon
                          style={{
                            width: "16px",
                            height: "16px",
                            color: "#F59E0B",
                          }}
                        />
                      )}
                      <span
                        style={{
                          fontSize: "14px",
                          color: "#4B5563",
                        }}
                      >
                        Brand:{" "}
                        {contract.signatures?.brand?.signed
                          ? "Signed"
                          : "Pending"}
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      {contract.signatures?.influencer?.signed ? (
                        <CheckCircleIcon
                          style={{
                            width: "16px",
                            height: "16px",
                            color: "#22C55E",
                          }}
                        />
                      ) : (
                        <ClockIcon
                          style={{
                            width: "16px",
                            height: "16px",
                            color: "#F59E0B",
                          }}
                        />
                      )}
                      <span
                        style={{
                          fontSize: "14px",
                          color: "#4B5563",
                        }}
                      >
                        Influencer:{" "}
                        {contract.signatures?.influencer?.signed
                          ? "Signed"
                          : "Pending"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Deliverables */}
                {contract.terms?.deliverables &&
                  contract.terms.deliverables.length > 0 && (
                    <div
                      style={{
                        marginBottom: "12px",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "13px",
                          fontWeight: 500,
                          color: "#6B7280",
                          margin: 0,
                          marginBottom: "4px",
                        }}
                      >
                        Deliverables
                      </p>
                      <ul
                        style={{
                          fontSize: "14px",
                          color: "#4B5563",
                          margin: 0,
                          padding: 0,
                          listStyle: "none",
                          display: "flex",
                          flexDirection: "column",
                          gap: "4px",
                        }}
                      >
                        {contract.terms.deliverables
                          .slice(0, 3)
                          .map((deliverable, index) => (
                            <li
                              key={index}
                              style={{
                                display: "flex",
                                alignItems: "flex-start",
                              }}
                            >
                              <span
                                style={{
                                  display: "inline-block",
                                  width: "6px",
                                  height: "6px",
                                  backgroundColor: "#9CA3AF",
                                  borderRadius: "9999px",
                                  marginRight: "8px",
                                  marginTop: "6px",
                                  flexShrink: 0,
                                }}
                              ></span>
                              {deliverable}
                            </li>
                          ))}
                        {contract.terms.deliverables.length > 3 && (
                          <li
                            style={{
                              fontSize: "12px",
                              color: "#6B7280",
                            }}
                          >
                            +{contract.terms.deliverables.length - 3} more
                            deliverables
                          </li>
                        )}
                      </ul>
                    </div>
                  )}

                {/* Disputes */}
                {contract.disputes && contract.disputes.length > 0 && (
                  <div
                    style={{
                      marginTop: "12px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    {contract.disputes.map((dispute, index) => (
                      <div
                        key={index}
                        style={{
                          padding: "12px",
                          borderRadius: "8px",
                          backgroundColor:
                            dispute.status === "open" ? "#FEF2F2" : "#F9FAFB",
                          border:
                            dispute.status === "open"
                              ? "1px solid #FECACA"
                              : "1px solid #E5E7EB",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            justifyContent: "space-between",
                          }}
                        >
                          <div
                            style={{
                              flex: 1,
                            }}
                          >
                            <p
                              style={{
                                fontSize: "14px",
                                fontWeight: 500,
                                color: "#111827",
                                margin: 0,
                              }}
                            >
                              Dispute #{index + 1}
                              <span
                                style={{
                                  marginLeft: "8px",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  padding: "2px 8px",
                                  borderRadius: "9999px",
                                  fontSize: "11px",
                                  fontWeight: 500,
                                  backgroundColor:
                                    dispute.status === "open"
                                      ? "#FEE2E2"
                                      : dispute.status === "resolved"
                                        ? "#DCFCE7"
                                        : "#F3F4F6",
                                  color:
                                    dispute.status === "open"
                                      ? "#B91C1C"
                                      : dispute.status === "resolved"
                                        ? "#166534"
                                        : "#4B5563",
                                  textTransform: "capitalize",
                                }}
                              >
                                {dispute.status}
                              </span>
                            </p>
                            <p
                              style={{
                                fontSize: "14px",
                                color: "#4B5563",
                                margin: 0,
                                marginTop: "4px",
                              }}
                            >
                              {dispute.description}
                            </p>
                            {dispute.resolution && (
                              <p
                                style={{
                                  fontSize: "14px",
                                  color: "#15803D",
                                  margin: 0,
                                  marginTop: "6px",
                                }}
                              >
                                <strong>Resolution:</strong>{" "}
                                {dispute.resolution}
                              </p>
                            )}
                            <p
                              style={{
                                fontSize: "12px",
                                color: "#6B7280",
                                margin: 0,
                                marginTop: "4px",
                              }}
                            >
                              Raised on {formatDate(dispute.raisedAt)}
                              {dispute.resolvedAt &&
                                ` • Resolved on ${formatDate(
                                  dispute.resolvedAt,
                                )}`}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Admin Notes */}
                {contract.adminNotes && (
                  <div
                    style={{
                      marginTop: "12px",
                      padding: "8px 10px",
                      backgroundColor: "#EFF6FF",
                      borderRadius: "8px",
                    }}
                  >
                    <p
                      style={{
                        fontSize: "14px",
                        color: "#1D4ED8",
                        margin: 0,
                      }}
                    >
                      <strong>Admin Notes:</strong> {contract.adminNotes}
                    </p>
                  </div>
                )}
              </div>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-end",
                  gap: "8px",
                  marginLeft: "16px",
                }}
              >
                {hasActiveDispute(contract) && (
                  <button
                    onClick={() => handleDisputeAction(contract)}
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
                      cursor: "pointer",
                    }}
                  >
                    <ExclamationTriangleIcon
                      style={{
                        width: "16px",
                        height: "16px",
                        marginRight: "4px",
                      }}
                    />
                    Resolve Dispute
                  </button>
                )}

                {pdfHref && (
                  <a
                    href={pdfHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      padding: "6px 10px",
                      borderRadius: "8px",
                      border: "1px solid #93C5FD",
                      backgroundColor: "#EFF6FF",
                      color: "#1D4ED8",
                      fontSize: "13px",
                      fontWeight: 500,
                      display: "inline-flex",
                      alignItems: "center",
                      cursor: "pointer",
                      textDecoration: "none",
                    }}
                  >
                    <DocumentArrowDownIcon
                      style={{
                        width: "16px",
                        height: "16px",
                        marginRight: "4px",
                      }}
                    />
                    View PDF
                  </a>
                )}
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
                    pagination.totalContracts,
                  )}
                </span>{" "}
                of{" "}
                <span
                  style={{
                    fontWeight: 500,
                  }}
                >
                  {pagination.totalContracts}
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

      {/* Contract Details Modal */}
      {viewContract && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "20px",
          }}
          onClick={() => setViewContract(null)}
        >
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: "12px",
              width: "100%",
              maxWidth: "600px",
              maxHeight: "85vh",
              overflowY: "auto",
              boxShadow: "0 20px 40px rgba(0,0,0,0.2)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: "20px 24px", borderBottom: "1px solid #E5E7EB", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h3 style={{ margin: 0, fontSize: "18px", fontWeight: 700, color: "#111827" }}>Contract Details</h3>
              <button onClick={() => setViewContract(null)} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "22px", color: "#6B7280", lineHeight: 1 }}>×</button>
            </div>
            <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <span style={{ padding: "3px 10px", borderRadius: "9999px", fontSize: "12px", fontWeight: 600, backgroundColor: viewContract.status === "signed" || viewContract.status === "completed" ? "#DCFCE7" : viewContract.status === "disputed" ? "#FEE2E2" : "#FEF3C7", color: viewContract.status === "signed" || viewContract.status === "completed" ? "#166534" : viewContract.status === "disputed" ? "#B91C1C" : "#92400E", textTransform: "capitalize" }}>
                  {viewContract.status}
                </span>
                {viewContract.templateType && (
                  <span style={{ padding: "3px 10px", borderRadius: "9999px", fontSize: "12px", fontWeight: 600, backgroundColor: "#EDE9FE", color: "#5B21B6" }}>{viewContract.templateType}</span>
                )}
              </div>
              {viewContract.campaignId?.title && (
                <div>
                  <p style={{ margin: 0, fontSize: "12px", color: "#6B7280", fontWeight: 500 }}>Campaign</p>
                  <p style={{ margin: "2px 0 0", fontSize: "15px", fontWeight: 600, color: "#111827" }}>{viewContract.campaignId.title}</p>
                </div>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div style={{ padding: "12px", backgroundColor: "#F9FAFB", borderRadius: "8px" }}>
                  <p style={{ margin: 0, fontSize: "11px", color: "#6B7280", fontWeight: 600, textTransform: "uppercase" }}>Brand</p>
                  <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: 600, color: "#111827" }}>{viewContract.brandId?.name || "—"}</p>
                  <p style={{ margin: "2px 0 0", fontSize: "13px", color: "#6B7280" }}>{viewContract.brandId?.email || ""}</p>
                  {viewContract.brandSignature && <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#059669" }}>✓ Signed: {viewContract.brandSignature}</p>}
                </div>
                <div style={{ padding: "12px", backgroundColor: "#F9FAFB", borderRadius: "8px" }}>
                  <p style={{ margin: 0, fontSize: "11px", color: "#6B7280", fontWeight: 600, textTransform: "uppercase" }}>Influencer</p>
                  <p style={{ margin: "4px 0 0", fontSize: "14px", fontWeight: 600, color: "#111827" }}>{viewContract.influencerId?.name || "—"}</p>
                  <p style={{ margin: "2px 0 0", fontSize: "13px", color: "#6B7280" }}>{viewContract.influencerId?.email || ""}</p>
                  {viewContract.influencerSignature && <p style={{ margin: "4px 0 0", fontSize: "12px", color: "#059669" }}>✓ Signed: {viewContract.influencerSignature}</p>}
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                {viewContract.createdAt && (
                  <div>
                    <p style={{ margin: 0, fontSize: "12px", color: "#6B7280" }}>Created</p>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "#111827" }}>{formatDate(viewContract.createdAt)}</p>
                  </div>
                )}
                {viewContract.signedAt && (
                  <div>
                    <p style={{ margin: 0, fontSize: "12px", color: "#6B7280" }}>Signed</p>
                    <p style={{ margin: "2px 0 0", fontSize: "14px", color: "#111827" }}>{formatDate(viewContract.signedAt)}</p>
                  </div>
                )}
              </div>
              {viewContract.milestones?.length > 0 && (
                <div>
                  <p style={{ margin: "0 0 8px", fontSize: "13px", fontWeight: 600, color: "#374151" }}>Milestones ({getCompletedMilestones(viewContract.milestones)}/{viewContract.milestones.length} done)</p>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {viewContract.milestones.map((m, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: "8px", padding: "8px 10px", backgroundColor: m.completed ? "#F0FDF4" : "#F9FAFB", borderRadius: "6px", border: `1px solid ${m.completed ? "#BBF7D0" : "#E5E7EB"}` }}>
                        <span>{m.completed ? "✅" : "⏳"}</span>
                        <div style={{ flex: 1 }}>
                          <p style={{ margin: 0, fontSize: "13px", fontWeight: 500, color: "#111827" }}>{m.description}</p>
                          {m.dueDate && <p style={{ margin: 0, fontSize: "12px", color: "#6B7280" }}>Due: {formatDate(m.dueDate)}</p>}
                        </div>
                        {m.amount && <span style={{ fontSize: "13px", fontWeight: 600, color: "#374151" }}>₹{m.amount.toLocaleString()}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {viewContract.disputes?.length > 0 && (
                <div>
                  <p style={{ margin: "0 0 8px", fontSize: "13px", fontWeight: 600, color: "#374151" }}>Disputes</p>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {viewContract.disputes.map((d, i) => (
                      <div key={i} style={{ padding: "10px 12px", backgroundColor: d.status === "open" ? "#FFF7ED" : "#F9FAFB", borderRadius: "8px", border: `1px solid ${d.status === "open" ? "#FED7AA" : "#E5E7EB"}` }}>
                        <p style={{ margin: 0, fontSize: "13px", fontWeight: 600, color: d.status === "open" ? "#B45309" : "#374151" }}>#{i + 1} — {d.status}</p>
                        <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#4B5563" }}>{d.description}</p>
                        {d.resolution && <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#059669" }}>Resolution: {d.resolution}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {viewContract.adminNotes && (
                <div style={{ padding: "12px", backgroundColor: "#EFF6FF", borderRadius: "8px", border: "1px solid #BFDBFE" }}>
                  <p style={{ margin: 0, fontSize: "13px", fontWeight: 600, color: "#1D4ED8" }}>Admin Notes</p>
                  <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#1D4ED8" }}>{viewContract.adminNotes}</p>
                </div>
              )}
            </div>
            <div style={{ padding: "16px 24px", borderTop: "1px solid #E5E7EB", display: "flex", justifyContent: "flex-end" }}>
              <button onClick={() => setViewContract(null)} style={{ padding: "8px 18px", borderRadius: "8px", border: "1px solid #D1D5DB", backgroundColor: "#F9FAFB", color: "#374151", fontSize: "14px", fontWeight: 500, cursor: "pointer" }}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Dispute Resolution Modal */}
      {showDisputeModal && (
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
                Resolve Contract Dispute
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
                  Contract: <strong>{selectedContract?.campaign?.title}</strong>
                </p>
                {selectedContract?.disputes && (
                  <div
                    style={{
                      marginTop: "8px",
                      padding: "8px 10px",
                      backgroundColor: "#F9FAFB",
                      borderRadius: "8px",
                    }}
                  >
                    <p
                      style={{
                        fontSize: "14px",
                        color: "#374151",
                        margin: 0,
                      }}
                    >
                      <strong>Dispute:</strong>{" "}
                      {
                        selectedContract.disputes.find(
                          (d) => d.status === "open",
                        )?.description
                      }
                    </p>
                  </div>
                )}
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
                  Action
                </label>
                <select
                  style={{
                    width: "100%",
                    borderRadius: "8px",
                    border: "1px solid #D1D5DB",
                    padding: "8px 10px",
                    fontSize: "14px",
                    backgroundColor: "#FFFFFF",
                    outline: "none",
                  }}
                  value={disputeAction}
                  onChange={(e) => setDisputeAction(e.target.value)}
                >
                  <option value="">Select action...</option>
                  <option value="resolve">Resolve in favor of brand</option>
                  <option value="resolve_influencer">
                    Resolve in favor of influencer
                  </option>
                  <option value="cancel_contract">Cancel contract</option>
                  <option value="mediate">Require mediation</option>
                </select>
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
                  Resolution Details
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
                  rows={4}
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                  placeholder="Provide detailed resolution and reasoning..."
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
                  onClick={() => setShowDisputeModal(false)}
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
                  onClick={executeDisputeAction}
                  disabled={!disputeAction || !resolution}
                  style={{
                    padding: "8px 12px",
                    fontSize: "14px",
                    fontWeight: 500,
                    color: "#FFFFFF",
                    backgroundColor: "#2563EB",
                    border: "1px solid transparent",
                    borderRadius: "8px",
                    cursor:
                      !disputeAction || !resolution ? "not-allowed" : "pointer",
                    opacity: !disputeAction || !resolution ? 0.6 : 1,
                  }}
                >
                  Resolve Dispute
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContractManager;