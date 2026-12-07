import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiMessageSquare, FiPlus, FiPhone, FiMail, FiPackage, FiChevronRight } from 'react-icons/fi';
import api from '../../utils/api';
import { useShop } from '../../context/ShopContext';
import { PageHeader, EmptyState, Spinner, Sheet, InlineToast, formatShortDate } from './app/ui';

const STATUS_STYLE = {
  Open: 'bg-primary-soft text-primary',
  'In Progress': 'bg-[#FFF4E5] text-warn',
  Resolved: 'bg-[#E8F5E9] text-ok',
  Closed: 'bg-surface text-ink-muted',
};

const PRIORITIES = [
  { value: 'Low', label: 'General question' },
  { value: 'Medium', label: 'Problem with an order' },
  { value: 'High', label: 'Urgent' },
];

const RaiseTicket = () => {
  const { settings } = useShop();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRaising, setIsRaising] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [toast, setToast] = useState('');

  const [formData, setFormData] = useState({
    subject: '',
    description: '',
    priority: 'Medium',
    orderId: ''
  });

  const fetchTickets = async () => {
    try {
      setLoading(true);
      const res = await api.get('/tickets/my-tickets');
      setTickets(res.data?.data?.tickets || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.subject || !formData.description) {
      setFormError('Add a subject and describe the issue.');
      return;
    }
    try {
      setFormLoading(true);
      setFormError('');
      await api.post('/tickets', formData);
      setFormData({ subject: '', description: '', priority: 'Medium', orderId: '' });
      setIsRaising(false);
      setToast('Request sent. We usually reply within a day.');
      fetchTickets();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Could not send your request. Try again.');
    } finally {
      setFormLoading(false);
    }
  };

  const set = (key) => (e) => setFormData({ ...formData, [key]: e.target.value });
  const phone = settings?.supportContact;

  return (
    <div className="min-h-screen bg-surface lg:bg-white pb-10">
      <PageHeader
        title="Help centre"
        subtitle="We're here to help with orders, returns and products"
        actions={
          <button type="button" onClick={() => setIsRaising(true)} className="btn-primary btn-sm hidden lg:inline-flex">
            <FiPlus /> New request
          </button>
        }
      />

      <div className="app-container pt-4 lg:pt-0 lg:grid lg:grid-cols-12 lg:gap-8 lg:items-start">
        {/* Quick help */}
        <aside className="lg:col-span-4 space-y-3 lg:sticky lg:top-24">
          <div className="card p-5">
            <h2 className="text-base font-bold text-ink">Quick help</h2>
            <div className="mt-3 divide-y divide-line">
              <Link to="/orders" className="flex items-center gap-3 py-3">
                <FiPackage className="text-primary" size={20} />
                <span className="flex-1 text-[15px] text-ink">Track or return an order</span>
                <FiChevronRight className="text-ink-faint" />
              </Link>
              {phone && (
                <a href={`tel:${phone.replace(/\s+/g, '')}`} className="flex items-center gap-3 py-3">
                  <FiPhone className="text-primary" size={20} />
                  <span className="flex-1 text-[15px] text-ink">Call {phone}</span>
                  <FiChevronRight className="text-ink-faint" />
                </a>
              )}
              <Link to="/contact" className="flex items-center gap-3 py-3">
                <FiMail className="text-primary" size={20} />
                <span className="flex-1 text-[15px] text-ink">Other ways to reach us</span>
                <FiChevronRight className="text-ink-faint" />
              </Link>
            </div>
          </div>
          <button type="button" onClick={() => setIsRaising(true)} className="btn-cta btn-lg w-full lg:hidden">
            <FiPlus /> Raise a request
          </button>
        </aside>

        {/* Requests */}
        <section className="mt-6 lg:mt-0 lg:col-span-8">
          <h2 className="text-lg font-bold text-ink mb-3">Your requests</h2>
          {loading ? (
            <Spinner />
          ) : tickets.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<FiMessageSquare size={30} />}
                title="No requests yet"
                body="If something isn't right with an order or product, raise a request and our team will reply here."
                action={<button type="button" onClick={() => setIsRaising(true)} className="btn-primary btn-md">Raise a request</button>}
              />
            </div>
          ) : (
            <ul className="space-y-3">
              {tickets.map((ticket) => (
                <li key={ticket._id} className="card p-4 lg:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-ink">{ticket.subject}</h3>
                      <p className="mt-0.5 text-[13px] text-ink-muted">
                        Request #{String(ticket._id).slice(-6)} · {formatShortDate(ticket.createdAt)}
                        {ticket.orderId ? ` · Order ${ticket.orderId}` : ''}
                      </p>
                    </div>
                    <span className={`chip shrink-0 ${STATUS_STYLE[ticket.status] || STATUS_STYLE.Closed}`}>{ticket.status}</span>
                  </div>
                  <p className="mt-3 text-[15px] text-ink-soft leading-relaxed">{ticket.description}</p>
                  {ticket.adminNote && (
                    <div className="mt-3 rounded-xl bg-primary-soft p-3">
                      <p className="text-[13px] font-bold text-primary-dark">Reply from Carewellmart</p>
                      <p className="mt-1 text-[15px] text-ink">{ticket.adminNote}</p>
                    </div>
                  )}
                  {ticket.priority === 'High' && (
                    <p className="mt-3 text-[13px] font-semibold text-danger">Marked urgent</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Sheet
        open={isRaising}
        onClose={() => setIsRaising(false)}
        title="Raise a request"
        footer={
          <button type="submit" form="ticket-form" disabled={formLoading} className="btn-cta btn-lg w-full">
            {formLoading ? 'Sending…' : 'Send request'}
          </button>
        }
      >
        <form id="ticket-form" onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="field-label" htmlFor="t-subject">Subject</label>
            <input id="t-subject" className="field" value={formData.subject} onChange={set('subject')} placeholder="For example, wrong size delivered" />
          </div>
          <div>
            <label className="field-label" htmlFor="t-priority">What is it about?</label>
            <select id="t-priority" className="field" value={formData.priority} onChange={set('priority')}>
              {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="t-order">Order ID <span className="font-normal text-ink-muted">(optional)</span></label>
            <input id="t-order" className="field" value={formData.orderId} onChange={set('orderId')} placeholder="Found in My orders" />
          </div>
          <div>
            <label className="field-label" htmlFor="t-desc">Describe the issue</label>
            <textarea id="t-desc" rows={5} className="field h-auto py-3" value={formData.description} onChange={set('description')} placeholder="Tell us what happened and what you'd like us to do" />
          </div>
          {formError && <p className="field-error">{formError}</p>}
        </form>
      </Sheet>

      {toast && <InlineToast message={toast} onClose={() => setToast('')} />}
    </div>
  );
};

export default RaiseTicket;
