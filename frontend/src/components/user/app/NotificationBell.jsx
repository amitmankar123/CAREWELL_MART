import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiBell, FiClock } from 'react-icons/fi';
import api from '../../../utils/api';
import { useShop } from '../../../context/ShopContext';
import { Sheet } from './ui';

const NotificationList = ({ notifications, onItemClick }) => {
  if (notifications.length === 0) {
    return (
      <div className="py-10 text-center">
        <p className="text-[15px] font-semibold text-ink">You're all caught up</p>
        <p className="mt-1 text-sm text-ink-muted">Order updates and offers will show up here.</p>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-line">
      {notifications.map((n) => {
        const to = n.link || (n.type === 'rma_status' ? '/orders' : '#');
        const external = /^https?:\/\//.test(to);
        const Item = external ? 'a' : Link;
        const itemProps = external ? { href: to, target: '_blank', rel: 'noopener noreferrer' } : { to };
        return (
        <li key={n._id}>
          <Item
            {...itemProps}
            onClick={onItemClick}
            className={`flex gap-3 px-1 py-3.5 rounded-xl hover:bg-surface ${!n.read ? 'bg-primary-soft/60' : ''}`}
          >
            <span className={`mt-0.5 w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${!n.read ? 'bg-primary text-white' : 'bg-surface text-ink-muted'}`}>
              <FiClock size={15} />
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block text-[15px] leading-snug ${!n.read ? 'font-bold text-ink' : 'font-semibold text-ink-soft'}`}>{n.title}</span>
              <span className="block text-sm text-ink-muted leading-snug mt-0.5 whitespace-pre-line">{n.body}</span>
              {n.image && (
                <img src={n.image} alt="" loading="lazy" className="block mt-2 w-full aspect-[2/1] rounded-xl object-cover bg-surface border border-line" />
              )}
              <span className="block text-xs text-ink-faint mt-1">
                {new Date(n.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              </span>
            </span>
          </Item>
        </li>
        );
      })}
    </ul>
  );
};

const NotificationBell = ({ className = '' }) => {
  const { isAuthenticated } = useShop();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const fetchNotifications = async () => {
      try {
        const res = await api.get('/notifications/my-notifications');
        setNotifications(res.data.data.notifications);
        setUnreadCount(res.data.data.notifications.filter((n) => !n.read).length);
      } catch (err) { console.error(err); }
    };
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000); // Polling every minute
    return () => clearInterval(interval);
  }, [isAuthenticated, location]);

  useEffect(() => {
    if (!open || !isDesktop) return undefined;
    const onClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open, isDesktop]);

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch (err) { console.error(err); }
  };

  const toggle = () => {
    setIsDesktop(window.matchMedia('(min-width: 1024px)').matches);
    setOpen((v) => !v);
  };

  if (!isAuthenticated) {
    return (
      <Link to="/login" aria-label="Notifications" className={`relative w-10 h-10 rounded-full flex items-center justify-center text-ink hover:bg-surface ${className}`}>
        <FiBell size={22} />
      </Link>
    );
  }

  const header = (
    <div className="flex items-center justify-between">
      <span className="text-sm text-ink-muted">{unreadCount > 0 ? `${unreadCount} unread` : 'No unread updates'}</span>
      {unreadCount > 0 && (
        <button type="button" onClick={markAllRead} className="text-sm font-bold text-primary hover:underline">
          Mark all as read
        </button>
      )}
    </div>
  );

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={toggle}
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        aria-expanded={open}
        className="relative w-10 h-10 rounded-full flex items-center justify-center text-ink hover:bg-surface"
      >
        <FiBell size={22} />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 min-w-[10px] h-2.5 rounded-full bg-cta ring-2 ring-white" />
        )}
      </button>

      {open && isDesktop && (
        <div className="absolute right-0 top-full mt-2 w-[360px] rounded-2xl bg-white border border-line shadow-raised z-50 overflow-hidden">
          <div className="px-4 pt-4 pb-3 border-b border-line">
            <p className="text-base font-extrabold text-ink mb-1">Notifications</p>
            {header}
          </div>
          <div className="max-h-[420px] overflow-y-auto px-3 py-1">
            <NotificationList notifications={notifications} onItemClick={() => setOpen(false)} />
          </div>
          <Link to="/orders" onClick={() => setOpen(false)} className="block border-t border-line py-3 text-center text-sm font-bold text-primary hover:bg-surface">
            View my orders
          </Link>
        </div>
      )}

      <Sheet open={open && !isDesktop} onClose={() => setOpen(false)} title="Notifications">
        <div className="mb-2">{header}</div>
        <NotificationList notifications={notifications} onItemClick={() => setOpen(false)} />
      </Sheet>
    </div>
  );
};

export default NotificationBell;
