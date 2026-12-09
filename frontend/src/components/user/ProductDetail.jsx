import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  FiStar, FiHeart, FiShare2, FiShoppingCart, FiChevronLeft, FiChevronRight,
  FiShield, FiTruck, FiRefreshCw, FiCheckCircle, FiTag, FiX, FiMapPin, FiCreditCard
} from 'react-icons/fi';
import { useShop } from '../../context/ShopContext';
import api from '../../utils/api';
import { sizePriceFor, sizePriceRange } from '../../utils/sizePricing';
import { PENDING_COUPON_KEY } from '../../utils/pendingCoupon';
import { productCategoryLinks } from '../../utils/categories';
import ProductCard from './ProductCard';
import { ProductImage, RatingPill, QtyStepper, Sheet, Spinner, EmptyState, formatINR, estimateDelivery, InlineToast } from './app/ui';
import { deliveryLabel } from './app/delivery';

// Days the admin set for this product; empty or 0 means it cannot be returned.
const returnDaysOf = (product) => (product?.returnWindowDays > 0 ? product.returnWindowDays : 0);

const policyCopy = (settings, returnDays = 0) => ({
  'Genuine': {
    title: 'Genuine products',
    icon: <FiShield />,
    desc: 'Every product is sourced from the brand or its authorised distributors, and checked before it is packed.'
  },
  'Fast Delivery': {
    title: 'Free delivery',
    icon: <FiTruck />,
    desc: `Delivery is free on this product. Most orders arrive within ${(settings?.estDeliveryDays || '3-5 business days').toLowerCase()}, and you can follow every step from My orders.`
  },
  '7 Days Return': {
    title: returnDays ? `${returnDays}-day return` : 'No returns',
    icon: <FiRefreshCw />,
    desc: returnDays
      ? `If the product arrives damaged, faulty or different from what you ordered, return it for a refund from My orders within ${returnDays} ${returnDays === 1 ? 'day' : 'days'} of delivery.`
      : 'This product cannot be returned once it is delivered. Please check the details before you order.'
  },
  'Cash on delivery': {
    title: 'Cash on delivery',
    icon: <FiCreditCard />,
    desc: 'Pay in cash or by UPI when your order arrives at your door.'
  }
});

