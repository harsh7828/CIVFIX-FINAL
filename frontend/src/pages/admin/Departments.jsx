import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Building2, Users, Plus, Edit, Mail, Phone, Award } from 'lucide-react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { adminAPI } from '../../services/api';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { ISSUE_TYPES } from '../../utils/constants';
import { getIssueTypeLabel, getIssueTypeIcon } from '../../utils/formatters';

export default function Departments() {
  const { t } = useTranslation();
  const [departments, setDepartments] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: '', code: '', handlesIssueTypes: [], contactEmail: '', contactPhone: '',
  });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    Promise.all([adminAPI.getDepartments(), adminAPI.getOfficers()])
      .then(([deptRes, offRes]) => {
        setDepartments(deptRes.data.departments || []);
        setOfficers(offRes.data.officers || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleCreate = async () => {
    if (!form.name || !form.code) {
      toast.error(t('admin.deptNameRequired'));
      return;
    }
    setCreating(true);
    try {
      const { data } = await adminAPI.createDepartment(form);
      setDepartments((prev) => [...prev, data.department]);
      setShowCreate(false);
      setForm({ name: '', code: '', handlesIssueTypes: [], contactEmail: '', contactPhone: '' });
      toast.success(t('admin.deptCreated'));
    } catch (err) {
      toast.error(err.response?.data?.message || t('admin.deptCreateFailed'));
    } finally {
      setCreating(false);
    }
  };

  const toggleIssueType = (type) => {
    setForm((prev) => ({
      ...prev,
      handlesIssueTypes: prev.handlesIssueTypes.includes(type)
        ? prev.handlesIssueTypes.filter((t) => t !== type)
        : [...prev.handlesIssueTypes, type],
    }));
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-display font-bold text-gray-900">{t('admin.departmentsTitle')}</h1>
            <p className="text-sm text-gray-500">{t('admin.deptCount', { deptCount: departments.length, officerCount: officers.length })}</p>
          </div>
          <Button icon={Plus} onClick={() => setShowCreate(true)}>{t('admin.addDepartment')}</Button>
        </div>

        {/* Department Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {departments.map((dept, i) => (
            <Card key={dept._id} delay={i * 0.08} hover={false}>
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-primary-100 rounded-xl flex items-center justify-center">
                    <Building2 size={24} className="text-primary-600" />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-gray-900">{dept.name}</h3>
                    <p className="text-xs font-mono text-gray-400">{dept.code}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold" style={{ color: dept.performanceScore >= 70 ? '#27A85E' : dept.performanceScore >= 50 ? '#C47F00' : '#D12B2B' }}>
                    {dept.performanceScore || 0}
                  </p>
                  <p className="text-[10px] text-gray-400 uppercase">{t('admin.performance')}</p>
                </div>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="bg-gray-50 rounded-lg p-2.5 text-center">
                  <p className="text-lg font-bold text-gray-900">{dept.totalAssigned || 0}</p>
                  <p className="text-[10px] text-gray-500">{t('admin.assigned')}</p>
                </div>
                <div className="bg-success-50 rounded-lg p-2.5 text-center">
                  <p className="text-lg font-bold text-success-600">{dept.totalResolved || 0}</p>
                  <p className="text-[10px] text-gray-500">{t('admin.resolved')}</p>
                </div>
                <div className="bg-accent-50 rounded-lg p-2.5 text-center">
                  <p className="text-lg font-bold text-accent-600">{dept.avgResolutionDays?.toFixed(1) || '0.0'}d</p>
                  <p className="text-[10px] text-gray-500">{t('admin.avgTime')}</p>
                </div>
              </div>

              {/* Handles */}
              <div className="mb-4">
                <p className="text-xs text-gray-500 mb-2">{t('admin.handles')}</p>
                <div className="flex flex-wrap gap-1.5">
                  {(dept.handlesIssueTypes || []).map((type) => (
                    <span key={type} className="text-xs px-2 py-0.5 bg-primary-50 text-primary-600 rounded-full">
                      {getIssueTypeIcon(type)} {getIssueTypeLabel(type)}
                    </span>
                  ))}
                </div>
              </div>

              {/* Contact */}
              {(dept.contact?.email || dept.contact?.phone) && (
                <div className="flex items-center gap-4 text-xs text-gray-500 border-t border-surface-border pt-3">
                  {dept.contact?.email && (
                    <span className="flex items-center gap-1"><Mail size={12} /> {dept.contact.email}</span>
                  )}
                  {dept.contact?.phone && (
                    <span className="flex items-center gap-1"><Phone size={12} /> {dept.contact.phone}</span>
                  )}
                </div>
              )}

              {/* Officers */}
              {dept.officers?.length > 0 && (
                <div className="mt-3 pt-3 border-t border-surface-border">
                  <p className="text-xs text-gray-500 mb-2 flex items-center gap-1">
                    <Users size={12} /> {t('admin.officersCount', { count: dept.officers.length })}
                  </p>
                  <div className="flex -space-x-2">
                    {dept.officers.slice(0, 5).map((officer, j) => (
                      <div
                        key={officer._id || j}
                        className="w-7 h-7 bg-primary-200 rounded-full flex items-center justify-center border-2 border-white"
                        title={officer.name}
                      >
                        <span className="text-[10px] font-bold text-primary-700">
                          {officer.name?.charAt(0)?.toUpperCase()}
                        </span>
                      </div>
                    ))}
                    {dept.officers.length > 5 && (
                      <div className="w-7 h-7 bg-gray-200 rounded-full flex items-center justify-center border-2 border-white">
                        <span className="text-[10px] font-bold text-gray-600">+{dept.officers.length - 5}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>

        {/* Officers List */}
        <Card hover={false}>
          <div className="flex items-center gap-2 mb-4">
            <Users size={18} className="text-primary-600" />
            <p className="text-sm font-semibold text-gray-700 uppercase tracking-wider">{t('admin.allOfficers')}</p>
          </div>
          <div className="space-y-3">
            {officers.map((officer, i) => (
              <motion.div
                key={officer._id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="flex items-center justify-between p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-primary-100 rounded-full flex items-center justify-center">
                    <span className="text-sm font-bold text-primary-700">{officer.name?.charAt(0)?.toUpperCase()}</span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">{officer.name}</p>
                    <p className="text-xs text-gray-400">{officer.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="px-2 py-0.5 bg-primary-50 text-primary-600 rounded-full capitalize">
                    {officer.role?.replace('_', ' ')}
                  </span>
                  {officer.department && (
                    <span className="text-gray-500">{officer.department.name || officer.department.code}</span>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </Card>
      </motion.div>

      {/* Create Department Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title={t('admin.createDeptTitle')} size="md">
        <div className="space-y-4">
          <Input label={t('admin.deptName')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('admin.deptNamePlaceholder')} />
          <Input label={t('admin.deptCode')} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder={t('admin.deptCodePlaceholder')} />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">{t('admin.handlesIssueTypes')}</label>
            <div className="flex flex-wrap gap-2">
              {ISSUE_TYPES.map((type) => (
                <button
                  key={type.value}
                  onClick={() => toggleIssueType(type.value)}
                  className={`text-xs px-3 py-1.5 rounded-full border transition-all ${
                    form.handlesIssueTypes.includes(type.value)
                      ? 'bg-primary-700 text-white border-primary-700'
                      : 'bg-white text-gray-600 border-gray-300 hover:border-primary-400'
                  }`}
                >
                  {type.icon} {type.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label={t('admin.deptEmail')} type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} placeholder={t('admin.deptEmailPlaceholder')} />
            <Input label={t('admin.deptPhone')} value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} placeholder={t('admin.deptPhonePlaceholder')} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowCreate(false)}>{t('common.cancel')}</Button>
            <Button onClick={handleCreate} loading={creating}>{t('admin.createDeptBtn')}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
