import {
  FiRefreshCw,
  FiCreditCard,
  FiTruck,
  FiAward,
  FiPackage,
  FiShield,
  FiLock,
  FiCheckCircle,
  FiClock,
  FiStar,
  FiTag,
  FiZap,
} from 'react-icons/fi';

export const BADGE_ICON_OPTIONS = [
  { key: 'refresh', label: 'Return / Exchange', Icon: FiRefreshCw },
  { key: 'cod', label: 'Pay on Delivery', Icon: FiCreditCard },
  { key: 'truck', label: 'Delivery Truck', Icon: FiTruck },
  { key: 'award', label: 'Award / Trophy', Icon: FiAward },
  { key: 'package', label: 'Box / Fulfilled', Icon: FiPackage },
  { key: 'shield', label: 'Genuine Shield', Icon: FiShield },
  { key: 'lock', label: 'Secure Lock', Icon: FiLock },
  { key: 'check', label: 'Verified Check', Icon: FiCheckCircle },
  { key: 'clock', label: 'Fast / Time', Icon: FiClock },
  { key: 'star', label: 'Top Rated Star', Icon: FiStar },
  { key: 'tag', label: 'Offer Tag', Icon: FiTag },
  { key: 'zap', label: 'Express Zap', Icon: FiZap },
];

const ICON_MAP = Object.fromEntries(BADGE_ICON_OPTIONS.map(({ key, Icon }) => [key, Icon]));

export const getBadgeIcon = (iconKey) => ICON_MAP[iconKey] || FiCheckCircle;

export const returnDaysOf = (product) => (product?.returnWindowDays > 0 ? product.returnWindowDays : 0);

const formatBadgeText = (text, product, settings) => {
  const days = returnDaysOf(product);
  const est = (settings?.estDeliveryDays || '3-5 business days').toLowerCase();
  return String(text || '')
    .replace(/\{days\}/gi, days ? String(days) : '')
    .replace(/\{estDeliveryDays\}/gi, est)
    .replace(/\s{2,}/g, ' ')
    .trim();
};

/**
 * Returns the ordered list of badges to render for a product on the storefront.
 * - If product.badges is an array, shows exactly the active badges selected by admin (even if []).
 * - If product.badges is undefined/null (older product), falls back to active badges marked isDefault.
 */
export const resolveProductBadges = (product, catalogBadges, settings) => {
  const active = (Array.isArray(catalogBadges) ? catalogBadges : [])
    .filter((b) => b && b.isActive !== false)
    .slice()
    .sort((a, b) => (a.sortOrder ?? 100) - (b.sortOrder ?? 100));

  let picked;
  if (Array.isArray(product?.badges)) {
    const selectedIds = new Set(
      product.badges.map((id) => (typeof id === 'object' && id?._id ? String(id._id) : String(id)))
    );
    picked = active.filter((b) => selectedIds.has(String(b._id)));
  } else {
    picked = active.filter((b) => b.isDefault);
  }

  return picked
    .map((b) => {
      if (b.dynamicType === 'cod' && settings?.isCodEnabled === false) return null;

      if (b.dynamicType === 'return_window') {
        const days = returnDaysOf(product);
        if (days > 0) {
          const label = formatBadgeText(b.label, product, settings);
          return {
            key: String(b._id),
            icon: b.icon,
            iconImage: b.iconImage || '',
            label,
            title: formatBadgeText(b.title || label, product, settings),
            description: formatBadgeText(b.description, product, settings),
          };
        }
        return {
          key: String(b._id),
          icon: b.icon,
          iconImage: b.iconImage || '',
          label: 'Returns not available',
          title: 'No returns',
          description: 'This product cannot be returned once it is delivered. Please check the details before you order.',
        };
      }

      const label = formatBadgeText(b.label, product, settings);
      return {
        key: String(b._id),
        icon: b.icon,
        iconImage: b.iconImage || '',
        label,
        title: formatBadgeText(b.title || label, product, settings),
        description: formatBadgeText(b.description, product, settings),
      };
    })
    .filter(Boolean);
};
