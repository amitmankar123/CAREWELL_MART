// Helpers for the category tree from /api/categories: an array of main
// categories, each with its subcategories in `children`. Products link to it
// by code (categoryCode CAT001…, subCategoryCode SUB001…).

const norm = (v) => String(v ?? '').trim().toLowerCase();

// A URL value may be a slug (current links), a code, or a name (older links).
const matches = (cat, key) => {
  const k = norm(key);
  return Boolean(k) && (cat.slug === k || norm(cat.code) === k || norm(cat.name) === k);
};

export const findCategory = (categories, key) => (key ? categories.find((c) => matches(c, key)) || null : null);

export const findSubCategory = (category, key) => (category && key ? (category.children || []).find((s) => matches(s, key)) || null : null);

export const inCategory = (product, category) => Boolean(category) && product.categoryCode === category.code;

export const inSubCategory = (product, sub) => Boolean(sub) && product.subCategoryCode === sub.code;

export const categoryLink = (category, sub) => {
  if (!category) return '/shop';
  return `/shop?category=${encodeURIComponent(category.slug)}${sub ? `&sub=${encodeURIComponent(sub.slug)}` : ''}`;
};

// Link for a product's own category path, from the codes on the product.
export const productCategoryLinks = (categories, product) => {
  const main = categories.find((c) => c.code === product.categoryCode) || null;
  const sub = main ? (main.children || []).find((s) => s.code === product.subCategoryCode) || null : null;
  return { main, sub, mainLink: main ? categoryLink(main) : null, subLink: main && sub ? categoryLink(main, sub) : null };
};
