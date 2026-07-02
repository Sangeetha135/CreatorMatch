import React from "react";
import {
  UsersIcon,
  BuildingOfficeIcon,
  UserGroupIcon,
  MegaphoneIcon,
  CheckCircleIcon,
  ClockIcon,
  FlagIcon,
  CreditCardIcon,
  CurrencyDollarIcon,
} from "@heroicons/react/24/outline";
import { formatINR } from "../../utils/currency";

const AnalyticsCards = ({ analyticsData }) => {
  if (!analyticsData) {
    return (
      <div className="admin-cards-grid">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="admin-stat-card">
            <div className="admin-stat-header">
              <div
                className="admin-stat-icon"
                style={{ background: "#f0f0f0" }}
              >
                <div
                  style={{
                    width: "24px",
                    height: "24px",
                    background: "#ddd",
                    borderRadius: "4px",
                  }}
                ></div>
              </div>
            </div>
            <div
              style={{
                height: "20px",
                background: "#f0f0f0",
                borderRadius: "4px",
                marginBottom: "8px",
              }}
            ></div>
            <div
              style={{
                height: "16px",
                background: "#f0f0f0",
                borderRadius: "4px",
                width: "60%",
              }}
            ></div>
          </div>
        ))}
      </div>
    );
  }

  const overview = analyticsData?.overview || {};
  const charts = analyticsData?.charts || {};
  const userGrowth = Array.isArray(charts.userGrowth) ? charts.userGrowth : [];
  const maxGrowthUsers = userGrowth.length
    ? Math.max(...userGrowth.map((m) => Number(m.users) || 0), 1)
    : 1;
  /** Pixel height for bars — % heights do not work inside flex columns without a fixed track */
  const USER_GROWTH_CHART_PX = 200;
  const topCampaigns = analyticsData?.topCampaigns || [];
  const recentActivity = analyticsData?.recentActivity || {};

  const statCards = [
    {
      title: "Total Users",
      value: overview.totalUsers ?? 0,
      icon: UsersIcon,
      color: "bg-blue-500",
      change: "+12%",
      changeType: "positive",
    },
    {
      title: "Brands",
      value: overview.totalBrands ?? 0,
      icon: BuildingOfficeIcon,
      color: "bg-green-500",
      change: "+8%",
      changeType: "positive",
    },
    {
      title: "Influencers",
      value: overview.totalInfluencers ?? 0,
      icon: UserGroupIcon,
      color: "bg-purple-500",
      change: "+15%",
      changeType: "positive",
    },
    {
      title: "Active Campaigns",
      value: overview.activeCampaigns ?? 0,
      icon: MegaphoneIcon,
      color: "bg-yellow-500",
      change: "+5%",
      changeType: "positive",
    },
    {
      title: "Completed Campaigns",
      value: overview.completedCampaigns ?? 0,
      icon: CheckCircleIcon,
      color: "bg-emerald-500",
      change: "+23%",
      changeType: "positive",
    },
    {
      title: "Pending Reports",
      value: overview.pendingReports ?? 0,
      icon: FlagIcon,
      color: "bg-red-500",
      change: "-3%",
      changeType: "negative",
    },
    {
      title: "Total Transactions",
      value: overview.totalTransactions ?? 0,
      icon: CreditCardIcon,
      color: "bg-indigo-500",
      change: "+18%",
      changeType: "positive",
    },
    {
      title: "Platform Revenue",
      value: formatINR(overview.totalRevenue ?? 0),
      icon: CurrencyDollarIcon,
      color: "bg-pink-500",
      change: "+32%",
      changeType: "positive",
    },
  ];

  return (
    <div>
      {/* Overview Stats */}
      <div className="admin-cards-grid">
        {statCards.map((stat, index) => (
          <div key={index} className="admin-stat-card">
            <div className="admin-stat-header">
              <div className="admin-stat-icon">
                <stat.icon />
              </div>
            </div>
            <h3 className="admin-stat-value">{stat.value}</h3>
            <p className="admin-stat-label">{stat.title}</p>
            <span className={`admin-stat-change ${stat.changeType}`}>
              {stat.change}
            </span>
          </div>
        ))}
      </div>

      {/* User Growth Chart (last 12 months from API, zero-filled) */}
      {userGrowth.length > 0 && (
        <div className="admin-chart-container">
          <h3 className="admin-chart-title">User Growth</h3>
          <p
            style={{
              fontSize: "0.85rem",
              color: "#666",
              margin: "0 0 12px 0",
            }}
          >
            New accounts per month (last 12 months)
          </p>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <div
              style={{
                height: USER_GROWTH_CHART_PX,
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "space-between",
                gap: "6px",
                borderBottom: "1px solid #eee",
                paddingBottom: "4px",
              }}
            >
              {userGrowth.map((month, index) => {
                const n = Number(month.users) || 0;
                const barH = Math.max(
                  (n / maxGrowthUsers) * USER_GROWTH_CHART_PX,
                  n > 0 ? 8 : 3
                );
                return (
                  <div
                    key={month.month || index}
                    title={`${month.month}: ${n} new user(s)`}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "flex-end",
                      flex: 1,
                      minWidth: 0,
                      height: "100%",
                    }}
                  >
                    <div
                      style={{
                        background:
                          "linear-gradient(135deg, #FF416C 0%, #FF4B2B 100%)",
                        borderRadius: "4px 4px 0 0",
                        width: "100%",
                        maxWidth: "48px",
                        height: barH,
                        minHeight: 3,
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "6px",
              }}
            >
              {userGrowth.map((month, index) => (
                <span
                  key={`lbl-${month.month || index}`}
                  style={{
                    fontSize: "0.65rem",
                    color: "#666",
                    flex: 1,
                    minWidth: 0,
                    textAlign: "center",
                    lineHeight: 1.2,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {month.month}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Top Campaigns */}
      {topCampaigns && topCampaigns.length > 0 && (
        <div className="admin-chart-container">
          <h3 className="admin-chart-title">Top Performing Campaigns</h3>
          <div
            style={{ display: "flex", flexDirection: "column", gap: "12px" }}
          >
            {topCampaigns.slice(0, 5).map((campaign, index) => (
              <div
                key={campaign._id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "12px 0",
                  borderBottom: index < 4 ? "1px solid #f1f1f1" : "none",
                }}
              >
                <div style={{ flex: 1 }}>
                  <p
                    style={{
                      fontSize: "0.9rem",
                      fontWeight: "500",
                      color: "#333",
                      margin: "0 0 4px 0",
                    }}
                  >
                    {campaign.title}
                  </p>
                  <p style={{ fontSize: "0.8rem", color: "#666", margin: 0 }}>
                    by {campaign.brand?.name}
                  </p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <p
                    style={{
                      fontSize: "0.9rem",
                      fontWeight: "500",
                      color: "#333",
                      margin: "0 0 4px 0",
                    }}
                  >
                    {formatINR(campaign.budget)}
                  </p>
                  <p style={{ fontSize: "0.8rem", color: "#666", margin: 0 }}>
                    Budget
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      {recentActivity && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "20px",
          }}
        >
          {/* New Users */}
          <div className="admin-chart-container">
            <h4 className="admin-chart-title">Recent Users</h4>
            <div
              style={{ display: "flex", flexDirection: "column", gap: "12px" }}
            >
              {recentActivity.newUsers?.slice(0, 5).map((user) => (
                <div
                  key={user._id}
                  style={{ display: "flex", alignItems: "center", gap: "12px" }}
                >
                  <div
                    style={{
                      width: "32px",
                      height: "32px",
                      background:
                        "linear-gradient(135deg, #FF416C 0%, #FF4B2B 100%)",
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "white",
                      fontSize: "0.8rem",
                      fontWeight: "500",
                    }}
                  >
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div style={{ flex: 1 }}>
                    <p
                      style={{
                        fontSize: "0.9rem",
                        fontWeight: "500",
                        color: "#333",
                        margin: "0 0 2px 0",
                      }}
                    >
                      {user.name}
                    </p>
                    <p style={{ fontSize: "0.8rem", color: "#666", margin: 0 }}>
                      <span
                        className={`admin-badge admin-badge-${
                          user.role === "brand" ? "pending" : "active"
                        }`}
                      >
                        {user.role}
                      </span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* New Campaigns */}
          <div className="admin-chart-container">
            <h4 className="admin-chart-title">Recent Campaigns</h4>
            <div
              style={{ display: "flex", flexDirection: "column", gap: "12px" }}
            >
              {recentActivity.newCampaigns?.slice(0, 5).map((campaign) => (
                <div
                  key={campaign._id}
                  style={{ display: "flex", alignItems: "center", gap: "12px" }}
                >
                  <div
                    style={{
                      width: "8px",
                      height: "8px",
                      borderRadius: "50%",
                      background:
                        campaign.status === "active"
                          ? "#059669"
                          : campaign.status === "pending"
                          ? "#D97706"
                          : "#666",
                    }}
                  ></div>
                  <div style={{ flex: 1 }}>
                    <p
                      style={{
                        fontSize: "0.9rem",
                        fontWeight: "500",
                        color: "#333",
                        margin: "0 0 2px 0",
                      }}
                    >
                      {campaign.title}
                    </p>
                    <p style={{ fontSize: "0.8rem", color: "#666", margin: 0 }}>
                      by {campaign.brand?.name}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* New Reports */}
          <div className="admin-chart-container">
            <h4 className="admin-chart-title">Recent Reports</h4>
            <div
              style={{ display: "flex", flexDirection: "column", gap: "12px" }}
            >
              {recentActivity.newReports?.slice(0, 5).map((report) => (
                <div
                  key={report._id}
                  style={{ display: "flex", alignItems: "center", gap: "12px" }}
                >
                  <FlagIcon
                    style={{
                      width: "16px",
                      height: "16px",
                      color:
                        report.severity === "high"
                          ? "#DC2626"
                          : report.severity === "medium"
                          ? "#D97706"
                          : "#666",
                    }}
                  />
                  <div style={{ flex: 1 }}>
                    <p
                      style={{
                        fontSize: "0.9rem",
                        fontWeight: "500",
                        color: "#333",
                        margin: "0 0 2px 0",
                      }}
                    >
                      {report.category}
                    </p>
                    <p style={{ fontSize: "0.8rem", color: "#666", margin: 0 }}>
                      by {report.reportedBy?.name}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalyticsCards;
