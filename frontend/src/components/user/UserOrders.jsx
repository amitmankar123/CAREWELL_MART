import React, { useState, useEffect, useMemo } from 'react';
import { FiPackage, FiTruck, FiX, FiUploadCloud, FiCreditCard, FiDownload, FiChevronRight, FiSearch, FiRefreshCw } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { useShop } from '../../context/ShopContext';
import api from '../../utils/api';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { PageHeader, ProductImage, Sheet, EmptyState, Spinner, formatINR } from './app/ui';

const RMAModal = ({ order, onClose, isBankOnly = false }) => {

    const { user } = useShop();
    const [reason, setReason] = useState('');
    // Replacement is switched off for now: every request is a return with refund.
    const action = 'Refund';
    const [images, setImages] = useState([]);
    const [isUploading, setIsUploading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    // Bank Details State (Prefilled from profile)
    const [bankDetails, setBankDetails] = useState({
        accountName: user?.bankDetails?.accountName || '',
        bankName: user?.bankDetails?.bankName || '',
        accountNumber: user?.bankDetails?.accountNumber || '',
        ifscCode: user?.bankDetails?.ifscCode || ''
    });

    const handleFileChange = async (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        setIsUploading(true);
        try {
            const uploadPromises = files.map(file => uploadToCloudinary(file));
            const urls = await Promise.all(uploadPromises);
            setImages(prev => [...prev, ...urls]);
        } catch (err) {
            setFormError("Photo upload failed. Try a smaller photo.");
        } finally {
            setIsUploading(false);
        }
    };

    const handleSubmit = async () => {
        setFormError('');
        if (!isBankOnly && !reason.trim()) return setFormError("Tell us what's wrong with the product.");
        setIsSubmitting(true);
        try {
            const payload = {
                returnReason: reason,
                returnAction: action,
                returnImages: images
            };

            if (action === 'Refund' || isBankOnly) {
                if (!bankDetails.accountNumber || !bankDetails.ifscCode) {
                    setIsSubmitting(false);
                    return setFormError("Add your account number and IFSC code so we can send the refund.");
                }
                payload.refundAccountDetails = bankDetails;
            }

            if (isBankOnly) {
                await api.patch(`/orders/${order._id}/update-refund-details`, { refundAccountDetails: bankDetails });
            } else {
                await api.patch(`/orders/${order._id}/request-return`, payload);
            }
            window.location.reload();

        } catch (error) {
            setFormError(error.response?.data?.message || "Your request could not be sent. Try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const bankField = (key, label, placeholder, transform = (v) => v) => (
        <div>
            <label htmlFor={`rma-${key}`} className="field-label">{label}</label>
            <input
                id={`rma-${key}`}
                type="text"
                value={bankDetails[key]}
                onChange={(e) => setBankDetails({ ...bankDetails, [key]: transform(e.target.value) })}
                className="field"
                placeholder={placeholder}
            />
        </div>
    );

    return (
        <Sheet
            open
            onClose={onClose}
            title={isBankOnly ? 'Refund account details' : 'Return for refund'}
            footer={
                <div className="flex gap-3">
                    <button type="button" onClick={onClose} className="btn-ghost btn-md flex-1">Cancel</button>
                    <button type="button" onClick={handleSubmit} disabled={isUploading || isSubmitting} className="btn-primary btn-md flex-[2]">
                        {isSubmitting ? 'Sending…' : isBankOnly ? 'Save details' : 'Send request'}
                    </button>
                </div>
            }
        >
            <p className="text-sm text-ink-muted">Order #{order.orderId}</p>

            {isBankOnly ? (
                <div className="mt-4 flex gap-3 rounded-2xl bg-ok-soft p-4">
                    <FiCreditCard className="text-ok shrink-0 mt-0.5" size={20} />
                    <p className="text-[15px] text-ink-soft">Your return was approved. Add the bank account where we should send your refund.</p>
                </div>
            ) : (
                <>
                    <div className="mt-4 flex gap-3 rounded-2xl bg-primary-soft p-4">
                        <FiTruck className="text-primary shrink-0 mt-0.5" size={20} />
                        <p className="text-[15px] text-ink-soft">Send the product back and we'll refund the amount to your bank account once it is approved.</p>
                    </div>

                    <label htmlFor="rma-reason" className="mt-5 field-label">What's the problem?</label>
                    <textarea
                        id="rma-reason"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="For example: the wheel arrived broken"
                        rows={3}
                        className="field h-auto py-3 resize-none"
                    />

                    <p className="mt-5 field-label">Photos {isUploading && <span className="font-normal text-primary">· uploading…</span>}</p>
                    <div className="flex flex-wrap gap-2">
                        {images.map((img, i) => (
                            <div key={i} className="w-16 h-16 rounded-xl overflow-hidden relative">
                                <img src={img} alt="" className="w-full h-full object-cover" />
                                <button type="button" aria-label="Remove photo" onClick={() => setImages(prev => prev.filter((_, idx) => idx !== i))} className="absolute top-1 right-1 w-5 h-5 rounded-full bg-ink/70 text-white flex items-center justify-center"><FiX size={12} /></button>
                            </div>
                        ))}
                        <label className="w-16 h-16 rounded-xl border-2 border-dashed border-line-strong flex items-center justify-center cursor-pointer text-ink-muted hover:border-primary hover:text-primary">
                            <FiUploadCloud size={20} />
                            <span className="sr-only">Add photos</span>
                            <input type="file" multiple accept="image/*" onChange={handleFileChange} className="hidden" />
                        </label>
                    </div>
                </>
            )}

            {(action === 'Refund' || isBankOnly) && (
                <div className="mt-5 rounded-2xl bg-surface p-4 space-y-3">
                    <p className="flex items-center gap-2 text-[15px] font-bold text-ink"><FiCreditCard className="text-primary" /> Refund to this account</p>
                    {bankField('accountName', 'Account holder name', 'Name on the account')}
                    {bankField('accountNumber', 'Account number', 'Account number')}
                    <div className="grid grid-cols-2 gap-3">
                        {bankField('bankName', 'Bank', 'Bank name')}
                        {bankField('ifscCode', 'IFSC code', 'IFSC', (v) => v.toUpperCase())}
                    </div>
                </div>
            )}

            {formError && <p className="field-error" role="alert">{formError}</p>}
        </Sheet>
    );
};

const statusInfo = (order) => {
    const placed = new Date(order.createdAt);
    const updated = new Date(order.updatedAt || order.createdAt);
    const d = (date) => date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    switch (order.status) {
        case 'Delivered': return { label: `Delivered on ${d(updated)}`, dot: 'bg-ok', text: 'text-ok' };
        case 'Shipped': return { label: 'On the way', dot: 'bg-primary', text: 'text-primary' };
        case 'Cancelled': return { label: `Cancelled on ${d(updated)}`, dot: 'bg-ink-faint', text: 'text-ink-muted' };
        default: return { label: `Ordered on ${d(placed)} · Being packed`, dot: 'bg-primary', text: 'text-primary' };
    }
};

const FILTERS = ['All', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

const UserOrders = () => {
    const { isAuthenticated, isAuthLoading } = useShop();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [showRmaModal, setShowRmaModal] = useState(false);
    const [isBankOnly, setIsBankOnly] = useState(false);
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState('All');

    useEffect(() => {
        const fetchOrders = async () => {
            try {
                const res = await api.get('/orders/my-orders');
                setOrders(res.data.data.orders);
            } catch (err) {
                console.error("Failed to fetch orders:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchOrders();
    }, []);

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return orders.filter((o) => {
            if (filter !== 'All' && o.status !== filter) return false;
            if (!q) return true;
            return String(o.orderId).toLowerCase().includes(q) || o.items?.some((i) => i.name?.toLowerCase().includes(q));
        });
    }, [orders, query, filter]);

    if (loading) {
        return (
            <>
                <PageHeader title="My orders" />
                <Spinner />
            </>
        );
    }

    if (!isAuthLoading && !isAuthenticated && orders.length === 0) {
        return (
            <>
                <PageHeader title="My orders" />
                <EmptyState
                    className="min-h-[60vh] justify-center"
                    icon={<FiPackage size={34} />}
                    title="Log in to see your orders"
                    body="Track deliveries, download invoices and request returns."
                    action={<Link to="/login" state={{ from: '/orders' }} className="btn-cta btn-md">Log in</Link>}
                />
            </>
        );
    }

    if (orders.length === 0) {
        return (
            <>
                <PageHeader title="My orders" />
                <EmptyState
                    className="min-h-[60vh] justify-center"
                    icon={<FiPackage size={34} />}
                    title="No orders yet"
                    body="When you place an order, you can track it here."
                    action={<Link to="/categories" className="btn-cta btn-md">Start shopping</Link>}
                />
            </>
        );
    }

    return (
        <div className="bg-white min-h-screen pb-10">
            {showRmaModal && selectedOrder && (
                <RMAModal
                    order={selectedOrder}
                    isBankOnly={isBankOnly}
                    onClose={() => { setShowRmaModal(false); setSelectedOrder(null); setIsBankOnly(false); }}
                />
            )}

            <PageHeader title="My orders" subtitle={`${orders.length} order${orders.length === 1 ? '' : 's'}`} />

            <div className="app-container max-w-4xl">
                <div className="pt-4 lg:pt-0">
                    <div className="relative">
                        <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" size={20} />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search your orders"
                            aria-label="Search your orders"
                            className="w-full h-12 rounded-2xl bg-surface border border-transparent pl-12 pr-4 text-[15px] outline-none focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/10"
                        />
                    </div>
                    <div className="-mx-4 px-4 sm:mx-0 sm:px-0 mt-3 flex gap-2 overflow-x-auto no-scrollbar">
                        {FILTERS.map((f) => (
                            <button key={f} type="button" onClick={() => setFilter(f)} aria-pressed={filter === f} className={filter === f ? 'chip-on' : 'chip-off'}>
                                {f === 'Processing' ? 'Being packed' : f === 'Shipped' ? 'On the way' : f}
                            </button>
                        ))}
                    </div>
                </div>

                {visible.length === 0 ? (
                    <EmptyState title="No orders match" body="Try another word or filter." />
                ) : (
                    <ul className="mt-4 divide-y divide-line border-y border-line lg:border lg:rounded-2xl">
                        {visible.map((order) => {
                            const info = statusInfo(order);
                            const first = order.items?.[0];
                            const more = (order.items?.length || 0) - 1;
                            // The server decides: delivered, no earlier request, and inside the product's return window.
                            const elig = order.returnEligibility;
                            const noRmaYet = !order.returnStatus || order.returnStatus === 'Not Requested';
                            const canRequestReturn = order.status === 'Delivered' && noRmaYet && !!elig?.eligible;
                            const fmtDay = (v) => new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
                            const returnNote = order.status !== 'Delivered' || !noRmaYet || !elig ? null
                                : elig.eligible ? `Return available till ${fmtDay(elig.deadline)}`
                                : !elig.windowDays ? 'Returns not available'
                                : elig.deadline ? `Return window closed on ${fmtDay(elig.deadline)}`
                                : 'Returns not available';
                            const needsBank = order.returnStatus === 'Return Approved' && !order.refundAccountDetails;
                            const hasRma = order.returnStatus && order.returnStatus !== 'Not Requested';
                            return (
                                <li key={order._id} className="py-4 lg:px-5">
                                    <Link to={`/track-order?id=${order.orderId}`} className="flex items-center gap-4 group">
                                        <div className="w-20 h-20 shrink-0 rounded-2xl bg-surface overflow-hidden">
                                            <ProductImage src={first?.image} alt={first?.name} imgClassName="object-contain mix-blend-multiply p-1.5" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className={`flex items-center gap-2 text-[15px] lg:text-base font-bold ${info.text}`}>
                                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${info.dot}`} /> {info.label}
                                            </p>
                                            <p className="mt-1 text-[15px] text-ink-soft truncate">
                                                {first?.name}{more > 0 ? ` + ${more} more` : ''}
                                            </p>
                                            <p className="mt-0.5 text-[13px] text-ink-faint">#{order.orderId} · {formatINR(order.totalAmount)}</p>
                                        </div>
                                        <FiChevronRight className="text-ink-faint group-hover:text-ink shrink-0" size={22} />
                                    </Link>

                                    {order.status === 'Shipped' && order.trackingId && (
                                        <p className="mt-3 ml-24 text-sm text-ink-muted">Tracking ID <span className="font-semibold text-ink">{order.trackingId}</span></p>
                                    )}

                                    {needsBank && (
                                        <div className="mt-3 sm:ml-24 flex items-center gap-3 rounded-2xl bg-ok-soft px-4 py-3">
                                            <FiCreditCard className="text-ok shrink-0" size={18} />
                                            <p className="flex-1 text-sm text-ink-soft">Return approved. Add your bank details to get the refund.</p>
                                            <button type="button" onClick={() => { setSelectedOrder(order); setIsBankOnly(true); setShowRmaModal(true); }} className="btn-primary btn-sm shrink-0">Add details</button>
                                        </div>
                                    )}

                                    <div className="mt-3 sm:ml-24 flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.preventDefault();
                                                import('../../utils/invoiceHelper').then(m => m.generateInvoice(order));
                                            }}
                                            className="btn-ghost btn-sm"
                                        >
                                            <FiDownload size={15} /> Invoice
                                        </button>
                                        {canRequestReturn && (
                                            <button type="button" onClick={() => { setSelectedOrder(order); setShowRmaModal(true); }} className="btn-ghost btn-sm">
                                                <FiRefreshCw size={15} /> Return item
                                            </button>
                                        )}
                                        {returnNote && (
                                            <span className={`text-sm ${canRequestReturn ? 'text-ink-muted' : 'text-ink-faint'}`}>{returnNote}</span>
                                        )}
                                        {hasRma && (
                                            <span className={`inline-flex items-center h-9 px-3 rounded-xl text-sm font-bold ${['Returned', 'Replaced'].includes(order.returnStatus) ? 'bg-ok-soft text-ok' : order.returnStatus?.includes('Rejected') ? 'bg-danger-soft text-danger' : 'bg-warn-soft text-warn'}`}>
                                                {order.returnStatus}
                                            </span>
                                        )}
                                        {order.status === 'Delivered' && first?.product && (
                                            <Link to={`/product/${first.product._id || first.product}`} className="ml-auto text-sm font-bold text-primary hover:underline">
                                                Rate this product
                                            </Link>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </div>
    );
};

export default UserOrders;
