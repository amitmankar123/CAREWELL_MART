import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { ShopProvider, useShop } from './context/ShopContext';

// User Module Imports (core components)
import Navbar from './components/user/Navbar';
import Home from './components/user/Home';
import AboutSection from './components/user/AboutSection';
import Contact from './components/user/Contact';
import Shop from './components/user/Shop';
import Wishlist from './components/user/Wishlist';
import Checkout from './components/user/Checkout';
import TrackOrder from './components/user/TrackOrder';
import Footer from './components/user/Footer';
import CartDrawer from './components/user/CartDrawer';
import Auth from './components/user/Auth';
import Profile from './components/user/Profile';
import BlogSection from './components/user/BlogSection';
import Offers from './components/user/Offers';
import ProductDetail from './components/user/ProductDetail';
import Bag from './components/user/Bag';
import UserOrders from './components/user/UserOrders';
import ScrollToTop from './components/user/ScrollToTop';
import RaiseTicket from './components/user/RaiseTicket';
import CategoriesPage from './components/user/CategoriesPage';
import BottomTabBar, { showsTabBar } from './components/user/app/BottomTabBar';

// Policy Imports - Dynamic imports to reduce initial bundle
const PrivacyPolicy = lazy(() => import('./components/user/policies/PrivacyPolicy'));
const ReturnPolicy = lazy(() => import('./components/user/policies/ReturnPolicy'));
const TermsAndConditions = lazy(() => import('./components/user/policies/TermsAndConditions'));
const CancelPolicy = lazy(() => import('./components/user/policies/CancelPolicy'));
const ShippingPolicy = lazy(() => import('./components/user/policies/ShippingPolicy'));

// Admin Module Imports - Dynamic imports
const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard'));
const AdminProducts = lazy(() => import('./components/admin/AdminProducts'));
const CategoryExplorer = lazy(() => import('./components/admin/categories/CategoryExplorer'));
const CategoryLevelPage = lazy(() => import('./components/admin/categories/CategoryLevelPage'));
const AdminCategoryVisibility = lazy(() => import('./components/admin/AdminCategoryVisibility'));
const AdminUsers = lazy(() => import('./components/admin/AdminUsers'));
const AdminOrders = lazy(() => import('./components/admin/AdminOrders'));
const AdminFinance = lazy(() => import('./components/admin/AdminFinance'));
const AdminBanners = lazy(() => import('./components/admin/AdminBanners'));
const AdminSettings = lazy(() => import('./components/admin/AdminSettings'));
const AdminLayout = lazy(() => import('./components/admin/AdminLayout'));
const AdminComingSoon = lazy(() => import('./components/admin/AdminComingSoon'));
const AdminInventory = lazy(() => import('./components/admin/AdminInventory'));
const AdminCoupons = lazy(() => import('./components/admin/AdminCoupons'));
const AdminMarketing = lazy(() => import('./components/admin/AdminMarketing'));
const AdminOfferSections = lazy(() => import('./components/admin/AdminOfferSections'));
const AdminBrandSpotlight = lazy(() => import('./components/admin/AdminBrandSpotlight'));
const AdminNotifications = lazy(() => import('./components/admin/AdminNotifications'));
const AdminReturns = lazy(() => import('./components/admin/AdminReturns'));
const AdminReplacements = lazy(() => import('./components/admin/AdminReplacements'));
const AdminReviews = lazy(() => import('./components/admin/AdminReviews'));
const AdminSupport = lazy(() => import('./components/admin/AdminSupport'));
const AdminLogistics = lazy(() => import('./components/admin/AdminLogistics'));
const AdminLocations = lazy(() => import('./components/admin/AdminLocations'));

import { FiBox, FiRotateCcw, FiRefreshCw, FiTag, FiShoppingBag, FiUsers } from 'react-icons/fi';

// Loading component for lazy routes
const Loading = () => (
  <div className="min-h-screen flex items-center justify-center bg-white">
    <div className="text-center">
      <div className="inline-block h-10 w-10 rounded-full border-[3px] border-primary/20 border-t-primary animate-spin"></div>
      <p className="mt-4 text-ink-muted font-medium">Loading…</p>
    </div>
  </div>
);

