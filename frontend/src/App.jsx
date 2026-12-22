import React, { Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { ShopProvider, useShop } from './context/ShopContext';
import { lazyPage, whenIdle } from './utils/lazyPage';

// User Module Imports (on every page, so always loaded)
import Navbar from './components/user/Navbar';
import Home from './components/user/Home';
import Footer from './components/user/Footer';
import CartDrawer from './components/user/CartDrawer';
import LocationModal from './components/user/app/LocationModal';
import ScrollToTop from './components/user/ScrollToTop';
import BottomTabBar, { showsTabBar } from './components/user/app/BottomTabBar';

// Each page is its own file, loaded when it is first opened. Home stays in the main
// bundle because it is where most visits start.
const pages = {
  AboutSection: () => import('./components/user/AboutSection'),
  Contact: () => import('./components/user/Contact'),
  Shop: () => import('./components/user/Shop'),
  Wishlist: () => import('./components/user/Wishlist'),
  Checkout: () => import('./components/user/Checkout'),
  TrackOrder: () => import('./components/user/TrackOrder'),
  Auth: () => import('./components/user/Auth'),
  Profile: () => import('./components/user/Profile'),
  BlogSection: () => import('./components/user/BlogSection'),
  Offers: () => import('./components/user/Offers'),
  ProductDetail: () => import('./components/user/ProductDetail'),
  Bag: () => import('./components/user/Bag'),
  UserOrders: () => import('./components/user/UserOrders'),
  RaiseTicket: () => import('./components/user/RaiseTicket'),
  CategoriesPage: () => import('./components/user/CategoriesPage'),
};
const AboutSection = lazyPage(pages.AboutSection);
const Contact = lazyPage(pages.Contact);
const Shop = lazyPage(pages.Shop);
const Wishlist = lazyPage(pages.Wishlist);
const Checkout = lazyPage(pages.Checkout);
const TrackOrder = lazyPage(pages.TrackOrder);
const Auth = lazyPage(pages.Auth);
const Profile = lazyPage(pages.Profile);
const BlogSection = lazyPage(pages.BlogSection);
const Offers = lazyPage(pages.Offers);
const ProductDetail = lazyPage(pages.ProductDetail);
const Bag = lazyPage(pages.Bag);
const UserOrders = lazyPage(pages.UserOrders);
const RaiseTicket = lazyPage(pages.RaiseTicket);
const CategoriesPage = lazyPage(pages.CategoriesPage);

// Fetch the pages people usually open next while the browser is idle, so moving to
// them feels instant. Skipped when the visitor has asked to save data.
const preloadCommonPages = () => {
  if (navigator.connection?.saveData) return;
  [pages.Auth, pages.Shop, pages.ProductDetail, pages.CategoriesPage, pages.Bag].forEach((load) => load().catch(() => { /* loads again when opened */ }));
};

// Policy Imports - Dynamic imports to reduce initial bundle
const PrivacyPolicy = lazyPage(() => import('./components/user/policies/PrivacyPolicy'));
const ReturnPolicy = lazyPage(() => import('./components/user/policies/ReturnPolicy'));
const TermsAndConditions = lazyPage(() => import('./components/user/policies/TermsAndConditions'));
const CancelPolicy = lazyPage(() => import('./components/user/policies/CancelPolicy'));
const ShippingPolicy = lazyPage(() => import('./components/user/policies/ShippingPolicy'));

// Admin Module Imports - Dynamic imports
const AdminDashboard = lazyPage(() => import('./components/admin/AdminDashboard'));
const AdminProducts = lazyPage(() => import('./components/admin/AdminProducts'));
const CategoryExplorer = lazyPage(() => import('./components/admin/categories/CategoryExplorer'));
const CategoryLevelPage = lazyPage(() => import('./components/admin/categories/CategoryLevelPage'));
const AdminCategoryVisibility = lazyPage(() => import('./components/admin/AdminCategoryVisibility'));
const AdminUsers = lazyPage(() => import('./components/admin/AdminUsers'));
const AdminOrders = lazyPage(() => import('./components/admin/AdminOrders'));
const AdminFinance = lazyPage(() => import('./components/admin/AdminFinance'));
const AdminBanners = lazyPage(() => import('./components/admin/AdminBanners'));
const AdminSettings = lazyPage(() => import('./components/admin/AdminSettings'));
const AdminLayout = lazyPage(() => import('./components/admin/AdminLayout'));
const AdminComingSoon = lazyPage(() => import('./components/admin/AdminComingSoon'));
const AdminInventory = lazyPage(() => import('./components/admin/AdminInventory'));
const AdminCoupons = lazyPage(() => import('./components/admin/AdminCoupons'));
const AdminMarketing = lazyPage(() => import('./components/admin/AdminMarketing'));
const AdminOfferSections = lazyPage(() => import('./components/admin/AdminOfferSections'));
const AdminBrandSpotlight = lazyPage(() => import('./components/admin/AdminBrandSpotlight'));
const AdminNotifications = lazyPage(() => import('./components/admin/AdminNotifications'));
const AdminReturns = lazyPage(() => import('./components/admin/AdminReturns'));
const AdminReplacements = lazyPage(() => import('./components/admin/AdminReplacements'));
const AdminReviews = lazyPage(() => import('./components/admin/AdminReviews'));
const AdminSupport = lazyPage(() => import('./components/admin/AdminSupport'));
const AdminLogistics = lazyPage(() => import('./components/admin/AdminLogistics'));
const AdminLocations = lazyPage(() => import('./components/admin/AdminLocations'));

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
      <LocationModal />
      <div className="min-h-screen bg-white flex flex-col">
        <Navbar />
        <main className={`flex-1 ${showsTabBar(pathname) ? 'pb-tabbar' : ''}`}>
          <Suspense fallback={<Loading />}>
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
          </Suspense>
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
    <Route path="/login" element={<Suspense fallback={<Loading />}><Auth /></Suspense>} />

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

import api from './utils/api';

// Firebase is large and only serves notifications, so it stays out of the main bundle.
const loadMessaging = () => import('./utils/firebase-config');

const NotificationListener = () => {
  const shopData = useShop();

  // If ShopContext is not yet available, don't try to access user/isAuthenticated
  const { user, isAuthenticated } = shopData || { user: null, isAuthenticated: false };

  React.useEffect(() => {
    // 1. Sync Token
    const syncToken = async () => {
      if (isAuthenticated) {
        const { requestForToken } = await loadMessaging();
        const token = await requestForToken();
        if (token) {
          await api.post('/auth/save-fcm-token', { token, platform: 'web' });
        }
      }
    };
    syncToken().catch((err) => console.error('Could not set up notifications:', err));

    // 2. Listen for Foreground Messages (Fire Native Browser Notification only)
    const onMessage = (payload) => {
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
    };

    let active = true;
    let unsubscribe = null;
    whenIdle(() => {
      if (!active) return;
      loadMessaging()
        .then((m) => { if (active) unsubscribe = m.onMessageListener(onMessage); })
        .catch(() => { /* this browser does not support push messages */ });
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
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

  React.useEffect(() => { whenIdle(preloadCommonPages); }, []);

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
