import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import { FiHeart, FiMapPin, FiChevronDown, FiChevronRight, FiClock, FiTruck, FiRefreshCw, FiShield, FiCreditCard } from 'react-icons/fi';
import { useShop } from '../../context/ShopContext';
import ProductCard from './ProductCard';
import NotificationBell from './app/NotificationBell';
import SearchField from './app/SearchField';
import { SectionTitle, ProductImage, EmptyState } from './app/ui';
import { deliveryLabel } from './app/delivery';

/* ---------------- Mobile header ---------------- */

const HomeHeader = () => {
  const { user, isAuthenticated, wishlistCount } = useShop();
  const label = deliveryLabel(user);
  return (
    <div className="lg:hidden bg-white">
      <div className="app-container pt-3 pb-3 flex items-center gap-3">
        <Link to="/" aria-label="Carewellmart home" className="shrink-0">
          <img src="/logo.png" alt="" className="w-11 h-11 object-contain" />
        </Link>
        <Link to={isAuthenticated ? '/profile' : '/login'} className="min-w-0 flex-1">
          <span className="flex items-center gap-1 text-[13px] text-ink-muted">
            <FiMapPin size={13} /> Deliver to
          </span>
          <span className="flex items-center gap-1 text-[16px] font-bold text-ink">
            <span className="truncate">{label || 'Log in to add address'}</span>
            <FiChevronDown className="shrink-0" size={16} />
          </span>
        </Link>
        <Link to="/wishlist" aria-label={`Wishlist, ${wishlistCount} items`} className="relative w-10 h-10 rounded-full flex items-center justify-center text-ink hover:bg-surface">
          <FiHeart size={22} />
          {wishlistCount > 0 && (
            <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center">{wishlistCount}</span>
          )}
        </Link>
        <NotificationBell />
      </div>
      <div className="app-container pb-3">
        <SearchField />
      </div>
    </div>
  );
};

/* ---------------- Category rail ---------------- */

export const CategoryBubble = ({ category, size = 'md' }) => {
  const dims = size === 'lg' ? 'w-[88px] h-[88px] lg:w-28 lg:h-28' : 'w-[76px] h-[76px] lg:w-24 lg:h-24';
  return (
    <Link
      to={`/shop?category=${encodeURIComponent(category.name)}`}
      className="group flex flex-col items-center gap-2 w-[84px] lg:w-auto shrink-0 text-center"
    >
      <span className={`${dims} rounded-full bg-surface overflow-hidden ring-1 ring-line group-hover:ring-primary transition`}>
        <ProductImage src={category.image} alt="" imgClassName="object-cover mix-blend-multiply" />
      </span>
      <span className="text-[13px] lg:text-sm font-semibold text-ink leading-tight line-clamp-2">{category.name}</span>
    </Link>
  );
};

const CategoryRail = ({ categories }) => {
  if (!categories.length) return null;
  return (
    <section className="app-container pt-2 lg:pt-8" aria-label="Categories">
      <div className="hidden lg:block mb-5">
        <SectionTitle
          title="Shop by category"
          action={<Link to="/categories" className="text-[15px] font-bold text-primary hover:underline">All categories</Link>}
        />
      </div>
      <div className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 flex gap-2 overflow-x-auto no-scrollbar lg:grid lg:grid-cols-8 xl:grid-cols-10 lg:gap-5 lg:overflow-visible">
        {categories.slice(0, 10).map((c) => (
          <CategoryBubble key={c._id || c.name} category={c} />
        ))}
      </div>
    </section>
  );
};

/* ---------------- Banner carousel ---------------- */

