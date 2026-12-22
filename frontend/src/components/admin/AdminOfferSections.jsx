import React, { useEffect, useMemo, useState } from 'react';
import {
  FiPlus, FiEdit2, FiTrash2, FiX, FiArrowUp, FiArrowDown, FiEye, FiEyeOff, FiSearch,
  FiClock, FiCheck, FiHome, FiTag, FiCalendar, FiLayers
} from 'react-icons/fi';
import { motion } from 'framer-motion';
import { useShop } from '../../context/ShopContext';
import api from '../../utils/api';

// Admin → Marketing Tools → Offer Sections: named, hand-picked product rows
// shown on the Home page or the Offers page (e.g. "Deals of the Day").

const PLACEMENTS = [
  { value: 'home', label: 'Home page', icon: FiHome },
  { value: 'offers', label: 'Offers page', icon: FiTag },
  { value: 'both', label: 'Both', icon: FiLayers },
];

const EMPTY = { title: '', placement: 'home', isActive: true, showTimer: false, startsAt: '', endsAt: '', products: [] };

const errorText = (err, fallback) => err.response?.data?.message || err.message || fallback;

// <input type="datetime-local"> works in local time without a zone.
const toLocalInput = (value) => {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocalInput = (value) => (value ? new Date(value).toISOString() : null);
const formatDate = (value) => new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const statusOf = (s) => {
  const now = Date.now();
  if (!s.isActive) return { label: 'Off', cls: 'bg-gray-100 text-gray-500' };
  if (s.startsAt && new Date(s.startsAt).getTime() > now) return { label: 'Scheduled', cls: 'bg-amber-50 text-amber-700' };
  if (s.endsAt && new Date(s.endsAt).getTime() < now) return { label: 'Ended', cls: 'bg-gray-100 text-gray-500' };
  return { label: 'Live', cls: 'bg-green-50 text-green-700' };
};

const IconButton = ({ title, onClick, disabled, tone = 'default', children }) => {
  const tones = { default: 'text-gray-500 hover:text-brand-dark hover:bg-gray-100', danger: 'text-red-500 hover:bg-red-50', ok: 'text-green-600 hover:bg-green-50' };
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} disabled={disabled}
      className={`p-1.5 rounded-md transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${tones[tone]}`}>
      {children}
    </button>
  );
};

const Thumb = ({ product, size = 'w-10 h-10' }) => (
  <span className={`${size} shrink-0 rounded-lg bg-gray-50 border border-gray-100 overflow-hidden flex items-center justify-center`}>
    {product?.image ? <img src={product.image} alt="" className="w-full h-full object-contain" /> : null}
  </span>
);

const Toggle = ({ checked, onChange, label, hint }) => (
  <label className="flex items-start gap-3 cursor-pointer select-none">
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={`mt-0.5 relative w-10 h-6 shrink-0 rounded-full transition-colors ${checked ? 'bg-brand-dark' : 'bg-gray-300'}`}>
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-4' : ''}`} />
    </button>
    <span>
      <span className="block text-[13px] font-bold text-gray-800">{label}</span>
      {hint && <span className="block text-[11px] text-gray-500">{hint}</span>}
    </span>
  </label>
);

/* ------------------------------------------------------------------ */
/* Product picker                                                      */
/* ------------------------------------------------------------------ */

