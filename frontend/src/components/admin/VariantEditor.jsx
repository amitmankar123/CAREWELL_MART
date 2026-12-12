import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FiPlus, FiX, FiCopy, FiChevronDown, FiChevronUp, FiImage, FiUploadCloud } from 'react-icons/fi';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { variantKey, newPackUid, packLabelOf, isVariantForm, combosOf } from '../../utils/variantForm';

/**
 * Admin editor for variant products: packs (Unit Count), the colour option and
 * the price table. Every Size × Colour × Pack combination gets its own price,
 * MRP and stock. Sizes come from the size section of the product form.
 *
 * Form fields used: hasPacks, packs [{ uid, label, count, images }],
 * hasColors, colors [String], variants { [variantKey]: { price, oldPrice, stock } }.
 * The server checks the same rules (backend/utils/variants.js).
 */

const Toggle = ({ checked, onChange, label }) => (
  <label className="relative inline-flex items-center cursor-pointer scale-75 -ml-2">
    <input type="checkbox" className="sr-only peer" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} />
    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-pink"></div>
  </label>
);

const cellInput = 'w-full bg-gray-50 border border-gray-100 rounded-lg px-2 py-1.5 text-[12px] font-bold outline-none focus:border-gray-300 transition-all shadow-inner';

const PACK_PHOTO_TYPES = 'image/jpeg,image/png,image/webp';
const PACK_PHOTO_MAX_MB = 20;

/**
 * The one photo of a pack. It becomes the main product photo when a buyer
 * picks the pack, and shows on the pack card in the cart.
 */
const PackPhoto = ({ image, onChange, onBusyChange }) => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!PACK_PHOTO_TYPES.split(',').includes(file.type)) { setError('Use a JPG, PNG or WebP photo.'); return; }
    if (file.size > PACK_PHOTO_MAX_MB * 1024 * 1024) { setError(`The photo is larger than ${PACK_PHOTO_MAX_MB} MB.`); return; }
    setError('');
    setUploading(true);
    onBusyChange(true);
    try {
      onChange(await uploadToCloudinary(file, { compress: true, folder: 'products' }));
    } catch (err) {
      setError(`Upload failed: ${err.message || 'please try again'}`);
    } finally {
      setUploading(false);
      onBusyChange(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      <label className="relative w-20 h-20 shrink-0 rounded-xl border border-dashed border-gray-300 bg-white flex items-center justify-center cursor-pointer hover:bg-gray-50 overflow-hidden">
        {uploading ? (
          <FiUploadCloud className="text-brand-pink animate-bounce" size={20} />
        ) : image ? (
          <img src={image} alt="" className="w-full h-full object-contain p-1" />
        ) : (
          <FiImage className="text-gray-400" size={20} />
        )}
        <input type="file" accept={PACK_PHOTO_TYPES} className="hidden" onChange={pick} disabled={uploading} />
      </label>
      <div className="space-y-1">
        <p className="text-[10px] text-gray-500">{uploading ? 'Uploading…' : image ? 'Tap the photo to replace it.' : 'Tap to add one photo for this pack (optional).'}</p>
        {image && !uploading && (
          <button type="button" onClick={() => onChange('')} className="text-[10px] font-bold text-red-500 hover:underline">Remove photo</button>
        )}
        {error && <p className="text-[10px] font-bold text-red-500">{error}</p>}
      </div>
    </div>
  );
};

