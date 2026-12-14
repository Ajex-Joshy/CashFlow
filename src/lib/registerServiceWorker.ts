/**
 * Register the Service Worker for Progressive Web App (PWA) offline support
 * and update lifecycle management.
 *
 * In local development (localhost / 127.0.0.1 / import.meta.env.DEV), service workers
 * are proactively unregistered and caches cleared to ensure seamless Vite HMR
 * and avoid stale chunk collisions.
 */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  const isLocalDev =
    import.meta.env.DEV ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.port === '5173';

  if (isLocalDev) {
    // Proactively unregister any active workers in development
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const registration of registrations) {
        registration.unregister();
      }
    });
    if ('caches' in window) {
      caches.keys().then((keys) => {
        for (const key of keys) {
          caches.delete(key);
        }
      });
    }
    return;
  }

  // Register in production once the window has fully loaded
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        registration.update().catch(() => {});
        // Check for periodic updates
        registration.addEventListener('updatefound', () => {
          const installingWorker = registration.installing;
          if (!installingWorker) return;
          installingWorker.addEventListener('statechange', () => {
            if (
              installingWorker.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              // New content is available once old tabs are closed
              window.dispatchEvent(new CustomEvent('pwa-update-available'));
            }
          });
        });
      })
      .catch((err) => {
        console.warn('ServiceWorker registration failed:', err);
      });
  });
}

