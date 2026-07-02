import React, { useState, useEffect } from "react";
import {
  UsersIcon,
  ChartBarIcon,
  MegaphoneIcon,
  CreditCardIcon,
  DocumentTextIcon,
  DocumentMagnifyingGlassIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";

// Import Admin Components
import UserTable from "../components/admin/UserTable";
import AnalyticsCards from "../components/admin/AnalyticsCards";
import CampaignOverview from "../components/admin/CampaignOverview";
import PaymentsTable from "../components/admin/PaymentsTable";
import AdminReceiptPaymentsTable from "../components/admin/AdminReceiptPaymentsTable";
import ReceiptVerificationTable from "../components/admin/ReceiptVerificationTable";
import PaymentIssuesTable from "../components/admin/PaymentIssuesTable";
import ContractManager from "../components/admin/ContractManager";

import adminService from "../services/adminService";
import "./AdminDashboard.css";

const AdminDashboard = () => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [loading, setLoading] = useState(true);

  const tabs = [
    { name: "Analytics", icon: ChartBarIcon, component: AnalyticsCards },
    { name: "Users", icon: UsersIcon, component: UserTable },
    { name: "Campaigns", icon: MegaphoneIcon, component: CampaignOverview },
    { name: "Payments", icon: CreditCardIcon, component: AdminReceiptPaymentsTable },
    {
      name: "Receipt verification",
      icon: DocumentMagnifyingGlassIcon,
      component: ReceiptVerificationTable,
    },
    {
      name: "Payment issues",
      icon: ExclamationTriangleIcon,
      component: PaymentIssuesTable,
    },
    { name: "Contracts", icon: DocumentTextIcon, component: ContractManager },
  ];

  useEffect(() => {
    fetchAnalyticsData();
  }, []);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") fetchAnalyticsData();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const fetchAnalyticsData = async () => {
    try {
      setLoading(true);
      const data = await adminService.getAnalyticsData();
      setAnalyticsData(data);
    } catch (error) {
      console.error("Error fetching analytics:", error);
      setAnalyticsData(null);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !analyticsData) {
    return (
      <div className="admin-loading">
        <div className="admin-loading-spinner"></div>
      </div>
    );
  }

  const ActiveComponent = tabs[selectedIndex].component;

  return (
    <div className="admin-dashboard" style={{ paddingTop: "60px", minHeight: "100vh" }}>
      {/* Header */}
      <div className="admin-header">
        <div className="admin-header-content">
          <h1 className="admin-title">Admin Dashboard</h1>
          <p className="admin-subtitle">
            Manage users, campaigns, payments, and platform integrity
          </p>
        </div>
      </div>

      {/* Dashboard Content */}
      <div className="admin-content">
        {/* Tab Navigation */}
        <div className="admin-tabs">
          {tabs.map((tab, index) => (
            <button
              key={tab.name}
              className={`admin-tab ${selectedIndex === index ? "active" : ""}`}
              onClick={() => setSelectedIndex(index)}
            >
              <tab.icon className="admin-tab-icon" />
              <span>{tab.name}</span>
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="admin-tab-panel admin-fade-in">
          <ActiveComponent
            analyticsData={analyticsData}
            refreshAnalytics={fetchAnalyticsData}
            onRefresh={fetchAnalyticsData}
          />
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