const ProductPicker = ({ products, categories, already, onAdd, onClose }) => {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('');
  const [picked, setPicked] = useState(() => new Set());

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (cat && p.categoryCode !== cat) return false;
      if (!q) return true;
      return [p.name, p.brand, p.category, p.subCategory, p.childCategory].some((v) => (v || '').toLowerCase().includes(q));
    });
  }, [products, query, cat]);

  const toggle = (id) => setPicked((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <div className="fixed inset-0 z-[1100] bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="p-4 border-b border-gray-100 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-brand-dark">Add products</h3>
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-gray-50 hover:bg-gray-100" aria-label="Close"><FiX size={14} /></button>
          </div>
          <div className="flex gap-2">
            <label className="relative flex-1">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
              <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, brand or category"
                className="w-full pl-8 pr-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:border-brand-dark" />
            </label>
            <select value={cat} onChange={(e) => setCat(e.target.value)} className="border border-gray-200 rounded-lg px-2 py-2 text-sm bg-white outline-none focus:border-brand-dark max-w-[45%]">
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </div>
        </div>

        <ul className="flex-1 overflow-y-auto divide-y divide-gray-50">
          {list.map((p) => {
            const inSection = already.has(String(p._id));
            const on = picked.has(String(p._id));
            const hidden = p.status !== 'active' || p.isVisible === false;
            return (
              <li key={p._id}>
                <button type="button" disabled={inSection} onClick={() => toggle(String(p._id))}
                  className={`w-full flex items-center gap-3 px-4 py-2 text-left ${inSection ? 'opacity-50 cursor-default' : 'hover:bg-gray-50'}`}>
                  <span className={`w-5 h-5 shrink-0 rounded border-2 flex items-center justify-center ${on || inSection ? 'bg-brand-dark border-brand-dark text-white' : 'border-gray-300'}`}>
                    {(on || inSection) && <FiCheck size={12} strokeWidth={3} />}
                  </span>
                  <Thumb product={p} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13px] font-semibold text-gray-800 truncate">{p.name}</span>
                    <span className="block text-[11px] text-gray-500 truncate">{p.brand ? `${p.brand} · ` : ''}{p.category}{p.subCategory ? ` › ${p.subCategory}` : ''}{p.childCategory ? ` › ${p.childCategory}` : ''}</span>
                  </span>
                  <span className="text-right shrink-0">
                    <span className="block text-[13px] font-bold text-gray-800">₹{Number(p.price).toLocaleString('en-IN')}</span>
                    {inSection ? <span className="text-[10px] text-gray-500">Already added</span>
                      : hidden ? <span className="text-[10px] text-amber-600">Hidden in shop</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
          {list.length === 0 && <li className="px-4 py-10 text-center text-sm text-gray-500">No products match.</li>}
        </ul>

        <div className="p-3 border-t border-gray-100 flex items-center justify-between gap-3">
          <span className="text-[12px] text-gray-500">{picked.size} selected</span>
          <button type="button" disabled={!picked.size} onClick={() => onAdd([...picked])}
            className="bg-brand-dark text-white px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-black disabled:opacity-40">
            Add {picked.size || ''} product{picked.size === 1 ? '' : 's'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Section editor                                                      */
/* ------------------------------------------------------------------ */

const SectionEditor = ({ initial, products, categories, onClose, onSaved }) => {
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    ...initial,
    startsAt: toLocalInput(initial?.startsAt),
    endsAt: toLocalInput(initial?.endsAt),
    products: (initial?.products || []).map(String),
  }));
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const byId = useMemo(() => new Map(products.map((p) => [String(p._id), p])), [products]);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const move = (i, delta) => {
    const list = [...form.products];
    const [item] = list.splice(i, 1);
    list.splice(i + delta, 0, item);
    set({ products: list });
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const body = {
        title: form.title.trim(),
        placement: form.placement,
        isActive: form.isActive,
        showTimer: form.showTimer,
        startsAt: fromLocalInput(form.startsAt),
        endsAt: fromLocalInput(form.endsAt),
        products: form.products,
      };
      if (initial?._id) await api.patch(`/offer-sections/${initial._id}`, body);
      else await api.post('/offer-sections', body);
      onSaved();
    } catch (err) {
      alert(errorText(err, 'Could not save the section.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <motion.form initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} onSubmit={save} onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-100">
          <h2 className="text-base font-black text-brand-dark">{initial?._id ? 'Edit offer section' : 'New offer section'}</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-gray-50 hover:bg-gray-100" aria-label="Close"><FiX size={14} /></button>
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 grid md:grid-cols-[300px_minmax(0,1fr)] gap-5 min-w-0">
          {/* Settings */}
          <div className="space-y-4">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-gray-600">Title (shown to customers)</span>
              <input autoFocus value={form.title} onChange={(e) => set({ title: e.target.value })} maxLength={60} required
                placeholder="e.g. Deals of the Day" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-dark" />
            </label>

            <div className="space-y-1">
              <span className="text-[11px] font-bold text-gray-600">Show on</span>
              <div className="grid grid-cols-3 gap-2">
                {PLACEMENTS.map(({ value, label, icon }) => {
                  const Icon = icon;
                  return (
                  <button key={value} type="button" onClick={() => set({ placement: value })}
                    className={`flex items-center justify-center gap-2 py-2 rounded-lg border text-[12px] font-bold ${form.placement === value ? 'border-brand-dark bg-brand-dark text-white' : 'border-gray-200 text-gray-600 hover:border-gray-300'}`}>
                    <Icon size={13} /> {label}
                  </button>
                  );
                })}
              </div>
            </div>

            <Toggle checked={form.isActive} onChange={(v) => set({ isActive: v })} label="Show to customers" hint="Turn off to hide the section without deleting it." />
            <Toggle checked={form.showTimer} onChange={(v) => set({ showTimer: v })} label="Countdown timer" hint="Counts down to midnight, next to the title (Home page)." />

            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-gray-600"><FiCalendar size={12} /> Dates <span className="font-normal text-gray-400">(optional)</span></span>
              {[['startsAt', 'Starts'], ['endsAt', 'Ends']].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2">
                  <span className="w-12 text-[11px] text-gray-500">{label}</span>
                  <input type="datetime-local" value={form[key]} onChange={(e) => set({ [key]: e.target.value })}
                    className="flex-1 border border-gray-200 rounded-lg px-2 py-1.5 text-[12px] outline-none focus:border-brand-dark" />
                  {form[key] && <button type="button" onClick={() => set({ [key]: '' })} className="text-gray-400 hover:text-red-500" aria-label={`Clear ${label}`}><FiX size={13} /></button>}
                </label>
              ))}
              <p className="text-[11px] text-gray-400">Leave empty to show it all the time.</p>
            </div>
          </div>

          {/* Products */}
          <div className="min-w-0 flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-gray-600">Products ({form.products.length}) <span className="font-normal text-gray-400">in display order</span></span>
              <button type="button" onClick={() => setPicking(true)} className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white bg-brand-dark px-3 py-1.5 rounded-lg hover:bg-black">
                <FiPlus size={12} /> Add products
              </button>
            </div>
            <ul className="flex-1 border border-gray-100 rounded-xl divide-y divide-gray-50 overflow-y-auto min-h-[200px] max-h-[52vh]">
              {form.products.map((id, i) => {
                const p = byId.get(id);
                return (
                  <li key={id} className="flex items-center gap-3 px-3 py-2">
                    <span className="w-5 text-[11px] text-gray-400 text-right">{i + 1}</span>
                    <Thumb product={p} />
                    <span className="flex-1 min-w-0">
                      <span className="block text-[13px] font-semibold text-gray-800 truncate">{p ? p.name : 'Deleted product'}</span>
                      {p && <span className="block text-[11px] text-gray-500 truncate">₹{Number(p.price).toLocaleString('en-IN')}{p.oldPrice > p.price ? ` · MRP ₹${Number(p.oldPrice).toLocaleString('en-IN')}` : ''}</span>}
                    </span>
                    <IconButton title="Move up" onClick={() => move(i, -1)} disabled={i === 0}><FiArrowUp size={13} /></IconButton>
                    <IconButton title="Move down" onClick={() => move(i, 1)} disabled={i === form.products.length - 1}><FiArrowDown size={13} /></IconButton>
                    <IconButton title="Remove" tone="danger" onClick={() => set({ products: form.products.filter((x) => x !== id) })}><FiX size={14} /></IconButton>
                  </li>
                );
              })}
              {form.products.length === 0 && (
                <li className="px-4 py-12 text-center text-[13px] text-gray-500">
                  No products yet. Use <b>Add products</b> to pick them.<br />
                  <span className="text-[11px] text-gray-400">A section with no products is not shown to customers.</span>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="p-3 border-t border-gray-100 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-100">Cancel</button>
          <button type="submit" disabled={saving} className="bg-brand-dark text-white px-5 py-2 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-black disabled:opacity-50">
            {saving ? 'Saving…' : 'Save section'}
          </button>
        </div>

        {picking && (
          <ProductPicker
            products={products}
            categories={categories}
            already={new Set(form.products)}
            onClose={() => setPicking(false)}
            onAdd={(ids) => { set({ products: [...form.products, ...ids] }); setPicking(false); }}
          />
        )}
      </motion.form>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const AdminOfferSections = () => {
  const { products, categories } = useShop();
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null); // section, or {} for a new one

  const byId = useMemo(() => new Map(products.map((p) => [String(p._id), p])), [products]);

  const load = async () => {
    try {
      const res = await api.get('/offer-sections/all');
      setSections(res.data?.data?.sections || []);
    } catch (err) {
      alert(errorText(err, 'Could not load offer sections.'));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const run = async (fn, fallback) => {
    setBusy(true);
    try { await fn(); await load(); } catch (err) { alert(errorText(err, fallback)); } finally { setBusy(false); }
  };

  const move = (i, delta) => {
    const ids = sections.map((s) => s._id);
    const [item] = ids.splice(i, 1);
    ids.splice(i + delta, 0, item);
    run(() => api.patch('/offer-sections/reorder', { ids }), 'Could not change the order.');
  };

  const remove = (s) => {
    if (!window.confirm(`Delete the section "${s.title}"? Its products are not deleted.`)) return;
    run(() => api.delete(`/offer-sections/${s._id}`), 'Could not delete the section.');
  };

  return (
    <div className="w-full space-y-4 min-h-screen">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <h1 className="text-xl font-serif font-black text-brand-dark uppercase tracking-widest leading-none mb-1">Offer Sections</h1>
          <p className="text-[12px] text-gray-500">Hand-pick products for rows on the Home page (like “Deals of the Day”) and on the Offers page.</p>
        </div>
        <button onClick={() => setEditing({})} className="bg-brand-dark text-white px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 hover:bg-black">
          <FiPlus /> New section
        </button>
      </div>

      {loading ? (
        <div className="space-y-2">{[1, 2].map((i) => <div key={i} className="h-24 bg-white rounded-xl border border-gray-100 animate-pulse" />)}</div>
      ) : sections.length === 0 ? (
        <div className="bg-white border border-gray-100 rounded-2xl p-10 text-center">
          <p className="text-sm font-bold text-gray-700">No offer sections yet</p>
          <p className="text-[12px] text-gray-500 mt-1">Create one, give it a title and add products. It appears on the store straight away.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {sections.map((s, i) => {
            const status = statusOf(s);
            const place = s.placement === 'both' ? { label: 'Home + Offers page', icon: FiLayers } : (PLACEMENTS.find((p) => p.value === s.placement) || PLACEMENTS[0]);
            const items = (s.products || []).map((id) => byId.get(String(id))).filter(Boolean);
            return (
              <li key={s._id} className="bg-white border border-gray-100 rounded-xl shadow-sm p-3 flex flex-wrap md:flex-nowrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-brand-dark truncate">{s.title}</p>
                    <span className={`text-[10px] font-bold uppercase tracking-wider rounded px-1.5 py-0.5 ${status.cls}`}>{status.label}</span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-gray-600 bg-gray-100 rounded px-1.5 py-0.5"><place.icon size={10} /> {place.label}</span>
                    {s.showTimer && <span className="inline-flex items-center gap-1 text-[10px] font-bold text-orange-700 bg-orange-50 rounded px-1.5 py-0.5"><FiClock size={10} /> Timer</span>}
                  </div>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    {items.length} product{items.length === 1 ? '' : 's'}
                    {s.startsAt ? ` · from ${formatDate(s.startsAt)}` : ''}
                    {s.endsAt ? ` · until ${formatDate(s.endsAt)}` : ''}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5">
                    {items.slice(0, 8).map((p) => <Thumb key={p._id} product={p} size="w-9 h-9" />)}
                    {items.length > 8 && <span className="text-[11px] text-gray-500">+{items.length - 8}</span>}
                    {items.length === 0 && <span className="text-[11px] text-amber-600">Add products to show this section.</span>}
                  </div>
                </div>
                <div className="flex items-center">
                  <IconButton title="Move up" onClick={() => move(i, -1)} disabled={i === 0 || busy}><FiArrowUp size={14} /></IconButton>
                  <IconButton title="Move down" onClick={() => move(i, 1)} disabled={i === sections.length - 1 || busy}><FiArrowDown size={14} /></IconButton>
                  <IconButton title={s.isActive ? 'Hide from customers' : 'Show to customers'} tone={s.isActive ? 'default' : 'ok'} disabled={busy}
                    onClick={() => run(() => api.patch(`/offer-sections/${s._id}`, { isActive: !s.isActive }), 'Could not change the section.')}>
                    {s.isActive ? <FiEyeOff size={14} /> : <FiEye size={14} />}
                  </IconButton>
                  <IconButton title="Edit" onClick={() => setEditing(s)}><FiEdit2 size={14} /></IconButton>
                  <IconButton title="Delete" tone="danger" onClick={() => remove(s)} disabled={busy}><FiTrash2 size={14} /></IconButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <SectionEditor
          key={editing._id || 'new'}
          initial={editing}
          products={products}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await load(); }}
        />
      )}
    </div>
  );
};

export default AdminOfferSections;
