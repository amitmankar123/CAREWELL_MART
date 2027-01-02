import React, { useState, useEffect } from 'react';
import { useShop } from '../../context/ShopContext';
import { PENDING_COUPON_KEY } from '../../utils/pendingCoupon';
import { lineKey, choiceSummary } from '../../utils/sizePricing';
import { Link, useNavigate } from 'react-router-dom';
import { FiShoppingCart, FiTrash2, FiMapPin, FiTag, FiCheckCircle, FiShield, FiX } from 'react-icons/fi';
import api from '../../utils/api';
import { PageHeader, ProductImage, QtyStepper, EmptyState, formatINR, estimateDelivery } from './app/ui';

const Bag = () => {
  const { cart, updateQuantity, removeFromCart, cartTotal, cartCount, toggleWishlist, isInWishlist, user, isAuthenticated, settings, selectedLocation, openLocationModal } = useShop();
  const navigate = useNavigate();

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);

  // Derive final values conditionally based on active coupon context
  let discountAmount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.discountType === 'percentage') {
      discountAmount = Math.round((cartTotal * appliedCoupon.discountValue) / 100);
    } else {
      discountAmount = appliedCoupon.discountValue;
    }
  }
  const finalTotal = Math.max(0, cartTotal - discountAmount);

  // MRP view: what the items would cost before product discounts
  const mrpTotal = cart.reduce((acc, item) => acc + (Math.max(item.oldPrice || 0, item.price) * item.quantity), 0);
  const productSavings = Math.max(0, mrpTotal - cartTotal);
  const totalSavings = productSavings + discountAmount;

  const validateCoupon = async () => {
    if (!couponCode) return;
    setCouponLoading(true);
    setCouponError('');
    try {
      const res = await api.post('/coupons/validate', { code: couponCode });
      setAppliedCoupon(res.data.data.coupon);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.response?.data?.message || 'This code is invalid or has expired.');
    } finally {
      setCouponLoading(false);
    }
  };

  // A coupon chosen on a product page before "Add to cart" is applied here, to the
  // whole order, so the bag, checkout and the server all use the same discount.
  useEffect(() => {
    const pending = sessionStorage.getItem(PENDING_COUPON_KEY);
    if (!pending) return;
    sessionStorage.removeItem(PENDING_COUPON_KEY);
    setCouponCode(pending);
    api.post('/coupons/validate', { code: pending })
      .then((res) => setAppliedCoupon(res.data.data.coupon))
      .catch((err) => setCouponError(err.response?.data?.message || 'This code is invalid or has expired.'));
  }, []);

  const goToCheckout = () =>
    navigate('/checkout', { state: { appliedCoupon, finalTotal, discountAmount, couponApplied: appliedCoupon?.code } });

  const saveForLater = (item) => {
    if (!isInWishlist(item._id)) toggleWishlist(item);
    removeFromCart(item);
  };

  if (cart.length === 0) {
    return (
      <>
        <PageHeader title="My cart" />
        <EmptyState
          className="min-h-[60vh] justify-center"
          icon={<FiShoppingCart size={34} />}
          title="Your cart is empty"
          body="Browse mobility aids, health monitors and more. Items you add will show up here."
          action={<Link to="/categories" className="btn-cta btn-md">Start shopping</Link>}
        />
      </>
    );
  }

  const delivery = estimateDelivery(settings);
  const address = user?.address;

  const priceDetails = (
    <div className="card p-5 lg:p-6">
      <h2 className="text-[17px] font-extrabold text-ink">Price details</h2>
      <dl className="mt-4 space-y-3 text-[15px]">
        <div className="flex justify-between">
          <dt className="text-ink-soft">Price ({cartCount} item{cartCount === 1 ? '' : 's'})</dt>
          <dd className="text-ink tabular">{formatINR(mrpTotal)}</dd>
        </div>
        {productSavings > 0 && (
          <div className="flex justify-between">
            <dt className="text-ink-soft">Discount</dt>
            <dd className="text-ok font-semibold tabular">−{formatINR(productSavings)}</dd>
          </div>
        )}
        {appliedCoupon && (
          <div className="flex justify-between">
            <dt className="text-ink-soft">Coupon ({appliedCoupon.code})</dt>
            <dd className="text-ok font-semibold tabular">−{formatINR(discountAmount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-ink-soft">Delivery charges</dt>
          <dd className="text-ok font-semibold">FREE</dd>
        </div>
      </dl>
      <div className="my-4 border-t border-dashed border-line-strong" />
      <div className="flex justify-between text-[17px] font-extrabold text-ink">
        <span>Total amount</span>
        <span className="tabular">{formatINR(finalTotal)}</span>
      </div>
      {totalSavings > 0 && (
        <p className="mt-4 rounded-xl bg-ok-soft px-4 py-3 text-[15px] font-bold text-ok">
          You will save {formatINR(totalSavings)} on this order
        </p>
      )}
      <button type="button" onClick={goToCheckout} className="hidden lg:flex btn-cta btn-lg w-full mt-5">
        Place order
      </button>
    </div>
  );

  return (
    <div className="bg-surface lg:bg-white min-h-screen pb-actionbar lg:pb-12">
      <PageHeader title="My cart" subtitle={`${cartCount} item${cartCount === 1 ? '' : 's'}`} className="bg-white" />

      <div className="lg:app-container lg:grid lg:grid-cols-12 lg:gap-8 lg:items-start">
        <div className="lg:col-span-8 space-y-2 lg:space-y-4">
          {/* Delivery address */}
          <div className="bg-white lg:card px-4 py-4 lg:p-5 flex items-center gap-3">
            <FiMapPin className="text-ink shrink-0" size={20} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] text-ink truncate">
                Deliver to <span className="font-bold">{selectedLocation ? [selectedLocation.area || selectedLocation.city, selectedLocation.pincode].filter(Boolean).join(' - ') : (user?.name && user.name !== 'Valued Customer' ? user.name : 'you')}</span>
              </p>
              <p className="text-[13px] text-ink-muted truncate">
                {selectedLocation ? [selectedLocation.district, selectedLocation.state].filter(Boolean).join(', ') || 'Delivery location selected' : (address || (isAuthenticated ? 'Add your address at checkout' : 'Select your delivery location'))}
              </p>
            </div>
            <button type="button" onClick={openLocationModal} className="shrink-0 h-9 px-4 rounded-xl border border-line-strong text-sm font-bold text-primary flex items-center hover:bg-primary-soft transition-colors">
              {selectedLocation || address ? 'Change' : 'Select'}
            </button>
          </div>

          {/* Items */}
          <ul className="space-y-2 lg:space-y-4">
            {cart.map((item) => {
              const pct = item.oldPrice && item.oldPrice > item.price ? Math.round(((item.oldPrice - item.price) / item.oldPrice) * 100) : 0;
              return (
                <li key={lineKey(item)} className="bg-white lg:card px-4 py-4 lg:p-5">
                  <div className="flex gap-4">
                    <Link to={`/product/${item._id}`} className="w-24 h-24 lg:w-28 lg:h-28 shrink-0 rounded-2xl bg-surface overflow-hidden">
                      <ProductImage src={item.image} alt={item.name} width={240} loading="eager" imgClassName="object-contain mix-blend-multiply p-2" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link to={`/product/${item._id}`} className="text-[15px] lg:text-base font-semibold text-ink leading-snug line-clamp-2 hover:text-primary">
                        {item.name}
                      </Link>
                      {choiceSummary(item) && <p className="mt-0.5 text-sm text-ink-muted">{choiceSummary(item)}</p>}
                      <div className="mt-1.5 flex items-baseline flex-wrap gap-x-2">
                        {pct > 0 && <span className="text-[15px] font-bold text-ok">↓{pct}%</span>}
                        {pct > 0 && <span className="text-sm text-ink-faint line-through tabular">{formatINR(item.oldPrice)}</span>}
                        <span className="text-lg font-extrabold text-ink tabular">{formatINR(item.price)}</span>
                      </div>
                      <p className="mt-1 text-[13px] text-ink-muted">
                        Delivery by {delivery} · <span className="font-semibold text-ok">FREE</span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <QtyStepper
                      size="sm"
                      value={item.quantity}
                      onDec={() => updateQuantity(item, -1)}
                      onInc={() => updateQuantity(item, 1)}
                    />
                    <div className="flex-1" />
                    <button type="button" onClick={() => saveForLater(item)} className="h-9 px-3 rounded-xl text-sm font-bold text-ink-soft hover:bg-surface">
                      Save for later
                    </button>
                    <button type="button" onClick={() => removeFromCart(item)} className="h-9 px-3 rounded-xl text-sm font-bold text-ink-soft hover:bg-surface hover:text-danger flex items-center gap-1.5">
                      <FiTrash2 size={15} /> Remove
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <aside className="lg:col-span-4 lg:sticky lg:top-[140px] mt-2 lg:mt-0 space-y-2 lg:space-y-4">
          {/* Coupon */}
          <div className="bg-white lg:card px-4 py-4 lg:p-5">
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-ink"><FiTag className="text-cta" /> Apply coupon</h2>
            {!appliedCoupon ? (
              <>
                <div className="mt-3 flex gap-2">
                  <label htmlFor="coupon" className="sr-only">Coupon code</label>
                  <input
                    id="coupon"
                    type="text"
                    value={couponCode}
                    onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setCouponError(''); }}
                    placeholder="Enter coupon code"
                    className="field flex-1 uppercase placeholder:normal-case"
                  />
                  <button type="button" onClick={validateCoupon} disabled={couponLoading || !couponCode} className="btn-outline btn-md shrink-0">
                    {couponLoading ? 'Checking…' : 'Apply'}
                  </button>
                </div>
                {couponError && <p className="field-error" role="alert">{couponError}</p>}
              </>
            ) : (
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-ok-soft px-4 py-3">
                <FiCheckCircle className="text-ok shrink-0" size={18} />
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold text-ok">{appliedCoupon.code} applied</p>
                  <p className="text-[13px] text-ok/80">You save {formatINR(discountAmount)}</p>
                </div>
                <button type="button" onClick={() => { setAppliedCoupon(null); setCouponCode(''); }} aria-label="Remove coupon" className="w-8 h-8 rounded-full flex items-center justify-center text-ok hover:bg-ok/10">
                  <FiX size={16} />
                </button>
              </div>
            )}
          </div>

          <div className="bg-white lg:bg-transparent px-4 py-1 lg:p-0">{priceDetails}</div>

          <p className="flex items-center gap-3 px-4 lg:px-1 py-3 text-sm text-ink-muted">
            <FiShield className="shrink-0" size={20} /> Safe and secure payments. 100% genuine products.
          </p>
        </aside>
      </div>

      {/* Mobile action bar */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 bg-white shadow-bar pb-safe">
        <div className="app-container py-3 flex items-center gap-4">
          <div className="shrink-0">
            {mrpTotal > finalTotal && <p className="text-[13px] text-ink-faint line-through tabular">{formatINR(mrpTotal)}</p>}
            <p className="text-[22px] font-extrabold text-ink leading-tight tabular">{formatINR(finalTotal)}</p>
          </div>
          <button type="button" onClick={goToCheckout} className="btn-cta btn-lg flex-1">Place order</button>
        </div>
      </div>
    </div>
  );
};

export default Bag;
