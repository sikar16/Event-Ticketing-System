import { useSyncExternalStore } from 'react';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** What this browser allows: its own install dialog, iPhone's Share menu, or nothing. */
export type InstallWay = 'prompt' | 'ios' | null;

let promptEvent: InstallPromptEvent | null = null;
let isInstalled = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

/** Call before the first render: Chrome announces this only once. */
export function listenForInstall() {
  isInstalled =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    promptEvent = event as InstallPromptEvent;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    isInstalled = true;
    changed();
  });
}

const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function installWay(): InstallWay {
  if (isInstalled) return null;
  if (promptEvent) return 'prompt';
  return isIos() ? 'ios' : null;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useInstallWay = () => useSyncExternalStore(subscribe, installWay);

/** Opens the browser's dialog. True when the person agreed. */
export async function install(): Promise<boolean> {
  if (!promptEvent) return false;
  const event = promptEvent;
  await event.prompt();
  const { outcome } = await event.userChoice;
  // The browser accepts each event only once.
  promptEvent = null;
  changed();
  return outcome === 'accepted';
}
