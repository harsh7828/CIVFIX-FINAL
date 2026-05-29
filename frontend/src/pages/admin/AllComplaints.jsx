import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search, Filter, Download, ChevronDown,
  ArrowUpDown, Building2, AlertTriangle, Eye,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminAPI } from '../../services/api';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import {
  getStatusLabel, getStatusColor, getIssueTypeLabel,
  getIssueTypeIcon, timeAgo, getSeverityBgColor,
  getImpactLevelLabel, getImpactLevelColor, getImpactLevelBgColor,
  getImpactLevelIcon,
} from '../../utils/formatters';
import { ISSUE_TYPES, STATUSES, BHOPAL_WARDS } from '../../utils/constants';

export default function AllComplaints() {
  const [searchParams] = useSearchParams();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [filters, setFilters] = useState({
    status: '', issueType: '', ward: '', severity: '', sort: 'newest', search: '', dateFrom: '', dateTo: '',
  });
  const [showFilters, setShowFilters] = useState(false);
  const [assignModal, setAssignModal] = useState({ open: false, complaint: null });
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [statusModal, setStatusModal] = useState({ open: false, complaint: null });
  const [newStatus, setNewStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');

  // Initialize filters from URL query params on mount
  useEffect(() => {
    const urlStatus = searchParams.getAll('status');
    const urlIssueType = searchParams.get('issueType');
    const urlWard = searchParams.get('ward');
    const urlSeverity = searchParams.get('severity');
    const urlSort = searchParams.get('sort');
    const urlSearch = searchParams.get('search');
    const urlDateFrom = searchParams.get('dateFrom');
    const urlDateTo = searchParams.get('dateTo');

    if (urlStatus.length > 0 || urlIssueType || urlWard || urlSeverity || urlSort || urlSearch || urlDateFrom || urlDateTo) {
      setFilters((prev) => ({
        ...prev,
        status: urlStatus.length > 0 ? urlStatus.join(',') : '',
        issueType: urlIssueType || '',
        ward: urlWard || '',
        severity: urlSeverity || '',
        sort: urlSort || 'newest',
        search: urlSearch || '',
        dateFrom: urlDateFrom || '',
        dateTo: urlDateTo || '',
      }));
    }
  }, []); // Run only on mount

  useEffect(() => {
    fetchComplaints();
  }, [filters]);

  useEffect(() => {
    adminAPI.getDepartments().then(({ data }) => setDepartments(data.departments || [])).catch(() => {});
  }, []);

  const fetchComplaints = async (page = 1) => {
    setLoading(true);
    try {
      const { data } = await adminAPI.getComplaints({ ...filters, page, limit: 15 });
      setComplaints(data.complaints || []);
      setPagination(data.pagination || { total: 0, page: 1, pages: 1 });
    } catch {
      toast.error('Failed to load complaints');
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedDept || !assignModal.complaint) return;
    try {
      await adminAPI.assignComplaint(assignModal.complaint._id, { departmentId: selectedDept });
      toast.success('Complaint assigned');
      setAssignModal({ open: false, complaint: null });
      fetchComplaints(pagination.page);
    } catch {
      toast.error('Assignment failed');
    }
  };

  const handleStatusUpdate = async () => {
    if (!newStatus || !statusModal.complaint) return;
    try {
      await adminAPI.updateStatus(statusModal.complaint._id, { status: newStatus, note: statusNote });
      toast.success('Status updated');
      setStatusModal({ open: false, complaint: null });
      setNewStatus('');
      setStatusNote('');
      fetchComplaints(pagination.page);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Status update failed');
    }
  };

  const handleExport = async () => {
    try {
      const { data } = await adminAPI.exportCSV();
      const blob = new Blob([data], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'civiq-complaints-export.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Export downloaded');
    } catch {
      toast.error('Export failed');
    }
  };

  return (
    <div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-display font-bold text-gray-900">All Complaints</h1>
            <p className="text-sm text-gray-500">{pagination.total} total complaints</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" icon={Filter} onClick={() => setShowFilters(!showFilters)}>
              Filters
            </Button>
            <Button variant="outline" size="sm" icon={Download} onClick={handleExport}>
              Export CSV
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-4">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="input-field pl-9"
            placeholder="Search complaints..."
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
          />
        </div>

        {/* Filters */}
        {showFilters && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mb-4">
            <div className="card-static p-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <select
                className="input-field text-sm"
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              >
                <option value="">All Statuses</option>
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <select
                className="input-field text-sm"
                value={filters.issueType}
                onChange={(e) => setFilters({ ...filters, issueType: e.target.value })}
              >
                <option value="">All Types</option>
                {ISSUE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              <select
                className="input-field text-sm"
                value={filters.ward}
                onChange={(e) => setFilters({ ...filters, ward: e.target.value })}
              >
                <option value="">All Wards</option>
                {BHOPAL_WARDS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
              <select
                className="input-field text-sm"
                value={filters.sort}
                onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="severity">Highest Severity</option>
                <option value="priority">Highest Priority</option>
              </select>
              <input
                type="date"
                className="input-field text-sm"
                value={filters.dateFrom}
                onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
                placeholder="From Date"
              />
              <input
                type="date"
                className="input-field text-sm"
                value={filters.dateTo}
                onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
                placeholder="To Date"
              />
            </div>
          </motion.div>
        )}

        {/* Table */}
        {loading ? (
          <LoadingSpinner />
        ) : complaints.length === 0 ? (
          <EmptyState title="No complaints found" description="Try adjusting your filters" />
        ) : (
          <div className="bg-white border border-surface-border rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50 border-b border-surface-border">
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">ID</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Issue</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Type</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Severity</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Impact</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Reports</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Upvotes</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Priority</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Status</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Ward</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Time</th>
                    <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {complaints.map((c, i) => (
                    <motion.tr
                      key={c._id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.03 }}
                      className="border-b border-surface-border hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <span className="text-xs font-mono text-primary-600">{c.complaintId}</span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-gray-900 truncate max-w-[200px]">{c.title}</p>
                        <p className="text-xs text-gray-400">{c.reportedBy?.name || 'Unknown'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm">{getIssueTypeIcon(c.issueType)} {getIssueTypeLabel(c.issueType)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-bold" style={{ color: getSeverityBgColor(c.severity) }}>
                          {c.severity}/10
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {c.impactLevel ? (
                          <span
                            className="badge text-[10px] font-semibold"
                            style={{
                              backgroundColor: getImpactLevelBgColor(c.impactLevel),
                              color: getImpactLevelColor(c.impactLevel),
                            }}
                          >
                            {getImpactLevelIcon(c.impactLevel)} {getImpactLevelLabel(c.impactLevel)}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">–</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-medium text-gray-700">{c.reportCount || 1}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-gray-600">{c.upvotes?.length || 0}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-sm font-bold text-primary-700">{c.priorityScore !== undefined ? c.priorityScore : '–'}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`badge ${getStatusColor(c.status)}`}>{getStatusLabel(c.status)}</span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">{c.location?.ward || '-'}</td>
                      <td className="px-4 py-3 text-xs text-gray-400">{timeAgo(c.createdAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <Link to={`/complaint/${c._id}`}>
                            <button className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors" title="View">
                              <Eye size={14} className="text-gray-500" />
                            </button>
                          </Link>
                          <button
                            className="p-1.5 rounded-lg hover:bg-primary-50 transition-colors"
                            title="Assign"
                            onClick={() => { setSelectedDept(''); setAssignModal({ open: true, complaint: c }); }}
                          >
                            <Building2 size={14} className="text-primary-600" />
                          </button>
                          <button
                            className="p-1.5 rounded-lg hover:bg-accent-50 transition-colors"
                            title="Update Status"
                            onClick={() => { setNewStatus(''); setStatusNote(''); setStatusModal({ open: true, complaint: c }); }}
                          >
                            <ArrowUpDown size={14} className="text-accent-600" />
                          </button>
                          <button
                            className="p-1.5 rounded-lg hover:bg-danger-50 transition-colors"
                            title="Escalate"
                            onClick={async () => {
                              try {
                                await adminAPI.escalateComplaint(c._id, { note: 'Escalated by admin' });
                                toast.success('Complaint escalated');
                                fetchComplaints(pagination.page);
                              } catch { toast.error('Escalation failed'); }
                            }}
                          >
                            <AlertTriangle size={14} className="text-danger-500" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.pages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-surface-border">
                <p className="text-sm text-gray-500">
                  Showing {(pagination.page - 1) * 15 + 1}-{Math.min(pagination.page * 15, pagination.total)} of {pagination.total}
                </p>
                <div className="flex gap-1">
                  {Array.from({ length: Math.min(pagination.pages, 7) }).map((_, i) => (
                    <button
                      key={i}
                      onClick={() => fetchComplaints(i + 1)}
                      className={`w-8 h-8 rounded-lg text-xs font-medium ${
                        pagination.page === i + 1
                          ? 'bg-primary-700 text-white'
                          : 'text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </motion.div>

      {/* Assign Modal */}
      <Modal isOpen={assignModal.open} onClose={() => setAssignModal({ open: false, complaint: null })} title="Assign to Department">
        <div className="space-y-4">
          <p className="text-sm text-gray-500">Assign <strong>{assignModal.complaint?.complaintId}</strong> to a department.</p>
          <select className="input-field" value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}>
            <option value="">Select Department</option>
            {departments.map((d) => (
              <option key={d._id} value={d._id}>{d.name}</option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAssignModal({ open: false, complaint: null })}>Cancel</Button>
            <Button onClick={handleAssign} disabled={!selectedDept}>Assign</Button>
          </div>
        </div>
      </Modal>

      {/* Status Modal */}
      <Modal isOpen={statusModal.open} onClose={() => setStatusModal({ open: false, complaint: null })} title="Update Status">
        <div className="space-y-4">
          <p className="text-sm text-gray-500">
            Update status for <strong>{statusModal.complaint?.complaintId}</strong>.
            Current: <span className={`badge ${getStatusColor(statusModal.complaint?.status)}`}>{getStatusLabel(statusModal.complaint?.status)}</span>
          </p>
          <select className="input-field" value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
            <option value="">Select New Status</option>
            {STATUSES.filter((s) => s.value !== statusModal.complaint?.status).map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
          <textarea
            className="textarea-field h-20"
            placeholder="Add a note (optional)"
            value={statusNote}
            onChange={(e) => setStatusNote(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setStatusModal({ open: false, complaint: null })}>Cancel</Button>
            <Button onClick={handleStatusUpdate} disabled={!newStatus}>Update</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
