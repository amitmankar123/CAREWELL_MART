import React, { useEffect, useMemo, useState } from 'react';
import {
  FiPlus, FiTrash2, FiEdit2, FiImage, FiX, FiUploadCloud, FiEye, FiEyeOff,
  FiArrowUp, FiArrowDown, FiExternalLink, FiAlertTriangle, FiCheck, FiSmartphone,
} from 'react-icons/fi';
import api from '../../utils/api';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { categoryLink } from '../../utils/categories';
import { useShop } from '../../context/ShopContext';
import { SLOT_TOP, SLOT_BOTTOM, sectionSlot, sectionIdOf, slotOf } from '../../utils/bannerSlots';

/* ------------------------------------------------------------------ */
/* Placements: where a banner shows on the storefront                  */
/* ------------------------------------------------------------------ */

const PLACEMENTS = [
  {
    type: 'Main Slider',
    name: 'Home hero slider',
    where: 'Top of the home page, full width, slides automatically.',
    size: '2400 × 1120 px',
    ratio: 2416 / 1126,
    crops: true,
  },
  {
    type: 'Mid-Section',
    name: 'Home promo strip',
    where: 'At the top of the home page, below the trust badges, by default; each banner can be moved below any home offer section or to the bottom of the page. Banners in the same spot become a carousel.',
    size: '2250 × 770 px',
    ratio: 2247 / 770,
    crops: false,
  },
];
const PLACEMENT_TYPES = PLACEMENTS.map((p) => p.type);
const placementOf = (type) => PLACEMENTS.find((p) => p.type === type);

const EMPTY_FORM = { title: '', image: '', link: '', type: 'Main Slider', status: 'Live', isVideo: false, homeSlot: SLOT_TOP };

/** Offer sections that appear on the home page, in their display order. */
const homeSectionsOf = (sections) => sections.filter((s) => s.placement === 'home' || s.placement === 'both');

/** Plain-words label for where a promo strip banner sits on the home page. */
const slotLabel = (slot, sections) => {
  if (slot === SLOT_BOTTOM) return 'Bottom of the page, below "All Products"';
  const id = sectionIdOf(slot);
  if (id) {
    const s = sections.find((x) => String(x._id) === id);
    if (!s) return 'Below a deleted section (showing at the top of the page instead)';
    return `Below "${s.title}"${s.isActive ? '' : ' (section is hidden, so it shows at the top of the page)'}`;
  }
  return 'Top of the page (below the trust badges)';
};

const isLive = (b) => b.status === 'Live';

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

