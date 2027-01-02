import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { FiChevronLeft, FiShoppingCart, FiSliders, FiCheck, FiStar } from 'react-icons/fi';
import { LuArrowDownUp } from 'react-icons/lu';
import ProductCard from './ProductCard';
import { useShop } from '../../context/ShopContext';
import SearchField from './app/SearchField';
import { Sheet, EmptyState, Spinner } from './app/ui';
import { findCategory, findSubCategory, findChildCategory, inCategory as isInCategory, inSubCategory, inChildCategory } from '../../utils/categories';

const SORTS = ['Relevance', 'Top Rated', 'Price: Low to High', 'Price: High to Low', 'Biggest discount', 'New Arrivals'];

const PRICE_BANDS = [
  { id: 'all', label: 'Any price', test: () => true },
  { id: 'u500', label: 'Under ₹500', test: (p) => p < 500 },
  { id: '500-1000', label: '₹500 – ₹1,000', test: (p) => p >= 500 && p <= 1000 },
  { id: '1000-2000', label: '₹1,000 – ₹2,000', test: (p) => p > 1000 && p <= 2000 },
  { id: 'o2000', label: 'Over ₹2,000', test: (p) => p > 2000 },
];

const discountOf = (p) => (p.oldPrice && p.oldPrice > p.price ? (p.oldPrice - p.price) / p.oldPrice : 0);

