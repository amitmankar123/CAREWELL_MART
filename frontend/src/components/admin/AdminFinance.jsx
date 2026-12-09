import React, { useState, useEffect, useCallback } from 'react';
import AdminLayout from './AdminLayout';
import { FiDollarSign, FiTrendingUp, FiTrendingDown, FiShoppingBag, FiCreditCard, FiArrowUpRight, FiMoreVertical, FiCalendar, FiClock as FiClockIcon, FiExternalLink, FiRefreshCw } from 'react-icons/fi';
import { motion } from 'framer-motion';
import api from '../../utils/api';

const AdminFinance = () => {
  const [data, setData] = useState({ stats: [], recentTransactions: [] });
  const [loading, setLoading] = useState(true);
  const [selectedTxns, setSelectedTxns] = useState([]);
  const [bulkStatus, setBulkStatus] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchFinanceData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/admins/finance-stats');
      setData(res.data.data);
    } catch (err) {
      console.error("Failed to fetch finance stats:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFinanceData();
  }, [fetchFinanceData]);

  const handlePaymentStatusUpdate = async (orderId, newStatus) => {
    try {
      await api.patch(`/orders/${orderId}`, { paymentStatus: newStatus });
      fetchFinanceData(); // Soft refresh backend stats calculation
    } catch (err) {
      alert("Failed to update payment ledger");
    }
  };

  const handleBulkUpdate = async () => {
    if (selectedTxns.length === 0) return alert("Please select transactions to update.");
    if (!bulkStatus) return alert("Please select a status to apply.");
    
    setIsUpdating(true);
    try {
      // Run updates in parallel
      await Promise.all(
        selectedTxns.map(id => api.patch(`/orders/${id}`, { paymentStatus: bulkStatus }))
      );
      setSelectedTxns([]);
      setBulkStatus('');
      fetchFinanceData();
      alert("Bulk update successful!");
    } catch (err) {
      console.error(err);
      alert("Some updates failed. Ledger refreshed to show current state.");
      fetchFinanceData();
    } finally {
      setIsUpdating(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedTxns.length === data.recentTransactions.length) {
      setSelectedTxns([]);
    } else {
      setSelectedTxns(data.recentTransactions.map(tr => tr._id));
    }
  };

  const toggleSelect = (id) => {
    setSelectedTxns(prev => prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]);
  };

  // A refunded order moves out of 'Completed', so gross adds refunds back and
  // net is what is still kept. (Subtracting refunds from 'Completed' counted them twice.)
  const completedRevenue = data.stats.find(s => s._id === 'Completed')?.total || 0;
  const refundedRevenue = data.stats.find(s => s._id === 'Refunded')?.total || 0;
  const pendingRevenue = data.stats.find(s => s._id === 'Pending')?.total || 0;
  const totalRevenue = completedRevenue + refundedRevenue;
  const netLiquidity = completedRevenue;
  const totalOrders = data.stats.reduce((acc, s) => acc + s.count, 0);
  const avgOrderValue = totalOrders > 0 ? (totalRevenue / totalOrders).toFixed(0) : 0;

  const financeStatsCards = [
    { title: 'Gross Revenue', value: `₹${totalRevenue.toLocaleString()}`, change: '+100%', icon: <FiDollarSign />, color: 'text-green-600', bg: 'bg-green-50' },
    { title: 'Net Liquidity', value: `₹${netLiquidity.toLocaleString()}`, change: refundedRevenue > 0 ? `-₹${refundedRevenue.toLocaleString()} Ref` : 'Stable', icon: <FiTrendingUp />, color: 'text-brand-pink', bg: 'bg-brand-light' },
    { title: 'Avg. Order', value: `₹${avgOrderValue.toLocaleString()}`, change: 'Real-time', icon: <FiShoppingBag />, color: 'text-orange-600', bg: 'bg-orange-50' },
    { title: 'Pending Dues', value: `₹${pendingRevenue.toLocaleString()}`, change: `${data.stats.find(s => s._id === 'Pending')?.count || 0} items`, icon: <FiClockIcon />, color: 'text-blue-600', bg: 'bg-blue-50' }
  ];

  if (loading) return <div className="h-96 flex items-center justify-center text-[10px] font-black uppercase tracking-[0.3em] text-brand-dark/20 animate-pulse">Synchronizing Ledgers...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-xl font-serif font-black text-brand-dark uppercase tracking-widest leading-none mb-1">
            Store Finance
          </h1>
          <p className="text-[8px] text-gray-400 font-black uppercase tracking-[0.2em]">Live Revenue & Transaction Audits</p>
        </div>
        <button onClick={fetchFinanceData} className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-none border border-brand-pink/10 text-[8px] font-black uppercase tracking-widest shadow-sm hover:bg-brand-pink/[0.02] transition-colors active:scale-95">
          <FiRefreshCw /> REFRESH LEDGER
        </button>
      </div>

      {/* Finance Cards - Dashboard Style */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {financeStatsCards.map((stat, i) => (
          <motion.div
            key={i}
            whileHover={{ y: -2 }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-white p-3.5 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between group cursor-default"
          >
            <div className="flex flex-col">
              <span className="text-[8px] font-bold text-gray-400 uppercase tracking-widest leading-none mb-1">{stat.title}</span>
              <div className="flex items-end gap-1.5">
                <span className="text-lg font-bold text-gray-800 leading-none">{stat.value}</span>
                <span className={`text-[7px] font-black flex items-center gap-0.5 mb-0.5 ${stat.change.startsWith('+') ? 'text-green-600' : 'text-blue-500'}`}>
                  {stat.change.startsWith('+') ? <FiArrowUpRight size={8} /> : <FiClockIcon size={8} />} {stat.change}
                </span>
              </div>
            </div>
            <div className={`w-10 h-10 ${stat.bg} ${stat.color} rounded-lg flex items-center justify-center shadow-inner group-hover:scale-105 transition-transform`}>
              {React.cloneElement(stat.icon, { size: 18 })}
            </div>
          </motion.div>
        ))}
      </div>

      {/* Recent Transactions Table */}
      <div className="bg-brand-dark rounded-none p-5 text-white border border-white/5 relative overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-base font-serif font-black text-brand-gold uppercase tracking-widest leading-none mb-1">Audit Logs</h3>
            <p className="text-[8px] text-gray-500 font-black uppercase tracking-[0.2em]">Financial summary</p>
          </div>
          <div className="flex items-center gap-2 bg-white/5 p-1 rounded-none">
            {selectedTxns.length > 0 && (
              <>
                <select
                  value={bulkStatus}
                  onChange={(e) => setBulkStatus(e.target.value)}
                  className="px-2 py-1 bg-brand-dark border border-white/20 text-[8px] font-black uppercase tracking-widest text-brand-gold outline-none"
                >
                  <option value="">Select Status</option>
                  <option value="Completed">Completed</option>
                  <option value="Failed">Failed</option>
                  <option value="Refunded">Refunded</option>
                  <option value="Pending">Pending</option>
                </select>
                <button 
                  onClick={handleBulkUpdate}
                  disabled={isUpdating}
                  className="px-3 py-1 bg-brand-gold text-brand-dark rounded-none text-[8px] font-black uppercase tracking-widest hover:bg-brand-gold/80 transition-colors disabled:opacity-50"
                >
                  {isUpdating ? 'Updating...' : 'Bulk Update'}
                </button>
              </>
            )}
            <button className="px-3 py-1 bg-brand-gold text-brand-dark rounded-none text-[8px] font-black uppercase tracking-widest ml-2">Live</button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-white/5">
                <th className="px-4 py-3 text-[6px] font-black uppercase tracking-widest text-brand-gold/50 w-8">
                  <input 
                    type="checkbox" 
                    className="cursor-pointer accent-brand-gold"
                    checked={data.recentTransactions?.length > 0 && selectedTxns.length === data.recentTransactions.length}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="px-4 py-3 text-[6px] font-black uppercase tracking-widest text-brand-gold/50">Txn ID</th>
                <th className="px-4 py-3 text-[6px] font-black uppercase tracking-widest text-brand-gold/50">User</th>
                <th className="px-4 py-3 text-[6px] font-black uppercase tracking-widest text-brand-gold/50">Amount</th>
                <th className="px-4 py-3 text-[6px] font-black uppercase tracking-widest text-brand-gold/50 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.recentTransactions?.length > 0 ? (
                data.recentTransactions.map((tr) => (
                  <tr key={tr._id} className="hover:bg-white/[0.02] transition-colors group text-[9px]">
                    <td className="px-4 py-3">
                      <input 
                        type="checkbox" 
                        className="cursor-pointer accent-brand-gold"
                        checked={selectedTxns.includes(tr._id)}
                        onChange={() => toggleSelect(tr._id)}
                      />
                    </td>
                    <td className="px-4 py-3 font-black text-brand-gold uppercase">#{tr.orderId}</td>
                    <td className="px-4 py-3 font-bold text-gray-300 uppercase">{tr.user?.name || 'Guest'}</td>
                    <td className="px-4 py-3 font-black">₹{tr.totalAmount}</td>
                    <td className="px-4 py-3 text-right">
                      <select
                        value={tr.paymentStatus}
                        onChange={(e) => handlePaymentStatusUpdate(tr._id, e.target.value)}
                        className={`px-2 py-1 rounded-none text-[7px] font-black uppercase tracking-widest border border-white/20 outline-none cursor-pointer transition-colors ${tr.paymentStatus === 'Completed' ? 'bg-green-500/10 text-green-500' : tr.paymentStatus === 'Failed' || tr.paymentStatus === 'Refunded' ? 'bg-red-500/10 text-red-500' : 'bg-brand-gold/10 text-brand-gold'}`}
                      >
                        {['Pending', 'Completed', 'Failed', 'Refunded'].map((status) => {
                          const flow = ['Pending', 'Completed', 'Failed', 'Refunded'];
                          const currentIndex = flow.indexOf(tr.paymentStatus);
                          const nextIndex = flow.indexOf(status);

                          // Logic: Cannot go back to Pending from anything else.
                          // Cannot change from Refunded to anything else.
                          // Cannot change from Completed to Pending/Failed.
                          let isDisabled = false;
                          if (tr.paymentStatus === 'Refunded') isDisabled = status !== 'Refunded';
                          if (tr.paymentStatus === 'Completed' && (status === 'Pending' || status === 'Failed')) isDisabled = true;
                          if (tr.paymentStatus === 'Failed' && status === 'Pending') isDisabled = true;

                          return (
                            <option
                              key={status}
                              value={status}
                              disabled={isDisabled}
                              className={`bg-brand-dark ${status === 'Completed' ? 'text-green-500' : status === 'Failed' || status === 'Refunded' ? 'text-red-500' : 'text-brand-gold'}`}
                            >
                              {status}
                            </option>
                          );
                        })}
                      </select>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="px-4 py-10 text-center opacity-40 italic text-brand-gold text-[10px] font-black uppercase tracking-[0.3em]">No Transactions Logged</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminFinance;
