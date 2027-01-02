import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiGrid, FiChevronDown, FiArrowRight } from 'react-icons/fi';
import { useShop } from '../../../context/ShopContext';
import { categoryLink } from '../../../utils/categories';
import { resizedImage } from '../../../utils/image';
import {
  LuStethoscope, LuSyringe, LuAccessibility, LuHeartPulse, LuBaby, LuSprayCan, LuSmartphone, LuTv,
  LuShirt, LuSparkles, LuCookingPot, LuWashingMachine, LuFootprints, LuDumbbell, LuLaptop, LuCar,
  LuPawPrint, LuBriefcase, LuLayoutGrid,
} from 'react-icons/lu';

const OPEN_DELAY = 120; // ms of hover before the menu opens, so passing the mouse across doesn't flash it

/**
 * Sub-navigation under the desktop app bar: every header category in a strip.
 * A header links to its products; hovering (or focusing) it opens a menu with
 * its main categories and their subcategories.
 */
const SubNav = () => {
  const { categories } = useShop();
  const location = useLocation();
  const [openCode, setOpenCode] = useState(null);
  const timer = useRef(null);

  // A new page closes the menu.
  useEffect(() => { setOpenCode(null); }, [location.pathname, location.search]);
  useEffect(() => () => clearTimeout(timer.current), []);

  if (!categories.length) return null;

  const activeSlug = location.pathname === '/shop' ? new URLSearchParams(location.search).get('category') : null;
  const open = categories.find((h) => h.code === openCode) || null;
  const mains = open?.children || [];

  const openSoon = (code) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpenCode(code), OPEN_DELAY);
  };
  const close = () => {
    clearTimeout(timer.current);
    setOpenCode(null);
  };

  return (
    <div
      className="relative border-t border-line bg-white"
      onMouseLeave={close}
      onKeyDown={(e) => { if (e.key === 'Escape') close(); }}
    >
      <nav className="app-container" aria-label="Categories">
        <ul className="flex items-center gap-1 h-11 overflow-x-auto no-scrollbar">
          <li className="shrink-0">
            <Link
              to="/categories"
              onMouseEnter={close}
              className={`flex items-center gap-2 h-9 px-3 rounded-lg text-[14px] font-bold transition-colors ${location.pathname === '/categories' ? 'text-primary bg-primary-soft' : 'text-ink hover:bg-surface'}`}
            >
              <FiGrid size={16} /> All Categories
            </Link>
          </li>
          <li className="shrink-0 w-px h-5 bg-line mx-1" aria-hidden="true" />
          {categories.map((h) => {
            const active = activeSlug === h.slug;
            const isOpen = openCode === h.code;
            const hasMenu = (h.children || []).length > 0;
            return (
              <li key={h.code} className="shrink-0">
                <Link
                  to={categoryLink(h)}
                  onMouseEnter={() => (hasMenu ? openSoon(h.code) : close())}
                  onFocus={() => hasMenu && setOpenCode(h.code)}
                  aria-haspopup={hasMenu ? 'true' : undefined}
                  aria-expanded={hasMenu ? isOpen : undefined}
                  className={`flex items-center gap-1 h-9 px-3 rounded-lg text-[14px] font-semibold whitespace-nowrap transition-colors ${active || isOpen ? 'text-primary bg-primary-soft' : 'text-ink-soft hover:text-ink hover:bg-surface'}`}
                >
                  {h.name}
                  {hasMenu && <FiChevronDown size={14} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {open && mains.length > 0 && (
        <div className="absolute inset-x-0 top-full z-50 bg-white border-y border-line shadow-[0_18px_40px_-12px_rgba(15,27,45,0.18)]">
          <div className="app-container py-6 max-h-[70vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold text-ink">{open.name}</h2>
              <Link to={categoryLink(open)} className="inline-flex items-center gap-1.5 text-[14px] font-bold text-primary hover:underline">
                View all in {open.name} <FiArrowRight size={15} />
              </Link>
            </div>
            <div className="grid grid-cols-4 xl:grid-cols-5 gap-x-8 gap-y-6">
              {mains.map((m) => (
                <div key={m.code} className="min-w-0">
                  <Link to={categoryLink(open, m)} className="block text-[14.5px] font-bold text-ink hover:text-primary leading-snug">
                    {m.name}
                  </Link>
                  {(m.children || []).length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {m.children.map((s) => (
                        <li key={s.code}>
                          <Link to={categoryLink(open, m, s)} className="block text-[13.5px] text-ink-muted hover:text-primary leading-snug">
                            {s.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// An icon and a short name for each header category on the phone strip,
// matched on the category's name. Order matters: the first match wins.
const HEADER_LOOKS = [
  [/surgical/, LuSyringe, 'Surgical'],
  [/medical/, LuStethoscope, 'Medical'],
  [/adult/, LuAccessibility, 'Adult Care'],
  [/health|wellness/, LuHeartPulse, 'Wellness'],
  [/baby/, LuBaby, 'Baby Care'],
  [/clean/, LuSprayCan, 'Cleaning'],
  [/mobile/, LuSmartphone, 'Mobiles'],
  [/computer|laptop/, LuLaptop, 'Computers'],
  [/electronic/, LuTv, 'Electronics'],
  [/fashion|cloth/, LuShirt, 'Fashion'],
  [/beauty|personal/, LuSparkles, 'Beauty'],
  [/kitchen/, LuCookingPot, 'Kitchen'],
  [/appliance/, LuWashingMachine, 'Appliances'],
  [/foot/, LuFootprints, 'Footwear'],
  [/sport|fitness/, LuDumbbell, 'Fitness'],
  [/auto|car\b|vehicle/, LuCar, 'Automotive'],
  [/pet/, LuPawPrint, 'Pets'],
  [/office|stationery/, LuBriefcase, 'Office'],
];

const lookOf = (name) => {
  const n = String(name).toLowerCase();
  const hit = HEADER_LOOKS.find(([re]) => re.test(n));
  if (hit) return { Icon: hit[1], short: hit[2] };
  // Anything else: a grid icon and the first part of the name.
  return { Icon: LuLayoutGrid, short: String(name).split(/\s*[&,]\s*|\s+and\s+/i)[0].split(/\s+/).slice(0, 2).join(' ') };
};

const CategoryTileImage = ({ src, FallbackIcon }) => {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const retryTimer = useRef(null);

  useEffect(() => {
    setAttempt(0);
    setFailed(false);
    return () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, [src]);

  useEffect(() => () => {
    if (retryTimer.current) clearTimeout(retryTimer.current);
  }, []);

  if (!src || failed) return <FallbackIcon size={20} strokeWidth={2} />;
  const imgSrc = attempt === 0 ? resizedImage(src, 96) : src;

  const handleError = () => {
    if (attempt === 0 && imgSrc !== src) {
      retryTimer.current = setTimeout(() => setAttempt(1), 600);
    } else {
      setFailed(true);
    }
  };

  return (
    <img
      src={imgSrc}
      alt=""
      loading="eager"
      decoding="sync"
      onError={handleError}
      className="w-full h-full object-contain mix-blend-multiply p-0.5"
    />
  );
};

/**
 * Phone version of the sub-navigation: the header categories in a strip that
 * scrolls sideways. A header opens the Categories screen with it selected.
 */
export const MobileSubNav = ({ className = '' }) => {
  const { categories } = useShop();
  if (!categories.length) return null;
  const item = 'shrink-0 w-[62px] flex flex-col items-center gap-1 text-center';
  const tile = 'w-11 h-11 rounded-xl bg-white ring-1 ring-primary-line overflow-hidden flex items-center justify-center text-primary';
  return (
    <nav aria-label="Categories" className={className}>
      <ul className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-3 px-3 sm:-mx-6 sm:px-6 pt-1">
        <li>
          <Link to="/categories" className={item}>
            <span className={tile}><FiGrid size={20} /></span>
            <span className="text-[11px] font-semibold text-ink leading-tight">All</span>
          </Link>
        </li>
        {categories.map((h) => {
          const { Icon, short } = lookOf(h.name);
          return (
            <li key={h.code}>
              <Link to={`/categories?c=${encodeURIComponent(h.slug)}`} className={item} aria-label={h.name} title={h.name}>
                <span className={tile}><CategoryTileImage src={h.image} FallbackIcon={Icon} /></span>
                <span className="w-full text-[11px] font-semibold text-ink leading-tight truncate">{short}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default SubNav;
