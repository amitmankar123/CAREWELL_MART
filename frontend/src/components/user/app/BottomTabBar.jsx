import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiHome, FiGrid, FiUser, FiShoppingCart } from 'react-icons/fi';
import { useShop } from '../../../context/ShopContext';

/** Screens that show the bottom tab bar on phones. */
export const TAB_ROUTES = ['/', '/categories', '/shop', '/profile', '/wishlist', '/offers', '/blog', '/about', '/contact', '/support'];

export const showsTabBar = (pathname) =>
  TAB_ROUTES.includes(pathname) || pathname.endsWith('-policy') || pathname === '/terms-conditions';

const BottomTabBar = () => {
  const location = useLocation();
  const { cartCount, isAuthenticated } = useShop();
  const path = location.pathname;

  if (!showsTabBar(path)) return null;

  const tabs = [
    { to: '/', label: 'Home', icon: FiHome, active: path === '/' },
    { to: '/categories', label: 'Categories', icon: FiGrid, active: path === '/categories' || path === '/shop' },
    { to: isAuthenticated ? '/profile' : '/login', label: 'Account', icon: FiUser, active: path === '/profile' || path === '/wishlist' },
    { to: '/bag', label: 'Cart', icon: FiShoppingCart, badge: cartCount },
  ];

  return (
    <nav
      aria-label="Primary"
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white border-t border-line pb-safe"
    >
      <ul className="grid grid-cols-4 h-16">
        {tabs.map(({ to, label, icon: Icon, active, badge }) => (
          <li key={label} className="relative">
            {active && <span className="absolute top-0 left-1/2 -translate-x-1/2 h-[3px] w-10 rounded-b-full bg-cta" />}
            <Link
              to={to}
              aria-current={active ? 'page' : undefined}
              className={`h-full flex flex-col items-center justify-center gap-1 text-[12px] font-semibold ${active ? 'text-primary' : 'text-ink-muted'}`}
            >
              <span className="relative">
                <Icon size={22} strokeWidth={active ? 2.4 : 2} />
                {badge > 0 && (
                  <span className="absolute -top-2 -right-3 min-w-[18px] h-[18px] px-1 rounded-full bg-cta text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
};

export default BottomTabBar;
