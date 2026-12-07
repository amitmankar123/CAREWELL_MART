import React, { useState, useEffect } from 'react';
import { useShop } from '../../context/ShopContext';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  FiPackage, FiHeart, FiTag, FiHelpCircle, FiMapPin, FiCreditCard, FiTruck, FiType,
  FiFileText, FiInfo, FiPhone, FiBookOpen, FiLogOut, FiEdit2, FiCheckCircle, FiChevronRight
} from 'react-icons/fi';
import api from '../../utils/api';
import { Sheet, Spinner, formatINR } from './app/ui';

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
  const { user, setUser, isAuthenticated, isAuthLoading, logout, wishlistCount } = useShop();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const paymentSuccess = searchParams.get('payment') === 'success';
  const paidOrderId = searchParams.get('order');
  const [paidOrder, setPaidOrder] = useState(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [isEditingBank, setIsEditingBank] = useState(false);
  const [isPoliciesOpen, setIsPoliciesOpen] = useState(false);
  const [totalOrders, setTotalOrders] = useState(0);
  const [saveError, setSaveError] = useState('');
  const [largerText, setLargerText] = useState(() => {
    try { return localStorage.getItem('cwm_larger_text') === '1'; } catch (e) { return false; }
  });
  const [editForm, setEditForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: user?.address || '',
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

  const handleSave = async (section) => {
    setSaveError('');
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
    { to: '/return-policy', label: 'Returns & replacements' },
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
          <div className="lg:col-span-5 lg:sticky lg:top-[96px]">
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
              <Row icon={FiMapPin} label="Saved address" value={user.address || 'Add a delivery address'} onClick={() => setIsEditingAddress(true)} />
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
        <label htmlFor="pf-address" className="field-label">Full address with pincode</label>
        <textarea
          id="pf-address"
          rows={4}
          value={editForm.address}
          onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
          className="field h-auto py-3 resize-none"
          placeholder="House no., street, area, city, pincode"
        />
        <p className="mt-2 text-sm text-ink-muted">We'll use this to fill in checkout for you.</p>
        {saveError && <p className="field-error" role="alert">{saveError}</p>}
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
    </div>
  );
};

export default Profile;
