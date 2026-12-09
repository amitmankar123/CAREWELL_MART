import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiSearch, FiShoppingCart, FiChevronRight, FiGrid } from 'react-icons/fi';
import { useShop } from '../../context/ShopContext';
import { PageHeader, ProductImage, EmptyState, Spinner } from './app/ui';
import { findCategory, categoryLink, inCategory as isInCategory, inSubCategory } from '../../utils/categories';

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

const CategoriesPage = () => {
  const { categories, products, loading } = useShop();
  const [params, setParams] = useSearchParams();
  const [active, setActive] = useState(params.get('c') || '');

  useEffect(() => {
    if (!active && categories.length) setActive(categories[0].slug);
  }, [categories, active]);

  const select = (slug) => {
    setActive(slug);
    setParams({ c: slug }, { replace: true });
    window.scrollTo({ top: 0 });
  };

  const current = findCategory(categories, active) || categories[0];

  // The category's subcategories in their set order, each with its product
  // count and a picture (its own, else its first product's).
  const { inCategory, types, brands } = useMemo(() => {
    const list = products.filter((p) => isInCategory(p, current));
    const brandMap = new Map();
    list.forEach((p) => { if (p.brand) brandMap.set(p.brand, (brandMap.get(p.brand) || 0) + 1); });
    const subs = (current?.children || []).map((s) => {
      const items = list.filter((p) => inSubCategory(p, s));
      return { ...s, count: items.length, picture: s.image || items[0]?.image || '' };
    });
    return {
      inCategory: list,
      types: subs,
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
        <PageHeader title="Categories" back={false} actions={actions} />
        <Spinner />
      </>
    );
  }

  if (!categories.length) {
    return (
      <>
        <PageHeader title="Categories" back={false} actions={actions} />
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

  return (
    <div className="bg-white">
      <PageHeader title="Categories" back={false} actions={actions} />

      <div className="lg:app-container lg:flex lg:gap-8 lg:pb-8">
        {/* Category rail */}
        <nav
          aria-label="Category list"
          className="fixed lg:sticky top-14 lg:top-[96px] bottom-[calc(64px+env(safe-area-inset-bottom))] lg:bottom-auto left-0 w-[80px] sm:w-[92px] lg:w-64 shrink-0 bg-primary-soft border-r border-primary-line lg:bg-white lg:rounded-2xl lg:border lg:border-line overflow-y-auto no-scrollbar lg:max-h-[calc(100vh-120px)] lg:self-start z-20"
        >
          <ul className="lg:p-2">
            {categories.map((c) => {
              const on = c.code === current.code;
              return (
                <li key={c.code}>
                  <button
                    type="button"
                    onClick={() => select(c.slug)}
                    aria-current={on ? 'true' : undefined}
                    className={`relative w-full flex flex-col lg:flex-row items-center gap-1 lg:gap-3 px-1 py-2.5 lg:px-3 lg:py-2.5 lg:rounded-xl text-center lg:text-left transition-colors ${on ? 'bg-white lg:bg-primary-soft' : 'hover:bg-white/50 lg:hover:bg-surface'}`}
                  >
                    {on && <span className="lg:hidden absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary" />}
                    <span className={`w-11 h-11 lg:w-11 lg:h-11 shrink-0 rounded-full overflow-hidden transition ${on ? 'bg-primary-soft ring-2 ring-primary' : 'bg-white ring-1 ring-primary-line lg:bg-surface lg:ring-0'}`}>
                      <ProductImage src={c.image} alt="" imgClassName="object-cover mix-blend-multiply" />
                    </span>
                    <span className={`text-[10.5px] sm:text-[11.5px] lg:text-[15px] leading-tight ${on ? 'font-bold text-primary-dark' : 'font-medium text-primary-deep/70'}`}>
                      {c.name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Detail */}
        <section className="pl-[92px] sm:pl-[106px] pr-4 lg:p-0 pt-4 lg:pt-0 flex-1 min-w-0" aria-live="polite">
          <Link
            to={shopLink}
            className="relative flex items-center overflow-hidden rounded-3xl bg-primary-soft min-h-[136px] lg:min-h-[200px] p-5 lg:p-8"
          >
            <div className="relative z-10 max-w-[60%]">
              <h2 className="text-[22px] lg:text-[32px] font-extrabold text-primary-dark leading-tight">{current.name}</h2>
              <p className="mt-1 text-sm lg:text-base text-ink-soft">
                {inCategory.length ? `${inCategory.length} product${inCategory.length === 1 ? '' : 's'} to choose from` : 'New stock arriving soon'}
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-[15px] font-bold text-primary">
                View all <FiChevronRight size={18} />
              </span>
            </div>
            <div className="absolute right-0 top-0 bottom-0 w-[45%]">
              <ProductImage src={current.image} alt="" imgClassName="object-contain mix-blend-multiply p-3" />
            </div>
          </Link>

          {types.length > 0 && (
            <div className="mt-7">
              <h3 className="text-[17px] lg:text-xl font-extrabold text-ink">Subcategories</h3>
              <ul className="mt-4 grid grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-2.5 gap-y-4 lg:gap-x-3 lg:gap-y-5">
                {types.map((t) => (
                  <li key={t.code}>
                    <Link
                      to={categoryLink(current, t)}
                      className="group flex flex-col items-center text-center gap-1.5 lg:gap-2"
                    >
                      <span className="w-full aspect-square max-w-[120px] rounded-xl lg:rounded-2xl bg-surface overflow-hidden ring-1 ring-line group-hover:ring-primary transition">
                        <ProductImage src={t.picture || current.image} alt="" imgClassName="object-contain mix-blend-multiply p-1.5 lg:p-3" />
                      </span>
                      <span className="text-[12px] sm:text-[13px] lg:text-[15px] font-semibold text-ink leading-tight">{t.name}</span>
                      {t.count > 0 && <span className="-mt-1 text-[11px] lg:text-xs text-ink-muted">{t.count} item{t.count === 1 ? '' : 's'}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {brands.length > 0 && (
            <div className="mt-8">
              <h3 className="text-[17px] lg:text-xl font-extrabold text-ink">Popular brands</h3>
              <ul className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
                {brands.map((b) => (
                  <li key={b}>
                    <Link
                      to={`${categoryLink(current)}&brand=${encodeURIComponent(b)}`}
                      className="flex items-center justify-center h-14 px-3 rounded-2xl border border-line-strong text-[15px] font-bold text-ink-soft hover:border-primary hover:text-primary text-center truncate"
                    >
                      {b}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {types.length === 0 && brands.length === 0 && (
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
