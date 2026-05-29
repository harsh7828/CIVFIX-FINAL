import { NavLink, useNavigate } from 'react-router-dom';
import { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard, FileText, Map, BarChart3, Building2,
  Heart, LogOut, ChevronLeft, ChevronRight, Shield, Globe,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { LANGUAGES } from '../../i18n/config';

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef(null);
  const { user, logout, updateLanguage } = useAuthStore();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  // Close language dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (langRef.current && !langRef.current.contains(e.target)) {
        setLangOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLanguageChange = (code) => {
    i18n.changeLanguage(code);
    localStorage.setItem('civiq_language', code);
    setLangOpen(false);
    if (user) {
      updateLanguage(code);
    }
  };

  const menuItems = [
    { label: t('nav.dashboard'), icon: LayoutDashboard, to: '/admin' },
    { label: t('nav.allComplaints'), icon: FileText, to: '/admin/complaints' },
    { label: t('nav.issueMap'), icon: Map, to: '/admin/map' },
    { label: t('nav.analytics'), icon: BarChart3, to: '/admin/analytics' },
    { label: t('nav.departments'), icon: Building2, to: '/admin/departments' },
    { label: t('nav.cityHealth'), icon: Heart, to: '/admin/health-score' },
  ];

  const currentLang = LANGUAGES.find((l) => l.code === i18n.language) || LANGUAGES[0];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside
      className={`fixed top-0 left-0 h-screen bg-primary-900 text-white z-50 transition-all duration-300 flex flex-col ${
        collapsed ? 'w-16' : 'w-60'
      }`}
    >
      <div className="flex items-center gap-2 px-4 h-16 border-b border-primary-700">
        <div className="w-8 h-8 bg-accent-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <Shield size={18} className="text-white" />
        </div>
        {!collapsed && <span className="text-lg font-display font-bold">CIVFIX Admin</span>}
      </div>

      <nav className="flex-1 py-4 sidebar-scroll">
        {menuItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/admin'}
            className={({ isActive }) =>
              `flex items-center gap-3 mx-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-primary-700 text-white border-l-[3px] border-accent-500'
                  : 'text-gray-300 hover:bg-primary-800 hover:text-white'
              }`
            }
          >
            <item.icon size={20} className="flex-shrink-0" />
            {!collapsed && <span>{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-primary-700 p-3">
        {/* Language Switcher in Sidebar Footer */}
        <div className="relative mb-2" ref={langRef}>
          <button
            onClick={() => setLangOpen(!langOpen)}
            className="flex items-center gap-2 px-3 py-2 text-sm text-gray-300 hover:text-white hover:bg-primary-800 rounded-lg transition-colors w-full"
            title={t('common.language')}
          >
            <Globe size={16} />
            {!collapsed && <span>{currentLang?.native}</span>}
          </button>
          {langOpen && (
            <div className={`absolute bottom-full left-0 mb-1 w-44 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50 max-h-48 overflow-y-auto ${collapsed ? 'left-14' : ''}`}>
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => handleLanguageChange(lang.code)}
                  className={`w-full text-left px-3 py-1.5 text-sm hover:bg-gray-50 flex items-center gap-2 ${
                    i18n.language === lang.code ? 'bg-primary-50 text-primary-700 font-medium' : 'text-gray-700'
                  }`}
                >
                  <span>{lang.native}</span>
                  {i18n.language === lang.code && <span className="ml-auto text-xs text-primary-600">✓</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        {!collapsed && user && (
          <div className="flex items-center gap-3 mb-3 px-2">
            <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center flex-shrink-0">
              <span className="text-sm font-medium">{user.name?.charAt(0)?.toUpperCase()}</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{user.name}</p>
              <p className="text-xs text-gray-400 truncate">{user.role}</p>
            </div>
          </div>
        )}
        <div className="flex items-center justify-between">
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-3 py-2 text-sm text-gray-300 hover:text-white hover:bg-primary-800 rounded-lg transition-colors w-full"
          >
            <LogOut size={18} />
            {!collapsed && <span>{t('nav.logout')}</span>}
          </button>
        </div>
      </div>

      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-3 top-20 w-6 h-6 bg-primary-700 border border-primary-600 rounded-full flex items-center justify-center hover:bg-primary-600 transition-colors"
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>
    </aside>
  );
}
