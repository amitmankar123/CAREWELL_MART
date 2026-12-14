import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FiBell, FiImage, FiUploadCloud, FiX, FiSend, FiUsers, FiUser, FiSearch, FiCheck,
  FiAlertTriangle, FiSmartphone, FiTrash2, FiRefreshCw,
} from 'react-icons/fi';
import api from '../../utils/api';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { categoryLink } from '../../utils/categories';
import { useShop } from '../../context/ShopContext';

// Admin → Marketing Tools → Push Notifications.
// Sends a title + message (+ optional picture and link) to customers' phones/browsers
// and into the bell on the store. Matches the backend limits in notificationController.

const TITLE_MAX = 80;
const BODY_MAX = 300;

const EMPTY = { title: '', body: '', image: '', link: '/offers', audience: 'all' };

const linkOptions = (categories) => [
  { value: '/', label: 'Home page' },
  { value: '/offers', label: 'Offers page' },
  { value: '/shop', label: 'All products' },
  { value: '/categories', label: 'All categories' },
  ...categories.flatMap((c) => [
    { value: categoryLink(c), label: `${c.code} · ${c.name}` },
    ...(c.children || []).map((s) => ({ value: categoryLink(c, s), label: `↳ ${s.code} · ${s.name}` })),
  ]),
];

const AUDIENCES = [
  { value: 'all', icon: FiUsers, name: 'All customers', note: 'Everyone with a customer account.' },
  { value: 'selected', icon: FiUser, name: 'Chosen customers', note: 'Pick people from the customer list.' },
  { value: 'me', icon: FiSmartphone, name: 'Just me (test)', note: 'Check how it looks before sending to everyone.' },
];

const hasDevice = (u) => Boolean(u.fcmTokenWeb || u.fcmTokenApp);

const formatWhen = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/* ------------------------------------------------------------------ */
/* Preview: roughly how the phone / browser shows it                   */
/* ------------------------------------------------------------------ */

const Preview = ({ form }) => (
  <div className="rounded-3xl bg-gradient-to-b from-[#1b2740] to-[#0d1526] p-4 pt-5">
    <p className="text-center text-white/70 text-[11px] font-semibold mb-3">Preview on a phone</p>
    <div className="rounded-2xl bg-white/95 backdrop-blur shadow-xl overflow-hidden">
      <div className="flex items-start gap-2.5 p-3">
        <img src="/logo.png" alt="" className="w-8 h-8 rounded-lg bg-white object-contain border border-line shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-ink-muted">Carewellmart · now</span>
          </div>
          <p className="text-[13.5px] font-bold text-ink leading-snug break-words">{form.title || 'Your title'}</p>
          <p className="text-[12.5px] text-ink-soft leading-snug break-words whitespace-pre-line">{form.body || 'Your message shows here.'}</p>
        </div>
      </div>
      {form.image && (
        <img src={form.image} alt="" className="w-full aspect-[2/1] object-cover" />
      )}
    </div>
    <p className="text-center text-white/50 text-[10.5px] mt-3 leading-snug">
      Phones and browsers crop the picture differently. A wide 2:1 image (e.g. 1024 × 512 px) shows best.
    </p>
  </div>
);

/* ------------------------------------------------------------------ */
/* Customer picker                                                     */
/* ------------------------------------------------------------------ */

