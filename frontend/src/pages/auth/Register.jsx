import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, User, Mail, Lock, Phone, Key, Globe } from 'lucide-react';
import { useGoogleLogin } from '@react-oauth/google';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { LANGUAGES } from '../../i18n/config';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import toast from 'react-hot-toast';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', adminSecret: '', language: 'en' });
  const [isAdmin, setIsAdmin] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const { register, adminRegister, googleLogin, loading } = useAuthStore();
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 6) {
      toast.error(t('auth.passwordMin'));
      return;
    }
    try {
      if (isAdmin) {
        if (!form.adminSecret) {
          toast.error(t('auth.adminSecretRequired', 'Admin secret key is required'));
          return;
        }
        await adminRegister(form);
        toast.success('Admin account created successfully!');
        navigate('/admin');
      } else {
        await register(form);
        toast.success('Account created successfully!');
        navigate('/');
      }
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleGoogleSuccess = async (tokenResponse) => {
    setGoogleLoading(true);
    try {
      await googleLogin(tokenResponse.access_token);
      toast.success('Account created with Google!');
      navigate('/');
    } catch (err) {
      toast.error(err.message || 'Google sign-up failed');
    } finally {
      setGoogleLoading(false);
    }
  };

  const signUpWithGoogle = useGoogleLogin({
    onSuccess: handleGoogleSuccess,
    onError: () => toast.error('Google sign-up was cancelled or failed'),
  });

  return (
    <div className="min-h-screen bg-surface-page flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="flex items-center gap-2 mb-8 justify-center">
          <div className="w-10 h-10 bg-primary-700 rounded-xl flex items-center justify-center">
            <Shield size={22} className="text-white" />
          </div>
          <span className="text-2xl font-display font-bold text-primary-800">CIVFIX</span>
        </div>

        <div className="card-static p-8">
          <h2 className="text-2xl font-display font-bold text-gray-900 mb-1">{t('auth.register')}</h2>
          <p className="text-gray-500 mb-4">{isAdmin ? t('auth.setupAdmin') : t('auth.joinCommunity')}</p>

          <div className="flex bg-gray-100 rounded-lg p-1 mb-6">
            <button
              onClick={() => setIsAdmin(false)}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                !isAdmin ? 'bg-white shadow-sm text-primary-700' : 'text-gray-500'
              }`}
            >
              {t('auth.citizenTab')}
            </button>
            <button
              onClick={() => setIsAdmin(true)}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                isAdmin ? 'bg-white shadow-sm text-primary-700' : 'text-gray-500'
              }`}
            >
              {t('auth.adminTab')}
            </button>
          </div>

          {/* Google Sign-Up — citizen only */}
          {!isAdmin && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <button
                id="google-signup-btn"
                type="button"
                onClick={() => signUpWithGoogle()}
                disabled={googleLoading || loading}
                className="w-full flex items-center justify-center gap-3 px-4 py-2.5 border border-gray-300 rounded-xl bg-white hover:bg-gray-50 active:bg-gray-100 transition-all shadow-sm text-gray-700 font-medium text-sm disabled:opacity-60 disabled:cursor-not-allowed mb-4"
              >
                {googleLoading ? (
                  <svg className="animate-spin w-5 h-5 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                  </svg>
                )}
                {googleLoading ? t('auth.signingUp') : t('auth.continueGoogle')}
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="flex-1 h-px bg-gray-200" />
                <span className="text-xs text-gray-400">{t('auth.orEmail')}</span>
                <div className="flex-1 h-px bg-gray-200" />
              </div>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input label={t('auth.name')} name="name" icon={User} placeholder={t('auth.namePlaceholder', 'Enter your full name')} value={form.name} onChange={handleChange} required />
            <Input label={t('auth.email')} name="email" type="email" icon={Mail} placeholder="you@example.com" value={form.email} onChange={handleChange} required />
            <Input label={t('auth.phone')} name="phone" icon={Phone} placeholder="+91 XXXXX XXXXX" value={form.phone} onChange={handleChange} />

            {/* Language Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('common.selectLanguage')}</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Globe size={18} className="text-gray-400" />
                </div>
                <select
                  name="language"
                  value={form.language}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-sm bg-white"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>{lang.native}</option>
                  ))}
                </select>
              </div>
            </div>

            <Input label={t('auth.password')} name="password" type="password" icon={Lock} placeholder={t('auth.passwordMin')} value={form.password} onChange={handleChange} required />

            {isAdmin && (
              <Input
                label={t('auth.adminSecret')}
                name="adminSecret"
                type="password"
                icon={Key}
                placeholder={t('auth.adminSecretPlaceholder', 'Enter the admin secret key')}
                value={form.adminSecret}
                onChange={handleChange}
                required
              />
            )}

            <Button type="submit" loading={loading} className="w-full">
              {isAdmin ? t('auth.createAdminAccount') : t('auth.createAccount')}
            </Button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            {t('auth.hasAccount')}{' '}
            <Link to="/login" className="text-primary-600 font-medium hover:text-primary-700">{t('auth.signIn')}</Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
}