import React from 'react';
import { Link } from 'react-router-dom';
import { FiHeart } from 'react-icons/fi';
import { useShop } from '../../context/ShopContext';
import ProductCard from './ProductCard';
import { PageHeader, EmptyState } from './app/ui';

const Wishlist = () => {
  const { wishlist } = useShop();
  const count = wishlist.length;

  return (
    <div className="min-h-screen bg-white pb-10">
      <PageHeader
        title="Wishlist"
        subtitle={count ? `${count} saved item${count === 1 ? '' : 's'}` : undefined}
        actions={count > 0 && (
          <Link to="/shop" className="btn-ghost btn-sm text-primary">Keep shopping</Link>
        )}
      />

      {count === 0 ? (
        <EmptyState
          className="min-h-[60vh] justify-center"
          icon={<FiHeart size={32} />}
          title="No saved items yet"
          body="Tap the heart on any product to save it here and come back to it later."
          action={<Link to="/categories" className="btn-cta btn-md">Browse categories</Link>}
        />
      ) : (
        <div className="app-container pt-4 lg:pt-0">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-x-3 gap-y-6 lg:gap-x-5 lg:gap-y-8">
            {wishlist.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Wishlist;
