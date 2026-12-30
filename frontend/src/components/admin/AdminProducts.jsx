import React, { useState, useEffect, useCallback } from 'react';
import AdminLayout from './AdminLayout';
import {
  FiPlus,
  FiSearch,
  FiEdit2,
  FiTrash2,
  FiMoreVertical,
  FiX,
  FiChevronDown,
  FiFilter,
  FiStar,
  FiArrowLeft
} from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import { useSearchParams, Link } from 'react-router-dom';
import { useShop } from '../../context/ShopContext';
import api from '../../utils/api';
import ProductPhotoManager from './ProductPhotoManager';
import VariantEditor from './VariantEditor';
import { variantKey, newPackUid, packLabelOf, isVariantForm, combosOf } from '../../utils/variantForm';
import BadgeIcon from '../BadgeIcon';

const SIZE_PRESETS = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

const EMPTY_FORM = { name: '', brand: '', categoryCode: '', subCategoryCode: '', childCategoryCode: '', price: '', oldPrice: '', stock: 100, returnWindowDays: '', badges: null, image: '', description: '', badge: '', about: [], skinType: 'All', skinConcern: 'All', gallery: [], sizes: [], sizePrices: {}, hasSizes: false, hasPacks: false, packs: [], hasColors: false, colors: [], variants: {} };

const productToForm = (product) => ({
  name: product.name,
  categoryCode: product.categoryCode || '',
  subCategoryCode: product.subCategoryCode || '',
  childCategoryCode: product.childCategoryCode || '',
  price: product.price,
  oldPrice: product.oldPrice ?? '',
  stock: product.stock,
  returnWindowDays: product.returnWindowDays > 0 ? String(product.returnWindowDays) : '',
  badges: Array.isArray(product.badges)
    ? product.badges.map((id) => (typeof id === 'object' && id?._id ? String(id._id) : String(id)))
    : null,
  image: product.image,
  description: product.description || '',
  badge: product.badge || '',
  about: product.about || [],
  skinType: product.skinType || 'All',
  skinConcern: product.skinConcern || 'All',
  gallery: product.gallery || [],
  brand: product.brand || '',
  sizes: Array.isArray(product.sizes) ? product.sizes : [],
  sizePrices: Object.fromEntries(
    (Array.isArray(product.sizePrices) ? product.sizePrices : []).map(sp => [sp.size, String(sp.price)])
  ),
  hasSizes: Array.isArray(product.sizes) && product.sizes.length > 0,
  hasPacks: Array.isArray(product.packs) && product.packs.length > 0,
  packs: (Array.isArray(product.packs) ? product.packs : []).map(p => ({
    uid: newPackUid(),
    // A label equal to the count is shown as blank: "default is the number".
    label: p.label === String(p.count) ? '' : p.label,
    count: String(p.count),
    images: Array.isArray(p.images) ? p.images : []
  })),
  hasColors: !!product.hasColors,
  colors: Array.isArray(product.colors) ? product.colors : [],
  variants: Object.fromEntries((Array.isArray(product.variants) ? product.variants : []).map(v => [
    variantKey(v.size, v.color, v.pack),
    { price: v.price != null ? String(v.price) : '', oldPrice: v.oldPrice != null ? String(v.oldPrice) : '', stock: v.stock != null ? String(v.stock) : '' }
  ]))
});

