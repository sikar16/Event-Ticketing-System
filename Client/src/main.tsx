import '@/styles/globals.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router';

import { router } from '@/app/router';
import { Toaster } from '@/components/ui/sonner';
import AuthBootstrap from '@/features/auth/components/AuthBootstrap';
import { store } from '@/store/app';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <AuthBootstrap>
        <RouterProvider router={router} />
      </AuthBootstrap>
      <Toaster position='top-right' richColors closeButton />
    </Provider>
  </StrictMode>,
);
