import { lazy } from 'react';

const RELOAD_KEY = 'cwm_chunk_reload';

// React.lazy for pages. After a new version is deployed, a tab that was already open
// asks for page files that no longer exist; reload once to pick up the new version.
export const lazyPage = (load) => lazy(() => load().catch((err) => {
  let last = Date.now();
  try {
    last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch { /* storage unavailable: don't risk a reload loop */ }
  if (Date.now() - last < 60000) throw err;
  window.location.reload();
  return new Promise(() => {}); // keep the loader up until the reload happens
}));

// Run once the browser has nothing more urgent to do (Safari has no requestIdleCallback).
export const whenIdle = (fn) => {
  if ('requestIdleCallback' in window) window.requestIdleCallback(fn, { timeout: 5000 });
  else setTimeout(fn, 2500);
};
