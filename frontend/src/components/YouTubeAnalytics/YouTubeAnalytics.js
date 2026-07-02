import React from "react";
import {
  Box,
  Card,
  CardContent,
  Grid,
  Typography,
  LinearProgress,
  useTheme,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  CircularProgress,
} from "@mui/material";
import { Refresh as RefreshIcon } from "@mui/icons-material";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { formatDistanceToNow } from "date-fns";

/** API may return age groups as an array of { range, percentage } or as a map. */
function normalizeAgeGroups(demographics) {
  const raw = demographics?.ageGroups;
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (item == null) return null;
        if (typeof item === "string") {
          return { range: item, percentage: 0 };
        }
        const range = item.range ?? item.ageGroup ?? item.label ?? "";
        const percentage = Number(
          item.percentage ?? item.percent ?? item.value ?? 0
        );
        return { range: String(range), percentage };
      })
      .filter(Boolean)
      .filter((x) => x.range);
  }
  if (typeof raw === "object") {
    return Object.entries(raw).map(([range, v]) => ({
      range,
      percentage:
        typeof v === "number" ? v : Number(v?.percentage ?? v ?? 0) || 0,
    }));
  }
  return [];
}

const YouTubeAnalytics = ({
  analytics,
  onRefresh,
  refreshing,
  onReconnect,
  showReconnect,
  hideDemographics = false,
}) => {
  const theme = useTheme();

  if (!analytics) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography variant="h6" color="text.secondary">
          No YouTube analytics available
        </Typography>
      </Box>
    );
  }

  const {
    channelName,
    subscriberCount,
    totalViews,
    contentStats = {},
    demographics: demoRaw,
    analytics: channelAnalytics = {},
    weeklyStatsHistory = [],
    lastUpdated,
  } = analytics;

  const demographics = demoRaw || {};
  const ageGroupData = normalizeAgeGroups(demographics);
  const genderDistribution = demographics.genderDistribution || {
    male: 0,
    female: 0,
    other: 0,
  };
  const chartsKey = lastUpdated
    ? `${lastUpdated}-${ageGroupData.length}-${genderDistribution.male}-${genderDistribution.female}`
    : "yt-charts";

  const hasGenderData =
    Number(genderDistribution.male || 0) +
      Number(genderDistribution.female || 0) +
      Number(genderDistribution.other || 0) >
    0;
  const showDemographics = !hideDemographics && (ageGroupData.length > 0 || hasGenderData);

  const COLORS = [
    theme.palette.primary.main,
    theme.palette.secondary.main,
    theme.palette.success.main,
    theme.palette.warning.main,
    theme.palette.error.main,
  ];

  const formatNumber = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
    if (num >= 1000) return (num / 1000).toFixed(1) + "K";
    return num?.toLocaleString() || "0";
  };

  const weeklyChartData = (Array.isArray(weeklyStatsHistory)
    ? weeklyStatsHistory
    : []
  )
    .map((entry) => {
      const weekStart = entry?.weekStart ? new Date(entry.weekStart) : null;
      return {
        weekStart,
        weekLabel:
          weekStart && !Number.isNaN(weekStart.getTime())
            ? weekStart.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })
            : "Week",
        subscribers: Number(entry?.subscriberCount || 0),
        views: Number(entry?.totalViews || 0),
      };
    })
    .filter((entry) => entry.weekStart && !Number.isNaN(entry.weekStart.getTime()))
    .sort((a, b) => a.weekStart - b.weekStart);

  const monthlyPerformanceData = [
    {
      period: "Last 30 Days",
      views: Number(channelAnalytics.viewsLast30Days || 0),
      engagement: Number(channelAnalytics.engagementRateLast30Days || 0),
    },
    {
      period: "Last 90 Days",
      views: Number(channelAnalytics.viewsLast90Days || 0),
      engagement: Number(channelAnalytics.engagementRateLast90Days || 0),
    },
  ];

  const formatDuration = (seconds) => {
    if (!seconds) return "0:00";
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
  };

  return (
    <Box sx={{ py: 3 }}>
      {/* Channel Overview */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={6}>
              <Typography variant="h5" gutterBottom>
                {channelName}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Last updated: {lastUpdated ? formatDistanceToNow(new Date(lastUpdated)) : "—"} ago
              </Typography>
              {onRefresh && (
                <Typography variant="caption" display="block" color="text.secondary" sx={{ mt: 0.5 }}>
                  Refreshed stats are shown to brands and in campaigns across the platform.
                </Typography>
              )}
            </Grid>
            <Grid item xs={12} md={6}>
              <Box
                sx={{
                  display: "flex",
                  gap: 2,
                  flexWrap: "wrap",
                  justifyContent: "flex-end",
                  alignItems: "center",
                }}
              >
                {onRefresh && (
                  <Button
                    variant="outlined"
                    size="small"
                    startIcon={refreshing ? <CircularProgress size={16} /> : <RefreshIcon />}
                    onClick={onRefresh}
                    disabled={refreshing}
                  >
                    {refreshing ? "Refreshing…" : "Refresh stats"}
                  </Button>
                )}
                {showReconnect && onReconnect && (
                  <Button
                    variant="contained"
                    size="small"
                    color="secondary"
                    onClick={onReconnect}
                    disabled={refreshing}
                  >
                    Reconnect YouTube
                  </Button>
                )}
                <Chip
                  label={`${formatNumber(subscriberCount)} subscribers`}
                  color="primary"
                />
                <Chip
                  label={`${formatNumber(totalViews)} total views`}
                  color="secondary"
                />
                <Chip
                  label={`${formatNumber(contentStats.totalVideos)} videos`}
                  color="default"
                />
              </Box>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* Key Metrics */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} md={3}>
          <Paper
            elevation={0}
            sx={{
              p: 3,
              textAlign: "center",
              bgcolor: "primary.light",
              color: "primary.dark",
            }}
          >
            <Typography variant="h6">
              {formatNumber(channelAnalytics.viewsLast30Days ?? 0)}
            </Typography>
            <Typography variant="body2">Views (30 days)</Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} md={3}>
          <Paper
            elevation={0}
            sx={{
              p: 3,
              textAlign: "center",
              bgcolor: "secondary.light",
              color: "secondary.dark",
            }}
          >
            <Typography variant="h6">
              {formatNumber(channelAnalytics.subscribersGainedLast30Days ?? 0)}
            </Typography>
            <Typography variant="body2">New Subscribers (30 days)</Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} md={3}>
          <Paper
            elevation={0}
            sx={{
              p: 3,
              textAlign: "center",
              bgcolor: "success.light",
              color: "success.dark",
            }}
          >
            <Typography variant="h6">
              {formatDuration(channelAnalytics.averageViewDuration ?? 0)}
            </Typography>
            <Typography variant="body2">Avg. View Duration</Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} md={3}>
          <Paper
            elevation={0}
            sx={{
              p: 3,
              textAlign: "center",
              bgcolor: "warning.light",
              color: "warning.dark",
            }}
          >
            <Typography variant="h6">
              {(channelAnalytics.engagementRateLast30Days ?? 0).toFixed(2)}%
            </Typography>
            <Typography variant="body2">Engagement Rate</Typography>
          </Paper>
        </Grid>
      </Grid>

      {/* Monthly Performance */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Monthly Performance
          </Typography>
          <Box sx={{ height: 340, mt: 1 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyPerformanceData}
                margin={{ top: 20, right: 30, left: 10, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="period" />
                <YAxis yAxisId="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip />
                <Legend />
                <Bar
                  yAxisId="left"
                  dataKey="views"
                  name="Views"
                  fill={theme.palette.primary.main}
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  yAxisId="right"
                  dataKey="engagement"
                  name="Engagement"
                  fill={theme.palette.success.main}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </CardContent>
      </Card>

      {/* Weekly Performance */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Weekly Channel Growth
          </Typography>
          {weeklyChartData.length >= 2 ? (
            <Box sx={{ height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weeklyChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="weekLabel" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip />
                  <Legend />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="subscribers"
                    stroke={theme.palette.primary.main}
                    name="Subscribers"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="views"
                    stroke={theme.palette.secondary.main}
                    name="Total Views"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          ) : (
            <Typography variant="body2" color="text.secondary">
              Weekly chart will appear after at least two weekly snapshots are
              collected.
            </Typography>
          )}
        </CardContent>
      </Card>

      {/* Demographics — only when YouTube provides age and/or gender data */}
      {showDemographics && (
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {ageGroupData.length > 0 && (
        <Grid item xs={12} md={hasGenderData ? 6 : 12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Age Distribution
              </Typography>
              <Box sx={{ height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ageGroupData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="range" />
                    <YAxis />
                    <Tooltip />
                    <Bar
                      dataKey="percentage"
                      fill={theme.palette.primary.main}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        )}

        {hasGenderData && (
        <Grid item xs={12} md={ageGroupData.length > 0 ? 6 : 12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Gender Distribution
              </Typography>
              <Box sx={{ height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart key={`${chartsKey}-gender`}>
                    <Pie
                      data={[
                        {
                          name: "Male",
                          value: Number(genderDistribution.male) || 0,
                        },
                        {
                          name: "Female",
                          value: Number(genderDistribution.female) || 0,
                        },
                        {
                          name: "Other",
                          value: Number(genderDistribution.other) || 0,
                        },
                      ]}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                      label
                    >
                      {["Male", "Female", "Other"].map((_, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={COLORS[index % COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        )}
      </Grid>
      )}

      {/* Top Performing Videos */}
      <Card sx={{ mb: 4 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Top Performing Videos
          </Typography>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Title</TableCell>
                  <TableCell align="right">Views</TableCell>
                  <TableCell align="right">Likes</TableCell>
                  <TableCell align="right">Comments</TableCell>
                  <TableCell align="right">Published</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(channelAnalytics.topPerformingVideos || []).map((video) => (
                  <TableRow key={video.videoId}>
                    <TableCell>{video.title}</TableCell>
                    <TableCell align="right">
                      {formatNumber(video.views)}
                    </TableCell>
                    <TableCell align="right">
                      {formatNumber(video.likes)}
                    </TableCell>
                    <TableCell align="right">
                      {formatNumber(video.comments)}
                    </TableCell>
                    <TableCell align="right">
                      {formatDistanceToNow(new Date(video.publishedAt))} ago
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

    </Box>
  );
};

export default YouTubeAnalytics;
