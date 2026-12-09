import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import AdminLayout from './AdminLayout';
import {
  FiArrowUpRight,
  FiPackage,
  FiUsers,
  FiLayers,
  FiImage,
  FiPlus,
  FiMoreVertical,
  FiLogOut,
  FiClock,
  FiRotateCcw,
  FiAlertTriangle,
  FiHome,
  FiShoppingBag,
  FiTag,
  FiRefreshCw
} from 'react-icons/fi';
import { HiCurrencyRupee } from 'react-icons/hi2';
import { Link, useNavigate } from 'react-router-dom';
import { useShop } from '../../context/ShopContext';
import api from '../../utils/api';

const niceCeil = (v) => {
  if (v <= 0) return 1000;
  const exp = 10 ** Math.floor(Math.log10(v));
  const f = v / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * exp;
};
const shortRupees = (v) =>
  v >= 1e5 ? `₹${+(v / 1e5).toFixed(1)}L` : v >= 1e3 ? `₹${+(v / 1e3).toFixed(1)}k` : `₹${v}`;
const parseDay = (key) => new Date(`${key}T00:00:00`);
const formatPoint = (key, granularity) =>
  granularity === 'month'
    ? parseDay(`${key}-01`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })
    : parseDay(key).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const todayISO = () => new Date().toLocaleDateString('en-CA');
const daysAgoISO = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('en-CA'); };

const REVENUE_RANGES = [
  { key: 'week', label: 'Weekly' },
  { key: 'month', label: 'Monthly' },
  { key: 'year', label: 'Yearly' },
  { key: 'custom', label: 'Custom' },
];

