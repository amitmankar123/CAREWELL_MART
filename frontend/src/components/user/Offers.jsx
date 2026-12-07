import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { FiTag, FiCopy, FiCheck } from 'react-icons/fi';
import ProductCard from './ProductCard';
import { useShop } from '../../context/ShopContext';
import api from '../../utils/api';
import { PageHeader, EmptyState, SectionTitle, discountPercent, formatShortDate } from './app/ui';

const couponLabel = (c) =>
  c.discountType === 'percentage' ? `${c.discountValue}% off` : `₹${Number(c.discountValue).toLocaleString('en-IN')} off`;

const Offers = () => {
  const { products, loading } = useShop();
  const [coupons, setCoupons] = useState([]);
  const [loadingCoupons, setLoadingCoupons] = useState(true);
  const [copiedCode, setCopiedCode] = useState(null);

  // Biggest discounts first; flash-sale items count as offers too.
  const offerProducts = useMemo(
    () => products
      .filter((p) => p.discount || p.flashSale || (p.oldPrice && p.oldPrice > p.price))
      .map((p) => ({ p, pct: discountPercent(p.price, p.oldPrice, p.discount) || 0 }))
      .sort((a, b) => b.pct - a.pct)
      .map(({ p }) => p),
    [products]
  );

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/coupons/public');
        setCoupons(res.data?.data?.coupons || []);
      } catch (err) {
        console.error('Failed to fetch coupons:', err);
      } finally {
        setLoadingCoupons(false);
      }
    })();
  }, []);

  const copy = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      /* clipboard can be blocked; the code is still visible */
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  return (
    <div className="min-h-screen bg-white pb-10">
      <PageHeader title="Offers" subtitle="Coupons and today's best prices" />

      <div className="app-container pt-4 lg:pt-0">
        {/* Coupons */}
        <section aria-labelledby="coupons-title">
          <h2 id="coupons-title" className="text-lg font-bold text-ink mb-3">Coupons</h2>
          {loadingCoupons ? (
            <div className="flex gap-3 overflow-hidden">
              {[1, 2, 3].map((i) => <div key={i} className="h-28 w-72 shrink-0 rounded-2xl bg-surface animate-pulse" />)}
            </div>
          ) : coupons.length === 0 ? (
            <p className="rounded-2xl bg-surface px-4 py-5 text-[15px] text-ink-muted">
              No coupons right now. Discounts below are already applied to the price.
            </p>
          ) : (
            <div className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 flex gap-3 overflow-x-auto no-scrollbar lg:grid lg:grid-cols-3 lg:overflow-visible">
              {coupons.map((coupon) => {
                const copied = copiedCode === coupon.code;
                return (
                  <div key={coupon._id} className="w-[280px] shrink-0 lg:w-auto rounded-2xl border-2 border-dashed border-cta/40 bg-cta-soft/50 p-4 flex flex-col">
                    <div className="flex items-start gap-3">
                      <span className="w-10 h-10 rounded-full bg-white text-cta flex items-center justify-center shrink-0"><FiTag size={20} /></span>
                      <div className="min-w-0">
                        <p className="text-xl font-extrabold text-ink">{couponLabel(coupon)}</p>
                        <p className="text-[13px] text-ink-muted">
                          {coupon.minOrderAmount ? `On orders above ₹${Number(coupon.minOrderAmount).toLocaleString('en-IN')}` : 'On any order'}
                          {coupon.expiryDate ? ` · Until ${formatShortDate(coupon.expiryDate)}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-3">
                      <code className="font-sans text-[15px] font-bold tracking-wider text-ink bg-white rounded-lg px-3 py-1.5 border border-line">{coupon.code}</code>
                      <button
                        type="button"
                        onClick={() => copy(coupon.code)}
                        className={`btn-sm ${copied ? 'btn bg-ok text-white' : 'btn-outline'}`}
                        aria-live="polite"
                      >
                        {copied ? <><FiCheck /> Copied</> : <><FiCopy /> Copy</>}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {coupons.length > 0 && (
            <p className="mt-2 text-[13px] text-ink-muted">Paste the code in your cart or at checkout.</p>
          )}
        </section>

        {/* Discounted products */}
        <section className="mt-8">
          <SectionTitle
            title={`On sale${offerProducts.length ? ` (${offerProducts.length})` : ''}`}
            action={<Link to="/shop?offers=true" className="text-[15px] font-semibold text-primary">Filter all</Link>}
          />
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-5">
              {[...Array(5)].map((_, i) => <div key={i} className="aspect-[3/4] rounded-2xl bg-surface animate-pulse" />)}
            </div>
          ) : offerProducts.length === 0 ? (
            <EmptyState
              icon={<FiTag size={30} />}
              title="No products on sale today"
              body="Check back soon, or browse the full range."
              action={<Link to="/categories" className="btn-cta btn-md">Browse categories</Link>}
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-3 gap-y-6 lg:gap-x-5 lg:gap-y-8">
              {offerProducts.map((product) => <ProductCard key={product._id} product={product} />)}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default Offers;
