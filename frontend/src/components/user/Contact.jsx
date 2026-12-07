import React from 'react';
import { Link } from 'react-router-dom';
import { FiMail, FiPhone, FiMapPin, FiInstagram, FiFacebook, FiTwitter, FiChevronRight, FiMessageSquare } from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { PageHeader } from './app/ui';

// Contact details are unchanged from the previous site; update them here when they change.
const MAPS_URL = 'https://www.google.com/maps/place/Saundarya+Shringar+Pvt+Ltd/@29.513181,75.450953,17z/data=!3m1!4b1!4m6!3m5!1s0x391165f71de40eb9:0x4cb85d5df39475ff!8m2!3d29.513181!4d75.450953!16s%2Fg%2F11z3vht47m?entry=ttu';

const channels = [
  { icon: FaWhatsapp, label: 'WhatsApp', value: '+91 98964 72169', href: 'https://api.whatsapp.com/send?phone=919896472169', note: 'Fastest reply' },
  { icon: FiPhone, label: 'Call us', value: '+91 98964 72169', href: 'tel:+919896472169' },
  { icon: FiPhone, label: 'Landline', value: '01667 454631', href: 'tel:01667454631' },
  { icon: FiMail, label: 'Email', value: 'care@saundaryashringar.com', href: 'mailto:care@saundaryashringar.com' },
  { icon: FiMail, label: 'Alternate email', value: 'saundaryashringar02@gmail.com', href: 'mailto:saundaryashringar02@gmail.com' },
];

const socials = [
  { icon: FiInstagram, label: 'Instagram', href: 'https://www.instagram.com/saundaryashringarpvtltd/' },
  { icon: FiFacebook, label: 'Facebook', href: 'https://www.facebook.com/saundaryashringarpvtltd/' },
  { icon: FiTwitter, label: 'X (Twitter)', href: 'https://twitter.com/saundaryashringar' },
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

        <div className="card px-5 py-4">
          <p className="text-[13px] text-ink-muted">Follow us</p>
          <div className="mt-2 flex gap-2">
            {socials.map(({ icon: Icon, label, href }) => (
              <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label} className="w-11 h-11 rounded-full border border-line flex items-center justify-center text-ink-soft hover:bg-surface">
                <Icon size={20} />
              </a>
            ))}
          </div>
        </div>
      </div>

      <section className="mt-4 lg:mt-0 lg:col-span-7 card overflow-hidden">
        <iframe
          title="Store location"
          src="https://maps.google.com/maps?q=29.513181,75.450953&t=&z=16&ie=UTF8&iwloc=&output=embed"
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
              <p className="text-[15px] text-ink-soft">Lajpat Nagar, Near Radha Swami Bhawan, Fatehabad 125050, Haryana</p>
            </div>
          </div>
          <a href={MAPS_URL} target="_blank" rel="noreferrer" className="btn-outline btn-md shrink-0">Get directions</a>
        </div>
      </section>
    </div>
  </div>
);

export default Contact;
