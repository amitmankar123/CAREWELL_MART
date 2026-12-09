import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import { FiHeart, FiShoppingCart, FiMenu, FiChevronDown, FiChevronRight, FiClock, FiTruck } from 'react-icons/fi';
import { HiMapPin } from 'react-icons/hi2';
import { TbTruckDelivery, TbRosetteDiscountCheck, TbPackageImport, TbShieldLock } from 'react-icons/tb';
import { useShop } from '../../context/ShopContext';
import { categoryLink } from '../../utils/categories';
import { sectionsFor } from '../../utils/offerSections';
import { SLOT_TOP, SLOT_BOTTOM, sectionSlot, sectionIdOf, slotOf } from '../../utils/bannerSlots';
import ProductCard from './ProductCard';
import SearchField from './app/SearchField';
import BrandMark from './app/BrandMark';
import MenuDrawer from './app/MenuDrawer';
import { SectionTitle, EmptyState } from './app/ui';
import { deliveryPlace } from './app/delivery';

/** Home sections use a slightly tighter side gutter on phones than other pages. */
const wrap = 'w-full max-w-screen-xl mx-auto px-3 sm:px-6 lg:px-8';

const isLiveImage = (b) => b.image && !b.isVideo && b.status !== 'Draft' && b.status !== 'Archived';

/* ---------------- Mobile header ---------------- */

const CountBadge = ({ count }) =>
  count > 0 ? (
    <span className="absolute -top-0.5 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E53935] text-white text-[10.5px] font-bold flex items-center justify-center ring-2 ring-white">
      {count > 99 ? '99+' : count}
    </span>
  ) : null;

const HomeHeader = () => {
  const { user, isAuthenticated, wishlistCount, cartCount } = useShop();
  const [menuOpen, setMenuOpen] = useState(false);
  const place = deliveryPlace(user);

  return (
    <div className="lg:hidden">
      <div className="bg-white">
        <div className={`${wrap} h-[66px] flex items-center gap-2`}>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            className="-ml-1 w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-[#1450B4] hover:bg-primary-soft"
          >
            <FiMenu size={25} strokeWidth={2.2} />
          </button>
          <BrandMark className="flex-1" compact />
          <Link to="/wishlist" aria-label={`Wishlist, ${wishlistCount} items`} className="relative w-10 h-10 max-[380px]:w-9 shrink-0 rounded-full flex items-center justify-center text-[#1450B4] hover:bg-primary-soft">
            <FiHeart size={24} strokeWidth={2.1} />
            <CountBadge count={wishlistCount} />
          </Link>
          <Link to="/bag" aria-label={`Cart, ${cartCount} items`} className="relative w-10 h-10 max-[380px]:w-9 shrink-0 -mr-1 rounded-full flex items-center justify-center text-[#1450B4] hover:bg-primary-soft">
            <FiShoppingCart size={24} strokeWidth={2.1} />
            <CountBadge count={cartCount} />
          </Link>
        </div>
      </div>

      <div className="bg-[#EDF4FC] pb-3">
        <Link
          to={isAuthenticated ? '/profile' : '/login'}
          className={`${wrap} h-11 flex items-center gap-2 text-[15px] text-ink`}
        >
          <HiMapPin size={20} className="text-[#1E73E8] shrink-0" />
          <span className="truncate">
            Deliver to <span className="font-bold">{place || (isAuthenticated ? 'Add your address' : 'Select your location')}</span>
          </span>
          <FiChevronDown size={18} className="shrink-0 text-ink-soft" />
        </Link>
        <div className={wrap}>
          <SearchField variant="outline" voice placeholder="Search for products, brands and more..." />
        </div>
      </div>

      <MenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} />
    </div>
  );
};

/* ---------------- Hero banners (admin: Main Slider) ---------------- */

const BannerLink = ({ banner, children, className = '' }) => {
  const to = banner.link || '/shop';
  if (/^https?:\/\//i.test(to)) {
    return <a href={to} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
  }
  return <Link to={to} className={className}>{children}</Link>;
};

