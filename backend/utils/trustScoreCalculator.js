function recalculateTrustScore(user) {
  if (!user || user.totalReports === 0) return 50;
  const accuracy = user.verifiedReports / user.totalReports;
  const experience = Math.min(20, user.totalReports * 2);
  return Math.round(accuracy * 80 + experience);
}

module.exports = { recalculateTrustScore };
