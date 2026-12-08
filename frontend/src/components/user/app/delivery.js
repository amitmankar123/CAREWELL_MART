/** Short "Ramesh · 560034" label for the delivery chip, derived from the profile. */
export const deliveryLabel = (user) => {
  if (!user) return null;
  const first = (user.name || '').trim().split(/\s+/)[0];
  const pin = user.pincode || (String(user.address || '').match(/\b\d{6}\b/) || [])[0];
  const name = first && first !== 'Valued' ? first : 'You';
  return pin ? `${name} · ${pin}` : name;
};

/**
 * "Hyderabad - 500083" for the home "Deliver to" strip. The profile keeps the
 * address as one string ("street, city, state, 500083"), so the city is taken
 * as the part just before the state.
 */
export const deliveryPlace = (user) => {
  if (!user) return null;
  const address = String(user.address || '');
  const pin = user.pincode || (address.match(/\b\d{6}\b/) || [])[0];
  const parts = address
    .replace(/\b\d{6}\b/g, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const city = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
  if (city && pin) return `${city} - ${pin}`;
  return city || pin || null;
};
