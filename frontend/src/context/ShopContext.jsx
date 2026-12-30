import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import api from '../utils/api';
import { priceForChoice, lineChoice, imageForPack, productPacks, sameLine } from '../utils/sizePricing';

const ShopContext = createContext();

export const useShop = () => useContext(ShopContext);

export const ShopProvider = ({ children }) => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [banners, setBanners] = useState([]);
  // Hand-picked product rows from Admin → Marketing Tools → Offer Sections.
  const [offerSections, setOfferSections] = useState([]);
  // Trust & service badges managed in Admin → Settings → Product Badges.
  const [productBadges, setProductBadges] = useState([]);
  // Read saved items synchronously so the first render already has them;
  // otherwise the sync effect below writes [] over the saved cart before it loads.
  const readStored = (key) => {
    try {
      const raw = localStorage.getItem(key);
      return raw && raw !== 'undefined' ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };
  const [cart, setCart] = useState(() => readStored('saundarya_cart'));
  const [wishlist, setWishlist] = useState(() => readStored('saundarya_wishlist'));
  const [settings, setSettings] = useState({
    taxRate: 18,
    deliveryCharge: 50,
    freeDeliveryThreshold: 1000,
    estDeliveryDays: '3-5 Business Days',
    shippingPartner: 'Standard Courier',
    trackingUrl: 'https://shiprocket.co/tracking/',
    supportContact: '+91 74071 75567'
  });
  // True until every part of the store data has arrived. Each part shows as soon as
  // it is in, so pages check `loading` together with whether their own data is empty.
  const [loading, setLoading] = useState(true);
  const [offerSectionsReady, setOfferSectionsReady] = useState(false);

  // Order States
  const [lastOrder, setLastOrder] = useState(null);
  // What the server charged for the last order (coupon and COD fee included).
  const [lastOrderTotal, setLastOrderTotal] = useState(null);
  const [orderDetails, setOrderDetails] = useState(null);
  const [orderId, setOrderId] = useState(null);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);

  // Quick-commerce delivery location (persisted in localStorage so guest & logged-in users keep it)
  const [selectedLocation, setSelectedLocation] = useState(() => {
    try {
      const raw = localStorage.getItem('carewell_location');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const setDeliveryLocation = useCallback((loc) => {
    setSelectedLocation(loc);
    try {
      localStorage.setItem('carewell_location', JSON.stringify(loc));
    } catch { /* ignore storage errors */ }
  }, []);

  const clearDeliveryLocation = useCallback(() => {
    setSelectedLocation(null);
    try {
      localStorage.removeItem('carewell_location');
    } catch { /* ignore storage errors */ }
  }, []);

  const openLocationModal = useCallback(() => setIsLocationModalOpen(true), []);
  const closeLocationModal = useCallback((markPrompted = false) => {
    setIsLocationModalOpen(false);
    if (markPrompted) {
      try {
        sessionStorage.setItem('carewell_location_prompted', '1');
      } catch { /* ignore storage errors */ }
    }
  }, []);

  // Authentication & User State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  // Fetch Core Data
  const fetchData = useCallback(async () => {
    setLoading(true);
    const isAdminScope = window.location.pathname.startsWith('/admin');
    // The admin list, or the public one when the visitor isn't logged in as admin.
    const getList = (path) => (isAdminScope
      ? api.get(`${path}/admin/all`).catch(() => api.get(path))
      : api.get(path));
    // All parts load at the same time and show as they arrive: a slow or failed one
    // doesn't hold back the rest.
    const part = (request, apply) => request
      .then((res) => apply(res.data?.data || {}))
      .catch((err) => console.error('Failed to fetch store data:', err.message));

    await Promise.all([
      part(api.get('/banners'), (d) => setBanners(d.banners || [])),
      part(getList('/categories'), (d) => setCategories(d.categories || [])),
      part(getList('/products'), (d) => setProducts(d.products || [])),
      part(api.get('/offer-sections'), (d) => setOfferSections(d.sections || []))
        .finally(() => setOfferSectionsReady(true)),
      part(api.get('/product-badges'), (d) => setProductBadges(d.badges || [])),
      part(api.get('/settings'), (d) => { if (d.settings) setSettings(d.settings); }),
    ]);
    setLoading(false);
  }, []);

  // Check Authentication Status
  const checkAuth = useCallback(async () => {
    const isAdminScope = window.location.pathname.startsWith('/admin');
    const tokenKey = isAdminScope ? 'admin_token' : 'customer_token';
    const token = localStorage.getItem(tokenKey);
    // The person may log in or out while a request is running; its answer is then stale.
    const isCurrent = () => localStorage.getItem(tokenKey) === token;

    for (let attempt = 0; token && attempt < 2 && isCurrent(); attempt++) {
      try {
        const res = await api.get('/auth/me', { timeout: 8000 });
        if (isCurrent() && res.data.status === 'success') {
          setUser(res.data.data.user);
          setIsAuthenticated(true);
        }
        break;
      } catch (err) {
        // Only a 401 means the token is no longer valid. A network or server
        // problem keeps it, so a brief outage doesn't log the person out.
        if (err.response?.status === 401) {
          if (isCurrent()) {
            localStorage.removeItem(tokenKey);
            setIsAuthenticated(false);
            setUser(null);
          }
          break;
        }
        console.error('Could not check the login:', err.message);
        if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }

    // Auth has definitively concluded checking (even if no token existed)
    setIsAuthLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
    checkAuth();
  }, [fetchData, checkAuth]);

  // Require delivery location on storefront routes until the user has a saved
  // picked location or a profile address/pincode.
  useEffect(() => {
    if (isAuthLoading) return;
    const path = window.location.pathname;
    if (path.startsWith('/admin') || path.startsWith('/login')) return;
    if (selectedLocation?.pincode || selectedLocation?.city) return;
    const hasProfilePin = Boolean(user?.pincode || String(user?.address || '').trim());
    if (hasProfilePin) return;
    setIsLocationModalOpen(true);
  }, [isAuthLoading, selectedLocation?.pincode, selectedLocation?.city, user?.pincode, user?.address]);

  // Follow a login or logout made in another tab. The browser fires `storage` only
  // in the other tabs, never in the one that made the change.
  useEffect(() => {
    const onStorage = (e) => {
      const tokenKey = window.location.pathname.startsWith('/admin') ? 'admin_token' : 'customer_token';
      if (e.key !== null && e.key !== tokenKey) return; // null: storage was cleared
      if (localStorage.getItem(tokenKey)) {
        checkAuth();
      } else {
        setIsAuthenticated(false);
        setUser(null);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [checkAuth]);

  // Re-fetch after an admin logs in, to get the admin lists. Customers see the same
  // store data before and after logging in, so nothing is loaded twice for them.
  useEffect(() => {
    if (isAuthenticated && window.location.pathname.startsWith('/admin')) {
      fetchData();
    }
  }, [isAuthenticated, fetchData]);

  // Quiet product refresh (no loading spinner), so a price changed in the admin
  // shows up in tabs that are already open instead of only after a reload.
  const lastProductRefresh = useRef(0);
  const refreshProducts = useCallback(async () => {
    lastProductRefresh.current = Date.now();
    try {
      const isAdminScope = window.location.pathname.startsWith('/admin');
      let res;
      try {
        res = await api.get(isAdminScope ? '/products/admin/all' : '/products');
      } catch {
        res = await api.get('/products');
      }
      const list = res.data?.data?.products;
      if (Array.isArray(list)) setProducts(list);
    } catch (err) {
      console.error('Failed to refresh products:', err.message);
    }
  }, []);

  const refreshProductBadges = useCallback(async () => {
    try {
      const res = await api.get('/product-badges');
      const list = res.data?.data?.badges;
      if (Array.isArray(list)) setProductBadges(list);
    } catch (err) {
      console.error('Failed to refresh product badges:', err.message);
    }
  }, []);

  useEffect(() => {
    // When the tab comes back into view (at most every 15 s), and every 60 s while it is visible.
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastProductRefresh.current > 15000) refreshProducts();
    };
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') refreshProducts();
    }, 60000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [refreshProducts]);

  // Keep cart prices equal to the catalogue. The cart lives in localStorage, so
  // without this an item added at ₹200 kept showing ₹200 after the admin set
  // ₹299, while the server (which always prices from the database) charged ₹299.
  useEffect(() => {
    if (products.length === 0) return;
    const byId = new Map(products.map((p) => [p._id, p]));
    setCart((prev) => {
      let changed = false;
      const next = prev.map((item) => {
        const p = byId.get(item._id);
        if (!p) return item; // hidden or deleted: checkout will say so
        const choice = lineChoice(item);
        const livePrice = priceForChoice(p, choice);
        // A combination that is no longer sold keeps its old price; checkout
        // asks the server, which says it is unavailable.
        const price = livePrice === null ? item.price : livePrice;
        const variant = (p.variants || []).find((v) =>
          (v.size || null) === choice.size && (v.pack || null) === choice.pack && (v.color || null) === choice.color);
        const oldPrice = variant ? (variant.oldPrice ?? undefined) : p.oldPrice;
        const image = choice.pack ? imageForPack(p, choice.pack) : p.image;
        const packCount = choice.pack ? productPacks(p).find((x) => x.label === choice.pack)?.count : undefined;
        if (item.price === price && item.oldPrice === oldPrice && item.name === p.name && item.image === image && item.packCount === packCount) return item;
        changed = true;
        return { ...item, price, oldPrice, name: p.name, image, packCount };
      });
      return changed ? next : prev;
    });
  }, [products]);

  // Sync Cart/Wishlist back to local storage
  useEffect(() => {
    localStorage.setItem('saundarya_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('saundarya_wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  const verifyAndClearCart = async (razorpayResponse, details, customTotal, breakdown) => {
    try {
      const { items: _, totalAmount: __, couponCode: ___, ...shippingAddress } = details;

      const payload = {
        razorpay_order_id: razorpayResponse.razorpay_order_id,
        razorpay_payment_id: razorpayResponse.razorpay_payment_id,
        razorpay_signature: razorpayResponse.razorpay_signature,
        orderDetails: {
          items: (details.items || cart).map(item => ({
            product: item.product || item._id,
            name: item.name,
            price: item.price,
            quantity: item.quantity,
            image: item.image,
            size: item.size || item.selectedSize,
            pack: item.pack || item.selectedPack,
            color: item.color || item.selectedColor
          })),
          subTotal: breakdown?.subtotal,
          taxAmount: breakdown?.taxAmount,
          taxRate: breakdown?.taxRate,
          shippingAmount: breakdown?.shippingValue,
          actualShippingAmount: breakdown?.actualShipping,
          totalAmount: customTotal,
          shippingAddress,
          couponCode: details.couponCode
        }
      };

      const res = await api.post('/orders/razorpay/verify', payload);
      const newId = res.data.data.order.orderId;

      setOrderId(newId);
      setOrderDetails(details);
      setLastOrder([...cart]);
      setLastOrderTotal(res.data.data.order.totalAmount ?? null);
      setCart([]);
      return newId;
    } catch (err) {
      console.error("Payment verification error:", err);
      alert('Payment Verification Failed: ' + (err.response?.data?.message || err.message));
      throw err;
    }
  };

  const clearCart = async (details, customTotal, breakdown) => {
    try {
      const defaultTotal = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
      const totalAmount = customTotal !== undefined ? customTotal : defaultTotal;

      const { couponCode, ...shippingAddress } = details;

      const payload = {
        items: (details.items || cart).map(item => ({
          product: item.product || item._id,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          image: item.image,
          size: item.size || item.selectedSize,
          pack: item.pack || item.selectedPack,
          color: item.color || item.selectedColor
        })),
        subTotal: breakdown?.subtotal,
        taxAmount: breakdown?.taxAmount,
        taxRate: breakdown?.taxRate,
        shippingAmount: breakdown?.shippingValue,
        actualShippingAmount: breakdown?.actualShipping,
        totalAmount: totalAmount,
        shippingAddress,
        couponCode: details.couponCode || null
      };

      const res = await api.post('/orders', payload);
      const newId = res.data.data.order.orderId;

      setOrderId(newId);
      setOrderDetails(details);
      setLastOrder([...cart]);
      setLastOrderTotal(res.data.data.order.totalAmount ?? null);
      // A "Buy now" order is for one item only: the rest of the cart stays.
      if (!breakdown?.keepCart) setCart([]);
      return newId;
    } catch (err) {
      console.error("Clear cart error:", err);
      alert('Order generation failed: ' + (err.response?.data?.message || err.message));
      throw err;
    }
  };

  const addToCart = (product) => {
    // The product page passes the quantity the customer picked; cards add one.
    const qty = Math.max(1, Math.floor(Number(product.quantity) || 1));
    setCart(prev => {
      const existing = prev.find(item => sameLine(item, product));
      if (existing) {
        return prev.map(item =>
          sameLine(item, product) ? { ...item, quantity: item.quantity + qty } : item
        );
      }
      return [...prev, { ...product, quantity: qty }];
    });
    setIsCartDrawerOpen(true);
  };

  // Both take the cart line itself: its size, pack and colour pick the line.
  const removeFromCart = (line) => {
    setCart(prev => prev.filter(item => !sameLine(item, line)));
  };

  const updateQuantity = (line, delta) => {
    setCart(prev => prev.map(item => {
      if (sameLine(item, line)) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const toggleWishlist = (product) => {
    setWishlist(prev => {
      const exists = prev.find(item => item._id === product._id);
      if (exists) {
        return prev.filter(item => item._id !== product._id);
      }
      return [...prev, product];
    });
  };

  const isInWishlist = (productId) => {
    return wishlist.some(item => item._id === productId);
  };

  const logout = () => {
    const isAdminScope = window.location.pathname.startsWith('/admin');
    const tokenKey = isAdminScope ? 'admin_token' : 'customer_token';
    localStorage.removeItem(tokenKey);
    setIsAuthenticated(false);
    setUser(null);
  };

  return (
    <ShopContext.Provider value={{
      fetchData,
      refreshProducts,
      refreshProductBadges,
      products,
      productBadges,
      categories,
      banners,
      offerSections,
      offerSectionsReady,
      cart,
      wishlist,
      loading,
      isAuthLoading,
      isCartDrawerOpen,
      setIsCartDrawerOpen,
      selectedLocation,
      setDeliveryLocation,
      clearDeliveryLocation,
      isLocationModalOpen,
      openLocationModal,
      closeLocationModal,
      isAuthenticated,
      setIsAuthenticated,
      user,
      setUser,
      logout,
      addToCart,
      removeFromCart,
      updateQuantity,
      toggleWishlist,
      isInWishlist,
      lastOrder,
      lastOrderTotal,
      orderId,
      setOrderId,
      orderDetails,
      clearCart,
      verifyAndClearCart,
      // After an online payment of the cart succeeds (see utils/paidCart.js).
      emptyCart: () => setCart([]),
      settings,
      cartCount: cart.reduce((acc, item) => acc + item.quantity, 0),
      wishlistCount: wishlist.length,
      cartTotal: cart.reduce((acc, item) => acc + (item.price * item.quantity), 0)
    }}>
      {children}
    </ShopContext.Provider>
  );
};
