import React from 'react';
import { PageHeader } from '../app/ui';
import { FiFileText, FiUserCheck, FiTarget, FiInfo, FiLock, FiDollarSign, FiShoppingBag, FiRefreshCcw, FiGlobe, FiAlertTriangle, FiCpu, FiExternalLink, FiShield, FiMail, FiMapPin, FiHeart } from 'react-icons/fi';

const sectionStyle = 'space-y-4';
const headingStyle = 'text-[19px] font-extrabold text-ink flex items-center gap-3';
const paragraphStyle = 'text-ink-soft text-[16px] leading-relaxed';
const bulletListStyle = 'list-disc pl-5 text-ink-soft text-[16px] leading-relaxed space-y-2 marker:text-primary';
const iconStyle = 'text-primary shrink-0';

const TermsAndConditions = () => {
  return (
    <div className="min-h-screen bg-white pb-10">
      <PageHeader title="Terms & Conditions" subtitle="Effective 23 April 2026" />
      <div className="app-container max-w-3xl pt-4 lg:pt-0">

      <div className="space-y-10">
        {/* Introduction */}
        <section className={sectionStyle}>
          <p className="text-ink text-[17px] leading-relaxed rounded-2xl bg-primary-soft px-5 py-4">
            Welcome to Carewellmart Private Limited, your online store for mobility aids, health
            monitors and home-care medical supplies. These Terms & Conditions (“Terms”) govern your
            access to and use of the Carewellmart website and app.
          </p>
          <p className={paragraphStyle}>
            By accessing, browsing, or purchasing from our website or app, you agree to be bound by these
            Terms along with our Privacy Policy. If you do not agree, please discontinue use of the
            platform.
          </p>
        </section>

        {/* 1. About Us */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiInfo className={iconStyle} size={20} />
            <h2>1. About Us</h2>
          </div>
          <p className="text-sm font-bold text-brand-pink mb-3">
            CAREWELLMART PRIVATE LIMITED
          </p>
          <p className={paragraphStyle}>
            Carewellmart Private Limited sells mobility aids, health monitoring devices and
            home-care medical supplies, delivered to your door. We are committed to genuine
            products from trusted manufacturers and to a simple, reliable shopping experience.
          </p>
          <div className="p-4 bg-brand-pink/[0.02] rounded-xl border border-brand-pink/5 space-y-3">
            <div>
              <p className="text-[13px] font-bold text-brand-pink mb-1">CIN</p>
              <p className="text-sm font-semibold text-brand-dark">U47722HR2026PTC142451</p>
            </div>
            <div>
              <p className="text-[13px] font-bold text-brand-pink mb-1">Registered Office</p>
              <p className="text-sm font-semibold text-brand-dark">
                Plot No. 34, 4-291, Road No. 13, P.S. Rao Nagar, Near Sai Baba Temple, Dammaiguda<br />
                Medchal-Malkajgiri District, Hyderabad, Telangana – 500083, India
              </p>
            </div>
          </div>
        </section>

        {/* 2. Acceptance of Terms */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiFileText className={iconStyle} size={20} />
            <h2>2. Acceptance of Terms</h2>
          </div>
          <p className={paragraphStyle}>By using our website or app, you:</p>
          <ul className={bulletListStyle}>
            <li>Agree to comply with these Terms and applicable laws</li>
            <li>Accept any updates or modifications made from time to time</li>
            <li>Acknowledge that continued use constitutes acceptance of revised Terms</li>
          </ul>
          <p className="text-xs text-ink-muted">We reserve the right to update these Terms at our sole discretion.</p>
        </section>

        {/* 3. Eligibility */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiUserCheck className={iconStyle} size={20} />
            <h2>3. Eligibility</h2>
          </div>
          <ul className={bulletListStyle}>
            <li>Users must be 18 years or older to make purchases</li>
            <li>Minors may use the platform only under parental or guardian supervision</li>
            <li>We reserve the right to restrict or terminate access if eligibility criteria are not met</li>
          </ul>
        </section>

        {/* 4. User Conduct */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiTarget className={iconStyle} size={20} />
            <h2>4. User Conduct</h2>
          </div>
          <div className="grid md:grid-cols-2 gap-8">
            <div className="space-y-3 bg-green-50/30 p-6 rounded-2xl border border-green-100/50">
              <h3 className="text-xs font-bold text-green-700">You Agree To</h3>
              <ul className={bulletListStyle}>
                <li>Provide accurate information</li>
                <li>Use for lawful purposes only</li>
                <li>Maintain platform security</li>
              </ul>
            </div>
            <div className="space-y-3 bg-red-50/30 p-6 rounded-2xl border border-red-100/50">
              <h3 className="text-xs font-bold text-red-700">You Agree Not To</h3>
              <ul className={bulletListStyle}>
                <li>Post harmful or abusive content</li>
                <li>Upload viruses or malware</li>
                <li>Impersonate others</li>
                <li>Engage in fraudulent activities</li>
              </ul>
            </div>
          </div>
          <p className="text-[13px] text-ink-muted font-bold text-center">Violation may result in suspension or termination of access.</p>
        </section>

        {/* 5. Account & Security */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiLock className={iconStyle} size={20} />
            <h2>5. Account & Security</h2>
          </div>
          <ul className={bulletListStyle}>
            <li>You are responsible for maintaining the confidentiality of your account credentials</li>
            <li>All activities under your account are your responsibility</li>
            <li>We reserve the right to suspend accounts with false or misleading information</li>
          </ul>
        </section>

        {/* 6. Orders & Pricing */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiDollarSign className={iconStyle} size={20} />
            <h2>6. Orders, Pricing & Payments</h2>
          </div>
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-bold text-brand-pink mb-3">Pricing</h3>
              <p className={paragraphStyle}>All prices are shown on the website and app and include applicable GST unless stated otherwise. Shipping or handling charges, where applicable, are shown at checkout before you pay.</p>
            </div>
            <div>
              <h3 className="text-sm font-bold text-brand-pink mb-3">Order Acceptance</h3>
              <p className={paragraphStyle}>Placing an order constitutes an offer to purchase. The Company reserves the right to accept, reject, or cancel orders at any time before delivery due to stock unavailability or logistics issues.</p>
            </div>
            <div>
              <h3 className="text-sm font-bold text-brand-pink mb-3">Payments</h3>
              <p className={paragraphStyle}>Payments are processed via secure third-party payment gateways. You agree to use only authorized payment methods. We are not liable for unauthorized transactions due to user negligence.</p>
            </div>
          </div>
        </section>

        {/* 7. Product Info */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiShoppingBag className={iconStyle} size={20} />
            <h2>7. Product Information</h2>
          </div>
          <ul className={bulletListStyle}>
            <li>We strive to ensure accurate product descriptions, specifications and images</li>
            <li>Minor variations in colour, packaging or design may occur due to display settings or manufacturer updates</li>
            <li>Please check sizes, weight limits and specifications (for example, for wheelchairs, walkers and supports) before ordering</li>
            <li>Device warranties, where offered, are provided by the manufacturer as stated on the product page or packaging</li>
            <li>Products are intended for personal use only and not for resale unless permitted</li>
          </ul>
        </section>

        {/* 8. Health & Medical Disclaimer */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiHeart className={iconStyle} size={20} />
            <h2>8. Health & Medical Disclaimer</h2>
          </div>
          <ul className={bulletListStyle}>
            <li>Product information on our platform is for general guidance only and is not a substitute for advice, diagnosis or treatment from a qualified doctor or healthcare professional</li>
            <li>Consult your doctor before using any product to manage a medical condition, and follow the manufacturer’s instructions for use, care and safety</li>
            <li>Readings from home health monitors (such as blood pressure monitors, glucometers and oximeters) are indicative and should be confirmed with your doctor before making any treatment decision</li>
            <li>In a medical emergency, contact your doctor or local emergency services immediately; do not rely on our platform or customer support</li>
          </ul>
        </section>

        {/* 9. Returns & Refunds */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiRefreshCcw className={iconStyle} size={20} />
            <h2>9. Returns, Refunds & Cancellations</h2>
          </div>
          <p className={paragraphStyle}>
            All returns, refunds, and cancellations are governed by our <a href="/return-policy" className="text-brand-pink font-bold hover:underline">Return & Refund Policy</a>. 
            <br/><br/>
            <strong>Hygiene Clause:</strong> For hygiene and safety reasons, opened or used personal care and medical consumables cannot be returned. We offer a 3–7 days return window for eligible, sealed, and unused items. All returned items are subject to a strict warehouse inspection process before any refund is approved to avoid any discrepancies.
          </p>
        </section>

        {/* 10. Shipping & Delivery */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiMapPin className={iconStyle} size={20} />
            <h2>10. Shipping & Delivery</h2>
          </div>
          <p className={paragraphStyle}>
            We strive to dispatch all orders promptly. Estimated delivery timelines are typically 3–7 business days depending on your location. The Company shall not be held liable for any delays in delivery caused by third-party logistics partners, incorrect addresses provided by the customer, or unforeseen circumstances.
          </p>
        </section>

        {/* 11. Force Majeure */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiAlertTriangle className={iconStyle} size={20} />
            <h2>11. Force Majeure</h2>
          </div>
          <p className={paragraphStyle}>
            The Company shall not be held liable for any delays, cancellations, or failure to perform its obligations caused by events beyond its reasonable control. Such events include, but are not limited to, natural disasters, strikes, lockouts, pandemics, government actions, or other unforeseen circumstances.
          </p>
        </section>

        {/* 12. Availability */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiGlobe className={iconStyle} size={20} />
            <h2>12. Website & App Availability</h2>
          </div>
          <ul className={bulletListStyle}>
            <li>The website and app may undergo maintenance, updates, or interruptions</li>
            <li>We do not guarantee uninterrupted or error-free access</li>
            <li>We are not liable for delays or disruptions beyond our control</li>
          </ul>
        </section>

        {/* 13. Disclaimer */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiAlertTriangle className={iconStyle} size={20} />
            <h2>13. Disclaimer of Warranties</h2>
          </div>
          <p className={paragraphStyle}>All services and content are provided on an “as is” and “as available” basis. We do not guarantee complete accuracy or secure operation.</p>
          <div className="bg-gray-50/50 p-6 rounded-2xl border border-gray-100">
            <p className="text-xs font-bold text-brand-dark mb-3">We disclaim liability for:</p>
            <ul className={bulletListStyle}>
              <li>Financial loss or data loss</li>
              <li>Business interruption</li>
              <li>Unauthorized transactions</li>
              <li>Issues arising from third-party services</li>
            </ul>
          </div>
        </section>

        {/* 14. Intellectual Property */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiCpu className={iconStyle} size={20} />
            <h2>14. Intellectual Property</h2>
          </div>
          <p className={paragraphStyle}>All content on our website and app, including text, images, logos, and design, is the property of Carewellmart Private Limited or its licensors.</p>
          <ul className={bulletListStyle}>
            <li><span className="font-bold">You may:</span> Access content for personal use.</li>
            <li><span className="font-bold text-red-600">You may NOT:</span> Copy, reproduce, distribute, or exploit content without prior written permission.</li>
          </ul>
        </section>

        {/* 15. Third-Party Services */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiExternalLink className={iconStyle} size={20} />
            <h2>15. Third-Party Services</h2>
          </div>
          <ul className={bulletListStyle}>
            <li>The website and app may contain links or integrations with third-party services (such as payment gateways and courier partners)</li>
            <li>We do not control or endorse such services</li>
            <li>Use of third-party platforms is at your own risk</li>
          </ul>
        </section>

        {/* 16. Limitation of Liability */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiAlertTriangle className={iconStyle} size={20} />
            <h2>16. Limitation of Liability</h2>
          </div>
          <p className="text-ink text-base md:text-lg leading-relaxed font-bold border-l-4 border-brand-pink pl-6 py-2 bg-brand-pink/[0.02] rounded-r-xl">
            To the maximum extent permitted by law, our liability shall be limited to the value of the
            purchased product. We shall not be liable for indirect or consequential damages.
          </p>
        </section>

        {/* 17. Governing Law */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiShield className={iconStyle} size={20} />
            <h2>17. Governing Law & Jurisdiction</h2>
          </div>
          <p className={paragraphStyle}>
            These Terms are governed by the laws of India.
            All disputes shall be subject to the exclusive jurisdiction of courts in Hyderabad, Telangana.
          </p>
        </section>

        {/* 18. Severability */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiFileText className={iconStyle} size={20} />
            <h2>18. Severability</h2>
          </div>
          <p className={paragraphStyle}>If any provision of these Terms is found to be invalid or unenforceable, the remaining provisions shall continue in full force and effect.</p>
        </section>

        {/* 19. Grievance Officer */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiUserCheck className={iconStyle} size={20} />
            <h2>19. Grievance Officer</h2>
          </div>
          <p className={paragraphStyle}>
            In accordance with the Consumer Protection (E-Commerce) Rules, India, the name and contact details of the Grievance Officer are provided below. The Grievance Officer will acknowledge your concerns within 48 hours and resolve them within 1 month from the date of receipt.
          </p>
          <div className="p-4 bg-brand-pink/[0.02] rounded-xl border border-brand-pink/5 space-y-3">
            <div>
              <p className="text-[13px] font-bold text-brand-pink mb-1">Name</p>
              <p className="text-sm font-semibold text-brand-dark">Sunil Kumar</p>
            </div>
            <div>
              <p className="text-[13px] font-bold text-brand-pink mb-1">Email</p>
              <a href="mailto:carewellecom@gmail.com,carewellmart.business@gmail.com" className="text-sm text-brand-dark hover:text-brand-pink transition-colors">carewellecom@gmail.com, carewellmart.business@gmail.com</a>
            </div>
          </div>
        </section>

        {/* 20. Contact Us */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiMail className={iconStyle} size={20} />
            <h2>20. Contact Us</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-6 bg-brand-pink/[0.02] p-6 rounded-2xl border border-brand-pink/5">
            <div>
              <p className="text-[13px] font-bold text-brand-pink mb-1">Email</p>
              <a href="mailto:carewellecom@gmail.com,carewellmart.business@gmail.com" className="text-sm text-brand-dark hover:text-brand-pink transition-colors">carewellecom@gmail.com, carewellmart.business@gmail.com</a>
            </div>
            <div>
              <p className="text-[13px] font-bold text-brand-pink mb-1">WhatsApp</p>
              <a href="https://api.whatsapp.com/send?phone=919848488580" target="_blank" rel="noreferrer" className="text-sm text-brand-dark hover:text-brand-pink transition-colors">+91-9848488580</a>
            </div>
            <div>
              <p className="text-[13px] font-bold text-brand-pink mb-1">Address</p>
              <p className="text-sm text-brand-dark flex gap-2"><FiMapPin className="mt-1 shrink-0" size={12} /> Plot No. 34, 4-291, Road No. 13, P.S. Rao Nagar, Near Sai Baba Temple, Dammaiguda, Medchal-Malkajgiri District, Hyderabad, Telangana – 500083, India</p>
            </div>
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

export default TermsAndConditions;
