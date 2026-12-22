import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  FiX,
  FiCrosshair,
  FiCheckCircle,
  FiAlertCircle,
  FiLoader,
  FiTrash2,
  FiPlus,
  FiHome,
  FiBriefcase,
  FiMapPin,
  FiChevronLeft,
  FiChevronRight,
  FiTruck,
  FiClock,
  FiShield,
} from 'react-icons/fi';
import { HiMapPin } from 'react-icons/hi2';
import { useShop } from '../../../context/ShopContext';
import { isPincodeServiceable } from '../../../utils/pincodeLookup';

const cleanPin = (raw) => String(raw || '').replace(/\D/g, '').slice(0, 6);

const reverseGeocode = async (lat, lon) => {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&addressdetails=1`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Could not resolve your address.');
  const data = await res.json();
  const addr = data?.address || {};
  const pincode = cleanPin(addr.postcode);
  const area = addr.suburb || addr.neighbourhood || addr.quarter || addr.city_district || '';
  const city = addr.city || addr.town || addr.village || addr.state_district || addr.county || '';
  const district = addr.state_district || addr.county || city;
  const state = addr.state || '';
  return { area, city, district, state, pincode, displayName: data?.display_name || '' };
};

const LABELS = [
  { id: 'Home', icon: FiHome },
  { id: 'Work', icon: FiBriefcase },
  { id: 'Other', icon: FiMapPin },
];

const EMPTY_FORM = {
  label: 'Home',
  line1: '',
  area: '',
  city: '',
  state: '',
  pincode: '',
};

const LocationModal = () => {
  const navigate = useNavigate();
  const {
    isLocationModalOpen,
    closeLocationModal,
    selectedLocation,
    setDeliveryLocation,
    clearDeliveryLocation,
    isAuthenticated,
    user,
  } = useShop();

  const [mode, setMode] = useState('select'); // 'select' | 'add'
  const [detecting, setDetecting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const hasLocation = Boolean(
    selectedLocation?.pincode ||
    selectedLocation?.city ||
    user?.pincode ||
    String(user?.address || '').trim()
  );
  const canDismiss = hasLocation;

  useEffect(() => {
    if (!isLocationModalOpen) return;
    setMode('select');
    setError('');
    setPreview(null);
    setForm(EMPTY_FORM);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape' && canDismiss) closeLocationModal(true);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isLocationModalOpen, canDismiss, closeLocationModal]);

  if (!isLocationModalOpen) return null;

  const handleUseCurrentLocation = () => {
    setError('');
    setPreview(null);
    if (!navigator.geolocation) {
      setError('Location detection is not supported in this browser.');
      return;
    }

    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const place = await reverseGeocode(latitude, longitude);
          const serviceable = place.pincode.length === 6
            ? await isPincodeServiceable(place.pincode)
            : null;
          setPreview({
            pincode: place.pincode,
            area: place.area,
            city: place.city,
            district: place.district,
            state: place.state,
            serviceable,
            source: 'gps',
            lat: latitude,
            lng: longitude,
          });
        } catch {
          setError('We found your coordinates, but could not fetch the address. Please try again or add a new address.');
        } finally {
          setDetecting(false);
        }
      },
      (err) => {
        setDetecting(false);
        if (err.code === 1) {
          setError('Location permission was denied. Please allow location access in your browser or add a new address below.');
        } else if (err.code === 3) {
          setError('Location request timed out. Please try again or add a new address below.');
        } else {
          setError('Could not detect your current location. Please try again or add a new address below.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    setError('');
    const line1 = form.line1.trim();
    const area = form.area.trim();
    const city = form.city.trim();
    const state = form.state.trim();
    const pincode = cleanPin(form.pincode);

    if (!line1) {
      setError('Please enter your house/flat number or building name.');
      return;
    }
    if (!city) {
      setError('Please enter your city.');
      return;
    }
    if (pincode.length !== 6) {
      setError('Please enter a valid 6-digit pincode.');
      return;
    }

    setSaving(true);
    try {
      const serviceable = await isPincodeServiceable(pincode);
      setDeliveryLocation({
        label: form.label,
        line1,
        area: area || city,
        city,
        district: city,
        state,
        pincode,
        serviceable,
        source: 'manual',
        updatedAt: Date.now(),
      });
      closeLocationModal(true);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirm = () => {
    if (!preview) return;
    setDeliveryLocation({ ...preview, updatedAt: Date.now() });
    closeLocationModal(true);
  };

  const handleClear = () => {
    clearDeliveryLocation();
    setPreview(null);
    setError('');
  };

  const handleManageProfile = () => {
    closeLocationModal(true);
    navigate(isAuthenticated ? '/profile' : '/login');
  };

  const locationSummary = (loc) => {
    const parts = [loc.line1, loc.area, loc.city, loc.state].filter(Boolean);
    const unique = parts.filter((p, i) => parts.indexOf(p) === i);
    return unique.join(', ');
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-modal-title"
      onClick={(e) => { if (e.target === e.currentTarget && canDismiss) closeLocationModal(true); }}
    >
      <div className="w-full sm:max-w-[560px] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Grab handle on mobile */}
        <div className="sm:hidden flex justify-center pt-3 pb-1 shrink-0">
          <div className="w-12 h-1.5 rounded-full bg-line-strong" />
        </div>

        {/* Header */}
        <div className="px-6 sm:px-7 pt-4 sm:pt-6 pb-5 flex items-start justify-between gap-4 border-b border-line bg-gradient-to-br from-[#F4F8FF] to-white shrink-0">
          <div className="flex items-start gap-3.5 min-w-0">
            {mode === 'add' ? (
              <button
                type="button"
                onClick={() => { setMode('select'); setError(''); }}
                aria-label="Back to location options"
                className="w-11 h-11 rounded-2xl bg-white border border-line text-ink flex items-center justify-center shrink-0 hover:bg-surface transition-colors"
              >
                <FiChevronLeft size={22} />
              </button>
            ) : (
              <div className="w-12 h-12 rounded-2xl bg-primary text-white flex items-center justify-center shrink-0 shadow-sm">
                <HiMapPin size={26} />
              </div>
            )}
            <div className="min-w-0">
              <h2 id="location-modal-title" className="text-[20px] sm:text-[22px] font-extrabold text-ink leading-tight">
                {mode === 'add' ? 'Add new address' : 'Where should we deliver?'}
              </h2>
              <p className="text-[13.5px] sm:text-[14px] text-ink-muted mt-1 leading-snug">
                {mode === 'add'
                  ? 'Enter your complete delivery address details below.'
                  : canDismiss
                    ? 'Set your location for accurate delivery times & product availability.'
                    : 'Please add or detect your delivery address to continue.'}
              </p>
            </div>
          </div>
          {canDismiss && (
            <button
              type="button"
              onClick={() => closeLocationModal(true)}
              aria-label="Close location popup"
              className="w-9 h-9 -mr-1 -mt-0.5 rounded-full flex items-center justify-center text-ink-muted hover:text-ink hover:bg-white transition-colors shrink-0"
            >
              <FiX size={22} />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-6 sm:p-7 overflow-y-auto space-y-4">
          {mode === 'select' ? (
            <>
              {/* Quick-commerce GPS action card */}
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                disabled={detecting}
                className="w-full flex items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-primary text-white hover:bg-primary/90 active:scale-[0.99] transition-all disabled:opacity-75 shadow-sm text-left"
              >
                <span className="flex items-center gap-3.5 min-w-0">
                  <span className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    {detecting ? (
                      <FiLoader size={22} className="animate-spin" />
                    ) : (
                      <FiCrosshair size={22} />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[16px] font-extrabold leading-tight">
                      {detecting ? 'Detecting your location…' : 'Use current location'}
                    </span>
                    <span className="block text-[12.5px] text-white/85 mt-0.5">
                      {detecting ? 'Fetching your area using device GPS' : 'Automatically detect using GPS'}
                    </span>
                  </span>
                </span>
                <span className="text-[11.5px] font-bold bg-white/20 px-2.5 py-1 rounded-full shrink-0 tracking-wide">
                  GPS
                </span>
              </button>

              {/* Add new address action card */}
              <button
                type="button"
                onClick={() => { setMode('add'); setError(''); setPreview(null); }}
                className="w-full flex items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-white border-2 border-line hover:border-primary/40 hover:bg-primary-soft/30 active:scale-[0.99] transition-all text-left group"
              >
                <span className="flex items-center gap-3.5 min-w-0">
                  <span className="w-11 h-11 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-white transition-colors">
                    <FiPlus size={22} strokeWidth={2.5} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[16px] font-extrabold text-ink leading-tight">
                      Add new address
                    </span>
                    <span className="block text-[12.5px] text-ink-muted mt-0.5">
                      Enter house no., street, city &amp; landmark
                    </span>
                  </span>
                </span>
                <FiChevronRight size={20} className="text-ink-faint group-hover:text-primary shrink-0 transition-colors" />
              </button>

              {/* Error alert */}
              {error && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13.5px] leading-snug">
                  <FiAlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Result preview */}
              {preview && (
                <div
                  className={`rounded-2xl border p-4 space-y-3 ${
                    preview.serviceable === false
                      ? 'bg-amber-50/70 border-amber-200'
                      : 'bg-emerald-50/70 border-emerald-200'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {preview.serviceable === false ? (
                      <FiAlertCircle size={20} className="text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <FiCheckCircle size={20} className="text-ok shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="text-[15px] font-extrabold text-ink">
                        {locationSummary(preview) || 'Detected location'}
                        {preview.pincode ? ` - ${preview.pincode}` : ''}
                      </p>
                      <p
                        className={`text-[13px] font-medium mt-0.5 ${
                          preview.serviceable === false ? 'text-amber-800' : 'text-emerald-800'
                        }`}
                      >
                        {preview.serviceable === true && 'Great news! We deliver to this location.'}
                        {preview.serviceable === false && "We don't deliver to this area yet, but you can still browse our catalog."}
                        {preview.serviceable === null && 'Location detected. Confirm to set your delivery area.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleConfirm}
                    className="w-full h-11 rounded-xl bg-ink text-white text-[14.5px] font-bold hover:bg-ink-soft transition-colors"
                  >
                    Confirm this location
                  </button>
                </div>
              )}

              {/* Saved/current location card */}
              {(selectedLocation || user?.address) && !preview && (
                <div className="rounded-2xl bg-surface/80 border border-line p-4 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <FiMapPin size={18} className="text-primary shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[12px] font-bold uppercase tracking-wider text-ink-muted">
                        {selectedLocation?.label ? `${selectedLocation.label} · Current` : 'Current location'}
                      </p>
                      <p className="text-[14px] font-bold text-ink mt-0.5 break-words">
                        {selectedLocation
                          ? `${locationSummary(selectedLocation)}${selectedLocation.pincode ? ` - ${selectedLocation.pincode}` : ''}`
                          : user.address}
                      </p>
                    </div>
                  </div>
                  {selectedLocation ? (
                    <button
                      type="button"
                      onClick={handleClear}
                      className="inline-flex items-center gap-1 text-[13px] text-red-600 font-semibold hover:text-red-700 shrink-0"
                    >
                      <FiTrash2 size={14} /> Clear
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleManageProfile}
                      className="text-[13px] font-bold text-primary hover:underline shrink-0"
                    >
                      Edit
                    </button>
                  )}
                </div>
              )}

              {/* Reassurance strip */}
              <div className="pt-3 border-t border-line grid grid-cols-3 gap-2 text-center">
                <div className="flex flex-col items-center gap-1 text-ink-muted">
                  <FiTruck size={18} className="text-primary" />
                  <span className="text-[11.5px] font-semibold">Doorstep delivery</span>
                </div>
                <div className="flex flex-col items-center gap-1 text-ink-muted">
                  <FiClock size={18} className="text-primary" />
                  <span className="text-[11.5px] font-semibold">Accurate ETA</span>
                </div>
                <div className="flex flex-col items-center gap-1 text-ink-muted">
                  <FiShield size={18} className="text-primary" />
                  <span className="text-[11.5px] font-semibold">Safe &amp; verified</span>
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleSaveAddress} className="space-y-4">
              {/* Save as label */}
              <div>
                <label className="block text-[12.5px] font-bold text-ink-soft mb-2">Save address as</label>
                <div className="flex gap-2">
                  {LABELS.map(({ id, icon: Icon }) => {
                    const active = form.label === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, label: id }))}
                        className={`flex-1 h-10 rounded-xl border text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                          active
                            ? 'bg-primary text-white border-primary'
                            : 'bg-white text-ink-soft border-line-strong hover:bg-surface'
                        }`}
                      >
                        <Icon size={15} /> {id}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-bold text-ink-soft mb-1.5">
                  House / Flat / Building No. *
                </label>
                <input
                  type="text"
                  value={form.line1}
                  onChange={(e) => setForm((f) => ({ ...f, line1: e.target.value }))}
                  placeholder="e.g. Flat 204, Shanti Apartments"
                  className="w-full h-11 px-3.5 rounded-xl border border-line-strong bg-surface/40 text-[14.5px] text-ink focus:outline-none focus:border-primary focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-bold text-ink-soft mb-1.5">
                  Area / Street / Landmark
                </label>
                <input
                  type="text"
                  value={form.area}
                  onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
                  placeholder="e.g. Vijay Nagar, Near City Mall"
                  className="w-full h-11 px-3.5 rounded-xl border border-line-strong bg-surface/40 text-[14.5px] text-ink focus:outline-none focus:border-primary focus:bg-white transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[12.5px] font-bold text-ink-soft mb-1.5">City *</label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                    placeholder="e.g. Indore"
                    className="w-full h-11 px-3.5 rounded-xl border border-line-strong bg-surface/40 text-[14.5px] text-ink focus:outline-none focus:border-primary focus:bg-white transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[12.5px] font-bold text-ink-soft mb-1.5">State</label>
                  <input
                    type="text"
                    value={form.state}
                    onChange={(e) => setForm((f) => ({ ...f, state: e.target.value }))}
                    placeholder="e.g. Madhya Pradesh"
                    className="w-full h-11 px-3.5 rounded-xl border border-line-strong bg-surface/40 text-[14.5px] text-ink focus:outline-none focus:border-primary focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-bold text-ink-soft mb-1.5">Pincode *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={form.pincode}
                  onChange={(e) => setForm((f) => ({ ...f, pincode: cleanPin(e.target.value) }))}
                  placeholder="6-digit pincode"
                  className="w-full h-11 px-3.5 rounded-xl border border-line-strong bg-surface/40 text-[14.5px] text-ink tabular focus:outline-none focus:border-primary focus:bg-white transition-colors"
                />
              </div>

              {error && (
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] leading-snug">
                  <FiAlertCircle size={17} className="shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full h-12 rounded-xl bg-primary text-white text-[15px] font-extrabold hover:bg-primary/90 active:scale-[0.99] transition-all disabled:opacity-70 inline-flex items-center justify-center gap-2"
              >
                {saving ? <FiLoader size={18} className="animate-spin" /> : 'Save & deliver here'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default LocationModal;
