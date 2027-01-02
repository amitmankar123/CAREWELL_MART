import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  FiStar, FiHeart, FiShare2, FiShoppingCart, FiChevronLeft, FiChevronRight,
  FiTruck, FiCheckCircle, FiTag, FiX, FiMapPin
} from 'react-icons/fi';
import { useShop } from '../../context/ShopContext';
import api from '../../utils/api';
import { sizePriceFor, sizePriceRange, usesVariants, productColors, productPacks } from '../../utils/sizePricing';
import { PENDING_COUPON_KEY } from '../../utils/pendingCoupon';
import { productCategoryLinks } from '../../utils/categories';
import { resolveProductBadges, returnDaysOf } from '../../utils/productBadges';
import BadgeIcon from '../BadgeIcon';
import ProductCard from './ProductCard';
import { ProductImage, RatingPill, QtyStepper, Spinner, EmptyState, formatINR, estimateDelivery, InlineToast } from './app/ui';
import { deliveryLabel } from './app/delivery';

// Price per item in a pack, to the paisa: ₹961 for 20 → "₹48.05".
const formatPerItem = (value) =>
  `₹${(Number(value) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// How much the desktop hover zoom enlarges the photo.
const ZOOM_LEVEL = 2.5;

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { products, productBadges, categories, addToCart, toggleWishlist, isInWishlist, loading, isAuthenticated, user, setIsCartDrawerOpen, cartCount, settings, selectedLocation, openLocationModal } = useShop();
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const swipeStartX = useRef(null);
  // Desktop hover zoom: the cursor position over the main photo, as fractions
  // of its box, plus the box and zoom pane sizes measured on entry.
  const photoBoxRef = useRef(null);
  const galleryColRef = useRef(null);
  const [zoom, setZoom] = useState(null);
  const [isAdded, setIsAdded] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [selectedSize, setSelectedSize] = useState(null);
  const [sizeError, setSizeError] = useState('');
  // Variant products: the chosen pack (null = the first pack) and colour.
  const [selectedPack, setSelectedPack] = useState(null);
  const [selectedColor, setSelectedColor] = useState(null);
  const [colorError, setColorError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [toast, setToast] = useState(null);

  const product = products.find(p => p._id === id);

  // Review States
  const [reviews, setReviews] = useState([]);
  const [canSubmitReview, setCanSubmitReview] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: '' });
  const [reviewLoading, setReviewLoading] = useState(true);
  const [visibleReviews, setVisibleReviews] = useState(5);
  const [activeBadgeKey, setActiveBadgeKey] = useState(null);
  const [badgePopoverPos, setBadgePopoverPos] = useState(null);
  const badgeAreaRef = useRef(null);
  const badgeStripRef = useRef(null);
  const badgeBtnRefs = useRef({});
  const [badgeScroll, setBadgeScroll] = useState({ left: false, right: false });
  const [availableCoupons, setAvailableCoupons] = useState([]);

  const fetchAvailableCoupons = async () => {
    try {
      const res = await api.get('/coupons/public');
      setAvailableCoupons(res.data.data.coupons);
    } catch (err) {
      console.error("Failed to fetch offers:", err);
    }
  };

  const fetchReviews = async () => {
    try {
      setReviewLoading(true);
      const res = await api.get(`/reviews/product/${id}`);
      setReviews(res.data.data.reviews);
    } catch (err) {
      console.error("Failed to fetch reviews:", err);
    } finally {
      setReviewLoading(false);
    }
  };

  const checkEligibility = async () => {
    if (!isAuthenticated || !user) return;
    try {
      const res = await api.get(`/reviews/can-review/${id}`);
      setCanSubmitReview(res.data.data.canReview);
    } catch (err) {
      console.error("Eligibility check failed:", err);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewForm.comment.trim()) return;

    setIsSubmittingReview(true);
    try {
      await api.post('/reviews', {
        product: id,
        review: reviewForm.comment,
        rating: reviewForm.rating
      });
      setReviewForm({ rating: 5, comment: '' });
      setCanSubmitReview(false);
      fetchReviews(); // Refresh
      setToast({ msg: 'Thanks! Your review has been posted.', tone: 'success' });
    } catch (err) {
      setToast({ msg: err.response?.data?.message || 'Your review could not be posted. Try again.', tone: 'error' });
    } finally {
      setIsSubmittingReview(false);
    }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
    setSelectedImageIndex(0); // Reset index when product changes
    setAppliedCoupon(null);
    setSelectedSize(null); // Reset size when changing product
    setSizeError('');
    setSelectedPack(null);
    setSelectedColor(null);
    setColorError('');
    setQuantity(1);
    setVisibleReviews(5); // Reset visible reviews
    setActiveBadgeKey(null);
    setBadgePopoverPos(null);

    if (id) {
      fetchReviews();
      checkEligibility();
      fetchAvailableCoupons();
    }
  }, [id, isAuthenticated, user]);

  const similar = useMemo(() => {
    if (!product) return [];
    return products
      .filter((p) => p._id !== product._id && p.image && p.categoryCode === product.categoryCode)
      .slice(0, 10);
  }, [products, product]);

  const resolvedBadges = useMemo(
    () => (product ? resolveProductBadges(product, productBadges, settings) : []),
    [product, productBadges, settings]
  );

  const activeBadge = useMemo(
    () => (activeBadgeKey ? resolvedBadges.find((b) => b.key === activeBadgeKey) || null : null),
    [activeBadgeKey, resolvedBadges]
  );

  const updateBadgePopoverPos = useCallback((key = activeBadgeKey) => {
    const area = badgeAreaRef.current;
    const strip = badgeStripRef.current;
    const btn = key ? badgeBtnRefs.current[key] : null;
    if (!key || !area || !strip || !btn) {
      setBadgePopoverPos(null);
      return;
    }
    const areaRect = area.getBoundingClientRect();
    const stripRect = strip.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();

    // Hide the popover if the badge has scrolled out of view in the carousel.
    if (btnRect.right < stripRect.left + 8 || btnRect.left > stripRect.right - 8) {
      setActiveBadgeKey(null);
      setBadgePopoverPos(null);
      return;
    }

    const btnCenterViewport = btnRect.left + btnRect.width / 2;
    if (window.innerWidth < 640) {
      setBadgePopoverPos({
        left: 0,
        width: areaRect.width,
        arrowLeft: Math.max(20, Math.min(areaRect.width - 20, btnCenterViewport - areaRect.left)),
      });
      return;
    }

    const width = Math.min(500, Math.max(areaRect.width, 400), window.innerWidth - 32);
    const desiredViewportLeft = btnCenterViewport - Math.min(160, width * 0.35);
    const viewportLeft = Math.max(16, Math.min(window.innerWidth - 16 - width, desiredViewportLeft));
    setBadgePopoverPos({
      left: viewportLeft - areaRect.left,
      width,
      arrowLeft: Math.max(22, Math.min(width - 22, btnCenterViewport - viewportLeft)),
    });
  }, [activeBadgeKey]);

  const updateBadgeScroll = useCallback(() => {
    const el = badgeStripRef.current;
    if (!el) {
      setBadgeScroll({ left: false, right: false });
      return;
    }
    setBadgeScroll({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
    if (activeBadgeKey) updateBadgePopoverPos(activeBadgeKey);
  }, [activeBadgeKey, updateBadgePopoverPos]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      updateBadgeScroll();
      if (activeBadgeKey) updateBadgePopoverPos(activeBadgeKey);
    });
    const onResize = () => {
      updateBadgeScroll();
      if (activeBadgeKey) updateBadgePopoverPos(activeBadgeKey);
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, [resolvedBadges.length, id, activeBadgeKey, updateBadgeScroll, updateBadgePopoverPos]);

  useEffect(() => {
    if (!activeBadgeKey) return undefined;
    const onOutsideClick = (e) => {
      if (badgeAreaRef.current && !badgeAreaRef.current.contains(e.target)) {
        setActiveBadgeKey(null);
        setBadgePopoverPos(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setActiveBadgeKey(null);
        setBadgePopoverPos(null);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    document.addEventListener('touchstart', onOutsideClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      document.removeEventListener('touchstart', onOutsideClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [activeBadgeKey]);

  const scrollBadges = (dir) => {
    badgeStripRef.current?.scrollBy({ left: dir * 220, behavior: 'smooth' });
  };

  const handleBadgeClick = (key) => {
    if (activeBadgeKey === key) {
      setActiveBadgeKey(null);
      setBadgePopoverPos(null);
    } else {
      setActiveBadgeKey(key);
      requestAnimationFrame(() => updateBadgePopoverPos(key));
    }
  };

  if (loading && !product) return <Spinner className="min-h-[60vh]" />;

  if (!product) {
    return (
      <EmptyState
        className="min-h-[70vh] justify-center"
        title="This product isn't available"
        body="It may have been removed or is out of stock right now."
        action={<Link to="/shop" className="btn-primary btn-md">Browse products</Link>}
      />
    );
  }

  const validSizes = Array.isArray(product.sizes) ? product.sizes : [];
  const isVariant = usesVariants(product);
  const packs = productPacks(product);
  const colors = productColors(product);
  // The first pack is chosen until the buyer picks another; one colour is chosen for them.
  const activePack = packs.length ? (packs.find((p) => p.label === selectedPack) || packs[0]) : null;
  const activeColor = colors.length === 1 ? colors[0] : selectedColor;

  // The variants that fit what is chosen so far. An option not chosen yet
  // (size, colour) matches every value, so prices show "From" the cheapest.
  const variantsWhere = ({ size = selectedSize, pack = activePack?.label, color = activeColor } = {}) =>
    (product.variants || []).filter((v) =>
      (!validSizes.length || !size || v.size === size) &&
      (!packs.length || v.pack === pack) &&
      (!colors.length || !color || v.color === color));
  const inStock = (list) => list.some((v) => v.stock > 0);
  // The lowest price among options still in stock (all of them when none is).
  const cheapestOf = (list) => {
    const pool = inStock(list) ? list.filter((v) => v.stock > 0) : list;
    return pool.reduce((a, b) => (!a || b.price < a.price ? b : a), null);
  };

  const choiceComplete = (!validSizes.length || !!selectedSize) && (!colors.length || !!activeColor);
  const matching = isVariant ? variantsWhere() : [];
  const chosenVariant = isVariant && choiceComplete ? matching[0] || null : null;
  const shownVariant = chosenVariant || cheapestOf(matching);

  // Price of the chosen option; before everything is picked, the lowest price that fits.
  const priceRange = sizePriceRange(product);
  let unitPrice;
  let showFrom;
  if (isVariant) {
    unitPrice = shownVariant ? shownVariant.price : priceRange.min;
    showFrom = !chosenVariant && new Set(matching.map((v) => v.price)).size > 1;
  } else {
    unitPrice = selectedSize ? sizePriceFor(product, selectedSize) : priceRange.min;
    showFrom = priceRange.varies && !selectedSize;
  }
  const mrpSource = isVariant ? shownVariant?.oldPrice : product.oldPrice;

  const calculateDiscountedPrice = () => {
    if (!appliedCoupon) return unitPrice;
    if (appliedCoupon.discountType === 'percentage') {
      return Math.round(unitPrice * (1 - appliedCoupon.discountValue / 100));
    }
    return Math.max(0, unitPrice - appliedCoupon.discountValue);
  };

  const finalPrice = calculateDiscountedPrice();

  const mrp = mrpSource && mrpSource > unitPrice ? mrpSource : null;
  const discountPct = mrp ? Math.round(((mrp - finalPrice) / mrp) * 100) : 0;

  // Stock left for the chosen combination (variant products only).
  const variantStock = chosenVariant ? chosenVariant.stock : null;

  // Returns false (and points at the missing option) until every option is chosen.
  const checkChoice = () => {
    if (validSizes.length > 0 && !selectedSize) {
      setSizeError('Choose a size to continue.');
      document.getElementById('size-picker')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    if (colors.length > 0 && !activeColor) {
      setColorError('Choose a colour to continue.');
      document.getElementById('color-picker')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    if (isVariant && !chosenVariant) {
      setToast({ msg: 'This option is not available. Please choose another.', tone: 'error' });
      return false;
    }
    if (variantStock !== null && quantity > variantStock) {
      setToast({ msg: variantStock > 0 ? `Only ${variantStock} left of this option.` : 'This option is out of stock.', tone: 'error' });
      return false;
    }
    return true;
  };

  // What the cart line carries for a variant product.
  const variantLine = isVariant
    ? {
      selectedPack: activePack?.label || null,
      selectedColor: activeColor || null,
      packCount: activePack?.count,
      oldPrice: chosenVariant?.oldPrice ?? undefined,
      image: (activePack?.images && activePack.images[0]) || product.image,
    }
    : {};

  const handleAddToCart = () => {
    if (!checkChoice()) return;

    // The cart holds the real price; the coupon is applied once, on the whole
    // order, in the bag and at checkout (where the server re-checks it).
    addToCart({ ...product, price: unitPrice, quantity, selectedSize, ...variantLine });
    if (appliedCoupon?.code) sessionStorage.setItem(PENDING_COUPON_KEY, appliedCoupon.code);
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 2000);
  };

  const handleBuyNow = () => {
    if (!checkChoice()) return;

    const directProductData = {
      ...product,
      price: unitPrice,
      quantity: quantity,
      selectedSize,
      ...variantLine,
    };
    setIsCartDrawerOpen(false);
    // Checkout re-validates this code and sends it to the server with the order,
    // so the discount shown here is the discount charged.
    navigate('/checkout', { state: { directProduct: directProductData, couponApplied: appliedCoupon?.code || null } });
  };

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url });
      } else {
        await navigator.clipboard.writeText(url);
        setToast({ msg: 'Link copied', tone: 'success' });
      }
    } catch (e) { /* share dismissed */ }
  };

  const totalReviewsCount = reviews.length;
  const dynamicRating = totalReviewsCount > 0
    ? (reviews.reduce((acc, curr) => acc + curr.rating, 0) / totalReviewsCount).toFixed(1)
    : Number(product.rating || 5.0).toFixed(1);
  const ratingCount = Math.max(totalReviewsCount, Number(product.reviews) || 0);
  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => Math.round(r.rating) === star).length,
  }));
  const maxBucket = Math.max(1, ...distribution.map((d) => d.count));

  // The main photo (the chosen pack's photo when it has one), then up to 9
  // extra product photos.
  const packImage = (activePack?.images || []).find(Boolean);
  const gallery = [...new Set([packImage || product.image, ...(Array.isArray(product.gallery) ? product.gallery : [])].filter(Boolean))].slice(0, 10);
  if (!gallery.length) gallery.push(product.image);
  const showPhoto = (i) => setSelectedImageIndex((i + gallery.length) % gallery.length);
  const swipeHandlers = gallery.length > 1 ? {
    onTouchStart: (e) => { swipeStartX.current = e.touches[0].clientX; },
    onTouchEnd: (e) => {
      if (swipeStartX.current === null) return;
      const dx = e.changedTouches[0].clientX - swipeStartX.current;
      swipeStartX.current = null;
      if (Math.abs(dx) > 40) showPhoto(selectedImageIndex + (dx < 0 ? 1 : -1));
    },
  } : {};
  const currentImage = gallery[selectedImageIndex] || product.image;

  // Hover zoom (desktop with a mouse only): a lens follows the cursor over the
  // photo and a pane beside it, over the product info, shows that area enlarged.
  const handlePhotoMove = (e) => {
    if (!photoBoxRef.current || !galleryColRef.current) return;
    if (!window.matchMedia('(min-width: 1024px) and (hover: hover)').matches) return;
    const box = photoBoxRef.current.getBoundingClientRect();
    const col = galleryColRef.current.getBoundingClientRect();
    setZoom({
      x: Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)),
      y: Math.min(1, Math.max(0, (e.clientY - box.top) / box.height)),
      w: box.width,
      h: box.height,
      pw: col.width,
      ph: box.height,
    });
  };
  let zoomView = null;
  if (zoom) {
    const zw = zoom.w * ZOOM_LEVEL;
    const zh = zoom.h * ZOOM_LEVEL;
    const tx = Math.min(0, Math.max(zoom.pw - zw, zoom.pw / 2 - zoom.x * zw));
    const ty = Math.min(0, Math.max(zoom.ph - zh, zoom.ph / 2 - zoom.y * zh));
    zoomView = {
      zw, zh, tx, ty,
      lens: {
        left: -tx / ZOOM_LEVEL,
        top: -ty / ZOOM_LEVEL,
        width: Math.min(zoom.w, zoom.pw / ZOOM_LEVEL),
        height: Math.min(zoom.h, zoom.ph / ZOOM_LEVEL),
      },
    };
  }
  const liked = isInWishlist(product._id);
  const delivery = estimateDelivery(settings);
  const label = deliveryLabel(user, selectedLocation);

  // Links come from the live tree, so a renamed category still links correctly.
  const { mainLink, subLink, childLink } = productCategoryLinks(categories, product);

  // Out of stock: the chosen combination, or (before everything is chosen)
  // every combination that still fits; other products use the product stock.
  const outOfStock = isVariant
    ? (chosenVariant ? chosenVariant.stock <= 0 : !inStock(matching))
    : typeof product.stock === 'number' && product.stock <= 0;

  const details = [
    ['Brand', product.brand],
    ['Category', product.category],
    ['Subcategory', product.subCategory],
    ['Type', product.childCategory || null],
    ['Number of Items', activePack ? activePack.count : null],
    ['Colour', isVariant ? activeColor : null],
    ['Availability', isVariant
      ? (outOfStock ? 'Out of stock' : variantStock !== null && variantStock < 10 ? `Only ${variantStock} left` : 'In stock')
      : typeof product.stock === 'number' ? (product.stock > 0 ? 'In stock' : 'Out of stock') : null],
  ].filter(([, v]) => v);

  // Quantity can't go past the stock of the chosen combination.
  const incQuantity = () => setQuantity((q) => (variantStock !== null ? Math.min(Math.max(1, variantStock), q + 1) : q + 1));

  const actionButtons = (
    <div className="flex gap-3">
      <button
        type="button"
        onClick={handleAddToCart}
        disabled={outOfStock}
        className={`btn btn-lg flex-1 border-2 ${isAdded ? 'border-ok text-ok bg-ok-soft' : 'border-primary text-primary bg-white hover:bg-primary-soft'}`}
      >
        {isAdded ? <FiCheckCircle size={20} /> : <FiShoppingCart size={20} />}
        {isAdded ? 'Added' : 'Add to cart'}
      </button>
      <button type="button" onClick={handleBuyNow} disabled={outOfStock} className="btn-cta btn-lg flex-1">
        {outOfStock ? 'Out of stock' : 'Buy now'}
      </button>
    </div>
  );

  return (
    <div className="bg-white pb-actionbar lg:pb-12">
      <InlineToast message={toast?.msg} tone={toast?.tone} onClose={() => setToast(null)} />

      {/* Desktop breadcrumb */}
      <nav aria-label="Breadcrumb" className="hidden lg:block app-container lg:max-w-[1500px] pt-6 pb-4 text-sm text-ink-muted">
        <Link to="/" className="hover:text-primary">Home</Link>
        <FiChevronRight className="inline mx-1.5" size={14} />
        {mainLink ? <Link to={mainLink} className="hover:text-primary">{product.category}</Link> : <span>{product.category}</span>}
        {product.subCategory && (
          <>
            <FiChevronRight className="inline mx-1.5" size={14} />
            {subLink ? <Link to={subLink} className="hover:text-primary">{product.subCategory}</Link> : <span>{product.subCategory}</span>}
          </>
        )}
        {product.subCategory && product.childCategory && (
          <>
            <FiChevronRight className="inline mx-1.5" size={14} />
            {childLink ? <Link to={childLink} className="hover:text-primary">{product.childCategory}</Link> : <span>{product.childCategory}</span>}
          </>
        )}
      </nav>

      <div className="lg:app-container lg:max-w-[1500px] lg:grid lg:grid-cols-[minmax(0,625fr)_minmax(0,722fr)] lg:gap-6 lg:items-start">
        {/* Gallery */}
        <div ref={galleryColRef} className={`lg:sticky lg:top-[140px] ${zoom ? 'z-30' : ''} ${gallery.length > 1 ? 'lg:grid lg:grid-cols-[48px_minmax(0,1fr)] lg:gap-3' : ''}`}>
          <div
            ref={photoBoxRef}
            className={`relative bg-surface lg:rounded-3xl aspect-square overflow-hidden group/photo ${zoom ? 'cursor-crosshair' : ''}`}
            onMouseMove={handlePhotoMove}
            onMouseLeave={() => setZoom(null)}
            {...swipeHandlers}
          >
            <ProductImage key={currentImage} src={currentImage} alt={`${product.name}, photo ${selectedImageIndex + 1} of ${gallery.length}`} width={1000} loading="eager" imgClassName="object-contain mix-blend-multiply p-6 lg:p-10" />

            {zoomView && (
              <div
                aria-hidden="true"
                className="hidden lg:block absolute pointer-events-none border border-primary/40 bg-primary/10"
                style={zoomView.lens}
              />
            )}

            {gallery.length > 1 && (
              <>
                <span className="absolute left-3 bottom-3 lg:left-5 lg:bottom-5 h-7 px-2.5 rounded-full bg-ink/70 text-white text-[12px] font-bold tabular flex items-center" aria-live="polite">
                  {selectedImageIndex + 1} / {gallery.length}
                </span>
                <button type="button" onClick={() => showPhoto(selectedImageIndex - 1)} aria-label="Previous photo" className="hidden lg:flex absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/95 shadow-card items-center justify-center text-ink opacity-0 group-hover/photo:opacity-100 focus:opacity-100 transition-opacity">
                  <FiChevronLeft size={22} />
                </button>
                <button type="button" onClick={() => showPhoto(selectedImageIndex + 1)} aria-label="Next photo" className="hidden lg:flex absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/95 shadow-card items-center justify-center text-ink opacity-0 group-hover/photo:opacity-100 focus:opacity-100 transition-opacity">
                  <FiChevronRight size={22} />
                </button>
              </>
            )}

            {/* Mobile overlay controls */}
            <div className="lg:hidden absolute inset-x-0 top-0 flex items-center justify-between p-3">
              <button type="button" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))} aria-label="Go back" className="w-11 h-11 rounded-full bg-white/95 shadow-card flex items-center justify-center text-ink">
                <FiChevronLeft size={24} />
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={handleShare} aria-label="Share" className="w-11 h-11 rounded-full bg-white/95 shadow-card flex items-center justify-center text-ink">
                  <FiShare2 size={19} />
                </button>
                <Link to="/bag" aria-label={`Cart, ${cartCount} items`} className="relative w-11 h-11 rounded-full bg-white/95 shadow-card flex items-center justify-center text-ink">
                  <FiShoppingCart size={20} />
                  {cartCount > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-cta text-white text-[11px] font-bold flex items-center justify-center">{cartCount}</span>}
                </Link>
              </div>
            </div>

            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              aria-label={liked ? 'Remove from wishlist' : 'Save to wishlist'}
              aria-pressed={liked}
              className={`absolute right-3 bottom-3 lg:right-5 lg:top-5 lg:bottom-auto w-12 h-12 rounded-full bg-white shadow-card flex items-center justify-center ${liked ? 'text-cta' : 'text-ink'}`}
            >
              <FiHeart size={21} className={liked ? 'fill-current' : ''} />
            </button>
          </div>

          {/* Thumbnails: a row under the photo on phones, a column to its left
              on desktop (scrolls if there are more than fit beside the photo).
              Hovering one on desktop shows it, as clicking does. */}
          {gallery.length > 1 && (
            <div className="lg:relative lg:order-first">
              <div className="app-container lg:px-0 mt-3 lg:mt-0 flex gap-3 overflow-x-auto no-scrollbar lg:absolute lg:inset-0 lg:flex-col lg:gap-2.5 lg:overflow-x-hidden lg:overflow-y-auto">
                {gallery.map((img, idx) => (
                  <button
                    key={img + idx}
                    type="button"
                    onClick={() => setSelectedImageIndex(idx)}
                    onMouseEnter={() => { if (window.matchMedia('(hover: hover)').matches) setSelectedImageIndex(idx); }}
                    aria-label={`Photo ${idx + 1}`}
                    aria-current={selectedImageIndex === idx}
                    className={`w-[72px] h-[72px] lg:w-12 lg:h-12 shrink-0 rounded-2xl lg:rounded-xl bg-surface overflow-hidden border-2 transition-colors ${selectedImageIndex === idx ? 'border-primary' : 'border-transparent hover:border-line-strong'}`}
                  >
                    <ProductImage src={img} alt="" width={160} imgClassName="object-contain mix-blend-multiply p-1.5 lg:p-1" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Desktop hover zoom pane, over the product info beside the photo. */}
          {zoomView && (
            <div
              aria-hidden="true"
              className="hidden lg:block absolute top-0 left-[calc(100%+1.5rem)] overflow-hidden rounded-3xl border border-line bg-white shadow-card pointer-events-none"
              style={{ width: zoom.pw, height: zoom.ph }}
            >
              <img
                src={currentImage}
                alt=""
                className="absolute max-w-none object-contain mix-blend-multiply"
                style={{
                  width: zoomView.zw,
                  height: zoomView.zh,
                  padding: 40 * ZOOM_LEVEL,
                  transform: `translate(${zoomView.tx}px, ${zoomView.ty}px)`,
                }}
              />
            </div>
          )}
        </div>

        {/* Info + Buy box */}
        <div className="min-w-0 lg:grid lg:grid-cols-[minmax(0,394fr)_minmax(0,304fr)] lg:gap-3 lg:items-start">
        {/* Info */}
        <div className="mt-4 lg:mt-0 min-w-0">
          <div className="app-container lg:px-0">
            <p className="text-sm font-semibold text-primary lg:hidden">
              {product.category}{product.subCategory ? <span> · {product.subCategory}</span> : null}{product.childCategory ? <span> · {product.childCategory}</span> : null}
            </p>
            {product.brand && <p className="mt-1 lg:mt-0 text-sm font-bold text-primary">{product.brand}</p>}
            <h1 className="mt-1 text-[22px] lg:text-[24px] font-extrabold lg:font-bold text-ink leading-tight">{product.name}</h1>

            <div className="mt-2.5 flex items-center gap-2">
              {ratingCount > 0 && <RatingPill rating={dynamicRating} />}
              <span className="text-sm text-ink-muted">
                {ratingCount > 0
                  ? `${ratingCount.toLocaleString('en-IN')} rating${ratingCount === 1 ? '' : 's'}${totalReviewsCount ? ` & ${totalReviewsCount} review${totalReviewsCount === 1 ? '' : 's'}` : ''}`
                  : 'No reviews yet'}
              </span>
            </div>

            <div className="mt-4 flex items-baseline flex-wrap gap-x-3 gap-y-1">
              {discountPct > 0 && <span className="text-xl font-extrabold text-ok">↓{discountPct}%</span>}
              {(mrp || appliedCoupon) && (
                <span className="text-lg text-ink-faint line-through tabular">{formatINR(mrp || unitPrice)}</span>
              )}
              {showFrom && <span className="text-lg font-bold text-ink-soft">From</span>}
              <span className="text-[32px] font-extrabold text-ink tabular leading-none">{formatINR(finalPrice)}</span>
            </div>
            {activePack && activePack.count > 1 && (
              <p className="mt-1 text-sm font-semibold text-ink-soft tabular">({formatPerItem(finalPrice / activePack.count)} / count)</p>
            )}
            <p className="mt-1 text-sm text-ink-muted">Inclusive of all taxes</p>

            {appliedCoupon && (
              <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-ok-soft text-ok px-3 py-2 text-sm font-bold">
                <FiTag size={15} /> {appliedCoupon.code} applied
                <button type="button" onClick={() => setAppliedCoupon(null)} aria-label="Remove coupon" className="ml-1 w-6 h-6 rounded-full flex items-center justify-center hover:bg-ok/10">
                  <FiX size={14} />
                </button>
              </div>
            )}
          </div>

          {(validSizes.length > 0 || colors.length > 0 || packs.length > 0) && <div className="section-gap mt-5 lg:h-px lg:bg-line" />}
          {validSizes.length > 0 && (
            <>
              <div id="size-picker" className="app-container lg:px-0 pt-4">
                <h2 className="text-[15px] font-bold text-ink">
                  Size: <span className="font-medium text-ink-soft">{selectedSize || 'Choose one'}</span>
                </h2>
                <div className="mt-2.5 grid grid-cols-6 gap-1.5 lg:gap-2 lg:max-w-[480px]">
                  {validSizes.map((size) => {
                    // Variant products: the price of this size in the chosen pack (and colour).
                    const fits = isVariant ? variantsWhere({ size }) : [];
                    const sizePrice = isVariant ? cheapestOf(fits)?.price : sizePriceFor(product, size);
                    const soldOut = isVariant && !inStock(fits);
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => { setSelectedSize(size); setSizeError(''); }}
                        aria-pressed={selectedSize === size}
                        aria-label={soldOut ? `${size}, out of stock` : undefined}
                        className={`min-w-0 min-h-[38px] rounded-lg border-[1.5px] px-1 py-1 flex flex-col items-center justify-center text-center text-[13px] font-bold leading-tight break-words transition-colors ${selectedSize === size ? 'border-primary bg-primary-soft text-primary-dark' : soldOut ? 'border-dashed border-line-strong text-ink-faint' : 'border-line-strong text-ink hover:border-ink-faint'}`}
                      >
                        <span className="block max-w-full">{size}</span>
                        {priceRange.varies && sizePrice !== undefined && (
                          <span className="block max-w-full text-[10px] font-medium text-ink-muted tabular truncate">{formatINR(sizePrice)}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {sizeError && <p className="field-error" role="alert">{sizeError}</p>}
              </div>
            </>
          )}

          {colors.length > 0 && (
            <div id="color-picker" className="app-container lg:px-0 pt-4">
              <h2 className="text-[15px] font-bold text-ink">
                Colour: <span className="font-medium text-ink-soft">{activeColor || 'Choose one'}</span>
              </h2>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {colors.map((color) => {
                  const soldOut = !inStock(variantsWhere({ color }));
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => { setSelectedColor(color); setColorError(''); }}
                      aria-pressed={activeColor === color}
                      aria-label={soldOut ? `${color}, out of stock` : undefined}
                      className={`min-h-[38px] rounded-lg border-[1.5px] px-3 text-[13px] font-bold transition-colors ${activeColor === color ? 'border-primary bg-primary-soft text-primary-dark' : soldOut ? 'border-dashed border-line-strong text-ink-faint' : 'border-line-strong text-ink hover:border-ink-faint'}`}
                    >
                      {color}
                    </button>
                  );
                })}
              </div>
              {colorError && <p className="field-error" role="alert">{colorError}</p>}
            </div>
          )}

          {packs.length > 0 && (
            <div id="pack-picker" className="app-container lg:px-0 pt-4">
              <h2 className="text-[15px] font-bold text-ink">
                Unit Count: <span className="font-medium text-ink-soft">{activePack.label}</span>
              </h2>
              <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2 lg:max-w-[520px]">
                {packs.map((pack) => {
                  const fits = variantsWhere({ pack: pack.label });
                  const best = cheapestOf(fits);
                  const varies = new Set(fits.filter((v) => !inStock(fits) || v.stock > 0).map((v) => v.price)).size > 1;
                  const soldOut = !inStock(fits);
                  const on = activePack.label === pack.label;
                  return (
                    <button
                      key={pack.label}
                      type="button"
                      onClick={() => { setSelectedPack(pack.label); setSelectedImageIndex(0); }}
                      aria-pressed={on}
                      className={`min-w-0 rounded-xl border-[1.5px] text-left overflow-hidden transition-colors ${on ? 'border-primary ring-1 ring-primary' : soldOut ? 'border-dashed border-line-strong' : 'border-line-strong hover:border-ink-faint'}`}
                    >
                      <span className={`block px-3 py-1.5 text-[15px] font-extrabold border-b ${on ? 'bg-primary-soft text-primary-dark border-primary-line' : 'text-ink border-line'}`}>
                        {pack.label}
                      </span>
                      <span className="block px-3 py-2">
                        {best ? (
                          <>
                            <span className="block text-[15px] font-bold text-ink tabular">
                              {varies && <span className="text-[12px] font-medium text-ink-muted">From </span>}
                              {formatINR(best.price)}
                            </span>
                            <span className="block text-[12px] text-ink-muted tabular">({formatPerItem(best.price / pack.count)} / count)</span>
                            {best.oldPrice > best.price && (
                              <span className="block text-[12px] text-ink-faint line-through tabular">{formatINR(best.oldPrice)}</span>
                            )}
                            {soldOut && <span className="block text-[12px] font-semibold text-danger">Out of stock</span>}
                          </>
                        ) : (
                          <span className="block text-[12px] text-ink-muted">Not available</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="section-gap mt-5 lg:h-px lg:bg-line" />

          {/* Delivery */}
          <div className="app-container lg:px-0 py-5">
            <div className="lg:hidden flex items-center gap-3">
              <FiMapPin className="text-ink shrink-0" size={20} />
              <p className="flex-1 min-w-0 text-[15px] text-ink truncate">
                Deliver to <span className="font-bold">{label || 'your address'}</span>
              </p>
              <button type="button" onClick={openLocationModal} className="shrink-0 h-9 px-4 rounded-xl border border-line-strong text-sm font-bold text-primary flex items-center">
                {label ? 'Change' : 'Select'}
              </button>
            </div>
            <p className="lg:hidden mt-3 flex items-center gap-3 text-[15px]">
              <FiTruck className="text-ok shrink-0" size={20} />
              <span><span className="font-bold text-ok">FREE delivery</span> <span className="text-ink">by {delivery}</span></span>
            </p>

            {resolvedBadges.length > 0 && (
              <div ref={badgeAreaRef} className="relative mt-5 lg:mt-0">
                <div
                  ref={badgeStripRef}
                  onScroll={updateBadgeScroll}
                  className="flex items-start gap-2 sm:gap-3 overflow-x-auto no-scrollbar scroll-smooth pb-1"
                >
                  {resolvedBadges.map((badge) => {
                    const isOpen = activeBadgeKey === badge.key;
                    return (
                      <button
                        key={badge.key}
                        ref={(el) => {
                          if (el) badgeBtnRefs.current[badge.key] = el;
                          else delete badgeBtnRefs.current[badge.key];
                        }}
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={isOpen ? 'badge-info-popover' : undefined}
                        onClick={() => handleBadgeClick(badge.key)}
                        className={`w-[82px] sm:w-[88px] shrink-0 flex flex-col items-center gap-2 text-center rounded-2xl py-2 px-1 transition-colors ${isOpen ? 'bg-surface' : 'hover:bg-surface'}`}
                      >
                        <span className="w-11 h-11 rounded-full bg-primary-soft text-primary flex items-center justify-center overflow-hidden">
                          <BadgeIcon icon={badge.icon} iconImage={badge.iconImage} size={20} imgClassName="w-full h-full object-contain p-2" />
                        </span>
                        <span className="text-[12px] font-medium text-primary leading-tight line-clamp-2">
                          {badge.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {badgeScroll.left && (
                  <button
                    type="button"
                    onClick={() => scrollBadges(-1)}
                    aria-label="Scroll badges left"
                    className="hidden sm:flex absolute left-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white border border-line-strong shadow-card items-center justify-center text-ink hover:bg-surface"
                  >
                    <FiChevronLeft size={16} />
                  </button>
                )}
                {badgeScroll.right && (
                  <button
                    type="button"
                    onClick={() => scrollBadges(1)}
                    aria-label="Scroll badges right"
                    className="hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white border border-line-strong shadow-card items-center justify-center text-ink hover:bg-surface"
                  >
                    <FiChevronRight size={16} />
                  </button>
                )}

                {activeBadge && badgePopoverPos && (
                  <div
                    id="badge-info-popover"
                    role="dialog"
                    aria-label={activeBadge.title || activeBadge.label}
                    style={{ left: badgePopoverPos.left, width: badgePopoverPos.width }}
                    className="absolute top-[calc(100%+8px)] z-20 rounded-xl border border-line-strong bg-white p-4 sm:p-5 shadow-raised animate-fade-in"
                  >
                    <span
                      aria-hidden="true"
                      style={{ left: badgePopoverPos.arrowLeft }}
                      className="absolute -top-[7px] -translate-x-1/2 w-3.5 h-3.5 rotate-45 bg-white border-l border-t border-line-strong"
                    />
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-[15px] sm:text-[16px] font-bold text-ink leading-snug">
                        {activeBadge.title || activeBadge.label}
                      </h3>
                      <button
                        type="button"
                        onClick={() => { setActiveBadgeKey(null); setBadgePopoverPos(null); }}
                        aria-label="Close"
                        className="-mr-1 -mt-1 p-1 rounded-full text-ink-muted hover:text-ink hover:bg-surface shrink-0"
                      >
                        <FiX size={20} />
                      </button>
                    </div>
                    <p className="mt-2 text-[14px] text-ink-soft leading-relaxed">
                      {activeBadge.description || 'Quality and customer satisfaction guaranteed by Carewell Mart.'}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quantity (mobile) */}
          <div className="lg:hidden">
            <div className="section-gap" />
            <div className="app-container py-4 flex items-center justify-between">
              <span className="text-[15px] font-bold text-ink">Quantity</span>
              <QtyStepper value={quantity} onDec={() => setQuantity((q) => Math.max(1, q - 1))} onInc={incQuantity} />
            </div>
          </div>

          {/* Offers */}
          {availableCoupons && availableCoupons.length > 0 && (
            <>
              <div className="section-gap lg:hidden" />
              <div className="app-container lg:px-0 py-5 lg:pt-6">
                <h2 className="text-[17px] font-extrabold text-ink">Available offers</h2>
                <div className="mt-3 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 flex gap-3 overflow-x-auto no-scrollbar">
                  {availableCoupons.slice(0, 6).map((coupon) => {
                    const applied = appliedCoupon?.code === coupon.code;
                    return (
                      <div key={coupon._id} className={`w-[240px] shrink-0 rounded-2xl border-2 border-dashed p-4 ${applied ? 'border-ok bg-ok-soft' : 'border-line-strong'}`}>
                        <p className="flex items-center gap-2 text-[15px] font-extrabold text-ink"><FiTag className="text-cta" size={16} /> {coupon.code}</p>
                        <p className="mt-1 text-sm text-ink-muted">
                          Extra {coupon.discountType === 'percentage' ? `${coupon.discountValue}%` : formatINR(coupon.discountValue)} off
                        </p>
                        <button
                          type="button"
                          onClick={() => { if (!applied) setAppliedCoupon(coupon); }}
                          className={`mt-3 text-sm font-bold ${applied ? 'text-ok' : 'text-primary hover:underline'}`}
                        >
                          {applied ? 'Applied' : 'Apply'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Highlights */}
          {Array.isArray(product.about) && product.about.length > 0 && (
            <>
              <div className="section-gap lg:hidden" />
              <div className="app-container lg:px-0 py-5 lg:border-t lg:border-line lg:mt-4">
                <h2 className="text-[17px] font-extrabold text-ink">Highlights</h2>
                <ul className="mt-3 space-y-2.5">
                  {product.about.map((point, idx) => (
                    <li key={idx} className="flex gap-3 text-[15px] text-ink-soft leading-relaxed">
                      <span className="mt-2 w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {/* Description */}
          {product.description && (
            <>
              <div className="section-gap lg:hidden" />
              <div className="app-container lg:px-0 py-5 lg:border-t lg:border-line">
                <h2 className="text-[17px] font-extrabold text-ink">Description</h2>
                <p className="mt-3 text-[15px] text-ink-soft leading-relaxed whitespace-pre-line max-w-prose">{product.description}</p>
              </div>
            </>
          )}

          {/* Specifications */}
          {details.length > 0 && (
            <>
              <div className="section-gap lg:hidden" />
              <div className="app-container lg:px-0 py-5 lg:border-t lg:border-line">
                <h2 className="text-[17px] font-extrabold text-ink">Specifications</h2>
                <dl className="mt-2 divide-y divide-line">
                  {details.map(([k, v]) => (
                    <div key={k} className="grid grid-cols-2 gap-4 py-3.5 text-[15px]">
                      <dt className="text-ink-muted">{k}</dt>
                      <dd className="font-semibold text-ink capitalize">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </>
          )}
        </div>

        {/* Buy box (desktop): price, delivery, stock, quantity and the buttons,
            scrolling with the details (only the photo stays in view). Phones use
            the sticky action bar at the bottom instead. */}
        <aside aria-label="Buy this product" className="hidden lg:block rounded-3xl border border-line-strong bg-white p-4 xl:p-5">
          <p className="flex items-baseline flex-wrap gap-x-2">
            {showFrom && <span className="text-base font-bold text-ink-soft">From</span>}
            <span className="text-[28px] font-extrabold text-ink tabular leading-none">{formatINR(finalPrice)}</span>
            {activePack && activePack.count > 1 && (
              <span className="text-sm font-semibold text-ink-soft tabular">({formatPerItem(finalPrice / activePack.count)} / count)</span>
            )}
          </p>
          {(mrp || appliedCoupon) && (
            <p className="mt-1.5 text-sm text-ink-muted">
              M.R.P.: <span className="line-through tabular">{formatINR(mrp || unitPrice)}</span>
              {discountPct > 0 && <span className="ml-2 font-bold text-ok">{discountPct}% off</span>}
            </p>
          )}

          <p className="mt-4 flex items-start gap-2.5 text-[15px]">
            <FiTruck className="text-ok shrink-0 mt-0.5" size={18} />
            <span><span className="font-bold text-ok">FREE delivery</span> <span className="text-ink">by <span className="font-bold">{delivery}</span></span></span>
          </p>
          <p className="mt-2.5 flex items-start gap-2.5 text-sm">
            <FiMapPin className="text-ink shrink-0 mt-0.5" size={18} />
            <span className="min-w-0">
              <span className="text-ink">Deliver to <span className="font-bold">{label || 'your address'}</span></span>
              {' · '}
              <button type="button" onClick={openLocationModal} className="font-bold text-primary hover:underline">
                {label ? 'Change' : 'Select location'}
              </button>
            </span>
          </p>

          <p className={`mt-4 text-lg font-bold ${outOfStock ? 'text-danger' : 'text-ok'}`}>
            {outOfStock ? 'Out of stock' : 'In stock'}
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-ink">Quantity</span>
            <QtyStepper value={quantity} onDec={() => setQuantity((q) => Math.max(1, q - 1))} onInc={incQuantity} disabled={outOfStock} size="sm" />
          </div>

          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={outOfStock}
              className={`btn btn-lg w-full border-2 ${isAdded ? 'border-ok text-ok bg-ok-soft' : 'border-primary text-primary bg-white hover:bg-primary-soft'}`}
            >
              {isAdded ? <FiCheckCircle size={20} /> : <FiShoppingCart size={20} />}
              {isAdded ? 'Added' : 'Add to cart'}
            </button>
            <button type="button" onClick={handleBuyNow} disabled={outOfStock} className="btn-cta btn-lg w-full">
              {outOfStock ? 'Out of stock' : 'Buy now'}
            </button>
          </div>

          <dl className="mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="text-ink-muted">Sold by</dt>
            <dd className="font-semibold text-ink">Carewell Mart</dd>
            <dt className="text-ink-muted">Payment</dt>
            <dd className="font-semibold text-ink">Secure transaction</dd>
            <dt className="text-ink-muted">Returns</dt>
            <dd className="font-semibold text-ink">{returnDaysOf(product) ? `${returnDaysOf(product)}-day return` : 'Not returnable'}</dd>
          </dl>

          <button
            type="button"
            onClick={() => toggleWishlist(product)}
            aria-pressed={liked}
            className={`mt-5 w-full h-11 rounded-xl border border-line-strong text-[15px] font-bold flex items-center justify-center gap-2 hover:bg-surface ${liked ? 'text-cta' : 'text-ink'}`}
          >
            <FiHeart size={18} className={liked ? 'fill-current' : ''} />
            {liked ? 'Saved to wishlist' : 'Add to wishlist'}
          </button>
        </aside>
        </div>
      </div>

      {/* Ratings & reviews */}
      <div className="section-gap lg:hidden" />
      <section className="app-container py-6 lg:py-12 lg:mt-8 lg:border-t lg:border-line" aria-label="Ratings and reviews">
        <div className="lg:grid lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4">
            <h2 className="text-[17px] lg:text-[22px] font-extrabold text-ink">Ratings & reviews</h2>
            <div className={`mt-4 flex items-center gap-6 ${ratingCount > 0 ? '' : 'hidden'}`}>
              <div className="text-center shrink-0">
                <p className="flex items-center gap-1 text-[40px] font-extrabold text-ink leading-none tabular">
                  {dynamicRating} <FiStar className="fill-ok text-ok" size={24} />
                </p>
                <p className="mt-1 text-sm text-ink-muted">{ratingCount.toLocaleString('en-IN')} rating{ratingCount === 1 ? '' : 's'}</p>
              </div>
              <ul className="flex-1 space-y-1.5">
                {distribution.map(({ star, count }) => (
                  <li key={star} className="flex items-center gap-2 text-[13px] text-ink-muted tabular">
                    <span className="w-6">{star}★</span>
                    <span className="flex-1 h-2 rounded-full bg-surface overflow-hidden">
                      <span
                        className={`block h-full rounded-full ${star >= 4 ? 'bg-ok' : star === 3 ? 'bg-[#F5B800]' : 'bg-danger'}`}
                        style={{ width: `${(count / maxBucket) * 100}%` }}
                      />
                    </span>
                    <span className="w-8 text-right">{count}</span>
                  </li>
                ))}
              </ul>
            </div>

            {canSubmitReview && (
              <form onSubmit={handleReviewSubmit} className="mt-6 rounded-2xl bg-surface p-4">
                <p className="text-[15px] font-bold text-ink">Rate this product</p>
                <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Your rating">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      role="radio"
                      aria-checked={reviewForm.rating === num}
                      aria-label={`${num} star${num > 1 ? 's' : ''}`}
                      onClick={() => setReviewForm((prev) => ({ ...prev, rating: num }))}
                      className={`w-10 h-10 flex items-center justify-center ${reviewForm.rating >= num ? 'text-ok' : 'text-line-strong'}`}
                    >
                      <FiStar size={26} className={reviewForm.rating >= num ? 'fill-current' : ''} />
                    </button>
                  ))}
                </div>
                <label className="sr-only" htmlFor="review-text">Your review</label>
                <textarea
                  id="review-text"
                  placeholder="What did you like or dislike? How has it helped?"
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm((prev) => ({ ...prev, comment: e.target.value }))}
                  required
                  className="field h-auto min-h-[100px] py-3 mt-2"
                />
                <button type="submit" disabled={isSubmittingReview} className="btn-primary btn-md w-full mt-3">
                  {isSubmittingReview ? 'Posting…' : 'Post review'}
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-8 mt-6 lg:mt-0">
            {reviewLoading ? (
              <div className="animate-pulse space-y-4">
                {[1, 2].map((i) => <div key={i} className="h-24 bg-surface rounded-2xl" />)}
              </div>
            ) : reviews.length > 0 ? (
              <>
                <ul className="divide-y divide-line">
                  {reviews.slice(0, visibleReviews).map((r) => (
                    <li key={r._id} className="py-4 first:pt-0">
                      <div className="flex items-center gap-2">
                        <RatingPill rating={r.rating} size="sm" />
                        <span className="text-[15px] font-bold text-ink">{r.user?.name || 'Verified buyer'}</span>
                      </div>
                      <p className="mt-2 text-[15px] text-ink-soft leading-relaxed">{r.review}</p>
                      <p className="mt-2 flex items-center gap-1.5 text-[13px] text-ink-faint">
                        <FiCheckCircle className="text-ok" size={13} /> Verified purchase · {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </li>
                  ))}
                </ul>
                {visibleReviews < reviews.length && (
                  <button type="button" onClick={() => setVisibleReviews((prev) => prev + 5)} className="btn-ghost btn-md w-full mt-2">
                    Show more reviews
                  </button>
                )}
              </>
            ) : (
              <div className="rounded-2xl bg-surface px-5 py-8 text-center">
                <p className="text-[15px] font-bold text-ink">No reviews yet</p>
                <p className="mt-1 text-sm text-ink-muted">Bought this product? You can review it once it's delivered.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Similar products */}
      {similar.length > 0 && (
        <>
          <div className="section-gap lg:hidden" />
          <section className="py-6 lg:py-10" aria-label="Similar products">
            <div className="app-container">
              <h2 className="text-[17px] lg:text-[22px] font-extrabold text-ink">Similar products</h2>
              <div className="mt-4 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 flex gap-3 lg:gap-5 overflow-x-auto no-scrollbar lg:grid lg:grid-cols-5 lg:overflow-visible">
                {similar.slice(0, 10).map((p, i) => (
                  <div key={p._id} className={`w-[44%] sm:w-[30%] lg:w-auto shrink-0 ${i >= 5 ? 'lg:hidden' : ''}`}>
                    <ProductCard product={p} />
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Mobile action bar */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white shadow-bar pb-safe">
        <div className="app-container py-3">{actionButtons}</div>
      </div>
    </div>
  );
};

export default ProductDetail;
