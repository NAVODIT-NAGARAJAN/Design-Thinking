import { Outlet, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LanguageSwitcher from './LanguageSwitcher';
import { useNotifications } from '../context/NotificationContext';
import { Bell } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function Layout() {
  const { farmer, logout } = useAuth();
  const navigate = useNavigate();
  const { unreadCount } = useNotifications();
  const { t } = useLanguage();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  if (!farmer) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <header className="bg-white shadow">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
            <h1 className="text-2xl font-bold text-green-600">AgriAI</h1>
            <LanguageSwitcher />
          </div>
        </header>
        <main className="flex-grow flex items-center justify-center p-4">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-green-700 text-white flex flex-col">
        <div className="p-4 text-2xl font-bold border-b border-green-600">
          AgriAI
        </div>
        <nav className="flex-1 p-4 space-y-2">
          <Link to="/" className="block py-2.5 px-4 rounded hover:bg-green-600 transition">{t('dashboard')}</Link>
          <Link to="/profile" className="block py-2.5 px-4 rounded hover:bg-green-600 transition">{t('profile')}</Link>
          <Link to="/farm-crop" className="block py-2.5 px-4 rounded hover:bg-green-600 transition">{t('navFarmCrop')}</Link>
          <Link to="/soil-health" className="block py-2.5 px-4 rounded hover:bg-green-600 transition">{t('soilHealth')}</Link>
          <Link to="/weather" className="block py-2.5 px-4 rounded hover:bg-green-600 transition">{t('weather')}</Link>
          <Link to="/predict" className="block py-2.5 px-4 rounded hover:bg-green-600 transition">{t('navYieldPrediction')}</Link>
          <Link to="/recommendations" className="block py-2.5 px-4 rounded hover:bg-green-600 transition">{t('recommendations')}</Link>
          <Link to="/analytics" className="block py-2.5 px-4 rounded hover:bg-green-600 transition">📊 {t('navAnalytics')}</Link>
          <Link to="/notifications" className="flex items-center justify-between py-2.5 px-4 rounded hover:bg-green-600 transition">
            <span>{t('navNotifications')}</span>
            {unreadCount > 0 && (
              <span className="bg-red-500 text-white text-xs font-bold rounded-full min-w-[20px] h-5 flex items-center justify-center px-1">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </Link>
        </nav>
        <div className="p-4 border-t border-green-600">
          <button onClick={handleLogout} className="w-full text-left py-2 px-4 rounded hover:bg-green-600 transition">
            {t('logout')}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        <header className="bg-white shadow">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
            <h2 className="text-xl font-semibold text-gray-800">{t('welcomeUser')} {farmer.full_name}</h2>
            <div className="flex items-center gap-3">
              {/* Bell icon with unread badge */}
              <Link to="/notifications" className="relative p-2 rounded-lg hover:bg-gray-100 transition" title="Notifications">
                <Bell className="w-5 h-5 text-gray-600" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-xs font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-0.5 leading-none">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Link>
              <LanguageSwitcher />
            </div>
          </div>
        </header>
        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