const BannerSlide = ({ banner }) => (
  <Link
    to={banner.link || '/shop'}
    className="relative block h-[180px] sm:h-[220px] lg:h-[320px] rounded-3xl overflow-hidden bg-gradient-to-br from-primary-dark via-primary to-[#1E88E5]"
  >
    {banner.image && !banner.isVideo && (
      <div className="absolute inset-y-0 right-0 w-[52%] lg:w-[50%]">
        <img src={banner.image} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-primary-dark/90 via-primary-dark/20 to-transparent lg:from-primary-dark/80" />
      </div>
    )}
    {banner.image && banner.isVideo && (
      <video src={banner.image} className="absolute inset-y-0 right-0 w-1/2 h-full object-cover" autoPlay muted loop playsInline />
    )}
    {!banner.image && (
      // No artwork (the built-in welcome banner): a quiet icon motif instead of a cropped photo.
      <div className="absolute inset-y-0 right-0 w-[40%] lg:w-[45%] pointer-events-none" aria-hidden="true">
        <div className="absolute -right-10 top-1/2 -translate-y-1/2 w-[150%] aspect-square rounded-full bg-white/10" />
        <div className="absolute right-4 lg:right-16 top-1/2 -translate-y-1/2 w-24 h-24 lg:w-40 lg:h-40 rounded-[28%] bg-white/15 flex items-center justify-center">
          <FiTruck className="text-white w-11 h-11 lg:w-[72px] lg:h-[72px]" />
        </div>
      </div>
    )}
    <div className="relative h-full flex flex-col justify-center gap-2 lg:gap-4 px-5 lg:px-12 max-w-[62%] lg:max-w-[55%]">
      {banner.subtitle && (
        <span className="text-[12px] lg:text-sm font-extrabold tracking-wider uppercase text-[#FFC48C]">{banner.subtitle}</span>
      )}
      <h2 className="text-[22px] sm:text-[26px] lg:text-[44px] font-extrabold leading-[1.1] text-white line-clamp-3">
        {banner.title}
      </h2>
      {banner.description && (
        <p className="hidden lg:block text-white/80 text-base max-w-md line-clamp-2">{banner.description}</p>
      )}
      <span className="mt-1 inline-flex w-fit items-center gap-1.5 h-10 lg:h-12 px-4 lg:px-6 rounded-xl bg-cta text-white text-[15px] lg:text-base font-bold whitespace-nowrap">
        {banner.btnText && banner.btnText !== 'SHOP NOW' ? banner.btnText : 'Shop now'} <FiChevronRight size={18} />
      </span>
    </div>
  </Link>
);

const BannerCarousel = ({ banners }) => (
  <section className="app-container pt-5 lg:pt-6" aria-label="Offers">
    <Swiper
      modules={[Autoplay, Pagination]}
      slidesPerView={1}
      spaceBetween={12}
      loop={banners.length > 1}
      autoplay={banners.length > 1 ? { delay: 5000, disableOnInteraction: false, pauseOnMouseEnter: true } : false}
      pagination={{ clickable: true }}
      className="!pb-7"
    >
      {banners.map((b) => (
        <SwiperSlide key={b._id || b.title}>
          <BannerSlide banner={b} />
        </SwiperSlide>
      ))}
    </Swiper>
  </section>
);

/* ---------------- Deals of the day ---------------- */

