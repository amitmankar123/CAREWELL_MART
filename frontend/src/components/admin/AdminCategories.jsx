import React, { useMemo, useState } from 'react';
import {
  FiPlus, FiEdit2, FiTrash2, FiX, FiImage, FiUploadCloud, FiChevronDown, FiChevronRight,
  FiArrowUp, FiArrowDown, FiEye, FiEyeOff, FiSearch, FiLayers
} from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import { useShop } from '../../context/ShopContext';
import api from '../../utils/api';
import { uploadToCloudinary } from '../../utils/cloudinary';

// Category tree from the Category Master: main categories (CAT001…) each with
// their subcategories (SUB001…). Codes are given by the server and never change.

const errorText = (err, fallback) => err.response?.data?.message || err.message || fallback;

const IconButton = ({ title, onClick, disabled, tone = 'default', children }) => {
  const tones = {
    default: 'text-gray-500 hover:text-brand-dark hover:bg-gray-100',
    danger: 'text-red-500 hover:bg-red-50',
    ok: 'text-green-600 hover:bg-green-50',
  };
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      disabled={disabled}
      className={`p-1.5 rounded-md transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${tones[tone]}`}
    >
      {children}
    </button>
  );
};

const CodeBadge = ({ code }) => (
  <span className="shrink-0 font-mono text-[10px] font-bold text-brand-dark bg-gray-100 border border-gray-200 rounded px-1.5 py-0.5">{code}</span>
);

const HiddenBadge = ({ reason }) => (
  <span className="shrink-0 text-[9px] font-black uppercase tracking-widest text-white bg-gray-800 rounded px-1.5 py-0.5" title={reason}>Hidden</span>
);

/* ------------------------------------------------------------------ */
/* Add / edit form                                                     */
/* ------------------------------------------------------------------ */

