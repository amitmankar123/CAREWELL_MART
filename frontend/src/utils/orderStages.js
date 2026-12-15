// The admin's view of an order: which of the Orders page sections it belongs to, and
// what can happen to it next. Customers only ever see order.status; "To Accept",
// "To Pack" and "To Dispatch" are the admin's own steps within status 'Processing',
// saved in order.fulfilmentStage.

const OPEN_RETURN = ['Return Requested', 'Return Approved', 'Replacement Requested', 'Replacement Approved'];

// A delivered order whose return or replacement is still being handled.
export const hasOpenReturn = (order) => order.status === 'Delivered' && OPEN_RETURN.includes(order.returnStatus);

// Same rule as the dashboard: an online order is saved before the customer pays, so
// until the payment completes it is not an order to fulfil.
const isPaidOrCod = (order) => order.paymentMethod === 'COD' || order.paymentStatus === 'Completed';

// Every order is in exactly one section, so the counts add up to the total.
export const sectionOf = (order) => {
  if (order.status === 'Cancelled') return 'Cancelled';
  if (order.status === 'Shipped') return 'In Transit';
  if (order.status === 'Delivered') return 'Completed Orders';
  if (!isPaidOrCod(order)) return 'Unpaid';
  return order.fulfilmentStage || 'To Accept'; // Orders from before this field existed
};

// The steps an admin can move an order to, in order. `change` is what gets saved.
export const STEPS = [
  { section: 'To Accept', label: 'To Accept', change: { fulfilmentStage: 'To Accept' } },
  { section: 'To Pack', label: 'To Pack', change: { fulfilmentStage: 'To Pack' } },
  { section: 'To Dispatch', label: 'To Dispatch', change: { fulfilmentStage: 'To Dispatch' } },
  { section: 'In Transit', label: 'Shipped (In Transit)', change: { status: 'Shipped' } },
  { section: 'Completed Orders', label: 'Delivered', change: { status: 'Delivered' } },
  { section: 'Cancelled', label: 'Cancelled', change: { status: 'Cancelled' } }
];

const stepIndexOf = (order) => STEPS.findIndex((s) => s.section === sectionOf(order));

// null for an unpaid order, which is not on any step yet.
export const currentStep = (order) => STEPS[stepIndexOf(order)] || null;

// The admin's own steps can be undone; a status the customer has been told about can't.
export const canMoveTo = (order, step) => {
  if (sectionOf(order) === 'Unpaid') return step.section === 'Cancelled';
  if (step.change.fulfilmentStage) return order.status === 'Processing';
  return STEPS.indexOf(step) >= stepIndexOf(order);
};

// The button on each row that moves the order one step forward.
export const NEXT_ACTION = {
  'To Accept': { label: 'Accept', step: STEPS[1] },
  'To Pack': { label: 'Mark Packed', step: STEPS[2] },
  'To Dispatch': { label: 'Dispatch', step: STEPS[3] },
  'In Transit': { label: 'Mark Delivered', step: STEPS[4] }
};
