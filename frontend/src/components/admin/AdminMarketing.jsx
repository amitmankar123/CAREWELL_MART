import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiZap, FiImage, FiTag, FiChevronRight, FiStar, FiBell } from 'react-icons/fi';
import api from '../../utils/api';

// Admin → Marketing Tools: one place for everything that promotes products.

const isLiveSection = (s) => {
  const now = Date.now();
  return s.isActive
    && (!s.startsAt || new Date(s.startsAt).getTime() <= now)
    && (!s.endsAt || new Date(s.endsAt).getTime() >= now)
    && (s.products || []).length > 0;
};

const AdminMarketing = () => {
  const [stats, setStats] = useState({ sections: null, banners: null, coupons: null, brands: null, pushes: null });

  useEffect(() => {
    const get = (url) => api.get(url).then((r) => r.data?.data).catch(() => null);
    (async () => {
      const [sec, ban, cou, bra, pus] = await Promise.all([get('/offer-sections/all'), get('/banners/all'), get('/coupons'), get('/brand-spotlights/all'), get('/notifications/admin/campaigns')]);
      const sections = sec?.sections || [];
      const banners = ban?.banners || [];
      const coupons = cou?.coupons || [];
      const brandCards = bra?.cards || [];
      setStats({
        sections: sec ? `${sections.filter(isLiveSection).length} live of ${sections.length}` : '—',
        banners: ban ? `${banners.filter((b) => b.status === 'Live').length} live of ${banners.length}` : '—',
        coupons: cou ? `${coupons.filter((c) => c.isActive !== false).length} active of ${coupons.length}` : '—',
        brands: bra ? `${brandCards.filter((c) => c.isActive).length} live of ${brandCards.length}` : '—',
        pushes: pus ? `${(pus.campaigns || []).length} sent` : '—',
      });
    })();
  }, []);

  const tools = [
    { to: '/admin/marketing/offers', icon: FiZap, title: 'Offer Sections', stat: stats.sections, body: 'Hand-picked product rows for the Home page (like “Deals of the Day”) and the Offers page.' },
    { to: '/admin/marketing/brands', icon: FiStar, title: 'Brands in Spotlight', stat: stats.brands, body: 'Brand cards with a picture, a price line and a short note, in a row on the Home page.' },
    { to: '/admin/banners', icon: FiImage, title: 'Banners', stat: stats.banners, body: 'Hero slider and promo banners on the Home page, with links to categories or offers.' },
    { to: '/admin/coupons', icon: FiTag, title: 'Coupons', stat: stats.coupons, body: 'Discount codes customers enter at checkout. Public coupons also show on the Offers page.' },
    { to: '/admin/marketing/notifications', icon: FiBell, title: 'Push Notifications', stat: stats.pushes, body: 'Send an offer or announcement with a picture to customers\' phones, browsers and the store bell.' },
  ];

  return (
    <div className="w-full space-y-4 min-h-screen">
      <div>
        <h1 className="text-xl font-serif font-black text-brand-dark uppercase tracking-widest leading-none mb-1">Marketing Tools</h1>
        <p className="text-[12px] text-gray-500">Everything that promotes your products on the store, in one place.</p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {tools.map(({ to, icon, title, stat, body }) => {
          const Icon = icon;
          return (
          <Link key={to} to={to} className="group bg-white border border-gray-100 rounded-2xl shadow-sm p-5 flex flex-col gap-3 hover:shadow-lg hover:-translate-y-0.5 transition-all">
            <div className="flex items-center justify-between">
              <span className="w-11 h-11 rounded-xl bg-brand-dark text-white flex items-center justify-center"><Icon size={20} /></span>
              <span className="text-[11px] font-bold text-gray-500">{stat ?? '…'}</span>
            </div>
            <div>
              <h2 className="text-base font-black text-brand-dark">{title}</h2>
              <p className="text-[12px] text-gray-500 mt-1 leading-relaxed">{body}</p>
            </div>
            <span className="mt-auto inline-flex items-center gap-1 text-[12px] font-bold text-brand-dark group-hover:underline">Open <FiChevronRight size={14} /></span>
          </Link>
          );
        })}
      </div>
    </div>
  );
};

export default AdminMarketing;
