import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapPin, Navigation } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { complaintsAPI } from '../../services/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import CiviMap from '../../components/map/CiviMap';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import { CardSkeleton } from '../../components/ui/Skeleton';
import {
  getStatusLabel, getStatusColor, getIssueTypeLabel,
  getIssueTypeIcon, timeAgo, getSeverityBgColor,
  getImpactLevelLabel, getImpactLevelColor, getImpactLevelBgColor,
  getImpactLevelIcon,
} from '../../utils/formatters';

export default function NearbyIssues() {
  const { t } = useTranslation();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [radius, setRadius] = useState(2000);
  const { position, loading: geoLoading } = useGeolocation();

  useEffect(() => {
    if (!position) return;
    setLoading(true);
    complaintsAPI
      .getNearby({ lat: position.lat, lng: position.lng, radius })
      .then(({ data }) => {
        setComplaints(data.complaints || []);
      })
      .catch(() => setComplaints([]))
      .finally(() => setLoading(false));
  }, [position, radius]);

  if (geoLoading) return <LoadingSpinner />;

  return (
    <div className="page-container">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-gray-400 mb-4">
          <Link to="/" className="hover:text-primary-600 transition-colors">{t('nav.home')}</Link>
          <span>/</span>
          <span className="text-gray-600 font-medium">{t('nearby.title')}</span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="section-title flex items-center gap-2">
              <Navigation size={24} className="text-accent-600" />
              {t('nearby.title')}
            </h1>
            <p className="section-subtitle">
              {t('nearby.issuesWithin', { count: complaints.length, radius: radius >= 1000 ? `${radius / 1000}km` : `${radius}m` })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">{t('nearby.radius')}</span>
            {[500, 1000, 2000, 5000].map((r) => (
              <button
                key={r}
                onClick={() => setRadius(r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  radius === r
                    ? 'bg-primary-700 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {r >= 1000 ? `${r / 1000}km` : `${r}m`}
              </button>
            ))}
          </div>
        </div>

        {/* Map */}
        <div className="mb-6">
          <CiviMap
            complaints={complaints}
            center={position ? [position.lat, position.lng] : undefined}
            zoom={14}
            onMarkerClick={(c) => setSelectedComplaint(c)}
            selectedPosition={position}
            height="450px"
          />
        </div>

        {/* Selected Complaint Detail */}
        {selectedComplaint && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Link to={`/complaint/${selectedComplaint._id}`}>
              <div className="card mb-6">
                <div className="flex gap-4">
                  {selectedComplaint.media?.beforeImages?.[0]?.url && (
                    <img
                      src={selectedComplaint.media.beforeImages[0].url}
                      alt={selectedComplaint.title}
                      className="w-24 h-24 rounded-lg object-cover border border-surface-border"
                    />
                  )}
                  <div className="flex-1">
                    <h3 className="font-display font-semibold text-gray-900 mb-1">{selectedComplaint.title}</h3>
                    <p className="text-sm text-gray-500 line-clamp-2 mb-3">{selectedComplaint.description}</p>
                    <div className="flex flex-wrap gap-2">
                      <span className={`badge ${getStatusColor(selectedComplaint.status)}`}>
                        {getStatusLabel(selectedComplaint.status)}
                      </span>
                      {selectedComplaint.impactLevel && (
                        <span
                          className="badge text-[11px] font-semibold"
                          style={{
                            backgroundColor: getImpactLevelBgColor(selectedComplaint.impactLevel),
                            color: getImpactLevelColor(selectedComplaint.impactLevel),
                          }}
                        >
                          {getImpactLevelIcon(selectedComplaint.impactLevel)} {getImpactLevelLabel(selectedComplaint.impactLevel)}
                        </span>
                      )}
                      <span className="badge bg-gray-100 text-gray-600">
                        {getIssueTypeIcon(selectedComplaint.issueType)} {getIssueTypeLabel(selectedComplaint.issueType)}
                      </span>
                      <span
                        className="badge"
                        style={{
                          backgroundColor: getSeverityBgColor(selectedComplaint.severity) + '15',
                          color: getSeverityBgColor(selectedComplaint.severity),
                        }}
                      >
                        {t('nearby.severity')} {selectedComplaint.severity}/10
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          </motion.div>
        )}

        {/* List */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : complaints.length === 0 ? (
          <EmptyState
            title={t('nearby.noIssues')}
            description={t('nearby.noIssuesDesc')}
            icon={MapPin}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {complaints.map((complaint, i) => (
              <motion.div
                key={complaint._id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className="h-full"
              >
                <Link to={`/complaint/${complaint._id}`} className="block h-full">
                  <div className="card h-full flex flex-col">
                    {/* Header: title + status badge */}
                    <div className="flex items-start justify-between gap-2 mb-2 min-h-[28px]">
                      <h3 className="font-medium text-gray-900 text-sm line-clamp-2 flex-1 leading-snug">
                        {complaint.title}
                      </h3>
                      <span className={`badge flex-shrink-0 ${getStatusColor(complaint.status)}`}>
                        {getStatusLabel(complaint.status)}
                      </span>
                    </div>

                    {/* Description: clamped to 2 lines for uniform height */}
                    {complaint.description && (
                      <p className="text-xs text-gray-400 line-clamp-2 mb-2 leading-relaxed min-h-[16px]">
                        {complaint.description}
                      </p>
                    )}

                    {/* Location: clamped to 1 line */}
                    {complaint.location?.address && (
                      <p className="text-xs text-gray-500 mb-2 truncate flex items-center gap-1">
                        <MapPin size={10} className="flex-shrink-0" />
                        <span className="truncate">{complaint.location.address}</span>
                      </p>
                    )}

                    {/* Spacer pushes meta to bottom */}
                    <div className="flex-1" />

                    {/* Bottom meta row: always at the same position */}
                    <div className="flex items-center justify-between gap-2 text-xs text-gray-400 pt-2 border-t border-gray-50">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="truncate">{getIssueTypeIcon(complaint.issueType)} {getIssueTypeLabel(complaint.issueType)}</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span>{timeAgo(complaint.createdAt)}</span>
                        {complaint.impactLevel && complaint.impactLevel !== 'individual' && (
                          <span
                            className="font-semibold"
                            style={{ color: getImpactLevelColor(complaint.impactLevel) }}
                          >
                            • {getImpactLevelLabel(complaint.impactLevel)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}
