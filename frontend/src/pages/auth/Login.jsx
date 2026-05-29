import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Shield, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { useGoogleLogin } from '@react-oauth/google';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import toast from 'react-hot-toast';

export default function Login() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const { login, adminLogin, googleLogin, loading } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (isAdmin) {
        await adminLogin(email, password);
        toast.success(t('auth.welcomeAdminToast'));
        navigate('/admin');
      } else {
        await login(email, password);
        toast.success(t('auth.welcomeToast'));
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
      toast.success(t('auth.googleSignedIn'));
      navigate('/');
    } catch (err) {
      toast.error(err.message || t('auth.googleFailed'));
    } finally {
      setGoogleLoading(false);
    }
  };

  const loginWithGoogle = useGoogleLogin({
    onSuccess: handleGoogleSuccess,
    onError: () => toast.error(t('auth.googleCancelled')),
  });

  return (
    <div className="min-h-screen bg-surface-page flex">
      <div className="hidden lg:flex lg:w-1/2 bg-primary-900 items-center justify-center p-12 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          {Array.from({ length: 6 }).map((_, i) => (
            <motion.div
              key={i}
              className="absolute rounded-full bg-accent-500"
              style={{
                width: 100 + i * 60,
                height: 100 + i * 60,
                left: `${20 + i * 10}%`,
                top: `${10 + i * 12}%`,
              }}
              animate={{ scale: [1, 1.1, 1], opacity: [0.1, 0.2, 0.1] }}
              transition={{ duration: 4 + i, repeat: Infinity, ease: 'easeInOut' }}
            />
          ))}
        </div>
        <div className="relative z-10 text-white max-w-lg">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 bg-accent-500 rounded-xl flex items-center justify-center">
              <Shield size={28} className="text-white" />
            </div>
            <span className="text-3xl font-display font-bold">{t('app.name')}</span>
          </div>
          <h1 className="text-4xl font-display font-bold mb-4 leading-tight">
            {t('auth.heroHeading')}
          </h1>
          <p className="text-gray-300 text-lg">
            {t('auth.heroTagline')}
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="lg:hidden flex items-center gap-2 mb-8 justify-center">
            <div className="w-10 h-10 bg-primary-700 rounded-xl flex items-center justify-center">
              <Shield size={22} className="text-white" />
            </div>
            <span className="text-2xl font-display font-bold text-primary-800">{t('app.name')}</span>
          </div>

          <h2 className="text-2xl font-display font-bold text-gray-900 mb-1">{t('auth.welcomeBack')}</h2>
          <p className="text-gray-500 mb-8">{t('auth.signInPrompt')}</p>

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

          {/* Google Sign-In — citizen only */}
          {!isAdmin && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <button
                id="google-signin-btn"
                type="button"
                onClick={() => loginWithGoogle()}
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
                {googleLoading ? t('auth.signingIn') : t('auth.continueGoogle')}
              </button>

              <div className="flex items-center gap-3 mb-4">
                <div className="flex-1 h-px bg-gray-200" />
                <span className="text-xs text-gray-400">{t('auth.orSignInEmail')}</span>
                <div className="flex-1 h-px bg-gray-200" />
              </div>
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label={t('auth.email')}
              type="email"
              icon={Mail}
              placeholder={t('auth.enterEmail')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <div className="relative">
              <Input
                label={t('auth.password')}
                type={showPassword ? 'text' : 'password'}
                icon={Lock}
                placeholder={t('auth.enterPassword')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-[38px] text-gray-400 hover:text-gray-600"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <Button type="submit" loading={loading} className="w-full">
              {isAdmin ? t('auth.signInAsAdmin') : t('auth.signIn')}
            </Button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-6">
            {t('auth.noAccount')}{' '}
            <Link to="/register" className="text-primary-600 font-medium hover:text-primary-700">
              {t('auth.signUp')}
            </Link>
          </p>

          {isAdmin && (
            <p className="text-center text-xs text-gray-400 mt-4 font-mono">
              {t('auth.demoAdminCreds')}
            </p>
          )}
          {!isAdmin && (
            <p className="text-center text-xs text-gray-400 mt-4 font-mono">
              {t('auth.demoCitizenCreds')}
            </p>
          )}
        </motion.div>
      </div>
    </div>
  );
}
