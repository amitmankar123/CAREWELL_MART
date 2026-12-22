import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiPlus, FiX, FiImage, FiUploadCloud, FiEdit2, FiTrash2, FiEye, FiEyeOff, FiChevronLeft, FiChevronRight, FiStar,
  FiSearch, FiAlertTriangle
} from 'react-icons/fi';
import { motion } from 'framer-motion';
import api from '../../utils/api';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { useShop } from '../../context/ShopContext';
import BrandSpotlightCard from '../user/app/BrandSpotlightCard';

// Admin → Marketing Tools → Brands in Spotlight: the brand cards in a row on
// the Home page. Each card opens one product. Live cards show in this order;
// drafts are kept but hidden.

const LIMITS = { brand: 40, headline: 30, subtitle: 40 };
const EMPTY = { product: '', brand: '', image: '', headline: '', subtitle: '', showAdTag: true, isActive: true };

const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const productHidden = (p) => !p || p.isVisible === false || (p.status && p.status !== 'active');

/** Search the store's products and pick the one the card opens. */
const ProductPicker = ({ products, value, onPick }) => {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(!value);
  const chosen = products.find((p) => p._id === value) || null;
  const q = query.trim().toLowerCase();
  const matches = products
    .filter((p) => !q || [p.name, p.brand].some((v) => (v || '').toLowerCase().includes(q)))
    .slice(0, 8);

  return (
    <div className="relative space-y-1 min-w-0">
      <span className="text-[11px] font-bold text-gray-600">Product <span className="text-red-500">*</span> <span className="font-normal text-gray-400">· the card opens this product</span></span>
      {chosen && !open ? (
        <div className="flex items-center gap-3 border border-gray-200 rounded-xl p-2 min-w-0">
          <img src={chosen.image} alt="" className="w-10 h-10 rounded-lg object-contain bg-gray-50 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-brand-dark truncate">{chosen.name}</p>
            <p className="text-[11px] text-gray-500 truncate">{chosen.brand || 'No brand'} · {rupees(chosen.price)}{productHidden(chosen) && <span className="text-amber-600 font-bold"> · hidden from customers</span>}</p>
          </div>
          <button type="button" onClick={() => setOpen(true)} className="text-[11px] font-bold text-brand-dark hover:underline px-2 shrink-0">Change</button>
        </div>
      ) : (
        <div className="relative min-w-0">
          <label className="relative block border border-gray-200 rounded-xl bg-white overflow-hidden">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products by name or brand"
              className="w-full pl-9 pr-3 py-2 text-sm outline-none"
            />
          </label>
          <div className="absolute z-30 left-0 right-0 mt-1 border border-gray-200 rounded-xl bg-white shadow-xl overflow-hidden">
            <ul className="max-h-52 overflow-y-auto divide-y divide-gray-50">
              {matches.map((p) => (
                <li key={p._id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => { onPick(p); setOpen(false); setQuery(''); }}
                    className={`w-full min-w-0 flex items-center gap-3 px-3 py-2 text-left hover:bg-gray-50 ${p._id === value ? 'bg-gray-50' : ''}`}
                  >
                    <img src={p.image} alt="" className="w-8 h-8 rounded-lg object-contain bg-gray-50 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[12.5px] font-semibold text-gray-800 truncate">{p.name}</span>
                      <span className="block text-[11px] text-gray-500 truncate">{p.brand || 'No brand'} · {rupees(p.price)}{productHidden(p) && ' · hidden'}</span>
                    </span>
                  </button>
                </li>
              ))}
              {matches.length === 0 && <li className="px-3 py-4 text-center text-[12px] text-gray-400">No product matches.</li>}
            </ul>
            {chosen && <button type="button" onClick={() => setOpen(false)} className="w-full py-2 text-[11px] font-bold text-gray-500 hover:bg-gray-50 border-t border-gray-100 truncate px-3">Keep {chosen.name}</button>}
          </div>
        </div>
      )}
    </div>
  );
};

const errorText = (err, fallback) => err.response?.data?.message || err.message || fallback;

const Toggle = ({ on, onChange, label, hint }) => (
  <label className="flex items-center justify-between gap-3 cursor-pointer">
    <span>
      <span className="block text-[12px] font-bold text-gray-700">{label}</span>
      {hint && <span className="block text-[11px] text-gray-500">{hint}</span>}
    </span>
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={`relative w-10 h-6 shrink-0 rounded-full transition-colors ${on ? 'bg-brand-dark' : 'bg-gray-300'}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-4' : ''}`} />
    </button>
  </label>
);

const TextField = ({ label, value, onChange, max, placeholder, hint, list, required }) => (
  <label className="block space-y-1">
    <span className="flex justify-between text-[11px] font-bold text-gray-600">
      <span>{label}{required && <span className="text-red-500"> *</span>}</span>
      {max && <span className={`font-normal tabular-nums ${value.length > max ? 'text-red-500' : 'text-gray-400'}`}>{value.length}/{max}</span>}
    </span>
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      list={list}
      required={required}
      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-dark"
    />
    {hint && <span className="block text-[11px] text-gray-400">{hint}</span>}
  </label>
);