const AdminProducts = () => {
  const { products, categories, settings, fetchData, refreshProducts } = useShop();
  const [searchParams, setSearchParams] = useSearchParams();
  const [allBadges, setAllBadges] = useState([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [customSize, setCustomSize] = useState('');
  const [filter, setFilter] = useState('All Categories');
  const [searchQuery, setSearchQuery] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Uploads still running: the main photos, or any pack's photos.
  const [mainUploading, setMainUploading] = useState(false);
  const [packUploading, setPackUploading] = useState(false);
  const isUploading = mainUploading || packUploading;

  // sizePrices: { [size]: price as typed }, blank = use the main price. oldPrice = MRP, blank = none.
  const [form, setForm] = useState(EMPTY_FORM);

  // Choices for the second and third category pickers, from the picks above them.
  const subOptions = categories.find(c => c.code === form.categoryCode)?.children || [];
  const childOptions = subOptions.find(s => s.code === form.subCategoryCode)?.children || [];

  const handleSizePriceChange = (size, value) => {
    if (value !== '' && parseFloat(value) < 0) value = '0';
    setForm(prev => ({ ...prev, sizePrices: { ...(prev.sizePrices || {}), [size]: value } }));
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;

    // Prevent negative price or stock
    if ((name === 'price' || name === 'stock' || name === 'oldPrice' || name === 'returnWindowDays') && parseFloat(value) < 0) {
      setForm(prev => ({ ...prev, [name]: '0' }));
      return;
    }

    setForm(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
      // A new header category means the old main category and subcategory no
      // longer apply; a new main category means the old subcategory doesn't.
      ...(name === 'categoryCode' && value !== prev.categoryCode ? { subCategoryCode: '', childCategoryCode: '' } : {}),
      ...(name === 'subCategoryCode' && value !== prev.subCategoryCode ? { childCategoryCode: '' } : {})
    }));
  };

  // Main photo + extra photos, in display order, from the photo manager.
  const handlePhotosChange = useCallback(({ image, gallery }) => {
    setForm(prev => (prev.image === image && JSON.stringify(prev.gallery || []) === JSON.stringify(gallery)
      ? prev
      : { ...prev, image, gallery }));
  }, []);

  const handleAboutChange = (index, value) => {
    const newAbout = [...form.about];
    newAbout[index] = value;
    setForm(prev => ({ ...prev, about: newAbout }));
  };

  const addAboutPoint = () => {
    setForm(prev => ({ ...prev, about: [...(prev.about || []), ''] }));
  };

  const removeAboutPoint = (index) => {
    const newAbout = form.about.filter((_, i) => i !== index);
    setForm(prev => ({ ...prev, about: newAbout }));
  };

  const handleSizeChange = (index, value) => {
    const newSizes = [...form.sizes];
    newSizes[index] = value;
    setForm(prev => ({ ...prev, sizes: newSizes }));
  };

  const handleAddCustomSize = (e) => {
    if (e) e.preventDefault();
    if (customSize.trim()) {
      const size = customSize.trim().toUpperCase();
      setForm(prev => {
        const currentSizes = Array.isArray(prev.sizes) ? prev.sizes : [];
        if (!currentSizes.includes(size)) {
          return { ...prev, sizes: [...currentSizes, size] };
        }
        return prev;
      });
      setCustomSize('');
    }
  };

  const removeSize = (index) => {
    const newSizes = form.sizes.filter((_, i) => i !== index);
    setForm(prev => ({ ...prev, sizes: newSizes }));
  };

  const toggleQuickSize = (size) => {
    setForm(prev => {
      const currentSizes = Array.isArray(prev.sizes) ? prev.sizes : [];
      if (currentSizes.includes(size)) {
        return { ...prev, sizes: currentSizes.filter(s => s !== size) };
      } else {
        return { ...prev, sizes: [...currentSizes, size] };
      }
    });
  };

  // Handle Filtering and Searching
  const filteredProducts = products.filter(p => {
    // Category Filter
    const matchesFilter = filter === 'All Categories' || p.categoryCode === filter;

    // Search Query (Name, ID, or direct price match)
    const searchLower = searchQuery.toLowerCase().trim();
    const nameMatch = (p.name || '').toLowerCase().includes(searchLower);
    const skuMatch = String(p._id).toLowerCase().includes(searchLower);
    const priceMatch = searchQuery !== '' && String(p.price).includes(searchLower);
    const matchesSearch = searchQuery === '' || nameMatch || skuMatch || priceMatch;

    // Range Filters
    const pPrice = Number(p.price);
    const min = minPrice !== '' ? Number(minPrice) : -Infinity;
    const max = maxPrice !== '' ? Number(maxPrice) : Infinity;

    const matchesMinPrice = pPrice >= min;
    const matchesMaxPrice = pPrice <= max;

    return matchesFilter && matchesSearch && matchesMinPrice && matchesMaxPrice;
  });

  const handleDelete = async (id) => {
    if (window.confirm('Remove this product permanently from the sacred catalog?')) {
      try {
        await api.delete(`/products/${id}`);
        fetchData(); // Refresh global products
      } catch (err) {
        alert('Failed to remove product: ' + (err.response?.data?.message || err.message));
      }
    }
  };

  // Load the product fresh from the database before editing. The list in memory
  // can be minutes old, and saving a stale copy would overwrite newer values.
  const handleEdit = async (product) => {
    let current = product;
    try {
      const res = await api.get(`/products/admin/${product._id}`);
      if (res.data?.data?.product) current = res.data.data.product;
    } catch (err) {
      console.error('Could not load the latest product, editing the cached copy:', err.message);
    }
    setEditingProduct(current);
    setForm(productToForm(current));
    setIsAdding(true);
  };

  // Leave the form and forget what was in it, so the next "Add product" starts empty
  // instead of carrying the last edited product's data into a new one.
  const closeForm = () => {
    setIsAdding(false);
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setCustomSize('');
    if (searchParams.get('add')) setSearchParams({}, { replace: true });
  };

  const openCreateForm = () => {
    setEditingProduct(null);
    const defaultIds = allBadges.filter((b) => b.isActive !== false && b.isDefault).map((b) => String(b._id));
    setForm({ ...EMPTY_FORM, badges: defaultIds });
    setCustomSize('');
    setIsAdding(true);
  };

  const defaultBadgeIds = allBadges
    .filter((b) => b.isActive !== false && b.isDefault)
    .map((b) => String(b._id));

  const effectiveSelectedBadges = Array.isArray(form.badges) ? form.badges : defaultBadgeIds;

  const toggleProductBadge = (badgeId) => {
    const id = String(badgeId);
    setForm((prev) => {
      const current = Array.isArray(prev.badges) ? prev.badges : defaultBadgeIds;
      const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
      return { ...prev, badges: next };
    });
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (isUploading) {
      alert('Photos are still uploading. Please wait a moment and save again.');
      return;
    }
    const variantMode = isVariantForm(form);
    // A variant product's price comes from the price table instead of the Price field.
    if (!form.name || !form.categoryCode || !form.subCategoryCode || (!variantMode && !form.price)) {
      alert(variantMode ? 'Please fill out Name, Header Category and Main Category.' : 'Please fill out Name, Header Category, Main Category and Price.');
      return;
    }
    if (!form.image) {
      alert('Please add the main product photo.');
      return;
    }
    const mrpTyped = !variantMode && form.oldPrice !== '' && form.oldPrice != null;
    if (mrpTyped && !(Number(form.oldPrice) > Number(form.price))) {
      alert(`MRP (₹${form.oldPrice}) must be higher than the price (₹${form.price}), or left blank.`);
      return;
    }

    const cleanSizes = form.hasSizes ? (Array.isArray(form.sizes) ? form.sizes : []).filter(size => typeof size === 'string' && size.trim() !== '') : []; // Empty sizes if not enabled

    // Variant products: packs, colours and one row per combination.
    let variantFields = { packs: [], hasColors: false, colors: [], variants: [] };
    if (variantMode) {
      if (form.hasColors && form.colors.length === 0) {
        alert('Colour options are on: add at least one colour, or turn the option off.');
        return;
      }
      const packs = form.hasPacks ? form.packs : [];
      for (const pack of packs) {
        const count = Number(pack.count);
        if (!(Number.isInteger(count) && count >= 1)) {
          alert(`Pack "${packLabelOf(pack) || '(no name)'}": enter the number of items (a whole number, 1 or more).`);
          return;
        }
      }
      const labels = packs.map(packLabelOf);
      const twice = labels.find((l, i) => labels.findIndex(x => x.toLowerCase() === l.toLowerCase()) !== i);
      if (twice) {
        alert(`Two packs are named "${twice}". Give each pack a different name or number.`);
        return;
      }
      const rows = combosOf(form, cleanSizes);
      for (const [size, color, pack] of rows) {
        const cell = form.variants[variantKey(size, color, pack)] || {};
        const name = [size && `Size ${size}`, color, pack && `Pack ${pack}`].filter(Boolean).join(' / ');
        if (!(Number(cell.price) > 0)) {
          alert(`Enter a price for ${name} in the price table.`);
          return;
        }
        if (cell.oldPrice !== undefined && cell.oldPrice !== '' && !(Number(cell.oldPrice) > Number(cell.price))) {
          alert(`MRP for ${name} (₹${cell.oldPrice}) must be higher than its price (₹${cell.price}), or left blank.`);
          return;
        }
      }
      variantFields = {
        packs: packs.map(p => ({ label: packLabelOf(p), count: Number(p.count), images: p.images })),
        hasColors: !!form.hasColors,
        colors: form.hasColors ? form.colors : [],
        variants: rows.map(([size, color, pack]) => {
          const cell = form.variants[variantKey(size, color, pack)] || {};
          return {
            size, color, pack,
            price: Number(cell.price),
            oldPrice: cell.oldPrice === undefined || cell.oldPrice === '' ? null : Number(cell.oldPrice),
            stock: cell.stock === undefined || cell.stock === '' ? 0 : Number(cell.stock)
          };
        })
      };
    }
    // Only sizes that are still selected and have a price typed in; the rest use the main price.
    const sizePrices = cleanSizes
      .filter(size => form.sizePrices?.[size] !== undefined && String(form.sizePrices[size]).trim() !== '')
      .map(size => ({ size, price: Number(form.sizePrices[size]) }));

    setIsSubmitting(true);
    try {
      const { hasPacks: _hasPacks, ...formFields } = form;
      const payload = {
        ...formFields,
        // For a variant product the server works price, MRP and stock out from the variants.
        price: variantMode ? undefined : Number(form.price),
        oldPrice: mrpTyped ? Number(form.oldPrice) : null, // null clears a saved MRP
        stock: variantMode ? undefined : Number(form.stock),
        // Empty or 0 = this product cannot be returned.
        returnWindowDays: String(form.returnWindowDays ?? '').trim() === '' || !(Math.floor(Number(form.returnWindowDays)) > 0)
          ? null
          : Math.floor(Number(form.returnWindowDays)),
        // Leave undefined for legacy products whose badge selection was untouched.
        badges: Array.isArray(form.badges) ? form.badges : undefined,
        status: 'active',
        about: (Array.isArray(form.about) ? form.about : []).filter(point => typeof point === 'string' && point.trim() !== ''), // Clean empty points
        sizes: cleanSizes,
        sizePrices: variantMode ? [] : sizePrices,
        ...variantFields
      };

      console.log('Saving product with payload:', payload);

      if (editingProduct) {
        await api.patch(`/products/${editingProduct._id}`, payload);
      } else {
        // Guard against accidental copies: a product with this exact name already exists.
        const sameName = products.find(p => (p.name || '').trim().toLowerCase() === form.name.trim().toLowerCase());
        if (sameName && !window.confirm(`A product named "${sameName.name}" already exists (₹${sameName.price}).\n\nCreate another one anyway? Choose Cancel and use Edit on the existing product to change it.`)) {
          setIsSubmitting(false);
          return;
        }
        await api.post('/products', payload);
      }

      closeForm();
      fetchData();
    } catch (err) {
      console.error('Error saving product:', err);
      console.error('Error response:', err.response?.data);
      alert('Error saving product: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    if (searchParams.get('add') === 'true') openCreateForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Opening the Products page always shows the current catalogue.
  useEffect(() => {
    refreshProducts?.();
  }, [refreshProducts]);

  // Load the latest badges (including hidden ones, so saved selections remain visible).
  const fetchAllBadges = useCallback(async () => {
    try {
      const res = await api.get('/product-badges/all');
      const list = res.data?.data?.badges;
      if (Array.isArray(list)) setAllBadges(list);
    } catch (err) {
      console.error('Could not load product badges:', err.message);
    }
  }, []);

  useEffect(() => {
    fetchAllBadges();
  }, [fetchAllBadges]);

  return (
    <div className="w-full space-y-5 pb-10">
      <AnimatePresence mode="wait">
        {!isAdding ? (
          <motion.div
            key="list"
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
            className="space-y-5"
          >
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-serif font-black text-brand-dark uppercase tracking-widest leading-none mb-1">
                  PRODUCTS
                </h1>
                <p className="text-gray-400 text-[10px] font-bold uppercase tracking-wider leading-none">
                  MANAGE YOUR INVENTORY, PRICING, AND PRODUCT DETAILS.
                </p>
              </div>

              <button
                onClick={openCreateForm}
                className="bg-brand-dark text-white px-6 py-2.5 rounded-lg text-xs font-bold flex items-center gap-2 shadow-lg shadow-black/10 hover:bg-black transition-all"
              >
                <FiPlus size={16} /> Add New Product
              </button>
            </div>

            {/* Compact Filter Bar */}
            <div className="bg-white p-2.5 rounded-xl border border-gray-100 shadow-sm flex flex-wrap items-center gap-3">
              <div className="flex-1 min-w-[200px] relative">
                <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-300" size={14} />
                <input
                  type="text"
                  placeholder="Search products by name..."
                  className="w-full bg-gray-50 border border-transparent focus:border-gray-200 rounded-lg pl-9 pr-4 py-2 text-[11px] font-medium outline-none transition-all"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  className="bg-gray-50 border border-transparent focus:border-gray-200 rounded-lg px-3 py-2 text-[11px] font-bold outline-none cursor-pointer"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option>All Categories</option>
                  {categories.map(c => <option key={c.code} value={c.code}>{c.code} · {c.name}</option>)}
                </select>

                <button
                  onClick={() => { setFilter('All Categories'); setSearchQuery(''); setMinPrice(''); setMaxPrice(''); }}
                  className="bg-gray-50 border border-transparent hover:border-gray-200 rounded-lg px-4 py-2 text-[11px] font-bold text-gray-600 transition-all"
                >
                  All
                </button>

                <div className="flex items-center gap-1 bg-gray-50 border border-transparent rounded-lg px-2 py-1">
                  <span className="text-[10px] text-gray-400 font-bold px-1">₹</span>
                  <input
                    type="number"
                    placeholder="Min"
                    className="w-12 bg-transparent border-none outline-none text-[11px] font-bold"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                  />
                  <span className="text-gray-300">-</span>
                  <input
                    type="number"
                    placeholder="Max"
                    className="w-12 bg-transparent border-none outline-none text-[11px] font-bold"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Product Table - High Density */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-gray-50/50 border-b border-gray-100">
                      <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">PRODUCT NAME</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">BRAND</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">CATEGORY</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">PLACEMENT</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest">PRICE</th>
                      <th className="px-4 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest text-center">STOCK</th>
                      <th className="px-4 py-4 text-[10px] font-bold text-gray-400 uppercase tracking-widest text-center">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {filteredProducts.length > 0 ? filteredProducts.map(p => (
                      <tr key={p._id} className="hover:bg-gray-50/30 transition-colors group">
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-gray-50 rounded-lg overflow-hidden border border-gray-100 p-1 flex-shrink-0">
                              <img src={p.image} alt={p.name} className="w-full h-full object-contain" />
                            </div>
                            <div className="flex flex-col">
                              <span className="text-xs font-bold text-gray-800 group-hover:text-brand-pink transition-colors line-clamp-1 max-w-[200px]">{p.name}</span>
                              <span className="text-[9px] text-brand-pink font-bold uppercase tracking-wider">ID: {p._id.slice(-6).toUpperCase()}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span className="text-xs font-black text-gray-400 uppercase tracking-wider">{p.brand || 'Generic'}</span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="text-xs font-bold text-gray-600">{p.category}</span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 bg-gray-50 text-gray-400 text-[9px] font-bold uppercase rounded leading-none">{p.subCategory || 'General'}</span>
                            {p.childCategory && (
                              <span className="px-2 py-0.5 bg-gray-50 text-gray-500 text-[9px] font-bold uppercase rounded leading-none">› {p.childCategory}</span>
                            )}
                            {p.badge && (
                              <span className="px-2 py-0.5 bg-brand-pink/5 text-brand-pink text-[9px] font-bold uppercase rounded leading-none max-w-[80px] truncate">{p.badge}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span className="text-xs font-bold text-gray-800">₹{p.price}</span>
                        </td>
                        <td className="px-4 py-4 text-center">
                          <span className={`inline-flex px-2 py-1 rounded-lg text-[9px] font-black uppercase leading-none ${p.stock > 0 ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                            {p.stock} Units
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center justify-center gap-1">
                            <button onClick={() => handleEdit(p)} className="p-1.5 hover:bg-blue-50 text-gray-400 hover:text-blue-500 rounded-lg transition-colors" title="Edit Product"><FiEdit2 size={13} /></button>
                            <button onClick={() => handleDelete(p._id)} className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg transition-colors" title="Delete Product"><FiTrash2 size={13} /></button>
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan="7" className="py-12 text-center text-[10px] font-black uppercase text-gray-400 tracking-widest">No Products Match The Filter</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="add"
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
            className="space-y-4"
          >
            {/* Create Header Section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={closeForm}
                  className="w-9 h-9 bg-white border border-gray-100 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-800 hover:shadow-md transition-all shadow-sm flex-shrink-0"
                >
                  <FiArrowLeft size={16} />
                </button>
                <div>
                  <h1 className="text-xl font-serif font-black text-brand-dark tracking-tight mb-0.5 uppercase">
                    {editingProduct ? 'Update Product Details' : 'CREATE NEW PRODUCT'}
                  </h1>
                  <p className="text-gray-400 text-[9px] font-bold uppercase tracking-wider leading-none">
                    STORE METADATA & INVENTORY MANAGEMENT
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button onClick={closeForm} className="text-[10px] font-bold text-gray-500 uppercase tracking-widest hover:text-brand-dark">Discard</button>
                <button
                  onClick={handleSaveProduct}
                  disabled={isSubmitting || isUploading}
                  className="bg-brand-dark text-white px-7 py-2 rounded-lg text-xs font-bold flex items-center gap-2 shadow-lg shadow-black/10 hover:bg-black transition-all disabled:opacity-50"
                >
                  {isSubmitting ? 'Syncing...' : (isUploading ? 'Uploading photos…' : (editingProduct ? 'Commit Edits' : 'Publish Product'))}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 font-sans">
              {/* Left Column: Visuals & Labels */}
              <div className="lg:col-span-4 space-y-4">
                {/* Product photos: main + up to 9 extra, from the device gallery */}
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                  <h3 className="text-[9px] font-bold text-gray-800 uppercase tracking-wider mb-3">Product Photos</h3>
                  <ProductPhotoManager
                    key={editingProduct?._id || 'new'}
                    image={form.image}
                    gallery={form.gallery}
                    onChange={handlePhotosChange}
                    onBusyChange={setMainUploading}
                  />
                </div>

                {/* Card Display Labels */}
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-4">
                  <h3 className="text-[9px] font-bold text-gray-800 uppercase tracking-wider">Card Display Properties</h3>
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-[9px] font-bold text-gray-400 lowercase italic">Badge Promo (e.g. BESTSELLER)</label>
                      <input type="text" name="badge" value={form.badge} onChange={handleInputChange} placeholder="NEW ARRIVAL" className="w-full bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-[10px] font-bold outline-none focus:border-gray-300 transition-all uppercase" />
                    </div>
                    <div className="space-y-1 pt-2">
                      <label className="text-[9px] font-bold text-gray-400 lowercase italic">Units in Stock (no. to stock)</label>
                      {isVariantForm(form) ? (
                        <p className="text-[10px] font-bold text-gray-500 bg-gray-50 border border-dashed border-gray-200 rounded-lg px-3 py-2">Set per option in the price table.</p>
                      ) : (
                        <input type="number" name="stock" value={form.stock} onChange={handleInputChange} min="0" placeholder="100" className="w-full bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-[10px] font-bold outline-none focus:border-gray-300 transition-all shadow-inner" />
                      )}
                    </div>
                    <div className="space-y-1 pt-2">
                      <label htmlFor="returnWindowDays" className="text-[9px] font-bold text-gray-400 lowercase italic">Return window (days after delivery)</label>
                      <input id="returnWindowDays" type="number" name="returnWindowDays" value={form.returnWindowDays} onChange={handleInputChange} min="0" max="365" step="1" placeholder="Empty = no returns" className="w-full bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-[10px] font-bold outline-none focus:border-gray-300 transition-all shadow-inner" />
                      <p className="text-[9px] text-gray-400">{Number(form.returnWindowDays) > 0 ? `Customers can return this product within ${Math.floor(Number(form.returnWindowDays))} days of delivery.` : 'Leave empty if this product cannot be returned.'}</p>
                    </div>
                  </div>
                </div>


                {/* About This Item Selection */}
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[9px] font-bold text-gray-800 uppercase tracking-wider">ABOUT THIS ITEM</h3>
                    <button type="button" onClick={addAboutPoint} className="text-[9px] font-black text-brand-pink uppercase hover:underline flex items-center gap-1">
                      <FiPlus size={10} /> Add Point
                    </button>
                  </div>
                  <div className="space-y-2">
                    {form.about?.map((point, idx) => (
                      <div key={idx} className="flex gap-2">
                        <input
                          type="text"
                          value={point}
                          onChange={(e) => handleAboutChange(idx, e.target.value)}
                          placeholder={`Point ${idx + 1}...`}
                          className="flex-1 bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-[10px] font-bold outline-none focus:border-gray-300 transition-all shadow-inner"
                        />
                        <button type="button" onClick={() => removeAboutPoint(idx)} className="text-red-300 hover:text-red-500 transition-colors">
                          <FiTrash2 size={12} />
                        </button>
                      </div>
                    ))}
                    {form.about?.length === 0 && (
                      <p className="text-center py-4 bg-gray-50/50 rounded-xl border border-dashed border-gray-200 text-[8px] font-bold text-gray-300 uppercase tracking-widest">No Bullet Points Added</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Core Info */}
              <div className="lg:col-span-8 space-y-4">
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-4">
                  <h3 className="text-[9px] font-bold text-gray-800 uppercase tracking-wider">Core Information</h3>

                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500">Product Title <span className="text-red-500">*</span></label>
                        <input type="text" name="name" value={form.name} onChange={handleInputChange} placeholder="e.g. Gold Floral Ring" className="w-full bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-[13px] font-bold outline-none focus:border-gray-300 transition-all shadow-inner" required />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500">Price (₹) <span className="text-red-500">*</span></label>
                        {isVariantForm(form) ? (
                          <p className="text-[11px] font-bold text-gray-500 bg-gray-50 border border-dashed border-gray-200 rounded-lg px-3 py-2">Price, MRP and stock are set per option in the price table below.</p>
                        ) : (
                          <input type="number" name="price" min="0" value={form.price} onChange={handleInputChange} placeholder="1000" className="w-full bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-[13px] font-bold outline-none focus:border-gray-300 transition-all shadow-inner" required />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500">Brand Name</label>
                        <input type="text" name="brand" value={form.brand} onChange={handleInputChange} placeholder="e.g. Lakmé" className="w-full bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-[11px] font-bold outline-none focus:border-gray-300 transition-all shadow-inner" />
                      </div>
                      {!isVariantForm(form) && <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500">MRP (₹) <span className="text-gray-400 font-normal">· optional, shown crossed out</span></label>
                        <input type="number" name="oldPrice" min="0" value={form.oldPrice ?? ''} onChange={handleInputChange} placeholder="e.g. 1999" className="w-full bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-[13px] font-bold outline-none focus:border-gray-300 transition-all shadow-inner" />
                        {(() => {
                          const p = Number(form.price), m = Number(form.oldPrice);
                          if (form.oldPrice === '' || form.oldPrice == null) return <p className="text-[9px] text-gray-400">Leave blank for no strike-through price.</p>;
                          if (!(m > p)) return <p className="text-[9px] text-red-500">MRP must be higher than the price (₹{form.price || 0}).</p>;
                          return <p className="text-[9px] text-emerald-600 font-bold">Customers see {Math.round(((m - p) / m) * 100)}% off</p>;
                        })()}
                      </div>}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-gray-500">Description</label>
                      <textarea name="description" value={form.description} onChange={handleInputChange} placeholder="Tell us more about the product features..." className="w-full bg-gray-50 border border-gray-100 rounded-lg px-3 py-2 text-[11px] font-medium outline-none h-24 focus:border-gray-300 transition-all resize-none shadow-inner"></textarea>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-bold text-gray-500">Header, Main &amp; Subcategory <span className="text-red-500">*</span></label>
                      </div>
                      <div className="bg-gray-50/50 border border-gray-100 rounded-lg p-2 space-y-2">
                        <div className="relative">
                          <select name="categoryCode" value={form.categoryCode} onChange={handleInputChange} className="w-full bg-white border border-gray-100 rounded-lg px-3 py-2.5 text-xs font-bold outline-none focus:border-gray-300 transition-all appearance-none cursor-pointer text-gray-700 shadow-sm" required>
                            <option value="">Select header category</option>
                            {categories.map(c => <option key={c.code} value={c.code}>{c.code} · {c.name}{c.isVisible === false ? ' (hidden)' : ''}</option>)}
                          </select>
                          <FiChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                        </div>
                        <div className="relative">
                          <select name="subCategoryCode" value={form.subCategoryCode} onChange={handleInputChange} disabled={!form.categoryCode} className="w-full bg-white border border-gray-100 rounded-lg px-3 py-2.5 text-xs font-bold outline-none focus:border-gray-300 transition-all appearance-none cursor-pointer text-gray-700 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed" required>
                            <option value="">{form.categoryCode ? 'Select main category' : 'Choose a header category first'}</option>
                            {subOptions.map(s => (
                              <option key={s.code} value={s.code}>{s.code} · {s.name}{s.isVisible === false ? ' (hidden)' : ''}</option>
                            ))}
                          </select>
                          <FiChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                        </div>
                        {childOptions.length > 0 && (
                          <div className="relative">
                            <select name="childCategoryCode" value={form.childCategoryCode} onChange={handleInputChange} className="w-full bg-white border border-gray-100 rounded-lg px-3 py-2.5 text-xs font-bold outline-none focus:border-gray-300 transition-all appearance-none cursor-pointer text-gray-700 shadow-sm">
                              <option value="">No subcategory (optional)</option>
                              {childOptions.map(c => (
                                <option key={c.code} value={c.code}>{c.code} · {c.name}{c.isVisible === false ? ' (hidden)' : ''}</option>
                              ))}
                            </select>
                            <FiChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  {/* Sizes Management - Dynamic & Optional */}
                  <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-[9px] font-bold text-gray-800 uppercase tracking-wider">Product Size Variations</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <label className="relative inline-flex items-center cursor-pointer scale-75 -ml-2">
                            <input
                              type="checkbox"
                              className="sr-only peer"
                              checked={form.hasSizes}
                              onChange={(e) => setForm(prev => ({ ...prev, hasSizes: e.target.checked }))}
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-brand-pink"></div>
                          </label>
                          <p className="text-[8px] text-gray-400 font-medium uppercase tracking-widest">{form.hasSizes ? 'Enabled' : 'Disabled (One-Size)'}</p>
                        </div>
                      </div>
                      {form.hasSizes && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={customSize}
                            onChange={(e) => setCustomSize(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddCustomSize(e)}
                            placeholder="Add Custom (e.g. Free Size)"
                            className="px-3 py-1.5 bg-gray-50 border border-gray-100 rounded-lg text-[9px] font-bold outline-none focus:border-brand-pink transition-all w-32"
                          />
                          <button type="button" onClick={handleAddCustomSize} className="w-8 h-8 rounded-lg bg-brand-pink text-white flex items-center justify-center hover:bg-brand-dark transition-all shadow-md active:scale-95">
                            <FiPlus size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    {form.hasSizes && (
                      <>
                        {/* Quick Select Presets */}
                        <div className="space-y-4 pt-2 border-t border-gray-50">
                          <div className="space-y-4">
                            <div className="space-y-2">
                              <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest">Size Presets</p>
                              <div className="flex flex-wrap gap-1.5">
                                {SIZE_PRESETS.map(size => (
                                  <button
                                    key={size}
                                    type="button"
                                    onClick={() => toggleQuickSize(size)}
                                    className={`px-2 py-1.5 rounded-md text-[9px] font-bold transition-all border ${form.sizes?.includes(size)
                                        ? 'bg-brand-dark text-white border-brand-dark shadow-md'
                                        : 'bg-white border-gray-100 text-gray-400 hover:border-gray-300'
                                      }`}
                                  >
                                    {size}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                          <div className="space-y-3 pt-4 border-t border-gray-50">
                            <div className="flex items-baseline justify-between gap-2">
                              <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest">{isVariantForm(form) ? 'Active Selections' : <>Active Selections &amp; Price per Size</>}</p>
                              <p className="text-[9px] text-gray-400">{isVariantForm(form) ? 'Prices for each size are set in the price table below.' : `Leave a price blank to use the main price${form.price ? ` (₹${form.price})` : ''}.`}</p>
                            </div>
                            <div className="space-y-2">
                              {Array.isArray(form.sizes) && form.sizes.map((size, idx) => (
                                <div key={size} className="flex items-center gap-3 animate-in fade-in zoom-in duration-200">
                                  <span className="w-16 shrink-0 text-center bg-brand-dark text-white rounded-md py-2 text-[10px] font-black uppercase tracking-wider shadow-sm">{size}</span>
                                  <div className={`relative flex-1 ${isVariantForm(form) ? 'invisible' : ''}`}>
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[12px] font-bold text-gray-400">₹</span>
                                    <input
                                      type="number"
                                      min="0"
                                      inputMode="decimal"
                                      aria-label={`Price for size ${size}`}
                                      value={form.sizePrices?.[size] ?? ''}
                                      onChange={(e) => handleSizePriceChange(size, e.target.value)}
                                      placeholder={form.price ? String(form.price) : 'Main price'}
                                      className="w-full bg-gray-50 border border-gray-100 rounded-lg pl-7 pr-3 py-2 text-[13px] font-bold outline-none focus:border-gray-300 transition-all shadow-inner"
                                    />
                                  </div>
                                  <button type="button" onClick={() => removeSize(idx)} aria-label={`Remove size ${size}`} className="w-8 h-8 shrink-0 flex items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors">
                                    <FiX size={14} />
                                  </button>
                                </div>
                              ))}
                              {(!form.sizes || form.sizes.length === 0) && (
                                <p className="w-full text-center py-4 bg-gray-50/50 rounded-xl border border-dashed border-gray-200 text-[8px] font-bold text-gray-300 uppercase tracking-widest">No sizes defined</p>
                              )}
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-[10px] font-bold text-gray-800 uppercase tracking-wider">Product Badges</h3>
                      <p className="text-[11px] text-gray-500 mt-0.5">
                        {Array.isArray(form.badges)
                          ? 'Choose which badges customers see under this product.'
                          : 'Currently following default badges. Toggle any badge to customize this product.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, badges: defaultBadgeIds }))}
                        className="text-gray-500 hover:text-gray-800 hover:underline"
                      >
                        Use defaults
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, badges: [] }))}
                        className="text-gray-500 hover:text-gray-800 hover:underline"
                      >
                        Clear all
                      </button>
                      <Link
                        to="/admin/settings#product-badges"
                        className="text-primary hover:underline"
                      >
                        Manage badges in Settings →
                      </Link>
                    </div>
                  </div>

                  {allBadges.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-gray-200 bg-gray-50/50 px-3 py-4 text-center text-[11px] text-gray-500">
                      No badges configured yet.{' '}
                      <Link to="/admin/settings#product-badges" className="font-bold text-primary hover:underline">
                        Create badges in Settings
                      </Link>
                      .
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                      {allBadges
                        .filter((b) => b.isActive !== false || effectiveSelectedBadges.includes(String(b._id)))
                        .map((badge) => {
                          const id = String(badge._id);
                          const checked = effectiveSelectedBadges.includes(id);
                          const hidden = badge.isActive === false;
                          const codOff = badge.dynamicType === 'cod' && settings?.isCodEnabled === false;
                          const returnEmpty = badge.dynamicType === 'return_window' && !(Number(form.returnWindowDays) > 0);
                          const previewLabel = badge.dynamicType === 'return_window'
                            ? (Number(form.returnWindowDays) > 0
                              ? badge.label.replace(/\{days\}/gi, String(Math.floor(Number(form.returnWindowDays))))
                              : 'Returns not available')
                            : badge.label;

                          return (
                            <label
                              key={id}
                              className={`flex items-start gap-2.5 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                                checked
                                  ? 'border-primary bg-primary-soft/60'
                                  : 'border-gray-200 bg-white hover:border-gray-300'
                              } ${hidden ? 'opacity-60' : ''}`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleProductBadge(id)}
                                className="mt-1 rounded border-gray-300 accent-primary shrink-0"
                              />
                              <span className="w-8 h-8 rounded-full bg-white text-primary flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                                <BadgeIcon icon={badge.icon} iconImage={badge.iconImage} size={15} imgClassName="w-full h-full object-contain p-1.5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-xs font-bold text-gray-800 leading-tight">{previewLabel}</span>
                                <span className="block text-[10px] text-gray-500 mt-0.5 leading-snug">
                                  {hidden
                                    ? 'Hidden in Settings'
                                    : codOff
                                      ? 'Auto-hidden (COD is disabled)'
                                      : returnEmpty
                                        ? 'Set return days above to show return window'
                                        : badge.isDefault
                                          ? 'Default badge'
                                          : 'Optional badge'}
                                </span>
                              </span>
                            </label>
                          );
                        })}
                    </div>
                  )}
                </div>

                <VariantEditor
                  form={form}
                  setForm={setForm}
                  sizes={form.hasSizes ? (form.sizes || []).filter(x => typeof x === 'string' && x.trim() !== '') : []}
                  onBusyChange={setPackUploading}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminProducts;
