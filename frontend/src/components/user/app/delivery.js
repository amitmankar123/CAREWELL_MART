/** Short "Ramesh · 560034" label for the delivery chip, derived from the profile. */
export const deliveryLabel = (user) => {
  if (!user) return null;
  const first = (user.name || '').trim().split(/\s+/)[0];
  const pin = user.pincode || (String(user.address || '').match(/\b\d{6}\b/) || [])[0];
  const name = first && first !== 'Valued' ? first : 'You';
  return pin ? `${name} · ${pin}` : name;
};