// Area line chart of daily revenue. Line and fill are an SVG stretched to the box;
// dots, labels and the tooltip are HTML so they don't get distorted.
const RevenueChart = ({ data = [], granularity = 'day' }) => {
  const [hover, setHover] = useState(null);
  const n = data.length;
  if (n === 0) {
    return <div className="h-56 flex items-center justify-center text-[10px] font-bold text-gray-400 uppercase">No revenue data</div>;
  }

  const max = niceCeil(Math.max(...data.map(d => d.revenue)) * 1.1);
  const ticks = [1, 0.75, 0.5, 0.25, 0].map(t => Math.round(max * t));
  const x = (i) => (n === 1 ? 50 : (i / (n - 1)) * 100);
  const y = (v) => (1 - v / max) * 100;
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.revenue)}`).join(' ');
  const area = `${line} L${x(n - 1)},100 L${x(0)},100 Z`;
  const labelEvery = Math.max(1, Math.ceil(n / 6));
  const hovered = hover !== null ? data[hover] : null;

  return (
    <div className="flex gap-2 h-56">
      {/* Y axis */}
      <div className="flex flex-col justify-between text-[9px] font-semibold text-gray-400 pb-5 -mt-1.5 text-right w-10 shrink-0">
        {ticks.map(t => <span key={t}>{shortRupees(t)}</span>)}
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <div className="relative flex-1" onMouseLeave={() => setHover(null)}>
          {/* Grid lines */}
          {ticks.map((t, i) => (
            <div key={t} className="absolute left-0 right-0 border-t border-dashed border-gray-100" style={{ top: `${i * 25}%` }} />
          ))}

          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
            <defs>
              <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.02" />
              </linearGradient>
            </defs>
            <motion.path d={area} fill="url(#revenueFill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} />
            <path d={line} fill="none" stroke="#2563EB" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>

          {/* Dots */}
          {data.map((d, i) => (
            <span
              key={d._id}
              className={`absolute rounded-full bg-white border-2 border-blue-600 -translate-x-1/2 -translate-y-1/2 pointer-events-none transition-all ${hover === i ? 'w-3 h-3' : 'w-2 h-2'}`}
              style={{ left: `${x(i)}%`, top: `${y(d.revenue)}%` }}
            />
          ))}

          {/* Hover zones, one per day */}
          <div className="absolute inset-0 flex">
            {data.map((d, i) => (
              <div key={d._id} className="flex-1 h-full cursor-crosshair" onMouseEnter={() => setHover(i)} />
            ))}
          </div>

          {hovered && (
            <>
              <div className="absolute top-0 bottom-0 border-l border-blue-200 pointer-events-none" style={{ left: `${x(hover)}%` }} />
              <div
                className="absolute z-10 px-2.5 py-1.5 bg-gray-900 text-white rounded-lg shadow-xl pointer-events-none whitespace-nowrap"
                style={{
                  left: `${x(hover)}%`,
                  top: `calc(${y(hovered.revenue)}% - 10px)`,
                  transform: `translate(${x(hover) > 80 ? '-100%' : x(hover) < 20 ? '0' : '-50%'}, -100%)`
                }}
              >
                <div className="text-[9px] font-semibold text-gray-300">
                  {formatPoint(hovered._id, granularity)}
                </div>
                <div className="text-xs font-bold">₹{hovered.revenue.toLocaleString('en-IN')}</div>
              </div>
            </>
          )}
        </div>

        {/* X axis */}
        <div className="relative h-5 mt-1">
          {data.map((d, i) => ((i % labelEvery === 0 && n - 1 - i >= labelEvery / 2) || i === n - 1) && (
            <span
              key={d._id}
              className="absolute text-[9px] font-semibold text-gray-400 whitespace-nowrap"
              style={{ left: `${x(i)}%`, transform: `translateX(${i === 0 && n > 1 ? '0' : i === n - 1 && n > 1 ? '-100%' : '-50%'})` }}
            >
              {formatPoint(d._id, granularity)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

// Best sellers for the range picked in Revenue Analytics.
const TopSellingProducts = ({ products = [], loading, subtitle }) => {
  const topUnits = Math.max(1, ...products.map(p => p.unitsSold));
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="p-4 border-b border-gray-50 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-gray-800">Top Selling Products</h3>
          <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">{subtitle}</p>
        </div>
        <Link to="/admin/products" className="text-[10px] font-bold text-[#4A90E2] uppercase tracking-wider">All products</Link>
      </div>

      <div className={`transition-opacity ${loading ? 'opacity-50' : ''}`}>
        {products.length === 0 ? (
          <p className="px-5 py-8 text-center text-gray-400 text-[10px] font-bold uppercase italic">No sales in this period</p>
        ) : (
          <ul className="divide-y divide-gray-50">
            {products.map((p, i) => (
              <li key={p._id} className="px-4 py-3 flex items-center gap-3 hover:bg-gray-50/40 transition-colors">
                <span className={`w-6 h-6 shrink-0 rounded-full flex items-center justify-center text-[10px] font-bold ${i === 0 ? 'bg-amber-100 text-amber-700' : i === 1 ? 'bg-slate-100 text-slate-600' : i === 2 ? 'bg-orange-100 text-orange-700' : 'bg-gray-50 text-gray-500'}`}>
                  {i + 1}
                </span>
                <div className="w-11 h-11 shrink-0 rounded-lg bg-gray-50 border border-gray-100 overflow-hidden">
                  {p.image
                    ? <img src={p.image} alt="" className="w-full h-full object-contain" loading="lazy" />
                    : <FiPackage className="w-full h-full p-3 text-gray-300" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-gray-800 truncate">{p.name || 'Deleted product'}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    {p.category && <span className="text-[10px] text-gray-500 truncate">{p.category}</span>}
                    {typeof p.stock === 'number' && (
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${p.stock <= 0 ? 'bg-red-50 text-red-600' : p.stock < 10 ? 'bg-amber-50 text-amber-700' : 'bg-gray-50 text-gray-500'}`}>
                        {p.stock <= 0 ? 'Out of stock' : `${p.stock} in stock`}
                      </span>
                    )}
                  </div>
                  <div className="h-1 bg-gray-100 rounded-full mt-1.5 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${(p.unitsSold / topUnits) * 100}%` }}
                      transition={{ duration: 0.8 }}
                      className="h-full bg-blue-500 rounded-full"
                    />
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-bold text-gray-800">{p.unitsSold.toLocaleString('en-IN')} sold</p>
                  <p className="text-[10px] text-gray-500">₹{p.revenue.toLocaleString('en-IN')}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

