import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

// Ensure window.fetch is writable and configurable in all browser environments
if (typeof window !== 'undefined') {
  try {
    const originalFetch = window.fetch ? window.fetch.bind(window) : null;
    let activeFetch = originalFetch;
    Object.defineProperty(window, 'fetch', {
      configurable: true,
      enumerable: true,
      get: () => activeFetch,
      set: (fn) => {
        activeFetch = fn;
      }
    });
  } catch {
    // Already defined or restricted
  }
}

const RELOAD_KEY = 'uknow_chunk_reload_ts';
const handleChunkError = () => {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    const last = Number(sessionStorage.getItem(RELOAD_KEY) || '0');
    if (now - last > 4000) {
      sessionStorage.setItem(RELOAD_KEY, String(now));
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
};

// Handle outdated dynamic chunks / Vite preload errors gracefully
if (typeof window !== 'undefined') {

  window.addEventListener('vite:preloadError', () => {
    handleChunkError();
  });

  window.addEventListener('error', (event) => {
    const msg = event?.message || '';
    if (msg.includes('Cannot set property fetch') || msg.includes('which has only a getter')) {
      event.preventDefault?.();
      event.stopImmediatePropagation?.();
      return;
    }
    if (event?.message && (event.message.includes('Failed to fetch dynamically imported module') || event.message.includes('dynamically imported module'))) {
      handleChunkError();
    }
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event?.reason;
    const msg = (reason && (reason.message || String(reason))) || '';
    if (msg.includes('Failed to fetch dynamically imported module') || msg.includes('dynamically imported module')) {
      handleChunkError();
    }
  });
}

bootstrapApplication(AppComponent, appConfig)
  .catch((err) => {
    console.error(err);
    if (typeof window !== 'undefined' && err && String(err).includes('NG0203')) {
      handleChunkError();
    }
  });