/** Shown only while no hero banner has been published in the admin. */
const WelcomeSlide = () => (
  <Link to="/categories" className="relative block aspect-[2416/1126] lg:rounded-3xl overflow-hidden bg-gradient-to-br from-[#0A3D91] via-[#1450B4] to-[#1E73E8]">
    <div className="absolute -right-12 top-1/2 -translate-y-1/2 w-[55%] aspect-square rounded-full bg-white/10" aria-hidden="true" />
    <div className="absolute right-[8%] top-1/2 -translate-y-1/2 w-[22%] aspect-square rounded-[28%] bg-white/15 flex items-center justify-center" aria-hidden="true">
      <FiTruck className="text-white w-1/2 h-1/2" />
    </div>
    <div className="relative h-full flex flex-col justify-center gap-2 lg:gap-4 px-5 lg:px-14 max-w-[64%]">
      <span className="text-[12px] lg:text-sm font-extrabold tracking-wider uppercase text-[#FFC48C]">Carewell Mart</span>
      <h2 className="text-[22px] sm:text-[28px] lg:text-[48px] font-extrabold leading-[1.1] text-white">Buy direct. Save more.</h2>
      <span className="mt-1 inline-flex w-fit items-center gap-1 h-10 lg:h-12 px-5 lg:px-7 rounded-full bg-[#F47B20] text-white text-[15px] lg:text-lg font-bold">
        Shop Now <FiChevronRight size={18} />
      </span>
    </div>
  </Link>
);

const HeroBanners = ({ banners, loading }) => (
  <section className="lg:pt-6" aria-label="Featured offers">
    <div className="lg:max-w-screen-xl lg:mx-auto lg:px-8">
      {banners.length === 0 && loading ? (
        <div className="aspect-[2416/1126] lg:rounded-3xl bg-[#E3ECF7] animate-pulse" aria-hidden="true" />
      ) : banners.length === 0 ? (
        <WelcomeSlide />
      ) : (
        <Swiper
          modules={[Autoplay, Pagination]}
          slidesPerView={1}
          loop={banners.length > 1}
          autoplay={banners.length > 1 ? { delay: 4500, disableOnInteraction: false, pauseOnMouseEnter: true } : false}
          pagination={banners.length > 1 ? { clickable: true } : false}
          className="home-banner-swiper lg:rounded-3xl"
        >
          {banners.map((b, i) => (
            <SwiperSlide key={b._id || b.title}>
              <BannerLink banner={b} className="block aspect-[2416/1126] bg-[#0A3D91] overflow-hidden">
                <img
                  src={b.image}
                  alt={b.title || ''}
                  className="w-full h-full object-cover"
                  loading={i === 0 ? 'eager' : 'lazy'}
                  fetchpriority={i === 0 ? 'high' : undefined}
                />
              </BannerLink>
            </SwiperSlide>
          ))}
        </Swiper>
      )}
    </div>
  </section>
);

/* ---------------- Trust card ---------------- */

const TRUST = [
  { icon: TbTruckDelivery, label: ['Fast', 'Delivery'] },
  { icon: TbRosetteDiscountCheck, label: ['Genuine', 'Products'] },
  { icon: TbPackageImport, label: ['Easy', 'Returns'] },
  { icon: TbShieldLock, label: ['Secure', 'Payments'] },
];

const TrustCard = () => (
  <section className={`${wrap} pt-3 lg:pt-6`} aria-label="Why shop with us">
    <ul className="grid grid-cols-4 rounded-2xl bg-white border border-[#E3EAF3] shadow-[0_4px_14px_-6px_rgba(15,27,45,0.14)] py-2 lg:py-5">
      {TRUST.map(({ icon, label }, i) => {
        const Icon = icon;
        return (
        <li
          key={label.join(' ')}
          className={`flex flex-col items-center text-center gap-1 lg:gap-1.5 px-1 ${i > 0 ? 'border-l border-[#D9E2EC]' : ''}`}
        >
          <Icon className="text-[#1450B4] w-6 h-6 lg:w-9 lg:h-9" strokeWidth={1.6} />
          <span className="text-[11.5px] lg:text-[15px] font-medium leading-[1.15] text-ink">
            {label[0]}
            <br className="lg:hidden" />
            <span className="hidden lg:inline"> </span>
            {label[1]}
          </span>
        </li>
        );
      })}
    </ul>
  </section>
);

/* ---------------- Shop by category ---------------- */

const CategoryTile = ({ to, label, children }) => (
  <Link
    to={to}
    className="group flex flex-col lg:flex-row items-center lg:gap-4 rounded-2xl border border-[#DCE7F4] bg-gradient-to-b from-[#EEF5FD] to-[#E3EEF9] px-1 pt-1.5 pb-2 lg:px-4 lg:py-3 text-center lg:text-left transition-shadow hover:shadow-card hover:border-primary-line"
  >
    <span className="w-full lg:w-28 lg:shrink-0 aspect-[127/82] flex items-center justify-center">{children}</span>
    <span className="mt-0.5 min-h-[2.4em] flex items-center text-[11.5px] max-[380px]:text-[10.5px] sm:text-[13px] lg:text-base lg:mt-0 font-semibold leading-[1.2] tracking-[-0.01em] text-ink line-clamp-2">
      {label}
    </span>
  </Link>
);

