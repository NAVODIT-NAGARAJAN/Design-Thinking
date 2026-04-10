import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from './AuthContext';
import { useLanguage } from './LanguageContext';
import { requestNotificationPermission, onForegroundMessage } from '../firebase';

const NotificationContext = createContext({
  notifications: [],
  unreadCount: 0,
  loading: false,
  markRead: async () => {},
  deleteNotification: async () => {},
  refresh: async () => {},
});

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const POLL_INTERVAL_MS = 60_000; // poll every 60 seconds

export function NotificationProvider({ children }) {
  const { farmer } = useAuth();
  const { lang } = useLanguage();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);

  const authHeaders = () => ({
    headers: {
      Authorization: `Bearer ${localStorage.getItem('access_token')}`,
      'Accept-Language': localStorage.getItem('crop_lang') || lang || 'en',
    },
  });

  // ── Fetch notifications from backend ──────────────────────────────────────
  const refresh = useCallback(async () => {
    if (!farmer) return;
    try {
      setLoading(true);
      const { data } = await axios.get(`${API}/notifications/`, authHeaders());
      setNotifications(Array.isArray(data) ? data : []);
    } catch {
      // Silently fail — don't break the UI
    } finally {
      setLoading(false);
    }
  }, [farmer, lang]);

  // ── FCM token registration ────────────────────────────────────────────────
  useEffect(() => {
    if (!farmer) return;

    (async () => {
      const token = await requestNotificationPermission();
      if (token) {
        try {
          await axios.post(
            `${API}/notifications/register-token`,
            { fcm_token: token },
            authHeaders()
          );
        } catch {
          // Non-fatal
        }
      }
    })();
  }, [farmer]);

  // ── Foreground FCM message handler ───────────────────────────────────────
  useEffect(() => {
    const unsubscribe = onForegroundMessage((payload) => {
      console.log('[FCM] Foreground message:', payload);
      refresh(); // Refresh inbox so new notification appears immediately
    });
    return unsubscribe;
  }, [refresh]);

  // ── Initial fetch + polling ───────────────────────────────────────────────
  useEffect(() => {
    if (!farmer) {
      setNotifications([]);
      return;
    }
    refresh();
    const timer = setInterval(refresh, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [farmer, refresh, lang]);

  // ── Actions ───────────────────────────────────────────────────────────────
  const markRead = async (id) => {
    try {
      await axios.put(`${API}/notifications/${id}/read`, {}, authHeaders());
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch {
      await refresh();
    }
  };

  const deleteNotification = async (id) => {
    try {
      await axios.delete(`${API}/notifications/${id}`, authHeaders());
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch {
      await refresh();
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <NotificationContext.Provider
      value={{ notifications, unreadCount, loading, markRead, deleteNotification, refresh }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