const CustomerPicker = ({ selected, onChange }) => {
  const [customers, setCustomers] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    api.get('/users')
      .then((r) => setCustomers(r.data?.data?.users || []))
      .catch(() => setError('Could not load customers.'));
  }, []);

  const filtered = useMemo(() => {
    if (!customers) return [];
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => [c.name, c.phone, c.email].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [customers, query]);

  const toggle = (id) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    onChange(next);
  };

  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!customers) return <p className="text-sm text-ink-muted">Loading customers…</p>;

  return (
    <div className="rounded-2xl border border-line-strong overflow-hidden">
      <label className="relative block border-b border-line">
        <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-faint" size={15} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name, phone or email"
          className="w-full h-11 pl-10 pr-3 text-sm outline-none"
        />
      </label>
      <div className="flex items-center justify-between px-3.5 py-2 bg-surface text-[12px] text-ink-muted">
        <span>{selected.size} chosen</span>
        {selected.size > 0 && (
          <button type="button" onClick={() => onChange(new Set())} className="font-bold text-primary hover:underline">Clear</button>
        )}
      </div>
      <ul className="max-h-64 overflow-y-auto divide-y divide-line">
        {filtered.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-muted">No customers match.</li>}
        {filtered.map((c) => {
          const on = selected.has(c._id);
          return (
            <li key={c._id}>
              <button
                type="button"
                onClick={() => toggle(c._id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-surface ${on ? 'bg-primary-soft' : ''}`}
              >
                <span className={`w-5 h-5 shrink-0 rounded-md border-2 flex items-center justify-center ${on ? 'border-primary bg-primary text-white' : 'border-line-strong'}`}>
                  {on && <FiCheck size={12} strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink truncate">{c.name || 'Unnamed'}</span>
                  <span className="block text-[12px] text-ink-muted truncate">{[c.phone, c.email].filter(Boolean).join(' · ')}</span>
                </span>
                <span
                  title={hasDevice(c) ? 'Push notifications allowed on a device' : 'No device registered: sees it in the bell only'}
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${hasDevice(c) ? 'bg-ok/10 text-ok' : 'bg-surface text-ink-faint'}`}
                >
                  {hasDevice(c) ? 'Push on' : 'Bell only'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

const AdminNotifications = () => {
  const { categories = [] } = useShop() || {};
  const [form, setForm] = useState(EMPTY);
  const [selected, setSelected] = useState(() => new Set());
  const [customLink, setCustomLink] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);
  const [campaigns, setCampaigns] = useState(null);

  const options = useMemo(() => linkOptions(categories), [categories]);
  const knownLink = options.some((o) => o.value === form.link);

  const loadCampaigns = useCallback(async () => {
    try {
      const r = await api.get('/notifications/admin/campaigns');
      setCampaigns(r.data?.data?.campaigns || []);
    } catch {
      setCampaigns([]);
    }
  }, []);

  useEffect(() => { loadCampaigns(); }, [loadCampaigns]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setError('Please choose an image file (JPG, PNG or WebP).'); return; }
    if (file.size > 8 * 1024 * 1024) { setError('That image is over 8 MB. Please choose a smaller file.'); return; }
    setError('');
    setUploading(true);
    try {
      // Push services reject very large images (Android drops anything over ~1 MB), so always compress.
      set({ image: await uploadToCloudinary(file, { compress: true, folder: 'notifications' }) });
    } catch (err) {
      setError(`Upload failed: ${err.message}`);
    } finally {
      setUploading(false);
    }
  };

  const send = async (e) => {
    e.preventDefault();
    setNotice(null);
    const title = form.title.trim();
    const body = form.body.trim();
    if (!title) { setError('Add a title.'); return; }
    if (!body) { setError('Add a message.'); return; }
    if (form.audience === 'selected' && selected.size === 0) { setError('Pick at least one customer.'); return; }

    const who = form.audience === 'all' ? 'ALL customers'
      : form.audience === 'selected' ? `${selected.size} chosen customer${selected.size === 1 ? '' : 's'}`
        : 'yourself (test)';
    if (form.audience !== 'me' && !window.confirm(`Send "${title}" to ${who}? A push notification can't be recalled once it's delivered.`)) return;

    setError('');
    setSending(true);
    try {
      const r = await api.post('/notifications/admin/campaigns', {
        title,
        body,
        image: form.image,
        link: form.link.trim(),
        audience: form.audience,
        userIds: form.audience === 'selected' ? [...selected] : undefined,
      });
      const c = r.data?.data?.campaign;
      setNotice({
        ok: !c?.pushError,
        text: c
          ? `Saved to ${c.recipients} ${c.recipients === 1 ? "person's" : "people's"} notification bell. Push delivered to ${c.delivered} device${c.delivered === 1 ? '' : 's'}${c.failed ? `, ${c.failed} failed` : ''}.${c.pushError ? ` ${c.pushError}` : ''}`
          : 'Sent.',
      });
      if (form.audience !== 'me') {
        setForm(EMPTY);
        setSelected(new Set());
        setCustomLink(false);
      }
      loadCampaigns();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send the notification.');
    } finally {
      setSending(false);
    }
  };

  const withdraw = async (c) => {
    if (!window.confirm(`Remove "${c.title}" from every customer's notification bell? Push alerts already shown on phones stay there.`)) return;
    try {
      await api.delete(`/notifications/admin/campaigns/${c._id}`);
      loadCampaigns();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not remove it.');
    }
  };

  const reuse = (c) => {
    setForm({ title: c.title, body: c.body, image: c.image || '', link: c.link || '', audience: 'me' });
    setCustomLink(Boolean(c.link) && !options.some((o) => o.value === c.link));
    setNotice(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const label = 'block text-[13px] font-bold text-ink mb-1.5';
  const input = 'w-full h-11 rounded-xl border border-line-strong bg-white px-3.5 text-sm text-ink outline-none focus:border-primary focus:ring-4 focus:ring-primary/10';

  return (
    <div className="w-full space-y-6 font-sans">
      <div>
        <h1 className="text-xl font-extrabold text-ink flex items-center gap-2"><FiBell /> Push Notifications</h1>
        <p className="text-[13px] text-ink-muted mt-1">
          Send an offer or announcement, with a picture, to customers' phones and browsers. It also appears in the bell on the store.
        </p>
      </div>

      <form onSubmit={send} className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
        <div className="bg-white rounded-3xl border border-line shadow-sm p-5 sm:p-6 space-y-5">
          <div>
            <div className="flex items-baseline justify-between">
              <label className={label} htmlFor="notif-title">Title</label>
              <span className={`text-[11.5px] ${form.title.length > TITLE_MAX ? 'text-danger font-bold' : 'text-ink-faint'}`}>{form.title.length}/{TITLE_MAX}</span>
            </div>
            <input id="notif-title" className={input} maxLength={TITLE_MAX} value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Flat 20% off on adult diapers 🎉" />
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <label className={label} htmlFor="notif-body">Message</label>
              <span className={`text-[11.5px] ${form.body.length > BODY_MAX ? 'text-danger font-bold' : 'text-ink-faint'}`}>{form.body.length}/{BODY_MAX}</span>
            </div>
            <textarea
              id="notif-body"
              rows={3}
              maxLength={BODY_MAX}
              className={`${input} h-auto py-2.5 resize-y`}
              value={form.body}
              onChange={(e) => set({ body: e.target.value })}
              placeholder="Short and clear. Phones show the first two lines before the customer expands it."
            />
          </div>

          <div>
            <span className={label}>Picture <span className="font-normal text-ink-muted">(optional)</span></span>
            {form.image ? (
              <div className="relative rounded-2xl overflow-hidden border border-line bg-surface">
                <img src={form.image} alt="" className="w-full aspect-[2/1] object-cover" />
                <div className="absolute top-2 right-2 flex gap-2">
                  <label className="h-9 px-3 rounded-xl bg-white/95 text-ink text-[13px] font-bold flex items-center gap-1.5 cursor-pointer shadow hover:bg-white">
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFile} disabled={uploading} />
                    <FiUploadCloud size={15} /> {uploading ? 'Uploading…' : 'Replace'}
                  </label>
                  <button type="button" onClick={() => set({ image: '' })} aria-label="Remove picture" className="h-9 w-9 rounded-xl bg-white/95 text-danger flex items-center justify-center shadow hover:bg-white">
                    <FiX size={17} />
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-2 aspect-[2/1] max-h-56 w-full rounded-2xl border-2 border-dashed border-line-strong bg-surface cursor-pointer hover:border-primary transition-colors text-center px-4">
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onFile} disabled={uploading} />
                {uploading ? (
                  <><FiUploadCloud size={26} className="text-primary animate-bounce" /><span className="text-sm font-bold text-primary">Uploading…</span></>
                ) : (
                  <>
                    <FiImage size={26} className="text-ink-muted" />
                    <span className="text-sm font-bold text-ink">Upload a picture</span>
                    <span className="text-[12.5px] text-ink-muted">Wide 2:1 works best (1024 × 512 px) · JPG, PNG or WebP</span>
                  </>
                )}
              </label>
            )}
          </div>

          <div>
            <label className={label} htmlFor="notif-link">When tapped, open</label>
            <select
              id="notif-link"
              className={input}
              value={customLink || (!knownLink && form.link) ? '__custom' : form.link}
              onChange={(e) => {
                if (e.target.value === '__custom') { setCustomLink(true); return; }
                setCustomLink(false);
                set({ link: e.target.value });
              }}
            >
              {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              <option value="__custom">Custom link…</option>
            </select>
            {(customLink || (!knownLink && form.link)) && (
              <input
                className={`${input} mt-2`}
                value={form.link}
                onChange={(e) => set({ link: e.target.value })}
                placeholder="/product/… or /shop?search=diapers or https://…"
              />
            )}
          </div>

          <div>
            <span className={label}>Send to</span>
            <div className="grid sm:grid-cols-3 gap-2.5">
              {AUDIENCES.map(({ value, icon, name, note }) => {
                const Icon = icon;
                const on = form.audience === value;
                return (
                  <label key={value} className={`flex flex-col gap-1 rounded-2xl border p-3.5 cursor-pointer transition-colors ${on ? 'border-primary bg-primary-soft' : 'border-line-strong hover:border-primary-line'}`}>
                    <input type="radio" name="audience" className="sr-only" checked={on} onChange={() => set({ audience: value })} />
                    <span className="flex items-center gap-2 text-sm font-bold text-ink"><Icon size={16} className={on ? 'text-primary' : 'text-ink-muted'} /> {name}</span>
                    <span className="text-[12px] text-ink-muted leading-snug">{note}</span>
                  </label>
                );
              })}
            </div>
            {form.audience === 'selected' && (
              <div className="mt-3"><CustomerPicker selected={selected} onChange={setSelected} /></div>
            )}
            {form.audience === 'me' && (
              <p className="mt-2 text-[12.5px] text-ink-muted">
                To get the push on this device, open the store while logged in with this admin account and allow notifications when the browser asks.
              </p>
            )}
          </div>

          {error && <p role="alert" className="rounded-xl bg-danger-soft text-danger text-sm font-semibold px-4 py-3">{error}</p>}
          {notice && (
            <p role="status" className={`rounded-xl text-sm font-semibold px-4 py-3 flex gap-2 ${notice.ok ? 'bg-ok/10 text-ok' : 'bg-warn/10 text-warn'}`}>
              {notice.ok ? <FiCheck className="shrink-0 mt-0.5" /> : <FiAlertTriangle className="shrink-0 mt-0.5" />}
              <span>{notice.text}</span>
            </p>
          )}

          <div className="flex justify-end">
            <button type="submit" disabled={sending || uploading} className="h-11 px-6 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary-dark disabled:opacity-50 flex items-center gap-2">
              <FiSend size={16} /> {sending ? 'Sending…' : form.audience === 'me' ? 'Send test to me' : 'Send notification'}
            </button>
          </div>
        </div>

        <div className="lg:sticky lg:top-20"><Preview form={form} /></div>
      </form>

      <section className="bg-white rounded-3xl border border-line shadow-sm">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-line">
          <h2 className="text-base font-extrabold text-ink">Sent notifications</h2>
          <button type="button" onClick={loadCampaigns} className="text-[13px] font-bold text-primary flex items-center gap-1.5 hover:underline"><FiRefreshCw size={14} /> Refresh</button>
        </div>
        {campaigns === null ? (
          <p className="px-6 py-8 text-sm text-ink-muted">Loading…</p>
        ) : campaigns.length === 0 ? (
          <p className="px-6 py-8 text-sm text-ink-muted text-center">Nothing sent yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {campaigns.map((c) => (
              <li key={c._id} className={`flex flex-col sm:flex-row gap-4 px-5 sm:px-6 py-4 ${c.withdrawn ? 'opacity-60' : ''}`}>
                {c.image ? (
                  <img src={c.image} alt="" className="w-full sm:w-36 aspect-[2/1] rounded-xl object-cover bg-surface shrink-0" />
                ) : (
                  <div className="hidden sm:flex w-36 aspect-[2/1] rounded-xl bg-surface items-center justify-center text-ink-faint shrink-0"><FiBell size={20} /></div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold text-ink break-words">{c.title}</p>
                  <p className="text-[13px] text-ink-soft break-words whitespace-pre-line">{c.body}</p>
                  <p className="text-[12px] text-ink-muted mt-1.5">
                    {formatWhen(c.createdAt)}
                    {' · '}{c.audience === 'all' ? 'All customers' : c.audience === 'selected' ? 'Chosen customers' : 'Test'}
                    {' · '}{c.recipients} in bell · {c.delivered} push delivered{c.failed ? ` · ${c.failed} failed` : ''}
                    {c.link ? ` · opens ${c.link}` : ''}
                    {c.sentBy?.name ? ` · by ${c.sentBy.name}` : ''}
                  </p>
                  {c.pushError && <p className="text-[12px] text-warn mt-1">{c.pushError}</p>}
                  {c.withdrawn && <p className="text-[12px] font-bold text-ink-muted mt-1">Removed from customers' bells</p>}
                </div>
                <div className="flex sm:flex-col gap-2 shrink-0">
                  <button type="button" onClick={() => reuse(c)} className="h-9 px-3 rounded-xl border border-line-strong text-[13px] font-bold text-ink hover:bg-surface">Reuse</button>
                  {!c.withdrawn && (
                    <button type="button" onClick={() => withdraw(c)} className="h-9 px-3 rounded-xl border border-line-strong text-[13px] font-bold text-danger hover:bg-danger-soft flex items-center gap-1.5 justify-center">
                      <FiTrash2 size={14} /> Remove
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default AdminNotifications;
