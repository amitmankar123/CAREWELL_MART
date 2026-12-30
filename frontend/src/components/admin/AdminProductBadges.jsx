import React, { useState, useEffect, useCallback } from 'react';
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiArrowUp,
  FiArrowDown,
  FiCheck,
  FiX,
  FiShield,
  FiUploadCloud,
} from 'react-icons/fi';
import api from '../../utils/api';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { useShop } from '../../context/ShopContext';
import { BADGE_ICON_OPTIONS } from '../../utils/productBadges';
import BadgeIcon from '../BadgeIcon';

const MAX_ICON_BYTES = 2 * 1024 * 1024;

const EMPTY_BADGE = {
  label: '',
  title: '',
  description: '',
  icon: 'award',
  iconImage: '',
  dynamicType: 'none',
  isDefault: false,
  isActive: true,
};

const RULE_LABELS = {
  none: null,
  return_window: 'Uses product return days',
  cod: 'Follows COD setting',
};

const AdminProductBadges = () => {
  const { refreshProductBadges } = useShop();
  const [badges, setBadges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBadge, setEditingBadge] = useState(null);
  const [form, setForm] = useState(EMPTY_BADGE);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadBadges = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/product-badges/all');
      setBadges(res.data?.data?.badges || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load product badges.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBadges();
  }, [loadBadges]);

  const openCreate = () => {
    setEditingBadge(null);
    setForm(EMPTY_BADGE);
    setError('');
    setIsFormOpen(true);
  };

  const openEdit = (badge) => {
    setEditingBadge(badge);
    setForm({
      label: badge.label || '',
      title: badge.title || '',
      description: badge.description || '',
      icon: badge.icon || 'check',
      iconImage: badge.iconImage || '',
      dynamicType: badge.dynamicType || 'none',
      isDefault: Boolean(badge.isDefault),
      isActive: badge.isActive !== false,
    });
    setError('');
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingBadge(null);
    setForm(EMPTY_BADGE);
  };

  const handleIconUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (PNG, JPG, WebP or SVG).');
      return;
    }
    if (file.size > MAX_ICON_BYTES) {
      setError('Icon image must be 2 MB or smaller.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const url = await uploadToCloudinary(file, { folder: 'badges', compress: false });
      setForm((prev) => ({ ...prev, iconImage: url }));
    } catch (err) {
      setError(`Upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (uploading) {
      setError('Icon is still uploading. Please wait a moment and save again.');
      return;
    }
    if (!form.label.trim()) {
      setError('Enter a badge label.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        label: form.label.trim(),
        title: form.title.trim(),
        description: form.description.trim(),
        icon: form.icon,
        iconImage: form.iconImage || '',
        dynamicType: form.dynamicType,
        isDefault: form.isDefault,
        isActive: form.isActive,
      };
      if (editingBadge) {
        await api.patch(`/product-badges/${editingBadge._id}`, payload);
      } else {
        await api.post('/product-badges', payload);
      }
      closeForm();
      await loadBadges();
      refreshProductBadges?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save badge.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (badge) => {
    setError('');
    try {
      await api.patch(`/product-badges/${badge._id}`, { isActive: !badge.isActive });
      await loadBadges();
      refreshProductBadges?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update badge status.');
    }
  };

  const handleDelete = async (badge) => {
    if (!window.confirm(`Delete "${badge.label}"?\n\nIt will also be removed from any products that use it.`)) return;
    setError('');
    try {
      await api.delete(`/product-badges/${badge._id}`);
      if (editingBadge?._id === badge._id) closeForm();
      await loadBadges();
      refreshProductBadges?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete badge.');
    }
  };

  const handleMove = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= badges.length) return;
    const next = [...badges];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setBadges(next);
    setError('');
    try {
      await api.patch('/product-badges/reorder', { ids: next.map((b) => b._id) });
      refreshProductBadges?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not reorder badges.');
      loadBadges();
    }
  };

  return (
    <section
      id="product-badges"
      className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 font-sans scroll-mt-20"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <FiShield size={18} />
          </div>
          <div>
            <h2 className="text-sm font-black text-brand-dark uppercase tracking-wider">Product Badges</h2>
            <p className="text-xs text-gray-500 mt-0.5 max-w-xl">
              Create badges shown on product pages (like Free Delivery, Top Brand, Pay on Delivery, or Secure Transaction).
              When listing or editing a product, select which badges to display to customers.
            </p>
          </div>
        </div>
        {!isFormOpen && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 bg-brand-dark text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-black transition-colors"
          >
            <FiPlus size={14} /> Add Badge
          </button>
        )}
      </div>

      {error && (
        <div className="mt-4 rounded-xl bg-red-50 border border-red-100 px-3.5 py-2.5 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {isFormOpen && (
        <form onSubmit={handleSave} className="mt-4 rounded-2xl border border-gray-200 bg-gray-50/70 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-brand-dark">
              {editingBadge ? `Edit Badge: ${editingBadge.label}` : 'New Product Badge'}
            </h3>
            <button type="button" onClick={closeForm} aria-label="Close form" className="p-1 text-gray-400 hover:text-gray-700">
              <FiX size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Step 1: Upload Icon */}
            <div className="md:col-span-2 rounded-xl border border-gray-200 bg-white p-3.5">
              <p className="text-[11px] font-bold text-gray-700 mb-2.5">1. Upload Icon</p>
              <div className="flex flex-wrap items-center gap-4">
                <div className="w-14 h-14 rounded-full bg-primary-soft text-primary flex items-center justify-center overflow-hidden border border-primary/10 shrink-0">
                  <BadgeIcon icon={form.icon} iconImage={form.iconImage} size={24} imgClassName="w-full h-full object-contain p-2.5" />
                </div>

                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${uploading ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-wait' : 'bg-white text-brand-dark border-gray-300 hover:border-primary hover:text-primary cursor-pointer'}`}>
                      <FiUploadCloud size={15} />
                      {uploading ? 'Uploading…' : form.iconImage ? 'Change Icon' : 'Upload Icon'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={handleIconUpload}
                        disabled={uploading}
                        className="hidden"
                      />
                    </label>
                    {form.iconImage && (
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, iconImage: '' }))}
                        disabled={uploading}
                        className="px-3 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-50 transition-colors"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-gray-500">
                    PNG, JPG, WebP or SVG (square icon works best, max 2 MB). Upload first, then add the badge name below.
                  </p>
                </div>
              </div>
            </div>

            {/* Step 2: Badge Name & Popup Details */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-600">2. Badge Label *</label>
              <input
                type="text"
                maxLength={40}
                value={form.label}
                onChange={(e) => setForm((prev) => ({ ...prev, label: e.target.value }))}
                placeholder={form.dynamicType === 'return_window' ? '{days} days Return & Exchange' : 'e.g. Top Brand'}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-primary"
                required
              />
              {form.dynamicType === 'return_window' && (
                <p className="text-[11px] text-gray-500">Use {'{days}'} to insert the product&apos;s return window days.</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-600">Popup Heading (optional)</label>
              <input
                type="text"
                maxLength={60}
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Defaults to badge label"
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-primary"
              />
            </div>

            <div className="md:col-span-2 space-y-1">
              <label className="text-[11px] font-bold text-gray-600">Popup Description (optional)</label>
              <textarea
                rows={2}
                maxLength={400}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Shown when a customer taps this badge on the product page."
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-medium outline-none focus:border-primary"
              />
              <p className="text-[11px] text-gray-500">
                Optional placeholders: {'{days}'} (return days) and {'{estDeliveryDays}'} (delivery timeline from Logistics).
              </p>
            </div>

            {form.iconImage ? (
              <p className="md:col-span-2 text-[11px] text-gray-500">
                Using your uploaded icon above. Click <span className="font-semibold text-gray-700">Remove</span> if you want to choose a built-in icon instead.
              </p>
            ) : (
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-[11px] font-bold text-gray-600">
                  Or choose a Built-in Icon (if not uploading one)
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
                  {BADGE_ICON_OPTIONS.map((option) => {
                    const { key, label, Icon } = option;
                    const selected = form.icon === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, icon: key }))}
                        className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition-colors ${
                          selected
                            ? 'border-primary bg-primary-soft text-primary'
                            : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                        }`}
                      >
                        <Icon size={18} />
                        <span className="text-[10px] font-semibold leading-tight">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-600">Behavior Rule</label>
              <select
                value={form.dynamicType}
                onChange={(e) => setForm((prev) => ({ ...prev, dynamicType: e.target.value }))}
                className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-primary"
              >
                <option value="none">Standard badge (selected per product)</option>
                <option value="return_window">Return window (uses product&apos;s return days)</option>
                <option value="cod">Pay on Delivery (auto-hides when COD is off)</option>
              </select>
            </div>

            <div className="flex flex-col justify-center gap-2 pt-1">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm((prev) => ({ ...prev, isDefault: e.target.checked }))}
                  className="mt-0.5 rounded border-gray-300 accent-primary"
                />
                <span className="text-xs text-gray-700">
                  <span className="font-bold">Show by default</span>
                  <span className="block text-[11px] text-gray-500">
                    Pre-checked on new products and older unsaved products. Leave off for selective badges like Top Brand or Secure Transaction.
                  </span>
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
                  className="rounded border-gray-300 accent-primary"
                />
                <span className="text-xs font-bold text-gray-700">Active (visible on storefront)</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200">
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-brand-dark text-white text-xs font-bold hover:bg-black disabled:opacity-50"
            >
              <FiCheck size={14} /> {uploading ? 'Uploading…' : saving ? 'Saving…' : editingBadge ? 'Save Changes' : 'Create Badge'}
            </button>
          </div>
        </form>
      )}

      <div className="mt-4">
        {loading ? (
          <p className="py-8 text-center text-xs font-semibold text-gray-400">Loading product badges…</p>
        ) : badges.length === 0 ? (
          <div className="py-8 text-center rounded-xl border border-dashed border-gray-200 bg-gray-50/50">
            <p className="text-xs font-bold text-gray-500">No product badges yet.</p>
            <button type="button" onClick={openCreate} className="mt-2 text-xs font-bold text-primary hover:underline">
              Create your first badge
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {badges.map((badge, index) => {
              const ruleLabel = RULE_LABELS[badge.dynamicType];
              return (
                <li
                  key={badge._id}
                  className={`py-3 flex flex-wrap sm:flex-nowrap items-center gap-3 ${badge.isActive === false ? 'opacity-60' : ''}`}
                >
                  <div className="w-10 h-10 rounded-full bg-primary-soft text-primary flex items-center justify-center overflow-hidden shrink-0">
                    <BadgeIcon icon={badge.icon} iconImage={badge.iconImage} size={18} imgClassName="w-full h-full object-contain p-2" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-gray-900">{badge.label}</span>
                      {badge.isDefault && (
                        <span className="rounded-md bg-blue-50 text-blue-700 px-1.5 py-0.5 text-[10px] font-bold">
                          Default
                        </span>
                      )}
                      {badge.isActive === false && (
                        <span className="rounded-md bg-gray-100 text-gray-600 px-1.5 py-0.5 text-[10px] font-bold">
                          Hidden
                        </span>
                      )}
                      {ruleLabel && (
                        <span className="rounded-md bg-amber-50 text-amber-700 px-1.5 py-0.5 text-[10px] font-semibold">
                          {ruleLabel}
                        </span>
                      )}
                    </div>
                    {badge.description && (
                      <p className="text-[11px] text-gray-500 truncate mt-0.5">{badge.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0 ml-auto">
                    <button
                      type="button"
                      onClick={() => handleMove(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${badge.label} up`}
                      className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                    >
                      <FiArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(index, 1)}
                      disabled={index === badges.length - 1}
                      aria-label={`Move ${badge.label} down`}
                      className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                    >
                      <FiArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(badge)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                        badge.isActive !== false
                          ? 'border-green-200 bg-green-50 text-green-700 hover:bg-green-100'
                          : 'border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      {badge.isActive !== false ? 'Active' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(badge)}
                      aria-label={`Edit ${badge.label}`}
                      className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100"
                    >
                      <FiEdit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(badge)}
                      aria-label={`Delete ${badge.label}`}
                      className="p-1.5 rounded-lg text-red-500 hover:bg-red-50"
                    >
                      <FiTrash2 size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};

export default AdminProductBadges;
