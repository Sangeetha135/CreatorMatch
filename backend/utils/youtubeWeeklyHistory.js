function getStartOfWeekUTC(date = new Date()) {
  const d = new Date(date);
  const day = d.getUTCDay(); // 0 = Sunday
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diffToMonday);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function upsertWeeklyYoutubeSnapshot(youtubeData, date = new Date()) {
  if (!youtubeData) return;

  const weekStart = getStartOfWeekUTC(date);
  if (!Array.isArray(youtubeData.weeklyStatsHistory)) {
    youtubeData.weeklyStatsHistory = [];
  }

  const existingIdx = youtubeData.weeklyStatsHistory.findIndex((entry) => {
    if (!entry?.weekStart) return false;
    return new Date(entry.weekStart).getTime() === weekStart.getTime();
  });

  const snapshot = {
    weekStart,
    subscriberCount: Number(youtubeData.subscriberCount || 0),
    totalViews: Number(youtubeData.totalViews || 0),
    capturedAt: new Date(date),
  };

  if (existingIdx >= 0) {
    youtubeData.weeklyStatsHistory[existingIdx] = snapshot;
  } else {
    youtubeData.weeklyStatsHistory.push(snapshot);
  }

  // Keep roughly 1 year of weekly data.
  youtubeData.weeklyStatsHistory = youtubeData.weeklyStatsHistory
    .sort((a, b) => new Date(a.weekStart) - new Date(b.weekStart))
    .slice(-52);
}

module.exports = {
  getStartOfWeekUTC,
  upsertWeeklyYoutubeSnapshot,
};
