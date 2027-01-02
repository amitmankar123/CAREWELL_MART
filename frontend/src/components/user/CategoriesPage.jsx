import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiSearch, FiShoppingCart, FiArrowRight, FiArrowDown, FiGrid } from 'react-icons/fi';
import { useShop } from '../../context/ShopContext';
import { PageHeader, ProductImage, EmptyState, Spinner } from './app/ui';
import { findCategory, categoryLink, inCategory as isInCategory, inSubCategory } from '../../utils/categories';

// All Categories: header categories down the left rail; on the right, the
// chosen header's banner and its main categories ("In the Spotlight"). A main
// category opens the shop, where its subcategories show as chips.

const SPOTLIGHT_LIMIT = 8;

const CartIconLink = () => {
  const { cartCount } = useShop();
  return (
    <Link to="/bag" aria-label={`Cart, ${cartCount} items`} className="relative w-10 h-10 rounded-full flex items-center justify-center text-ink hover:bg-surface">
      <FiShoppingCart size={22} />
      {cartCount > 0 && (
        <span className="absolute top-0 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-cta text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">{cartCount}</span>
      )}
    </Link>
  );
};

const SectionTitle = ({ children }) => (
  <h3 className="mt-6 mb-3 lg:mt-9 lg:mb-4 text-[15px] lg:text-xl font-extrabold text-ink">{children}</h3>
);

const TileGrid = ({ children }) => (
  <ul className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-2.5 gap-y-4 lg:gap-x-4 lg:gap-y-6">{children}</ul>
);

const Tile = ({ to, picture, label, eager = false }) => (
  <li>
    <Link to={to} className="group flex flex-col items-center gap-1.5 lg:gap-2 text-center">
      <span className="w-full aspect-square rounded-2xl bg-primary-soft/70 overflow-hidden ring-1 ring-black/[0.04] group-hover:ring-2 group-hover:ring-primary transition">
        <ProductImage
          src={picture}
          alt=""
          width={320}
          loading={eager ? 'eager' : 'lazy'}
          imgClassName="object-contain mix-blend-multiply p-1.5 lg:p-3 transition-transform duration-300 group-hover:scale-105"
        />
      </span>
      <span className="text-[11.5px] sm:text-[12.5px] lg:text-[14px] font-semibold text-ink leading-tight line-clamp-2">{label}</span>
    </Link>
  </li>
);

