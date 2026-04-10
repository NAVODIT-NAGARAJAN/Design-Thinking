import { useState } from 'react';
import axios from 'axios';
import { Bell, CheckCheck, Trash2, Zap, RefreshCw } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';

function formatDate(dateStr) {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return dateStr;
  }
}

export default function Notifications() {
  const { notifications, unreadCount, loading, markRead, deleteNotification, refresh } = useNotifications();
  const { farmer } = useAuth();
  const { t, lang } = useLanguage();

  const [farms, setFarms] = useState([]);
  const [selectedFarm, setSelectedFarm] = useState('');
  const [triggering, setTriggering] = useState(false);
  const [triggerMsg, setTriggerMsg] = useState(null);
  const [farmsLoaded, setFarmsLoaded] = useState(false);

  const TYPE_META = {
    weather_alert: { label: t('weatherAlert'), icon: '🌦️', bg: 'bg-blue-50', border: 'border-blue-200', badge: 'bg-blue-100 text-blue-700', dot: 'bg-blue-500' },
    pest_warning: { label: t('pestWarning'), icon: '🐛', bg: 'bg-red-50', border: 'border-red-200', badge: 'bg-red-100 text-red-700', dot: 'bg-red-500' },
    irrigation_reminder: { label: t('irrigationDrop'), icon: '💧', bg: 'bg-cyan-50', border: 'border-cyan-200', badge: 'bg-cyan-100 text-cyan-700', dot: 'bg-cyan-500' },
    fertilizer_suggestion: { label: t('fertilizerSugg'), icon: '🌿', bg: 'bg-green-50', border: 'border-green-200', badge: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
  };

  const loadFarms = async () => {
    if (farmsLoaded) return;
    try {
      const { data } = await axios.get(`${API}/farms/`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('access_token')}`,
          'Accept-Language': localStorage.getItem('crop_lang') || lang || 'en',
        },
      });
      setFarms(Array.isArray(data) ? data : []);
      if (data.length > 0) setSelectedFarm(data[0].id);
      setFarmsLoaded(true);
    } catch {
      setFarmsLoaded(true);
    }
  };

  const handleTrigger = async () => {
    if (!selectedFarm) return;
    setTriggering(true);
    setTriggerMsg(null);
    try {
      const { data } = await axios.post(
        `${API}/notifications/trigger/${selectedFarm}`,
        {},
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem('access_token')}`,
            'Accept-Language': localStorage.getItem('crop_lang') || lang || 'en',
          },
        }
      );
      const count = Array.isArray(data) ? data.length : 0;
      setTriggerMsg(
        count === 0 ? t('triggerSafe') : count + ' ' + t('triggerSuccess')
      );
      await refresh();
    } catch (err) {
      setTriggerMsg(t('triggerFail'));
    } finally {
      setTriggering(false);
    }
  };

  const handleMarkAllRead = async () => {
    const unread = notifications.filter((n) => !n.is_read);
    await Promise.all(unread.map((n) => markRead(n.id)));
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
            <Bell className="w-5 h-5 text-green-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-800">{t('pageTitleNotifs')}</h1>
            <p className="text-sm text-gray-500">
              {unreadCount > 0 ? `${unreadCount} ${t('unreadNotifs')}` : t('allCaughtUp')} ·{' '}
              {notifications.length} {t('totalNotifs')}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 transition"
            >
              <CheckCheck className="w-4 h-4" />
              {t('markAllRead')}
            </button>
          )}
          <button
            onClick={refresh}
            disabled={loading}
            className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {t('refreshBtn')}
          </button>
        </div>
      </div>

      <div
        className="bg-gradient-to-r from-green-600 to-emerald-500 rounded-2xl p-5 text-white shadow-md cursor-pointer"
        onMouseEnter={loadFarms}
        onClick={loadFarms}
      >
        <div className="flex items-center gap-2 mb-3">
          <Zap className="w-5 h-5" />
          <h2 className="font-semibold text-lg">{t('triggerSmartNotifs')}</h2>
        </div>
        <p className="text-green-100 text-sm mb-4">
          {t('triggerDesc')}
        </p>
        <div className="flex flex-wrap gap-3 items-center">
          {farmsLoaded && farms.length > 0 ? (
            <select
              value={selectedFarm}
              onChange={(e) => setSelectedFarm(e.target.value)}
              className="bg-white/20 border border-white/30 text-white rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-white/50 min-w-[160px]"
              onClick={(e) => e.stopPropagation()}
            >
              {farms.map((f) => (
                <option key={f.id} value={f.id} className="text-gray-800">
                  {f.name}
                </option>
              ))}
            </select>
          ) : farmsLoaded && farms.length === 0 ? (
            <span className="text-green-100 text-sm">{t('noFarmsFound')}</span>
          ) : (
            <span className="text-green-100 text-sm">{t('clickToLoadFarms')}</span>
          )}

          <button
            onClick={(e) => {
              e.stopPropagation();
              handleTrigger();
            }}
            disabled={triggering || !selectedFarm}
            className="flex items-center gap-2 bg-white text-green-700 font-semibold px-4 py-1.5 rounded-lg text-sm hover:bg-green-50 transition disabled:opacity-60"
          >
            {triggering ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
            {triggering ? t('analyzingBtn') : t('runAnalysisBtn')}
          </button>
        </div>

        {triggerMsg && <p className="mt-3 text-sm bg-white/20 rounded-lg px-3 py-2">{triggerMsg}</p>}
      </div>

      {loading && notifications.length === 0 ? (
        <div className="flex justify-center py-16">
          <RefreshCw className="w-8 h-8 text-gray-300 animate-spin" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="text-center py-20">
          <div className="text-6xl mb-4">🔔</div>
          <h3 className="text-xl font-semibold text-gray-700 mb-2">{t('noNotificationsYet')}</h3>
          <p className="text-gray-400 text-sm max-w-sm mx-auto">
            {t('checkFarmInstruct')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((notif) => {
            const meta = TYPE_META[notif.type] || TYPE_META.weather_alert;
            return (
              <div
                key={notif.id}
                className={`relative rounded-xl border p-4 transition-all ${meta.bg} ${meta.border} ${
                  notif.is_read ? 'opacity-70' : ''
                }`}
              >
                {!notif.is_read && <span className={`absolute top-4 right-4 w-2.5 h-2.5 rounded-full ${meta.dot}`} />}
                <div className="flex items-start gap-3">
                  <span className="text-2xl leading-none mt-0.5">{meta.icon}</span>
                  <div className="flex-1 min-w-0 pr-6">
                    <div className="flex items-center flex-wrap gap-2 mb-1">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${meta.badge}`}>
                        {meta.label}
                      </span>
                      <span className="text-xs text-gray-400">{formatDate(notif.sent_at)}</span>
                    </div>
                    <h3 className="font-semibold text-gray-800 text-sm mb-0.5">{notif.title}</h3>
                    <p className="text-sm text-gray-600 leading-relaxed">{notif.body}</p>
                  </div>
                </div>
                <div className="mt-3 flex gap-2 justify-end">
                  {!notif.is_read && (
                    <button
                      onClick={() => markRead(notif.id)}
                      className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 transition"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      {t('markReadBtn')}
                    </button>
                  )}
                  <button
                    onClick={() => deleteNotification(notif.id)}
                    className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-500 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('deleteBtn')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
