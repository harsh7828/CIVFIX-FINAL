import { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileText, Clock, CheckCircle, AlertTriangle, TrendingUp,
  ArrowRight, Building2, RefreshCw, Wifi, WifiOff,
} from 'lucide-react';
import { adminAPI, analyticsAPI } from '../../services/api';
import { useSocket } from '../../hooks/useSocket';
import Card from '../../components/ui/Card';
import SeverityChart from '../../components/charts/SeverityChart';
import TrendChart from '../../components/charts/TrendChart';
import DeptPerformance from '../../components/charts/DeptPerformance';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import {
  formatNumber, getStatusLabel, getStatusColor,
  getIssueTypeLabel, getIssueTypeIcon, timeAgo, getHealthScoreColor,
  getImpactLevelLabel, getImpactLevelColor, getImpactLevelBgColor,
  getImpactLevelIcon,
} from '../../utils/formatters';

// ─── Animated Counter with value transitions ──────────────────────────
function AnimatedCounter({ value, duration = 0.8 }) {
  const [display, setDisplay] = useState(0);
  const prevValue = useRef(0);

  useEffect(() => {
    const end = parseInt(value) || 0;
    const start = prevValue.current;
    prevValue.current = end;

    if (end === start) {
      setDisplay(end);
      return;
    }

    let startTime = null;
    const step = (timestamp) => {
      if (!startTime) startTime = timestamp;
      const elapsed = (timestamp - startTime) / 1000;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      const current = Math.round(start + (end - start) * eased);
      setDisplay(current);
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }, [value, duration]);

  return <span>{formatNumber(display)}</span>;
}

// ─── Last Updated Timer ────────────────────────────────────────────────
function LastUpdated({ timestamp }) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const update = () => setElapsed(Math.floor((Date.now() - timestamp) / 1000));
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [timestamp]);

  if (elapsed < 5) return <span className="text-xs text-success-500">Just now</span>;
  if (elapsed < 60) return <span className="text-xs text-success-500">{elapsed}s ago</span>;
  if (elapsed < 3600) return <span className="text-xs text-warning-500">{Math.floor(elapsed / 60)}m ago</span>;
  return <span className="text-xs text-gray-400">{Math.floor(elapsed / 3600)}h ago</span>;
}

// ─── Dashboard ─────────────────────────────────────────────────────────
const AUTO_REFRESH_MS = 30000; // 30 seconds

