import React, { useState } from 'react';
import { FiEye, FiEyeOff, FiCheckCircle } from 'react-icons/fi';
import { motion, AnimatePresence } from 'framer-motion';
import { useShop } from '../../context/ShopContext';
import api from '../../utils/api';

const ToggleButton = ({ cat, loadingId, onToggle, small }) => (
  <button
    onClick={() => onToggle(cat._id, cat.isVisible)}
    disabled={loadingId === cat._id}
    className={`${small ? 'p-1' : 'p-2'} rounded-lg transition-all ${loadingId === cat._id ? 'opacity-50 cursor-wait' : ''} ${
      cat.isVisible ? 'bg-red-50 text-red-500 hover:bg-red-100' : 'bg-green-50 text-green-600 hover:bg-green-100'
    }`}
    title={cat.isVisible ? `Hide ${cat.name}` : `Show ${cat.name}`}
  >
    {cat.isVisible ? <FiEyeOff size={small ? 12 : 16} /> : <FiEye size={small ? 12 : 16} />}
  </button>
);

const AdminCategoryVisibility = () => {
  const { categories, fetchData } = useShop();
  const [loadingId, setLoadingId] = useState(null);
  const [notification, setNotification] = useState(null);

  const showNotification = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const handleToggle = async (catId, currentVisibility) => {
    setLoadingId(catId);
    try {
      await api.patch(`/categories/${catId}/visibility`, { isVisible: !currentVisibility });
      await fetchData(); // Sync context data
      showNotification(`Category is now ${!currentVisibility ? 'Visible' : 'Hidden'}!`);
    } catch (err) {
      showNotification('Failed to update visibility', 'error');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="w-full space-y-4 min-h-screen">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-xl font-serif font-black text-brand-dark uppercase tracking-widest leading-none mb-1">
            Category Visibility Control
          </h1>
          <p className="text-[8px] text-gray-400 font-medium uppercase tracking-[0.2em]">Hide a header category, a main category or a subcategory; its products are hidden with it</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {categories.map((cat, i) => (
          <motion.div
            key={cat.code}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i, 12) * 0.03 }}
            className={`bg-white rounded-xl border ${cat.isVisible ? 'border-brand-pink/20' : 'border-gray-300 bg-gray-50'} shadow-sm overflow-hidden flex flex-col`}
          >
            <div className="flex items-center gap-3 p-3 border-b border-gray-100">
              <span className="w-12 h-12 shrink-0 rounded-lg bg-gray-50 overflow-hidden flex items-center justify-center">
                {cat.image
                  ? <img src={cat.image} alt="" className={`w-full h-full object-contain ${!cat.isVisible ? 'grayscale opacity-50' : ''}`} />
                  : <span className="text-[9px] font-bold text-gray-300">NO PIC</span>}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[10px] font-bold text-gray-500">{cat.code}</p>
                <h3 className="text-[12px] font-black text-brand-dark uppercase tracking-wider leading-tight truncate">{cat.name}</h3>
                <span className={`text-[9px] font-bold uppercase tracking-widest ${cat.isVisible ? 'text-green-600' : 'text-gray-400'}`}>
                  {cat.isVisible ? 'Visible to Users' : 'Hidden from Users'}
                </span>
              </div>
              <ToggleButton cat={cat} loadingId={loadingId} onToggle={handleToggle} />
            </div>

            <ul className="divide-y divide-gray-50 max-h-56 overflow-y-auto">
              {(cat.children || []).map((sub) => {
                const subShown = sub.isVisible && cat.isVisible;
                return (
                  <li key={sub.code}>
                    <div className="flex items-center gap-2 px-3 py-1.5">
                      <span className="font-mono text-[9px] font-bold text-gray-400 w-12 shrink-0">{sub.code}</span>
                      <span className={`flex-1 min-w-0 truncate text-[12px] ${subShown ? 'text-gray-700' : 'text-gray-400 line-through'}`}>{sub.name}</span>
                      <ToggleButton cat={sub} loadingId={loadingId} onToggle={handleToggle} small />
                    </div>
                    {(sub.children || []).map((child) => (
                      <div key={child.code} className="flex items-center gap-2 pl-8 pr-3 py-1 bg-gray-50/60">
                        <span className="font-mono text-[9px] font-bold text-gray-400 w-12 shrink-0">{child.code}</span>
                        <span className={`flex-1 min-w-0 truncate text-[11px] ${child.isVisible && subShown ? 'text-gray-600' : 'text-gray-400 line-through'}`}>{child.name}</span>
                        <ToggleButton cat={child} loadingId={loadingId} onToggle={handleToggle} small />
                      </div>
                    ))}
                  </li>
                );
              })}
            </ul>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {notification && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="fixed bottom-10 right-10 z-[1001] bg-white border-l-4 border-brand-pink shadow-2xl px-6 py-4 flex items-center gap-4"
          >
            <div className={`w-8 h-8 rounded-full flex items-center justify-center ${notification.type === 'error' ? 'bg-red-50 text-red-500' : 'bg-brand-pink/10 text-brand-pink'}`}>
              {notification.type === 'error' ? '!' : <FiCheckCircle size={18} />}
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-brand-dark">Update Result</p>
              <p className="text-xs font-serif italic text-gray-500">{notification.msg}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AdminCategoryVisibility;