const PolicySheet = ({ open, onClose, initialTab = 'Genuine', settings, returnDays = 0 }) => {
  const [activeTab, setActiveTab] = useState(initialTab);
  useEffect(() => setActiveTab(initialTab), [initialTab, open]);
  const policies = policyCopy(settings, returnDays);
  const p = policies[activeTab] || policies.Genuine;
  return (
    <Sheet open={open} onClose={onClose} title="Shop with confidence" footer={<button type="button" onClick={onClose} className="btn-primary btn-md w-full">Got it</button>}>
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 pb-3">
        {Object.keys(policies).map((tab) => (
          <button key={tab} type="button" onClick={() => setActiveTab(tab)} className={activeTab === tab ? 'chip-on' : 'chip-off'}>
            {policies[tab].title}
          </button>
        ))}
      </div>
      <div className="flex flex-col items-center text-center py-6">
        <div className="w-16 h-16 rounded-full bg-primary-soft text-primary flex items-center justify-center text-2xl mb-4">{p.icon}</div>
        <h3 className="text-lg font-extrabold text-ink">{p.title}</h3>
        <p className="mt-2 text-[15px] text-ink-muted leading-relaxed max-w-sm">{p.desc}</p>
      </div>
    </Sheet>
  );
};

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { products, categories, addToCart, toggleWishlist, isInWishlist, loading, isAuthenticated, user, setIsCartDrawerOpen, cartCount, settings } = useShop();
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const swipeStartX = useRef(null);
  const [isAdded, setIsAdded] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [selectedSize, setSelectedSize] = useState(null);
  const [sizeError, setSizeError] = useState('');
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
  const [isPolicyModalOpen, setIsPolicyModalOpen] = useState(false);
  const [selectedPolicyTab, setSelectedPolicyTab] = useState('Genuine');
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
    setQuantity(1);
    setVisibleReviews(5); // Reset visible reviews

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

  // Price of the chosen size; before a size is picked, the lowest size price.
  const priceRange = sizePriceRange(product);
  const unitPrice = selectedSize ? sizePriceFor(product, selectedSize) : priceRange.min;
  const showFrom = priceRange.varies && !selectedSize;

  const calculateDiscountedPrice = () => {
    if (!appliedCoupon) return unitPrice;
    if (appliedCoupon.discountType === 'percentage') {
      return Math.round(unitPrice * (1 - appliedCoupon.discountValue / 100));
    }
    return Math.max(0, unitPrice - appliedCoupon.discountValue);
  };

  const finalPrice = calculateDiscountedPrice();

  const mrp = product.oldPrice && product.oldPrice > unitPrice ? product.oldPrice : null;
  const discountPct = mrp ? Math.round(((mrp - finalPrice) / mrp) * 100) : 0;

  const validSizes = Array.isArray(product.sizes) ? product.sizes : [];

  const handleAddToCart = () => {
    if (validSizes.length > 0 && !selectedSize) {
      setSizeError('Choose a size to continue.');
      document.getElementById('size-picker')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    // The cart holds the real price; the coupon is applied once, on the whole
    // order, in the bag and at checkout (where the server re-checks it).
    addToCart({ ...product, price: unitPrice, quantity, selectedSize });
    if (appliedCoupon?.code) sessionStorage.setItem(PENDING_COUPON_KEY, appliedCoupon.code);
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 2000);
  };

  const handleBuyNow = () => {
    if (validSizes.length > 0 && !selectedSize) {
      setSizeError('Choose a size to continue.');
      document.getElementById('size-picker')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const directProductData = {
      ...product,
      price: unitPrice,
      quantity: quantity,
      selectedSize,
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

  // Main photo first, then up to 9 extra photos.
  const gallery = [...new Set([product.image, ...(Array.isArray(product.gallery) ? product.gallery : [])].filter(Boolean))].slice(0, 10);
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
  const liked = isInWishlist(product._id);
  const delivery = estimateDelivery(settings);
  const label = deliveryLabel(user);

  // Links come from the live tree, so a renamed category still links correctly.
  const { mainLink, subLink } = productCategoryLinks(categories, product);

  const details = [
    ['Brand', product.brand],
    ['Category', product.category],
    ['Subcategory', product.subCategory],
    ['Availability', typeof product.stock === 'number' ? (product.stock > 0 ? 'In stock' : 'Out of stock') : null],
  ].filter(([, v]) => v);

  const outOfStock = typeof product.stock === 'number' && product.stock <= 0;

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
      <PolicySheet open={isPolicyModalOpen} onClose={() => setIsPolicyModalOpen(false)} initialTab={selectedPolicyTab} settings={settings} returnDays={returnDaysOf(product)} />
      <InlineToast message={toast?.msg} tone={toast?.tone} onClose={() => setToast(null)} />

      {/* Desktop breadcrumb */}
      <nav aria-label="Breadcrumb" className="hidden lg:block app-container pt-6 pb-4 text-sm text-ink-muted">
        <Link to="/" className="hover:text-primary">Home</Link>
        <FiChevronRight className="inline mx-1.5" size={14} />
        {mainLink ? <Link to={mainLink} className="hover:text-primary">{product.category}</Link> : <span>{product.category}</span>}
        {product.subCategory && (
          <>
            <FiChevronRight className="inline mx-1.5" size={14} />
            {subLink ? <Link to={subLink} className="hover:text-primary">{product.subCategory}</Link> : <span>{product.subCategory}</span>}
          </>
        )}
      </nav>

      <div className="lg:app-container lg:grid lg:grid-cols-12 lg:gap-12 lg:items-start">
        {/* Gallery */}
        <div className="lg:col-span-6 lg:sticky lg:top-[96px]">
          <div className="relative bg-surface lg:rounded-3xl aspect-square overflow-hidden group/photo" {...swipeHandlers}>
            <ProductImage key={currentImage} src={currentImage} alt={`${product.name}, photo ${selectedImageIndex + 1} of ${gallery.length}`} loading="eager" imgClassName="object-contain mix-blend-multiply p-6 lg:p-10" />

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

          {gallery.length > 1 && (
            <div className="app-container lg:px-0 mt-3 flex gap-3 overflow-x-auto no-scrollbar">
              {gallery.map((img, idx) => (
                <button
                  key={img + idx}
                  type="button"
                  onClick={() => setSelectedImageIndex(idx)}
                  aria-label={`Photo ${idx + 1}`}
                  aria-current={selectedImageIndex === idx}
                  className={`w-[72px] h-[72px] lg:w-20 lg:h-20 shrink-0 rounded-2xl bg-surface overflow-hidden border-2 transition-colors ${selectedImageIndex === idx ? 'border-primary' : 'border-transparent hover:border-line-strong'}`}
                >
                  <ProductImage src={img} alt="" imgClassName="object-contain mix-blend-multiply p-1.5" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="lg:col-span-6 mt-4 lg:mt-0">
          <div className="app-container lg:px-0">
            <p className="text-sm font-semibold text-primary lg:hidden">
              {product.category}{product.subCategory ? <span> · {product.subCategory}</span> : null}
            </p>
            {product.brand && <p className="hidden lg:block text-sm font-bold text-primary">{product.brand}</p>}
            <h1 className="mt-1 text-[22px] lg:text-[32px] font-extrabold text-ink leading-tight">{product.name}</h1>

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

          {validSizes.length > 0 && (
            <>
              <div className="section-gap mt-5" />
              <div id="size-picker" className="app-container lg:px-0 py-4">
                <h2 className="text-[15px] font-bold text-ink">
                  Size: <span className="font-medium text-ink-soft">{selectedSize || 'Choose one'}</span>
                </h2>
                <div className="mt-2.5 grid grid-cols-6 gap-1.5 lg:gap-2 lg:max-w-[480px]">
                  {validSizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => { setSelectedSize(size); setSizeError(''); }}
                      aria-pressed={selectedSize === size}
                      className={`min-w-0 min-h-[38px] rounded-lg border-[1.5px] px-1 py-1 flex flex-col items-center justify-center text-center text-[13px] font-bold leading-tight break-words transition-colors ${selectedSize === size ? 'border-primary bg-primary-soft text-primary-dark' : 'border-line-strong text-ink hover:border-ink-faint'}`}
                    >
                      <span className="block max-w-full">{size}</span>
                      {priceRange.varies && (
                        <span className="block max-w-full text-[10px] font-medium text-ink-muted tabular truncate">{formatINR(sizePriceFor(product, size))}</span>
                      )}
                    </button>
                  ))}
                </div>
                {sizeError && <p className="field-error" role="alert">{sizeError}</p>}
              </div>
            </>
          )}

          <div className="section-gap mt-5 lg:mt-6" />

          {/* Delivery */}
          <div className="app-container lg:px-0 py-5">
            <div className="flex items-center gap-3">
              <FiMapPin className="text-ink shrink-0" size={20} />
              <p className="flex-1 min-w-0 text-[15px] text-ink truncate">
                Deliver to <span className="font-bold">{label || 'your address'}</span>
              </p>
              <Link to={isAuthenticated ? '/profile' : '/login'} className="shrink-0 h-9 px-4 rounded-xl border border-line-strong text-sm font-bold text-primary flex items-center">
                {isAuthenticated ? 'Change' : 'Log in'}
              </Link>
            </div>
            <p className="mt-3 flex items-center gap-3 text-[15px]">
              <FiTruck className="text-ok shrink-0" size={20} />
              <span><span className="font-bold text-ok">FREE delivery</span> <span className="text-ink">by {delivery}</span></span>
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2">
              {[
                { icon: FiRefreshCw, label: returnDaysOf(product) ? `${returnDaysOf(product)}-day return` : 'Returns not available', tab: '7 Days Return' },
                ...(settings?.isCodEnabled !== false ? [{ icon: FiCreditCard, label: 'Cash on delivery', tab: 'Cash on delivery' }] : []),
                { icon: FiShield, label: 'Genuine product', tab: 'Genuine' },
              ].map(({ icon: Icon, label: text, tab }) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => { setSelectedPolicyTab(tab); setIsPolicyModalOpen(true); }}
                  className="flex flex-col items-center gap-2 text-center rounded-2xl py-2 hover:bg-surface"
                >
                  <span className="w-12 h-12 rounded-full bg-primary-soft text-primary flex items-center justify-center"><Icon size={20} /></span>
                  <span className="text-[13px] font-medium text-ink-soft leading-tight">{text}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Quantity + actions (desktop) */}
          <div className="hidden lg:block border-t border-line pt-6 pb-2">
            <div className="flex items-center gap-4 mb-4">
              <span className="text-[15px] font-bold text-ink">Quantity</span>
              <QtyStepper value={quantity} onDec={() => setQuantity((q) => Math.max(1, q - 1))} onInc={() => setQuantity((q) => q + 1)} />
            </div>
            {actionButtons}
          </div>

          {/* Quantity (mobile) */}
          <div className="lg:hidden">
            <div className="section-gap" />
            <div className="app-container py-4 flex items-center justify-between">
              <span className="text-[15px] font-bold text-ink">Quantity</span>
              <QtyStepper value={quantity} onDec={() => setQuantity((q) => Math.max(1, q - 1))} onInc={() => setQuantity((q) => q + 1)} />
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