const CategoriesPage = () => {
  const { categories, products, loading } = useShop();
  const [params, setParams] = useSearchParams();
  const [active, setActive] = useState(params.get('c') || '');
  const [expanded, setExpanded] = useState(null); // header code whose spotlight shows everything

  useEffect(() => {
    if (!active && categories.length) setActive(categories[0].slug);
  }, [categories, active]);

  const select = (slug) => {
    setActive(slug);
    setParams({ c: slug }, { replace: true });
    window.scrollTo({ top: 0 });
  };

  const current = findCategory(categories, active) || categories[0];

  // Main categories in their set order, each with a picture: its own, else the
  // first product photo found in it.
  const { mains, brands } = useMemo(() => {
    const list = products.filter((p) => isInCategory(p, current));
    const firstImage = (test) => list.find((p) => p.image && test(p))?.image || '';
    const brandMap = new Map();
    list.forEach((p) => { if (p.brand) brandMap.set(p.brand, (brandMap.get(p.brand) || 0) + 1); });
    return {
      mains: (current?.children || []).map((m) => ({
        ...m,
        picture: m.image || firstImage((p) => inSubCategory(p, m)),
      })),
      brands: [...brandMap.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name).slice(0, 12),
    };
  }, [products, current]);

  const actions = (
    <>
      <Link to="/shop" aria-label="Search products" className="w-10 h-10 rounded-full flex items-center justify-center text-ink hover:bg-surface lg:hidden">
        <FiSearch size={22} />
      </Link>
      <span className="lg:hidden"><CartIconLink /></span>
    </>
  );

  if (loading && categories.length === 0) {
    return (
      <>
        <PageHeader title="All Categories" actions={actions} />
        <Spinner />
      </>
    );
  }

  if (!categories.length) {
    return (
      <>
        <PageHeader title="All Categories" actions={actions} />
        <EmptyState
          icon={<FiGrid size={34} />}
          title="No categories yet"
          body="Categories will appear here as soon as products are added to the store."
          action={<Link to="/" className="btn-primary btn-md">Back to home</Link>}
        />
      </>
    );
  }

  const shopLink = categoryLink(current);
  const showAll = expanded === current.code;
  const spotlight = showAll ? mains : mains.slice(0, SPOTLIGHT_LIMIT);

  return (
    <div className="bg-white min-h-screen">
      <PageHeader title="All Categories" actions={actions} />

      <div className="lg:app-container lg:flex lg:gap-6 lg:pb-8">
        {/* Header category rail */}
        <nav
          aria-label="Category list"
          className="fixed lg:sticky top-14 lg:top-[140px] bottom-[calc(64px+env(safe-area-inset-bottom))] lg:bottom-auto left-0 w-[84px] sm:w-[96px] lg:w-[120px] shrink-0 bg-surface lg:rounded-2xl overflow-y-auto no-scrollbar lg:max-h-[calc(100vh-164px)] lg:self-start z-20"
        >
          {/* Phones: the sections touching the selected one curve away from it. */}
          <ul className="min-h-full flex flex-col">
            {categories.map((c, i) => {
              const on = c.code === current.code;
              const beforeOn = categories[i + 1]?.code === current.code;
              const afterOn = categories[i - 1]?.code === current.code;
              const curve = beforeOn ? 'rounded-br-2xl' : afterOn ? 'rounded-tr-2xl' : '';
              return (
                <li
                  key={c.code}
                  className={`border-b last:border-0 ${on || curve ? 'bg-white lg:bg-transparent' : ''} ${on || beforeOn ? 'border-transparent lg:border-black/[0.06]' : 'border-black/[0.06]'}`}
                >
                  <button
                    type="button"
                    onClick={() => select(c.slug)}
                    aria-current={on ? 'true' : undefined}
                    className={`relative w-full flex flex-col items-center gap-1.5 px-1.5 pt-3 pb-2.5 text-center transition-colors ${on ? 'bg-white' : `${curve ? `bg-surface lg:bg-transparent ${curve} lg:rounded-none` : ''} hover:bg-white/60 lg:hover:bg-white/60`}`}
                  >
                    {on && <span className="absolute right-0 lg:right-auto lg:left-0 inset-y-0 w-[3px] rounded-l lg:rounded-l-none lg:rounded-r bg-primary" />}
                    <span className={`w-12 h-12 lg:w-14 lg:h-14 shrink-0 rounded-xl overflow-hidden ${on ? 'bg-primary-soft' : 'bg-white'}`}>
                      <ProductImage src={c.image} alt="" width={128} loading="eager" imgClassName="object-contain mix-blend-multiply p-1" />
                    </span>
                    <span className={`text-[11px] lg:text-[12.5px] leading-tight line-clamp-2 ${on ? 'font-bold text-primary' : 'font-medium text-ink-soft'}`}>
                      {c.name}
                    </span>
                  </button>
                </li>
              );
            })}
            {categories[categories.length - 1].code === current.code && (
              <li className="flex-1 flex bg-white lg:hidden" aria-hidden="true">
                <span className="flex-1 bg-surface rounded-tr-2xl" />
              </li>
            )}
          </ul>
        </nav>

        {/* Detail */}
        <section className="pl-[96px] sm:pl-[110px] pr-3 lg:p-0 pt-3 lg:pt-0 flex-1 min-w-0" aria-live="polite">
          {/* Banner */}
          <Link
            to={shopLink}
            className="relative flex items-center h-[96px] sm:h-[120px] lg:h-[190px] rounded-2xl overflow-hidden bg-gradient-to-r from-primary-soft via-primary-soft to-white ring-1 ring-primary-line"
          >
            <div className="relative z-10 pl-4 lg:pl-8 max-w-[55%]">
              <h2 className="text-[16px] sm:text-[19px] lg:text-[30px] font-extrabold text-ink leading-tight line-clamp-2">{current.name}</h2>
              <span className="mt-2 lg:mt-4 inline-flex items-center justify-center w-9 h-6 lg:w-12 lg:h-8 rounded-full bg-ink text-white">
                <FiArrowRight size={15} />
              </span>
            </div>
            <div className="absolute right-0 inset-y-0 w-[52%]">
              <ProductImage src={current.bannerImage || current.image} alt="" width={640} loading="eager" imgClassName="object-contain object-right mix-blend-multiply p-2" />
            </div>
          </Link>

          {/* Main categories */}
          {mains.length > 0 && (
            <>
              <SectionTitle>In the Spotlight</SectionTitle>
              <TileGrid>
                {spotlight.map((m, idx) => (
                  <Tile key={m.code} to={categoryLink(current, m)} picture={m.picture || current.image} label={m.name} eager={idx < SPOTLIGHT_LIMIT} />
                ))}
                {mains.length > SPOTLIGHT_LIMIT && (
                  <li>
                    <button
                      type="button"
                      onClick={() => setExpanded(showAll ? null : current.code)}
                      aria-expanded={showAll}
                      className="group w-full flex flex-col items-center gap-1.5 lg:gap-2 text-center"
                    >
                      <span className="w-full aspect-square rounded-full bg-primary-soft flex items-center justify-center text-primary group-hover:bg-primary-line transition-colors">
                        <FiArrowDown size={30} className={`transition-transform ${showAll ? 'rotate-180' : ''}`} />
                      </span>
                      <span className="text-[11.5px] sm:text-[12.5px] lg:text-[14px] font-semibold text-ink leading-tight">{showAll ? 'Show less' : 'View All'}</span>
                    </button>
                  </li>
                )}
              </TileGrid>
            </>
          )}

          {brands.length > 0 && (
            <>
              <SectionTitle>Popular brands</SectionTitle>
              <ul className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 lg:gap-3">
                {brands.map((b) => (
                  <li key={b}>
                    <Link
                      to={`${shopLink}&brand=${encodeURIComponent(b)}`}
                      className="flex items-center justify-center h-12 lg:h-14 px-3 rounded-2xl bg-surface text-[13px] lg:text-[15px] font-bold text-ink-soft hover:bg-primary-soft hover:text-primary text-center truncate transition-colors"
                    >
                      {b}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          {mains.length === 0 && brands.length === 0 && (
            <Link to={shopLink} className="mt-6 btn-outline btn-md w-full lg:w-auto">
              Browse {current.name}
            </Link>
          )}
          <div className="h-8" />
        </section>
      </div>
    </div>
  );
};

export default CategoriesPage;
