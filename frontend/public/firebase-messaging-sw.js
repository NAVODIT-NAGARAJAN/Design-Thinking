/**
 * firebase-messaging-sw.js
 * Firebase Cloud Messaging service worker — required for background push notifications.
 *
 * This file must be in the `public/` folder so Vite serves it at the root URL:
 *   http://localhost:5173/firebase-messaging-sw.js
 *
 * Fill in your Firebase project config values below (same as src/firebase.js).
 * You can copy them from: Firebase Console → Project Settings → General → Your apps.
 */

importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: self.VITE_FIREBASE_API_KEY || '',
  authDomain: self.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: self.VITE_FIREBASE_PROJECT_ID || '',
  messagingSenderId: self.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: self.VITE_FIREBASE_APP_ID || '',
});

const messaging = firebase.messaging();

// Handle background push messages — display an OS-level notification.
messaging.onBackgroundMessage((payload) => {
  console.log('[SW] Background FCM message received:', payload);
  const { title, body } = payload.notification || {};
  self.registration.showNotification(title || 'AgriAI Notification', {
    body: body || '',
    icon: '/vite.svg',
    badge: '/vite.svg',
  });
});
