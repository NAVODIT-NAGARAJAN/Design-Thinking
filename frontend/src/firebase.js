/**
 * src/firebase.js — Firebase app initialisation + FCM token helper.
 *
 * Required VITE env vars (add to frontend/.env):
 *   VITE_FIREBASE_API_KEY
 *   VITE_FIREBASE_AUTH_DOMAIN
 *   VITE_FIREBASE_PROJECT_ID
 *   VITE_FIREBASE_MESSAGING_SENDER_ID
 *   VITE_FIREBASE_APP_ID
 *   VITE_FIREBASE_VAPID_KEY   ← from Firebase Console → Cloud Messaging → Web Push certificates
 *
 * If the env vars are not set, FCM is silently disabled (in-app notifications still work).
 */

import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Only initialise if we have at least a project ID configured
const isConfigured = !!firebaseConfig.projectId;

let app = null;
let messaging = null;

if (isConfigured) {
  try {
    app = initializeApp(firebaseConfig);
    messaging = getMessaging(app);
  } catch (err) {
    console.warn('[Firebase] Initialisation failed:', err);
  }
}

/**
 * Request notification permission and return the FCM registration token.
 * Returns null if permission denied or Firebase is not configured.
 */
export async function requestNotificationPermission() {
  if (!messaging) return null;

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.info('[FCM] Notification permission not granted.');
      return null;
    }

    const token = await getToken(messaging, {
      vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: await navigator.serviceWorker.register(
        '/firebase-messaging-sw.js'
      ),
    });

    return token || null;
  } catch (err) {
    console.warn('[FCM] Could not get token:', err);
    return null;
  }
}

/**
 * Register a foreground message handler.
 * `handler` receives the FCM payload object.
 */
export function onForegroundMessage(handler) {
  if (!messaging) return () => {};
  return onMessage(messaging, handler);
}

export { messaging };
