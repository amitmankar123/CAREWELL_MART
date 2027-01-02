import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { resizedImage } from '../../../utils/image';
import { FiChevronLeft, FiX, FiStar, FiMinus, FiPlus, FiImage } from 'react-icons/fi';

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */

export const formatINR = (value) => {
  const n = Math.round(Number(value) || 0);
  return `₹${n.toLocaleString('en-IN')}`;
};

/**
 * "% off" from the MRP (oldPrice) and selling price only, so it always matches
 * the two numbers on screen. The product's stored `discount` text is ignored.
 */
export const discountPercent = (price, oldPrice) => {
  const p = Number(price);
  const mrp = Number(oldPrice);
  if (p > 0 && mrp > p) return Math.round(((mrp - p) / mrp) * 100);
  return 0;
};

/** True when the product has an MRP above its selling price. */
export const hasMrpDiscount = (product) => Number(product?.oldPrice) > Number(product?.price);

/** Upper bound of a "3-5 Business Days" style string, as a number of days. */
export const parseDeliveryDays = (text, fallback = 5) => {
  const nums = String(text || '').match(/\d+/g);
  if (!nums) return fallback;
  return Math.max(...nums.map(Number));
};

export const formatShortDate = (date) =>
  new Date(date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

export const estimateDelivery = (settings, from = Date.now()) => {
  const days = parseDeliveryDays(settings?.estDeliveryDays);
  return formatShortDate(new Date(from).getTime() + days * 24 * 60 * 60 * 1000);
};

/* ------------------------------------------------------------------ */
/* Small display pieces                                                */
/* ------------------------------------------------------------------ */

export const RatingPill = ({ rating, count, size = 'md' }) => {
  const value = Number(rating || 0);
  if (!value) return null;
  const small = size === 'sm';
  return (
    <div className="flex items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded-md bg-ok text-white font-bold tabular ${small ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-[13px]'}`}
      >
        {value.toFixed(1)}
        <FiStar className="fill-current" size={small ? 9 : 11} />
      </span>
      {count > 0 && (
        <span className={`text-ink-muted tabular ${small ? 'text-[12px]' : 'text-[13px]'}`}>
          ({Number(count).toLocaleString('en-IN')})
        </span>
      )}
    </div>
  );
};

export const PriceLine = ({ price, oldPrice, size = 'md', wrap = true, prefix }) => {
  const pct = discountPercent(price, oldPrice);
  const big = size === 'lg';
  return (
    <div className={`flex items-baseline gap-x-2 ${wrap ? 'flex-wrap' : ''}`}>
      <span className={`font-extrabold text-ink tabular ${big ? 'text-[28px] leading-none' : 'text-[17px]'}`}>
        {prefix && <span className={`font-semibold text-ink-soft ${big ? 'text-base' : 'text-[13px]'}`}>{prefix} </span>}
        {formatINR(price)}
      </span>
      {oldPrice && Number(oldPrice) > Number(price) && (
        <span className={`text-ink-faint line-through tabular ${big ? 'text-base' : 'text-[13px]'}`}>
          {formatINR(oldPrice)}
        </span>
      )}
      {pct > 0 && (
        <span className={`font-bold text-ok ${big ? 'text-base' : 'text-[13px]'}`}>{pct}% off</span>
      )}
    </div>
  );
};

const MAX_IMAGE_RETRIES = 2;
const RETRY_DELAYS_MS = [600, 1500];

const retryImageSrc = (src, width, attempt) => {
  const sized = resizedImage(src, width);
  if (attempt <= 0) return sized;
  // First retry bypasses any on-the-fly CDN transformation (e.g. Cloudinary f_auto).
  if (attempt === 1 && sized !== src) return src;
  if (/^https?:\/\//i.test(src)) {
    const sep = src.includes('?') ? '&' : '?';
    return `${src}${sep}_cwm_r=${attempt}`;
  }
  return src;
};

const Fallback = ({ className = '' }) => (
  <div className={`flex items-center justify-center bg-surface text-ink-faint/60 ${className || 'w-full h-full'}`}>
    <FiImage className="w-1/3 max-w-[28px] h-auto" strokeWidth={1.6} aria-hidden="true" />
  </div>
);

const ProductImageInner = ({ src, alt, className, imgClassName, loading, decoding, width }) => {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = React.useRef(null);
  const retryTimer = React.useRef(null);

  useEffect(() => () => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
  }, []);

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [attempt]);

  if (failed) return <Fallback className={className} />;

  const handleError = () => {
    if (attempt < MAX_IMAGE_RETRIES) {
      const delay = RETRY_DELAYS_MS[attempt] || 1500;
      if (retryTimer.current) clearTimeout(retryTimer.current);
      retryTimer.current = setTimeout(() => {
        setAttempt((a) => a + 1);
      }, delay);
    } else {
      setFailed(true);
    }
  };

  const currentSrc = retryImageSrc(src, width, attempt);
  const resolvedDecoding = decoding || (loading === 'eager' ? 'sync' : 'auto');

  return (
    <div className={`relative overflow-hidden ${className || 'w-full h-full'}`}>
      {!loaded && (
        <span aria-hidden="true" className="absolute inset-0 bg-black/[0.04] animate-pulse pointer-events-none" />
      )}
      <img
        ref={imgRef}
        src={currentSrc}
        alt={alt}
        loading={loading}
        decoding={resolvedDecoding}
        onLoad={() => setLoaded(true)}
        onError={handleError}
        className={`relative w-full h-full ${imgClassName}`}
      />
    </div>
  );
};

