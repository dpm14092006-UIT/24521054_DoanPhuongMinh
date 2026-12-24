import { lazy, type ReactNode } from 'react';
import { createBrowserRouter, RouterProvider, type RouteObject } from 'react-router';
import { AuthProvider } from './auth/AuthProvider';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { ConsentProvider } from './components/ConsentDialog';
import { Layout } from './components/Layout';
import { DossierDetailPage, DossierListPage } from './pages/DossierPage';
import HomePage from './pages/HomePage';
import { FeedProvider } from './state/feed';
import { WebMcpBridge } from './webmcp/WebMcpBridge';

// Tách mã: trang nặng chỉ tải khi mở.
const ManDanPage = lazy(() => import('./pages/ManDanPage'));
const ReelsPage = lazy(() => import('./pages/ReelsPage'));
const AgentPage = lazy(() => import('./pages/AgentPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'dossier', element: <DossierListPage /> },
      { path: 'dossier/:id', element: <DossierDetailPage /> },
      { path: 'man-dan', element: <ManDanPage /> },
      { path: 'reels', element: <ReelsPage /> },
      { path: 'agent', element: <AgentPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <ConsentProvider>
          <WebMcpBridge>
            <FeedProvider>{children}</FeedProvider>
          </WebMcpBridge>
        </ConsentProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}

const router = createBrowserRouter(routes);

export function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
