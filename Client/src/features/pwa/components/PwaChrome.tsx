import { WifiOff, X } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router';

import { useAppSelector } from '@/store/hooks';

import { useInstallWay } from '../install';
import InstallHelp from './InstallHelp';

const DISMISSED_KEY = 'gatepass.install-dismissed';
const QUIET_DAYS = 14;
/** Only where nobody is in the middle of something. */
const CALM_PAGES = ['/', '/my/tickets', '/my/orders', '/dashboard'];

const above = 'bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:bottom-6';

function wasDismissed() {
  try {
    const at = Number(localStorage.getItem(DISMISSED_KEY));
    return Date.now() - at < QUIET_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

const subscribeOnline = (listener: () => void) => {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
};

/** The offline note and the invitation to install, above the tabs. */
export default function PwaChrome() {
  const { pathname } = useLocation();
  const hasNetwork = useSyncExternalStore(subscribeOnline, () => navigator.onLine);
  // Wi-Fi can be connected and still lead nowhere: then the app opened without a token.
  const isCutOff = useAppSelector(({ auth }) => auth.user !== null && auth.accessToken === null);
  const way = useInstallWay();
  const [isDismissed, setIsDismissed] = useState(wasDismissed);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      // Private windows may refuse storage: then it is only closed for now.
    }
    setIsDismissed(true);
  };

  if (!hasNetwork || isCutOff) {
    return (
      <div
        role='status'
        className={`fixed inset-x-0 z-40 mx-auto flex w-fit items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-xl ${above}`}
      >
        <WifiOff className='size-4 text-marigold' aria-hidden /> You are offline
      </div>
    );
  }
  if (!way || isDismissed || !CALM_PAGES.includes(pathname)) return null;
  return (
    <aside
      aria-label='Install GatePass'
      className={`fixed inset-x-3 z-40 flex surface animate-in gap-3 p-4 shadow-xl duration-300 fade-in slide-in-from-bottom-8 sm:left-auto sm:w-96 ${above}`}
    >
      <img src='/logo.png' alt='' width={48} height={48} className='size-12 shrink-0' />
      <div className='min-w-0 flex-1'>
        <p className='font-display text-lg leading-tight font-bold'>Install GatePass</p>
        <p className='mt-1 mb-3 text-sm text-muted-foreground'>
          Open it from your home screen. Your tickets work without internet.
        </p>
        <InstallHelp way={way} onDone={dismiss} />
      </div>
      <button
        type='button'
        aria-label='Not now'
        onClick={dismiss}
        className='-mt-2 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted'
      >
        <X className='size-5' aria-hidden />
      </button>
    </aside>
  );
}
