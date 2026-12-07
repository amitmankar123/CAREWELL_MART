import React, { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { FiCheckCircle, FiX } from 'react-icons/fi';
import { useShop } from '../../context/ShopContext';
import { showsTabBar } from './app/BottomTabBar';

/**
 * "Added to cart" confirmation. addToCart() in ShopContext flips
 * isCartDrawerOpen; instead of sliding a drawer over the screen we show a
 * short toast with a shortcut to the cart page, like a native shopping app.
 */
const CartDrawer = () => {
  const { isCartDrawerOpen, setIsCartDrawerOpen, cart, cartCount } = useShop();
  const location = useLocation();

  const lastItem = useMemo(() => cart[cart.length - 1], [cart]);

  useEffect(() => {
    if (!isCartDrawerOpen) return undefined;
    const t = setTimeout(() => setIsCartDrawerOpen(false), 3500);
    return () => clearTimeout(t);
  }, [isCartDrawerOpen, cartCount, setIsCartDrawerOpen]);

  // Close it when the screen changes.
  useEffect(() => {
    setIsCartDrawerOpen(false);
  }, [location.pathname, setIsCartDrawerOpen]);

  if (location.pathname.startsWith('/admin') || !isCartDrawerOpen || !lastItem) return null;

  const raised = showsTabBar(location.pathname) || location.pathname.startsWith('/product/');

  return createPortal(
    <div
      className={`fixed inset-x-0 z-[150] flex justify-center px-3 lg:px-0 lg:justify-end lg:right-8 lg:left-auto lg:top-[84px] lg:bottom-auto ${raised ? 'bottom-[92px]' : 'bottom-4'} pointer-events-none`}
    >
      <div role="status" className="pointer-events-auto w-full max-w-md lg:w-[380px] flex items-center gap-3 rounded-2xl bg-ink text-white p-3 pr-2 shadow-raised animate-fade-in">
        <div className="w-12 h-12 shrink-0 rounded-xl bg-white overflow-hidden">
          {lastItem.image && <img src={lastItem.image} alt="" className="w-full h-full object-contain" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <FiCheckCircle className="text-[#7BD389] shrink-0" size={16} /> Added to cart
          </p>
          <p className="text-[13px] text-white/70 truncate">{lastItem.name}</p>
        </div>
        <Link
          to="/bag"
          onClick={() => setIsCartDrawerOpen(false)}
          className="shrink-0 h-10 px-4 rounded-xl bg-white text-ink text-sm font-bold flex items-center"
        >
          View cart
        </Link>
        <button
          type="button"
          onClick={() => setIsCartDrawerOpen(false)}
          aria-label="Dismiss"
          className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white"
        >
          <FiX size={16} />
        </button>
      </div>
    </div>,
    document.body
  );
};

export default CartDrawer;
