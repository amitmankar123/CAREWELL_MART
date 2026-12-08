// Offer sections hold product ids in display order. Map them onto the
// products the storefront already has; hidden or deleted ones drop out.
export const sectionProducts = (section, products) => {
  const byId = new Map(products.map((p) => [String(p._id), p]));
  return (section.products || []).map((id) => byId.get(String(id))).filter(Boolean);
};

// Sections for one placement that still have something to show.
export const sectionsFor = (sections, placement, products) => sections
  .filter((s) => s.placement === placement || s.placement === 'both')
  .map((s) => ({ ...s, items: sectionProducts(s, products) }))
  .filter((s) => s.items.length > 0);
