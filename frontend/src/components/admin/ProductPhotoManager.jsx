import React, { useEffect, useRef, useState } from 'react';
import { FiImage, FiPlus, FiX, FiChevronLeft, FiChevronRight, FiStar, FiRefreshCw, FiUploadCloud, FiAlertTriangle } from 'react-icons/fi';
import { uploadToCloudinary } from '../../utils/cloudinary';

export const MAX_EXTRA_PHOTOS = 9;
const MAX_PHOTOS = MAX_EXTRA_PHOTOS + 1; // main + extras
const ACCEPT = 'image/jpeg,image/png,image/webp';
const ACCEPTED = ACCEPT.split(',');
const MAX_FILE_MB = 20;
const PARALLEL = 3;

let seq = 0;
const nextId = () => `p${Date.now().toString(36)}${(seq++).toString(36)}`;

/** Saved photos for a product: main first, extras after, without blanks or repeats. */
const initialItems = (image, gallery) => {
  const urls = [image, ...(Array.isArray(gallery) ? gallery : [])].filter((u) => typeof u === 'string' && u.trim());
  return [...new Set(urls)].slice(0, MAX_PHOTOS).map((url) => ({ id: nextId(), url, status: 'done' }));
};

const ToolButton = ({ label, onClick, disabled, children, tone = 'default' }) => (
  <button
    type="button"
    onClick={(e) => { e.stopPropagation(); onClick(); }}
    disabled={disabled}
    aria-label={label}
    title={label}
    className={`w-6 h-6 rounded-md flex items-center justify-center bg-white/95 shadow-sm disabled:opacity-30 ${tone === 'danger' ? 'text-red-500 hover:bg-red-50' : 'text-gray-700 hover:bg-gray-100'}`}
  >
    {children}
  </button>
);

/** Waiting / uploading spinner, or the failure message with Retry. */
const Overlay = ({ item, onRetry }) => {
  if (item.status === 'done') return null;
  if (item.status === 'error') {
    return (
      <div className="absolute inset-0 bg-white/90 flex flex-col items-center justify-center gap-1 p-1 text-center">
        <FiAlertTriangle className="text-red-500" size={16} />
        <span className="text-[10px] font-bold text-red-600 leading-tight line-clamp-2" title={item.error}>Upload failed</span>
        <button type="button" onClick={(e) => { e.stopPropagation(); onRetry(item.id); }} className="inline-flex items-center gap-1 text-[10px] font-bold text-brand-pink hover:underline">
          <FiRefreshCw size={10} /> Retry
        </button>
      </div>
    );
  }
  return (
    <div className="absolute inset-0 bg-white/60 flex flex-col items-center justify-center gap-1">
      <span className="h-6 w-6 rounded-full border-2 border-brand-pink/25 border-t-brand-pink animate-spin" />
      <span className="text-[10px] font-bold text-brand-pink">{item.status === 'queued' ? 'Waiting' : 'Uploading'}</span>
    </div>
  );
};

/**
 * Photos for a product: one main photo (cards, search, cart) plus up to 9
 * extra photos (product page). Photos are picked from the device's gallery
 * or files, several at a time, or dropped onto the box on a laptop.
 *
 * Keeps its own list; reports `{ image, gallery }` (uploaded photos only)
 * through onChange, and whether any upload is still running via onBusyChange.
 * Remount it (change `key`) to load a different product.
 */
