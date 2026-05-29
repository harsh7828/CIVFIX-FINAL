import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="bg-primary-900 text-white mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 bg-accent-500 rounded-lg flex items-center justify-center">
                <Shield size={18} className="text-white" />
              </div>
              <span className="text-xl font-display font-bold">{t('app.name')}</span>
            </div>
            <p className="text-gray-400 text-sm max-w-md">
              {t('footer.description')}
            </p>
          </div>
          <div>
            <h4 className="font-display font-semibold mb-4 text-gray-200">{t('footer.platform')}</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li><Link to="/report" className="hover:text-accent-400 transition-colors">{t('footer.reportIssue')}</Link></li>
              <li><Link to="/nearby" className="hover:text-accent-400 transition-colors">{t('footer.nearbyIssues')}</Link></li>
              <li><Link to="/health-score" className="hover:text-accent-400 transition-colors">{t('footer.cityHealthScore')}</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-display font-semibold mb-4 text-gray-200">{t('footer.contact')}</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>{t('footer.address1')}</li>
              <li>{t('footer.address2')}</li>
              <li>{t('footer.address3')}</li>
              <li className="text-accent-400">{t('footer.supportEmail')}</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-primary-700 mt-8 pt-6 text-center text-sm text-gray-500">
          <p>&copy; {new Date().getFullYear()} {t('app.name')}. {t('footer.copyright')}</p>
        </div>
      </div>
    </footer>
  );
}