const VariantEditor = ({ form, setForm, sizes, onBusyChange }) => {
  const [newColor, setNewColor] = useState('');
  const [activeColor, setActiveColor] = useState(null);
  const [openPhotos, setOpenPhotos] = useState(null); // uid of the pack whose photos are open
  const busy = useRef({});

  const reportBusy = useCallback((uid, isBusy) => {
    busy.current = { ...busy.current, [uid]: isBusy };
    onBusyChange(Object.values(busy.current).some(Boolean));
  }, [onBusyChange]);

  // A removed pack can't keep the form waiting on its uploads.
  useEffect(() => {
    const live = new Set(form.packs.map((p) => p.uid));
    let changed = false;
    for (const uid of Object.keys(busy.current)) {
      if (!live.has(uid)) { delete busy.current[uid]; changed = true; }
    }
    if (changed) onBusyChange(Object.values(busy.current).some(Boolean));
  }, [form.packs, onBusyChange]);

  const colors = form.hasColors ? form.colors : [];
  const tabColor = colors.includes(activeColor) ? activeColor : colors[0] || null;

  // ---- Packs ----
  const addPack = () => setForm((prev) => ({ ...prev, packs: [...prev.packs, { uid: newPackUid(), label: '', count: '', images: [] }] }));

  // Renaming a pack moves its prices to the new name.
  const updatePack = (uid, patch) => setForm((prev) => {
    const old = prev.packs.find((p) => p.uid === uid);
    if (!old) return prev;
    const next = { ...old, ...patch };
    const before = packLabelOf(old);
    const after = packLabelOf(next);
    let variants = prev.variants;
    if (before !== after && before) {
      variants = {};
      for (const [key, cell] of Object.entries(prev.variants)) {
        const [s, c, p] = JSON.parse(key);
        variants[p === before ? variantKey(s, c, after) : key] = cell;
      }
    }
    return { ...prev, variants, packs: prev.packs.map((p) => (p.uid === uid ? next : p)) };
  });

  const removePack = (uid) => setForm((prev) => ({ ...prev, packs: prev.packs.filter((p) => p.uid !== uid) }));

  const movePack = (uid, dir) => setForm((prev) => {
    const i = prev.packs.findIndex((p) => p.uid === uid);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= prev.packs.length) return prev;
    const packs = [...prev.packs];
    [packs[i], packs[j]] = [packs[j], packs[i]];
    return { ...prev, packs };
  });

  const setPackImages = useCallback((uid, images) => setForm((prev) => {
    const pack = prev.packs.find((p) => p.uid === uid);
    if (!pack || JSON.stringify(pack.images) === JSON.stringify(images)) return prev;
    return { ...prev, packs: prev.packs.map((p) => (p.uid === uid ? { ...p, images } : p)) };
  }), [setForm]);

  // ---- Colours ----
  const addColor = (e) => {
    e?.preventDefault();
    const c = newColor.trim();
    if (!c) return;
    setForm((prev) => (prev.colors.some((x) => x.toLowerCase() === c.toLowerCase()) ? prev : { ...prev, colors: [...prev.colors, c] }));
    setActiveColor(c);
    setNewColor('');
  };
  const removeColor = (c) => setForm((prev) => ({ ...prev, colors: prev.colors.filter((x) => x !== c) }));

  // ---- Price table ----
  const setCell = (key, field, value) => {
    if (value !== '' && Number(value) < 0) value = '0';
    setForm((prev) => ({ ...prev, variants: { ...prev.variants, [key]: { ...(prev.variants[key] || {}), [field]: value } } }));
  };

  // Copies every price, MRP and stock in the open colour to the other colours.
  const copyToAllColors = () => {
    if (!tabColor) return;
    if (!window.confirm(`Copy the prices, MRP and stock of ${tabColor} to every other colour? Their current values are replaced.`)) return;
    setForm((prev) => {
      const variants = { ...prev.variants };
      for (const c of prev.colors) {
        if (c === tabColor) continue;
        for (const size of sizes.length ? sizes : [null]) {
          for (const pack of prev.hasPacks && prev.packs.length ? prev.packs.map(packLabelOf) : [null]) {
            const from = prev.variants[variantKey(size, tabColor, pack)];
            if (from) variants[variantKey(size, c, pack)] = { ...from };
          }
        }
      }
      return { ...prev, variants };
    });
  };

  const tableRows = combosOf(form, sizes).filter(([, c]) => (colors.length ? c === tabColor : true));
  const variantMode = isVariantForm(form);
  const totalStock = combosOf(form, sizes).reduce((sum, [s, c, p]) => sum + (Number(form.variants[variantKey(s, c, p)]?.stock) || 0), 0);

  return (
    <div className="space-y-4">
      {/* Packs / Unit Count */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-[9px] font-bold text-gray-800 uppercase tracking-wider">Unit Count / Packs</h3>
            <div className="flex items-center gap-2 mt-1">
              <Toggle
                checked={form.hasPacks}
                label="Sell in packs"
                onChange={(on) => setForm((prev) => ({ ...prev, hasPacks: on, packs: on && prev.packs.length === 0 ? [{ uid: newPackUid(), label: '', count: '', images: [] }] : prev.packs }))}
              />
              <p className="text-[8px] text-gray-400 font-medium uppercase tracking-widest">{form.hasPacks ? 'Enabled' : 'Disabled (single pack)'}</p>
            </div>
          </div>
          {form.hasPacks && (
            <button type="button" onClick={addPack} className="h-8 px-3 rounded-lg bg-brand-pink text-white text-[10px] font-bold flex items-center gap-1.5 hover:bg-brand-dark transition-all shadow-md">
              <FiPlus size={12} /> Add pack
            </button>
          )}
        </div>

        {form.hasPacks && (
          <div className="space-y-2 pt-2 border-t border-gray-50">
            <p className="text-[9px] text-gray-400">
              Each pack shows as a card on the product page (e.g. 20 / 30 / 40). The number of items is used for the per-count price and the "Number of Items" line. A pack has one photo: it becomes the main product photo when a buyer picks the pack.
            </p>
            {form.packs.map((pack, idx) => (
              <div key={pack.uid} className="rounded-xl border border-gray-100 bg-gray-50/40 p-3 space-y-2">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="space-y-1 w-28">
                    <label className="text-[9px] font-bold text-gray-500">Number of items *</label>
                    <input type="number" min="1" step="1" inputMode="numeric" value={pack.count} onChange={(e) => updatePack(pack.uid, { count: e.target.value })} placeholder="20" className={cellInput} />
                  </div>
                  <div className="space-y-1 flex-1 min-w-[140px]">
                    <label className="text-[9px] font-bold text-gray-500">Card name <span className="font-normal text-gray-400">· optional, default is the number</span></label>
                    <input type="text" value={pack.label} onChange={(e) => updatePack(pack.uid, { label: e.target.value })} placeholder={pack.count ? String(pack.count) : 'e.g. 20 or Pack of 2'} className={cellInput} />
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => movePack(pack.uid, -1)} disabled={idx === 0} aria-label="Move pack up" className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30"><FiChevronUp size={14} /></button>
                    <button type="button" onClick={() => movePack(pack.uid, 1)} disabled={idx === form.packs.length - 1} aria-label="Move pack down" className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-100 disabled:opacity-30"><FiChevronDown size={14} /></button>
                    <button type="button" onClick={() => setOpenPhotos(openPhotos === pack.uid ? null : pack.uid)} className="h-8 px-2.5 rounded-lg border border-gray-200 bg-white text-[10px] font-bold text-gray-600 hover:border-gray-300">
                      Photo {pack.images[0] ? '✓' : ''}
                    </button>
                    <button type="button" onClick={() => removePack(pack.uid)} aria-label={`Remove pack ${packLabelOf(pack) || idx + 1}`} className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-400 hover:bg-red-50 hover:text-red-500"><FiX size={14} /></button>
                  </div>
                </div>
                {/* Kept mounted while closed so uploads in progress finish. */}
                <div className={openPhotos === pack.uid ? 'pt-2' : 'hidden'}>
                  <PackPhoto
                    image={pack.images[0] || ''}
                    onChange={(url) => setPackImages(pack.uid, url ? [url] : [])}
                    onBusyChange={(b) => reportBusy(pack.uid, b)}
                  />
                </div>
              </div>
            ))}
            {form.packs.length === 0 && (
              <p className="text-center py-4 bg-gray-50/50 rounded-xl border border-dashed border-gray-200 text-[8px] font-bold text-gray-300 uppercase tracking-widest">No packs added</p>
            )}
          </div>
        )}
      </div>

      {/* Colours */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-4">
        <div>
          <h3 className="text-[9px] font-bold text-gray-800 uppercase tracking-wider">Colour Options</h3>
          <div className="flex items-center gap-2 mt-1">
            <Toggle checked={form.hasColors} label="Colour options" onChange={(on) => setForm((prev) => ({ ...prev, hasColors: on }))} />
            <p className="text-[8px] text-gray-400 font-medium uppercase tracking-widest">{form.hasColors ? 'Enabled · at least one colour is required' : 'Disabled'}</p>
          </div>
        </div>
        {form.hasColors && (
          <div className="space-y-3 pt-2 border-t border-gray-50">
            <form onSubmit={addColor} className="flex items-center gap-2">
              <input type="text" value={newColor} onChange={(e) => setNewColor(e.target.value)} placeholder="Add a colour (e.g. Blue)" className="flex-1 px-3 py-2 bg-gray-50 border border-gray-100 rounded-lg text-[11px] font-bold outline-none focus:border-brand-pink" />
              <button type="submit" className="w-8 h-8 rounded-lg bg-brand-pink text-white flex items-center justify-center hover:bg-brand-dark shadow-md" aria-label="Add colour"><FiPlus size={14} /></button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {form.colors.map((c) => (
                <span key={c} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-md bg-brand-dark text-white text-[10px] font-bold">
                  {c}
                  <button type="button" onClick={() => removeColor(c)} aria-label={`Remove ${c}`} className="w-5 h-5 rounded flex items-center justify-center hover:bg-white/20"><FiX size={11} /></button>
                </span>
              ))}
            </div>
            {form.colors.length === 0 && (
              <p className="text-[10px] font-bold text-red-500">Add at least one colour, or turn colour options off.</p>
            )}
          </div>
        )}
      </div>

      {/* Price table */}
      {variantMode && (
        <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[9px] font-bold text-gray-800 uppercase tracking-wider">Price, MRP &amp; Stock per option</h3>
            <p className="text-[10px] font-bold text-gray-500">Total stock: <span className="text-brand-dark tabular-nums">{totalStock}</span></p>
          </div>
          <p className="text-[9px] text-gray-400">
            Every row needs a price. MRP is optional (shown crossed out, must be higher than the price). Stock is counted separately for every row.
          </p>

          {colors.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {colors.map((c) => (
                <button key={c} type="button" onClick={() => setActiveColor(c)} className={`px-3 py-1.5 rounded-md text-[10px] font-bold border transition-all ${tabColor === c ? 'bg-brand-dark text-white border-brand-dark' : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'}`}>
                  {c}
                </button>
              ))}
              {colors.length > 1 && (
                <button type="button" onClick={copyToAllColors} className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] font-bold text-brand-pink hover:bg-pink-50">
                  <FiCopy size={11} /> Copy {tabColor} to all colours
                </button>
              )}
            </div>
          )}

          {tableRows.length === 0 ? (
            <p className="text-center py-4 bg-gray-50/50 rounded-xl border border-dashed border-gray-200 text-[9px] font-bold text-gray-400">Add a colour to set its prices.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] text-left">
                <thead>
                  <tr className="text-[9px] font-black text-gray-400 uppercase tracking-widest">
                    {sizes.length > 0 && <th className="py-1.5 pr-2 font-black">Size</th>}
                    {form.hasPacks && form.packs.length > 0 && <th className="py-1.5 pr-2 font-black">Pack</th>}
                    <th className="py-1.5 pr-2 font-black">Price (₹) *</th>
                    <th className="py-1.5 pr-2 font-black">MRP (₹)</th>
                    <th className="py-1.5 pr-2 font-black">Stock</th>
                    {form.hasPacks && form.packs.length > 0 && <th className="py-1.5 font-black">Per count</th>}
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map(([size, color, pack]) => {
                    const key = variantKey(size, color, pack);
                    const cell = form.variants[key] || {};
                    const count = Number(form.packs.find((p) => packLabelOf(p) === pack)?.count) || 0;
                    const price = Number(cell.price);
                    const mrpBad = cell.oldPrice !== undefined && cell.oldPrice !== '' && !(Number(cell.oldPrice) > price);
                    const missing = cell.price === undefined || cell.price === '' || !(price > 0);
                    return (
                      <tr key={key} className="border-t border-gray-50">
                        {sizes.length > 0 && <td className="py-1.5 pr-2 text-[11px] font-black text-brand-dark">{size}</td>}
                        {form.hasPacks && form.packs.length > 0 && <td className="py-1.5 pr-2 text-[11px] font-black text-brand-dark">{pack || '—'}</td>}
                        <td className="py-1.5 pr-2">
                          <input type="number" min="0" inputMode="decimal" aria-label={`Price for ${[size, color, pack].filter(Boolean).join(' / ')}`} value={cell.price ?? ''} onChange={(e) => setCell(key, 'price', e.target.value)} className={`${cellInput} ${missing ? 'border-red-200' : ''}`} />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input type="number" min="0" inputMode="decimal" aria-label={`MRP for ${[size, color, pack].filter(Boolean).join(' / ')}`} value={cell.oldPrice ?? ''} onChange={(e) => setCell(key, 'oldPrice', e.target.value)} className={`${cellInput} ${mrpBad ? 'border-red-300 text-red-600' : ''}`} />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input type="number" min="0" step="1" inputMode="numeric" aria-label={`Stock for ${[size, color, pack].filter(Boolean).join(' / ')}`} value={cell.stock ?? ''} onChange={(e) => setCell(key, 'stock', e.target.value)} placeholder="0" className={cellInput} />
                        </td>
                        {form.hasPacks && form.packs.length > 0 && (
                          <td className="py-1.5 text-[10px] font-bold text-gray-500 tabular-nums whitespace-nowrap">
                            {price > 0 && count > 0 ? `₹${(price / count).toFixed(2)}` : '—'}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default VariantEditor;