const ProductPhotoManager = ({ image, gallery, onChange, onBusyChange }) => {
  const [items, setItems] = useState(() => initialItems(image, gallery));
  const [notice, setNotice] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const pickerRef = useRef(null);
  const replaceMainRef = useRef(false);
  const dragIndexRef = useRef(null);
  const filesRef = useRef(new Map()); // id -> File, kept for Retry
  const onChangeRef = useRef(onChange);
  const onBusyRef = useRef(onBusyChange);
  onChangeRef.current = onChange;
  onBusyRef.current = onBusyChange;

  // Report uploaded photos in display order, and whether uploads are running.
  useEffect(() => {
    const urls = items.filter((it) => it.status === 'done').map((it) => it.url);
    onChangeRef.current?.({ image: urls[0] || '', gallery: urls.slice(1) });
    onBusyRef.current?.(items.some((it) => it.status === 'uploading' || it.status === 'queued'));
  }, [items]);

  // Free local previews when leaving.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  useEffect(() => {
    const files = filesRef.current;
    return () => {
      files.clear();
      itemsRef.current.forEach((it) => it.preview && URL.revokeObjectURL(it.preview));
    };
  }, []);

  const patch = (id, changes) => setItems((list) => list.map((it) => (it.id === id ? { ...it, ...changes } : it)));

  const upload = async (id) => {
    const file = filesRef.current.get(id);
    if (!file) return;
    patch(id, { status: 'uploading', error: '' });
    try {
      const url = await uploadToCloudinary(file, { compress: true, folder: 'products' });
      setItems((list) => list.map((it) => {
        if (it.id !== id) return it;
        if (it.preview) URL.revokeObjectURL(it.preview);
        return { id, url, status: 'done' };
      }));
      filesRef.current.delete(id);
    } catch (err) {
      patch(id, { status: 'error', error: err.message || 'Upload failed' });
    }
  };

  const uploadAll = async (ids) => {
    const queue = [...ids];
    const worker = async () => {
      while (queue.length) await upload(queue.shift());
    };
    await Promise.all(Array.from({ length: Math.min(PARALLEL, queue.length) }, worker));
  };

  const addFiles = (fileList, { asMain = false } = {}) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const problems = [];
    const valid = files.filter((f) => {
      if (!ACCEPTED.includes(f.type)) { problems.push(`${f.name}: only JPG, PNG or WebP photos`); return false; }
      if (f.size > MAX_FILE_MB * 1024 * 1024) { problems.push(`${f.name}: larger than ${MAX_FILE_MB} MB`); return false; }
      return true;
    });

    // Replacing the main photo frees its place.
    const freeAfterReplace = asMain && items.length ? 1 : 0;
    const room = MAX_PHOTOS - items.length + freeAfterReplace;
    const take = asMain ? valid.slice(0, 1) : valid.slice(0, Math.max(0, room));
    const skipped = valid.length - take.length;
    if (skipped > 0 && !asMain) {
      problems.push(`${skipped} photo${skipped > 1 ? 's' : ''} not added: a product can have 1 main + ${MAX_EXTRA_PHOTOS} extra photos`);
    }
    setNotice(problems.join(' · '));
    if (!take.length) return;

    const fresh = take.map((file) => {
      const id = nextId();
      filesRef.current.set(id, file);
      return { id, url: '', preview: URL.createObjectURL(file), status: 'queued' };
    });
    setItems((list) => {
      if (!asMain) return [...list, ...fresh];
      const [old, ...rest] = list;
      if (old?.preview) URL.revokeObjectURL(old.preview);
      if (old) filesRef.current.delete(old.id);
      return [...fresh, ...(old ? rest : list)];
    });
    uploadAll(fresh.map((it) => it.id));
  };

  const openPicker = (asMain = false) => {
    replaceMainRef.current = asMain;
    pickerRef.current?.click();
  };

  const onPicked = (e) => {
    addFiles(e.target.files, { asMain: replaceMainRef.current });
    replaceMainRef.current = false;
    e.target.value = ''; // allow picking the same file again
  };

  const remove = (id) => {
    filesRef.current.delete(id);
    setItems((list) => {
      const it = list.find((x) => x.id === id);
      if (it?.preview) URL.revokeObjectURL(it.preview);
      return list.filter((x) => x.id !== id);
    });
  };

  const move = (from, to) => {
    if (to < 0 || to >= items.length || from === to) return;
    setItems((list) => {
      const next = [...list];
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      return next;
    });
  };

  // Drag & drop: files from the computer add photos; a dragged tile reorders.
  const isFileDrag = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
  const onZoneDragOver = (e) => {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    setDragOver(true);
  };
  const onZoneDrop = (e) => {
    setDragOver(false);
    if (!isFileDrag(e)) return;
    e.preventDefault();
    addFiles(e.dataTransfer.files);
  };

  const tileDragProps = (index) => ({
    draggable: items[index]?.status === 'done',
    onDragStart: (e) => {
      dragIndexRef.current = index;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(index));
    },
    onDragOver: (e) => {
      if (dragIndexRef.current !== null && !isFileDrag(e)) e.preventDefault();
    },
    onDrop: (e) => {
      if (dragIndexRef.current === null || isFileDrag(e)) return;
      e.preventDefault();
      e.stopPropagation();
      move(dragIndexRef.current, index);
      dragIndexRef.current = null;
    },
    onDragEnd: () => { dragIndexRef.current = null; },
  });

  const main = items[0];
  const extras = items.slice(1);
  const uploadingCount = items.filter((it) => it.status === 'uploading' || it.status === 'queued').length;
  const full = items.length >= MAX_PHOTOS;

  return (
    <div
      onDragOver={onZoneDragOver}
      onDragLeave={() => setDragOver(false)}
      onDrop={onZoneDrop}
      className={`space-y-3 rounded-xl transition-colors ${dragOver ? 'ring-2 ring-brand-pink ring-offset-4 bg-brand-pink/[0.03]' : ''}`}
    >
      <input ref={pickerRef} type="file" accept={ACCEPT} multiple className="hidden" onChange={onPicked} />

      {/* Main photo */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-bold text-gray-800">Main photo <span className="text-red-500">*</span></span>
          <span className="text-[10px] text-gray-400">Shown on product cards & search</span>
        </div>
        <div
          {...(main ? tileDragProps(0) : {})}
          onClick={() => (!main ? openPicker() : undefined)}
          className={`relative aspect-[4/3] bg-gray-50 rounded-xl border overflow-hidden ${main ? 'border-gray-200' : 'border-dashed border-gray-300 cursor-pointer hover:border-brand-pink hover:bg-brand-pink/[0.02]'}`}
        >
          {main ? (
            <>
              <img src={main.url || main.preview} alt="Main product photo" className="w-full h-full object-contain p-2" />
              <span className="absolute top-2 left-2 inline-flex items-center gap-1 h-5 px-2 rounded-full bg-brand-dark/80 text-white text-[9px] font-bold"><FiStar size={9} /> MAIN</span>
              <div className="absolute top-2 right-2 flex gap-1">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); openPicker(true); }}
                  className="h-6 px-2 rounded-md bg-white/95 shadow-sm text-[10px] font-bold text-gray-700 hover:bg-gray-100"
                >
                  Change
                </button>
                {extras.length > 0 && (
                  <ToolButton label="Move to extra photos" onClick={() => move(0, 1)} disabled={main.status !== 'done'}><FiChevronRight size={13} /></ToolButton>
                )}
                <ToolButton label="Remove main photo" tone="danger" onClick={() => remove(main.id)}><FiX size={13} /></ToolButton>
              </div>
              <Overlay item={main} onRetry={upload} />
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-gray-400 px-4 text-center">
              <FiImage size={28} />
              <span className="text-[11px] font-bold text-gray-600">Add main photo</span>
              <span className="text-[10px]">Choose from gallery or drop a file here</span>
            </div>
          )}
        </div>
      </div>

      {/* Extra photos */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[11px] font-bold text-gray-800">Extra photos</span>
          <span className="text-[10px] font-bold text-gray-400 tabular-nums">{Math.min(extras.length, MAX_EXTRA_PHOTOS)} / {MAX_EXTRA_PHOTOS} added</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: MAX_EXTRA_PHOTOS }).map((_, slot) => {
            const item = extras[slot];
            const index = slot + 1; // position in `items`
            if (!item) {
              const isNext = slot === extras.length;
              return (
                <button
                  key={`empty-${slot}`}
                  type="button"
                  onClick={() => openPicker()}
                  disabled={full}
                  aria-label="Add photos from gallery"
                  className={`aspect-square rounded-lg border border-dashed flex flex-col items-center justify-center gap-0.5 transition-colors ${isNext ? 'border-gray-300 text-gray-400 hover:border-brand-pink hover:text-brand-pink' : 'border-gray-200 text-gray-200 hover:text-gray-400'}`}
                >
                  <FiPlus size={isNext ? 16 : 13} />
                  {isNext && <span className="text-[9px] font-bold">Add</span>}
                </button>
              );
            }
            return (
              <div
                key={item.id}
                {...tileDragProps(index)}
                className="relative aspect-square rounded-lg border border-gray-200 bg-gray-50 overflow-hidden group"
              >
                <img src={item.url || item.preview} alt={`Extra photo ${slot + 1}`} className="w-full h-full object-contain p-1" />
                <span className="absolute top-1 left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-black/55 text-white text-[9px] font-bold flex items-center justify-center">{slot + 2}</span>
                <div className="absolute top-1 right-1">
                  <ToolButton label={`Remove photo ${slot + 2}`} tone="danger" onClick={() => remove(item.id)}><FiX size={12} /></ToolButton>
                </div>
                {item.status === 'done' && (
                  <div className="absolute inset-x-1 bottom-1 flex justify-between gap-0.5">
                    <ToolButton label="Move left" onClick={() => move(index, index - 1)}><FiChevronLeft size={13} /></ToolButton>
                    <ToolButton label="Set as main photo" onClick={() => move(index, 0)}><FiStar size={11} /></ToolButton>
                    <ToolButton label="Move right" onClick={() => move(index, index + 1)} disabled={index === items.length - 1}><FiChevronRight size={13} /></ToolButton>
                  </div>
                )}
                <Overlay item={item} onRetry={upload} />
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => openPicker()}
        disabled={full}
        className="w-full h-10 rounded-lg border border-gray-200 bg-white text-[11px] font-bold text-gray-700 flex items-center justify-center gap-2 hover:border-brand-pink hover:text-brand-pink disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <FiUploadCloud size={15} />
        {full ? 'All 10 photos added' : main ? 'Add photos from gallery' : 'Choose photos from gallery'}
      </button>
      <p className="text-[10px] text-gray-400 leading-snug">
        Pick several photos at once. The first one becomes the main photo if there isn't one yet. JPG, PNG or WebP, up to {MAX_FILE_MB} MB each; large photos are resized automatically. Use ★ to make a photo the main one and the arrows to change the order (or drag them on a laptop).
      </p>

      {uploadingCount > 0 && (
        <p className="text-[11px] font-bold text-brand-pink" role="status">Uploading {uploadingCount} photo{uploadingCount > 1 ? 's' : ''}…</p>
      )}
      {notice && (
        <div className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-800" role="alert">
          <FiAlertTriangle className="shrink-0 mt-0.5" size={13} />
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss"><FiX size={12} /></button>
        </div>
      )}
    </div>
  );
};

export default ProductPhotoManager;
