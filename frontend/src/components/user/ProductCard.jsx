import React, { useState } from 'react';
import { FiHeart, FiCheck, FiShoppingCart } from 'react-icons/fi';
import { useShop } from '../../context/ShopContext';
import { Link, useNavigate } from 'react-router-dom';
import { ProductImage, RatingPill, PriceLine } from './app/ui';
import { sizePriceRange, needsChoice } from '../../utils/sizePricing';

/**
 * Product tile used in grids and horizontal rails.
 * Tapping opens the product; the heart toggles the wishlist.
 * On laptops a quick "Add to cart" appears under the price.
 */
const ProductCard = ({ product, className = '', eager = false }) => {
  const { addToCart, toggleWishlist, isInWishlist } = useShop();
  const [isAdded, setIsAdded] = useState(false);
  const liked = isInWishlist(product._id);
  const navigate = useNavigate();
  const priceRange = sizePriceRange(product);

  const handleAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (needsChoice(product)) {
      navigate(`/product/${product._id}`);
      return;
    }
    addToCart(product);
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 2000);
  };

  const handleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product);
  };

  const outOfStock = typeof product.stock === 'number' && product.stock <= 0;

  return (
    <Link
      to={`/product/${product._id}`}
      className={`group flex flex-col h-full rounded-2xl focus-visible:outline-offset-4 ${className}`}
    >
      <div className="relative aspect-square rounded-2xl bg-surface overflow-hidden">
        <ProductImage
          src={product.image}
          alt={product.name}
          width={500}
          loading={eager ? 'eager' : 'lazy'}
          imgClassName="object-contain mix-blend-multiply p-3 transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <button
          type="button"
          onClick={handleWishlist}
          aria-label={liked ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={liked}
          className={`absolute top-2.5 right-2.5 w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-card transition-colors ${liked ? 'text-cta' : 'text-ink-muted hover:text-ink'}`}
        >
          <FiHeart size={18} className={liked ? 'fill-current' : ''} />
        </button>
        {outOfStock && (
          <span className="absolute left-2.5 bottom-2.5 rounded-lg bg-white/95 px-2 py-1 text-xs font-bold text-ink-muted">
            Out of stock
          </span>
        )}
      </div>

      <div className="flex flex-col flex-1 pt-2.5 px-0.5">
        <h3 className="text-[15px] leading-snug font-medium text-ink line-clamp-2 min-h-[2.6em]">
          {product.name}
        </h3>
        <div className="mt-1.5">
          {Number(product.reviews) > 0 && <RatingPill rating={product.rating} count={product.reviews} size="sm" />}
        </div>
        <div className="mt-1.5">
          <PriceLine price={priceRange.min} oldPrice={product.oldPrice} prefix={priceRange.varies ? 'From' : undefined} />
        </div>
        <div className="hidden lg:block mt-auto pt-3">
          <button
            type="button"
            onClick={handleAdd}
            disabled={outOfStock}
            className={`w-full h-10 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 ${isAdded ? 'border-ok bg-ok-soft text-ok' : 'border-line-strong text-ink hover:border-primary hover:text-primary'}`}
          >
            {isAdded ? <FiCheck size={16} /> : <FiShoppingCart size={16} />}
            {isAdded ? 'Added' : needsChoice(product) ? 'Choose option' : 'Add to cart'}
          </button>
        </div>
      </div>
    </Link>
  );
};

export default ProductCard;
