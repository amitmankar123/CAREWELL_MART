import api from './api';

// Looks up an Indian pincode with the free India Post API (api.postalpincode.in),
// the same source checkout uses to fill city, district and state.
// Returns { city, district, state }, or null if the pincode does not exist.
// Throws if the lookup itself fails (network error).
export const lookupPincode = async (pin) => {
  const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
  const data = await res.json();
  const record = data?.[0];
  const office = record?.PostOffice?.[0];
  if (record?.Status !== 'Success' || !office) return null;
  return {
    city: office.Block && office.Block !== 'NA' ? office.Block : office.Name || '',
    district: office.District || '',
    state: office.State || '',
  };
};

// Whether the admin has added this pincode under Service Locations.
// Returns true / false, or null if the check could not be made.
export const isPincodeServiceable = async (pin) => {
  try {
    const res = await api.get(`/locations/check/${pin}`);
    return Boolean(res.data?.data?.serviceable);
  } catch {
    return null;
  }
};
