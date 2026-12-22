import React from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { FiHeart, FiShoppingCart, FiUser, FiMapPin, FiChevronDown } from 'react-icons/fi';
import { useShop } from '../../context/ShopContext';
import NotificationBell from './app/NotificationBell';
import SearchField from './app/SearchField';
import BrandMark from './app/BrandMark';
import SubNav from './app/SubNav';
import { deliveryLabel } from './app/delivery';

/**
 * Desktop / laptop app bar (lg and up), with the category sub-navigation
 * under it. The bar is about 117px tall: sticky panels on the pages sit at
 * top-[140px] to clear it.
 * On phones every screen draws its own header, like a native app, and the
 * bottom tab bar (BottomTabBar) handles primary navigation.
 */
const Navbar = () => {
  const location = useLocation();
  const { cartCount, wishlistCount, isAuthenticated, user, selectedLocation, openLocationModal } = useShop();

  if (location.pathname.startsWith('/admin')) return null;

  const label = deliveryLabel(user, selectedLocation);
  const links = [
    { to: '/categories', label: 'Categories' },
    { to: '/offers', label: 'Offers' },
    { to: '/orders', label: 'My orders' },
    { to: '/support', label: 'Help' },
  ];

  return (
    <header className="hidden lg:block sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-line">
      <div className="app-container h-[72px] flex items-center gap-6">
        <BrandMark className="shrink-0" compact />

        <button
          type="button"
          onClick={openLocationModal}
          className="hidden 2xl:flex items-center gap-2 shrink-0 rounded-xl px-2.5 py-1.5 hover:bg-surface text-left transition-colors"
        >
          <FiMapPin className="text-primary shrink-0" size={18} />
          <span className="leading-tight">
            <span className="block text-xs text-ink-muted">Deliver to</span>
            <span className="flex items-center gap-1 text-sm font-bold text-ink max-w-[150px] truncate">
              {label || 'Select location'} <FiChevronDown size={14} />
            </span>
          </span>
        </button>

        <SearchField className="flex-1 min-w-[240px] max-w-2xl" variant="outline" voice placeholder="Search for products, brands and more..." />

        <nav className="hidden xl:flex items-center gap-1 shrink-0" aria-label="Main">
          {links.map((l) => {
            const active = l.match
              ? location.search.includes(l.match)
              : location.pathname === l.to;
            return (
              <NavLink
                key={l.to}
                to={l.to}
                className={`px-3 py-2 rounded-xl text-[15px] font-semibold transition-colors ${active ? 'text-primary bg-primary-soft' : 'text-ink-soft hover:text-ink hover:bg-surface'}`}
              >
                {l.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 shrink-0">
          <Link to="/wishlist" aria-label={`Wishlist, ${wishlistCount} items`} className="relative w-10 h-10 rounded-full flex items-center justify-center text-ink hover:bg-surface">
            <FiHeart size={22} />
            {wishlistCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-white text-[11px] font-bold flex items-center justify-center">
                {wishlistCount}
              </span>
            )}
          </Link>
          <NotificationBell />
          <Link to={isAuthenticated ? '/profile' : '/login'} aria-label="Account" className="w-10 h-10 rounded-full flex items-center justify-center text-ink hover:bg-surface">
            {isAuthenticated && user?.name ? (
              <span className="w-8 h-8 rounded-full bg-primary text-white text-sm font-bold flex items-center justify-center">
                {user.name.charAt(0).toUpperCase()}
              </span>
            ) : (
              <FiUser size={22} />
            )}
          </Link>
          <Link
            id="global-cart-icon"
            to="/bag"
            className="ml-2 inline-flex items-center gap-2 h-11 pl-3.5 pr-4 rounded-2xl bg-ink text-white font-bold text-[15px] hover:bg-ink-soft transition-colors"
          >
            <span className="relative">
              <FiShoppingCart size={20} />
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-cta text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-ink">
                  {cartCount}
                </span>
              )}
            </span>
            Cart
          </Link>
        </div>
      </div>
      <SubNav />
    </header>
  );
};

export default Navbar;
