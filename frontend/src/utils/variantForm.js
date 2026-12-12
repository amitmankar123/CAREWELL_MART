/**
 * Helpers for the admin variant editor (components/admin/VariantEditor.jsx).
 * In the form, prices sit in an object keyed by variantKey(size, colour, pack).
 */

export const variantKey = (size, color, pack) => JSON.stringify([size || null, color || null, pack || null]);

let packSeq = 0;
export const newPackUid = () => `pk${Date.now().toString(36)}${(packSeq++).toString(36)}`;

/** The label a pack is saved under: what was typed, else its count. */
export const packLabelOf = (pack) => String(pack?.label ?? '').trim() || String(pack?.count ?? '').trim();

export const isVariantForm = (form) => (form.hasPacks && form.packs.length > 0) || !!form.hasColors;

/** Every combination the form currently describes, as [size, color, pack]. */
export const combosOf = (form, sizes) => {
  const sizeAxis = sizes.length ? sizes : [null];
  const colorAxis = form.hasColors && form.colors.length ? form.colors : [null];
  const packAxis = form.hasPacks && form.packs.length ? form.packs.map(packLabelOf) : [null];
  const out = [];
  for (const color of colorAxis) for (const size of sizeAxis) for (const pack of packAxis) out.push([size, color, pack]);
  return out;
};
