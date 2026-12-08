/**
 * Per-size pricing. A product may carry `sizePrices: [{ size, price }]`; any
 * size without an entry sells at the product's main `price`. The server applies
 * the same rule in backend/utils/orderPricing.js, so keep the two in step.
 */

export const sizePriceFor = (product, size) => {
  const entry = size && Array.isArray(product?.sizePrices)
    ? product.sizePrices.find((sp) => sp.size === size)
    : null;
  return Number(entry ? entry.price : product?.price) || 0;
};

/** Lowest and highest price across the product's sizes (main price if it has none). */
export const sizePriceRange = (product) => {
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