const CategoryForm = ({ mode, category, parent, onClose, onSaved }) => {
  const isMain = mode === 'main';
  const [form, setForm] = useState({
    name: category?.name || '',
    image: category?.image || '',
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadToCloudinary(file);
      setForm((f) => ({ ...f, image: url }));
    } catch (err) {
      alert('Upload failed: ' + err.message);
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const body = { name: form.name.trim(), image: form.image };
      if (category) await api.patch(`/categories/${category._id}`, body);
      else await api.post('/categories', isMain ? body : { ...body, parentCode: parent.code });
      onSaved();
    } catch (err) {
      alert(errorText(err, 'Could not save the category.'));
    } finally {
      setSaving(false);
    }
  };

  const title = category
    ? `Edit ${isMain ? 'main category' : 'subcategory'}`
    : isMain ? 'New main category' : 'New subcategory';

  return (
    <div className="fixed inset-0 z-[1000] bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <motion.form
        initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-brand-dark">{title}</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">
              {category ? <>Code <span className="font-mono font-bold">{category.code}</span> stays the same.</> : 'The code is given automatically.'}
              {parent && <> Under <span className="font-semibold">{parent.code} · {parent.name}</span>.</>}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-gray-50 hover:bg-gray-100" aria-label="Close"><FiX size={14} /></button>
        </div>

        <label className="block space-y-1">
          <span className="text-[11px] font-bold text-gray-600">Name</span>
          <input
            autoFocus
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={isMain ? 'e.g. Medical Equipment' : 'e.g. Nebulizers'}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-dark"
            required
          />
        </label>

        <div className="space-y-1">
          <span className="text-[11px] font-bold text-gray-600">Picture <span className="font-normal text-gray-400">(optional)</span></span>
          <label className="relative h-28 border border-dashed border-gray-300 rounded-xl flex items-center justify-center cursor-pointer hover:bg-gray-50 overflow-hidden">
            {uploading ? (
              <span className="flex flex-col items-center gap-1 text-brand-pink text-[11px] font-bold"><FiUploadCloud className="animate-bounce" size={20} />Uploading…</span>
            ) : form.image ? (
              <img src={form.image} alt="" className="w-full h-full object-contain p-2" />
            ) : (
              <span className="flex flex-col items-center gap-1 text-gray-400 text-[11px]"><FiImage size={20} />Choose a picture</span>
            )}
            <input type="file" accept="image/*" className="hidden" onChange={handleFile} />
          </label>
          {form.image && (
            <button type="button" onClick={() => setForm({ ...form, image: '' })} className="text-[11px] text-red-500 hover:underline">Remove picture</button>
          )}
        </div>

        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full bg-brand-dark text-white py-2.5 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-black disabled:opacity-50"
        >
          {saving ? 'Saving…' : category ? 'Save changes' : 'Create'}
        </button>
      </motion.form>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const AdminCategories = () => {
  const { categories, products, fetchData } = useShop();
  const [open, setOpen] = useState(() => new Set());
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(null);
  const [formState, setFormState] = useState(null); // { mode, category?, parent? }

  const counts = useMemo(() => {
    const byCode = {};
    products.forEach((p) => {
      if (p.categoryCode) byCode[p.categoryCode] = (byCode[p.categoryCode] || 0) + 1;
      if (p.subCategoryCode) byCode[p.subCategoryCode] = (byCode[p.subCategoryCode] || 0) + 1;
    });
    return byCode;
  }, [products]);

  const subTotal = categories.reduce((n, c) => n + (c.children?.length || 0), 0);

  // Search keeps a main category when it or any of its subcategories match.
  const q = query.trim().toLowerCase();
  const hit = (c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
  const shown = q
    ? categories
      .map((c) => ({ ...c, children: hit(c) ? c.children : (c.children || []).filter(hit) }))
      .filter((c) => hit(c) || c.children.length)
    : categories;

  const toggleOpen = (code) => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(code)) next.delete(code); else next.add(code);
    return next;
  });

  const run = async (key, fn, fallback) => {
    setBusy(key);
    try {
      await fn();
      await fetchData();
    } catch (err) {
      alert(errorText(err, fallback));
    } finally {
      setBusy(null);
    }
  };

  const move = (siblings, index, delta) => {
    const codes = siblings.map((s) => s.code);
    const [item] = codes.splice(index, 1);
    codes.splice(index + delta, 0, item);
    run(`move-${item}`, () => api.patch('/categories/reorder', { codes }), 'Could not change the order.');
  };

  const toggleVisible = (cat) => run(
    `vis-${cat.code}`,
    () => api.patch(`/categories/${cat._id}/visibility`, { isVisible: !cat.isVisible }),
    'Could not change visibility.'
  );

  const remove = (cat) => {
    if (!window.confirm(`Delete ${cat.code} · ${cat.name}? This cannot be undone.`)) return;
    run(`del-${cat.code}`, () => api.delete(`/categories/${cat._id}`), 'Could not delete the category.');
  };

  const saved = async () => {
    setFormState(null);
    await fetchData();
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4 min-h-screen">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <h1 className="text-xl font-serif font-black text-brand-dark uppercase tracking-widest leading-none mb-1">Store Categories</h1>
          <p className="text-[11px] text-gray-500">
            {categories.length} main categories · {subTotal} subcategories. Every product sits in one main category and one subcategory.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name or code"
              className="pl-8 pr-3 py-2 w-56 border border-gray-200 rounded-lg text-xs outline-none focus:border-brand-dark bg-white"
            />
          </label>
          <button
            onClick={() => setFormState({ mode: 'main' })}
            className="bg-brand-dark text-white px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 hover:bg-black"
          >
            <FiPlus /> Main category
          </button>
        </div>
      </div>

      {shown.length === 0 && (
        <div className="bg-white border border-gray-100 rounded-2xl p-10 text-center text-sm text-gray-500">
          {q ? 'No category matches your search.' : 'No categories yet.'}
        </div>
      )}

      <ul className="space-y-2">
        {shown.map((cat, i) => {
          const expanded = open.has(cat.code) || Boolean(q);
          const subs = cat.children || [];
          return (
            <li key={cat.code} className={`bg-white border rounded-xl shadow-sm overflow-hidden ${cat.isVisible ? 'border-gray-100' : 'border-gray-300 bg-gray-50'}`}>
              <div
                className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-gray-50"
                onClick={() => toggleOpen(cat.code)}
              >
                <span className="text-gray-400">{expanded ? <FiChevronDown size={16} /> : <FiChevronRight size={16} />}</span>
                <span className="w-10 h-10 shrink-0 rounded-lg bg-gray-50 border border-gray-100 overflow-hidden flex items-center justify-center">
                  {cat.image ? <img src={cat.image} alt="" className="w-full h-full object-contain" /> : <FiLayers className="text-gray-300" />}
                </span>
                <CodeBadge code={cat.code} />
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-bold truncate ${cat.isVisible ? 'text-brand-dark' : 'text-gray-500'}`}>{cat.name}</p>
                  <p className="text-[11px] text-gray-500">
                    {subs.length} subcategor{subs.length === 1 ? 'y' : 'ies'} · {counts[cat.code] || 0} product{counts[cat.code] === 1 ? '' : 's'}
                  </p>
                </div>
                {!cat.isVisible && <HiddenBadge reason="Hidden from customers, with all its products" />}
                <div className="flex items-center">
                  {!q && <IconButton title="Move up" onClick={() => move(categories, i, -1)} disabled={i === 0 || Boolean(busy)}><FiArrowUp size={14} /></IconButton>}
                  {!q && <IconButton title="Move down" onClick={() => move(categories, i, 1)} disabled={i === categories.length - 1 || Boolean(busy)}><FiArrowDown size={14} /></IconButton>}
                  <IconButton title={cat.isVisible ? 'Hide from customers' : 'Show to customers'} tone={cat.isVisible ? 'default' : 'ok'} onClick={() => toggleVisible(cat)} disabled={Boolean(busy)}>
                    {cat.isVisible ? <FiEyeOff size={14} /> : <FiEye size={14} />}
                  </IconButton>
                  <IconButton title="Edit" onClick={() => setFormState({ mode: 'main', category: cat })}><FiEdit2 size={14} /></IconButton>
                  <IconButton title="Delete" tone="danger" onClick={() => remove(cat)} disabled={Boolean(busy)}><FiTrash2 size={14} /></IconButton>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {expanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                    className="border-t border-gray-100 bg-gray-50/60"
                  >
                    <ul className="divide-y divide-gray-100">
                      {subs.map((sub, j) => {
                        const hidden = !sub.isVisible || !cat.isVisible;
                        return (
                          <li key={sub.code} className="flex items-center gap-3 pl-12 pr-3 py-2">
                            <CodeBadge code={sub.code} />
                            <span className={`flex-1 min-w-0 truncate text-[13px] ${hidden ? 'text-gray-400' : 'text-gray-800'}`}>{sub.name}</span>
                            <span className="text-[11px] text-gray-500 w-20 text-right">{counts[sub.code] || 0} product{counts[sub.code] === 1 ? '' : 's'}</span>
                            {!sub.isVisible && <HiddenBadge reason="Hidden from customers, with its products" />}
                            {sub.isVisible && !cat.isVisible && <span className="text-[10px] text-gray-400" title="Shown again when the main category is shown">via parent</span>}
                            <div className="flex items-center">
                              {!q && <IconButton title="Move up" onClick={() => move(subs, j, -1)} disabled={j === 0 || Boolean(busy)}><FiArrowUp size={13} /></IconButton>}
                              {!q && <IconButton title="Move down" onClick={() => move(subs, j, 1)} disabled={j === subs.length - 1 || Boolean(busy)}><FiArrowDown size={13} /></IconButton>}
                              <IconButton title={sub.isVisible ? 'Hide from customers' : 'Show to customers'} tone={sub.isVisible ? 'default' : 'ok'} onClick={() => toggleVisible(sub)} disabled={Boolean(busy)}>
                                {sub.isVisible ? <FiEyeOff size={13} /> : <FiEye size={13} />}
                              </IconButton>
                              <IconButton title="Edit" onClick={() => setFormState({ mode: 'sub', category: sub, parent: cat })}><FiEdit2 size={13} /></IconButton>
                              <IconButton title="Delete" tone="danger" onClick={() => remove(sub)} disabled={Boolean(busy)}><FiTrash2 size={13} /></IconButton>
                            </div>
                          </li>
                        );
                      })}
                      {subs.length === 0 && <li className="pl-12 pr-3 py-3 text-[12px] text-gray-500">No subcategories yet.</li>}
                    </ul>
                    <div className="pl-12 pr-3 py-2">
                      <button
                        type="button"
                        onClick={() => setFormState({ mode: 'sub', parent: cat })}
                        className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-dark hover:underline"
                      >
                        <FiPlus size={12} /> Add subcategory to {cat.name}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>

      {formState && (
        <CategoryForm
          key={formState.category?.code || `${formState.mode}-${formState.parent?.code || 'new'}`}
          {...formState}
          onClose={() => setFormState(null)}
          onSaved={saved}
        />
      )}
    </div>
  );
};

export default AdminCategories;