const CardForm = ({ card, products, brands, onClose, onSaved }) => {
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    ...(card || {}),
    product: card?.product && typeof card.product === 'object' ? card.product._id : card?.product || '',
  }));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const pickImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      set({ image: await uploadToCloudinary(file, { compress: true, folder: 'brands' }) });
    } catch (err) {
      alert('Upload failed: ' + errorText(err, 'please try again'));
    } finally {
      setUploading(false);
    }
  };

  // Picking a product fills the brand, the photo (unless a custom picture was
  // uploaded) and, when empty, the headline with its price.
  const pickProduct = (p) => setForm((f) => {
    const previous = products.find((x) => x._id === f.product);
    const usingProductPhoto = !f.image || (previous && f.image === previous.image);
    return {
      ...f,
      product: p._id,
      brand: p.brand || f.brand,
      image: usingProductPhoto ? p.image || f.image : f.image,
      headline: f.headline || `Just ${rupees(p.price)}`.slice(0, LIMITS.headline),
    };
  });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.product) { alert('Choose the product the card opens.'); return; }
    if (!form.image) { alert('Add a picture for the card.'); return; }
    setSaving(true);
    try {
      const body = {
        product: form.product, brand: form.brand, image: form.image, headline: form.headline, subtitle: form.subtitle,
        showAdTag: form.showAdTag, isActive: form.isActive,
      };
      if (card?._id) await api.patch(`/brand-spotlights/${card._id}`, body);
      else await api.post('/brand-spotlights', body);
      onSaved();
    } catch (err) {
      alert(errorText(err, 'Could not save the card.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <motion.form
        initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[94vh] overflow-y-auto overflow-x-hidden bg-white rounded-2xl shadow-2xl flex flex-col"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 shrink-0">
          <h2 className="text-base font-black text-brand-dark">{card ? 'Edit brand card' : 'New brand card'}</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-gray-50 hover:bg-gray-100" aria-label="Close"><FiX size={14} /></button>
        </div>

        <div className="grid md:grid-cols-[minmax(0,1fr)_220px] gap-5 p-5 min-w-0">
          <div className="space-y-3 min-w-0">
            <ProductPicker products={products} value={form.product} onPick={pickProduct} />

            <div className="space-y-1">
              <span className="text-[11px] font-bold text-gray-600">Picture <span className="text-red-500">*</span> <span className="font-normal text-gray-400">· the product photo, or tap to upload your own (square works best)</span></span>
              <label className="relative h-28 border border-dashed border-gray-300 rounded-xl flex items-center justify-center cursor-pointer hover:bg-gray-50 overflow-hidden">
                {uploading ? (
                  <span className="flex flex-col items-center gap-1 text-brand-pink text-[11px] font-bold"><FiUploadCloud className="animate-bounce" size={20} />Uploading…</span>
                ) : form.image ? (
                  <img src={form.image} alt="" className="w-full h-full object-contain p-2" />
                ) : (
                  <span className="flex flex-col items-center gap-1 text-gray-400 text-[11px]"><FiImage size={22} />Choose a picture</span>
                )}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pickImage} disabled={uploading} />
              </label>
            </div>

            <TextField label="Brand" value={form.brand} onChange={(v) => set({ brand: v })} max={LIMITS.brand} placeholder="e.g. Biocare" list="spotlight-brands" required
              hint="Filled from the product; you can change it." />
            <datalist id="spotlight-brands">{brands.map((b) => <option key={b} value={b} />)}</datalist>

            <div className="grid sm:grid-cols-2 gap-3">
              <TextField label="Headline" value={form.headline} onChange={(v) => set({ headline: v })} max={LIMITS.headline} placeholder="Just ₹599" hint="Bold line. Empty shows the brand." />
              <TextField label="Subtitle" value={form.subtitle} onChange={(v) => set({ subtitle: v })} max={LIMITS.subtitle} placeholder="Sale price contd." />
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <Toggle on={form.showAdTag} onChange={(v) => set({ showAdTag: v })} label="Show AD tag" hint="Small “AD” label" />
              <Toggle on={form.isActive} onChange={(v) => set({ isActive: v })} label="Live" hint="Visible to customers" />
            </div>
          </div>

          <div className="min-w-0">
            <p className="text-[11px] font-bold text-gray-600 mb-2">Preview</p>
            <div className="rounded-2xl bg-gray-50 p-4">
              <BrandSpotlightCard card={{ ...form, brand: form.brand || 'Brand' }} preview />
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-gray-100 shrink-0">
          <button
            type="submit"
            disabled={saving || uploading}
            className="w-full bg-brand-dark text-white py-2.5 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-black disabled:opacity-50"
          >
            {saving ? 'Saving…' : card ? 'Save changes' : 'Add card'}
          </button>
        </div>
      </motion.form>
    </div>
  );
};

