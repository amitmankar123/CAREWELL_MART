import React from 'react';
import { Link } from 'react-router-dom';

/** Logo + "CAREWELL MART®" wordmark + tagline, as on the home header. */
const BrandMark = ({ className = '', compact = false }) => (
  <Link to="/" aria-label="Carewell Mart home" className={`flex items-center gap-1.5 min-w-0 ${className}`}>
    <img
      src="/logo.png"
      alt=""
      className={`${compact ? 'w-10 h-10 max-[380px]:w-8 max-[380px]:h-8' : 'w-12 h-12 sm:w-14 sm:h-14'} shrink-0 object-contain`}
    />
    <span className="min-w-0 leading-none">
      <span className={`flex items-start font-extrabold tracking-tight whitespace-nowrap ${compact ? 'text-[19px] max-[380px]:text-[16px]' : 'text-[21px] sm:text-[24px]'}`}>
        <span className="text-[#1450B4]">CAREWELL</span>
        <span className="ml-1.5 text-[#F47B20]">MART</span>
        <span className="ml-0.5 -mt-0.5 text-[9px] font-bold text-[#1450B4]">®</span>
      </span>
      <span className={`block mt-1 font-medium text-ink whitespace-nowrap truncate ${compact ? 'text-[10.5px] max-[380px]:text-[8.8px]' : 'text-[11px] sm:text-[12.5px]'}`}>
        Your Health. Your Everyday Needs.
      </span>
    </span>
  </Link>
);

export default BrandMark;
