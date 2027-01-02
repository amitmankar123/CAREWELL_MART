import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import {
  FiX, FiHome, FiGrid, FiZap, FiHeart, FiShoppingCart, FiPackage, FiTruck,
  FiHelpCircle, FiInfo, FiPhone, FiUser, FiLogIn, FiChevronRight,
} from 'react-icons/fi';
import { useShop } from '../../../context/ShopContext';
import { categoryLink } from '../../../utils/categories';
import { resizedImage } from '../../../utils/image';
import NotificationBell from './NotificationBell';

/** Left slide-in menu opened from the hamburger on the phone home header. */
const MenuDrawer = ({ open, onClose }) => {
  const location = useLocation();
  const { isAuthenticated, user, cartCount, wishlistCount, categories } = useShop();

  // Close when navigating.
  useEffect(() => {
    if (open) onClose?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  const shop = [
    { to: '/', label: 'Home', icon: FiHome },
    { to: '/categories', label: 'All categories', icon: FiGrid },
    { to: '/offers', label: 'Offers', icon: FiZap },
    { to: '/wishlist', label: 'Wishlist', icon: FiHeart, count: wishlistCount },
    { to: '/bag', label: 'Cart', icon: FiShoppingCart, count: cartCount },
  ];
  const account = [
    { to: '/orders', label: 'My orders', icon: FiPackage },
    { to: '/track-order', label: 'Track order', icon: FiTruck },
    { to: '/support', label: 'Help & support', icon: FiHelpCircle },
    { to: '/about', label: 'About us', icon: FiInfo },
    { to: '/contact', label: 'Contact us', icon: FiPhone },
  ];

  const Row = ({ to, label, icon, count }) => {
    const Icon = icon;
    return (
    <li>
      <Link to={to} className="flex items-center gap-3.5 h-12 px-5 text-[15px] font-semibold text-ink hover:bg-surface">
        <Icon size={19} className="text-[#1450B4] shrink-0" />
        <span className="flex-1">{label}</span>
        {count > 0 && (
          <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#E53935] text-white text-[11px] font-bold flex items-center justify-center">{count}</span>
        )}
      </Link>
    </li>
    );
  };

  return createPortal(
    <div className="fixed inset-0 z-[200] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="absolute inset-0 bg-ink/50 animate-fade-in" onClick={onClose} />
      <aside className="absolute inset-y-0 left-0 w-[84%] max-w-[320px] bg-white shadow-raised flex flex-col animate-drawer-in">
        <div className="bg-gradient-to-br from-[#0A3D91] to-[#1450B4] text-white px-5 pt-5 pb-5">
          <div className="flex items-center justify-between">
            <img src="/logo-small.webp" alt="" className="w-12 h-12 object-contain bg-white rounded-2xl p-1" />
            <div className="flex items-center gap-1 text-white [&_button]:text-white [&_a]:text-white">
              <NotificationBell />
              <button type="button" onClick={onClose} aria-label="Close menu" className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-white/10">
                <FiX size={22} />
              </button>
            </div>
          </div>
          <Link to={isAuthenticated ? '/profile' : '/login'} className="mt-4 flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-base font-bold">
              {isAuthenticated && user?.name ? user.name.charAt(0).toUpperCase() : <FiUser size={18} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-bold truncate">
                {isAuthenticated ? `Hello, ${(user?.name || 'there').split(' ')[0]}` : 'Hello, sign in'}
              </span>
              <span className="block text-[13px] text-white/75">{isAuthenticated ? 'View your account' : 'Log in for orders and offers'}</span>
            </span>
            <FiChevronRight size={18} className="shrink-0" />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto overscroll-contain py-2" aria-label="Menu">
          <ul>{shop.map((r) => <Row key={r.label} {...r} />)}</ul>

          {categories.length > 0 && (
            <>
              <p className="px-5 pt-4 pb-1 text-[12px] font-bold uppercase tracking-wider text-ink-muted">Shop by category</p>
              <ul>
                {categories.slice(0, 9).map((c) => (
                  <li key={c.code}>
                    <Link
                      to={categoryLink(c)}
                      className="flex items-center gap-3.5 h-11 px-5 text-[14.5px] font-medium text-ink-soft hover:bg-surface"
                    >
                      <span className="w-7 h-7 rounded-lg bg-[#EAF3FD] overflow-hidden shrink-0">
                        {c.image && <img src={resizedImage(c.image, 96)} alt="" className="w-full h-full object-contain" loading="lazy" />}
                      </span>
                      <span className="truncate">{c.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="my-2 mx-5 border-t border-line" />
          <ul>{account.map((r) => <Row key={r.label} {...r} />)}</ul>
          {!isAuthenticated && (
            <ul><Row to="/login" label="Log in / Sign up" icon={FiLogIn} /></ul>
          )}
        </nav>
      </aside>
    </div>,
    document.body
  );
};

export default MenuDrawer;
