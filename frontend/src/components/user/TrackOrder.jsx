import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiPackage, FiCheck, FiStar, FiMapPin, FiSearch } from 'react-icons/fi';
import { useShop } from '../../context/ShopContext';
import api from '../../utils/api';
import { PageHeader, ProductImage, formatINR, Spinner } from './app/ui';
import { choiceSummary } from '../../utils/sizePricing';

const fmt = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const STATUS_LABEL = {
  Pending: 'Order received',
  Processing: 'Being packed',
  Shipped: 'On the way',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
};

const ReviewBox = ({ productId, onDone }) => {
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    if (!text.trim()) {
      setErr('Write a few words about the product.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const res = await api.post('/reviews', { product: productId, rating, review: text });
      if (res.data.status === 'success') onDone(productId);
    } catch (e) {
      setErr(e.response?.data?.message || 'Could not post your review. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 pt-3 border-t border-line">
      <p className="text-sm font-bold text-ink">Rate this product</p>
      <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={rating === s}
            aria-label={`${s} star${s > 1 ? 's' : ''}`}
            onClick={() => setRating(s)}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface"
          >
            <FiStar size={24} className={s <= rating ? 'fill-[#F5A524] text-[#F5A524]' : 'text-line-strong'} />
          </button>
        ))}
      </div>
      <textarea
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="How has it worked for you?"
        className="field h-auto py-3 mt-2"
      />
      {err && <p className="field-error">{err}</p>}
      <button type="button" onClick={submit} disabled={busy} className="btn-primary btn-md w-full mt-3">
        {busy ? 'Posting…' : 'Post review'}
      </button>
    </div>
  );
};