const StatusPill = ({ status }) => {
  const live = status === 'Live';
  return (
    <span className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[11px] font-bold ${live ? 'bg-ok-soft text-ok' : 'bg-surface text-ink-muted'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${live ? 'bg-ok' : 'bg-ink-faint'}`} />
      {live ? 'Live' : status === 'Archived' ? 'Archived' : 'Hidden'}
    </span>
  );
};

const IconButton = ({ label, onClick, disabled, tone = 'default', children }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    title={label}
    className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${
      tone === 'danger' ? 'text-danger hover:bg-danger-soft' : 'text-ink-soft hover:bg-surface hover:text-ink'
    }`}
  >
    {children}
  </button>
);

/** Phone-sized sketch of the home page with the live banners in place. */
const PhonePreview = ({ hero, promo }) => (
  <div className="mx-auto w-[248px] rounded-[34px] border-[7px] border-ink bg-white shadow-raised overflow-hidden">
    <div className="h-[460px] overflow-y-auto no-scrollbar">
      <div className="flex items-center gap-1.5 px-3 h-11">
        <img src="/logo.png" alt="" className="w-6 h-6 object-contain" />
        <span className="text-[10px] font-extrabold"><span className="text-[#1450B4]">CAREWELL</span> <span className="text-[#F47B20]">MART</span></span>
      </div>
      <div className="bg-[#EDF4FC] px-3 pb-2">
        <div className="h-3 w-24 rounded bg-white/80 mb-1.5" />
        <div className="h-6 rounded-md bg-white border border-[#C9D6E6]" />
      </div>
      <div className="relative aspect-[2416/1126] bg-surface">
        {hero[0] ? (
          <img src={hero[0].image} alt="" className="w-full h-full object-cover" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-ink-faint">No hero banner live</span>
        )}
        {hero.length > 1 && (
          <span className="absolute bottom-1 inset-x-0 flex justify-center gap-0.5">
            {hero.map((b, i) => <span key={b._id} className={`w-1 h-1 rounded-full ${i === 0 ? 'bg-[#1450B4]' : 'bg-white'}`} />)}
          </span>
        )}
      </div>
      <div className="mx-2 mt-2 h-8 rounded-lg border border-line" />
      <div className="px-2 mt-2.5">
        <div className="h-2.5 w-20 rounded bg-ink/80" />
        <div className="mt-1.5 grid grid-cols-5 gap-1">
          {Array.from({ length: 10 }).map((_, i) => <div key={i} className="aspect-square rounded-md bg-[#E9F2FC] border border-[#DCE7F4]" />)}
        </div>
      </div>
      <div className="px-1.5 mt-2.5">
        {promo[0] ? (
          <img src={promo[0].image} alt="" className="w-full h-auto rounded-lg" />
        ) : (
          <div className="aspect-[2247/770] rounded-lg bg-surface flex items-center justify-center text-[10px] font-semibold text-ink-faint">No promo banner live</div>
        )}
      </div>
      <div className="px-2 mt-2.5 pb-4">
        <div className="h-2.5 w-16 rounded bg-ink/80" />
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          <div className="aspect-square rounded-md bg-surface" />
          <div className="aspect-square rounded-md bg-surface" />
        </div>
      </div>
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */

const linkOptions = (categories) => [
  { value: '/shop', label: 'All products' },
  { value: '/offers', label: 'Offers page' },
  { value: '/categories', label: 'All categories' },
  ...categories.flatMap((c) => [
    { value: categoryLink(c), label: `${c.code} · ${c.name}` },
    ...(c.children || []).map((s) => ({ value: categoryLink(c, s), label: `↳ ${s.code} · ${s.name}` })),
  ]),
];

const BannerEditor = ({ initial, editing, sections, onClose, onSaved }) => {
  const { categories } = useShop();
  const [form, setForm] = useState(initial);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [dims, setDims] = useState(null);

  const options = useMemo(() => linkOptions(categories), [categories]);
  const knownLink = options.some((o) => o.value === form.link);
  const [customLink, setCustomLink] = useState(Boolean(initial.link) && !linkOptions(categories).some((o) => o.value === initial.link));
  const placement = placementOf(form.type);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Measure the artwork so we can warn when it doesn't fit the placement.
  useEffect(() => {
    if (!form.image || form.isVideo) { setDims(null); return; }
    const img = new Image();
    img.onload = () => setDims({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = form.image;
  }, [form.image, form.isVideo]);

  const ratioOff = dims && placement ? Math.abs(dims.w / dims.h - placement.ratio) / placement.ratio : 0;
  const tooSmall = dims && dims.w < 1200;

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Please choose an image file (JPG, PNG or WebP).'); return; }
    if (file.size > 8 * 1024 * 1024) { setError('That image is over 8 MB. Please export a smaller file.'); return; }
    setError('');
    setUploading(true);
    try {
      const url = await uploadToCloudinary(file);
      setForm((f) => ({ ...f, image: url, isVideo: false, title: f.title || file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ') }));
    } catch (err) {
      setError(`Upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.image) { setError('Upload the banner image first.'); return; }
    if (!form.title.trim()) { setError('Give the banner a name.'); return; }
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: form.title.trim(),
        image: form.image,
        link: form.link.trim(),
        type: form.type,
        status: form.status,
        isVideo: form.isVideo,
        homeSlot: form.homeSlot || SLOT_TOP,
        res: dims ? `${dims.w}x${dims.h}` : undefined,
      };
      if (editing) await api.patch(`/banners/${editing._id}`, payload);
      else await api.post('/banners', payload);
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save the banner.');
    } finally {
      setSaving(false);
    }
  };

  const label = 'block text-[13px] font-bold text-ink mb-1.5';
  const input = 'w-full h-11 rounded-xl border border-line-strong bg-white px-3.5 text-sm text-ink outline-none focus:border-primary focus:ring-4 focus:ring-primary/10';

  return (
    <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-0 sm:p-6" role="dialog" aria-modal="true" aria-label={editing ? 'Edit banner' : 'New banner'}>
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} />
      <form onSubmit={submit} className="relative w-full sm:max-w-2xl max-h-[92dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl shadow-raised font-sans">
        <div className="flex items-center justify-between px-6 py-4 border-b border-line">
          <h2 className="text-lg font-extrabold text-ink">{editing ? 'Edit banner' : 'New banner'}</h2>
          <IconButton label="Close" onClick={onClose}><FiX size={20} /></IconButton>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div>
            <span className={label}>Placement</span>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {PLACEMENTS.map((p) => (
                <label
                  key={p.type}
                  className={`flex gap-3 rounded-2xl border p-3.5 cursor-pointer transition-colors ${form.type === p.type ? 'border-primary bg-primary-soft' : 'border-line-strong hover:border-primary-line'}`}
                >
                  <input type="radio" name="placement" className="sr-only" checked={form.type === p.type} onChange={() => setForm({ ...form, type: p.type })} />
                  <span className={`mt-0.5 w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center ${form.type === p.type ? 'border-primary bg-primary text-white' : 'border-line-strong'}`}>
                    {form.type === p.type && <FiCheck size={12} strokeWidth={3} />}
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-ink">{p.name}</span>
                    <span className="block text-[12.5px] text-ink-muted leading-snug">{p.size}</span>
                  </span>
                </label>
              ))}
            </div>
            {!PLACEMENT_TYPES.includes(form.type) && (
              <p className="mt-2 text-[13px] text-warn">This banner uses the old "{form.type}" slot, which the current storefront doesn't show. Pick a placement above to put it back on the site.</p>
            )}
          </div>

          {form.type === 'Mid-Section' && (() => {
            const homeSections = homeSectionsOf(sections);
            const slot = form.homeSlot || SLOT_TOP;
            const knownSlot = slot === SLOT_TOP || slot === SLOT_BOTTOM
              || homeSections.some((s) => sectionSlot(s._id) === slot);
            return (
              <div>
                <label className={label} htmlFor="banner-slot">Position on the home page</label>
                <select
                  id="banner-slot"
                  className={input}
                  value={slot}
                  onChange={(e) => setForm({ ...form, homeSlot: e.target.value })}
                >
                  <option value={SLOT_TOP}>Top of the page, below the trust badges (default)</option>
                  {homeSections.map((s) => (
                    <option key={s._id} value={sectionSlot(s._id)} disabled={!s.isActive}>
                      Below "{s.title}"{s.isActive ? '' : ' (hidden section, turn it on in Offer Sections to use)'}
                    </option>
                  ))}
                  <option value={SLOT_BOTTOM}>Bottom of the page, below "All Products"</option>
                  {!knownSlot && <option value={slot}>{slotLabel(slot, sections)}</option>}
                </select>
                <p className="mt-1.5 text-[12.5px] text-ink-muted">
                  Sections are listed in the order they appear on the home page. If the chosen section is hidden, expired or deleted, the banner shows at the top of the page instead.
                </p>
              </div>
            );
          })()}

          <div>
            <span className={label}>Banner image</span>
            <label
              className="relative block rounded-2xl border-2 border-dashed border-line-strong bg-surface overflow-hidden cursor-pointer hover:border-primary transition-colors"
              style={{ aspectRatio: placement ? String(placement.ratio) : '21 / 9' }}
            >
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFile} disabled={uploading} />
              {form.image && !form.isVideo && (
                <img src={form.image} alt="" className={`absolute inset-0 w-full h-full ${placement?.crops ? 'object-cover' : 'object-contain'}`} />
              )}
              {form.image && form.isVideo && (
                <video src={form.image} className="absolute inset-0 w-full h-full object-cover" muted loop autoPlay playsInline />
              )}
              <span className={`absolute inset-0 flex flex-col items-center justify-center gap-2 text-center px-4 ${form.image ? 'bg-ink/0 hover:bg-ink/40 text-transparent hover:text-white' : 'text-ink-muted'} transition-colors`}>
                {uploading ? (
                  <><FiUploadCloud size={26} className="text-primary animate-bounce" /><span className="text-sm font-bold text-primary">Uploading…</span></>
                ) : (
                  <>
                    {form.image ? <FiUploadCloud size={26} /> : <FiImage size={26} />}
                    <span className="text-sm font-bold">{form.image ? 'Replace image' : 'Upload banner image'}</span>
                    {!form.image && <span className="text-[12.5px]">Best size {placement?.size || '2400 × 1120 px'} · JPG, PNG or WebP</span>}
                  </>
                )}
              </span>
            </label>
            {dims && (
              <p className="mt-2 text-[12.5px] text-ink-muted">Uploaded image: {dims.w} × {dims.h} px</p>
            )}
            {placement && dims && (ratioOff > 0.12 || tooSmall) && (
              <p className="mt-1.5 flex gap-2 text-[13px] text-warn">
                <FiAlertTriangle className="shrink-0 mt-0.5" size={15} />
                <span>
                  {ratioOff > 0.12 && (placement.crops
                    ? `This image's shape doesn't match the hero slot (${placement.size}), so its edges will be cut off. The preview above shows what stays visible.`
                    : `This image's shape doesn't match the promo strip (${placement.size}). It will show in full, but taller or shorter than other banners.`)}
                  {ratioOff > 0.12 && tooSmall && ' '}
                  {tooSmall && 'The image is narrow (under 1200 px) and may look blurry on large screens.'}
                </span>
              </p>
            )}
            <p className="mt-2 text-[12.5px] text-ink-muted">Put the headline, offer and button inside the artwork, as in the AQUACARE and BIOCARE banners. The site shows the image as it is, without adding text.</p>
          </div>

          <div>
            <label className={label} htmlFor="banner-title">Banner name</label>
            <input id="banner-title" className={input} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Aquacare Adult Diapers" />
            <p className="mt-1.5 text-[12.5px] text-ink-muted">Screen readers read this name aloud for shoppers who can't see the image.</p>
          </div>

          <div>
            <label className={label} htmlFor="banner-link">When tapped, open</label>
            <select
              id="banner-link"
              className={input}
              value={customLink || (!knownLink && form.link) ? '__custom' : form.link}
              onChange={(e) => {
                if (e.target.value === '__custom') { setCustomLink(true); return; }
                setCustomLink(false);
                setForm({ ...form, link: e.target.value });
              }}
            >
              <option value="">All products (default)</option>
              {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              <option value="__custom">Custom link…</option>
            </select>
            {(customLink || (!knownLink && form.link)) && (
              <input
                className={`${input} mt-2`}
                value={form.link}
                onChange={(e) => setForm({ ...form, link: e.target.value })}
                placeholder="/product/… or /shop?search=diapers or https://…"
              />
            )}
          </div>

          <label className="flex items-center justify-between gap-4 rounded-2xl border border-line-strong px-4 py-3.5 cursor-pointer">
            <span>
              <span className="block text-sm font-bold text-ink">Show on the website</span>
              <span className="block text-[12.5px] text-ink-muted">Turn off to keep the banner saved but hidden.</span>
            </span>
            <input
              type="checkbox"
              className="sr-only peer"
              checked={form.status === 'Live'}
              onChange={(e) => setForm({ ...form, status: e.target.checked ? 'Live' : 'Draft' })}
            />
            <span className="relative w-11 h-6 shrink-0 rounded-full bg-line-strong peer-checked:bg-ok transition-colors after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" />
          </label>

          {error && <p role="alert" className="rounded-xl bg-danger-soft text-danger text-sm font-semibold px-4 py-3">{error}</p>}
        </div>

        <div className="flex justify-end gap-2.5 px-6 py-4 border-t border-line">
          <button type="button" onClick={onClose} className="h-11 px-5 rounded-xl text-sm font-bold text-ink-soft hover:bg-surface">Cancel</button>
          <button type="submit" disabled={saving || uploading} className="h-11 px-6 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary-dark disabled:opacity-50">
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Publish banner'}
          </button>
        </div>
      </form>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const AdminBanners = () => {
  const { fetchData: refreshStorefront } = useShop();
  const [banners, setBanners] = useState([]);
  const [sections, setSections] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [editor, setEditor] = useState(null); // { initial, editing }
  const [busyId, setBusyId] = useState(null);
  const [notice, setNotice] = useState('');

  const load = async () => {
    try {
      const [res, sec] = await Promise.all([
        api.get('/banners/all'),
        api.get('/offer-sections/all').catch(() => null),
      ]);
      setBanners(res.data?.data?.banners || []);
      if (sec) setSections(sec.data?.data?.sections || []);
    } catch {
      setNotice('Could not load banners. Refresh the page to try again.');
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => { load(); }, []);

  const afterChange = async () => {
    await load();
    refreshStorefront?.();
  };

  const byType = (type) => banners.filter((b) => b.type === type);
  const legacy = banners.filter((b) => !PLACEMENT_TYPES.includes(b.type));
  const heroLive = byType('Main Slider').filter((b) => isLive(b) && b.image && !b.isVideo);
  const promoLive = byType('Mid-Section').filter((b) => isLive(b) && b.image && !b.isVideo);

  const openNew = (type) => setEditor({ initial: { ...EMPTY_FORM, type }, editing: null });
  const openEdit = (b) => setEditor({
    initial: { title: b.title || '', image: b.image || '', link: b.link || '', type: b.type || 'Main Slider', status: b.status || 'Live', isVideo: !!b.isVideo, homeSlot: slotOf(b) },
    editing: b,
  });

  const toggle = async (b) => {
    setBusyId(b._id);
    try {
      await api.patch(`/banners/${b._id}`, { status: isLive(b) ? 'Draft' : 'Live' });
      await afterChange();
    } catch {
      setNotice('Could not change the banner status.');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (b) => {
    if (!window.confirm(`Delete "${b.title}"? This can't be undone.`)) return;
    setBusyId(b._id);
    try {
      await api.delete(`/banners/${b._id}`);
      await afterChange();
    } catch {
      setNotice('Could not delete the banner.');
    } finally {
      setBusyId(null);
    }
  };

  const move = async (type, index, dir) => {
    const list = byType(type);
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const next = [...list];
    [next[index], next[target]] = [next[target], next[index]];
    const others = banners.filter((b) => b.type !== type);
    setBanners([...others, ...next]); // optimistic
    try {
      await api.patch('/banners/reorder', { ids: next.map((b) => b._id) });
      await afterChange();
    } catch {
      setNotice('Could not save the new order.');
      load();
    }
  };

  return (
    <div className="w-full pb-12 font-sans text-ink">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Banners</h1>
          <p className="mt-1 text-sm text-ink-muted">Pick what shoppers see on the home page. Changes go live as soon as you save.</p>
        </div>
        <button type="button" onClick={() => openNew('Main Slider')} className="h-11 px-5 rounded-xl bg-primary text-white text-sm font-bold flex items-center gap-2 hover:bg-primary-dark">
          <FiPlus size={18} /> New banner
        </button>
      </div>

      {notice && (
        <div role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-danger-soft text-danger text-sm font-semibold px-4 py-3">
          {notice}
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss"><FiX /></button>
        </div>
      )}

      <div className="mt-6 grid lg:grid-cols-[1fr_280px] gap-6 items-start">
        <div className="space-y-6">
          {PLACEMENTS.map((p) => {
            const list = byType(p.type);
            const live = list.filter(isLive).length;
            return (
              <section key={p.type} className="bg-white rounded-3xl border border-line shadow-card">
                <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 pb-4 border-b border-line">
                  <div>
                    <h2 className="text-[17px] font-extrabold text-ink">{p.name}</h2>
                    <p className="mt-0.5 text-[13px] text-ink-muted">{p.where} Best size: <span className="font-semibold text-ink-soft">{p.size}</span>.</p>
                  </div>
                  <span className="text-[13px] font-semibold text-ink-muted">{live} live · {list.length} total</span>
                </header>

                {!loaded ? (
                  <div className="p-5"><div className="h-24 rounded-2xl bg-surface animate-pulse" /></div>
                ) : list.length === 0 ? (
                  <div className="px-5 py-8 text-center">
                    <p className="text-sm font-semibold text-ink">No banners here yet</p>
                    <p className="mt-1 text-[13px] text-ink-muted">
                      {p.type === 'Main Slider' ? 'Until you add one, the home page shows a plain welcome banner.' : 'Until you add one, this strip is hidden.'}
                    </p>
                  </div>
                ) : (
                  <ol className="divide-y divide-line">
                    {list.map((b, i) => (
                      <li key={b._id} className={`flex flex-wrap sm:flex-nowrap items-center gap-4 px-5 py-4 ${busyId === b._id ? 'opacity-50 pointer-events-none' : ''}`}>
                        <span className="w-6 text-center text-sm font-bold text-ink-faint tabular">{i + 1}</span>
                        <div
                          className={`w-40 sm:w-48 shrink-0 rounded-xl overflow-hidden bg-surface border border-line ${isLive(b) ? '' : 'opacity-50 grayscale'}`}
                          style={{ aspectRatio: String(p.ratio) }}
                        >
                          {b.image && (b.isVideo
                            ? <video src={b.image} className="w-full h-full object-cover" muted loop autoPlay playsInline />
                            : <img src={b.image} alt="" className="w-full h-full object-cover" loading="lazy" />)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-[15px] font-bold text-ink truncate">{b.title}</h3>
                            <StatusPill status={b.status} />
                            {b.isVideo && <span className="text-[11px] font-bold text-warn">Video: not shown on home</span>}
                          </div>
                          {p.type === 'Mid-Section' && (
                            <p className="mt-1 text-[13px] font-semibold text-primary-dark truncate">{slotLabel(slotOf(b), sections)}</p>
                          )}
                          <p className="mt-1 text-[13px] text-ink-muted truncate">Opens {b.link || '/shop'}</p>
                        </div>
                        <div className="flex items-center gap-0.5 ml-auto">
                          <IconButton label="Move up" onClick={() => move(p.type, i, -1)} disabled={i === 0}><FiArrowUp size={17} /></IconButton>
                          <IconButton label="Move down" onClick={() => move(p.type, i, 1)} disabled={i === list.length - 1}><FiArrowDown size={17} /></IconButton>
                          <IconButton label={isLive(b) ? 'Hide from website' : 'Show on website'} onClick={() => toggle(b)}>
                            {isLive(b) ? <FiEyeOff size={17} /> : <FiEye size={17} />}
                          </IconButton>
                          <IconButton label="Open image" onClick={() => window.open(b.image, '_blank', 'noopener')}><FiExternalLink size={17} /></IconButton>
                          <IconButton label="Edit" onClick={() => openEdit(b)}><FiEdit2 size={17} /></IconButton>
                          <IconButton label="Delete" tone="danger" onClick={() => remove(b)}><FiTrash2 size={17} /></IconButton>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}

                <div className="px-5 py-4 border-t border-line">
                  <button type="button" onClick={() => openNew(p.type)} className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-dashed border-primary-line text-primary text-sm font-bold hover:bg-primary-soft">
                    <FiPlus size={16} /> Add to {p.name.toLowerCase()}
                  </button>
                </div>
              </section>
            );
          })}

          {legacy.length > 0 && (
            <section className="bg-white rounded-3xl border border-line">
              <header className="px-5 pt-5 pb-4 border-b border-line">
                <h2 className="text-[17px] font-extrabold text-ink">Not shown on the website</h2>
                <p className="mt-0.5 text-[13px] text-ink-muted">These use slots from the old store design. Edit one and choose a placement to show it again.</p>
              </header>
              <ul className="divide-y divide-line">
                {legacy.map((b) => (
                  <li key={b._id} className="flex items-center gap-4 px-5 py-3.5">
                    <div className="w-28 aspect-[21/9] shrink-0 rounded-lg overflow-hidden bg-surface border border-line">
                      {b.image && (b.isVideo
                        ? <video src={b.image} className="w-full h-full object-cover" muted playsInline />
                        : <img src={b.image} alt="" className="w-full h-full object-cover" loading="lazy" />)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-ink truncate">{b.title}</h3>
                      <p className="text-[12.5px] text-ink-muted">Old slot: {b.type}</p>
                    </div>
                    <IconButton label="Edit" onClick={() => openEdit(b)}><FiEdit2 size={17} /></IconButton>
                    <IconButton label="Delete" tone="danger" onClick={() => remove(b)}><FiTrash2 size={17} /></IconButton>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-6 bg-white rounded-3xl border border-line shadow-card p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-ink"><FiSmartphone /> Home page preview</h2>
          <p className="mt-1 mb-4 text-[12.5px] text-ink-muted">The first live banner in each placement.</p>
          <PhonePreview hero={heroLive} promo={promoLive} />
        </aside>
      </div>

      {editor && (
        <BannerEditor
          initial={editor.initial}
          editing={editor.editing}
          sections={sections}
          onClose={() => setEditor(null)}
          onSaved={async () => {
            setEditor(null);
            await afterChange();
          }}
        />
      )}
    </div>
  );
};

export default AdminBanners;
