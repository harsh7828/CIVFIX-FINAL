import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3, TrendingUp, Building2, MapPin,
  Calendar, ArrowUp, ArrowDown, Minus,
} from 'lucide-react';
import { analyticsAPI } from '../../services/api';
import Card from '../../components/ui/Card';
import TrendChart from '../../components/charts/TrendChart';
import SeverityChart from '../../components/charts/SeverityChart';
import DeptPerformance from '../../components/charts/DeptPerformance';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import {
  formatNumber, getHealthScoreColor,
  getImpactLevelLabel, getImpactLevelColor, getImpactLevelBgColor,
  getImpactLevelIcon,
} from '../../utils/formatters';
import { BHILAI_WARDS } from '../../utils/constants';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, LineChart, Line,
} from 'recharts';
import { CHART_COLORS } from '../../utils/constants';

export default function Analytics() {
  const [cityData, setCityData] = useState(null);
  const [trends, setTrends] = useState([]);
  const [deptPerf, setDeptPerf] = useState([]);
  const [healthScores, setHealthScores] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedWard, setSelectedWard] = useState('');
  const [wardData, setWardData] = useState(null);
  const [trendDays, setTrendDays] = useState(30);

  useEffect(() => {
    Promise.all([
      analyticsAPI.getCity(),
      analyticsAPI.getTrends({ days: trendDays }),
      analyticsAPI.getDepartments(),
      analyticsAPI.getHealthScore(),
    ])
      .then(([cityRes, trendRes, deptRes, healthRes]) => {
        setCityData(cityRes.data);
        setTrends(trendRes.data.trends || []);
        setDeptPerf(deptRes.data.departments || []);
        setHealthScores(healthRes.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [trendDays]);

  useEffect(() => {
    if (!selectedWard) { setWardData(null); return; }
    analyticsAPI.getWard(selectedWard)
      .then(({ data }) => setWardData(data))
      .catch(() => setWardData(null));
  }, [selectedWard]);

  if (loading) return <LoadingSpinner />;

  const summary = cityData?.summary || {};

  const wardChartData = (cityData?.byWard || []).map((w) => ({
    name: w.ward || 'Unknown',
    complaints: w.count,
  }));

  return (
    <div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-display font-bold text-gray-900">Analytics</h1>
            <p className="text-sm text-gray-500">Comprehensive civic data insights for Bhopal</p>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
          {[
            { label: 'Total Issues', value: summary.total || 0, color: 'text-primary-600', bg: 'bg-primary-50' },
            { label: 'Pending', value: summary.pending || 0, color: 'text-warning-500', bg: 'bg-warning-50' },
            { label: 'Resolved', value: summary.resolved || 0, color: 'text-accent-600', bg: 'bg-accent-50' },
            { label: 'Verified', value: summary.verified || 0, color: 'text-success-600', bg: 'bg-success-50' },
            { label: 'Escalated', value: summary.escalated || 0, color: 'text-danger-500', bg: 'bg-danger-50' },
          ].map((stat, i) => (
            <Card key={i} delay={i * 0.06} hover={false}>
              <p className="text-xs text-gray-500 mb-1">{stat.label}</p>
              <p className={`text-2xl font-display font-bold ${stat.color}`}>
                {formatNumber(stat.value)}
              </p>
            </Card>
          ))}
        </div>

        {/* Impact Level Distribution */}
        {cityData?.byImpact?.length > 0 && (
          <Card hover={false} className="mb-8">
            <p className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wider">Community Impact Distribution</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {cityData.byImpact.map((item) => (
                <div
                  key={item.level}
                  className="rounded-lg p-4 text-center"
                  style={{ backgroundColor: getImpactLevelBgColor(item.level) + '18' }}
                >
                  <p className="text-2xl mb-1">{getImpactLevelIcon(item.level)}</p>
                  <p className="text-xl font-display font-bold" style={{ color: getImpactLevelColor(item.level) }}>
                    {formatNumber(item.count)}
                  </p>
                  <p className="text-xs font-medium mt-1" style={{ color: getImpactLevelColor(item.level) }}>
                    {getImpactLevelLabel(item.level)}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Trends + Issue Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <Card hover={false} className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp size={18} className="text-primary-600" />
                <p className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Issue Trends</p>
              </div>
              <div className="flex bg-gray-100 rounded-lg p-0.5">
                {[7, 14, 30].map((d) => (
                  <button
                    key={d}
                    onClick={() => setTrendDays(d)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                      trendDays === d
                        ? 'bg-white shadow-sm text-primary-700'
                        : 'text-gray-500'
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>
            <TrendChart data={trends} />
          </Card>

          <Card hover={false}>
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 size={18} className="text-accent-600" />
              <p className="text-sm font-semibold text-gray-700 uppercase tracking-wider">By Issue Type</p>
            </div>
            <SeverityChart data={cityData?.byType || []} />
          </Card>
        </div>

        {/* Ward Distribution + Department Performance */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <Card hover={false}>
            <div className="flex items-center gap-2 mb-4">
              <MapPin size={18} className="text-primary-600" />
              <p className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Complaints by Ward</p>
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={wardChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#718096' }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#718096' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '13px' }} />
                <Bar dataKey="complaints" radius={[4, 4, 0, 0]} barSize={28}>
                  {wardChartData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card hover={false}>
            <div className="flex items-center gap-2 mb-4">
              <Building2 size={18} className="text-accent-600" />
              <p className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Department Performance</p>
            </div>
            <DeptPerformance data={deptPerf} />

            {deptPerf.length > 0 && (
              <div className="mt-4 space-y-2">
                {deptPerf.map((dept, i) => (
                  <div key={i} className="flex items-center justify-between text-sm p-2 rounded-lg bg-gray-50">
                    <span className="font-medium text-gray-700">{dept.name}</span>
                    <div className="flex items-center gap-3 text-xs text-gray-500">
                      <span>Assigned: <strong className="text-gray-900">{dept.assigned}</strong></span>
                      <span>Resolved: <strong className="text-success-600">{dept.resolved}</strong></span>
                      <span>Avg: <strong className="text-gray-900">{dept.avgResolutionDays?.toFixed(1)}d</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Ward Drill-Down */}
        <Card hover={false} className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-primary-600" />
              <p className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Ward Drill-Down</p>
            </div>
            <select
              className="input-field w-auto text-sm"
              value={selectedWard}
              onChange={(e) => setSelectedWard(e.target.value)}
            >
              <option value="">Select a Ward</option>
              {BHILAI_WARDS.map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </div>

          {selectedWard && wardData ? (
            <div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Total</p>
                  <p className="text-xl font-bold text-gray-900">{wardData.summary?.totalComplaints || 0}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Pending</p>
                  <p className="text-xl font-bold text-warning-500">{wardData.summary?.pending || 0}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Resolved</p>
                  <p className="text-xl font-bold text-success-600">{wardData.summary?.resolved || 0}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500 mb-1">Health Score</p>
                  <p className="text-xl font-bold" style={{ color: getHealthScoreColor(wardData.summary?.healthScore || 0) }}>
                    {wardData.summary?.healthScore || 0}
                  </p>
                </div>
              </div>

              {wardData.trend?.length > 0 && (
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={wardData.trend.map((t) => ({
                    date: new Date(t.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
                    score: t.healthScore,
                    complaints: t.totalComplaints,
                  }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#718096' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#718096' }} />
                    <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                    <Line type="monotone" dataKey="score" stroke="#1F3A5F" strokeWidth={2} dot={false} name="Health Score" />
                    <Line type="monotone" dataKey="complaints" stroke="#F28C2A" strokeWidth={2} dot={false} name="Complaints" />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          ) : (
            <p className="text-sm text-gray-400 text-center py-8">
              {selectedWard ? 'Loading ward data...' : 'Select a ward to view detailed analytics'}
            </p>
          )}
        </Card>

        {/* Health Score Leaderboard */}
        {healthScores?.wardScores?.length > 0 && (
          <Card hover={false}>
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 size={18} className="text-success-600" />
              <p className="text-sm font-semibold text-gray-700 uppercase tracking-wider">Ward Health Leaderboard</p>
            </div>
            <div className="space-y-2">
              {healthScores.wardScores.map((ward, i) => (
                <motion.div
                  key={ward.ward}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center gap-4 p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
                >
                  <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                    i === 0 ? 'bg-accent-500 text-white' :
                    i === 1 ? 'bg-gray-400 text-white' :
                    i === 2 ? 'bg-accent-700 text-white' :
                    'bg-gray-200 text-gray-600'
                  }`}>
                    {i + 1}
                  </span>
                  <span className="text-sm font-medium text-gray-700 w-24">{ward.ward}</span>
                  <div className="flex-1 h-2.5 bg-gray-200 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ backgroundColor: getHealthScoreColor(ward.score) }}
                      initial={{ width: 0 }}
                      animate={{ width: `${ward.score}%` }}
                      transition={{ duration: 0.6, delay: i * 0.05 }}
                    />
                  </div>
                  <span className="text-sm font-bold w-8 text-right" style={{ color: getHealthScoreColor(ward.score) }}>
                    {ward.score}
                  </span>
                  <span className="text-xs text-gray-400 w-20 text-right">
                    {ward.openIssues} open
                  </span>
                </motion.div>
              ))}
            </div>
          </Card>
        )}
      </motion.div>
    </div>
  );
}
