import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Heart, Share2, TrendingUp, TrendingDown, Minus,
  MapPin, AlertTriangle, CheckCircle, Clock, ExternalLink,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { analyticsAPI } from '../../services/api';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { getHealthScoreColor, formatDateTime } from '../../utils/formatters';

export default function CityHealthScore() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    analyticsAPI
      .getHealthScore()
      .then(({ data }) => setData(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleShare = () => {
    const text = t('cityHealth.shareText', { score: data?.cityScore || 0 });
    if (navigator.share) {
      navigator.share({ title: t('cityHealth.shareTitle'), text, url: window.location.href });
    } else {
      navigator.clipboard.writeText(text);
      alert(t('cityHealth.copiedClipboard'));
    }
  };

  if (loading) return <LoadingSpinner />;

  const cityScore = data?.cityScore || 0;
  const wardScores = data?.wardScores || [];

  const getScoreLabel = (score) => {
    if (score >= 80) return t('cityHealth.excellent');
    if (score >= 60) return t('cityHealth.good');
    if (score >= 40) return t('cityHealth.needsWork');
    return t('cityHealth.critical');
  };

  const getScoreEmoji = (score) => {
    if (score >= 80) return '🟢';
    if (score >= 60) return '🟡';
    if (score >= 40) return '🟠';
    return '🔴';
  };

  const getRowBg = (score) => {
    if (score >= 80) return 'bg-success-50/50';
    if (score >= 60) return 'bg-warning-50/50';
    if (score >= 40) return 'bg-accent-50/30';
    return 'bg-danger-50/50';
  };

  return (
    <div className="page-container max-w-4xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        {/* Header */}
        <div className="text-center mb-10">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 12 }}
            className="inline-flex items-center gap-2 bg-primary-50 border border-primary-200 rounded-full px-4 py-1.5 text-primary-700 text-sm font-medium mb-4"
          >
            <Heart size={14} className="text-danger-500" />
            {t('cityHealth.publicBadge')}
          </motion.div>
          <h1 className="text-3xl md:text-4xl font-display font-bold text-gray-900 mb-2">
            {t('cityHealth.title')}
          </h1>
          <p className="text-gray-500 max-w-lg mx-auto">
            {t('cityHealth.description')}
          </p>
        </div>

        {/* Main Score Gauge */}
        <Card hover={false} className="mb-8">
          <div className="flex flex-col items-center py-6">
            <div className="relative w-52 h-52 mb-6">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 160 160">
                {/* Track */}
                <circle cx="80" cy="80" r="68" stroke="#E2E8F0" strokeWidth="14" fill="none" />
                {/* Progress */}
                <motion.circle
                  cx="80" cy="80" r="68"
                  stroke={getHealthScoreColor(cityScore)}
                  strokeWidth="14"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 68}
                  initial={{ strokeDashoffset: 2 * Math.PI * 68 }}
                  animate={{
                    strokeDashoffset: 2 * Math.PI * 68 * (1 - cityScore / 100),
                  }}
                  transition={{ duration: 1.5, ease: 'easeOut' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <motion.span
                  className="text-5xl font-bold font-display"
                  style={{ color: getHealthScoreColor(cityScore) }}
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.5, type: 'spring' }}
                >
                  {cityScore}
                </motion.span>
                <span className="text-sm text-gray-500">{t('cityHealth.outOf100')}</span>
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
              className="text-center"
            >
              <p className="text-xl font-display font-semibold text-gray-900 mb-1">
                {getScoreEmoji(cityScore)} {getScoreLabel(cityScore)}
              </p>
              <p className="text-sm text-gray-500">{t('cityHealth.bhopalMP')}</p>
              <p className="text-xs text-gray-400 mt-2">
                {t('cityHealth.lastUpdated')} {data?.lastUpdated ? formatDateTime(data.lastUpdated) : 'Just now'}
              </p>
            </motion.div>

            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="mt-6">
              <Button variant="outline" size="sm" icon={Share2} onClick={handleShare}>
                {t('cityHealth.shareScore')}
              </Button>
            </motion.div>
          </div>
        </Card>

        {/* Score Legend */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          {[
            { label: t('cityHealth.excellent'), range: t('cityHealth.range80100'), color: '#27A85E', icon: CheckCircle },
            { label: t('cityHealth.good'), range: t('cityHealth.range6079'), color: '#C47F00', icon: TrendingUp },
            { label: t('cityHealth.needsWork'), range: t('cityHealth.range4059'), color: '#E07818', icon: Clock },
            { label: t('cityHealth.critical'), range: t('cityHealth.range039'), color: '#D12B2B', icon: AlertTriangle },
          ].map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.1 }}
              className="flex items-center gap-2 p-3 rounded-xl border border-surface-border bg-white"
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: item.color + '15' }}
              >
                <item.icon size={16} style={{ color: item.color }} />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">{item.label}</p>
                <p className="text-xs text-gray-400">{item.range}</p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Ward Leaderboard */}
        <Card hover={false}>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <MapPin size={18} className="text-primary-600" />
              <h2 className="text-lg font-display font-semibold text-gray-900">{t('cityHealth.wardLeaderboard')}</h2>
            </div>
            <span className="text-xs text-gray-400">{t('cityHealth.wardsCount', { count: wardScores.length })}</span>
          </div>

          {wardScores.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">{t('cityHealth.noWardData')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-surface-border">
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3 w-16">{t('leaderboard.rank')}</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">{t('leaderboard.ward')}</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">{t('leaderboard.score')}</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3 hidden sm:table-cell">Health</th>
                    <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">{t('cityHealth.openIssues')}</th>
                  </tr>
                </thead>
                <tbody>
                  {wardScores.map((ward, i) => (
                    <motion.tr
                      key={ward.ward}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.06 }}
                      className={`border-b border-surface-border ${getRowBg(ward.score)} hover:bg-gray-50 transition-colors`}
                    >
                      <td className="px-4 py-3.5">
                        <span className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-xs font-bold ${
                          i === 0 ? 'bg-accent-500 text-white' :
                          i === 1 ? 'bg-gray-400 text-white' :
                          i === 2 ? 'bg-accent-700 text-white' :
                          'bg-gray-200 text-gray-600'
                        }`}>
                          {i + 1}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="text-sm font-medium text-gray-900">{ward.ward}</span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className="text-lg font-bold font-mono"
                          style={{ color: getHealthScoreColor(ward.score) }}
                        >
                          {ward.score}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 hidden sm:table-cell">
                        <div className="w-full max-w-[120px] h-2.5 bg-gray-200 rounded-full overflow-hidden">
                          <motion.div
                            className="h-full rounded-full"
                            style={{ backgroundColor: getHealthScoreColor(ward.score) }}
                            initial={{ width: 0 }}
                            animate={{ width: `${ward.score}%` }}
                            transition={{ duration: 0.6, delay: 0.3 + i * 0.06 }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <span className={`text-sm font-medium ${
                          ward.openIssues > 5 ? 'text-danger-500' :
                          ward.openIssues > 2 ? 'text-warning-500' :
                          'text-success-600'
                        }`}>
                          {ward.openIssues}
                        </span>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* Accountability CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mt-8 text-center"
        >
          <div className="bg-primary-900 rounded-2xl p-8 text-white relative overflow-hidden">
            <div className="absolute top-0 right-0 w-48 h-48 bg-accent-500/10 rounded-full -translate-y-1/2 translate-x-1/2" />
            <div className="relative z-10">
              <h3 className="text-xl font-display font-bold mb-2">
                {t('cityHealth.lowScoreCta')}
              </h3>
              <p className="text-gray-300 text-sm mb-6 max-w-md mx-auto">
                {t('cityHealth.lowScoreDesc')}
              </p>
              <div className="flex gap-3 justify-center">
                <Button
                  variant="accent"
                  onClick={() => window.location.href = '/report'}
                >
                  {t('cityHealth.reportIssue')}
                </Button>
                <Button
                  variant="outline"
                  className="border-gray-500 text-white hover:bg-primary-800"
                  onClick={handleShare}
                  icon={Share2}
                >
                  {t('cityHealth.sharePressure')}
                </Button>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
