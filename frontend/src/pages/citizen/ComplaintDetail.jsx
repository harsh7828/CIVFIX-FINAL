import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft, ThumbsUp, Camera, MapPin, Brain, Clock,
  User, CheckCircle, AlertTriangle, Upload, Building2,
  Users, TrendingUp,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { complaintsAPI } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useSocket } from '../../hooks/useSocket';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import CiviMap from '../../components/map/CiviMap';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import {
  getStatusLabel, getStatusColor, getSeverityColor, getSeverityBgColor,
  getIssueTypeLabel, getIssueTypeIcon, formatDateTime, timeAgo,
  getImpactLevelLabel, getImpactLevelColor, getImpactLevelBgColor,
  getImpactLevelIcon,
} from '../../utils/formatters';

const TIMELINE_ICONS = {
  reported: User,
  ai_analyzed: Brain,
  assigned: Building2,
  in_progress: Clock,
  resolved_pending_verification: CheckCircle,
  verified_resolved: CheckCircle,
  escalated: AlertTriangle,
  duplicate_reported: User,
  verification_failed: AlertTriangle,
  community_report: Users,
  community_report_linked: TrendingUp,
};

const TIMELINE_COLORS = {
  reported: '#3D6494',
  ai_analyzed: '#F28C2A',
  assigned: '#2D4E7A',
  in_progress: '#C47F00',
  resolved_pending_verification: '#27A85E',
  verified_resolved: '#1A5C35',
  escalated: '#D12B2B',
  community_report: '#9333EA',
  community_report_linked: '#9333EA',
};

