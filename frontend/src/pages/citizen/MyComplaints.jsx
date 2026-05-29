import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Filter, Search, ThumbsUp, Clock, Shield, Award, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useComplaintStore } from '../../store/complaintStore';
import { useAuthStore } from '../../store/authStore';
import { gamificationAPI } from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import { CardSkeleton } from '../../components/ui/Skeleton';
import {
  getStatusLabel, getStatusColor, getSeverityColor,
  getIssueTypeLabel, getIssueTypeIcon, timeAgo,
} from '../../utils/formatters';
import { STATUSES } from '../../utils/constants';

export default function MyComplaints() {
  const { t } = useTranslation();
  const { complaints, loading, fetchMyComplaints, pagination } = useComplaintStore();
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [impact, setImpact] = useState(null);
  const [badges, setBadges] = useState([]);

  useEffect(() => {
    fetchMyComplaints({ status: activeTab, search: searchQuery });
  }, [activeTab, searchQuery, fetchMyComplaints]);

  useEffect(() => {
    if (!user) return;
    gamificationAPI.getMyImpact().then(r => setImpact(r.data.impact)).catch(() => {});
    gamificationAPI.getMyBadges().then(r => setBadges(r.data.earned || [])).catch(() => {});
  }, [user]);

  const tabs = [
    { value: '', label: t('complaints.allTab') },
    { value: 'pending', label: t('status.pending') },
    { value: 'in_progress', label: t('status.in_progress') },
    { value: 'resolved_pending_verification', label: t('status.resolved_pending_verification') },
    { value: 'verified_resolved', label: t('complaints.verifiedTab') },
  ];

  return (
    <div className="page-container">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="section-title">{t('complaints.myComplaints')}</h1>
            <p className="section-subtitle">{t('complaints.totalComplaintsLabel', { count: pagination.total })}</p>
          </div>
          {user && (
            <div className="flex items-center gap-3 bg-primary-50 border border-primary-200 rounded-xl px-4 py-2">
              <Shield size={18} className="text-primary-600" />
              <div>
                <p className="text-xs text-gray-500">{t('complaints.trustScore')}</p>
                <p className="text-lg font-bold text-primary-700">{user.trustScore}</p>
              </div>
            </div>
          )}
        </div>

        {/* Impact Score + Badges Row */}
        {impact && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 grid grid-cols-1 sm:grid-cols-3 gap-4"
          >
            <div className="bg-gradient-to-br from-primary-50 to-primary-100 border border-primary-200 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Zap size={18} className="text-primary-600" />
                <span className="text-xs font-semibold text-primary-600 uppercase tracking-wider">{t('complaints.impactScore')}</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono text-primary-700">{impact.score}</span>
                <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: impact.tierColor + '20', color: impact.tierColor }}>
                  {impact.tierLabel}
                </span>
              </div>
              <div className="flex gap-3 mt-2 text-[11px] text-gray-500">
                <span>{impact.breakdown.reports} {t('complaints.ptsReports')}</span>
                <span>{impact.breakdown.verified} {t('complaints.ptsVerified')}</span>
                <span>{impact.breakdown.upvotes} {t('complaints.ptsUpvotes')}</span>
              </div>
            </div>

            <div className="sm:col-span-2 bg-white border border-surface-border rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <Award size={18} className="text-accent-600" />
                <span className="text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  {t('complaints.badgesCount', { count: badges.length })}
                </span>
              </div>
              {badges.length === 0 ? (
                <p className="text-xs text-gray-400">{t('complaints.earnFirstBadge')}</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {badges.map((badge) => (
                    <motion.div
                      key={badge.id}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 400 }}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium"
                      style={{ backgroundColor: badge.color + '15', color: badge.color, border: '1px solid ' + badge.color + '30' }}
                      title={badge.description}
                    >
                      <span className="text-base">{badge.emoji}</span>
                      <span>{badge.name}</span>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Search */}
        <div className="relative mb-4">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="input-field pl-9"
            placeholder={t('complaints.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                activeTab === tab.value
                  ? 'bg-primary-700 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Complaints List */}
        {loading ? (
          <div className="grid gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : complaints.length === 0 ? (
          <EmptyState
            title={t('complaints.noComplaints')}
            description={activeTab ? `${t('complaints.noComplaints')}` : t('complaints.noComplaintsYet')}
          />
        ) : (
          <div className="grid gap-4">
            {complaints.map((complaint, i) => (
              <motion.div
                key={complaint._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
              >
                <Link to={`/complaint/${complaint._id}`}>
                  <div className="card group">
                    <div className="flex gap-4">
                      {complaint.media?.beforeImages?.[0]?.url && (
                        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg overflow-hidden flex-shrink-0 border border-surface-border">
                          <img
                            src={complaint.media.beforeImages[0].url}
                            alt={complaint.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h3 className="font-display font-semibold text-gray-900 truncate">{complaint.title}</h3>
                          <span className="text-xs text-gray-400 whitespace-nowrap font-mono">{complaint.complaintId}</span>
                        </div>
                        <p className="text-sm text-gray-500 line-clamp-1 mb-3">{complaint.description}</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`badge ${getStatusColor(complaint.status)}`}>
                            {getStatusLabel(complaint.status)}
                          </span>
                          <span className={`badge ${getSeverityColor(complaint.severity)}`}>
                            {getIssueTypeIcon(complaint.issueType)} {getIssueTypeLabel(complaint.issueType)}
                          </span>
                          <span className="text-xs text-gray-400 flex items-center gap-1">
                            <Clock size={12} /> {timeAgo(complaint.createdAt)}
                          </span>
                          {complaint.upvotes?.length > 0 && (
                            <span className="text-xs text-gray-400 flex items-center gap-1">
                              <ThumbsUp size={12} /> {complaint.upvotes.length}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="flex justify-center gap-2 mt-8">
            {Array.from({ length: pagination.pages }).map((_, i) => (
              <button
                key={i}
                onClick={() => fetchMyComplaints({ status: activeTab, page: i + 1 })}
                className={`w-9 h-9 rounded-lg text-sm font-medium transition-all ${
                  pagination.page === i + 1
                    ? 'bg-primary-700 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}