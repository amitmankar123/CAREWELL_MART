/**
 * Product pricing by the options a buyer picks.
 *
 * Two kinds of product:
 * - Variant product: it has packs (unit counts), or its colour option is on.
 *   Every Size × Pack × Colour combination is a row in `product.variants` with
 *   its own price, MRP (oldPrice) and stock.
 * - Other products: `sizePrices: [{ size, price }]`; any size without an entry
 *   sells at the main `price`.
 *
 * The server applies the same rules in backend/utils/variants.js and
 * backend/utils/orderPricing.js, so keep them in step.
 */

export const usesVariants = (product) =>
  (Array.isArray(product?.packs) && product.packs.length > 0) ||
  (!!product?.hasColors && Array.isArray(product?.colors) && product.colors.length > 0);

export const productColors = (product) =>
  (product?.hasColors && Array.isArray(product?.colors) ? product.colors : []);

export const productPacks = (product) => (Array.isArray(product?.packs) ? product.packs : []);

export const findVariant = (product, { size, pack, color } = {}) =>
  (Array.isArray(product?.variants) ? product.variants : []).find((v) =>
    (v.size || null) === (size || null) &&
    (v.pack || null) === (pack || null) &&
    (v.color || null) === (color || null)
  ) || null;

export const sizePriceFor = (product, size) => {
  const entry = size && Array.isArray(product?.sizePrices)
    ? product.sizePrices.find((sp) => sp.size === size)
    : null;
  return Number(entry ? entry.price : product?.price) || 0;
};

/** A cart line's choices. */
export const lineChoice = (item) => ({
  size: item?.selectedSize || null,
  pack: item?.selectedPack || null,
  color: item?.selectedColor || null,
});

/**
 * The price for a set of choices, or null when a variant product has no such
 * combination (it was removed, or the choice is not complete yet).
 */
export const priceForChoice = (product, choice = {}) => {
  if (usesVariants(product)) {
    const v = findVariant(product, choice);
    return v ? Number(v.price) || 0 : null;
  }
  return sizePriceFor(product, choice.size);
};

/** The photo for a chosen pack: the pack's first photo, else the main one. */
export const imageForPack = (product, packLabel) => {
  const pack = productPacks(product).find((p) => p.label === packLabel);
  return (pack?.images && pack.images[0]) || product?.image;
};

/** Lowest and highest price across the product's options (main price if it has none). */
export const sizePriceRange = (product) => {
  if (usesVariants(product)) {
    const prices = (product.variants || []).map((v) => Number(v.price) || 0);
    if (prices.length === 0) {
      const p = Number(product?.price) || 0;
      return { min: p, max: p, varies: false };
    }
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return { min, max, varies: min !== max };
  }
  const sizes = Array.isArray(product?.sizes) ? product.sizes : [];
  if (sizes.length === 0) {
    const p = Number(product?.price) || 0;
    return { min: p, max: p, varies: false };
  }
  const prices = sizes.map((s) => sizePriceFor(product, s));
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return { min, max, varies: min !== max };
};

/** True when the buyer has to pick something before adding to the cart. */
export const needsChoice = (product) =>
  usesVariants(product) || (Array.isArray(product?.sizes) && product.sizes.length > 0);

/** Same cart line: same product and the same size, pack and colour. */
export const sameLine = (a, b) =>
  a?._id === b?._id &&
  (a?.selectedSize || null) === (b?.selectedSize || null) &&
  (a?.selectedPack || null) === (b?.selectedPack || null) &&
  (a?.selectedColor || null) === (b?.selectedColor || null);

export const lineKey = (item) =>
  [item?._id, item?.selectedSize || '', item?.selectedColor || '', item?.selectedPack || ''].join('|');

/**
 * Short description of the chosen options, e.g. "Size: M · Blue · Pack of 20".
 * Takes a cart line (selectedSize/selectedPack/selectedColor/packCount) or an
 * order item (size/pack/color/packCount).
 */
export const choiceSummary = (item) => {
  const size = item?.selectedSize || item?.size;
  const color = item?.selectedColor || item?.color;
  const pack = item?.selectedPack || item?.pack;
  const count = Number(item?.packCount) || 0;
  const packText = pack
    ? (String(pack) === String(count) || !count ? `Pack of ${pack}` : `Pack: ${pack} (${count} items)`)
    : null;
  return [size && `Size: ${size}`, color, packText].filter(Boolean).join(' · ');
};