const ShopByCategory = ({ categories }) => {
  if (!categories.length) return null;
  // Two rows of four; the rest are one tap away under View All.
  const shown = categories.slice(0, 8);
  return (
    <section className={`${wrap} pt-6 lg:pt-10`} aria-label="Shop by category">
      <SectionTitle
        title="Shop by Category"
        action={
          <Link to="/categories" className="inline-flex items-center gap-0.5 text-[15px] font-bold text-[#1450B4] hover:underline">
            View All ({categories.length}) <FiChevronRight size={18} />
          </Link>
        }
      />
      <div className="mt-3 lg:mt-5 grid grid-cols-4 gap-2 sm:gap-3 lg:gap-4">
        {shown.map((c) => (
          <CategoryTile key={c.code} to={categoryLink(c)} label={c.name}>
            {c.image ? (
              <img src={c.image} alt="" loading="lazy" className="max-w-full max-h-full object-contain mix-blend-multiply" />
            ) : (
              <img src="/logo.png" alt="" className="w-1/2 opacity-25 grayscale" />
            )}
          </CategoryTile>
        ))}
      </div>
    </section>
  );
};

/* ---------------- Promo strip (admin: Mid-Section) ---------------- */

const PromoBanners = ({ banners }) => {
  if (!banners.length) return null;
  const card = (b, i) => (
    <BannerLink banner={b} className="block rounded-[18px] overflow-hidden">
      <img src={b.image} alt={b.title || ''} loading={i === 0 ? 'eager' : 'lazy'} className="w-full h-auto block" />
    </BannerLink>
  );
  return (
    <section className="w-full max-w-screen-xl mx-auto px-2 sm:px-6 lg:px-8 pt-6 lg:pt-10" aria-label="Promotions">
      {banners.length === 1 ? (
        card(banners[0], 0)
      ) : (
        <Swiper
          modules={[Autoplay, Pagination]}
          slidesPerView={1}
          spaceBetween={12}
          breakpoints={{ 1024: { slidesPerView: 2, spaceBetween: 20 } }}
          loop={banners.length > 2}
          autoplay={{ delay: 5000, disableOnInteraction: false, pauseOnMouseEnter: true }}
          pagination={{ clickable: true }}
          className="home-banner-swiper"
        >
          {banners.map((b, i) => (
            <SwiperSlide key={b._id || b.title}>{card(b, i)}</SwiperSlide>
          ))}
        </Swiper>
      )}
    </section>
  );
};

/* ---------------- Product rails ---------------- */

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

const ProductRail = ({ products }) => (
  <div className={`${wrap} mt-3 lg:mt-5`}>
    <div className="-mx-3 px-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 flex gap-3 lg:gap-5 overflow-x-auto no-scrollbar lg:grid lg:grid-cols-5 lg:overflow-visible">
      {products.map((p) => (
        <div key={p._id} className="w-[44%] sm:w-[30%] lg:w-auto shrink-0">
          <ProductCard product={p} />
        </div>
      ))}
    </div>
  </div>
);

const Countdown = () => {
  const countdown = useMidnightCountdown();
  return (
    <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-cta-soft text-cta text-sm font-bold tabular" aria-label={`Ends in ${countdown}`}>
      <FiClock size={15} /> {countdown}
    </span>
  );
};

// One hand-picked row from Admin → Marketing Tools → Offer Sections.
const OfferSectionRow = ({ section }) => (
  <section className="pt-8 lg:pt-12" aria-label={section.title}>
    <div className={wrap}>
      <SectionTitle
        title={section.title}
        action={section.showTimer ? <Countdown /> : (
          <Link to="/shop" className="inline-flex items-center gap-0.5 text-[15px] font-bold text-[#1450B4] hover:underline">
            View All <FiChevronRight size={18} />
          </Link>
        )}
      />
    </div>
    <ProductRail products={section.items} />
  </section>
);

/* ---------------- All products ---------------- */

const ALL_PRODUCTS_LIMIT = 12;

