import { NavLink, Link, useNavigate } from 'react-router-dom';
import { Shield, Menu, X, Plus, Sun, Moon, Globe } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import { LANGUAGES } from '../../i18n/config';
import Button from '../ui/Button';

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const langRef = useRef(null);
  const { isAuthenticated, user, logout, updateLanguage } = useAuthStore();
  const { isDark, toggleTheme } = useThemeStore();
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

  // Sync i18n with user preference on login
  useEffect(() => {
    if (user?.language && user.language !== i18n.language) {
      i18n.changeLanguage(user.language);
    }
  }, [user, i18n]);

  const navItems = [
    { label: t('nav.home'), to: '/' },
    { label: t('nav.nearby'), to: '/nearby' },
    { label: t('nav.cityHealth'), to: '/health-score' },
    { label: t('nav.leaderboard'), to: '/leaderboard' },
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleLanguageChange = (code) => {
    i18n.changeLanguage(code);
    localStorage.setItem('civiq_language', code);
    setLangOpen(false);
    if (isAuthenticated) {
      updateLanguage(code);
    }
  };

  const currentLang = LANGUAGES.find((l) => l.code === i18n.language) || LANGUAGES[0];

  const navLinkClasses = ({ isActive }) =>
    `text-sm font-medium transition-all duration-200 relative pb-1 ${
      isActive
        ? 'text-primary-700 dark:text-primary-400'
        : 'text-gray-600 hover:text-primary-700 dark:text-gray-300 dark:hover:text-primary-400'
    }`;

  const activeIndicator = ({ isActive }) =>
    isActive ? (
      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-0.5 bg-primary-600 rounded-full" />
    ) : null;

  return (
    <nav className="bg-white border-b border-surface-border sticky top-0 z-40 dark:bg-gray-900 dark:border-gray-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-primary-700 rounded-lg flex items-center justify-center">
              <Shield size={18} className="text-white" />
            </div>
            <span className="text-xl font-display font-bold text-primary-800 dark:text-white">CIVFIX</span>
          </Link>

          <div className="hidden md:flex items-center gap-6">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={navLinkClasses}>
                {({ isActive }) => (
                  <>
                    {item.label}
                    {isActive && (
                      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-0.5 bg-primary-600 rounded-full" />
                    )}
                  </>
                )}
              </NavLink>
            ))}
            {isAuthenticated && (
              <NavLink to="/my-complaints" className={navLinkClasses}>
                {({ isActive }) => (
                  <>
                    {t('nav.myComplaints')}
                    {isActive && (
                      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-0.5 bg-primary-600 rounded-full" />
                    )}
                  </>
                )}
              </NavLink>
            )}
          </div>

          <div className="hidden md:flex items-center gap-3">
            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors dark:text-gray-400 dark:hover:bg-gray-800"
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>

            {/* Language Switcher */}
            <div className="relative" ref={langRef}>
              <button
                onClick={() => setLangOpen(!langOpen)}
                className="flex items-center gap-1.5 p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors dark:text-gray-400 dark:hover:bg-gray-800"
                title={t('common.language')}
              >
                <Globe size={18} />
                <span className="text-xs font-medium uppercase">{currentLang?.code}</span>
              </button>
              {langOpen && (
                <div className="absolute right-0 mt-2 w-44 bg-white rounded-lg shadow-lg border border-surface-border py-1 z-50 dark:bg-gray-800 dark:border-gray-700 max-h-64 overflow-y-auto">
                  {LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      onClick={() => handleLanguageChange(lang.code)}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 flex items-center gap-2 ${
                        i18n.language === lang.code ? 'bg-primary-50 text-primary-700 font-medium dark:bg-primary-900/30 dark:text-primary-400' : 'text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      <span>{lang.native}</span>
                      {i18n.language === lang.code && <span className="ml-auto text-xs text-primary-600 dark:text-primary-400">✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {isAuthenticated ? (
              <>
                <Link to="/report">
                  <Button variant="accent" size="sm" icon={Plus}>{t('nav.report')}</Button>
                </Link>
                {(user?.role === 'admin' || user?.role === 'department_officer') && (
                  <Link to="/admin">
                    <Button variant="outline" size="sm">{t('nav.admin')}</Button>
                  </Link>
                )}
                <div className="flex items-center gap-2 ml-2">
                  <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center dark:bg-primary-800">
                    <span className="text-sm font-medium text-primary-700 dark:text-primary-300">
                      {user?.name?.charAt(0)?.toUpperCase()}
                    </span>
                  </div>
                  <button onClick={handleLogout} className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300">
                    {t('nav.logout')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="outline" size="sm">{t('nav.login')}</Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm">{t('nav.register')}</Button>
                </Link>
              </>
            )}
          </div>

          <button className="md:hidden p-2 dark:text-gray-300" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-surface-border py-4 space-y-2 dark:border-gray-700">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `block px-3 py-2 text-sm rounded-lg transition-colors ${
                    isActive
                      ? 'bg-primary-50 text-primary-700 font-medium dark:bg-primary-900/30 dark:text-primary-400'
                      : 'text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800'
                  }`
                }
                onClick={() => setMobileOpen(false)}
              >
                {item.label}
              </NavLink>
            ))}
            {isAuthenticated && (
              <>
                <NavLink
                  to="/my-complaints"
                  className={({ isActive }) =>
                    `block px-3 py-2 text-sm rounded-lg transition-colors ${
                      isActive
                        ? 'bg-primary-50 text-primary-700 font-medium dark:bg-primary-900/30 dark:text-primary-400'
                        : 'text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800'
                    }`
                  }
                  onClick={() => setMobileOpen(false)}
                >
                  {t('nav.myComplaints')}
                </NavLink>
                <Link to="/report" className="block px-3 py-2" onClick={() => setMobileOpen(false)}>
                  <Button variant="accent" size="sm" className="w-full" icon={Plus}>{t('nav.report')}</Button>
                </Link>
                <button onClick={() => { handleLogout(); setMobileOpen(false); }} className="block w-full text-left px-3 py-2 text-sm text-gray-500 dark:text-gray-400">{t('nav.logout')}</button>
              </>
            )}
            {!isAuthenticated && (
              <div className="flex gap-2 px-3 pt-2">
                <Link to="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" size="sm" className="w-full">{t('nav.login')}</Button>
                </Link>
                <Link to="/register" className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" size="sm" className="w-full">{t('nav.register')}</Button>
                </Link>
              </div>
            )}
            {/* Mobile Language Switcher */}
            <div className="px-3">
              <div className="grid grid-cols-2 gap-1">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    onClick={() => { handleLanguageChange(lang.code); setMobileOpen(false); }}
                    className={`text-left px-3 py-2 text-sm rounded-lg flex items-center gap-2 ${
                      i18n.language === lang.code ? 'bg-primary-50 text-primary-700 font-medium dark:bg-primary-900/30 dark:text-primary-400' : 'text-gray-600 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800'
                    }`}
                  >
                    <span>{lang.native}</span>
                  </button>
                ))}
              </div>
            </div>
            {/* Mobile Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-lg dark:text-gray-300 dark:hover:bg-gray-800"
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
              {isDark ? t('common.lightMode') : t('common.darkMode')}
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}