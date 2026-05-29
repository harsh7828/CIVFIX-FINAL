import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, Camera, Brain, CheckCircle, ArrowRight, TrendingUp, Users, MapPin, Award, Clock, AlertTriangle, Activity } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { analyticsAPI } from '../../services/api';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Skeleton from '../../components/ui/Skeleton';
import { getHealthScoreColor, formatNumber } from '../../utils/formatters';

function AnimatedCounter({ value, duration = 1.5 }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let start = 0;
    const end = parseInt(value) || 0;
    if (end === 0) return;
    const step = end / (duration * 60);
    const timer = setInterval(() => {
      start += step;
      if (start >= end) { setCount(end); clearInterval(timer); }
      else setCount(Math.floor(start));
    }, 1000 / 60);
    return () => clearInterval(timer);
  }, [value, duration]);
  return <span>{formatNumber(count)}</span>;
}

function StatCard({ icon: Icon, label, value, color, loading }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-gray-50 ${color}`}>
          <Icon size={20} />
        </div>
        <div>
          {loading ? (
            <Skeleton variant="text" className="h-7 w-16 mb-1" />
          ) : (
            <p className="text-2xl font-display font-bold text-gray-900 count-up">
              <AnimatedCounter value={value} />
            </p>
          )}
          <p className="text-xs text-gray-500">{label}</p>
        </div>
      </div>
    </motion.div>
  );
}

function StatSkeleton() {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 * i }}>
          <div className="flex items-center gap-3 animate-pulse">
            <div className="w-10 h-10 rounded-lg bg-gray-100" />
            <div className="space-y-2">
              <div className="skeleton h-7 w-16" />
              <div className="skeleton h-3 w-20" />
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

export default function Home() {
  const { t } = useTranslation();
  const [stats, setStats] = useState(null);
  const [healthData, setHealthData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(false);
    Promise.all([
      analyticsAPI.getCity(),
      analyticsAPI.getHealthScore(),
    ])
      .then(([cityRes, healthRes]) => {
        setStats(cityRes.data);
        setHealthData(healthRes.data);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  const steps = [
    { icon: Camera, title: t('home.step1Title'), desc: t('home.step1DescNew'), color: '#F28C2A' },
    { icon: Brain, title: t('home.step2Title'), desc: t('home.step2DescNew'), color: '#3D6494' },
    { icon: Users, title: t('home.step3Title'), desc: t('home.step3DescNew'), color: '#C47F00' },
    { icon: CheckCircle, title: t('home.step4Title'), desc: t('home.step4DescNew'), color: '#27A85E' },
  ];

  const s = stats?.summary || {};
  const statItems = [
    { label: t('home.totalIssues'), value: s.total, icon: MapPin, color: 'text-primary-600' },
    { label: t('home.pending'), value: (s.pending || 0) + (s.inProgress || 0), icon: Clock, color: 'text-warning-600' },
    { label: t('home.resolved'), value: (s.resolved || 0) + (s.verified || 0), icon: CheckCircle, color: 'text-success-600' },
    { label: t('home.communityIssues'), value: s.communityIssues, icon: Users, color: 'text-accent-600' },
    { label: t('home.escalated'), value: s.escalated, icon: AlertTriangle, color: 'text-danger-600' },
    { label: t('home.cityScore'), value: s.cityScore || healthData?.cityScore, icon: Award, color: 'text-accent-700' },
  ];

  return (
    <div>
      {/* Hero */}
      <section className="relative bg-primary-900 overflow-hidden">
        <div className="absolute inset-0">
          {Array.from({ length: 8 }).map((_, i) => (
            <motion.div
              key={i}
              className="absolute rounded-full"
              style={{
                width: 50 + i * 40,
                height: 50 + i * 40,
                background: `radial-gradient(circle, rgba(242,140,42,${0.06 + i * 0.01}) 0%, transparent 70%)`,
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
              }}
              animate={{
                y: [0, -20, 0],
                x: [0, 10, 0],
                scale: [1, 1.05, 1],
              }}
              transition={{ duration: 6 + i * 0.5, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <div className="inline-flex items-center gap-2 bg-accent-500/10 border border-accent-500/20 rounded-full px-4 py-1.5 text-accent-300 text-sm font-medium mb-6">
              <Award size={14} /> {t('home.indiaFirst')}
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold text-white mb-6 leading-tight max-w-3xl">
              {t('home.heroLine1')}<br />
              <span className="text-accent-400">{t('home.heroLine2')}</span>
            </h1>
            <p className="text-lg text-gray-300 max-w-2xl mb-8">
              {t('home.heroDesc')}
            </p>
            <div className="flex flex-wrap gap-4">
              <Link to="/report">
                <Button variant="accent" size="lg" icon={Camera}>{t('home.reportIssue')}</Button>
              </Link>
              <Link to="/health-score">
                <Button variant="outline" size="lg" className="border-gray-500 text-white hover:bg-primary-800">
                  {t('home.viewCityScore')} <ArrowRight size={16} />
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Live Stats Bar */}
      <section className="bg-white border-b border-surface-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {loading ? (
            <StatSkeleton />
          ) : error ? (
            <div className="text-center py-4 text-sm text-gray-400">
              Unable to load statistics. Please check your connection.
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
              {statItems.map((stat, i) => (
                <StatCard
                  key={i}
                  icon={stat.icon}
                  label={stat.label}
                  value={stat.value ?? 0}
                  color={stat.color}
                  loading={false}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 bg-surface-page">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-display font-bold text-gray-900 mb-3">{t('home.howCiviqWorks')}</h2>
            <p className="text-gray-500 max-w-lg mx-auto">{t('home.howSubtitle')}</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-0 relative">
            {/* Connector line — desktop only */}
            <div className="hidden md:block absolute top-12 left-[12.5%] right-[12.5%] h-px bg-gradient-to-r from-transparent via-gray-200 to-transparent z-0" />
            {steps.map((step, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 * i }}
                className="relative z-10 px-3"
              >
                <Card delay={0.15 * i} className="text-center relative">
                  {/* Step number connector dot */}
                  <div
                    className="hidden md:flex absolute -top-3 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full border-2 border-white items-center justify-center text-white text-xs font-bold shadow-md"
                    style={{ backgroundColor: step.color }}
                  >
                    {i + 1}
                  </div>
                  <div className="absolute top-4 right-4 text-4xl font-display font-bold text-gray-100">
                    {String(i + 1).padStart(2, '0')}
                  </div>
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 mt-2"
                    style={{ backgroundColor: step.color + '15', color: step.color }}
                  >
                    <step.icon size={26} />
                  </div>
                  <h3 className="text-lg font-display font-semibold text-gray-900 mb-2">{step.title}</h3>
                  <p className="text-sm text-gray-500">{step.desc}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Ward Health Preview */}
      {healthData?.wardScores?.length > 0 && (
        <section className="py-16 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl font-display font-bold text-gray-900">{t('home.wardHealthTitle')}</h2>
                <p className="text-sm text-gray-500 mt-1">{t('home.wardHealthSubtitle')}</p>
              </div>
              <Link to="/health-score" className="text-sm text-primary-600 font-medium hover:text-primary-700 flex items-center gap-1">
                {t('home.viewAll')} <ArrowRight size={14} />
              </Link>
            </div>
            <div className="space-y-3">
              {healthData.wardScores.slice(0, 5).map((ward, i) => (
                <motion.div key={ward.ward} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 * i }}>
                  <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl">
                    <span className="text-sm font-medium text-gray-600 w-20">{ward.ward}</span>
                    <div className="flex-1 h-3 bg-gray-200 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ backgroundColor: getHealthScoreColor(ward.score) }}
                        initial={{ width: 0 }}
                        animate={{ width: `${ward.score}%` }}
                        transition={{ duration: 0.8, delay: 0.1 * i }}
                      />
                    </div>
                    <span className="text-sm font-bold w-10 text-right" style={{ color: getHealthScoreColor(ward.score) }}>
                      {ward.score}
                    </span>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="py-20 bg-primary-900 relative overflow-hidden">
        <div className="absolute inset-0 opacity-5">
          <div className="absolute top-10 left-10 w-40 h-40 rounded-full border-2 border-accent-500" />
          <div className="absolute bottom-10 right-20 w-60 h-60 rounded-full border border-accent-500" />
        </div>
        <div className="relative max-w-3xl mx-auto px-4 text-center">
          <h2 className="text-3xl md:text-4xl font-display font-bold text-white mb-4">
            {t('home.ctaTitle')}
          </h2>
          <p className="text-gray-300 text-lg mb-8">
            {t('home.ctaDesc')}
          </p>
          <Link to="/report">
            <Button variant="accent" size="lg" icon={Camera}>{t('home.ctaButton')}</Button>
          </Link>
        </div>
      </section>
    </div>
  );
}