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

// Firebase's built-in Web Push key, used when VITE_FIREBASE_VAPID_KEY is empty
// (same value as DEFAULT_VAPID_KEY inside the firebase/messaging SDK).
const FIREBASE_DEFAULT_VAPID_KEY = 'BDOU99-h67HcA6JeFXHbSNMu7e2yNNu3RzoMj8TM4W88jITfq7ZmPvIM1Iv-4_l2LxQcYwhqby2xGpWwzjfAnG4';

const base64UrlToBytes = (b64) => {
    const padded = (b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
    return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
};

// The SDK reuses whatever push subscription the browser already has, even one created
// with a different Web Push key (e.g. from the site's old Firebase project). FCM then
// can't sign pushes for it and every send fails with THIRD_PARTY_PERMISSION_DENIED.
// Drop such a subscription so getToken() makes a fresh one with the current key.
const dropMismatchedSubscription = async (registration) => {
    try {
        const subscription = await registration?.pushManager?.getSubscription();
        const current = subscription?.options?.applicationServerKey;
        if (!subscription || !current) return;
        const have = new Uint8Array(current);
        const want = base64UrlToBytes(vapidKey || FIREBASE_DEFAULT_VAPID_KEY);
        const same = have.length === want.length && have.every((b, i) => b === want[i]);
        if (!same) {
            console.log('Replacing push subscription made with an old Web Push key.');
            await subscription.unsubscribe();
        }
    } catch (err) {
        console.log('Could not check the existing push subscription.', err);
    }
};

export const requestForToken = async () => {
    try {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
            console.log('Notification permission not granted.');
            return null;
        }

        const serviceWorkerRegistration = await registerMessagingServiceWorker();
        await dropMismatchedSubscription(serviceWorkerRegistration);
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

// Firebase keeps only one foreground handler: a second onMessage() call replaces the
// first. So it is registered once here and each message goes to every listener
// (the browser pop-up in App.jsx and the bell in AdminLayout.jsx).
const messageListeners = new Set();
onMessage(messaging, (payload) => {
    messageListeners.forEach((listener) => {
        try {
            listener(payload);
        } catch (err) {
            console.error('A notification listener failed:', err);
        }
    });
});

// Returns a function that removes only this listener.
export const onMessageListener = (callback) => {
    messageListeners.add(callback);
    return () => messageListeners.delete(callback);
};

export default app;
