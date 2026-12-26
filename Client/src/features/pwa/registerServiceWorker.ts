import { toast } from 'sonner';

/** Only in the built app: a service worker would hide changes from the dev server. */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const { serviceWorker } = navigator;

  // Reload once a new version takes over, so the page and its files match. Not on the first
  // visit: nothing changed then, and a reload could empty a form.
  let hadVersion = Boolean(serviceWorker.controller);
  serviceWorker.addEventListener('controllerchange', () => {
    if (hadVersion) window.location.reload();
    hadVersion = true;
  });

  const offer = (worker: ServiceWorker) =>
    toast('A new version of GatePass is ready.', {
      id: 'update',
      duration: Infinity,
      action: { label: 'Update', onClick: () => worker.postMessage('SKIP_WAITING') },
    });

  const register = async () => {
    const registration = await serviceWorker.register('/sw.js');
    if (registration.waiting && serviceWorker.controller) offer(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && serviceWorker.controller) offer(worker);
      });
    });
    // An installed app can stay open for days, so look again whenever it comes back.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => undefined);
    });
  };
  window.addEventListener('load', () => {
    // The site works without it, for example in private windows.
    register().catch(() => undefined);
  });
}
