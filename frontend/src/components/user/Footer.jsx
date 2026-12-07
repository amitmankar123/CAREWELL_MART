import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiPhone, FiMail, FiMapPin, FiInstagram, FiFacebook } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';

/**
 * Laptop / desktop footer. On phones the same links live on the Account
 * screen, so the footer is hidden there (like a native app).
 */
const Footer = () => {
  const location = useLocation();
  if (location.pathname.startsWith('/admin')) return null;

  const year = new Date().getFullYear();

  const columns = [
    {
      title: 'Shop',
      links: [
        { to: '/categories', label: 'All categories' },
        { to: '/shop', label: 'All products' },
        { to: '/shop?offers=true', label: 'Offers' },
        { to: '/wishlist', label: 'Wishlist' },
      ],
    },
    {
      title: 'Your account',
      links: [
        { to: '/profile', label: 'Account' },
        { to: '/orders', label: 'My orders' },
        { to: '/track-order', label: 'Track an order' },
        { to: '/support', label: 'Help centre' },
      ],
    },
    {
      title: 'Policies',
      links: [
        { to: '/return-policy', label: 'Returns & replacements' },
        { to: '/shipping-policy', label: 'Shipping' },
        { to: '/cancellation-policy', label: 'Cancellations' },
        { to: '/privacy-policy', label: 'Privacy' },
        { to: '/terms-conditions', label: 'Terms of use' },
      ],
    },
    {
      title: 'Company',
      links: [
        { to: '/about', label: 'About us' },
        { to: '/blog', label: 'Health guides' },
        { to: '/contact', label: 'Contact us' },
      ],
    },
  ];

  return (
    <footer className="hidden lg:block mt-16 bg-surface border-t border-line">
      <div className="app-container py-12 grid grid-cols-12 gap-8">
        <div className="col-span-4">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/logo.png" alt="" className="h-11 w-11 object-contain" />
            <span className="text-[19px] font-extrabold tracking-tight text-ink">
              Carewell<span className="text-primary">mart</span>
            </span>
          </Link>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-muted max-w-xs">
            Mobility aids, health monitors and home care essentials, delivered to your door.
          </p>
          <ul className="mt-6 space-y-2.5 text-sm text-ink-soft">
            <li className="flex items-start gap-2.5">
              <FiMapPin className="mt-0.5 shrink-0 text-ink-muted" />
              <span>Lajpat Nagar, Near Radha Swami Bhawan, Fatehabad 125050, Haryana</span>
            </li>
            <li className="flex items-center gap-2.5">
              <FiPhone className="shrink-0 text-ink-muted" />
              <a href="tel:+919896472169" className="hover:text-primary">+91 98964 72169</a>
            </li>
            <li className="flex items-center gap-2.5">
              <FiMail className="shrink-0 text-ink-muted" />
              <a href="mailto:care@saundaryashringar.com" className="hover:text-primary break-all">care@saundaryashringar.com</a>
            </li>
          </ul>
        </div>

        {columns.map((col) => (
          <div key={col.title} className="col-span-2">
            <h3 className="text-sm font-bold text-ink">{col.title}</h3>
            <ul className="mt-4 space-y-2.5">
              {col.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-sm text-ink-muted hover:text-primary">{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-line">
        <div className="app-container py-5 flex items-center justify-between gap-4 text-sm text-ink-muted">
          <p>© {year} Carewellmart Pvt Ltd</p>
          <div className="flex items-center gap-2">
            <a href="https://api.whatsapp.com/send?phone=919896472169" target="_blank" rel="noreferrer" aria-label="WhatsApp" className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white hover:text-primary"><FaWhatsapp size={18} /></a>
            <a href="https://www.instagram.com/saundaryashringarpvtltd" target="_blank" rel="noreferrer" aria-label="Instagram" className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white hover:text-primary"><FiInstagram size={18} /></a>
            <a href="https://facebook.com/saundaryashringarpvtltd/" target="_blank" rel="noreferrer" aria-label="Facebook" className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-white hover:text-primary"><FiFacebook size={18} /></a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