// The newest products from the whole catalogue, so items the admin hasn't
// put in an offer section still reach the home page. Products already shown
// in a section above go last, to keep repeats down.
const AllProducts = ({ products, shownIds, total }) => {
  const items = useMemo(() => {
    const newest = [...products].sort((a, b) => (b._id > a._id ? 1 : -1));
    const fresh = newest.filter((p) => !shownIds.has(p._id));
    const repeats = newest.filter((p) => shownIds.has(p._id));
    return [...fresh, ...repeats].slice(0, ALL_PRODUCTS_LIMIT);
  }, [products, shownIds]);

  if (!items.length) return null;

  return (
    <section className={`${wrap} pt-8 lg:pt-12`} aria-label="All products">
      <SectionTitle
        title="All Products"
        action={(
          <Link to="/shop?sort=New%20Arrivals" className="inline-flex items-center gap-0.5 text-[15px] font-bold text-[#1450B4] hover:underline">
            View All ({total}) <FiChevronRight size={18} />
          </Link>
        )}
      />
      <div className="mt-3 lg:mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-5">
        {items.map((p) => <ProductCard key={p._id} product={p} />)}
      </div>
      {total > items.length && (
        <Link
          to="/shop?sort=New%20Arrivals"
          className="mt-5 lg:mt-8 flex items-center justify-center gap-1 h-12 rounded-2xl border-2 border-primary text-[15px] font-bold text-primary hover:bg-primary-soft transition-colors lg:max-w-sm lg:mx-auto"
        >
          View all {total} products <FiChevronRight size={18} />
        </Link>
      )}
    </section>
  );
};

/* ---------------- Skeleton ---------------- */

const RailSkeleton = () => (
  <div className={`${wrap} pt-6 flex gap-3 lg:grid lg:grid-cols-5 lg:gap-5 overflow-hidden`}>
    {Array.from({ length: 5 }).map((_, i) => (
      <div key={i} className="w-[44%] sm:w-[30%] lg:w-auto shrink-0 animate-pulse">
        <div className="aspect-square rounded-2xl bg-surface" />
        <div className="mt-3 h-4 rounded bg-surface w-11/12" />
        <div className="mt-2 h-4 rounded bg-surface w-1/2" />
      </div>
    ))}
  </div>
);

/* ---------------- Home ---------------- */

const Home = () => {
  const { products, categories, banners, offerSections, loading } = useShop();

  const heroBanners = useMemo(
    () => banners.filter((b) => b.type === 'Main Slider' && isLiveImage(b)).slice(0, 8),
    [banners]
  );
  const visible = useMemo(() => products.filter((p) => p.image), [products]);

  const homeSections = useMemo(() => sectionsFor(offerSections, 'home', visible), [offerSections, visible]);
  const shownIds = useMemo(
    () => new Set(homeSections.flatMap((s) => s.items.map((p) => p._id))),
    [homeSections]
  );

  const storeEmpty = !loading && visible.length === 0;
  const stillLoading = loading && visible.length === 0;

  // Promo strip banners grouped by where the admin placed them. A banner
  // whose section isn't on the page (hidden, expired, deleted or empty) moves
  // up to the default spot below Shop by Category rather than vanishing.
  const promoBySlot = useMemo(() => {
    const onPage = new Set(homeSections.map((s) => String(s._id)));
    const groups = new Map();
    banners
      .filter((b) => b.type === 'Mid-Section' && isLiveImage(b))
      .forEach((b) => {
        let slot = slotOf(b);
        if (slot !== SLOT_TOP) {
          if (stillLoading) return; // place it once the sections are known
          const sectionId = sectionIdOf(slot);
          const fits = storeEmpty ? false : sectionId ? onPage.has(sectionId) : slot === SLOT_BOTTOM;
          if (!fits) slot = SLOT_TOP;
        }
        if (!groups.has(slot)) groups.set(slot, []);
        groups.get(slot).push(b);
      });
    return groups;
  }, [banners, homeSections, stillLoading, storeEmpty]);
  const promoAt = (slot) => (promoBySlot.get(slot) || []).slice(0, 6);

  return (
    <div className="bg-white">
      <HomeHeader />
      <HeroBanners banners={heroBanners} loading={loading} />
      <TrustCard />
      <ShopByCategory categories={categories} />
      <PromoBanners banners={promoAt(SLOT_TOP)} />

      {stillLoading ? (
        <RailSkeleton />
      ) : storeEmpty ? (
        <EmptyState
          title="New products are on their way"
          body="We're stocking the shelves right now. Check back soon, or reach out and we'll help you find what you need."
          action={<Link to="/support" className="btn-primary btn-md">Contact us</Link>}
        />
      ) : (
        <>
          {homeSections.map((s) => (
            <React.Fragment key={s._id}>
              <OfferSectionRow section={s} />
              <PromoBanners banners={promoAt(sectionSlot(s._id))} />
            </React.Fragment>
          ))}
          <AllProducts products={visible} shownIds={shownIds} total={products.length} />
          <PromoBanners banners={promoAt(SLOT_BOTTOM)} />
        </>
      )}

      <div className="h-6 lg:h-12" />
    </div>
  );
};

export default Home;
