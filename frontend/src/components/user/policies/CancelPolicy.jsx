import React from 'react';
import { PageHeader } from '../app/ui';

const sections = [
  {
    title: '1. Order cancellation',
    body: 'You can cancel your order at any time before it has been dispatched from our warehouse. To cancel, log into your account and open My orders, or contact our customer support immediately.',
  },
  {
    title: '2. After dispatch',
    body: 'Once an order has been dispatched, it cannot be cancelled. However, you may refuse the delivery of the package or return it within 7 days of receipt as per our Return Policy.',
  },
  {
    title: '3. Refunds',
    body: 'For prepaid orders, the refund will be initiated within 7 working days after the cancellation request is successfully processed. The amount will be credited back to the original payment method used during the transaction.',
  },
  {
    title: "4. Store's rights",
    body: 'Under rare circumstances, Carewellmart reserves the right to cancel an order due to stock unavailability, pricing errors, or suspicion of fraudulent activity. You will be notified via email or phone if such a situation arises.',
  },
];

const CancelPolicy = () => (
  <div className="min-h-screen bg-white pb-10">
    <PageHeader title="Cancellation Policy" subtitle="Carewellmart Private Limited · CIN U47722HR2026PTC142451" />
    <div className="app-container max-w-3xl pt-4 lg:pt-0 space-y-8">
      {sections.map((s) => (
        <section key={s.title}>
          <h2 className="text-[19px] font-extrabold text-ink">{s.title}</h2>
          <p className="mt-2 text-[16px] text-ink-soft leading-relaxed">{s.body}</p>
        </section>
      ))}
      <p className="rounded-2xl bg-primary-soft px-5 py-4 text-[16px] text-ink leading-relaxed">
        For any questions about your order, write to us at{' '}
        <a href="mailto:care@saundaryashringar.com" className="font-semibold text-primary">care@saundaryashringar.com</a> or{' '}
        <a href="mailto:saundaryashringar02@gmail.com" className="font-semibold text-primary">saundaryashringar02@gmail.com</a>.
      </p>
    </div>
  </div>
);

export default CancelPolicy;
