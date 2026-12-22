/** Short "Ramesh · 560034" or "Koramangala · 560034" label for the delivery chip. */
export const deliveryLabel = (user, selectedLocation = null) => {
  if (selectedLocation) {
    const place = selectedLocation.area || selectedLocation.city;
    const pin = selectedLocation.pincode;
    if (place && pin) return `${place} · ${pin}`;
    if (place || pin) return place || pin;
  }
  if (!user) return null;
  const first = (user.name || '').trim().split(/\s+/)[0];
  const pin = user.pincode || (String(user.address || '').match(/\b\d{6}\b/) || [])[0];
  const name = first && first !== 'Valued' ? first : 'You';
  return pin ? `${name} · ${pin}` : name;
};

/**
 * "Hyderabad - 500083" for the home "Deliver to" strip. Uses the quick-commerce
 * location picker selection first, then falls back to the saved profile address.
 */
export const deliveryPlace = (user, selectedLocation = null) => {
  if (selectedLocation) {
    const place = selectedLocation.area || selectedLocation.city;
    const pin = selectedLocation.pincode;
    if (place && pin) return `${place} - ${pin}`;
    if (place || pin) return place || pin;
  }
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
