import React, { useState, useEffect } from 'react';
import { useShop } from '../../context/ShopContext';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  FiPackage, FiHeart, FiTag, FiHelpCircle, FiMapPin, FiCreditCard, FiTruck, FiType,
  FiFileText, FiInfo, FiPhone, FiBookOpen, FiLogOut, FiTrash2, FiEdit2, FiCheckCircle, FiChevronRight
} from 'react-icons/fi';
import api from '../../utils/api';
import { takeCartPaidNote } from '../../utils/paidCart';
import { Sheet, Spinner, formatINR } from './app/ui';
import { lookupPincode, isPincodeServiceable } from '../../utils/pincodeLookup';

const ADDRESS_KEYS = ['address', 'landmark', 'pincode', 'city', 'district', 'state'];

const formatAddress = (u) =>
  [u?.address, u?.landmark, u?.city, u?.district, u?.state].filter(Boolean).join(', ') + (u?.pincode ? ` ${u.pincode}` : '');

const Row = ({ icon: Icon, label, value, to, onClick, right }) => {
  const inner = (
    <>
      <Icon className="text-ink-soft shrink-0" size={22} />
      <span className="flex-1 min-w-0">
        <span className="block text-base text-ink">{label}</span>
        {value && <span className="block text-sm text-ink-muted truncate">{value}</span>}
      </span>
      {right ?? <FiChevronRight className="text-ink-faint shrink-0" size={20} />}
    </>
  );
  const cls = 'w-full flex items-center gap-4 px-4 lg:px-5 py-4 text-left hover:bg-surface transition-colors';
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
};

const Toggle = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={(e) => { e.stopPropagation(); onChange(!checked); }}
    className={`relative w-14 h-8 shrink-0 rounded-full transition-colors ${checked ? 'bg-primary' : 'bg-line-strong'}`}
  >
    <span className={`absolute top-1 left-1 w-6 h-6 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-6' : ''}`} />
  </button>
);