const AdminBrandSpotlight = () => {
  const { products } = useShop();
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null); // {} for a new card, or the card

  const brands = useMemo(
    () => [...new Set(products.map((p) => (p.brand || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [products]
  );

  const load = useCallback(async () => {
    try {
      const res = await api.get('/brand-spotlights/all');
      setCards(res.data?.data?.cards || []);
    } catch (err) {
      alert(errorText(err, 'Could not load the brand cards.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const run = async (fn, fallback) => {
    setBusy(true);
    try {
      await fn();
      await load();
    } catch (err) {
      alert(errorText(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const move = (index, delta) => {
    const ids = cards.map((c) => c._id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + delta, 0, id);
    run(() => api.patch('/brand-spotlights/reorder', { ids }), 'Could not change the order.');
  };

  const toggleLive = (card) => run(() => api.patch(`/brand-spotlights/${card._id}`, { isActive: !card.isActive }), 'Could not change the card.');

  const remove = (card) => {
    if (!window.confirm(`Delete the ${card.brand} card? This cannot be undone.`)) return;
    run(() => api.delete(`/brand-spotlights/${card._id}`), 'Could not delete the card.');
  };

  const liveCount = cards.filter((c) => c.isActive).length;

  return (
    <div className="w-full space-y-4">
      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm px-5 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[20px] font-extrabold text-brand-dark"><FiStar /> Brands in Spotlight</h1>
          <p className="text-[12px] text-gray-500 mt-0.5 max-w-2xl">
            Brand cards in a row on the Home page, below the top promo banners. Live cards show in this order; with none live, the section is hidden.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({})}
          className="bg-brand-dark text-white px-4 py-2.5 rounded-lg text-[11px] font-bold uppercase tracking-widest flex items-center gap-2 hover:bg-black"
        >
          <FiPlus /> Add card
        </button>
      </div>

      <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-4">
        <p className="text-[11px] text-gray-500 mb-4">{cards.length} card{cards.length === 1 ? '' : 's'} · {liveCount} live</p>
        {loading ? (
          <p className="py-10 text-center text-sm text-gray-400">Loading…</p>
        ) : cards.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm text-gray-500">No brand cards yet. Add one to show the section on the Home page.</p>
            <button type="button" onClick={() => setEditing({})} className="inline-flex items-center gap-1.5 text-[12px] font-bold text-brand-dark hover:underline"><FiPlus size={13} /> Add the first card</button>
          </div>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
            {cards.map((card, i) => (
              <li key={card._id} className={`rounded-2xl border p-3 ${card.isActive ? 'border-gray-100' : 'border-dashed border-gray-300 bg-gray-50'}`}>
                <div className={card.isActive ? '' : 'opacity-50'}>
                  <BrandSpotlightCard card={card} preview />
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className={`text-[9px] font-black uppercase tracking-widest ${card.isActive ? 'text-green-600' : 'text-gray-400'}`}>{card.isActive ? 'Live' : 'Draft'}</span>
                  <span className="text-[10px] text-gray-400 truncate ml-2">{card.brand}</span>
                </div>
                <p className="mt-1 text-[10.5px] text-gray-500 truncate" title={card.product?.name}>
                  Opens: {card.product ? card.product.name : <span className="text-amber-600 font-bold">no product chosen</span>}
                </p>
                {card.isActive && card.product && productHidden(card.product) && (
                  <p className="mt-1 flex items-center gap-1 text-[10px] font-bold text-amber-600"><FiAlertTriangle size={11} /> Product is hidden, so this card is too</p>
                )}
                <div className="mt-2 flex items-center justify-between border-t border-gray-100 pt-2">
                  <div className="flex">
                    <button type="button" title="Move left" onClick={() => move(i, -1)} disabled={i === 0 || busy} className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30"><FiChevronLeft size={14} /></button>
                    <button type="button" title="Move right" onClick={() => move(i, 1)} disabled={i === cards.length - 1 || busy} className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100 disabled:opacity-30"><FiChevronRight size={14} /></button>
                  </div>
                  <div className="flex">
                    <button type="button" title={card.isActive ? 'Make draft (hide)' : 'Make live'} onClick={() => toggleLive(card)} disabled={busy} className={`p-1.5 rounded-md hover:bg-gray-100 ${card.isActive ? 'text-gray-500' : 'text-green-600'}`}>
                      {card.isActive ? <FiEyeOff size={14} /> : <FiEye size={14} />}
                    </button>
                    <button type="button" title="Edit" onClick={() => setEditing(card)} className="p-1.5 rounded-md text-gray-500 hover:bg-gray-100"><FiEdit2 size={14} /></button>
                    <button type="button" title="Delete" onClick={() => remove(card)} disabled={busy} className="p-1.5 rounded-md text-red-500 hover:bg-red-50"><FiTrash2 size={14} /></button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editing && (
        <CardForm
          key={editing._id || 'new'}
          card={editing._id ? editing : null}
          products={products}
          brands={brands}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await load(); }}
        />
      )}
    </div>
  );
};

export default AdminBrandSpotlight;