const Radio = ({ checked }) => (
  <span className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center ${checked ? 'border-primary' : 'border-line-strong'}`}>
    {checked && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
  </span>
);

const Check = ({ checked }) => (
  <span className={`w-5 h-5 shrink-0 rounded-md border-2 flex items-center justify-center ${checked ? 'border-primary bg-primary text-white' : 'border-line-strong'}`}>
    {checked && <FiCheck size={13} strokeWidth={3} />}
  </span>
);

const OptionRow = ({ children, onClick, control }) => (
  <button type="button" onClick={onClick} className="w-full flex items-center gap-3 py-2.5 text-left text-[15px] text-ink">
    {control}
    <span className="flex-1 min-w-0">{children}</span>
  </button>
);

// A step back up the category tree ("‹ Medical Equipment").
const BackRow = ({ children, onClick }) => (
  <button type="button" onClick={onClick} className="w-full flex items-center gap-1.5 py-1.5 text-left text-sm font-semibold text-ink-muted hover:text-primary">
    <FiChevronLeft size={16} className="shrink-0" />
    <span className="flex-1 min-w-0">{children}</span>
  </button>
);

const FilterGroup = ({ title, children }) => (
  <div className="py-4 border-b border-line last:border-0">
    <h3 className="text-[15px] font-bold text-ink mb-1">{title}</h3>
    {children}
  </div>
);

const Shop = () => {
  const { products, categories, loading, cartCount } = useShop();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlCategory = searchParams.get('category') || 'all';
  const urlSort = searchParams.get('sort') || 'Relevance';
  const urlSub = searchParams.get('sub') || null;
  const urlChild = searchParams.get('child') || null;
  const urlBrand = searchParams.get('brand');
  const searchQuery = searchParams.get('search') || '';
  const showOffersOnly = searchParams.get('offers') === 'true';

  const [activeCategory, setActiveCategory] = useState(urlCategory);
  const [activeSubCategory, setActiveSubCategory] = useState(urlSub);
  const [activeChildCategory, setActiveChildCategory] = useState(urlChild);
  const [sortBy, setSortBy] = useState(urlSort);
  const [brands, setBrands] = useState(urlBrand ? [urlBrand] : []);
  const [minRating, setMinRating] = useState(0);
  const [priceBand, setPriceBand] = useState('all');
  const [visibleCount, setVisibleCount] = useState(20);
  const [isSortOpen, setIsSortOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Sync state with URL when it changes
  useEffect(() => {
    setActiveCategory(urlCategory);
    setSortBy(urlSort);
    setActiveSubCategory(urlSub);
    setActiveChildCategory(urlChild);
    setBrands(urlBrand ? [urlBrand] : []);
    setVisibleCount(20);
  }, [urlCategory, urlSort, urlSub, urlChild, urlBrand]);

  const updateParams = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === null || v === undefined || v === '' || v === 'all' || v === false) next.delete(k);
      else next.set(k, v === true ? 'true' : v);
    });
    setSearchParams(next);
  };

  const handleCategoryChange = (cat) => updateParams({ category: cat, sub: null, child: null, brand: null });
  const handleSubChange = (sub) => updateParams({ sub, child: null });
  const handleChildChange = (child) => updateParams({ child });
  const handleSortChange = (s) => { setIsSortOpen(false); updateParams({ sort: s === 'Relevance' ? null : s }); };

  const toggleBrand = (b) => setBrands((prev) => (prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b]));

  // The URL holds a slug (or a code / name from older links); resolve it in the tree.
  const currentCat = useMemo(() => findCategory(categories, activeCategory), [categories, activeCategory]);
  const currentSub = useMemo(() => findSubCategory(currentCat, activeSubCategory), [currentCat, activeSubCategory]);
  const currentChild = useMemo(() => findChildCategory(currentSub, activeChildCategory), [currentSub, activeChildCategory]);
  const matchesCat = useCallback((p) => activeCategory === 'all' || isInCategory(p, currentCat), [activeCategory, currentCat]);

  // Options that depend on the current category
  const inCategory = useMemo(
    () => products.filter(matchesCat),
    [products, matchesCat]
  );
  // The category's subcategories; ones with products come first.
  const subOptions = useMemo(() => {
    const subs = currentCat?.children || [];
    const count = (s) => inCategory.filter((p) => inSubCategory(p, s)).length;
    return subs.map((s) => ({ ...s, count: count(s) })).sort((a, b) => (b.count > 0) - (a.count > 0));
  }, [currentCat, inCategory]);
  // The chosen subcategory's child categories, counted the same way.
  const childOptions = useMemo(() => {
    const children = currentSub?.children || [];
    const inSub = inCategory.filter((p) => inSubCategory(p, currentSub));
    const count = (c) => inSub.filter((p) => inChildCategory(p, c)).length;
    return children.map((c) => ({ ...c, count: count(c) })).sort((a, b) => (b.count > 0) - (a.count > 0));
  }, [currentSub, inCategory]);
  const brandOptions = useMemo(() => {
    const counts = {};
    inCategory.forEach((p) => { if (p.brand) counts[p.brand] = (counts[p.brand] || 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([b]) => b).slice(0, 15);
  }, [inCategory]);

  // Filter Logic
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const band = PRICE_BANDS.find((b) => b.id === priceBand) || PRICE_BANDS[0];
    const list = products.filter((p) => {
      if (showOffersOnly && !p.flashSale && !(p.oldPrice > p.price)) return false;
      const matchesCategory = matchesCat(p);
      const matchesSubCategory = !activeSubCategory || inSubCategory(p, currentSub);
      const matchesChildCategory = !activeChildCategory || !activeSubCategory || inChildCategory(p, currentChild);
      const matchesSearch = !q
        || p.name?.toLowerCase().includes(q)
        || p.subCategory?.toLowerCase().includes(q)
        || p.childCategory?.toLowerCase().includes(q)
        || p.category?.toLowerCase().includes(q)
        || p.brand?.toLowerCase().includes(q);
      const matchesBrand = brands.length === 0 || brands.includes(p.brand);
      const matchesRating = !minRating || Number(p.rating) >= minRating;
      return matchesCategory && matchesSubCategory && matchesChildCategory && matchesSearch && matchesBrand && matchesRating && band.test(Number(p.price));
    });
    return list.sort((a, b) => {
      if (sortBy === 'Price: Low to High') return a.price - b.price;
      if (sortBy === 'Price: High to Low') return b.price - a.price;
      if (sortBy === 'Top Rated') return b.rating - a.rating;
      if (sortBy === 'Biggest discount') return discountOf(b) - discountOf(a);
      if (sortBy === 'New Arrivals') return b._id > a._id ? 1 : -1;
      return 0;
    });
  }, [products, showOffersOnly, matchesCat, activeSubCategory, currentSub, activeChildCategory, currentChild, searchQuery, brands, minRating, priceBand, sortBy]);

  const activeFilterCount = (activeSubCategory ? 1 : 0) + (activeSubCategory && activeChildCategory ? 1 : 0) + brands.length + (minRating ? 1 : 0) + (priceBand !== 'all' ? 1 : 0) + (showOffersOnly ? 1 : 0);

  const clearAll = () => {
    setBrands([]); setMinRating(0); setPriceBand('all');
    const next = new URLSearchParams();
    if (searchQuery) next.set('search', searchQuery);
    setSearchParams(next);
  };

  const title = searchQuery
    ? `“${searchQuery}”`
    : activeCategory !== 'all' ? (currentChild?.name || currentSub?.name || currentCat?.name || activeCategory) : showOffersOnly ? 'Offers' : 'All products';

  const filterPanel = (
    <div>
      {/* Category tree, one level at a time: links back up to the levels
          above, then the level below the current category, so on Nebulizers
          the list is Nebulizers' own subcategories. */}
      <FilterGroup title="Category">
        {!currentCat ? (
          <>
            <OptionRow onClick={() => handleCategoryChange('all')} control={<Radio checked />}>All categories</OptionRow>
            {categories.map((c) => (
              <OptionRow key={c.code} onClick={() => handleCategoryChange(c.slug)} control={<Radio checked={false} />}>
                {c.name}
              </OptionRow>
            ))}
          </>
        ) : currentSub && childOptions.length > 0 ? (
          <>
            <BackRow onClick={() => handleCategoryChange('all')}>All categories</BackRow>
            <BackRow onClick={() => handleSubChange(null)}>{currentCat.name}</BackRow>
            <p className="mt-2 mb-0.5 text-[15px] font-extrabold text-ink">{currentSub.name}</p>
            <OptionRow onClick={() => handleChildChange(null)} control={<Radio checked={!currentChild} />}>All {currentSub.name}</OptionRow>
            {childOptions.map((c) => (
              <OptionRow key={c.code} onClick={() => handleChildChange(c.slug)} control={<Radio checked={currentChild?.code === c.code} />}>
                {c.name}{c.count > 0 && <span className="text-ink-muted"> ({c.count})</span>}
              </OptionRow>
            ))}
          </>
        ) : (
          <>
            <BackRow onClick={() => handleCategoryChange('all')}>All categories</BackRow>
            <p className="mt-2 mb-0.5 text-[15px] font-extrabold text-ink">{currentCat.name}</p>
            <OptionRow onClick={() => handleSubChange(null)} control={<Radio checked={!currentSub} />}>All {currentCat.name}</OptionRow>
            {subOptions.map((sub) => (
              <OptionRow key={sub.code} onClick={() => handleSubChange(sub.slug)} control={<Radio checked={currentSub?.code === sub.code} />}>
                {sub.name}{sub.count > 0 && <span className="text-ink-muted"> ({sub.count})</span>}
              </OptionRow>
            ))}
          </>
        )}
      </FilterGroup>
      {brandOptions.length > 0 && (
        <FilterGroup title="Brand">
          {brandOptions.map((b) => (
            <OptionRow key={b} onClick={() => toggleBrand(b)} control={<Check checked={brands.includes(b)} />}>{b}</OptionRow>
          ))}
        </FilterGroup>
      )}
      <FilterGroup title="Price">
        {PRICE_BANDS.map((b) => (
          <OptionRow key={b.id} onClick={() => setPriceBand(b.id)} control={<Radio checked={priceBand === b.id} />}>{b.label}</OptionRow>
        ))}
      </FilterGroup>
      <FilterGroup title="Customer rating">
        {[0, 4, 3].map((r) => (
          <OptionRow key={r} onClick={() => setMinRating(r)} control={<Radio checked={minRating === r} />}>
            {r ? <span className="inline-flex items-center gap-1">{r} <FiStar size={13} className="fill-current" /> & above</span> : 'Any rating'}
          </OptionRow>
        ))}
      </FilterGroup>
      <FilterGroup title="Offers">
        <OptionRow onClick={() => updateParams({ offers: !showOffersOnly })} control={<Check checked={showOffersOnly} />}>Only show discounted products</OptionRow>
      </FilterGroup>
    </div>
  );

  // Category chips, all of them, starting with "All". With a main category
  // chosen, the chips are its subcategories (none when it has none); with only
  // a header category chosen, they are its main categories.
  const levelChips = currentSub
    ? childOptions.length > 0
      ? [
        { key: 'child-all', label: 'All', on: !currentChild, onClick: () => handleChildChange(null) },
        ...childOptions.map((c) => {
          const on = currentChild?.code === c.code;
          return { key: `child-${c.code}`, label: c.name, on, onClick: () => handleChildChange(on ? null : c.slug) };
        }),
      ]
      : []
    : subOptions.length > 0
      ? [
        { key: 'sub-all', label: 'All', on: !currentSub, onClick: () => handleSubChange(null) },
        ...subOptions.map((s) => {
          const on = currentSub?.code === s.code;
          return { key: `sub-${s.code}`, label: s.name, on, onClick: () => handleSubChange(on ? null : s.slug) };
        }),
      ]
      : [];
  const quickChips = [
    ...levelChips,
    { key: 'rating', label: '4★ & above', on: minRating === 4, onClick: () => setMinRating(minRating === 4 ? 0 : 4) },
    { key: 'offers', label: 'On offer', on: showOffersOnly, onClick: () => updateParams({ offers: !showOffersOnly }) },
    { key: 'u1000', label: 'Under ₹1,000', on: priceBand === '500-1000' || priceBand === 'u500', onClick: () => setPriceBand(priceBand === 'u500' || priceBand === '500-1000' ? 'all' : '500-1000') },
  ];

  return (
    <div className="bg-white min-h-screen">
      {/* Mobile header */}
      <div className="lg:hidden sticky top-0 z-30 bg-white border-b border-line">
        <div className="app-container flex items-center gap-2 py-2.5">
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
            aria-label="Go back"
            className="-ml-2 w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-ink hover:bg-surface"
          >
            <FiChevronLeft size={24} />
          </button>
          <SearchField className="flex-1" placeholder={activeCategory !== 'all' ? `Search in ${currentCat?.name || activeCategory}` : 'Search products'} />
          <Link to="/bag" aria-label={`Cart, ${cartCount} items`} className="relative w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-ink hover:bg-surface">
            <FiShoppingCart size={22} />
            {cartCount > 0 && (
              <span className="absolute top-0 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-cta text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">{cartCount}</span>
            )}
          </Link>
        </div>
        <div className="grid grid-cols-2 border-t border-line">
          <button type="button" onClick={() => setIsSortOpen(true)} className="h-12 flex items-center justify-center gap-2 text-[15px] font-semibold text-ink border-r border-line">
            <LuArrowDownUp size={18} /> Sort
          </button>
          <button type="button" onClick={() => setIsFilterOpen(true)} className="h-12 flex items-center justify-center gap-2 text-[15px] font-semibold text-ink">
            <FiSliders size={18} /> Filter
            {activeFilterCount > 0 && (
              <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-primary text-white text-xs font-bold flex items-center justify-center">{activeFilterCount}</span>
            )}
          </button>
        </div>
      </div>

      <div className="app-container lg:flex lg:gap-8 lg:pt-8">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block w-64 shrink-0" aria-label="Filters">
          <div className="sticky top-[140px] max-h-[calc(100vh-156px)] overflow-y-auto no-scrollbar pr-2">
            <div className="flex items-center justify-between pb-2">
              <h2 className="text-lg font-extrabold text-ink">Filters</h2>
              {activeFilterCount > 0 && (
                <button type="button" onClick={clearAll} className="text-sm font-bold text-primary hover:underline">Clear all</button>
              )}
            </div>
            {filterPanel}
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          {/* Desktop title + sort */}
          <div className="hidden lg:flex items-end justify-between gap-4 mb-5">
            <div>
              <h1 className="text-[28px] font-extrabold text-ink leading-tight capitalize">{title}</h1>
              <p className="text-[15px] text-ink-muted mt-1">{filteredProducts.length} result{filteredProducts.length === 1 ? '' : 's'}</p>
            </div>
            <label className="flex items-center gap-2 text-sm text-ink-muted">
              Sort by
              <select
                value={sortBy}
                onChange={(e) => handleSortChange(e.target.value)}
                className="h-11 rounded-xl border border-line-strong bg-white px-3 pr-8 text-[15px] font-semibold text-ink outline-none focus:border-primary"
              >
                {SORTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>

          {/* Quick chips */}
          <div className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 flex gap-2 overflow-x-auto no-scrollbar py-3 lg:pt-0">
            {quickChips.map((c) => (
              <button key={c.key} type="button" onClick={c.onClick} aria-pressed={c.on} className={`${c.on ? 'chip-on' : 'chip-off'} capitalize`}>
                {c.label}
              </button>
            ))}
          </div>

          <p className="lg:hidden text-sm text-ink-muted pb-3">
            Showing <span className="font-bold text-ink">{filteredProducts.length} result{filteredProducts.length === 1 ? '' : 's'}</span>
            {searchQuery ? <> for <span className="text-ink">“{searchQuery}”</span></> : activeCategory !== 'all' ? <> in <span className="text-ink">{currentChild?.name || currentSub?.name || currentCat?.name || activeCategory}</span></> : null}
          </p>

          {loading && products.length === 0 ? (
            <Spinner />
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              title="No products match"
              body={searchQuery ? `We couldn't find anything for “${searchQuery}”. Try a different word or clear the filters.` : 'Try removing a filter or choosing another category.'}
              action={<button type="button" onClick={clearAll} className="btn-primary btn-md">Clear filters</button>}
            />
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-x-3 gap-y-6 lg:gap-x-5 lg:gap-y-8">
                {filteredProducts.slice(0, visibleCount).map((product, idx) => (
                  <ProductCard key={product._id} product={product} eager={idx < 6} />
                ))}
              </div>
              {filteredProducts.length > visibleCount && (
                <div className="mt-8 flex justify-center">
                  <button type="button" onClick={() => setVisibleCount((n) => n + 20)} className="btn-ghost btn-md w-full sm:w-auto">
                    Show more products
                  </button>
                </div>
              )}
            </>
          )}
          <div className="h-8" />
        </div>
      </div>

      {/* Mobile sheets */}
      <Sheet open={isSortOpen} onClose={() => setIsSortOpen(false)} title="Sort by">
        {SORTS.map((s) => (
          <OptionRow key={s} onClick={() => handleSortChange(s)} control={<Radio checked={sortBy === s} />}>{s}</OptionRow>
        ))}
      </Sheet>
      <Sheet
        open={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        title="Filter"
        footer={
          <div className="flex gap-3">
            <button type="button" onClick={clearAll} className="btn-ghost btn-md flex-1">Clear all</button>
            <button type="button" onClick={() => setIsFilterOpen(false)} className="btn-primary btn-md flex-[2]">
              Show {filteredProducts.length} result{filteredProducts.length === 1 ? '' : 's'}
            </button>
          </div>
        }
      >
        {filterPanel}
      </Sheet>
    </div>
  );
};

export default Shop;
