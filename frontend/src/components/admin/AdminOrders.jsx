import React, { Fragment, useState, useEffect, useCallback } from 'react';
import AdminLayout from './AdminLayout';
import { Link } from 'react-router-dom';
import { FiSearch, FiChevronDown, FiInbox } from 'react-icons/fi';
import api from '../../utils/api';
import { useShop } from '../../context/ShopContext';
import OrderDetails from './OrderDetails';
import { NEXT_ACTION, hasOpenReturn, sectionOf } from '../../utils/orderStages';

// The last list loaded, kept while the admin moves between pages, so coming back
// shows it straight away while a fresh copy loads. null = never loaded.
let cachedOrders = null;

// The cards: work still to do, then orders that have left the store.
const KPI_GROUPS = [
  ['To Accept', 'To Pack', 'To Dispatch'],
  ['In Transit', 'Completed Orders']
];
// Sections without a card
const TABS = ['All', 'Unpaid', 'Cancelled'];

const EMPTY_TEXT = {
  'All': ['No orders yet', 'New orders will appear here as customers place them.'],
  'To Accept': ['No orders to accept', 'New orders will appear here when they are ready for acceptance.'],
  'To Pack': ['No orders to pack', 'Orders you accept will appear here.'],
  'To Dispatch': ['No orders to dispatch', 'Orders you mark as packed will appear here.'],
  'In Transit': ['No orders in transit', 'Orders you dispatch will appear here until they are delivered.'],
  'Completed Orders': ['No completed orders', 'Delivered orders will appear here.'],
  'Unpaid': ['No unpaid orders', 'Online orders whose payment was not completed will appear here.'],
  'Cancelled': ['No cancelled orders', 'Cancelled orders will appear here.']
};

const BADGE_COLORS = {
  'In Transit': 'bg-blue-50 text-blue-600 border-blue-100',
  'Completed Orders': 'bg-green-50 text-green-600 border-green-100',
  'Unpaid': 'bg-gray-50 text-gray-500 border-gray-200',
  'Cancelled': 'bg-red-50 text-red-600 border-red-100'
};

const badgeText = (order, section) => {
  if (hasOpenReturn(order)) return order.returnStatus;
  if (section === 'Completed Orders') return 'Delivered';
  return section;
};

