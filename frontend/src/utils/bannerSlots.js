// Where a home promo strip banner sits on the home page. Stored on the banner
// as `homeSlot`; see backend/models/Banner.js.
export const SLOT_TOP = 'after-categories';
export const SLOT_BOTTOM = 'after-all-products';

const SECTION_PREFIX = 'after-section:';

export const sectionSlot = (sectionId) => `${SECTION_PREFIX}${sectionId}`;

export const sectionIdOf = (slot) =>
  typeof slot === 'string' && slot.startsWith(SECTION_PREFIX) ? slot.slice(SECTION_PREFIX.length) : null;

export const slotOf = (banner) => banner.homeSlot || SLOT_TOP;
