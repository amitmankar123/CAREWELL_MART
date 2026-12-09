import React from 'react';
import { PageHeader } from '../app/ui';
import { FiRefreshCcw, FiPackage, FiSlash, FiTarget, FiBox, FiXCircle, FiCheckSquare, FiCreditCard, FiClock, FiDollarSign, FiTruck, FiBell, FiShield, FiMail } from 'react-icons/fi';

const sectionStyle = 'space-y-4';
const headingStyle = 'text-[19px] font-extrabold text-ink flex items-center gap-3';
const paragraphStyle = 'text-ink-soft text-[16px] leading-relaxed';
const bulletListStyle = 'list-disc pl-5 text-ink-soft text-[16px] leading-relaxed space-y-2 marker:text-primary';
const iconStyle = 'text-primary shrink-0';

const ReturnPolicy = () => {
  return (
    <div className="min-h-screen bg-white pb-10">
      <PageHeader title="Return & Refund Policy" subtitle="Effective 23 April 2026" />
      <div className="app-container max-w-3xl pt-4 lg:pt-0">

      <div className="space-y-10">
        {/* Introduction */}
        <section className={sectionStyle}>
          <p className="text-ink text-[17px] leading-relaxed rounded-2xl bg-primary-soft px-5 py-4">
            At Carewellmart Private Limited, customer satisfaction is our priority. This Return
            & Refund Policy outlines the terms and conditions governing returns,
            cancellations, and refunds for purchases made through the Carewellmart website and app.
          </p>
          <p className={paragraphStyle}>
            By placing an order on our website, you agree to the terms set forth below.
          </p>
        </section>

        {/* 1. About Us */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiShield className={iconStyle} size={20} />
            <h2>1. About Us</h2>
          </div>
          <p className="text-sm font-bold text-brand-pink mb-3">
            CAREWELLMART PRIVATE LIMITED
          </p>
          <p className={paragraphStyle}>
            Carewellmart Private Limited is a company incorporated under the laws of India.
          </p>
          <div className="p-4 bg-brand-pink/[0.02] rounded-xl border border-brand-pink/5 space-y-3">
            <div>
              <p className="text-[13px] font-bold text-brand-pink mb-1">CIN</p>
              <p className="text-sm font-semibold text-brand-dark">U47722HR2026PTC142451</p>
            </div>
            <div>
              <p className="text-[13px] font-bold text-brand-pink mb-1">Registered Office</p>
              <p className="text-sm font-semibold text-brand-dark">
                Plot No. 34, 4-291, Road No. 13, P.S. Rao Nagar, Near Sai Baba Temple, Dammaiguda, Medchal-Malkajgiri District, Hyderabad, Telangana – 500083, India
              </p>
            </div>
          </div>
          <p className={paragraphStyle}>
            We are committed to offering high-quality, carefully curated products to our customers.
          </p>
        </section>

        {/* 2. Return Eligibility */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiPackage className={iconStyle} size={20} />
            <h2>2. Return Eligibility</h2>
          </div>
          <p className={paragraphStyle}>Returns are accepted subject to the following conditions:</p>
          <ul className={bulletListStyle}>
            <li className="font-semibold text-brand-pink">Each product shows its own return window on its product page. A return request must be made within that many days of delivery.</li>
            <li>Products marked "Returns not available" cannot be returned. If an order contains such a product, the order cannot be returned.</li>
            <li>The product must be unused, undamaged, and in its original packaging.</li>
            <li>The original invoice must be provided.</li>
          </ul>
          <p className={paragraphStyle}>
            Replacements and exchanges are not available at the moment. Approved returns are refunded to your bank account.
          </p>
        </section>

        {/* 3. Non-Returnable Conditions */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiSlash className={iconStyle} size={20} />
            <h2>3. Non-Returnable Conditions</h2>
          </div>
          <p className={paragraphStyle}>Returns will not be accepted under the following circumstances:</p>
          <ul className={bulletListStyle}>
            <li>The product has been used beyond basic inspection.</li>
            <li>Original packaging, tags, or accessories are missing or damaged.</li>
            <li>Serial numbers or barcodes do not match our records.</li>
            <li>The product shows signs of physical damage or tampering.</li>
            <li>Free gifts or bundled items are not returned along with the product.</li>
            <li>Items categorized as non-returnable.</li>
          </ul>
        </section>

        {/* 4. Special Category Returns */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiTarget className={iconStyle} size={20} />
            <h2>4. Special Category Returns</h2>
          </div>
          <ul className={bulletListStyle}>
            <li>Personal care and hygiene items (such as bandages, dressings and other consumables) cannot be returned once the safety seal is broken.</li>
            <li>Products must be returned in their original sealed and unused condition.</li>
          </ul>
        </section>

        {/* 5. Bundled & Promotional Products */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiBox className={iconStyle} size={20} />
            <h2>5. Bundled & Promotional Products</h2>
          </div>
          <p className={paragraphStyle}>For orders containing combo offers or promotional bundles:</p>
          <ul className={bulletListStyle}>
            <li>All items must be returned together to be eligible for a refund.</li>
            <li>Partial returns are not accepted for bundled products.</li>
          </ul>
        </section>

        {/* 6. Order Cancellation */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiXCircle className={iconStyle} size={20} />
            <h2>6. Order Cancellation</h2>
          </div>
          <div className="grid md:grid-cols-2 gap-8">
            <div className="space-y-3 bg-gray-50/50 p-6 rounded-2xl border border-gray-100">
              <h3 className="text-sm font-bold text-brand-dark">Before Dispatch</h3>
              <ul className={bulletListStyle}>
                <li>Orders may be canceled fully or partially prior to dispatch.</li>
                <li>Refunds will be initiated within 5–7 working days after approval.</li>
              </ul>
            </div>
            <div className="space-y-3 bg-gray-50/50 p-6 rounded-2xl border border-gray-100">
              <h3 className="text-sm font-bold text-brand-dark">After Dispatch</h3>
              <ul className={bulletListStyle}>
                <li>Orders cannot be canceled once shipped.</li>
                <li>Returns can be initiated after delivery as per this policy.</li>
              </ul>
            </div>
          </div>
        </section>

        {/* 7. Quality Check */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiCheckSquare className={iconStyle} size={20} />
            <h2>7. Quality Check & Approval</h2>
          </div>
          <ul className={bulletListStyle}>
            <li>All returned items are subject to quality inspection.</li>
            <li>Refunds are processed only after the product passes inspection.</li>
            <li>Returns failing the quality check may be rejected.</li>
          </ul>
        </section>

        {/* 8. Refund Policy */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiCreditCard className={iconStyle} size={20} />
            <h2>8. Refund Policy</h2>
          </div>
          <p className={paragraphStyle}>Refunds will be processed in the following cases:</p>
          <ul className={bulletListStyle}>
            <li>The product is defective or damaged upon delivery.</li>
            <li>The return request meets all eligibility criteria.</li>
          </ul>
          <div className="mt-4 p-4 bg-brand-pink/[0.03] rounded-xl border border-brand-pink/5">
            <p className="text-xs font-bold text-brand-pink mb-2">Exclusions:</p>
            <ul className={bulletListStyle}>
              <li>Shipping and handling charges are non-refundable.</li>
              <li>Deductions may apply for missing items, accessories, or damages.</li>
            </ul>
          </div>
        </section>

        {/* 9. Refund Timeline */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiClock className={iconStyle} size={20} />
            <h2>9. Refund Timeline</h2>
          </div>
          <ul className={bulletListStyle}>
            <li>Refunds are credited within <span className="font-bold">5–7 business days</span> after approval.</li>
            <li>The amount will be credited to the original payment method.</li>
            <li>Final credit timelines may vary depending on your bank or payment provider.</li>
          </ul>
        </section>

        {/* 10. Refund Method */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiDollarSign className={iconStyle} size={20} />
            <h2>10. Refund Method</h2>
          </div>
          <ul className={bulletListStyle}>
            <li>Refunds are processed via standard banking/payment channels.</li>
            <li>In case of split payments, the refund method may be determined at our discretion.</li>
          </ul>
        </section>

        {/* 11. Reverse Pickup */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiTruck className={iconStyle} size={20} />
            <h2>11. Reverse Pickup</h2>
          </div>
          <ul className={bulletListStyle}>
            <li>Returns are facilitated through our logistics partners.</li>
            <li>Initial approval is only to schedule the reverse pickup.</li>
            <li>The final refund is processed only after the item passes warehouse inspection.</li>
            <li>Customers must ensure the product is securely packed for collection.</li>
          </ul>
        </section>

        {/* 12. Updates */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiBell className={iconStyle} size={20} />
            <h2>12. Updates & Communication</h2>
          </div>
          <p className={paragraphStyle}>We will keep you informed regarding:</p>
          <ul className={bulletListStyle}>
            <li>Return request status</li>
            <li>Refund progress</li>
          </ul>
          <p className={paragraphStyle}>All updates will be shared via your registered email or mobile number.</p>
        </section>

        {/* 13. Governing Law */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiShield className={iconStyle} size={20} />
            <h2>13. Governing Law</h2>
          </div>
          <p className={paragraphStyle}>
            This policy is governed by the laws of India. Any disputes arising shall be subject to the
            exclusive jurisdiction of courts in Hyderabad, Telangana.
          </p>
        </section>

        {/* 14. Contact Us */}
        <section className={sectionStyle}>
          <div className={headingStyle}>
            <FiMail className={iconStyle} size={20} />
            <h2>14. Contact Us</h2>
          </div>
          <p className={paragraphStyle}>For any queries related to returns, refunds, or support, please contact:</p>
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
              <p className="text-sm text-brand-dark">Plot No. 34, 4-291, Road No. 13, P.S. Rao Nagar, Near Sai Baba Temple, Dammaiguda, Medchal-Malkajgiri District, Hyderabad, Telangana – 500083, India</p>
            </div>
          </div>
        </section>

        <div className="pt-10 border-t border-brand-pink/10 text-center">
          <p className="text-[13px] text-ink-muted font-bold">
            © 2026 Carewellmart Private Limited. Quality Uncompromised, Service Guaranteed.
          </p>
        </div>
      </div>
      </div>
    </div>
  );
};

export default ReturnPolicy;

