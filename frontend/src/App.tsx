import { Suspense, lazy } from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { LoginPage } from './features/auth/LoginPage';
import { fetchCsrfToken, fetchSession } from './services/api/auth';

const DashboardPage = lazy(() =>
  import('./features/dashboard/DashboardPage').then((module) => ({
    default: module.DashboardPage,
  })),
);
const ActivityPage = lazy(() =>
  import('./features/activity/ActivityPage').then((module) => ({
    default: module.ActivityPage,
  })),
);
const NotificationsPage = lazy(() =>
  import('./features/notifications/NotificationsPage').then((module) => ({
    default: module.NotificationsPage,
  })),
);

function App() {
  const session = useQuery({
    queryKey: ['session'],
    queryFn: async () => {
      await fetchCsrfToken();
      try {
        return await fetchSession();
      } catch (error) {
        if (axios.isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) {
          return null;
        }
        throw error;
      }
    },
    retry: false,
  });

  if (session.isPending) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
          <span className="size-5 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
          Carregando seu workspace…
        </div>
      </div>
    );
  }

  if (session.isError) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50 px-5">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-slate-900">Não foi possível conectar ao backend</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Confira se o Django está disponível em <code>localhost:8000</code> e tente novamente.
          </p>
          <button onClick={() => session.refetch()} className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  if (!session.data) return <LoginPage />;

  return (
    <Routes>
      <Route element={<AppShell user={session.data} />}>
        <Route
          path="/"
          element={(
            <Suspense fallback={<PageLoading />}>
              <DashboardPage user={session.data} />
            </Suspense>
          )}
        />
        <Route path="/activity" element={<Suspense fallback={<PageLoading />}><ActivityPage /></Suspense>} />
        <Route path="/notifications" element={<Suspense fallback={<PageLoading />}><NotificationsPage /></Suspense>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

function PageLoading() {
  return <div className="h-64 animate-pulse rounded-2xl bg-white" />;
}

export default App;