const UserRoutes = () => {
  const { pathname } = useLocation();
  return (
    <>
      <CartDrawer />
      <div className="min-h-screen bg-white flex flex-col">
        <Navbar />
        <main className={`flex-1 ${showsTabBar(pathname) ? 'pb-tabbar' : ''}`}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<AboutSection />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/shop" element={<Shop />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/wishlist" element={<Wishlist />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/track-order" element={<TrackOrder />} />
            <Route path="/blog" element={<BlogSection />} />
            <Route path="/offers" element={<Offers />} />
            <Route path="/login" element={<Auth />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/orders" element={<UserOrders />} />
            <Route path="/product/:id" element={<ProductDetail />} />
            <Route path="/bag" element={<Bag />} />
            <Route path="/privacy-policy" element={<Suspense fallback={<Loading />}><PrivacyPolicy /></Suspense>} />
            <Route path="/return-policy" element={<Suspense fallback={<Loading />}><ReturnPolicy /></Suspense>} />
            <Route path="/terms-conditions" element={<Suspense fallback={<Loading />}><TermsAndConditions /></Suspense>} />
            <Route path="/cancellation-policy" element={<Suspense fallback={<Loading />}><CancelPolicy /></Suspense>} />
            <Route path="/shipping-policy" element={<Suspense fallback={<Loading />}><ShippingPolicy /></Suspense>} />
            <Route path="/support" element={<RaiseTicket />} />
          </Routes>
        </main>
        <Footer />
        <BottomTabBar />
      </div>
    </>
  );
};

const AdminRoutes = () => (
  <Routes>
    {/* Standalone Route for Admin Login */}
    <Route path="/login" element={<Auth />} />

    {/* Policy pages are public: send /admin/... policy URLs to the public pages (no admin login needed) */}
    <Route path="/privacy-policy" element={<Navigate to="/privacy-policy" replace />} />
    <Route path="/terms-conditions" element={<Navigate to="/terms-conditions" replace />} />

    {/* Nested Routes inside AdminLayout */}
    <Route element={<Suspense fallback={<Loading />}><AdminLayout /></Suspense>}>
      <Route path="/" element={<Suspense fallback={<Loading />}><AdminDashboard /></Suspense>} />
      <Route path="/products" element={<Suspense fallback={<Loading />}><AdminProducts /></Suspense>} />
      <Route path="/categories" element={<Suspense fallback={<Loading />}><CategoryExplorer /></Suspense>} />
      <Route path="/categories/header" element={<Suspense fallback={<Loading />}><CategoryLevelPage key="header" level={1} /></Suspense>} />
      <Route path="/categories/main" element={<Suspense fallback={<Loading />}><CategoryLevelPage key="main" level={2} /></Suspense>} />
      <Route path="/categories/sub" element={<Suspense fallback={<Loading />}><CategoryLevelPage key="sub" level={3} /></Suspense>} />
      <Route path="/category-visibility" element={<Suspense fallback={<Loading />}><AdminCategoryVisibility /></Suspense>} />
      <Route path="/users" element={<Suspense fallback={<Loading />}><AdminUsers /></Suspense>} />
      <Route path="/orders" element={<Suspense fallback={<Loading />}><AdminOrders /></Suspense>} />
      <Route path="/finance" element={<Suspense fallback={<Loading />}><AdminFinance /></Suspense>} />
      <Route path="/banners" element={<Suspense fallback={<Loading />}><AdminBanners /></Suspense>} />
      <Route path="/settings" element={<Suspense fallback={<Loading />}><AdminSettings /></Suspense>} />
      <Route path="/inventory" element={<Suspense fallback={<Loading />}><AdminInventory /></Suspense>} />
      <Route path="/returns" element={<Suspense fallback={<Loading />}><AdminReturns /></Suspense>} />
      <Route path="/coupons" element={<Suspense fallback={<Loading />}><AdminCoupons /></Suspense>} />
      <Route path="/marketing" element={<Suspense fallback={<Loading />}><AdminMarketing /></Suspense>} />
      <Route path="/marketing/offers" element={<Suspense fallback={<Loading />}><AdminOfferSections /></Suspense>} />
      <Route path="/marketing/brands" element={<Suspense fallback={<Loading />}><AdminBrandSpotlight /></Suspense>} />
      <Route path="/marketing/notifications" element={<Suspense fallback={<Loading />}><AdminNotifications /></Suspense>} />
      {/* The old Divine Offers page was replaced by Offer Sections. */}
      <Route path="/offers" element={<Navigate to="/admin/marketing/offers" replace />} />
      <Route path="/customers" element={<Suspense fallback={<Loading />}><AdminUsers /></Suspense>} />
      <Route path="/reviews" element={<Suspense fallback={<Loading />}><AdminReviews /></Suspense>} />
      <Route path="/support" element={<Suspense fallback={<Loading />}><AdminSupport /></Suspense>} />
      <Route path="/logistics" element={<Suspense fallback={<Loading />}><AdminLogistics /></Suspense>} />
      <Route path="/locations" element={<Suspense fallback={<Loading />}><AdminLocations /></Suspense>} />
    </Route>
  </Routes>
);

import { onMessageListener, requestForToken } from './utils/firebase-config';
import api from './utils/api';
import { AnimatePresence, motion } from 'framer-motion';
import { FiX, FiBell } from 'react-icons/fi';

const NotificationListener = () => {
  const shopData = useShop();

  // If ShopContext is not yet available, don't try to access user/isAuthenticated
  const { user, isAuthenticated } = shopData || { user: null, isAuthenticated: false };

  React.useEffect(() => {
    // 1. Sync Token
    const syncToken = async () => {
      if (isAuthenticated) {
        const token = await requestForToken();
        if (token) {
          await api.post('/auth/save-fcm-token', { token, platform: 'web' });
        }
      }
    };
    syncToken();

    // 2. Listen for Foreground Messages (Fire Native Browser Notification only)
    const unsubscribe = onMessageListener((payload) => {
      console.log('Received foreground message:', payload);

      const displayData = payload.notification || {
        title: payload.data?.title || "Carewellmart",
        body: payload.data?.body || "New update received."
      };

      // Trigger Native System Notification like Chrome card
      if (Notification.permission === 'granted') {
        navigator.serviceWorker.ready.then(registration => {
          registration.showNotification(displayData.title, {
            body: displayData.body,
            icon: '/favicon.ico',
            badge: '/favicon.ico',
            // Admin push campaigns can carry a picture.
            ...((displayData.image || payload.data?.image) ? { image: displayData.image || payload.data.image } : {}),
            data: payload.data
          });
        });
      }
    });

    return () => unsubscribe && unsubscribe();
  }, [isAuthenticated]);

  return null; // No In-App UI, only Browser alerts
};

function App() {
  // Restore the "Larger text" preference set on the Account screen.
  React.useEffect(() => {
    try {
      document.documentElement.classList.toggle('text-larger', localStorage.getItem('cwm_larger_text') === '1');
    } catch (e) { /* storage unavailable */ }
  }, []);

  return (
    <ShopProvider>
      <NotificationListener />
      <Router>
        <ScrollToTop />
        <Routes>
          <Route path="/admin/*" element={<AdminRoutes />} />
          <Route path="/*" element={<UserRoutes />} />
        </Routes>
      </Router>
    </ShopProvider>
  );
}

export default App;
