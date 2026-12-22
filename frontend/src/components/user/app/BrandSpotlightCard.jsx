import React from 'react';
import { Link } from 'react-router-dom';
import { ProductImage } from './ui';

/**
 * One "Brands in Spotlight" card: square picture (with an optional AD tag),
 * a bold headline and a short line under it. Tapping it opens the card's
 * product. With `preview` it renders without a link, for the admin screen.
 */
const BrandSpotlightCard = ({ card, preview = false }) => {
  const headline = card.headline || card.brand;
  const body = (
    <>
      <span className="relative block w-full aspect-square rounded-2xl overflow-hidden bg-surface ring-1 ring-black/[0.04]">
        <ProductImage src={card.image} alt={card.brand} width={500} imgClassName="object-cover transition-transform duration-300 group-hover:scale-105" />
        {card.showAdTag && (
          <span className="absolute top-2 right-2 rounded-md bg-black/25 backdrop-blur-sm px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white">AD</span>
        )}
      </span>
      <span className="mt-2 block text-[14px] sm:text-[15px] lg:text-[17px] font-extrabold text-ink leading-tight truncate">{headline}</span>
      {card.subtitle && <span className="mt-0.5 block text-[12.5px] sm:text-[13.5px] lg:text-[15px] text-ink-soft leading-tight truncate">{card.subtitle}</span>}
    </>
  );
  const className = 'group block text-center min-w-0';

  if (preview) return <div className={className}>{body}</div>;

  // Older cards have no product: their saved link, else the brand's products.
  const productId = card.product && typeof card.product === 'object' ? card.product._id : card.product;
  const to = productId ? `/product/${productId}` : card.link || `/shop?brand=${encodeURIComponent(card.brand)}`;
  if (/^https?:\/\//i.test(to)) {
    return <a href={to} target="_blank" rel="noopener noreferrer" className={className}>{body}</a>;
  }
  return <Link to={to} className={className}>{body}</Link>;
};

export default BrandSpotlightCard;
