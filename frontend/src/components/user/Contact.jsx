import React from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiPhone, FiMapPin, FiChevronRight, FiMessageSquare } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { PageHeader } from './app/ui';

// Contact details: update them here when they change.
const MAPS_URL = 'https://www.google.com/maps/search/?api=1&query=Plot%20No.%2034%2C%20Road%20No.%2013%2C%20P.S.%20Rao%20Nagar%2C%20Near%20Sai%20Baba%20Temple%2C%20Dammaiguda%2C%20Hyderabad%2C%20Telangana%20500083';

const channels = [
  { icon: FaWhatsapp, label: 'WhatsApp', value: '+91 98484 88580', href: 'https://api.whatsapp.com/send?phone=919848488580', note: 'Fastest reply' },
  { icon: FiPhone, label: 'Call us', value: '+91 98484 88580', href: 'tel:+919848488580' },
  { icon: FiMail, label: 'Email', value: 'carewellecom@gmail.com', href: 'mailto:carewellecom@gmail.com' },
  { icon: FiMail, label: 'Alternate email', value: 'carewellmart.business@gmail.com', href: 'mailto:carewellmart.business@gmail.com' },
];

const Contact = () => (
  <div className="min-h-screen bg-surface lg:bg-white pb-10">
    <PageHeader title="Contact us" subtitle="Questions about a product or order? We’re happy to help." />

    <div className="app-container pt-4 lg:pt-0 lg:grid lg:grid-cols-12 lg:gap-8 lg:items-start">
      <div className="lg:col-span-5 space-y-4">
        <div className="card divide-y divide-line">
          {channels.map(({ icon: Icon, label, value, href, note }) => (
            <a
              key={label}
              href={href}
              target={href.startsWith('http') ? '_blank' : undefined}
              rel={href.startsWith('http') ? 'noreferrer' : undefined}
              className="flex items-center gap-4 px-5 py-4 hover:bg-surface transition-colors first:rounded-t-2xl last:rounded-b-2xl"
            >
              <span className="w-11 h-11 rounded-full bg-primary-soft text-primary flex items-center justify-center shrink-0"><Icon size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] text-ink-muted">{label}{note ? ` · ${note}` : ''}</span>
                <span className="block text-[15px] font-semibold text-ink break-words">{value}</span>
              </span>
              <FiChevronRight className="text-ink-faint shrink-0" />
            </a>
          ))}
        </div>

        <Link to="/support" className="card flex items-center gap-4 px-5 py-4 hover:bg-surface">
          <span className="w-11 h-11 rounded-full bg-cta-soft text-cta flex items-center justify-center shrink-0"><FiMessageSquare size={20} /></span>
          <span className="flex-1">
            <span className="block text-[15px] font-semibold text-ink">Raise a request</span>
            <span className="block text-[13px] text-ink-muted">For order problems, returns and refunds</span>
          </span>
          <FiChevronRight className="text-ink-faint" />
        </Link>
      </div>

      <section className="mt-4 lg:mt-0 lg:col-span-7 card overflow-hidden">
        <iframe
          title="Store location"
          src="https://maps.google.com/maps?q=Plot%20No.%2034%2C%20Road%20No.%2013%2C%20P.S.%20Rao%20Nagar%2C%20Near%20Sai%20Baba%20Temple%2C%20Dammaiguda%2C%20Hyderabad%2C%20Telangana%20500083&t=&z=16&ie=UTF8&iwloc=&output=embed"
          className="w-full h-[240px] lg:h-[380px] block"
          style={{ border: 0 }}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
        <div className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex gap-3 flex-1">
            <FiMapPin className="text-ink-muted mt-0.5 shrink-0" size={20} />
            <div>
              <p className="text-[15px] font-semibold text-ink">Visit our store</p>
              <p className="text-[15px] text-ink-soft">Plot No. 34, 4-291, Road No. 13, P.S. Rao Nagar, Near Sai Baba Temple, Dammaiguda, Medchal-Malkajgiri District, Hyderabad, Telangana – 500083, India</p>
            </div>
          </div>
          <a href={MAPS_URL} target="_blank" rel="noreferrer" className="btn-outline btn-md shrink-0">Get directions</a>
        </div>
      </section>
    </div>
  </div>
);

export default Contact;
