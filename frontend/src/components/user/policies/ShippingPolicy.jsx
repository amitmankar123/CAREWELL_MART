import React from 'react';
import { PageHeader } from '../app/ui';
import { FiTruck, FiGlobe, FiMapPin, FiPackage, FiHelpCircle, FiShield, FiMail, FiPhone } from 'react-icons/fi';

const sectionStyle = 'space-y-4';
const headingStyle = 'text-[19px] font-extrabold text-ink flex items-center gap-3';
const paragraphStyle = 'text-ink-soft text-[16px] leading-relaxed';
const bulletListStyle = 'list-disc pl-5 text-ink-soft text-[16px] leading-relaxed space-y-2 marker:text-primary';
const iconStyle = 'text-primary shrink-0';

const ShippingPolicy = () => {
  return (
    <div className="min-h-screen bg-white pb-10">
      <PageHeader title="Shipping Policy" subtitle="Effective 23 April 2026" />
      <div className="app-container max-w-3xl pt-4 lg:pt-0">

      <div className="space-y-10">
        {/* Introduction */}
        <section className={sectionStyle}>
          <div className="mb-4 pb-4 border-b-2 border-brand-pink/20">
            <p className="text-[13px] font-bold text-brand-pink mb-2">Legal Entity</p>
            <p className="text-lg md:text-xl font-extrabold text-brand-dark">
              CAREWELLMART PRIVATE LIMITED
            </p>
          </div>
          <p className="text-ink text-[17px] leading-relaxed rounded-2xl bg-primary-soft px-5 py-4">
            At Carewellmart Private Limited, we are committed to delivering your orders in a
            timely, safe, and reliable manner. This Shipping Policy outlines our order processing,
            dispatch, and delivery procedures.
          </p>
        </section>

        {/* 1. Shipping Within India */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiTruck className={iconStyle} size={20} />
            <h2>1. Shipping Within India</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-8 bg-gray-50/30 p-6 rounded-2xl border border-gray-100">
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-brand-pink flex items-center gap-2">
                <FiPackage size={14} /> Order Processing
              </h3>
              <ul className={bulletListStyle}>
                <li className="font-semibold text-brand-dark">Orders are processed and dispatched within 20 working days from order confirmation.</li>
                <li>Working days: Monday to Friday (excluding public holidays).</li>
                <li>Orders placed on Sundays or public holidays will be processed on the next working day.</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-brand-pink flex items-center gap-2">
                <FiMapPin size={14} /> Delivery Timelines
              </h3>
              <ul className={bulletListStyle}>
                <li><span className="font-bold">Metro Cities:</span> 3–5 business days</li>
                <li><span className="font-bold">Non-Metro Locations:</span> 7–10 business days</li>
              </ul>
            </div>
          </div>

          <div className="p-4 bg-brand-pink/[0.02] rounded-xl border border-brand-pink/5">
            <p className="text-xs font-bold text-brand-pink mb-2">Possible Delays:</p>
            <ul className={bulletListStyle}>
              <li>High demand periods (festivals, sales, promotions).</li>
              <li>Temporary stock unavailability (dispatch may take 2–6 weeks).</li>
              <li>Unforeseen logistics or external factors.</li>
            </ul>
            <p className="text-[13px] text-ink-muted mt-3">In such cases, customers will be informed via email or phone updates.</p>
          </div>
        </section>

        {/* 2. International Shipping */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiGlobe className={iconStyle} size={20} />
            <h2>2. International Shipping</h2>
          </div>
          <p className={paragraphStyle}>
            We ship globally, including regions such as the USA, Europe, Singapore, and the Middle
            East.
          </p>

          <div className="grid md:grid-cols-2 gap-8">
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-brand-dark">Shipping Charges</h3>
              <ul className={bulletListStyle}>
                <li>International shipping charges are borne by the customer.</li>
                <li>Additional handling or service charges may apply.</li>
                <li>Final shipping cost is calculated based on weight and destination and displayed at checkout.</li>
              </ul>
            </div>
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-brand-dark">Customs & Duties</h3>
              <ul className={bulletListStyle}>
                <li>Customers are responsible for providing required documents for customs clearance.</li>
                <li>Custom duties, taxes, and import charges must be borne by the customer.</li>
                <li>If a shipment is held at customs, the customer is responsible for coordinating clearance.</li>
              </ul>
            </div>
          </div>

          <div className="mt-4 p-4 border-l-2 border-brand-pink bg-brand-pink/[0.01]">
            <p className="text-xs text-ink-muted">
              Note: Due to varying international regulations, delivery timelines cannot be guaranteed for
              international orders.
            </p>
          </div>
        </section>

        {/* 3. Order Tracking */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiPackage className={iconStyle} size={20} />
            <h2>3. Order Tracking</h2>
          </div>
          <ul className={bulletListStyle}>
            <li>Once dispatched, a tracking ID/link will be shared via email or SMS.</li>
            <li>Customers can track their shipment status in real time.</li>
          </ul>
        </section>

        {/* 4. Delivery Support */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiHelpCircle className={iconStyle} size={20} />
            <h2>4. Delivery Support & Issues</h2>
          </div>
          <p className={paragraphStyle}>
            If you face any delays, tracking issues, or delivery concerns, please contact us:
          </p>
          <div className="flex flex-col md:flex-row gap-6 p-6 bg-brand-dark/5 rounded-2xl">
            <a href="mailto:carewellecom@gmail.com,carewellmart.business@gmail.com" className="flex items-center gap-3 text-sm text-brand-dark hover:text-brand-pink transition-colors">
              <FiMail className="text-brand-pink" /> carewellecom@gmail.com, carewellmart.business@gmail.com
            </a>
            <a href="https://api.whatsapp.com/send?phone=919848488580" target="_blank" rel="noreferrer" className="flex items-center gap-3 text-sm text-brand-dark hover:text-brand-pink transition-colors">
              <FiPhone className="text-brand-pink" /> +91-9848488580
            </a>
          </div>
          <p className="text-[13px] text-ink-muted font-bold text-center mt-2">We aim to respond promptly and assist you with resolution.</p>
        </section>

        {/* 5. Governing Law */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiShield className={iconStyle} size={20} />
            <h2>5. Governing Law</h2>
          </div>
          <p className={paragraphStyle}>
            This Shipping Policy is governed by the laws of India.
            All disputes shall be subject to the jurisdiction of courts in Hyderabad, Telangana.
          </p>
        </section>

        {/* 6. Contact Information */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiMail className={iconStyle} size={20} />
            <h2>6. Contact Information</h2>
          </div>
          <div className="bg-brand-pink/[0.03] p-8 rounded-3xl border border-brand-pink/5 relative overflow-hidden group">
            <div className="relative z-10 space-y-4">
              <h3 className="font-serif text-lg text-brand-dark font-extrabold uppercase">Carewellmart Private Limited</h3>
              <div className="pb-4 border-b border-brand-pink/10">
                <p className="text-[13px] font-bold text-brand-pink mb-1">CIN</p>
                <p className="text-sm font-semibold text-brand-dark">U47722HR2026PTC142451</p>
              </div>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <p className="text-[13px] font-bold text-brand-pink">Address</p>
                  <p className="text-sm text-ink-soft leading-relaxed">
                    Plot No. 34, 4-291, Road No. 13, P.S. Rao Nagar, Near Sai Baba Temple, Dammaiguda<br />
                    Medchal-Malkajgiri District, Hyderabad, Telangana – 500083, India
                  </p>
                </div>
                <div className="space-y-2">
                  <p className="text-[13px] font-bold text-brand-pink">Direct Contact</p>
                  <p className="text-sm text-ink-soft">Email: carewellecom@gmail.com, carewellmart.business@gmail.com</p>
                  <p className="text-sm text-ink-soft">Phone: +91-9848488580</p>
                </div>
              </div>
            </div>
            {/* Subtle background decoration */}
            <FiTruck className="absolute -bottom-4 -right-4 text-brand-pink/5 w-32 h-32 transform -rotate-12 group-hover:rotate-0 transition-transform duration-700" />
          </div>
        </section>

        <div className="pt-10 border-t border-brand-pink/10 text-center">
          <p className="text-[13px] text-ink-muted font-bold">
            © 2026 Carewellmart Private Limited. All rights reserved.
          </p>
        </div>
      </div>
      </div>
    </div>
  );
};

export default ShippingPolicy;
