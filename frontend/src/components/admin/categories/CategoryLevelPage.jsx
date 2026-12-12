import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiPlus, FiSearch, FiArrowUp, FiArrowDown, FiEye, FiEyeOff, FiEdit2, FiTrash2, FiChevronRight } from 'react-icons/fi';
import { LEVELS, flattenTree, matchesQuery, useCategoryAdmin } from './categoryAdmin';
import { CategoryForm, CodeBadge, HiddenBadge, IconButton, Thumb } from './CategoryUi';

// One level of the tree as a table: Header Categories (1), Main Categories (2)
// or Subcategories (3). Levels 2 and 3 can be narrowed to one parent through
// ?header=CAT001&main=SUB001, which is also how other screens link here.

const DESCRIPTION = {
  1: 'The top level of the store. Each header category holds main categories.',
  2: 'The second level. Each main category sits under one header category and may hold subcategories.',
  3: 'The third level. Each subcategory sits under one main category. Products can be placed in a subcategory, or directly in a main category that has none.',
};

const selectClass = 'h-9 border border-gray-200 rounded-lg px-2.5 text-xs bg-white outline-none focus:border-brand-dark disabled:opacity-50';

const CategoryLevelPage = ({ level }) => {
  const meta = LEVELS[level];
  const { categories, busy, refresh, toggleVisible, remove, reorder, productCount } = useCategoryAdmin();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [formState, setFormState] = useState(null); // { category? }

  const headerCode = level > 1 ? params.get('header') || '' : '';
  const mainCode = level > 2 ? params.get('main') || '' : '';
  const header = categories.find((h) => h.code === headerCode) || null;
  const main = header ? (header.children || []).find((m) => m.code === mainCode) || null : null;

  const setFilter = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const q = query.trim().toLowerCase();
  const rows = useMemo(() => flattenTree(categories).filter((c) => (
    c.level === level
    && (!headerCode || c.header?.code === headerCode)
    && (!mainCode || c.main?.code === mainCode)
    && (status === 'all' || (status === 'visible' ? c.isVisible : !c.isVisible))
    && matchesQuery(c, q)
  )), [categories, level, headerCode, mainCode, status, q]);

  // Reordering needs one whole set of siblings on screen.
  const siblings = level === 1 ? categories : level === 2 ? header?.children : main?.children;
  const canReorder = Boolean(siblings) && !q && status === 'all';

  // Where "Add" puts the new category: the parent being filtered on, if any.
  const addParent = level === 2 ? header?.code : level === 3 ? main?.code : undefined;

  const saved = async () => {
    setFormState(null);
    await refresh();
  };

  const nextLevel = LEVELS[level + 1];
  const childLink = (cat) => (level === 1
    ? `${LEVELS[2].path}?header=${cat.code}`
    : `${LEVELS[3].path}?header=${cat.header.code}&main=${cat.code}`);

  return (
    <div className="w-full space-y-4">
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] text-gray-400">
            <Link to="/admin/categories" className="hover:text-brand-dark">All Categories</Link>
            <FiChevronRight className="inline mx-1" size={11} />
            Level {level}
          </p>
          <h1 className="text-[20px] font-extrabold text-brand-dark">{meta.plural}</h1>
          <p className="text-[12px] text-gray-500 mt-0.5 max-w-2xl">{DESCRIPTION[level]}</p>
        </div>
        <button
          type="button"
          onClick={() => setFormState({ parentCode: addParent })}
          disabled={level > 1 && categories.length === 0}
          className="bg-brand-dark text-white px-4 py-2.5 rounded-lg text-[11px] font-bold uppercase tracking-widest flex items-center gap-2 hover:bg-black disabled:opacity-40"
        >
          <FiPlus /> Add {meta.label.toLowerCase()}
        </button>
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">
        <div className="flex flex-wrap items-center gap-2 p-3 border-b border-gray-100">
          <label className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, code or slug"
              className="h-9 pl-8 pr-3 w-60 border border-gray-200 rounded-lg text-xs outline-none focus:border-brand-dark"
            />
          </label>
          {level > 1 && (
            <select value={headerCode} onChange={(e) => setFilter({ header: e.target.value, main: '' })} className={selectClass} aria-label="Header category">
              <option value="">All header categories</option>
              {categories.map((h) => <option key={h.code} value={h.code}>{h.name}</option>)}
            </select>
          )}
          {level > 2 && (
            <select value={mainCode} onChange={(e) => setFilter({ main: e.target.value })} disabled={!header} className={selectClass} aria-label="Main category">
              <option value="">{header ? 'All main categories' : 'Pick a header first'}</option>
              {(header?.children || []).map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
            </select>
          )}
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass} aria-label="Visibility">
            <option value="all">Shown and hidden</option>
            <option value="visible">Shown only</option>
            <option value="hidden">Hidden only</option>
          </select>
          <span className="ml-auto text-[11px] text-gray-500">{rows.length} {rows.length === 1 ? meta.label.toLowerCase() : meta.plural.toLowerCase()}</span>
        </div>

        {!canReorder && level > 1 && !q && status === 'all' && (
          <p className="px-4 py-2 text-[11px] text-gray-400 border-b border-gray-50">
            To change the order, pick one {level === 2 ? 'header category' : 'main category'} above.
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                {canReorder && <th className="pl-3 py-2.5 w-16">Order</th>}
                <th className="px-3 py-2.5">{meta.label}</th>
                {level > 1 && <th className="px-3 py-2.5">Belongs to</th>}
                {nextLevel && <th className="px-3 py-2.5">{nextLevel.plural}</th>}
                <th className="px-3 py-2.5 text-right">Products</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {rows.map((cat) => {
                const parentHidden = (cat.header && !cat.header.isVisible) || (cat.main && !cat.main.isVisible);
                const index = canReorder ? siblings.findIndex((s) => s.code === cat.code) : -1;
                const kids = (cat.children || []).length;
                return (
                  <tr key={cat.code} className={`hover:bg-gray-50/60 ${!cat.isVisible || parentHidden ? 'bg-gray-50/40' : ''}`}>
                    {canReorder && (
                      <td className="pl-3 py-2">
                        <div className="flex">
                          <IconButton title="Move up" onClick={() => reorder(siblings, index, -1)} disabled={index === 0 || Boolean(busy)}><FiArrowUp size={13} /></IconButton>
                          <IconButton title="Move down" onClick={() => reorder(siblings, index, 1)} disabled={index === siblings.length - 1 || Boolean(busy)}><FiArrowDown size={13} /></IconButton>
                        </div>
                      </td>
                    )}
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-3 min-w-[220px]">
                        <Thumb src={cat.image} size="w-9 h-9" />
                        <div className="min-w-0">
                          <p className={`text-[13px] font-semibold truncate ${!cat.isVisible || parentHidden ? 'text-gray-400' : 'text-brand-dark'}`}>{cat.name}</p>
                          <p className="flex items-center gap-1.5 mt-0.5">
                            <CodeBadge code={cat.code} />
                            <span className="text-[10px] text-gray-400 uppercase tracking-wider truncate">{cat.slug}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    {level > 1 && (
                      <td className="px-3 py-2 text-[12px] text-gray-600 whitespace-nowrap">
                        {cat.header?.name}
                        {cat.main && <><FiChevronRight className="inline mx-1 text-gray-300" size={11} />{cat.main.name}</>}
                      </td>
                    )}
                    {nextLevel && (
                      <td className="px-3 py-2">
                        <Link to={childLink(cat)} className="text-[12px] font-semibold text-brand-dark hover:underline">
                          {kids} {kids === 1 ? nextLevel.label.toLowerCase() : nextLevel.plural.toLowerCase()}
                        </Link>
                      </td>
                    )}
                    <td className="px-3 py-2 text-right text-[12px] text-gray-600">{productCount(cat.code)}</td>
                    <td className="px-3 py-2">
                      {!cat.isVisible
                        ? <HiddenBadge />
                        : parentHidden
                          ? <span className="text-[10px] text-gray-400" title="Shown again when the categories above it are shown">Hidden via parent</span>
                          : <span className="text-[10px] font-bold uppercase tracking-widest text-green-600">Shown</span>}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end">
                        <IconButton title={cat.isVisible ? 'Hide from customers' : 'Show to customers'} tone={cat.isVisible ? 'default' : 'ok'} onClick={() => toggleVisible(cat)} disabled={Boolean(busy)}>
                          {cat.isVisible ? <FiEyeOff size={14} /> : <FiEye size={14} />}
                        </IconButton>
                        <IconButton title="Edit" onClick={() => setFormState({ category: cat })}><FiEdit2 size={14} /></IconButton>
                        <IconButton title="Delete" tone="danger" onClick={() => remove(cat)} disabled={Boolean(busy)}><FiTrash2 size={14} /></IconButton>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="p-10 text-center text-sm text-gray-500">
              {q || status !== 'all' ? 'Nothing matches these filters.' : `No ${meta.plural.toLowerCase()} here yet.`}
            </p>
          )}
        </div>
      </div>

      {formState && (
        <CategoryForm
          key={formState.category?.code || 'new'}
          level={level}
          {...formState}
          tree={categories}
          productCount={formState.category ? productCount(formState.category.code) : 0}
          onClose={() => setFormState(null)}
          onSaved={saved}
        />
      )}
    </div>
  );
};

export default CategoryLevelPage;
