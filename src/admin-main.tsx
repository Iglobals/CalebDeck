import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate } from 'react-router';
import { Suspense } from 'react';
import App from './app/App';
import { createAdminRoutes } from './app/adminRoutes';
import { RouteErrorBoundary } from './app/components/RouteErrorBoundary';
import { RootWrapper } from './app/components/RootWrapper';
import { installVitePreloadErrorHandler } from './utils/lazyWithRetry';
import { isAdminHost } from './config/adminHost';
import './styles/index.css';

if (!isAdminHost() && !import.meta.env.DEV) {
  // A direct admin.html URL on another host must not create another PWA identity.
  window.location.replace('/admin');
} else {
  installVitePreloadErrorHandler();
  const router = createBrowserRouter([{
    path: '/',
    errorElement: <RouteErrorBoundary />,
    element: <Suspense fallback={<div role="status" className="min-h-screen grid place-items-center">Loading CalebDeck Admin…</div>}><RootWrapper /></Suspense>,
    children: [
      { index: true, element: <Navigate to="/admin" replace /> },
      ...createAdminRoutes(),
      { path: '*', element: <Navigate to="/admin" replace /> },
    ],
  }]);
  createRoot(document.getElementById('root')!).render(<App router={router} />);
  if (isAdminHost() && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/admin-sw.js', { scope: '/' }).catch(err => console.warn('Admin worker unavailable:', err));
    });
  }
}
