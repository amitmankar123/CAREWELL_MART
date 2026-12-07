import { initializeApp } from "firebase/app";
import { getMessaging, getToken, onMessage } from "firebase/messaging";

const env = import.meta.env;

export const firebaseConfig = {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
    measurementId: env.VITE_FIREBASE_MEASUREMENT_ID
};

// Empty -> undefined so Firebase falls back to its default Web Push key
const vapidKey = env.VITE_FIREBASE_VAPID_KEY || undefined;

const app = initializeApp(firebaseConfig);
const messaging = getMessaging(app);

// The service worker lives in /public and can't read import.meta.env,
// so the config is handed to it through the registration URL.
let swRegistrationPromise = null;
export const registerMessagingServiceWorker = () => {
    if (!('serviceWorker' in navigator)) return Promise.resolve(null);
    if (!swRegistrationPromise) {
        const params = new URLSearchParams(
            Object.entries(firebaseConfig).filter(([, v]) => v)
        );
        swRegistrationPromise = navigator.serviceWorker
            .register(`/firebase-messaging-sw.js?${params}`)
            .then((registration) => {
                console.log('FCM Service Worker registered with scope:', registration.scope);
                return registration;
            })
            .catch((err) => {
                console.error('FCM Service Worker registration failed:', err);
                swRegistrationPromise = null;
                return null;
            });
    }
    return swRegistrationPromise;
};

export const requestForToken = async () => {
    try {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
            console.log('Notification permission not granted.');
            return null;
        }

        const serviceWorkerRegistration = await registerMessagingServiceWorker();
        const currentToken = await getToken(messaging, {
            vapidKey,
            ...(serviceWorkerRegistration && { serviceWorkerRegistration })
        });
        if (currentToken) {
            console.log('Got FCM Token:', currentToken);
            return currentToken;
        } else {
            console.log('No registration token available. Request permission to generate one.');
            return null;
        }
    } catch (err) {
        console.log('An error occurred while retrieving token. ', err);
        return null;
    }
};

export const getMessagingInstance = () => messaging;
export const onMessageListener = (callback) => onMessage(messaging, callback);

export default app;