const TrackOrder = () => {
  const { isAuthenticated } = useShop();
  const [searchParams] = useSearchParams();
  const [orderId, setOrderId] = useState(searchParams.get('id') || '');
  const [isSearching, setIsSearching] = useState(false);
  const [orderData, setOrderData] = useState(null);
  const [error, setError] = useState('');
  const [alreadyReviewed, setAlreadyReviewed] = useState([]);

  const checkReviewStatus = async (items) => {
    if (!isAuthenticated) return;
    try {
      const reviewedMap = await Promise.all(
        items.map(async (item) => {
          try {
            const res = await api.get(`/reviews/can-review/${item.product}`);
            return { id: item.product, can: res.data.data.canReview };
          } catch (e) {
            return { id: item.product, can: false };
          }
        })
      );
      setAlreadyReviewed(reviewedMap.filter((m) => !m.can).map((m) => m.id));
    } catch (err) {
      console.error('Failed to fetch review status:', err);
    }
  };

  const performTrack = async (id) => {
    if (!id) return;
    setError('');
    setIsSearching(true);

    try {
      const res = await api.get(`/orders/track/${id}`);
      if (res.data.status === 'success') {
        const s = res.data.data.order;
        const isShipped = s.status === 'Shipped' || s.status === 'Delivered';
        const isDelivered = s.status === 'Delivered';
        const getTs = (status) => {
          const entry = s.statusHistory?.find((h) => h.status === status);
          return entry ? fmt(entry.timestamp) : '';
        };

        setOrderData({
          id: s.orderId,
          status: s.status,
          total: s.totalAmount,
          items: s.items || [],
          customerName: s.shippingAddress?.name || '',
          address: [s.shippingAddress?.address, s.shippingAddress?.city, s.shippingAddress?.pincode].filter(Boolean).join(', '),
          timeline: [
            { status: 'Order placed', time: fmt(s.createdAt), completed: true },
            { status: s.paymentStatus === 'Completed' ? 'Payment confirmed' : `Payment: ${s.paymentStatus || 'pending'}`, time: '', completed: true },
            { status: 'Packed', time: getTs('Processing'), completed: s.status !== 'Pending', current: s.status === 'Processing' },
            { status: 'Shipped', time: getTs('Shipped'), completed: isShipped, current: s.status === 'Shipped' },
            { status: 'Delivered', time: getTs('Delivered'), completed: isDelivered, current: isDelivered },
          ],
        });
        if (isDelivered) checkReviewStatus(s.items);
      }
    } catch (err) {
      setOrderData(null);
      setError("We couldn't find that order. Check the order ID in your confirmation message and try again.");
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    const id = searchParams.get('id');
    if (id) {
      setOrderId(id);
      performTrack(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleTrack = (e) => {
    e.preventDefault();
    performTrack(orderId.trim());
  };

  return (
    <div className="min-h-screen bg-surface lg:bg-white pb-10">
      <PageHeader title="Track order" subtitle={orderData ? `Order #${orderData.id}` : undefined} />

      <div className="app-container max-w-3xl pt-4 lg:pt-0">
        <form onSubmit={handleTrack} className="card p-4 lg:p-5">
          <label className="field-label" htmlFor="track-id">Order ID</label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <FiPackage className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" size={18} />
              <input
                id="track-id"
                className="field pl-11 uppercase"
                placeholder="For example, OD261051"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
              />
            </div>
            <button disabled={isSearching || !orderId.trim()} className="btn-primary btn-md shrink-0">
              <FiSearch className="lg:hidden" />
              <span className="hidden lg:inline">Track</span>
            </button>
          </div>
          {error && <p className="field-error mt-2">{error}</p>}
          {isAuthenticated && (
            <p className="mt-3 text-sm text-ink-muted">
              Or see everything in <Link to="/orders" className="font-semibold text-primary">My orders</Link>.
            </p>
          )}
        </form>

        {isSearching && <Spinner />}

        {orderData && !isSearching && (
          <div className="mt-4 space-y-4">
            <div className="card p-5">
              <p className="text-sm text-ink-muted">Status</p>
              <p className={`text-xl font-extrabold ${orderData.status === 'Cancelled' ? 'text-ink-muted' : orderData.status === 'Delivered' ? 'text-ok' : 'text-primary'}`}>
                {STATUS_LABEL[orderData.status] || orderData.status}
              </p>

              {orderData.status !== 'Cancelled' && (
                <ol className="mt-5 relative">
                  {orderData.timeline.map((step, idx) => {
                    const last = idx === orderData.timeline.length - 1;
                    return (
                      <li key={step.status} className="relative flex gap-4 pb-6 last:pb-0">
                        {!last && (
                          <span className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${orderData.timeline[idx + 1].completed ? 'bg-ok' : 'bg-line'}`} aria-hidden />
                        )}
                        <span className={`relative z-10 w-7 h-7 shrink-0 rounded-full flex items-center justify-center ${step.completed ? 'bg-ok text-white' : 'bg-white border-2 border-line-strong'}`}>
                          {step.completed && <FiCheck size={16} strokeWidth={3} />}
                        </span>
                        <div className="-mt-0.5">
                          <p className={`text-[15px] font-semibold ${step.completed ? 'text-ink' : 'text-ink-faint'}`}>{step.status}</p>
                          {step.time && <p className="text-[13px] text-ink-muted">{step.time}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            {orderData.items.length > 0 && (
              <div className="card p-5">
                <h2 className="text-base font-bold text-ink">Items</h2>
                <ul className="mt-3 divide-y divide-line">
                  {orderData.items.map((item, index) => (
                    <li key={`${item.product}-${index}`} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex gap-3">
                        <ProductImage src={item.image} alt={item.name} className="w-16 h-16 shrink-0 rounded-xl bg-surface" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[15px] text-ink line-clamp-2">{item.name}</p>
                          {choiceSummary(item) && <p className="text-[13px] text-ink-muted">{choiceSummary(item)}</p>}
                          <p className="text-[13px] text-ink-muted">Qty {item.quantity} · {formatINR(item.price)}</p>
                        </div>
                      </div>
                      {orderData.status === 'Delivered' && (
                        alreadyReviewed.includes(item.product) ? (
                          <p className="mt-2 text-sm font-semibold text-ok flex items-center gap-1.5"><FiCheck /> Thanks for your review</p>
                        ) : !isAuthenticated ? (
                          <p className="mt-2 text-sm text-ink-muted"><Link to="/login" className="font-semibold text-primary">Log in</Link> to rate this product.</p>
                        ) : (
                          <ReviewBox productId={item.product} onDone={(id) => setAlreadyReviewed((prev) => [...prev, id])} />
                        )
                      )}
                    </li>
                  ))}
                </ul>
                {orderData.total != null && (
                  <div className="mt-4 pt-3 border-t border-line flex justify-between text-[15px]">
                    <span className="text-ink-muted">Order total</span>
                    <span className="font-bold text-ink tabular">{formatINR(orderData.total)}</span>
                  </div>
                )}
              </div>
            )}

            {(orderData.customerName || orderData.address) && (
              <div className="card p-5 flex gap-3">
                <FiMapPin className="text-ink-muted mt-0.5 shrink-0" size={20} />
                <div>
                  <p className="text-sm text-ink-muted">Delivering to</p>
                  <p className="text-[15px] font-semibold text-ink">{orderData.customerName}</p>
                  <p className="text-[15px] text-ink-soft">{orderData.address}</p>
                </div>
              </div>
            )}
          </div>
        )}

        <p className="mt-8 text-center text-sm text-ink-muted">
          Something wrong with your order? <Link to="/support" className="font-semibold text-primary">Get help</Link>
        </p>
      </div>
    </div>
  );
};

export default TrackOrder;