/** Product photo with a subtle shimmer, CDN retry, and fallback when permanently broken. */
/** `width`: about how many pixels wide the image is shown, to fetch a smaller copy. */
export const ProductImage = ({ src, alt = '', className = '', imgClassName = 'object-contain', loading = 'lazy', decoding, width }) => {
  if (!src) return <Fallback className={className} />;
  return (
    <ProductImageInner
      key={`${src}|${width || ''}`}
      src={src}
      alt={alt}
      className={className}
      imgClassName={imgClassName}
      loading={loading}
      decoding={decoding}
      width={width}
    />
  );
};

export const SectionTitle = ({ title, action, className = '' }) => (
  <div className={`flex items-center justify-between gap-3 ${className}`}>
    <h2 className="text-[19px] lg:text-[22px] font-extrabold text-ink">{title}</h2>
    {action}
  </div>
);

export const QtyStepper = ({ value, onDec, onInc, disabled = false, size = 'md' }) => {
  const h = size === 'sm' ? 'h-9' : 'h-11';
  const w = size === 'sm' ? 'w-9' : 'w-11';
  return (
    <div className={`inline-flex items-center rounded-xl border border-line-strong bg-white ${h} ${disabled ? 'opacity-50' : ''}`}>
      <button
        type="button"
        onClick={onDec}
        disabled={disabled || value <= 1}
        aria-label="Decrease quantity"
        className={`${w} h-full flex items-center justify-center text-ink disabled:text-ink-faint`}
      >
        <FiMinus size={16} />
      </button>
      <span className="min-w-[28px] text-center text-[15px] font-bold tabular" aria-live="polite">{value}</span>
      <button
        type="button"
        onClick={onInc}
        disabled={disabled}
        aria-label="Increase quantity"
        className={`${w} h-full flex items-center justify-center text-primary disabled:text-ink-faint`}
      >
        <FiPlus size={16} />
      </button>
    </div>
  );
};

export const EmptyState = ({ icon, title, body, action, className = '' }) => (
  <div className={`flex flex-col items-center text-center px-6 py-16 ${className}`}>
    {icon && (
      <div className="w-20 h-20 rounded-full bg-primary-soft text-primary flex items-center justify-center mb-5">
        {icon}
      </div>
    )}
    <h2 className="text-xl font-extrabold text-ink">{title}</h2>
    {body && <p className="mt-2 text-[15px] text-ink-muted max-w-sm">{body}</p>}
    {action && <div className="mt-6">{action}</div>}
  </div>
);

