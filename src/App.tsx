import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { AuthProvider } from '@/hooks/useAuth';

const LoginPage = lazy(() => import('@/pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const WorkoutLibraryPage = lazy(() =>
  import('@/pages/WorkoutLibraryPage').then((m) => ({ default: m.WorkoutLibraryPage }))
);
const LiveCoachPage = lazy(() =>
  import('@/pages/LiveCoachPage').then((m) => ({ default: m.LiveCoachPage }))
);
const WorkoutReportPage = lazy(() =>
  import('@/pages/WorkoutReportPage').then((m) => ({ default: m.WorkoutReportPage }))
);
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }))
);
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="aura-card px-5 py-3 text-xs font-medium text-muted">Loading view…</div>
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route
                element={
                  <ProtectedRoute>
                    <AppShell />
                  </ProtectedRoute>
                }
              >
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/library" element={<WorkoutLibraryPage />} />
                <Route path="/coach" element={<Navigate to="/coach/squats" replace />} />
                <Route path="/coach/:exerciseId" element={<LiveCoachPage />} />
                <Route path="/report" element={<WorkoutReportPage />} />
                <Route path="/report/:sessionId" element={<WorkoutReportPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