export default function ComplaintDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [upvoting, setUpvoting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [showVerify, setShowVerify] = useState(false);
  const [verifyImage, setVerifyImage] = useState(null);
  const [verifyPreview, setVerifyPreview] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    setLoading(true);
    complaintsAPI
      .getById(id)
      .then(({ data }) => setComplaint(data.complaint))
      .catch(() => toast.error('Complaint not found'))
      .finally(() => setLoading(false));
  }, [id]);

  useSocket('complaint:updated', (data) => {
    if (data.complaint?._id === id) {
      setComplaint(data.complaint);
    }
  });

  // Real-time upvote sync — use server-computed values only (single source of truth)
  useSocket('complaint:upvote', (data) => {
    if (data.complaintId === id) {
      setComplaint((prev) => ({
        ...prev,
        upvotesCount: data.upvotesCount,
        priorityScore: data.priorityScore,
        impactLevel: data.impactLevel,
      }));
    }
  });

  const handleUpvote = async () => {
    if (!user) { toast.error('Please login to upvote'); return; }
    setUpvoting(true);
    try {
      const { data } = await complaintsAPI.upvote(id);
      // Use server-authoritative values — never compute locally
      setComplaint((prev) => ({
        ...prev,
        upvotesCount: data.upvotesCount,
        upvotes: data.upvotes,
        priorityScore: data.priorityScore,
        impactLevel: data.impactLevel,
      }));
      toast.success(data.upvoted ? 'Upvoted!' : 'Upvote removed');
    } catch {
      toast.error('Failed to upvote');
    } finally {
      setUpvoting(false);
    }
  };

  const handleVerifyUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setVerifyImage(file);
    const reader = new FileReader();
    reader.onload = (ev) => setVerifyPreview(ev.target.result);
    reader.readAsDataURL(file);
  };

  const handleVerifySubmit = async () => {
    if (!verifyImage) { toast.error('Please upload an after-photo'); return; }
    setVerifying(true);
    try {
      const formData = new FormData();
      formData.append('images', verifyImage);
      const { data } = await complaintsAPI.verify(id, formData);
      const verdict = data.verification?.verdict;
      const improvement = data.verification?.improvementPercentage ?? 0;
      const severity = data.verification?.remainingSeverity ?? 10;

      if (verdict === 'fixed') {
        toast.success(`✅ Issue verified as FIXED! (${improvement}% improvement)`);
      } else if (verdict === 'partially_fixed') {
        toast(
          `⚠️ Partially Fixed — ${improvement}% improved, severity still ${severity}/10. More work may be needed.`,
          { duration: 6000, style: { background: '#FEF3C7', color: '#92400E', fontWeight: 500 } },
        );
      } else {
        const reason = data.verification?.explanation || 'The issue does not appear to be fully resolved yet.';
        toast.error(`❌ Not resolved (${improvement}% improvement): ${reason}`, { duration: 7000 });
      }
      setComplaint(data.complaint);
      setShowVerify(false);
      setVerifyImage(null);
      setVerifyPreview(null);
    } catch (err) {
      const msg = err.response?.data?.message || 'Verification failed. Please try again.';
      toast.error(msg);
    } finally {
      setVerifying(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!complaint) return null;

  const coords = complaint.location?.coordinates?.coordinates;
  const hasCoords = coords && coords[0] !== 0 && coords[1] !== 0;
  const isUpvoted = user && complaint.upvotes?.includes(user._id);

  return (
    <div className="page-container max-w-4xl mx-auto">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        {/* Back */}
        <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-6">
          <ArrowLeft size={16} /> Back
        </button>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <span className={`badge ${getStatusColor(complaint.status)}`}>
                {getStatusLabel(complaint.status)}
              </span>
              {/* Impact Level Badge */}
              <span
                className="badge text-[11px] font-semibold"
                style={{
                  backgroundColor: getImpactLevelBgColor(complaint.impactLevel),
                  color: getImpactLevelColor(complaint.impactLevel),
                }}
              >
                {getImpactLevelIcon(complaint.impactLevel)} {getImpactLevelLabel(complaint.impactLevel)}
              </span>
              <span className="text-sm font-mono text-gray-400">{complaint.complaintId}</span>
            </div>
            <h1 className="text-2xl font-display font-bold text-gray-900">{complaint.title}</h1>
            {/* Priority Score */}
            {complaint.priorityScore !== undefined && (
              <p className="text-xs text-gray-400 mt-1">
                Priority Score: <span className="font-bold text-gray-600">{complaint.priorityScore}</span>
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              variant={isUpvoted ? 'primary' : 'outline'}
              size="sm"
              icon={ThumbsUp}
              onClick={handleUpvote}
              loading={upvoting}
            >
              {complaint.upvotesCount ?? complaint.upvotes?.length ?? 0}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Photos */}
            {complaint.media?.beforeImages?.length > 0 && (
              <Card hover={false}>
                <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider">Photos</h3>
                <div className="grid grid-cols-2 gap-3">
                  {complaint.media.beforeImages.map((img, i) => (
                    <img
                      key={i}
                      src={img.url}
                      alt={`Before ${i + 1}`}
                      className="w-full h-48 object-cover rounded-lg border border-surface-border"
                    />
                  ))}
                  {complaint.media.afterImages?.map((img, i) => (
                    <div key={`after-${i}`} className="relative">
                      <img src={img.url} alt={`After ${i + 1}`} className="w-full h-48 object-cover rounded-lg border border-success-400" />
                      <span className="absolute top-2 left-2 bg-success-600 text-white text-xs px-2 py-0.5 rounded-full">After</span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Description */}
            <Card hover={false}>
              <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider">Description</h3>
              <p className="text-gray-600 leading-relaxed">{complaint.description}</p>
            </Card>

            {/* AI Analysis */}
            {complaint.aiAnalysis?.detectedCategory && (
              <Card hover={false}>
                <h3 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wider flex items-center gap-2">
                  <Brain size={16} className="text-accent-600" /> AI Analysis
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500 mb-1">Detected Type</p>
                    <p className="font-medium text-gray-900">
                      {getIssueTypeIcon(complaint.aiAnalysis.detectedCategory)}{' '}
                      {getIssueTypeLabel(complaint.aiAnalysis.detectedCategory)}
                    </p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500 mb-1">Confidence</p>
                    <p className="font-bold text-gray-900">{((complaint.aiAnalysis.confidenceScore || 0) * 100).toFixed(0)}%</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500 mb-1">Severity Reason</p>
                    <p className="text-sm text-gray-700">{complaint.aiAnalysis.severityReason}</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500 mb-1">Estimated Age</p>
                    <p className="text-sm text-gray-700">{complaint.aiAnalysis.estimatedAge}</p>
                  </div>
                  {complaint.aiAnalysis.verificationExplanation && (
                    <div className="col-span-2 space-y-3 mt-2">
                      {/* Verdict Banner */}
                      {(() => {
                        const verdict = complaint.aiAnalysis.verificationResult;
                        const verdictStyles = verdict === 'fixed'
                          ? 'bg-success-50 border-success-200 text-success-800'
                          : verdict === 'partially_fixed'
                            ? 'bg-warning-50 border-warning-200 text-warning-800'
                            : 'bg-danger-50 border-danger-200 text-danger-800';
                        return (
                          <div className={`rounded-lg border p-3 ${verdictStyles}`}>
                            <p className="text-xs font-semibold uppercase tracking-wider mb-1">AI Verification</p>
                            <p className="font-bold text-lg capitalize">{verdict?.replace(/_/g, ' ')}</p>
                          </div>
                        );
                      })()}

                      {/* Improvement Progress Bar */}
                      {complaint.aiAnalysis.improvementPercentage != null && (
                        <div className="bg-gray-50 rounded-lg p-3">
                          <div className="flex justify-between items-center mb-1.5">
                            <p className="text-xs text-gray-500">Improvement</p>
                            <p className="text-sm font-bold text-gray-800">{complaint.aiAnalysis.improvementPercentage}%</p>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2.5">
                            <div
                              className="h-2.5 rounded-full transition-all duration-500"
                              style={{
                                width: `${complaint.aiAnalysis.improvementPercentage}%`,
                                backgroundColor:
                                  complaint.aiAnalysis.improvementPercentage >= 80 ? '#16A34A' :
                                  complaint.aiAnalysis.improvementPercentage >= 40 ? '#F28C2A' : '#D12B2B',
                              }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Remaining Severity + Confidence */}
                      <div className="grid grid-cols-2 gap-3">
                        {complaint.aiAnalysis.remainingSeverity != null && (
                          <div className="bg-gray-50 rounded-lg p-3">
                            <p className="text-xs text-gray-500 mb-1">Remaining Severity</p>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-lg text-gray-900">{complaint.aiAnalysis.remainingSeverity}</span>
                              <span className="text-xs text-gray-400">/10</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-1.5 mt-1">
                              <div
                                className="h-1.5 rounded-full"
                                style={{
                                  width: `${(complaint.aiAnalysis.remainingSeverity / 10) * 100}%`,
                                  backgroundColor:
                                    complaint.aiAnalysis.remainingSeverity <= 3 ? '#16A34A' :
                                    complaint.aiAnalysis.remainingSeverity <= 6 ? '#F28C2A' : '#D12B2B',
                                }}
                              />
                            </div>
                          </div>
                        )}
                        <div className="bg-gray-50 rounded-lg p-3">
                          <p className="text-xs text-gray-500 mb-1">AI Confidence</p>
                          <p className="font-bold text-lg text-gray-900">
                            {((complaint.aiAnalysis.confidenceScore || 0) * 100).toFixed(0)}%
                          </p>
                        </div>
                      </div>

                      {/* AI Explanation */}
                      <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
                        <p className="text-xs text-blue-500 font-semibold mb-1 flex items-center gap-1">
                          <Brain size={12} /> AI Explanation
                        </p>
                        <p className="text-sm text-blue-800 leading-relaxed">{complaint.aiAnalysis.verificationExplanation}</p>
                      </div>

                      {/* Remaining Issues */}
                      {complaint.aiAnalysis.verificationRemainingIssues && (
                        <div className="bg-amber-50 border border-amber-100 rounded-lg p-3">
                          <p className="text-xs text-amber-600 font-semibold mb-1">⚠ Remaining Issues</p>
                          <p className="text-sm text-amber-800">{complaint.aiAnalysis.verificationRemainingIssues}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            )}

            {/* Verify Fix — show for any active (non-resolved, non-rejected) complaint */}
            {!['verified_resolved', 'rejected'].includes(complaint.status) && user && (
              <Card hover={false} className="border-2 border-success-200 bg-success-50/30">
                <h3 className="text-sm font-semibold text-success-700 mb-3 uppercase tracking-wider flex items-center gap-2">
                  <Camera size={16} /> Verify the Fix
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  Upload an after-photo to let AI verify if the issue has been resolved.
                </p>
                {!showVerify ? (
                  <Button variant="accent" onClick={() => setShowVerify(true)} icon={Camera}>
                    Upload After-Photo
                  </Button>
                ) : (
                  <div className="space-y-4">
                    <div
                      className="border-2 border-dashed border-success-300 rounded-xl p-6 text-center cursor-pointer hover:bg-success-50 transition-colors"
                      onClick={() => fileRef.current?.click()}
                    >
                      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleVerifyUpload} />
                      {verifyPreview ? (
                        <img src={verifyPreview} alt="After" className="w-full max-h-48 object-contain rounded-lg" />
                      ) : (
                        <>
                          <Upload size={24} className="text-success-400 mx-auto mb-2" />
                          <p className="text-sm text-gray-600">Click to upload after-photo</p>
                        </>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button variant="accent" onClick={handleVerifySubmit} loading={verifying} icon={CheckCircle}>
                        Submit Verification
                      </Button>
                      <Button variant="outline" onClick={() => { setShowVerify(false); setVerifyImage(null); setVerifyPreview(null); }}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            )}

            {/* Timeline */}
            <Card hover={false}>
              <h3 className="text-sm font-semibold text-gray-700 mb-4 uppercase tracking-wider">Timeline</h3>
              <div className="space-y-0">
                {(complaint.timeline || []).map((entry, i) => {
                  const IconComp = TIMELINE_ICONS[entry.action] || Clock;
                  const color = TIMELINE_COLORS[entry.action] || '#718096';
                  const isLast = i === complaint.timeline.length - 1;

                  return (
                    <div key={i} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                          style={{ backgroundColor: color + '15' }}
                        >
                          <IconComp size={14} style={{ color }} />
                        </div>
                        {!isLast && <div className="w-0.5 flex-1 bg-gray-200 my-1" />}
                      </div>
                      <div className={`pb-6 ${isLast ? '' : ''}`}>
                        <p className="text-sm font-medium text-gray-900 capitalize">
                          {entry.action?.replace(/_/g, ' ')}
                        </p>
                        {entry.note && <p className="text-xs text-gray-500 mt-0.5">{entry.note}</p>}
                        <p className="text-xs text-gray-400 mt-1">
                          {formatDateTime(entry.timestamp)}
                          {entry.performedBy?.name && ` • ${entry.performedBy.name}`}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Severity */}
            <Card hover={false}>
              <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider">Severity</h3>
              <div className="flex items-center gap-3 mb-2">
                <div className="flex-1 h-3 bg-gray-100 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: getSeverityBgColor(complaint.severity) }}
                    initial={{ width: 0 }}
                    animate={{ width: `${complaint.severity * 10}%` }}
                    transition={{ duration: 0.8 }}
                  />
                </div>
                <span className="text-xl font-bold font-mono" style={{ color: getSeverityBgColor(complaint.severity) }}>
                  {complaint.severity}
                </span>
              </div>
              <p className="text-xs text-gray-500">out of 10</p>
            </Card>

            {/* Details */}
            <Card hover={false}>
              <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider">Details</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Type</span>
                  <span className="font-medium">{getIssueTypeIcon(complaint.issueType)} {getIssueTypeLabel(complaint.issueType)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Reports</span>
                  <span className="font-medium">{complaint.reportCount || 1}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Upvotes</span>
                  <span className="font-medium">{complaint.upvotesCount ?? complaint.upvotes?.length ?? 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Reported</span>
                  <span className="font-medium">{timeAgo(complaint.createdAt)}</span>
                </div>
                {complaint.assignedTo && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Department</span>
                    <span className="font-medium">{complaint.assignedTo.name}</span>
                  </div>
                )}
              </div>
            </Card>

            {/* Community Reports (Supporting Reports) */}
            {complaint.supportingReports?.length > 0 && (
              <Card hover={false}>
                <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider flex items-center gap-1">
                  <Users size={14} /> Community Reports ({complaint.supportingReports.length})
                </h3>
                <div className="space-y-3">
                  {complaint.supportingReports.map((report, i) => (
                    <div key={i} className="flex items-center gap-3 p-2 rounded-lg bg-gray-50">
                      <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-bold text-purple-700">
                          {report.reportedBy?.name?.charAt(0)?.toUpperCase() || 'U'}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {report.reportedBy?.name || 'Unknown User'}
                        </p>
                        {report.note && (
                          <p className="text-xs text-gray-500 truncate">{report.note}</p>
                        )}
                        <p className="text-xs text-gray-400 mt-0.5">
                          {timeAgo(report.timestamp)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Location */}
            <Card hover={false}>
              <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider flex items-center gap-1">
                <MapPin size={14} /> Location
              </h3>
              <p className="text-sm text-gray-600 mb-3">{complaint.location?.address || complaint.location?.ward}</p>
              {hasCoords && (
                <CiviMap
                  complaints={[complaint]}
                  center={[coords[1], coords[0]]}
                  zoom={16}
                  height="180px"
                />
              )}
            </Card>

            {/* Reporter */}
            {complaint.reportedBy && (
              <Card hover={false}>
                <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider">Reported By</h3>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                    <span className="text-sm font-bold text-primary-700">
                      {complaint.reportedBy.name?.charAt(0)?.toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{complaint.reportedBy.name}</p>
                    <p className="text-xs text-gray-500">Trust Score: {complaint.reportedBy.trustScore}</p>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