export const Spinner = ({ className = '' }) => (
  <div className={`flex items-center justify-center py-24 ${className}`}>
    <div className="h-9 w-9 rounded-full border-[3px] border-primary/20 border-t-primary animate-spin" />
  </div>
);

/* ------------------------------------------------------------------ */
/* Page chrome                                                         */
/* ------------------------------------------------------------------ */

/**
 * Inner-page header. On phones it is a sticky app bar with a back button;
 * on laptops it becomes a plain title row under the desktop app bar.
 */
export const PageHeader = ({ title, subtitle, back = true, onBack, actions, sticky = true, className = '' }) => {
  const navigate = useNavigate();
  const handleBack = () => {
    if (onBack) return onBack();
    if (window.history.length > 1) navigate(-1);
    else navigate('/');
  };
  return (
    <header
      className={`${sticky ? 'sticky top-0 lg:static' : ''} z-30 bg-white/95 backdrop-blur border-b border-line lg:border-0 lg:bg-transparent ${className}`}
    >
      <div className="app-container flex items-center gap-2 h-14 lg:h-auto lg:pt-8 lg:pb-4">
        {back && (
          <button
            type="button"
            onClick={handleBack}
            aria-label="Go back"
            className="-ml-2 w-10 h-10 rounded-full flex items-center justify-center text-ink hover:bg-surface lg:hidden"
          >
            <FiChevronLeft size={24} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-[19px] lg:text-[28px] font-extrabold text-ink truncate leading-tight">{title}</h1>
          {subtitle && <p className="text-[13px] lg:text-[15px] text-ink-muted truncate">{subtitle}</p>}
        </div>
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
    </header>
  );
};

/** Fixed bottom bar for the main action on a screen (phones); `inline` keeps it in flow. */
export const ActionBar = ({ children, className = '' }) => (
  <div className={`fixed inset-x-0 bottom-0 z-40 bg-white shadow-bar pb-safe ${className}`}>
    <div className="app-container py-3">{children}</div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Sheet: bottom sheet on phones, centered dialog on laptops           */
/* ------------------------------------------------------------------ */

export const Sheet = ({ open, onClose, title, children, footer, wide = false }) => {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[200] flex items-end lg:items-center justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink/50 animate-fade-in" onClick={onClose} />
      <div
        className={`relative w-full ${wide ? 'lg:max-w-2xl' : 'lg:max-w-lg'} max-h-[88dvh] flex flex-col bg-white rounded-t-3xl lg:rounded-3xl shadow-raised animate-sheet-in lg:animate-fade-in`}
      >
        <div className="lg:hidden pt-2.5 flex justify-center">
          <span className="h-1.5 w-10 rounded-full bg-line-strong" />
        </div>
        {title && (
          <div className="flex items-center justify-between gap-3 px-5 pt-3 pb-3 lg:pt-5 border-b border-line">
            <h2 className="text-lg font-extrabold text-ink">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 -mr-1 rounded-full flex items-center justify-center text-ink-muted hover:bg-surface"
            >
              <FiX size={20} />
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-line pb-safe">{footer}</div>}
      </div>
    </div>,
    document.body
  );
};

/* ------------------------------------------------------------------ */
/* Inline toast used by screens that show their own messages           */
/* ------------------------------------------------------------------ */

export const InlineToast = ({ message, tone = 'success', onClose }) => {
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(() => onClose?.(), 3500);
    return () => clearTimeout(t);
  }, [message, onClose]);
  if (!message) return null;
  const tones = {
    success: 'bg-ink text-white',
    error: 'bg-danger text-white',
  };
  return createPortal(
    <div className="fixed inset-x-0 bottom-24 lg:bottom-8 z-[300] flex justify-center px-4 pointer-events-none">
      <div role="status" className={`pointer-events-auto max-w-md w-full lg:w-auto rounded-2xl px-5 py-3.5 text-[15px] font-semibold shadow-raised animate-fade-in ${tones[tone] || tones.success}`}>
        {message}
      </div>
    </div>,
    document.body
  );
};
