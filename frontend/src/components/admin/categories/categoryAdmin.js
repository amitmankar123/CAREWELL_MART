import { useCallback, useEffect, useState } from 'react';
import { useShop } from '../../../context/ShopContext';
import api from '../../../utils/api';

// The three levels of the category tree, as the admin names them. The codes
// (CAT / SUB / CHD) are older than these names and never change.
export const LEVELS = {
  1: { key: 'header', label: 'Header Category', plural: 'Header Categories', path: '/admin/categories/header', placeholder: 'e.g. Medical Equipment' },
  2: { key: 'main', label: 'Main Category', plural: 'Main Categories', path: '/admin/categories/main', placeholder: 'e.g. Nebulizers' },
  3: { key: 'sub', label: 'Subcategory', plural: 'Subcategories', path: '/admin/categories/sub', placeholder: 'e.g. Compressor Nebulizers' },
};

export const errorText = (err, fallback) => err.response?.data?.message || err.message || fallback;

// Every category of the tree in tree order, each with its header and main
// category (when it has them).
export const flattenTree = (tree) => {
  const out = [];
  tree.forEach((h) => {
    out.push({ ...h, level: 1, header: null, main: null });
    (h.children || []).forEach((m) => {
      out.push({ ...m, level: 2, header: h, main: null });
      (m.children || []).forEach((s) => out.push({ ...s, level: 3, header: h, main: m }));
    });
  });
  return out;
};

export const countLevels = (tree) => {
  const all = flattenTree(tree);
  const n = (level) => all.filter((c) => c.level === level).length;
  return { header: n(1), main: n(2), sub: n(3), total: all.length };
};

export const matchesQuery = (cat, q) => !q
  || cat.name.toLowerCase().includes(q)
  || cat.code.toLowerCase().includes(q)
  || (cat.slug || '').includes(q);

// Data and actions shared by the category screens: the admin tree from the
// shop context, product counts from the server, and the changes the admin can
// make. Every change reloads both.
export const useCategoryAdmin = () => {
  const { categories, fetchData } = useShop();
  const [summary, setSummary] = useState(null);
  const [busy, setBusy] = useState(null);

  const loadSummary = useCallback(async () => {
    try {
      const res = await api.get('/categories/admin/summary');
      setSummary(res.data?.data || null);
    } catch {
      // Without the summary the screens just show no product counts.
    }
  }, []);

  useEffect(() => { loadSummary(); }, [loadSummary]);

  const refresh = useCallback(() => Promise.all([fetchData(), loadSummary()]), [fetchData, loadSummary]);

  const run = async (key, fn, fallback) => {
    setBusy(key);
    try {
      await fn();
      await refresh();
    } catch (err) {
      alert(errorText(err, fallback));
    } finally {
      setBusy(null);
    }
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

  // Moves one category up or down among its siblings (all of them are sent).
  const reorder = (siblings, index, delta) => {
    const codes = siblings.map((s) => s.code);
    const [item] = codes.splice(index, 1);
    codes.splice(index + delta, 0, item);
    run(`move-${item}`, () => api.patch('/categories/reorder', { codes }), 'Could not change the order.');
  };

  return {
    categories,
    busy,
    refresh,
    toggleVisible,
    remove,
    reorder,
    productCount: (code) => summary?.products?.[code] || 0,
  };
};