const useMidnightCountdown = () => {
  const calc = () => {
    const now = new Date();
    const end = new Date(now);
    end.setHours(24, 0, 0, 0);
    const diff = Math.max(0, end - now);
    return {
      h: Math.floor(diff / 3600000),
      m: Math.floor((diff % 3600000) / 60000),
      s: Math.floor((diff % 60000) / 1000),
    };
  };
  const [t, setT] = useState(calc);
  useEffect(() => {
    const id = setInterval(() => setT(calc()), 1000);
    return () => clearInterval(id);
  }, []);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(t.h)}h : ${pad(t.m)}m : ${pad(t.s)}s`;
};

const Deals = ({ products }) => {
  const countdown = useMidnightCountdown();
  if (!products.length) return null;
  return (
    <section className="pt-6 lg:pt-10" aria-label="Deals of the day">
      <div className="app-container">
        <SectionTitle
          title="Deals of the day"
          action={
            <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-cta-soft text-cta text-sm font-bold tabular" aria-label={`Ends in ${countdown}`}>
              <FiClock size={15} /> {countdown}
            </span>
          }
        />
      </div>
      <div className="app-container mt-4">
        <div className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 flex gap-3 lg:gap-5 overflow-x-auto no-scrollbar lg:grid lg:grid-cols-5 lg:overflow-visible">
          {products.map((p) => (
            <div key={p._id} className="w-[44%] sm:w-[30%] lg:w-auto shrink-0">
              <ProductCard product={p} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

/* ---------------- Trust strip ---------------- */

const TrustStrip = ({ settings }) => {
  const items = [
    { icon: FiTruck, title: 'Free delivery', body: settings?.estDeliveryDays ? `Arrives in ${settings.estDeliveryDays.toLowerCase()}` : 'On every order' },
    { icon: FiRefreshCw, title: '7-day replacement', body: 'If it arrives damaged' },
    { icon: FiCreditCard, title: 'Cash on delivery', body: 'Pay when it arrives' },
    { icon: FiShield, title: 'Genuine products', body: 'Sourced from brands' },
  ];
  return (
    <section className="app-container pt-8 lg:pt-12" aria-label="Why shop with us">
      <ul className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-5">
        {items.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3.5 lg:py-5">
            <span className="w-10 h-10 shrink-0 rounded-full bg-white text-primary flex items-center justify-center">
              <Icon size={18} />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-ink">{title}</span>
              <span className="block text-[13px] text-ink-muted leading-snug">{body}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
};

/* ---------------- Skeleton ---------------- */

const GridSkeleton = ({ count = 4 }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-3 gap-y-6 lg:gap-x-5">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="animate-pulse">
        <div className="aspect-square rounded-2xl bg-surface" />
        <div className="mt-3 h-4 rounded bg-surface w-11/12" />
        <div className="mt-2 h-4 rounded bg-surface w-1/2" />
      </div>
    ))}
  </div>
);

/* ---------------- Home ---------------- */

const Home = () => {
  const { products, categories, banners, loading, settings } = useShop();

  const slides = useMemo(() => {
    const main = banners.filter((b) => b.type === 'Main Slider' && b.status !== 'Draft' && b.status !== 'Archived');
    const list = main.length ? main : banners.filter((b) => b.type !== 'AppPromo' && b.image);
    return list.slice(0, 6);
  }, [banners]);

  const visible = useMemo(() => products.filter((p) => p.image), [products]);

  const deals = useMemo(() => {
    const discounted = visible.filter((p) => p.flashSale || p.hasTimer || (p.oldPrice && p.oldPrice > p.price) || p.discount);
    const pct = (p) => (p.oldPrice && p.oldPrice > p.price ? (p.oldPrice - p.price) / p.oldPrice : 0);
    return [...discounted].sort((a, b) => pct(b) - pct(a)).slice(0, 10);
  }, [visible]);

  const recommended = useMemo(() => {
    const score = (p) => (Number(p.rating) || 0) * Math.log10((Number(p.reviews) || 0) + 10);
    return [...visible].sort((a, b) => score(b) - score(a)).slice(0, 10);
  }, [visible]);

  const fallbackBanner = useMemo(() => ({
    _id: 'welcome',
    subtitle: 'Carewellmart',
    title: 'Care essentials, delivered to your door',
    description: 'Mobility aids, health monitors and home care products from trusted brands.',
    link: '/categories',
    btnText: 'Browse categories',
  }), []);

  const storeEmpty = !loading && visible.length === 0;

  return (
    <div className="bg-white">
      <HomeHeader />
      <CategoryRail categories={categories} />
      <BannerCarousel banners={slides.length ? slides : [fallbackBanner]} />

      {loading && visible.length === 0 ? (
        <div className="app-container pt-6"><GridSkeleton count={4} /></div>
      ) : storeEmpty ? (
        <EmptyState
          title="New products are on their way"
          body="We're stocking the shelves right now. Check back soon, or reach out and we'll help you find what you need."
          action={<Link to="/support" className="btn-primary btn-md">Contact us</Link>}
        />
      ) : (
        <>
          <Deals products={deals} />

          <section className="pt-8 lg:pt-12" aria-label="Recommended for you">
            <div className="app-container">
              <SectionTitle
                title="Recommended for you"
                action={<Link to="/shop" className="text-[15px] font-bold text-primary hover:underline">See all</Link>}
              />
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-3 gap-y-6 lg:gap-x-5 lg:gap-y-8">
                {recommended.map((p, i) => (
                  <div key={p._id} className={i >= 8 ? 'hidden lg:block' : ''}>
                    <ProductCard product={p} />
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      <TrustStrip settings={settings} />
      <div className="h-6 lg:h-0" />
    </div>
  );
};

export default Home;
