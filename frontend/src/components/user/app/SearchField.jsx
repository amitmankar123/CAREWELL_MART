import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FiSearch, FiX, FiMic } from 'react-icons/fi';

const SpeechRecognition = typeof window !== 'undefined'
  ? window.SpeechRecognition || window.webkitSpeechRecognition
  : null;

/**
 * Store-wide search. Submitting opens the product list filtered by the query.
 * `variant="outline"` is the white, bordered field from the home header;
 * `voice` adds a mic button where the browser supports speech input.
 * `size` is sm (40px), md (default) or lg (56px).
 */
const SearchField = ({
  placeholder = 'Search walkers, BP monitors…',
  className = '',
  autoFocus = false,
  size = 'md',
  variant = 'filled',
  voice = false,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState('');
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);

  // Mirror the query when the list page is open, so the field shows what was searched.
  useEffect(() => {
    if (location.pathname === '/shop') {
      setQ(new URLSearchParams(location.search).get('search') || '');
    }
  }, [location.pathname, location.search]);

  useEffect(() => () => recRef.current?.abort(), []);

  const go = (raw) => {
    const term = raw.trim();
    const params = new URLSearchParams(location.pathname === '/shop' ? location.search : '');
    if (term) params.set('search', term);
    else params.delete('search');
    navigate(`/shop${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const submit = (e) => {
    e.preventDefault();
    go(q);
  };

  const startVoice = () => {
    if (!SpeechRecognition) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new SpeechRecognition();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript || '';
      if (text) {
        setQ(text);
        go(text);
      }
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const showMic = voice && SpeechRecognition;
  const h = size === 'lg' ? 'h-14' : size === 'sm' ? 'h-10' : variant === 'outline' ? 'h-[46px]' : 'h-12';
  const look = variant === 'outline'
    ? 'rounded-xl bg-white border border-[#C9D6E6] shadow-[0_1px_2px_rgba(15,27,45,0.05)] focus:border-primary'
    : 'rounded-2xl bg-surface border border-transparent focus:bg-white focus:border-primary';
  const iconTone = variant === 'outline' ? 'text-[#1450B4]' : 'text-ink-muted';
  const right = showMic ? (q ? 'pr-20' : 'pr-12') : 'pr-11';

  return (
    <form role="search" onSubmit={submit} className={`relative ${className}`}>
      <FiSearch className={`absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none ${iconTone}`} size={20} strokeWidth={2.4} />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={listening ? 'Listening…' : placeholder}
        aria-label="Search products"
        autoFocus={autoFocus}
        enterKeyHint="search"
        className={`w-full ${h} ${look} ${right} pl-12 text-[15px] max-[380px]:text-[14px] text-ink placeholder:text-ink-soft outline-none transition-colors focus:ring-4 focus:ring-primary/10 [&::-webkit-search-cancel-button]:hidden`}
      />
      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center">
        {q && (
          <button
            type="button"
            onClick={() => setQ('')}
            aria-label="Clear search"
            className="w-8 h-8 rounded-full flex items-center justify-center text-ink-muted hover:bg-line"
          >
            <FiX size={16} />
          </button>
        )}
        {showMic && (
          <button
            type="button"
            onClick={startVoice}
            aria-label={listening ? 'Stop voice search' : 'Search by voice'}
            aria-pressed={listening}
            className={`w-9 h-9 rounded-full flex items-center justify-center ${listening ? 'bg-primary text-white animate-pulse' : 'text-[#1450B4] hover:bg-primary-soft'}`}
          >
            <FiMic size={20} />
          </button>
        )}
      </div>
    </form>
  );
};

export default SearchField;
