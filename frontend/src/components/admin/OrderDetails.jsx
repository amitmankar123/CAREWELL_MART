import React, { useRef, useState } from 'react';
import { FiTruck, FiUsers, FiDownload, FiCreditCard, FiShoppingBag, FiMapPin, FiFileText } from 'react-icons/fi';
import InvoiceTemplate from './InvoiceTemplate';
import { choiceSummary } from '../../utils/sizePricing';
import { STEPS, canMoveTo, currentStep } from '../../utils/orderStages';

const Section = ({ icon, title, children }) => (
  <section className="bg-white border border-gray-100 rounded-xl p-4 space-y-3">
    <h3 className="text-[10px] font-black text-brand-dark uppercase tracking-widest flex items-center gap-2 border-b border-gray-50 pb-2">
      <span className="text-brand-pink">{icon}</span> {title}
    </h3>
    {children}
  </section>
);

// Everything about one order, shown under its row on the admin Orders page.
// onMove(step) and onUpdateTracking(text) save the change.
const OrderDetails = ({ order, codCharge, onMove, onUpdateTracking }) => {
  const [trackingInput, setTrackingInput] = useState(order.trackingId || '');
  const step = currentStep(order);
  const [isSaving, setIsSaving] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const invoiceRef = useRef(null);

  const address = order.shippingAddress || {};
  const cityLine = [address.city, address.district, address.state].filter(Boolean).join(', ');
  const refund = order.returnAction === 'Refund' ? order.refundAccountDetails : null;

  const saveTracking = async () => {
    setIsSaving(true);
    await onUpdateTracking(trackingInput);
    setIsSaving(false);
  };

  const handlePrint = async () => {
    const opt = {
      margin: 0,
      filename: `invoice_${order._id.slice(-6)}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    const element = invoiceRef.current.firstElementChild;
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

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-start">
      <Section icon={<FiShoppingBag size={12} />} title="Items">
        <div className="divide-y divide-gray-50">
          {order.items?.map((item, i) => (
            <div key={i} className="flex justify-between gap-4 pb-3 pt-3 first:pt-0 text-[10px] font-bold text-gray-700 leading-normal">
              <div className="flex flex-col">
                <span>{item.name || 'Unknown Product'} x{item.quantity}</span>
                {choiceSummary(item) && <span className="text-[8px] text-brand-pink font-black uppercase tracking-widest mt-0.5">{choiceSummary(item)}</span>}
              </div>
              <span className="shrink-0">₹{item.price * item.quantity}</span>
            </div>
          ))}
        </div>
        <div className="border-t border-gray-100 pt-3 space-y-2 text-[10px] font-bold">
          <div className="flex justify-between">
            <span className="text-gray-500 font-medium">Shipping Charge</span>
            <span className="text-green-600 font-black">{order.shippingAmount > 0 ? `₹${order.shippingAmount}` : 'FREE'}</span>
          </div>
          {order.paymentMethod === 'COD' && order.totalAmount > (order.subTotal + (order.shippingAmount || 0)) && (
            <div className="flex justify-between">
              <span className="text-gray-500 font-medium">COD Convenience Fee</span>
              <span className="text-brand-gold">₹{codCharge || 0}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-gray-100 pt-2.5 text-xs font-black text-brand-dark">
            <span>TOTAL ({order.paymentMethod || 'PayNow'})</span>
            <span className="text-brand-pink">₹{order.totalAmount}</span>
          </div>
        </div>
      </Section>

      <div className="space-y-3">
        <Section icon={<FiUsers size={12} />} title="Customer Detail">
          <div className="space-y-0.5 text-[10px] font-medium text-gray-500 break-words">
            <p className="text-[11px] font-black text-gray-800 uppercase tracking-tight">{order.user?.name || address.name || 'Unknown'}</p>
            <p>{address.email || order.user?.email || 'No email'}</p>
            <p>{order.user?.phone || address.phone || 'No phone'}</p>
          </div>
        </Section>

        <Section icon={<FiMapPin size={12} />} title="Shipping To">
          <p className="text-[10px] font-medium text-gray-600 leading-relaxed break-words">
            {address.address || 'No Address Provided'}<br />
            {cityLine}{address.pincode ? ` - ${address.pincode}` : ''}
          </p>
        </Section>

        {refund && (
          <Section icon={<FiCreditCard size={12} />} title="Refund Destination">
            <dl className="grid grid-cols-2 gap-3 text-[10px] font-bold text-gray-700 break-words">
              {[['Account Holder', refund.accountName], ['Account Number', refund.accountNumber], ['Bank', refund.bankName], ['IFSC', refund.ifscCode]].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-[8px] font-black uppercase text-gray-400">{label}</dt>
                  <dd>{value || 'N/A'}</dd>
                </div>
              ))}
            </dl>
          </Section>
        )}
      </div>

      <div className="space-y-3">
        <Section icon={<FiTruck size={12} />} title="Current Status">
          <select
            aria-label="Order status"
            value={step?.label || ''}
            onChange={(e) => onMove(STEPS.find((s) => s.label === e.target.value))}
            className="w-full bg-white border border-gray-200 text-[10px] font-bold px-3 py-2 rounded-lg outline-none focus:border-brand-pink"
          >
            {!step && <option value="" disabled>Payment not received</option>}
            {/* A delivered order can be returned but not cancelled, so that choice goes away */}
            {STEPS.filter((s) => s.section !== 'Cancelled' || order.status !== 'Delivered').map((s) => (
              <option key={s.label} value={s.label} disabled={!canMoveTo(order, s)}>{s.label}</option>
            ))}
          </select>
        </Section>

        <Section icon={<FiFileText size={12} />} title="Tracking ID / Notes">
          <textarea
            aria-label="Tracking ID or notes"
            value={trackingInput}
            onChange={(e) => setTrackingInput(e.target.value)}
            className="w-full h-16 bg-white border border-gray-200 rounded-lg p-2.5 text-[10px] font-medium outline-none focus:border-brand-pink leading-relaxed text-gray-700"
            placeholder="Add tracking ID or notes..."
          />
          <button
            onClick={saveTracking}
            disabled={isSaving || trackingInput === (order.trackingId || '')}
            className="w-full bg-brand-dark text-white rounded-lg px-5 py-2 text-[8px] font-black uppercase tracking-widest hover:bg-black transition-colors disabled:opacity-40 disabled:hover:bg-brand-dark"
          >
            {isSaving ? 'Saving...' : 'Update'}
          </button>
        </Section>

        <button
          onClick={handlePrint}
          disabled={isPrinting}
          className="w-full flex items-center justify-center gap-1.5 bg-white border border-gray-200 rounded-lg px-3 py-2 text-[8px] font-black uppercase tracking-widest text-brand-dark hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          <FiDownload size={10} /> {isPrinting ? 'Preparing...' : 'Print PDF'}
        </button>
      </div>

      {/* Off-screen invoice that Print PDF turns into a file */}
      <div ref={invoiceRef} aria-hidden="true" className="fixed top-[-9999px] left-[-9999px] opacity-0 pointer-events-none">
        <InvoiceTemplate order={order} />
      </div>
    </div>
  );
};

export default OrderDetails;
