import React, { useState } from 'react';
import { Link, useLocation, Outlet, Navigate, useNavigate } from 'react-router-dom';
import { useShop } from '../../context/ShopContext';
import {
  FiGrid,
  FiShoppingBag,
  FiUsers,
  FiLayers,
  FiImage,
  FiSettings,
  FiLogOut,
  FiBell,
  FiSearch,
  FiMenu,
  FiX,
  FiChevronDown,
  FiRotateCcw,
  FiRefreshCw,
  FiBox,
  FiTag,
  FiDollarSign,
  FiUser,
  FiMessageSquare,
  FiHelpCircle,
  FiTruck,
  FiMapPin,
  FiZap,
  FiEye,
  FiTarget,
  FiFolder,
  FiStar
} from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';

const AdminLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(window.innerWidth > 1024);
  const location = useLocation();
  // Sidebar groups that are open. A group starts open while one of its pages is showing.
  const [openGroups, setOpenGroups] = useState(() => new Set(
    [['Categories', '/admin/categor'], ['Marketing Tools', ['/admin/marketing', '/admin/banners', '/admin/coupons']]]
      .filter(([, paths]) => [].concat(paths).some((p) => location.pathname.startsWith(p)))
      .map(([title]) => title)
  ));
  const toggleGroup = (title) => setOpenGroups((prev) => {
    const next = new Set(prev);
    if (next.has(title)) next.delete(title); else next.add(title);
    return next;
  });
  const navigate = useNavigate();
  const { isAuthenticated, isAuthLoading, logout, user } = useShop();

  React.useEffect(() => {
    // Close sidebar automatically when navigating on mobile
    if (window.innerWidth < 1024) {
      setIsSidebarOpen(false);
    }
  }, [location]);

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  React.useEffect(() => {
    const onMessage = (payload) => {
      setNotifications(prev => [{
        id: Date.now(),
        text: payload.notification?.body || 'New Notification',
        time: 'Just now'
      }, ...prev]);
    };

    // Firebase throws while loading in browsers without service workers, so it is
    // imported here: there the panel still opens, just without live notifications.
    let active = true;
    let unsubscribe = null;
    import('../../utils/firebase-config')
      .then((m) => { if (active) unsubscribe = m.onMessageListener(onMessage); })
      .catch((err) => console.error('Notifications are unavailable:', err));

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  // Route protection
  if (isAuthLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F3F5F9]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#0A3D91]"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  const removeNotification = (id) => {
    setNotifications(notifications.filter(n => n.id !== id));
    if (notifications.length <= 1) setIsNotificationsOpen(false);
  };

  const handleLogout = (e) => {
    e.preventDefault();
    if (window.confirm('Securely terminating admin session. Proceed to exit?')) {
      logout();
      navigate('/admin/login');
    }
  };

  const menuItems = [
    { title: 'Overview', path: '/admin', icon: <FiBox /> },
    {
      title: 'Categories',
      icon: <FiLayers />,
      children: [
        { title: 'All Categories', path: '/admin/categories', icon: <FiLayers /> },
        { title: 'Header Categories', path: '/admin/categories/header', icon: <FiGrid /> },
        { title: 'Main Categories', path: '/admin/categories/main', icon: <FiFolder /> },
        { title: 'Subcategories', path: '/admin/categories/sub', icon: <FiTag /> },
        { title: 'Category Visibility', path: '/admin/category-visibility', icon: <FiEye /> },
      ],
    },
    { title: 'Products', path: '/admin/products', icon: <FiShoppingBag /> },
    { title: 'Inventory', path: '/admin/inventory', icon: <FiBox /> },
    { title: 'Orders', path: '/admin/orders', icon: <FiShoppingBag /> },
    { title: 'Logistics & Taxes', path: '/admin/logistics', icon: <FiTruck /> },
    // Service Locations temporarily disabled
    // { title: 'Service Locations', path: '/admin/locations', icon: <FiMapPin /> },
    { title: 'Finance', path: '/admin/finance', icon: <FiDollarSign /> },
    { title: 'Customers', path: '/admin/customers', icon: <FiUsers /> },
    { title: 'Returns', path: '/admin/returns', icon: <FiRotateCcw /> },
    {
      title: 'Marketing Tools',
      icon: <FiTarget />,
      children: [
        { title: 'Marketing Overview', path: '/admin/marketing', icon: <FiGrid /> },
        { title: 'Offer Sections', path: '/admin/marketing/offers', icon: <FiZap /> },
        { title: 'Brands in Spotlight', path: '/admin/marketing/brands', icon: <FiStar /> },
        { title: 'Banners', path: '/admin/banners', icon: <FiImage /> },
        { title: 'Coupons', path: '/admin/coupons', icon: <FiTag /> },
        { title: 'Push Notifications', path: '/admin/marketing/notifications', icon: <FiBell /> },
      ],
    },
    { title: 'Feedback Ledger', path: '/admin/reviews', icon: <FiMessageSquare /> },
    { title: 'Support Archive', path: '/admin/support', icon: <FiHelpCircle /> },
    { title: 'Settings', path: '/admin/settings', icon: <FiSettings /> },
  ];

  const renderLink = (item, nested) => (
    <Link
      key={item.path}
      to={item.path}
      title={!isSidebarOpen ? item.title : ''}
      className={`flex items-center gap-3 ${nested && isSidebarOpen ? 'pl-9 pr-3 py-2' : 'px-3 py-2.5'} rounded-xl transition-all duration-300 group relative ${location.pathname === item.path
        ? 'bg-white/15 text-white'
        : 'text-white/60 hover:text-white hover:bg-white/10'
        }`}
    >
      <div className={`shrink-0 transition-all duration-300 ${location.pathname === item.path ? 'scale-110 text-white' : 'group-hover:scale-110'}`}>
        {React.cloneElement(item.icon, { size: 20 })}
      </div>

      <AnimatePresence>
        {isSidebarOpen && (
          <motion.span
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="text-[14px] font-semibold whitespace-nowrap overflow-hidden"
          >
            {item.title}
          </motion.span>
        )}
      </AnimatePresence>

      {location.pathname === item.path && (
        <motion.div
          layoutId="active-pill"
          className="absolute left-0 inset-y-0 my-auto w-1 h-5 bg-cta rounded-r-full"
          transition={{ type: 'spring', stiffness: 400, damping: 35 }}
        />
      )}
    </Link>
  );

  return (
    <div className="flex min-h-screen bg-surface font-sans overflow-x-hidden">
      {/* Mobile Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-md z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar - Persistent Mini Mode or Full Mode */}
      <motion.aside
        initial={false}
        animate={{
          width: isSidebarOpen ? (window.innerWidth < 1024 ? 280 : 256) : (window.innerWidth < 1024 ? 0 : 64),
          x: window.innerWidth < 1024 && !isSidebarOpen ? -280 : 0
        }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="bg-gradient-to-b from-primary-deep to-[#061F4D] text-white flex flex-col fixed h-screen z-50 shadow-2xl overflow-hidden border-r border-white/5"
      >
        <div className={`p-3 pt-6 mb-2 flex items-center gap-3 ${!isSidebarOpen ? 'justify-center' : 'pl-4'} transition-all`}>
          <div className="w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center shrink-0 border border-white/10 shadow-xl overflow-hidden group">
            <img src="/logo.png" alt="Carewellmart Logo" className="w-full h-full object-contain p-1 bg-white" />
          </div>
          {isSidebarOpen && (
            <div className="flex flex-col leading-none">
              <span className="text-[17px] font-extrabold tracking-tight text-white">
                Carewell
              </span>
              <span className="text-[12px] text-white/60 font-semibold mt-1">
                Admin
              </span>
            </div>
          )}
        </div>

        <nav
          className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto custom-sidebar-scrollbar"
          data-lenis-prevent
        >
          {menuItems.map((item) => {
            if (!item.children) return renderLink(item, false);
            // Collapsed sidebar: show the group's pages as plain icons.
            if (!isSidebarOpen) return item.children.map((child) => renderLink(child, true));
            const groupActive = item.children.some((c) => location.pathname === c.path);
            const isOpen = openGroups.has(item.title);
            return (
              <div key={item.title}>
                <button
                  type="button"
                  onClick={() => toggleGroup(item.title)}
                  aria-expanded={isOpen}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300 ${groupActive ? 'text-white' : 'text-white/60 hover:text-white hover:bg-white/10'}`}
                >
                  <div className="shrink-0">{React.cloneElement(item.icon, { size: 20 })}</div>
                  <span className="flex-1 text-left text-[14px] font-semibold whitespace-nowrap">{item.title}</span>
                  <FiChevronDown size={16} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && <div className="space-y-0.5">{item.children.map((child) => renderLink(child, true))}</div>}
              </div>
            );
          })}
          <div className="h-20 w-full flex-shrink-0" />
        </nav>

        <div className="p-4 border-t border-white/5 flex-shrink-0">
          <button
            onClick={handleLogout}
            className={`w-full flex items-center ${isSidebarOpen ? 'gap-4 px-4' : 'justify-center'} py-2 text-white/40 hover:text-white transition-all group`}
          >
            <FiLogOut className={`text-xl ${isSidebarOpen ? 'rotate-180' : ''}`} />
            {isSidebarOpen && (
              <span className="text-[14px] font-semibold">Log out</span>
            )}
          </button>
        </div>
      </motion.aside>

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-500 ${isSidebarOpen ? 'lg:ml-64' : 'lg:ml-16'}`}>
        {/* Header - Premium Navigation */}
        <header className="h-14 bg-white/90 backdrop-blur-xl border-b border-line flex items-center justify-between px-4 sticky top-0 z-40 transition-all">
          <div className="flex items-center gap-4">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsSidebarOpen(!isSidebarOpen);
              }}
              className="p-2 text-ink hover:bg-surface rounded-xl transition-all border border-line"
            >
              <FiMenu size={18} />
            </button>
            <div className="flex items-center gap-4">
              <h1 className="text-[17px] font-extrabold text-ink px-4 border-l border-line ml-2 leading-none">
                {menuItems.flatMap(item => item.children || [item]).find(item => item.path === location.pathname)?.title || 'Overview'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative">
              <button
                onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                className={`relative p-1.5 transition-all ${isNotificationsOpen ? 'text-brand-pink' : 'text-gray-400 hover:text-brand-pink'}`}
              >
                <FiBell size={20} />
                {notifications.length > 0 && (
                  <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-brand-pink rounded-lg border border-white"></span>
                )}
              </button>

              <AnimatePresence>
                {isNotificationsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 mt-2 w-64 bg-white border border-brand-pink/10 shadow-2xl z-50 rounded-lg overflow-hidden"
                  >
                    <div className="p-3 bg-brand-light/30 border-b border-brand-pink/5 flex items-center justify-between">
                      <span className="text-[8px] font-black uppercase tracking-widest text-brand-dark">Security Alerts</span>
                      <span className="text-[6px] bg-brand-pink text-white px-1.5 py-0.5 rounded-lg uppercase">{notifications.length} NEW</span>
                    </div>
                    <div className="max-h-60 overflow-y-auto no-scrollbar">
                      {notifications.length > 0 ? (
                        notifications.map((n) => (
                          <div key={n.id} className="p-3 border-b border-brand-pink/[0.02] hover:bg-brand-light/10 transition-colors group">
                            <p className="text-[9px] text-brand-dark font-medium leading-tight mb-1">{n.text}</p>
                            <div className="flex items-center justify-between">
                              <span className="text-[7px] text-gray-400 uppercase tracking-tighter">{n.time}</span>
                              <button
                                onClick={() => removeNotification(n.id)}
                                className="text-[7px] font-black text-brand-pink uppercase tracking-widest hover:underline"
                              >
                                Mark Read
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="p-10 text-center">
                          <p className="text-[8px] text-gray-400 uppercase tracking-[0.2em]">Secure Archive Clear</p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="w-[1px] h-6 bg-brand-pink/10 hidden sm:block"></div>
            <Link to="/admin/settings" className="flex items-center gap-3 hover:bg-gray-50 p-1 rounded-lg transition-all group">
              <div className="text-right hidden sm:block">
                <p className="text-[11px] font-bold text-gray-800 leading-tight group-hover:text-brand-pink transition-colors">Admin User</p>
                <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">SUPER ADMIN</p>
              </div>
              <div className="w-9 h-9 bg-[#0F1B2D] rounded-lg flex items-center justify-center text-white font-bold text-sm shadow-md group-hover:bg-brand-pink transition-all">
                A
              </div>
            </Link>
          </div>
        </header>

        {/* Content Container */}
        <main className="p-4 md:p-6 lg:p-8 pt-12 md:pt-14 bg-[#F3F5F9] relative min-h-[calc(100vh-48px)]">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
