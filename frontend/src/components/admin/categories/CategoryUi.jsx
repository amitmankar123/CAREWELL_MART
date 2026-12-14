import React, { useState } from 'react';
import { FiX, FiImage, FiUploadCloud, FiFolder } from 'react-icons/fi';
import { motion } from 'framer-motion';
import api from '../../../utils/api';
import { uploadToCloudinary } from '../../../utils/cloudinary';
import { LEVELS, errorText } from './categoryAdmin';

export const IconButton = ({ title, onClick, disabled, tone = 'default', children }) => {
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

export const CodeBadge = ({ code }) => (
  <span className="shrink-0 font-mono text-[10px] font-bold text-brand-dark bg-gray-100 border border-gray-200 rounded px-1.5 py-0.5">{code}</span>
);

export const HiddenBadge = ({ reason = 'Hidden from customers, with its products' }) => (
  <span className="shrink-0 text-[9px] font-black uppercase tracking-widest text-white bg-gray-800 rounded px-1.5 py-0.5" title={reason}>Hidden</span>
);

export const Thumb = ({ src, size = 'w-10 h-10' }) => (
  <span className={`${size} shrink-0 rounded-lg bg-gray-50 border border-gray-100 overflow-hidden flex items-center justify-center`}>
    {src ? <img src={src} alt="" className="w-full h-full object-contain" /> : <FiFolder className="text-gray-400" size={16} />}
  </span>
);

const selectClass = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-dark bg-white disabled:opacity-50';

/* ------------------------------------------------------------------ */
/* Add / edit form for any level                                       */
/* ------------------------------------------------------------------ */

// level: 1 header, 2 main, 3 subcategory. parentCode: the parent to start
// with when adding. When editing, picking another parent moves the category
// (and its products) there.
export const CategoryForm = ({ level, category, parentCode, tree, productCount = 0, onClose, onSaved }) => {
  const meta = LEVELS[level];
  const startParent = category ? category.parentCode : parentCode || '';
  const headerOfMain = (mainCode) => tree.find((h) => (h.children || []).some((m) => m.code === mainCode))?.code || '';

  const [form, setForm] = useState({
    name: category?.name || '',
    image: category?.image || '',
    bannerImage: category?.bannerImage || '',
    header: level === 3 ? headerOfMain(startParent) : '',
    parentCode: startParent || '',
  });
  const [saving, setSaving] = useState(false);
  // Which picture field is uploading: 'image', 'bannerImage' or null.
  const [uploading, setUploading] = useState(null);

  const mains = tree.find((h) => h.code === form.header)?.children || [];
  const moving = Boolean(category) && level > 1 && form.parentCode && form.parentCode !== category.parentCode;

  const handleFile = (field) => async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(field);
    try {
      const url = await uploadToCloudinary(file);
      setForm((f) => ({ ...f, [field]: url }));
    } catch (err) {
      alert('Upload failed: ' + err.message);
    } finally {
      setUploading(null);
    }
  };

  const picturePicker = (field, label, hint) => (
    <div className="space-y-1">
      <span className="text-[11px] font-bold text-gray-600">{label} <span className="font-normal text-gray-400">({hint})</span></span>
      <label className="relative h-28 border border-dashed border-gray-300 rounded-xl flex items-center justify-center cursor-pointer hover:bg-gray-50 overflow-hidden">
        {uploading === field ? (
          <span className="flex flex-col items-center gap-1 text-brand-pink text-[11px] font-bold"><FiUploadCloud className="animate-bounce" size={20} />Uploading…</span>
        ) : form[field] ? (
          <img src={form[field]} alt="" className="w-full h-full object-contain p-2" />
        ) : (
          <span className="flex flex-col items-center gap-1 text-gray-400 text-[11px]"><FiImage size={20} />Choose a picture</span>
        )}
        <input type="file" accept="image/*" className="hidden" onChange={handleFile(field)} />
      </label>
      {form[field] && (
        <button type="button" onClick={() => setForm({ ...form, [field]: '' })} className="text-[11px] text-red-500 hover:underline">Remove picture</button>
      )}
    </div>
  );

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (level > 1 && !form.parentCode) {
      alert(`Choose the ${LEVELS[level - 1].label.toLowerCase()} it belongs to.`);
      return;
    }
    setSaving(true);
    try {
      const body = { name: form.name.trim(), image: form.image };
      if (level === 1) body.bannerImage = form.bannerImage;
      if (level > 1) body.parentCode = form.parentCode;
      if (category) await api.patch(`/categories/${category._id}`, body);
      else await api.post('/categories', { ...body, level });
      onSaved();
    } catch (err) {
      alert(errorText(err, 'Could not save the category.'));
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
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-brand-dark">{category ? 'Edit' : 'New'} {meta.label.toLowerCase()}</h2>
            <p className="text-[11px] text-gray-500 mt-0.5">
              {category ? <>Code <span className="font-mono font-bold">{category.code}</span> stays the same.</> : 'The code is given automatically.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-gray-50 hover:bg-gray-100" aria-label="Close"><FiX size={14} /></button>
        </div>

        {level === 2 && (
          <label className="block space-y-1">
            <span className="text-[11px] font-bold text-gray-600">Header category</span>
            <select value={form.parentCode} onChange={(e) => setForm({ ...form, parentCode: e.target.value })} className={selectClass} required>
              <option value="">Choose a header category</option>
              {tree.map((h) => <option key={h.code} value={h.code}>{h.code} · {h.name}</option>)}
            </select>
          </label>
        )}

        {level === 3 && (
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-gray-600">Header category</span>
              <select value={form.header} onChange={(e) => setForm({ ...form, header: e.target.value, parentCode: '' })} className={selectClass} required>
                <option value="">Choose…</option>
                {tree.map((h) => <option key={h.code} value={h.code}>{h.name}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-bold text-gray-600">Main category</span>
              <select value={form.parentCode} onChange={(e) => setForm({ ...form, parentCode: e.target.value })} disabled={!form.header} className={selectClass} required>
                <option value="">{form.header ? 'Choose…' : 'Header first'}</option>
                {mains.map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
              </select>
            </label>
          </div>
        )}

        {moving && (
          <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
            This moves {category.name} to a new place in the tree.
            {productCount > 0 && <> Its {productCount} product{productCount === 1 ? '' : 's'} move with it.</>}
            {level === 2 && (category.children || []).length > 0 && <> Its subcategories move with it too.</>}
          </p>
        )}

        <label className="block space-y-1">
          <span className="text-[11px] font-bold text-gray-600">Name</span>
          <input
            autoFocus
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={meta.placeholder}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-brand-dark"
            required
          />
        </label>

        {level === 1 ? (
          <div className="grid grid-cols-2 gap-3">
            {picturePicker('image', 'Logo', 'list icon')}
            {picturePicker('bannerImage', 'Banner picture', 'wide')}
          </div>
        ) : picturePicker('image', 'Picture', 'optional')}

        <button
          type="submit"
          disabled={saving || Boolean(uploading)}
          className="w-full bg-brand-dark text-white py-2.5 rounded-lg text-xs font-bold uppercase tracking-widest hover:bg-black disabled:opacity-50"
        >
          {saving ? 'Saving…' : category ? 'Save changes' : 'Create'}
        </button>
      </motion.form>
    </div>
  );
};
