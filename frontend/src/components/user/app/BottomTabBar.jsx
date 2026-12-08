import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  HiHome, HiOutlineHome,
  HiSquares2X2, HiOutlineSquares2X2,
  HiHeart, HiOutlineHeart,
  HiUser, HiOutlineUser,
} from 'react-icons/hi2';
import { useShop } from '../../../context/ShopContext';

/** Screens that show the bottom tab bar on phones. */
export const TAB_ROUTES = ['/', '/categories', '/shop', '/profile', '/wishlist', '/offers', '/blog', '/about', '/contact', '/support'];

export const showsTabBar = (pathname) =>
  TAB_ROUTES.includes(pathname) || pathname.endsWith('-policy') || pathname === '/terms-conditions';

const BottomTabBar = () => {
  const location = useLocation();
  const { isAuthenticated } = useShop();
  const path = location.pathname;

  if (!showsTabBar(path)) return null;

  const tabs = [
    { to: '/', label: 'Home', icon: HiOutlineHome, activeIcon: HiHome, active: path === '/' },
    { to: '/categories', label: 'Categories', icon: HiOutlineSquares2X2, activeIcon: HiSquares2X2, active: path === '/categories' || path === '/shop' },
    { to: '/wishlist', label: 'Wishlist', icon: HiOutlineHeart, activeIcon: HiHeart, active: path === '/wishlist' },
    { to: isAuthenticated ? '/profile' : '/login', label: 'Account', icon: HiOutlineUser, activeIcon: HiUser, active: path === '/profile' },
  ];

  return (
    <nav
      aria-label="Primary"
      className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white rounded-t-[22px] shadow-[0_-6px_24px_-10px_rgba(15,27,45,0.18)] border-t border-line/60 pb-safe"
    >
      <ul className="grid grid-cols-4 h-[66px]">
        {tabs.map(({ to, label, icon, activeIcon, active }) => {
          const Icon = active ? activeIcon : icon;
          return (
            <li key={label}>
              <Link
                to={to}
                aria-current={active ? 'page' : undefined}
                className={`h-full flex flex-col items-center justify-center gap-1 text-[12.5px] ${active ? 'text-[#1450B4] font-bold' : 'text-ink-soft font-medium'}`}
              >
                <Icon size={26} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default BottomTabBar;
