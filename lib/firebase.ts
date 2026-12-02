import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';

// Firebase web config is public by design; access is protected by Firestore security rules.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyBZx7Fz4Suovna8xxr__QSWg0KUH53FZ1M',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'tradelogview-be73a.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'tradelogview-be73a',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'tradelogview-be73a.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '1044209570971',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:1044209570971:web:20f901a4e0d585ccc7223e',
};

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Bot protection: Firebase App Check with reCAPTCHA (Google Cloud Fraud Defense). The site key is public, like the config above.
// Real browsers get a token automatically; scripts and bots without one are refused once App Check is enforced in Firebase.
const RECAPTCHA_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_KEY || '6Lc-9jwuAAAAAPhGeONCrMJM-l0rL_HyLP0lN1Hx';
if (typeof window !== 'undefined' && RECAPTCHA_KEY) {
  try {
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) (self as any).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_KEY), isTokenAutoRefreshEnabled: true });
  } catch (e) { console.warn('App Check', e); }
}
