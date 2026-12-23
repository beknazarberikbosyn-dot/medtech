import { lazy, Suspense } from 'react';
import { createHashRouter, RouterProvider, Navigate, Route, Routes } from 'react-router-dom';
import { StoreProvider, useStore } from './state/store';
import { DayProvider } from './state/day';
import { AppShell } from './components/AppShell';
import { Toaster } from './components/Toast';
import Landing from './pages/Landing';
import Today from './pages/Today';
import Sos from './pages/Sos';
import Help from './pages/Help';
import Journal from './pages/Journal';
import Budget from './pages/Budget';
import Settings from './pages/Settings';

const MapPage = lazy(() => import('./pages/MapPage'));
const Report = lazy(() => import('./pages/Report'));

function Loading() {
  const { t } = useStore();
  return <p className="page-loading">{t.common.loading}</p>;
}

export default function App() {
  return (
    <StoreProvider>
      <DayProvider>
        <RouterProvider router={router} />
      </DayProvider>
    </StoreProvider>
  );
}

const router = createHashRouter([{ path: "*", element: <Screens /> }]);

function Screens() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/sos" element={<Sos />} />
          <Route path="/help" element={<Help />} />
          <Route path="/app" element={<AppShell />}>
            <Route index element={<Today />} />
            <Route path="map" element={<MapPage />} />
            <Route path="journal" element={<Journal />} />
            <Route path="report" element={<Report />} />
            <Route path="budget" element={<Budget />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Toaster />
    </>
  );
}
