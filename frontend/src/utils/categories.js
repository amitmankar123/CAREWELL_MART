// Helpers for the category tree from /api/categories: an array of main
// categories, each with its subcategories in `children`, and each subcategory
// with its child categories in `children` (often none). Products link to it by
// code (categoryCode CAT001…, subCategoryCode SUB001…, and optionally
// childCategoryCode CHD001…).

const norm = (v) => String(v ?? '').trim().toLowerCase();

// A URL value may be a slug (current links), a code, or a name (older links).
const matches = (cat, key) => {
  const k = norm(key);
  return Boolean(k) && (cat.slug === k || norm(cat.code) === k || norm(cat.name) === k);
};

export const findCategory = (categories, key) => (key ? categories.find((c) => matches(c, key)) || null : null);

export const findSubCategory = (category, key) => (category && key ? (category.children || []).find((s) => matches(s, key)) || null : null);

export const findChildCategory = (sub, key) => findSubCategory(sub, key);

export const inCategory = (product, category) => Boolean(category) && product.categoryCode === category.code;

export const inSubCategory = (product, sub) => Boolean(sub) && product.subCategoryCode === sub.code;

export const inChildCategory = (product, child) => Boolean(child) && product.childCategoryCode === child.code;

export const categoryLink = (category, sub, child) => {
  if (!category) return '/shop';
  let link = `/shop?category=${encodeURIComponent(category.slug)}`;
  if (sub) link += `&sub=${encodeURIComponent(sub.slug)}`;
  if (sub && child) link += `&child=${encodeURIComponent(child.slug)}`;
  return link;
};

// Link for a product's own category path, from the codes on the product.
export const productCategoryLinks = (categories, product) => {
  const main = categories.find((c) => c.code === product.categoryCode) || null;
  const sub = main ? (main.children || []).find((s) => s.code === product.subCategoryCode) || null : null;
  const child = sub && product.childCategoryCode ? (sub.children || []).find((c) => c.code === product.childCategoryCode) || null : null;
  return {
    main,
    sub,
    child,
    mainLink: main ? categoryLink(main) : null,
    subLink: main && sub ? categoryLink(main, sub) : null,
    childLink: main && sub && child ? categoryLink(main, sub, child) : null,
  };
};
