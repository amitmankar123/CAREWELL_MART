import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FiSearch, FiX } from 'react-icons/fi';

/** Store-wide search. Submitting opens the product list filtered by the query. */
const SearchField = ({ placeholder = 'Search walkers, BP monitors…', className = '', autoFocus = false, size = 'md' }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState('');

  // Mirror the query when the list page is open, so the field shows what was searched.
  useEffect(() => {
    if (location.pathname === '/shop') {
      setQ(new URLSearchParams(location.search).get('search') || '');
    }
  }, [location.pathname, location.search]);

  const submit = (e) => {
    e.preventDefault();
    const term = q.trim();
    const params = new URLSearchParams(location.pathname === '/shop' ? location.search : '');
    if (term) params.set('search', term);
    else params.delete('search');
    navigate(`/shop${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const h = size === 'lg' ? 'h-14' : 'h-12';

  return (
    <form role="search" onSubmit={submit} className={`relative ${className}`}>
      <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" size={20} />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        aria-label="Search products"
        autoFocus={autoFocus}
        enterKeyHint="search"
        className={`w-full ${h} rounded-2xl bg-surface border border-transparent pl-12 pr-11 text-[15px] text-ink placeholder:text-ink-faint outline-none transition-colors focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/10 [&::-webkit-search-cancel-button]:hidden`}
      />
      {q && (
        <button
          type="button"
          onClick={() => setQ('')}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-line"
        >
          <FiX size={16} />
        </button>
      )}
    </form>
  );
};

export default SearchField;
