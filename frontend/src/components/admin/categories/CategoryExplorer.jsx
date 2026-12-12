import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiLayers, FiGrid, FiFolder, FiTag, FiSearch, FiChevronRight, FiArrowRight,
  FiPlus, FiEdit2, FiEye, FiEyeOff, FiTrash2, FiExternalLink
} from 'react-icons/fi';
import { LEVELS, countLevels, matchesQuery, useCategoryAdmin } from './categoryAdmin';
import { CategoryForm, HiddenBadge, IconButton, Thumb } from './CategoryUi';

// All Categories: the whole tree in three columns. Pick a header category to
// see its main categories, then a main category to see its subcategories.

const ACCENT = {
  1: { bar: 'bg-brand-dark', dot: 'bg-brand-dark' },
  2: { bar: 'bg-violet-500', dot: 'bg-violet-500' },
  3: { bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
};

const Column = ({
  level, icon, title, items, resetKey, selectedCode, onSelect, parentHidden, canDrill,
  emptyTitle, emptyBody, onAdd, addDisabled, manageLink, productCount, busy, actions,
}) => {
  const [query, setQuery] = useState('');
  // A new parent clears the search (adjusting state during render, not in an effect).
  const [seenReset, setSeenReset] = useState(resetKey);
  if (seenReset !== resetKey) {
    setSeenReset(resetKey);
    setQuery('');
  }
  const q = query.trim().toLowerCase();
  const shown = items ? items.filter((c) => matchesQuery(c, q)) : null;

  return (
    <section className="bg-white border border-gray-100 rounded-2xl shadow-sm flex flex-col min-h-[420px] h-[calc(100vh-260px)] overflow-hidden">
      <header className="relative flex items-center gap-2 px-4 py-3.5 border-b border-gray-100">
        {items && level > 1 && <span className={`absolute left-0 inset-y-0 w-1 ${ACCENT[level].bar}`} />}
        <span className="text-gray-600">{icon}</span>
        <h2 className="flex-1 text-[13px] font-bold text-brand-dark">{title}</h2>
        <span className="min-w-[24px] text-center text-[10px] font-bold text-gray-600 bg-gray-100 rounded-md px-1.5 py-0.5">{items ? items.length : 0}</span>
        <Link to={manageLink} title={`Manage ${LEVELS[level].plural.toLowerCase()}`} className="p-1.5 rounded-md text-gray-400 hover:text-brand-dark hover:bg-gray-100">
          <FiExternalLink size={13} />
        </Link>
        <button
          type="button"
          onClick={onAdd}
          disabled={addDisabled}
          title={`Add ${LEVELS[level].label.toLowerCase()}`}
          className="p-1.5 rounded-md text-white bg-brand-dark hover:bg-black disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <FiPlus size={13} />
        </button>
      </header>

      {items === null ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 text-gray-400 px-6">
          <FiArrowRight size={30} className="text-gray-300" />
          <p className="text-[13px] leading-relaxed">{emptyTitle}<br />{emptyBody}</p>
        </div>
      ) : (
        <>
          <div className="p-2 border-b border-gray-50">
            <label className="relative block">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search category"
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-gray-50 text-[13px] outline-none focus:bg-white focus:ring-1 focus:ring-gray-200"
              />
            </label>
          </div>
          <ul className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {shown.map((cat) => {
              const selected = cat.code === selectedCode;
              const kids = (cat.children || []).length;
              const hidden = !cat.isVisible || parentHidden;
              const index = items.indexOf(cat);
              return (
                <li key={cat.code}>
                  <div
                    role={canDrill ? 'button' : undefined}
                    tabIndex={canDrill ? 0 : undefined}
                    onClick={canDrill ? () => onSelect(cat.code) : undefined}
                    onKeyDown={canDrill ? (e) => { if (e.key === 'Enter') onSelect(cat.code); } : undefined}
                    className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 ${canDrill ? 'cursor-pointer' : ''} ${selected ? 'bg-violet-50' : 'hover:bg-gray-50'}`}
                  >
                    {selected && <span className={`absolute left-0 inset-y-2 w-1 rounded-r ${ACCENT[level].bar}`} />}
                    <Thumb src={cat.image} />
                    <div className="min-w-0 flex-1">
                      <p className={`text-[13.5px] font-semibold truncate ${hidden ? 'text-gray-400' : 'text-brand-dark'}`}>{cat.name}</p>
                      <p className="text-[10px] tracking-wider text-gray-400 uppercase truncate">
                        {cat.slug}
                        <span className="normal-case tracking-normal"> · {productCount(cat.code)} product{productCount(cat.code) === 1 ? '' : 's'}</span>
                      </p>
                    </div>
                    {!cat.isVisible && <HiddenBadge />}
                    <div className="hidden group-hover:flex group-focus-within:flex items-center bg-white/90 rounded-lg">
                      {!q && <IconButton title="Move up" onClick={() => actions.reorder(items, index, -1)} disabled={index === 0 || Boolean(busy)}><FiChevronRight size={13} className="-rotate-90" /></IconButton>}
                      {!q && <IconButton title="Move down" onClick={() => actions.reorder(items, index, 1)} disabled={index === items.length - 1 || Boolean(busy)}><FiChevronRight size={13} className="rotate-90" /></IconButton>}
                      <IconButton title={cat.isVisible ? 'Hide from customers' : 'Show to customers'} tone={cat.isVisible ? 'default' : 'ok'} onClick={() => actions.toggleVisible(cat)} disabled={Boolean(busy)}>
                        {cat.isVisible ? <FiEyeOff size={13} /> : <FiEye size={13} />}
                      </IconButton>
                      <IconButton title="Edit" onClick={() => actions.edit(level, cat)}><FiEdit2 size={13} /></IconButton>
                      <IconButton title="Delete" tone="danger" onClick={() => actions.remove(cat)} disabled={Boolean(busy)}><FiTrash2 size={13} /></IconButton>
                    </div>
                    {canDrill && (
                      <span className="flex items-center gap-1 text-[10px] text-gray-400 group-hover:hidden">
                        {kids > 0 && kids}
                        <FiChevronRight size={14} />
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
            {shown.length === 0 && (
              <li className="px-3 py-8 text-center text-[12px] text-gray-400">
                {q ? 'Nothing matches your search.' : `No ${LEVELS[level].plural.toLowerCase()} here yet.`}
              </li>
            )}
          </ul>
        </>
      )}
    </section>
  );
};

const CategoryExplorer = () => {
  const { categories, busy, refresh, toggleVisible, remove, reorder, productCount } = useCategoryAdmin();
  const [headerCode, setHeaderCode] = useState(null);
  const [mainCode, setMainCode] = useState(null);
  const [formState, setFormState] = useState(null); // { level, category?, parentCode? }

  const header = categories.find((h) => h.code === headerCode) || null;
  const main = header ? (header.children || []).find((m) => m.code === mainCode) || null : null;
  const totals = countLevels(categories);

  const actions = {
    toggleVisible,
    remove,
    reorder,
    edit: (level, category) => setFormState({ level, category }),
  };

  const selectHeader = (code) => { setHeaderCode(code); setMainCode(null); };

  const saved = async () => {
    setFormState(null);
    await refresh();
  };

  return (
    <div className="w-full space-y-4">
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-[20px] font-extrabold text-brand-dark">
            <FiLayers size={22} /> Category Hierarchy Explorer
          </h1>
          <p className="text-[13px] text-gray-500 mt-0.5">Visual overview of your catalog structure ({totals.total} items)</p>
        </div>
        <div className="flex items-center gap-4 bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-[13px] text-gray-600">
          <span>Headers: <b className="text-brand-dark">{totals.header}</b></span>
          <span className="w-px h-4 bg-gray-200" />
          <span className="flex items-center gap-1.5"><span className={`w-2 h-2 rounded-full ${ACCENT[2].dot}`} />Main: <b className="text-brand-dark">{totals.main}</b></span>
          <span className="w-px h-4 bg-gray-200" />
          <span className="flex items-center gap-1.5"><span className={`w-2 h-2 rounded-full ${ACCENT[3].dot}`} />Subcategories: <b className="text-brand-dark">{totals.sub}</b></span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Column
          key="header"
          level={1}
          icon={<FiGrid size={15} />}
          title="Header Categories"
          items={categories}
          selectedCode={headerCode}
          onSelect={selectHeader}
          parentHidden={false}
          canDrill
          onAdd={() => setFormState({ level: 1 })}
          manageLink={LEVELS[1].path}
          productCount={productCount}
          busy={busy}
          actions={actions}
        />
        <Column
          key="main"
          resetKey={header?.code || ''}
          level={2}
          icon={<FiFolder size={15} />}
          title={header ? `Main Categories · ${header.name}` : 'Main Categories'}
          items={header ? header.children || [] : null}
          selectedCode={mainCode}
          onSelect={setMainCode}
          parentHidden={header ? !header.isVisible : false}
          canDrill
          emptyTitle="Select a Header Category"
          emptyBody="to view its contents"
          onAdd={() => setFormState({ level: 2, parentCode: header?.code })}
          addDisabled={!header}
          manageLink={header ? `${LEVELS[2].path}?header=${header.code}` : LEVELS[2].path}
          productCount={productCount}
          busy={busy}
          actions={actions}
        />
        <Column
          key="sub"
          resetKey={main?.code || ''}
          level={3}
          icon={<FiTag size={15} />}
          title={main ? `Subcategories · ${main.name}` : 'Subcategories'}
          items={main ? main.children || [] : null}
          parentHidden={main ? !main.isVisible || !header.isVisible : false}
          canDrill={false}
          emptyTitle="Select a Main Category"
          emptyBody="to view its subcategories"
          onAdd={() => setFormState({ level: 3, parentCode: main?.code })}
          addDisabled={!main}
          manageLink={main ? `${LEVELS[3].path}?header=${header.code}&main=${main.code}` : LEVELS[3].path}
          productCount={productCount}
          busy={busy}
          actions={actions}
        />
      </div>

      {formState && (
        <CategoryForm
          key={formState.category?.code || `new-${formState.level}`}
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

export default CategoryExplorer;