export default function Dashboard() {
  const navigate = useNavigate();
  const [dashboard, setDashboard] = useState(null);
  const [trends, setTrends] = useState([]);
  const [deptPerf, setDeptPerf] = useState([]);
  const [healthScore, setHealthScore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [liveComplaints, setLiveComplaints] = useState([]);
  const [lastUpdated, setLastUpdated] = useState(Date.now());
  const [connected, setConnected] = useState(true);
  const intervalRef = useRef(null);

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const [dashRes, trendRes, deptRes, healthRes] = await Promise.all([
        adminAPI.getDashboard(),
        analyticsAPI.getTrends({ days: 30 }),
        analyticsAPI.getDepartments(),
        analyticsAPI.getHealthScore(),
      ]);

      setDashboard(dashRes.data.dashboard);
      setTrends(trendRes.data.trends || []);
      setDeptPerf(deptRes.data.departments || []);
      setHealthScore(healthRes.data);
      setLiveComplaints((prev) => {
        // Merge server data with socket-added items
        const serverItems = dashRes.data.dashboard.recentComplaints || [];
        if (prev.length === 0) return serverItems;
        // Keep any socket-added items that aren't in server list
        const serverIds = new Set(serverItems.map((c) => c._id));
        const socketOnly = prev.filter((c) => c && !serverIds.has(c._id));
        return [...socketOnly, ...serverItems].slice(0, 10);
      });
      setLastUpdated(Date.now());
      setConnected(true);
    } catch {
      setConnected(false);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Auto-refresh every 30 seconds
  useEffect(() => {
    intervalRef.current = setInterval(() => fetchAll(true), AUTO_REFRESH_MS);
    return () => clearInterval(intervalRef.current);
  }, [fetchAll]);

  // Socket for real-time complaints
  useSocket('complaint:new', (data) => {
    if (data?.complaint) {
      setLiveComplaints((prev) => [data.complaint, ...prev].slice(0, 10));
    }
  });

  useSocket('connect', () => setConnected(true));
  useSocket('disconnect', () => setConnected(false));

  if (loading) return <LoadingSpinner />;

  const stats = [
    { label: 'Today', value: dashboard?.totalToday || 0, icon: FileText, color: 'text-primary-600', bg: 'bg-primary-50', status: 'today' },
    { label: 'Pending', value: dashboard?.totalPending || 0, icon: Clock, color: 'text-warning-500', bg: 'bg-warning-50', status: 'pending' },
    { label: 'Resolved This Week', value: dashboard?.resolvedThisWeek || 0, icon: CheckCircle, color: 'text-success-600', bg: 'bg-success-50', status: 'resolved_pending_verification' },
    { label: 'Avg Resolution', value: `${dashboard?.avgResolutionHours || 0}h`, icon: TrendingUp, color: 'text-accent-600', bg: 'bg-accent-50', noAnimate: true, status: 'verified_resolved' },
  ];

  return (
    <div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        {/* Header with live indicators */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-6">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-2xl font-display font-bold text-gray-900">Dashboard</h1>
              {/* Live badge */}
              <motion.div
                className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider"
                style={{
                  backgroundColor: connected ? '#ECFDF5' : '#FEF3C7',
                  color: connected ? '#059669' : '#D97706',
                }}
                animate={{ opacity: connected ? [1, 0.7, 1] : 1 }}
                transition={{ duration: 2, repeat: connected ? Infinity : 0 }}
              >
                <motion.span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: connected ? '#059669' : '#D97706' }}
                  animate={connected ? { scale: [1, 1.4, 1] } : {}}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
                {connected ? 'LIVE' : 'RECONNECTING'}
              </motion.div>
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <span>Overview of civic issues in Bhopal</span>
              <span>•</span>
              <LastUpdated timestamp={lastUpdated} />
              <button
                onClick={() => fetchAll()}
                className="ml-1 p-0.5 rounded hover:bg-gray-100 transition-colors"
                title="Refresh now"
              >
                <motion.span
                  animate={refreshing ? { rotate: 360 } : {}}
                  transition={{ duration: 0.6, repeat: refreshing ? Infinity : 0 }}
                  style={{ display: 'inline-block' }}
                >
                  <RefreshCw size={10} className="text-gray-400" />
                </motion.span>
              </button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Stat Cards with animated transitions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <AnimatePresence mode="wait">
          {stats.map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
            >
              <button
                onClick={() => {
                  if (stat.status === 'today') {
                    navigate('/admin/complaints?dateFrom=' + new Date().toISOString().split('T')[0]);
                  } else if (stat.status === 'resolved_pending_verification') {
                    // Show resolved this week using date range (last 7 days)
                    const weekAgo = new Date();
                    weekAgo.setDate(weekAgo.getDate() - 7);
                    navigate('/admin/complaints?status=verified_resolved&dateFrom=' + weekAgo.toISOString().split('T')[0]);
                  } else {
                    navigate(`/admin/complaints?status=${stat.status}`);
                  }
                }}
                className="w-full text-left"
              >
                <Card delay={i * 0.08} hover={true}>
                  <div className="flex items-center gap-3">
                    <motion.div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center ${stat.bg} ${stat.color}`}
                      whileHover={{ scale: 1.1, rotate: 5 }}
                      transition={{ type: 'spring', stiffness: 400 }}
                    >
                      <stat.icon size={20} />
                    </motion.div>
                    <div className="flex-1">
                      <p className="text-2xl font-display font-bold text-gray-900">
                        {stat.noAnimate ? stat.value : <AnimatedCounter value={stat.value} />}
                      </p>
                      <p className="text-xs text-gray-500">{stat.label}</p>
                    </div>
                    <ArrowRight size={16} className="text-gray-300 group-hover:text-primary-500 transition-colors opacity-0 group-hover:opacity-100" />
                  </div>
                </Card>
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* City Health Score Gauge */}
        <Card hover={false} className="flex flex-col items-center justify-center">
          <p className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wider">
            City Health Score
          </p>
          <div className="relative w-36 h-36">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="52" stroke="#E2E8F0" strokeWidth="10" fill="none" />
              <motion.circle
                cx="60" cy="60" r="52"
                stroke={getHealthScoreColor(healthScore?.cityScore || 0)}
                strokeWidth="10"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 52}
                strokeDashoffset={2 * Math.PI * 52}
                animate={{
                  strokeDashoffset: 2 * Math.PI * 52 * (1 - (healthScore?.cityScore || 0) / 100),
                }}
                transition={{ duration: 1.2, ease: 'easeOut' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <motion.span
                key={healthScore?.cityScore}
                className="text-3xl font-bold font-display"
                style={{ color: getHealthScoreColor(healthScore?.cityScore || 0) }}
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 20 }}
              >
                {healthScore?.cityScore || 0}
              </motion.span>
              <span className="text-xs text-gray-500">/ 100</span>
            </div>
          </div>
          {/* Connection indicator */}
          <div className="flex items-center gap-1.5 mt-3">
            {connected ? (
              <Wifi size={12} className="text-success-500" />
            ) : (
              <WifiOff size={12} className="text-warning-500" />
            )}
            <span className={`text-[10px] ${connected ? 'text-success-500' : 'text-warning-500'}`}>
              {connected ? 'Real-time' : 'Offline mode'}
            </span>
          </div>
        </Card>

        {/* Issue Type Breakdown */}
        <Card hover={false}>
          <p className="text-sm font-semibold text-gray-700 mb-2 uppercase tracking-wider">Issues by Type</p>
          <SeverityChart data={dashboard?.byType || []} />
        </Card>

        {/* Department Performance */}
        <Card hover={false}>
          <p className="text-sm font-semibold text-gray-700 mb-2 uppercase tracking-wider">Department Performance</p>
          <DeptPerformance data={deptPerf} />
        </Card>
      </div>

      {/* Trend + Live Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card hover={false} className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-semibold text-gray-700 uppercase tracking-wider">30-Day Trend</p>
          </div>
          <TrendChart data={trends} />
        </Card>

        <Card hover={false}>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Live Feed</p>
              <motion.div
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: connected ? '#27A85E' : '#D97706' }}
                animate={{ scale: connected ? [1, 1.5, 1] : 1, opacity: connected ? [1, 0.5, 1] : 1 }}
                transition={{ duration: 1.5, repeat: Infinity }}
              />
            </div>
            <span className="text-[10px] text-gray-400">{liveComplaints.length} items</span>
          </div>
          <div className="space-y-3 max-h-[320px] overflow-y-auto scrollbar-thin">
            {liveComplaints.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No recent complaints</p>
            ) : (
              <AnimatePresence>
                {liveComplaints.map((c, i) => (
                  <motion.div
                    key={c._id || i}
                    initial={{ opacity: 0, x: 16, scale: 0.95 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: -16 }}
                    layout
                    transition={{ delay: Math.min(i * 0.03, 0.2), type: 'spring', stiffness: 400, damping: 30 }}
                  >
                    <Link to={`/complaint/${c._id}`}>
                      <div className="p-3 rounded-lg border border-surface-border hover:bg-gray-50 hover:border-primary-200 transition-all duration-200">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <p className="text-sm font-medium text-gray-900 truncate">{c.title}</p>
                          <span className={`badge text-[10px] flex-shrink-0 ${getStatusColor(c.status)}`}>
                            {getStatusLabel(c.status)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-gray-400">
                          <span>{getIssueTypeIcon(c.issueType)}</span>
                          <span>{c.location?.ward || 'Bhopal'}</span>
                          <span>•</span>
                          <span>{timeAgo(c.createdAt)}</span>
                        </div>
                        {/* Impact, Reports, Upvotes, Priority row */}
                        <div className="flex items-center gap-2 mt-2 text-[10px]">
                          {c.impactLevel && (
                            <span
                              className="px-1.5 py-0.5 rounded font-medium"
                              style={{
                                backgroundColor: getImpactLevelBgColor(c.impactLevel),
                                color: getImpactLevelColor(c.impactLevel),
                              }}
                            >
                              {getImpactLevelIcon(c.impactLevel)} {getImpactLevelLabel(c.impactLevel)}
                            </span>
                          )}
                          <span className="text-gray-400">
                            {c.reportCount || 1} report{(c.reportCount || 1) > 1 ? 's' : ''}
                          </span>
                          <span className="text-gray-300">•</span>
                          <span className="text-gray-400">
                            {c.upvotes?.length || 0} upvote{(c.upvotes?.length || 0) !== 1 ? 's' : ''}
                          </span>
                          {c.priorityScore !== undefined && (
                            <>
                              <span className="text-gray-300">•</span>
                              <span className="text-gray-500 font-medium">P{c.priorityScore}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}