const ORDER_STATUS_ROWS = [
  { key: 'Delivered', color: '#22C55E' },
  { key: 'Shipped', color: '#0EA5E9' },
  { key: 'Processing', color: '#FACC15' },
  { key: 'Pending', color: '#F97316' },
  { key: 'Cancelled', color: '#EF4444' },
  { key: 'Returned', color: '#7C3AED' },
];

// Donut + legend of order counts per status for the last 30 days.
const OrderStatusCard = ({ counts = {} }) => {
  const rows = ORDER_STATUS_ROWS.map(r => ({ ...r, count: counts[r.key] || 0 }));
  const total = rows.reduce((sum, r) => sum + r.count, 0);

  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const visible = rows.filter(r => r.count > 0);
  const gap = visible.length > 1 ? 1.5 : 0;
  let offset = 0;

  return (
    <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
          <FiRefreshCw size={16} />
        </div>
        <h3 className="text-sm font-bold text-gray-800">
          Order Status <span className="font-medium text-gray-500 text-xs">(Last 30 Days)</span>
        </h3>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-5 flex-1">
        <div className="relative w-32 h-32 shrink-0">
          <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
            <circle cx="60" cy="60" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="16" />
            {visible.map(r => {
              const length = (r.count / total) * circumference;
              const segment = (
                <motion.circle
                  key={r.key}
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={r.color}
                  strokeWidth="16"
                  strokeDasharray={`${Math.max(length - gap, 0)} ${circumference}`}
                  strokeDashoffset={-offset}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.6 }}
                />
              );
              offset += length;
              return segment;
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-bold text-gray-800 leading-none">{total.toLocaleString('en-IN')}</span>
            <span className="text-[10px] font-semibold text-gray-500 mt-1">Orders</span>
          </div>
        </div>

        <ul className="flex-1 min-w-[170px] space-y-2">
          {rows.map(r => (
            <li key={r.key} className="flex items-center gap-2 text-xs">
              <span className="w-3 h-3 rounded-[3px] shrink-0" style={{ backgroundColor: r.color }} />
              <span className="flex-1 text-gray-700">{r.key}</span>
              <span className="font-bold text-gray-800 tabular-nums">{r.count.toLocaleString('en-IN')}</span>
              <span className="w-12 text-right text-gray-500 tabular-nums">
                {total > 0 ? ((r.count / total) * 100).toFixed(1) : '0.0'}%
              </span>
            </li>
          ))}
        </ul>
      </div>

      <Link to="/admin/orders" className="w-full py-2.5 text-center text-[9px] font-bold uppercase tracking-widest text-[#4A90E2] border border-[#4A90E2]/10 rounded-xl hover:bg-blue-50 transition-colors">View all orders</Link>
    </div>
  );
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { categories, products } = useShop();
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalOrders: 0,
    pendingOrders: 0,
    totalProducts: 0,
    totalRevenue: '₹0',
    orderStatus: {}
  });
  const [financeData, setFinanceData] = useState({
    stats: [],
    recentTransactions: []
  });
  const [loading, setLoading] = useState(true);
  const [revenueRange, setRevenueRange] = useState('month');
  const [customFrom, setCustomFrom] = useState(daysAgoISO(29));
  const [customTo, setCustomTo] = useState(todayISO());
  const [trend, setTrend] = useState({ granularity: 'day', points: [], total: 0 });
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendError, setTrendError] = useState('');
  const [topProducts, setTopProducts] = useState([]);

  const fetchTrend = useCallback(async (range, from, to) => {
    setTrendLoading(true);
    setTrendError('');
    try {
      const params = range === 'custom' ? { range, from, to } : { range };
      const [trendRes, topRes] = await Promise.all([
        api.get('/admins/revenue-trend', { params }),
        api.get('/admins/top-products', { params })
      ]);
      if (trendRes.data.status === 'success') setTrend(trendRes.data.data);
      if (topRes.data.status === 'success') setTopProducts(topRes.data.data.products);
    } catch (err) {
      setTrendError(err.response?.data?.message || 'Could not load revenue.');
    } finally {
      setTrendLoading(false);
    }
  }, []);

  // Preset ranges load as soon as they're picked; Custom waits for Apply.
  useEffect(() => {
    if (revenueRange !== 'custom') fetchTrend(revenueRange);
  }, [revenueRange, fetchTrend]);

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const [statsRes, financeRes] = await Promise.all([
        api.get('/admins/dashboard-stats'),
        api.get('/admins/finance-stats')
      ]);

      if (statsRes.data.status === 'success') {
        setStats(statsRes.data.data);
      }
      if (financeRes.data.status === 'success') {
        setFinanceData(financeRes.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleExport = () => {
    alert('Generating Inventory Vault Report... Download starting soon.');
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-6">
      {/* Welcome Section */}
      <div className="pt-2">
        <h1 className="text-xl md:text-2xl font-serif font-black text-brand-dark uppercase tracking-widest leading-none mb-1">
          Store Overview
        </h1>
        <p className="text-gray-600 text-[9px] font-black uppercase tracking-[0.2em] opacity-70">
          Platform Analytics & Quick Controls
        </p>
      </div>

      {/* Quick Management Section */}
      <div className="space-y-3">
        <h3 className="text-[9px] font-bold text-gray-600 uppercase tracking-widest px-1">QUICK MANAGEMENT</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { title: 'ADD PRODUCT', icon: <FiPlus />, color: 'bg-[#D1F2E1]', iconColor: 'text-[#50C878]', link: '/admin/products?add=true' },
            { title: 'CREATE COUPON', icon: <FiTag />, color: 'bg-[#FEE2EC]', iconColor: 'text-[#FF69B4]', link: '/admin/coupons' },
            { title: 'PENDING ORDERS', icon: <FiClock />, color: 'bg-[#FEF0D5]', iconColor: 'text-[#FFB347]', link: '/admin/orders' },
            { title: 'CHECK RETURNS', icon: <FiRotateCcw />, color: 'bg-[#FEE2E2]', iconColor: 'text-[#FF5C5C]', link: '/admin/returns' },
            { title: 'STOCK ALERTS', icon: <FiAlertTriangle />, color: 'bg-[#FEE7DC]', iconColor: 'text-[#FF8C69]', link: '/admin/products' },
            { title: 'MANAGE USERS', icon: <FiHome />, color: 'bg-[#E1F0FF]', iconColor: 'text-[#4A90E2]', link: '/admin/users' },
          ].map((item, i) => (
            <Link to={item.link} key={i}>
              <motion.div
                whileHover={{ y: -2 }}
                className={`${item.color} p-3 rounded-xl flex flex-col items-center justify-center gap-2 shadow-sm border border-black/5 cursor-pointer h-24`}
              >
                <div className={`p-1 rounded-lg ${item.iconColor}`}>
                  {React.cloneElement(item.icon, { size: 16 })}
                </div>
                <span className="text-[8px] font-black text-gray-800 uppercase tracking-wider text-center px-1 leading-tight">
                  {item.title}
                </span>
              </motion.div>
            </Link>
          ))}
        </div>
      </div>

      {/* Summary Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { title: 'TOTAL USERS', value: stats.totalUsers, icon: <FiUsers />, iconBg: 'bg-[#D1E9FF]', iconColor: 'text-[#1976D2]', link: '/admin/users' },
          { title: 'TOTAL REVENUE', value: stats.totalRevenue, icon: <HiCurrencyRupee />, iconBg: 'bg-[#D7F2D9]', iconColor: 'text-[#43A047]', link: '/admin/finance' },
          { title: 'TOTAL ORDERS', value: stats.totalOrders, icon: <FiShoppingBag />, iconBg: 'bg-[#D1F0FF]', iconColor: 'text-[#039BE5]', link: '/admin/orders' },
          { title: 'PENDING ORDERS', value: stats.pendingOrders, icon: <FiClock />, iconBg: 'bg-[#FEE7C8]', iconColor: 'text-[#FB8C00]', link: '/admin/orders' }
        ].map((stat, i) => (
          <Link to={stat.link} key={i}>
            <motion.div
              whileHover={{ y: -2 }}
              className="bg-white p-3.5 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between cursor-pointer"
            >
              <div className="flex flex-col">
                <span className="text-[8px] font-bold text-gray-500 uppercase tracking-widest leading-none mb-1">{stat.title}</span>
                <span className="text-xl font-bold text-gray-800">{stat.value}</span>
              </div>
              <div className={`w-10 h-10 ${stat.iconBg} ${stat.iconColor} rounded-lg flex items-center justify-center shadow-inner`}>
                {React.cloneElement(stat.icon, { size: 18 })}
              </div>
            </motion.div>
          </Link>
        ))}
      </div>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Chart */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-gray-800">Revenue Analytics</h3>
              <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">
                {trend.from
                  ? `${formatPoint(trend.from, 'day')} – ${formatPoint(trend.to, 'day')} · ${trend.granularity === 'month' ? 'monthly' : 'daily'}`
                  : 'Revenue overview'}
              </p>
              <div className="text-lg font-bold text-gray-800 mt-1">₹{(trend.total || 0).toLocaleString('en-IN')}</div>
            </div>
            <div className="flex bg-gray-100 rounded-xl p-1 gap-1">
              {REVENUE_RANGES.map(r => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setRevenueRange(r.key)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors ${revenueRange === r.key ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
          {revenueRange === 'custom' && (
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(e) => { e.preventDefault(); fetchTrend('custom', customFrom, customTo); }}
            >
              <label className="flex flex-col gap-1 text-[9px] font-bold text-gray-500 uppercase tracking-wider">
                From
                <input type="date" value={customFrom} max={customTo || todayISO()} onChange={e => setCustomFrom(e.target.value)} required
                  className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 normal-case tracking-normal" />
              </label>
              <label className="flex flex-col gap-1 text-[9px] font-bold text-gray-500 uppercase tracking-wider">
                To
                <input type="date" value={customTo} min={customFrom} max={todayISO()} onChange={e => setCustomTo(e.target.value)} required
                  className="px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700 normal-case tracking-normal" />
              </label>
              <button type="submit" disabled={trendLoading}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-[10px] font-bold uppercase tracking-wider hover:bg-blue-700 disabled:opacity-60">
                Apply
              </button>
            </form>
          )}
          {trendError && <p className="text-[11px] font-semibold text-red-500">{trendError}</p>}
          <div className={`transition-opacity ${trendLoading ? 'opacity-50' : ''}`}>
            <RevenueChart data={trend.points} granularity={trend.granularity} />
          </div>
        </div>

        {/* Order Status */}
        <OrderStatusCard counts={stats.orderStatus} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Right column (sits below Order Status): inventory + quick actions */}
        <div className="lg:order-2 space-y-4">
        {/* Category Distribution */}
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex flex-col gap-4">
          <h3 className="text-sm font-bold text-gray-800">Inventory Distribution</h3>
          <div className="flex-1 space-y-4 py-2 overflow-y-auto max-h-[220px]">
            {categories
              .map(cat => ({ cat, productCount: products.filter(p => p.categoryCode === cat.code).length }))
              .sort((a, b) => b.productCount - a.productCount)
              .slice(0, 6)
              .map(({ cat, productCount }) => {
              const percentage = products.length > 0 ? (productCount / products.length) * 100 : 0;

              return (
                <div key={cat.code} className="space-y-1.5">
                  <div className="flex justify-between text-[9px] font-bold text-gray-600 uppercase tracking-widest">
                    <span>{cat.name}</span>
                    <span>{productCount} items</span>
                  </div>
                  <div className="h-1.5 bg-gray-50 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, percentage)}%` }}
                      transition={{ duration: 1.5 }}
                      className="h-full bg-brand-gold"
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <Link to="/admin/products" className="w-full py-2.5 text-center text-[9px] font-bold uppercase tracking-widest text-[#4A90E2] border border-[#4A90E2]/10 rounded-xl hover:bg-blue-50 transition-colors">View inventory logs</Link>
        </div>

          <Link to="/admin/users" className="block">
            <motion.div
              whileHover={{ scale: 0.98 }}
              className="bg-[#EEF2FF] rounded-2xl p-6 border border-blue-100/50 shadow-sm flex flex-col items-center justify-center text-center gap-3 group cursor-pointer hover:shadow-md transition-all"
            >
              <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-blue-500 shadow-sm mb-1">
                <FiHome size={24} />
              </div>
              <span className="text-[10px] font-black text-blue-900 uppercase tracking-[0.2em]">SIMULATE USER</span>
            </motion.div>
          </Link>
          <Link to="/admin/users" className="block">
            <motion.div
              whileHover={{ scale: 0.98 }}
              className="bg-[#E0F7FA] rounded-2xl p-6 border border-cyan-100/50 shadow-sm flex flex-col items-center justify-center text-center gap-3 group cursor-pointer hover:shadow-md transition-all"
            >
              <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-cyan-600 shadow-sm mb-1">
                <FiShoppingBag size={24} />
              </div>
              <span className="text-[10px] font-black text-cyan-900 uppercase tracking-[0.2em]">MANAGE USERS</span>
            </motion.div>
          </Link>
        </div>

        {/* Left column (below Revenue Analytics): top sellers + recent transactions */}
        <div className="lg:col-span-2 lg:order-1 space-y-6">
        <TopSellingProducts
          products={topProducts}
          loading={trendLoading}
          subtitle={trend.from ? `By units sold · ${formatPoint(trend.from, 'day')} – ${formatPoint(trend.to, 'day')}` : 'By units sold'}
        />

        {/* Recent Transactions */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
          <div className="p-4 border-b border-gray-50 flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-800">Recent Transactions</h3>
            <Link to="/admin/finance" className="text-[10px] font-bold text-[#4A90E2] uppercase tracking-wider">See all</Link>
          </div>
          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50/50">
                  <th className="px-5 py-3 text-[9px] font-bold text-gray-500 uppercase tracking-widest">Customer</th>
                  <th className="px-5 py-3 text-[9px] font-bold text-gray-500 uppercase tracking-widest">Order ID</th>
                  <th className="px-5 py-3 text-[9px] font-bold text-gray-500 uppercase tracking-widest">Amount</th>
                  <th className="px-5 py-3 text-[9px] font-bold text-gray-500 uppercase tracking-widest text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {financeData.recentTransactions.length > 0 ? (
                  financeData.recentTransactions.map((row, i) => (
                    <tr key={row._id || i} className="hover:bg-gray-50/30 transition-colors">
                      <td className="px-5 py-3.5 flex items-center gap-2">
                        <div className="w-7 h-7 bg-brand-pink/10 rounded-full flex items-center justify-center text-[10px] font-bold text-brand-pink">{row.user?.name?.[0] || 'U'}</div>
                        <span className="text-xs font-bold text-gray-700">{row.user?.name || 'Unknown'}</span>
                      </td>
                      <td className="px-5 py-3.5 text-xs font-bold text-gray-500 uppercase tracking-tighter">{row.orderId}</td>
                      <td className="px-5 py-3.5 text-xs font-bold text-gray-700">₹{row.totalAmount}</td>
                      <td className="px-5 py-3.5 text-right">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[8px] font-bold uppercase ${row.paymentStatus === 'Completed' ? 'bg-green-50 text-green-600' :
                          row.paymentStatus === 'Pending' ? 'bg-yellow-50 text-yellow-600' :
                            'bg-red-50 text-red-600'
                          }`}>
                          <span className={`w-1 h-1 rounded-full ${row.paymentStatus === 'Completed' ? 'bg-green-500' : 'bg-yellow-500'}`}></span>
                          {row.paymentStatus}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" className="px-5 py-8 text-center text-gray-400 text-[10px] font-bold uppercase italic">No recent transactions found</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
