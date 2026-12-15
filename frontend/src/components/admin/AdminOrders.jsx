import React, { useState, useEffect, useCallback } from 'react';
import AdminLayout from './AdminLayout';
import { FiSearch, FiFilter, FiExternalLink, FiTruck, FiCheckCircle, FiClock, FiMoreVertical, FiEye, FiArrowLeft, FiUsers, FiDownload, FiCreditCard } from 'react-icons/fi';
import api from '../../utils/api';
import { useShop } from '../../context/ShopContext';
import InvoiceTemplate from './InvoiceTemplate';
import { choiceSummary } from '../../utils/sizePricing';

// The last list loaded, kept while the admin moves between pages, so coming back
// shows it straight away while a fresh copy loads. null = never loaded.
let cachedOrders = null;

const AdminOrders = () => {
  const { fetchData: fetchGlobalData, settings } = useShop(); // For inventory sync; settings for the COD fee
  const [orders, setOrders] = useState(cachedOrders || []);
  const [loading, setLoading] = useState(cachedOrders === null); // Only until the first list arrives
  const [loadError, setLoadError] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [filter, setFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [trackingInput, setTrackingInput] = useState('');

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

  const handleUpdateStatus = async (orderId, status) => {
    try {
      await api.patch(`/orders/${orderId}`, { status });
      fetchOrders();
      fetchGlobalData(); // SYNC INVENTORY
      if (selectedOrder && selectedOrder._id === orderId) {
        setSelectedOrder(prev => ({ ...prev, status }));
      }
    } catch (err) {
      alert('Failed to update status');
    }
  };

  const handleUpdateTracking = async () => {
    if (!selectedOrder) return;
    try {
      await api.patch(`/orders/${selectedOrder._id}`, { trackingId: trackingInput });
      fetchOrders();
      setSelectedOrder(prev => ({ ...prev, trackingId: trackingInput }));
      alert('Tracking ID / Notes Updated Successfully!');
    } catch (err) {
      alert('Failed to update tracking info');
    }
  };

  const handlePrint = async () => {
    const element = document.getElementById('actual-pdf-invoice');
    const opt = {
      margin: 0,
      filename: `invoice_${selectedOrder._id.slice(-6)}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    try {
      setIsPrinting(true);
      // About 1 MB, so it is loaded on the first print instead of with the page.
      const { default: html2pdf } = await import('html2pdf.js');
      await html2pdf().set(opt).from(element).save();
    } catch (err) {
      console.error('Invoice PDF failed:', err);
      alert('Could not create the PDF. Please try again.');
    } finally {
      setIsPrinting(false);
    }
  };

  const filteredOrders = orders.filter(order => {
    const matchesFilter = filter === 'All' || order.status === filter;
    const nameMatch = order.user?.name?.toLowerCase().includes(searchQuery.toLowerCase());
    const idMatch = order._id?.toLowerCase().includes(searchQuery.toLowerCase());
    const emailMatch = order.user?.email?.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesFilter && (nameMatch || idMatch || emailMatch);
  });

  if (selectedOrder) {
    return (
      <div className="w-full space-y-3">
        <div className="flex justify-between items-center">
          <button
            onClick={() => { setSelectedOrder(null); setTrackingInput(''); }}
            className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-[#0A3D91] hover:text-brand-pink transition-all"
          >
            <FiArrowLeft size={10} /> Back to Logs
          </button>
          <div className="flex gap-1.5">
            <button onClick={handlePrint} disabled={isPrinting} className="flex items-center gap-1.5 bg-white px-3 py-1.5 border border-brand-pink/10 text-[8px] font-black uppercase tracking-widest shadow-sm hover:bg-gray-50 transition-colors disabled:opacity-50">
              <FiDownload size={10} /> {isPrinting ? 'Preparing...' : 'Print PDF'}
            </button>
            <button onClick={handleUpdateTracking} className="bg-brand-dark text-white px-5 py-1.5 text-[8px] font-black uppercase tracking-widest shadow-xl shadow-brand-dark/20 hover:bg-black transition-all">Update</button>
          </div>
        </div>

        <div id="printable-invoice" className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* Order Meta & Items */}
          <div className="lg:col-span-2 space-y-3">
            <div className="bg-white border border-brand-pink/10 p-4 flex flex-col md:flex-row justify-between gap-4 relative">
              <div className="absolute top-0 left-0 w-1 h-full bg-brand-pink" />
              <div className="space-y-3 flex-1">
                <div>
                  <h2 className="text-xl font-serif font-black text-brand-dark leading-tight mb-1 uppercase tracking-tighter">{selectedOrder.orderId}</h2>
                  <p className="text-[9px] text-gray-400 font-bold uppercase tracking-[0.1em]">{new Date(selectedOrder.createdAt).toLocaleDateString()} • {selectedOrder.status}</p>
                  {/* For PDF Visibility */}
                  <div className="mt-2 text-[10px] text-[#0A3D91] font-black uppercase tracking-tight leading-normal">
                    <p>{selectedOrder.user?.name || selectedOrder.shippingAddress?.name || 'Valued Patron'}</p>
                    <p className="text-[8px] font-bold text-brand-pink lowercase tracking-normal">{selectedOrder.user?.email || 'Identity Confirmed'}</p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-[8px] font-bold text-gray-800 uppercase tracking-widest opacity-60">Manifest</h3>
                  <div className="divide-y divide-gray-50 border border-gray-50 p-2.5 bg-gray-50/30">
                    {selectedOrder.items?.map((item, i) => (
                      <div key={i} className="flex justify-between py-3 text-[10px] font-bold text-gray-700 leading-normal">
                        <div className="flex flex-col">
                          <span className="max-w-[250px]">{item.name || 'Unknown Product'} x{item.quantity}</span>
                          {choiceSummary(item) && <span className="text-[7px] text-brand-pink font-black uppercase tracking-widest mt-0.5">{choiceSummary(item)}</span>}
                        </div>
                        <span>₹{item.price * item.quantity}</span>
                      </div>
                    ))}
                    <div className="flex justify-between py-1.5 text-[10px] font-bold text-gray-700 border-t border-gray-100 mt-2 pt-2">
                      <span className="text-gray-400 font-medium italic">Shipping Charge</span>
                      <span className="text-green-600 font-black">{selectedOrder.shippingAmount > 0 ? `₹${selectedOrder.shippingAmount}` : 'FREE'}</span>
                    </div>
                    {selectedOrder.paymentMethod === 'COD' && selectedOrder.totalAmount > (selectedOrder.subTotal + (selectedOrder.shippingAmount || 0)) && (
                      <div className="flex justify-between py-1.5 text-[10px] font-bold text-gray-700">
                        <span className="text-gray-400 font-medium italic">COD Convenience Fee</span>
                        <span className="text-brand-gold">₹{settings?.codCharge || 0}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2.5 text-xs font-black text-brand-dark">
                      <span>TOTAL COLLECTED ({selectedOrder.paymentMethod || 'PayNow'})</span>
                      <span className="text-brand-pink">₹{selectedOrder.totalAmount}</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-brand-light/10 p-4 flex flex-col items-center justify-center text-center space-y-2 min-w-[150px] border border-brand-pink/5" data-html2canvas-ignore="true">
                <FiTruck size={24} className="text-brand-pink" />
                <div className="space-y-2">
                  <p className="text-[8px] font-black text-brand-dark uppercase tracking-widest opacity-50">Current Status</p>
                  <select
                    value={selectedOrder.status}
                    onChange={(e) => handleUpdateStatus(selectedOrder._id, e.target.value)}
                    className="bg-white border border-brand-pink/20 text-[10px] font-bold p-1 rounded outline-none"
                  >
                    {['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(s => {
                      const flow = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
                      const isDisabled = flow.indexOf(s) < flow.indexOf(selectedOrder.status);
                      return <option key={s} value={s} disabled={isDisabled}>{s}</option>;
                    })}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Customer & Sidebar Info */}
          <div className="space-y-3">
            <div className="bg-white border border-brand-pink/10 p-4 space-y-4 shadow-sm">
              <div className="space-y-3">
                <h3 className="text-[10px] font-black text-brand-dark uppercase tracking-widest flex items-center gap-2 border-b border-gray-50 pb-2">
                  <FiUsers size={12} className="text-brand-pink" /> Customer Detail
                </h3>
                <div className="space-y-0.5">
                  <p className="text-[11px] font-black text-gray-800 uppercase tracking-tight">{selectedOrder.user?.name || selectedOrder.shippingAddress?.name || 'Unknown'}</p>
                  <p className="text-[9px] font-medium text-gray-400">{selectedOrder.shippingAddress?.email || selectedOrder.user?.email || 'No email'}</p>
                  <p className="text-[9px] font-medium text-gray-400">{selectedOrder.user?.phone || selectedOrder.shippingAddress?.phone || 'No phone'}</p>
                </div>
              </div>
              <div className="pt-2 space-y-3">
                <h3 className="text-[10px] font-black text-brand-dark uppercase tracking-widest flex items-center gap-2 border-b border-gray-50 pb-2">
                  <FiTruck size={12} className="text-brand-pink" /> Shipping To
                </h3>
                <p className="text-[9px] font-bold text-gray-400 uppercase leading-relaxed tracking-widest">
                  {selectedOrder.shippingAddress?.address || 'No Address Provided'}<br />
                  {selectedOrder.shippingAddress?.city ? selectedOrder.shippingAddress.city + (selectedOrder.shippingAddress.district ? ', ' + selectedOrder.shippingAddress.district : '') : ''}
                  {selectedOrder.shippingAddress?.state ? (selectedOrder.shippingAddress.city || selectedOrder.shippingAddress.district ? ', ' : '') + selectedOrder.shippingAddress.state : ''}
                  {selectedOrder.shippingAddress?.pincode ? ' - ' + selectedOrder.shippingAddress.pincode : ''}
                </p>
              </div>

              {selectedOrder.returnAction === 'Refund' && selectedOrder.refundAccountDetails && (
                <div className="pt-2 space-y-3 border-t border-brand-pink/10 mt-2">
                  <h3 className="text-[10px] font-black text-brand-pink uppercase tracking-widest flex items-center gap-2 border-b border-gray-50 pb-2">
                    <FiCreditCard size={12} /> Refund Destination
                  </h3>
                  <div className="space-y-1 bg-brand-pink/5 p-3 rounded-lg border border-brand-pink/10">
                    <div>
                      <p className="text-[7.5px] font-black uppercase text-gray-400">Account Holder</p>
                      <p className="text-[10px] font-black text-brand-dark">{selectedOrder.refundAccountDetails.accountName}</p>
                    </div>
                    <div>
                      <p className="text-[7.5px] font-black uppercase text-gray-400">Account Number</p>
                      <p className="text-[10px] font-black text-brand-dark">{selectedOrder.refundAccountDetails.accountNumber}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="text-[7.5px] font-black uppercase text-gray-400">Bank</p>
                        <p className="text-[10px] font-bold text-gray-600 truncate">{selectedOrder.refundAccountDetails.bankName}</p>
                      </div>
                      <div>
                        <p className="text-[7.5px] font-black uppercase text-gray-400">IFSC</p>
                        <p className="text-[10px] font-bold text-gray-600">{selectedOrder.refundAccountDetails.ifscCode}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-brand-light/20 border border-brand-pink/5 p-4 space-y-3" data-html2canvas-ignore="true">
              <h3 className="text-[10px] font-black text-brand-dark uppercase tracking-widest">Internal / Tracking ID</h3>
              <p className="text-[8px] text-gray-400 lowercase italic">Current: {selectedOrder.trackingId || 'N/A'}</p>
              <textarea
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value)}
                className="w-full h-16 bg-white/50 border border-brand-pink/10 p-2.5 text-[9px] font-medium outline-none focus:bg-white transition-all uppercase leading-relaxed text-gray-500"
                placeholder="ADD TRACKING ID OR NOTES..."
              ></textarea>
            </div>
          </div>
        </div>

        {/* Hidden Invoice Template for PDF Generation */}
        <div className="absolute top-[-9999px] left-[-9999px] opacity-0 pointer-events-none">
            <InvoiceTemplate order={selectedOrder} />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 font-serif">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-black text-brand-dark uppercase tracking-widest leading-none">
          Order Logs
        </h1>
        <p className="text-[8px] text-gray-400 font-bold uppercase tracking-[0.2em] opacity-60">Live Transaction Tracking</p>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden p-1 pb-4">
        {/* Filters & Search - Compact */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 p-4 border-b border-gray-50 mb-2">
          <div className="flex bg-gray-50 p-1 rounded-xl">
            {['All', 'Delivered', 'Shipped', 'Processing'].map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${filter === tab ? 'bg-brand-dark text-white shadow-lg shadow-brand-dark/20' : 'text-gray-400 hover:text-brand-dark'}`}
              >
                {tab}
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

        <div className="overflow-x-auto">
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
                filteredOrders.map((order) => (
                  <tr key={order._id} className="hover:bg-brand-pink/[0.01] transition-colors group">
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
                        <span className={`px-2.5 py-1 rounded-lg text-[6px] font-black uppercase tracking-widest border shadow-sm ${order.status === 'Delivered' ? 'bg-green-50 text-green-600 border-green-100' :
                          order.status === 'Shipped' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                            order.status === 'Pending' ? 'bg-orange-50 text-orange-600 border-orange-100' :
                              'bg-red-50 text-red-600 border-red-100'
                          }`}>
                          {order.status}
                        </span>
                        <span className="text-[7px] font-black text-brand-gold uppercase tracking-tighter opacity-80">{order.paymentMethod || 'ONLINE'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-left">
                      <button
                        onClick={() => setSelectedOrder(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-brand-pink/10 text-brand-pink text-[7px] font-black uppercase tracking-widest rounded-lg shadow-sm hover:bg-brand-pink hover:text-white transition-all transform group-hover:scale-105"
                      >
                        <FiEye size={10} /> View Details
                      </button>
                    </td>
                  </tr>
                ))
              ) : cachedOrders !== null && (
                <tr>
                  <td colSpan="5" className="px-6 py-10 text-center text-gray-400 text-[10px] font-bold uppercase tracking-widest italic">No orders found in the transaction logs</td>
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