const AdminOrders = () => {
  const { fetchData: fetchGlobalData, settings } = useShop(); // For inventory sync; settings for the COD fee
  const [orders, setOrders] = useState(cachedOrders || []);
  const [loading, setLoading] = useState(cachedOrders === null); // Only until the first list arrives
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [openOrderId, setOpenOrderId] = useState(null); // The row whose details are showing
  const [movingId, setMovingId] = useState(null); // The order being moved to another step

  const fetchOrders = useCallback(async () => {
    try {
      setLoadError(false);
      setLoading(cachedOrders === null);
      const res = await api.get('/orders');
      cachedOrders = res.data.data.orders;
      setOrders(cachedOrders);
    } catch (err) {
      console.error("Failed to fetch orders:", err.message);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Show a saved change at once, without waiting for the list to reload.
  const applyChange = (orderId, change) => {
    cachedOrders = (cachedOrders || []).map(o => (o._id === orderId ? { ...o, ...change } : o));
    setOrders(cachedOrders);
  };

  // step is one of STEPS in utils/orderStages
  const handleMove = async (order, step) => {
    const tellsCustomer = Boolean(step.change.status);
    if (tellsCustomer && !window.confirm(`Mark ${order.orderId} as ${step.change.status}? The customer will be notified, and this cannot be undone.`)) return;
    try {
      setMovingId(order._id);
      await api.patch(`/orders/${order._id}`, step.change);
      applyChange(order._id, step.change);
      fetchOrders();
      if (tellsCustomer) fetchGlobalData(); // SYNC INVENTORY
    } catch (err) {
      console.error('Status update failed:', err.message);
      alert(err.response?.data?.message || 'Failed to update status');
    } finally {
      setMovingId(null);
    }
  };

  const handleUpdateTracking = async (orderId, trackingId) => {
    try {
      await api.patch(`/orders/${orderId}`, { trackingId });
      applyChange(orderId, { trackingId });
      fetchOrders();
      alert('Tracking ID / Notes Updated Successfully!');
    } catch (err) {
      console.error('Tracking update failed:', err.message);
      alert('Failed to update tracking info');
    }
  };

  const toggleOrder = (e, orderId) => {
    // Dragging over the row to copy text (an order ID, say) also ends in a click: don't toggle.
    const selection = window.getSelection();
    const isCopying = selection?.toString() && e.currentTarget.contains(selection.anchorNode);
    if (isCopying && !e.target.closest('button')) return;
    setOpenOrderId(prev => (prev === orderId ? null : orderId));
  };

  const selectFilter = (name) => {
    setFilter(name);
    setOpenOrderId(null);
  };

  const countFor = (name) => {
    if (cachedOrders === null) return '–'; // Could not be loaded: not the same as 0
    return name === 'All' ? orders.length : orders.filter(o => sectionOf(o) === name).length;
  };

  const filteredOrders = orders.filter(order => {
    const matchesFilter = filter === 'All' || sectionOf(order) === filter
      || order._id === openOrderId; // Keep the open order in view when its status changes
    const nameMatch = order.user?.name?.toLowerCase().includes(searchQuery.toLowerCase());
    const idMatch = order._id?.toLowerCase().includes(searchQuery.toLowerCase());
    const emailMatch = order.user?.email?.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesFilter && (nameMatch || idMatch || emailMatch);
  });

  return (
    <div className="w-full space-y-4 font-serif">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-black text-brand-dark uppercase tracking-widest leading-none">
          Order Logs
        </h1>
        <p className="text-[8px] text-gray-400 font-bold uppercase tracking-[0.2em] opacity-60">Live Transaction Tracking</p>
      </div>

      <div className="flex flex-col xl:flex-row gap-3 font-sans">
        {KPI_GROUPS.map((group, i) => (
          <div key={group[0]} className={`grid gap-3 ${i > 0 ? 'grid-cols-2 xl:flex-[2] xl:border-l xl:border-gray-200 xl:pl-3' : 'grid-cols-3 xl:flex-[3]'}`}>
            {group.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={filter === name}
                onClick={() => selectFilter(name)}
                className={`p-3 sm:p-3.5 rounded-xl border-2 text-left transition-colors ${filter === name ? 'bg-blue-50 border-blue-300' : 'bg-white border-gray-100 hover:border-blue-200'}`}
              >
                {loading
                  ? <span className="block my-1 h-5 w-8 rounded bg-gray-100 animate-pulse" />
                  : <span className="block text-xl font-medium text-gray-800">{countFor(name)}</span>}
                <span className="block text-[10px] font-medium text-gray-700 leading-tight mt-0.5">{name}</span>
              </button>
            ))}
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden p-1 pb-4">
        {/* Filters & Search - Compact */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 p-4 border-b border-gray-50 mb-2">
          <div className="flex max-w-full overflow-x-auto bg-gray-50 p-1 rounded-xl">
            {TABS.map((tab) => (
              <button
                key={tab}
                onClick={() => selectFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${filter === tab ? 'bg-brand-dark text-white shadow-lg shadow-brand-dark/20' : 'text-gray-400 hover:text-brand-dark'}`}
              >
                {tab}{!loading && ` (${countFor(tab)})`}
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-64 group">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-brand-pink transition-colors" size={12} />
            <input
              type="text"
              placeholder="SEARCH LOGS..."
              className="w-full bg-gray-50 border border-gray-100 pl-10 pr-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest outline-none focus:border-brand-pink/30 focus:bg-white transition-all shadow-inner"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {loadError && (
          <div role="alert" className="mx-4 mb-2 flex items-center justify-between gap-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 font-sans text-[10px] font-bold text-red-600">
            <span>{cachedOrders === null ? 'Could not load orders.' : 'Could not refresh orders. This list may be out of date.'}</span>
            <button onClick={fetchOrders} className="font-black uppercase tracking-widest hover:underline">Retry</button>
          </div>
        )}

        {/* A size container, so an open order's details (100cqw) fit the visible width
            on phones, where the table itself is wider and scrolls sideways */}
        <div className="overflow-x-auto [container-type:inline-size]">
          <table className="w-full text-left font-sans" aria-busy={loading}>
            <thead>
              <tr className="border-b border-gray-50">
                <th className="px-6 py-4 text-[7px] font-black uppercase tracking-widest text-brand-dark/40">Order ID</th>
                <th className="px-6 py-4 text-[7px] font-black uppercase tracking-widest text-brand-dark/40">Customer</th>
                <th className="px-6 py-4 text-[7px] font-black uppercase tracking-widest text-brand-dark/40 text-left">Total</th>
                <th className="px-6 py-4 text-[7px] font-black uppercase tracking-widest text-brand-dark/40 text-left">Status</th>
                <th className="px-6 py-4 text-[7px] font-black uppercase tracking-widest text-brand-dark/40 text-left">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                [0, 1, 2, 3, 4].map((row) => (
                  <tr key={row}>
                    {['w-16', 'w-24', 'w-12', 'w-20', 'w-24'].map((width, col) => (
                      <td key={col} className="px-6 py-6">
                        <div className={`h-3 ${width} rounded bg-gray-100 animate-pulse`} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : filteredOrders.length > 0 ? (
                filteredOrders.map((order) => {
                  const isOpen = order._id === openOrderId;
                  const section = sectionOf(order);
                  const next = NEXT_ACTION[section];
                  return (
                  <Fragment key={order._id}>
                  <tr onClick={(e) => toggleOrder(e, order._id)} className={`cursor-pointer transition-colors group ${isOpen ? 'bg-brand-pink/[0.04]' : 'hover:bg-brand-pink/[0.03]'}`}>
                    <td className="px-6 py-4">
                      <span className="text-[10px] font-black text-brand-dark hover:text-brand-pink cursor-pointer transition-colors block uppercase">{order.orderId}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-gray-800 uppercase tracking-tight">{order.user?.name || 'Guest'}</span>
                        <span className="text-[7px] font-bold text-gray-300 uppercase tracking-widest mt-0.5">{new Date(order.createdAt).toLocaleDateString()}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-[11px] font-black text-brand-dark text-left">₹{order.totalAmount}</td>
                    <td className="px-6 py-4 text-left">
                      <div className="flex flex-col gap-1">
                        <span className={`px-2.5 py-1 rounded-lg text-[6px] font-black uppercase tracking-widest border shadow-sm ${(!hasOpenReturn(order) && BADGE_COLORS[section]) || 'bg-orange-50 text-orange-600 border-orange-100'}`}>
                          {badgeText(order, section)}
                        </span>
                        <span className="text-[7px] font-black text-brand-gold uppercase tracking-tighter opacity-80">{order.paymentMethod || 'ONLINE'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-left">
                      <div className="flex flex-wrap items-center gap-2">
                      {next && (
                        <button
                          type="button"
                          disabled={movingId === order._id}
                          onClick={(e) => { e.stopPropagation(); handleMove(order, next.step); }}
                          className="px-3 py-1.5 bg-brand-dark text-white border border-brand-dark text-[7px] font-black uppercase tracking-widest rounded-lg shadow-sm hover:bg-black transition-colors disabled:opacity-50 whitespace-nowrap"
                        >
                          {movingId === order._id ? 'Saving...' : next.label}
                        </button>
                      )}
                      {hasOpenReturn(order) && (
                        <Link
                          to="/admin/returns"
                          onClick={(e) => e.stopPropagation()}
                          className="px-3 py-1.5 bg-brand-dark text-white border border-brand-dark text-[7px] font-black uppercase tracking-widest rounded-lg shadow-sm hover:bg-black transition-colors whitespace-nowrap"
                        >
                          Open Returns
                        </Link>
                      )}
                      {/* No onClick: the click reaches the row, which opens and closes */}
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={`order-details-${order._id}`}
                        aria-label={`Details for order ${order.orderId}`}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 border border-brand-pink/10 text-[7px] font-black uppercase tracking-widest rounded-lg shadow-sm transition-colors ${isOpen ? 'bg-brand-pink text-white' : 'bg-white text-brand-pink group-hover:bg-brand-pink group-hover:text-white'}`}
                      >
                        Details <FiChevronDown size={12} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                      </button>
                      </div>
                    </td>
                  </tr>
                  {isOpen && (
                    <tr id={`order-details-${order._id}`}>
                      <td colSpan="5" className="bg-gray-50 p-0">
                        <div className="sticky left-0 w-[100cqw] p-4">
                          <OrderDetails
                            order={order}
                            codCharge={settings?.codCharge}
                            onMove={(step) => handleMove(order, step)}
                            onUpdateTracking={(trackingId) => handleUpdateTracking(order._id, trackingId)}
                          />
                        </div>
                      </td>
                    </tr>
                  )}
                  </Fragment>
                  );
                })
              ) : cachedOrders !== null && (
                <tr>
                  <td colSpan="5" className="p-0">
                    <div className="sticky left-0 w-[100cqw] px-6 py-14 flex flex-col items-center text-center">
                      <FiInbox size={36} className="text-blue-200 mb-3" />
                      <p className="text-sm font-bold text-gray-800">{searchQuery ? 'No orders match your search' : EMPTY_TEXT[filter][0]}</p>
                      <p className="text-[10px] text-gray-500 mt-1">{searchQuery ? 'Try another name or email.' : EMPTY_TEXT[filter][1]}</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminOrders;