const Profile = () => {
  const { user, setUser, isAuthenticated, isAuthLoading, logout, wishlistCount, emptyCart } = useShop();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const paymentSuccess = searchParams.get('payment') === 'success';
  const paidOrderId = searchParams.get('order');
  const [paidOrder, setPaidOrder] = useState(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [isEditingBank, setIsEditingBank] = useState(false);
  const [isPoliciesOpen, setIsPoliciesOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [totalOrders, setTotalOrders] = useState(0);
  const [saveError, setSaveError] = useState('');
  const [addressErrors, setAddressErrors] = useState({});
  // { kind: 'loading' | 'ok' | 'warn', text } shown under the pincode field
  const [pincodeStatus, setPincodeStatus] = useState(null);
  const [largerText, setLargerText] = useState(() => {
    try { return localStorage.getItem('cwm_larger_text') === '1'; } catch (e) { return false; }
  });
  const [editForm, setEditForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: user?.address || '',
    landmark: user?.landmark || '',
    pincode: user?.pincode || '',
    city: user?.city || '',
    district: user?.district || '',
    state: user?.state || '',
    bankDetails: {
      accountName: user?.bankDetails?.accountName || '',
      bankName: user?.bankDetails?.bankName || '',
      accountNumber: user?.bankDetails?.accountNumber || '',
      ifscCode: user?.bankDetails?.ifscCode || ''
    }
  });

  useEffect(() => {
    if (!isAuthLoading && !isAuthenticated) navigate('/login');
    if (user) {
      setEditForm({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        address: user.address || '',
        landmark: user.landmark || '',
        pincode: user.pincode || '',
        city: user.city || '',
        district: user.district || '',
        state: user.state || '',
        bankDetails: {
          accountName: user.bankDetails?.accountName || '',
          bankName: user.bankDetails?.bankName || '',
          accountNumber: user.bankDetails?.accountNumber || '',
          ifscCode: user.bankDetails?.ifscCode || ''
        }
      });
      // Fetch dynamic order count
      api.get('/orders/my-orders').then(res => {
        if (res.data.status === 'success') {
          const orders = res.data.data.orders;
          setTotalOrders(orders.length);
          // After a gateway payment the order number arrives as ?order=...; pull the
          // matching order so the confirmation can show its id and amount.
          if (paidOrderId) {
            setPaidOrder(orders.find(o => o.orderId === paidOrderId) || null);
          }
        }
      }).catch(err => console.error(err));
    }
  }, [isAuthenticated, isAuthLoading, navigate, user, paidOrderId]);

  // Back from a successful online payment of the cart: those items are bought now.
  useEffect(() => {
    if (paymentSuccess && takeCartPaidNote()) emptyCart();
  }, [paymentSuccess, emptyCart]);

  useEffect(() => {
    document.documentElement.classList.toggle('text-larger', largerText);
    try { localStorage.setItem('cwm_larger_text', largerText ? '1' : '0'); } catch (e) { /* ignore */ }
  }, [largerText]);

  if (isAuthLoading) return <Spinner className="min-h-[60vh]" />;

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleDeleteAccount = async () => {
    setDeleteError('');
    setIsDeletingAccount(true);
    try {
      await api.delete('/users/delete-me');
      emptyCart();
      logout();
      setIsDeleteConfirmOpen(false);
      navigate('/');
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Could not delete your account. Please try again.');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const setAddressField = (key, value) => {
    setEditForm((prev) => ({ ...prev, [key]: value }));
    setAddressErrors((prev) => ({ ...prev, [key]: '' }));
  };

  // Same as checkout: once a full 6-digit pincode is typed, fill city, district and state.
  const handlePincodeChange = async (raw) => {
    const pin = raw.replace(/\D/g, '').slice(0, 6);
    setAddressField('pincode', pin);
    if (pin.length !== 6) { setPincodeStatus(null); return; }

    setPincodeStatus({ kind: 'loading', text: 'Finding your area…' });
    try {
      const [place, serviceable] = await Promise.all([lookupPincode(pin), isPincodeServiceable(pin)]);
      if (!place) {
        setPincodeStatus({ kind: 'warn', text: 'We could not find this pincode. Please check it.' });
        return;
      }
      setEditForm((prev) => (prev.pincode === pin ? { ...prev, ...place } : prev));
      setAddressErrors((prev) => ({ ...prev, city: '', district: '', state: '' }));
      const where = [place.district, place.state].filter(Boolean).join(', ');
      setPincodeStatus(serviceable === false
        ? { kind: 'warn', text: `${where}. We don't deliver to this pincode yet.` }
        : { kind: 'ok', text: `Detected: ${where}` });
    } catch {
      setPincodeStatus({ kind: 'warn', text: "Couldn't find your area right now. Please type it in." });
    }
  };

  const validateAddress = () => {
    const f = editForm;
    // Clearing every field is allowed: it removes the saved address.
    if (ADDRESS_KEYS.every((k) => !String(f[k] || '').trim())) return true;
    const errs = {};
    if (!f.address.trim()) errs.address = 'Enter your house no., building and street.';
    if (!/^\d{6}$/.test(f.pincode)) errs.pincode = 'Enter a 6-digit pincode.';
    if (!f.city.trim()) errs.city = 'Enter your city or town.';
    if (!f.state.trim()) errs.state = 'Enter your state.';
    setAddressErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async (section) => {
    setSaveError('');
    if (section === 'address' && !validateAddress()) return;
    if (section === 'profile') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!editForm.email || !emailRegex.test(editForm.email)) {
        setSaveError("Enter a valid email address.");
        return;
      }
    }

    try {
      const res = await api.patch('/users/update-me', editForm);
      setUser(res.data.data.user);
      if (section === 'profile') setIsEditingProfile(false);
      if (section === 'address') setIsEditingAddress(false);
      if (section === 'bank') setIsEditingBank(false);
    } catch (err) {
      setSaveError("Couldn't save your changes: " + (err.response?.data?.message || err.message));
    }
  };

  const closeSheets = () => {
    setIsEditingProfile(false); setIsEditingAddress(false); setIsEditingBank(false); setSaveError('');
    setAddressErrors({}); setPincodeStatus(null);
  };

  const initials = (user.name || 'U').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
  const displayName = user.name && user.name !== 'Valued Customer' ? user.name : 'Add your name';
  const maskedPhone = user.phone ? `+91 ${user.phone.slice(0, 2)}XXX XXX${user.phone.slice(-2)}` : '';

  const tiles = [
    { to: '/orders', label: 'Orders', icon: FiPackage, meta: totalOrders ? `${totalOrders}` : null },
    { to: '/wishlist', label: 'Wishlist', icon: FiHeart, meta: wishlistCount ? `${wishlistCount}` : null },
    { to: '/shop?offers=true', label: 'Offers', icon: FiTag },
    { to: '/support', label: 'Help centre', icon: FiHelpCircle },
  ];

  const policies = [
    { to: '/return-policy', label: 'Returns & refunds' },
    { to: '/shipping-policy', label: 'Shipping' },
    { to: '/cancellation-policy', label: 'Cancellations' },
    { to: '/privacy-policy', label: 'Privacy policy' },
    { to: '/terms-conditions', label: 'Terms of use' },
  ];

  const bankSummary = user.bankDetails?.accountNumber
    ? `${user.bankDetails.bankName || 'Bank'} •••• ${user.bankDetails.accountNumber.slice(-4)}`
    : 'Used for refunds on returns';

  return (
    <div className="bg-white min-h-screen">
      <div className="app-container max-w-5xl pt-6 lg:pt-10 pb-8">
        {paymentSuccess && (
          <div className="mb-6 rounded-2xl bg-ok-soft p-5" role="status">
            <p className="flex items-center gap-2 text-lg font-extrabold text-ok"><FiCheckCircle size={22} /> Payment successful</p>
            <dl className="mt-3 grid grid-cols-2 gap-4 text-[15px]">
              <div>
                <dt className="text-ink-muted">Order number</dt>
                <dd className="font-bold text-ink">{paidOrder?.orderId || paidOrderId || '—'}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">Amount paid</dt>
                <dd className="font-bold text-ink">{paidOrder ? formatINR(paidOrder.totalAmount) : '—'}</dd>
              </div>
            </dl>
            <Link to="/orders" className="mt-4 btn-primary btn-sm">View your orders</Link>
          </div>
        )}

        <div className="lg:grid lg:grid-cols-12 lg:gap-8 lg:items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-[140px]">
            {/* Profile header */}
            <div className="flex items-center gap-4">
              <div className="w-[72px] h-[72px] lg:w-20 lg:h-20 shrink-0 rounded-full bg-gradient-to-br from-primary to-primary-dark text-white flex items-center justify-center text-2xl font-extrabold">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-[22px] lg:text-[26px] font-extrabold text-ink truncate">{displayName}</h1>
                <p className="text-[15px] text-ink-muted">{maskedPhone}</p>
              </div>
              <button type="button" onClick={() => setIsEditingProfile(true)} aria-label="Edit profile" className="w-12 h-12 shrink-0 rounded-2xl border border-line-strong flex items-center justify-center text-ink hover:bg-surface">
                <FiEdit2 size={20} />
              </button>
            </div>

            {/* Quick tiles */}
            <div className="mt-6 grid grid-cols-2 gap-3">
              {tiles.map(({ to, label, icon: Icon, meta }) => (
                <Link key={label} to={to} className="flex items-center gap-3 h-16 px-4 rounded-2xl border border-line hover:border-primary transition-colors">
                  <Icon className="text-primary shrink-0" size={22} />
                  <span className="flex-1 text-base font-bold text-ink">{label}</span>
                  {meta && <span className="text-sm font-bold text-ink-muted">{meta}</span>}
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 mt-8 lg:mt-0 -mx-4 sm:mx-0">
            <div className="section-gap sm:hidden" />
            <section className="lg:border lg:border-line lg:rounded-2xl lg:overflow-hidden" aria-label="Account settings">
              <h2 className="px-4 lg:px-5 pt-5 pb-1 text-sm font-bold text-ink-muted">Account settings</h2>
              <Row icon={FiMapPin} label="Saved address" value={formatAddress(user).trim() || 'Add a delivery address'} onClick={() => setIsEditingAddress(true)} />
              <Row icon={FiCreditCard} label="Refund account" value={bankSummary} onClick={() => setIsEditingBank(true)} />
              <Row icon={FiTruck} label="Track an order" to="/track-order" />
              <Row
                icon={FiType}
                label="Larger text"
                value="Easier reading across the app"
                onClick={() => setLargerText((v) => !v)}
                right={<Toggle checked={largerText} onChange={setLargerText} label="Larger text" />}
              />
            </section>

            <div className="section-gap sm:hidden" />
            <section className="lg:mt-6 lg:border lg:border-line lg:rounded-2xl lg:overflow-hidden" aria-label="More">
              <h2 className="px-4 lg:px-5 pt-5 pb-1 text-sm font-bold text-ink-muted">More</h2>
              <Row icon={FiFileText} label="Terms & policies" onClick={() => setIsPoliciesOpen(true)} />
              <Row icon={FiBookOpen} label="Health guides" to="/blog" />
              <Row icon={FiInfo} label="About Carewellmart" to="/about" />
              <Row icon={FiPhone} label="Contact us" to="/contact" />
            </section>

            <div className="section-gap sm:hidden" />
            <div className="px-4 sm:px-0 pt-6">
              <button type="button" onClick={handleLogout} className="btn btn-lg w-full border border-line-strong text-danger hover:bg-danger-soft">
                <FiLogOut size={20} /> Log out
              </button>
              <button
                type="button"
                onClick={() => { setDeleteError(''); setIsDeleteConfirmOpen(true); }}
                className="btn btn-lg w-full mt-3 border border-danger/30 bg-danger-soft/50 text-danger hover:bg-danger hover:text-white transition-colors"
              >
                <FiTrash2 size={20} /> Delete account
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Edit profile */}
      <Sheet
        open={isEditingProfile}
        onClose={closeSheets}
        title="Edit profile"
        footer={<button type="button" onClick={() => handleSave('profile')} className="btn-primary btn-md w-full">Save changes</button>}
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="pf-name" className="field-label">Full name</label>
            <input id="pf-name" type="text" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="field" autoComplete="name" />
          </div>
          <div>
            <label htmlFor="pf-phone" className="field-label">Mobile number</label>
            <input id="pf-phone" type="tel" inputMode="numeric" maxLength={10} value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} className="field" autoComplete="tel-national" />
          </div>
          <div>
            <label htmlFor="pf-email" className="field-label">Email</label>
            <input id="pf-email" type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} className="field" autoComplete="email" placeholder="For invoices and order updates" />
          </div>
          {saveError && <p className="field-error" role="alert">{saveError}</p>}
        </div>
      </Sheet>

      {/* Address */}
      <Sheet
        open={isEditingAddress}
        onClose={closeSheets}
        title="Saved address"
        footer={<button type="button" onClick={() => handleSave('address')} className="btn-primary btn-md w-full">Save address</button>}
      >
        <p className="text-sm text-ink-muted mb-4">Enter your pincode first and we'll fill in the city and state. Checkout uses this address.</p>
        <div className="space-y-4">
          <div>
            <label htmlFor="pf-pincode" className="field-label">Pincode</label>
            <input
              id="pf-pincode"
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              value={editForm.pincode}
              onChange={(e) => handlePincodeChange(e.target.value)}
              className={`field ${addressErrors.pincode ? 'border-danger' : ''}`}
              placeholder="6-digit pincode"
            />
            {addressErrors.pincode && <p className="field-error">{addressErrors.pincode}</p>}
            {!addressErrors.pincode && pincodeStatus && (
              <p className={`mt-1.5 text-[13px] font-medium ${pincodeStatus.kind === 'ok' ? 'text-ok' : pincodeStatus.kind === 'warn' ? 'text-warn' : 'text-ink-muted'}`} role="status">
                {pincodeStatus.text}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              ['city', 'City / town', 'address-level2'],
              ['district', 'District', undefined],
            ].map(([key, label, ac]) => (
              <div key={key}>
                <label htmlFor={`pf-${key}`} className="field-label">{label}</label>
                <input id={`pf-${key}`} type="text" autoComplete={ac} value={editForm[key]} onChange={(e) => setAddressField(key, e.target.value)} className={`field ${addressErrors[key] ? 'border-danger' : ''}`} />
                {addressErrors[key] && <p className="field-error">{addressErrors[key]}</p>}
              </div>
            ))}
          </div>
          <div>
            <label htmlFor="pf-state" className="field-label">State</label>
            <input id="pf-state" type="text" autoComplete="address-level1" value={editForm.state} onChange={(e) => setAddressField('state', e.target.value)} className={`field ${addressErrors.state ? 'border-danger' : ''}`} />
            {addressErrors.state && <p className="field-error">{addressErrors.state}</p>}
          </div>
          <div>
            <label htmlFor="pf-address" className="field-label">House no., building, street, area</label>
            <textarea
              id="pf-address"
              rows={3}
              autoComplete="street-address"
              value={editForm.address}
              onChange={(e) => setAddressField('address', e.target.value)}
              className={`field h-auto py-3 resize-none ${addressErrors.address ? 'border-danger' : ''}`}
              placeholder="e.g. Flat 12, Sai Residency, MG Road"
            />
            {addressErrors.address && <p className="field-error">{addressErrors.address}</p>}
          </div>
          <div>
            <label htmlFor="pf-landmark" className="field-label">Landmark <span className="font-normal text-ink-faint">(optional)</span></label>
            <input id="pf-landmark" type="text" value={editForm.landmark} onChange={(e) => setAddressField('landmark', e.target.value)} className="field" placeholder="Helps the delivery partner find you" />
          </div>
          {saveError && <p className="field-error" role="alert">{saveError}</p>}
        </div>
      </Sheet>

      {/* Bank */}
      <Sheet
        open={isEditingBank}
        onClose={closeSheets}
        title="Refund account"
        footer={<button type="button" onClick={() => handleSave('bank')} className="btn-primary btn-md w-full">Save account</button>}
      >
        <p className="text-sm text-ink-muted mb-4">If you return a product, we'll send the refund to this account.</p>
        <div className="space-y-4">
          {[
            ['accountName', 'Account holder name', 'Name on the account'],
            ['accountNumber', 'Account number', 'Account number'],
            ['bankName', 'Bank', 'Bank name'],
            ['ifscCode', 'IFSC code', 'IFSC0000000'],
          ].map(([key, label, ph]) => (
            <div key={key}>
              <label htmlFor={`pf-${key}`} className="field-label">{label}</label>
              <input
                id={`pf-${key}`}
                type="text"
                value={editForm.bankDetails[key]}
                onChange={(e) => setEditForm({ ...editForm, bankDetails: { ...editForm.bankDetails, [key]: key === 'ifscCode' ? e.target.value.toUpperCase() : e.target.value } })}
                className="field"
                placeholder={ph}
              />
            </div>
          ))}
          {saveError && <p className="field-error" role="alert">{saveError}</p>}
        </div>
      </Sheet>

      {/* Policies */}
      <Sheet open={isPoliciesOpen} onClose={() => setIsPoliciesOpen(false)} title="Terms & policies">
        <ul className="-mx-5 divide-y divide-line">
          {policies.map((p) => (
            <li key={p.to}>
              <Link to={p.to} onClick={() => setIsPoliciesOpen(false)} className="flex items-center justify-between px-5 py-4 text-base text-ink hover:bg-surface">
                {p.label} <FiChevronRight className="text-ink-faint" size={20} />
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>

      {/* Delete account confirmation */}
      <Sheet
        open={isDeleteConfirmOpen}
        onClose={() => { if (!isDeletingAccount) setIsDeleteConfirmOpen(false); }}
        title="Delete account"
        footer={
          <div className="flex gap-3 w-full">
            <button
              type="button"
              disabled={isDeletingAccount}
              onClick={() => setIsDeleteConfirmOpen(false)}
              className="btn btn-md flex-1 border border-line-strong text-ink hover:bg-surface"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeletingAccount}
              onClick={handleDeleteAccount}
              className="btn btn-md flex-1 bg-danger text-white hover:opacity-90 disabled:opacity-60"
            >
              {isDeletingAccount ? 'Deleting…' : 'Delete account'}
            </button>
          </div>
        }
      >
        <p className="text-base text-ink">
          Are you sure you want to permanently delete your Carewellmart account?
        </p>
        <p className="mt-2 text-sm text-ink-muted">
          Your profile, saved address, refund bank details, and active sessions will be removed. This action cannot be undone.
        </p>
        {deleteError && <p className="field-error mt-3" role="alert">{deleteError}</p>}
      </Sheet>
    </div>
  );
};

export default Profile;
