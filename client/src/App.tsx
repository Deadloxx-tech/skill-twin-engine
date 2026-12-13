import React from 'react';
import { Analytics } from '@vercel/analytics/react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdminLayout } from './layouts/AdminLayout';
import { ArenaLayout } from './layouts/ArenaLayout';
import { StudioLayout } from './layouts/StudioLayout';
import { AboutPage } from './pages/AboutPage';
import { AimPage } from './pages/AimPage';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { ContactPage } from './pages/ContactPage';
import { FaqsPage } from './pages/FaqsPage';
import { LandingPage } from './pages/LandingPage';
import { PricingPage } from './pages/PricingPage';
import { AdminGovernancePage, AdminSettingsPage } from './pages/admin/AdminGovernancePage';
import { AdminInterviewsPage } from './pages/admin/AdminInterviewsPage';
import { AdminJobsAndTasksPage } from './pages/admin/AdminJobsAndTasksPage';
import { AdminOverviewPage, AdminReportsPage } from './pages/admin/AdminOverviewAndReports';
import { AdminPaymentsPage, AdminUsersPage } from './pages/admin/AdminUsersPaymentsPage';
import { ArenaHomePage } from './pages/arena/ArenaHomePage';
import { ChallengeIdePage } from './pages/arena/ChallengeIdePage';
import { DomainTrackPage } from './pages/arena/DomainTrackPage';
import { MockInterviewsPage } from './pages/arena/MockInterviewsPage';
import { AgentWorkspacePage } from './pages/studio/AgentWorkspacePage';
import { AnalyzePage } from './pages/studio/AnalyzePage';
import { HistoryPage } from './pages/studio/HistoryPage';
import { MarketPage } from './pages/studio/MarketPage';
import { OverviewPage } from './pages/studio/OverviewPage';
import { ProfilePage } from './pages/studio/ProfilePage';
import { ReportPage } from './pages/studio/ReportPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-slate-500 dark:text-slate-400">
        Restoring secure session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-slate-500 dark:text-slate-400">
        Verifying admin privileges...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/studio" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/aim" element={<AimPage />} />
            <Route path="/faqs" element={<FaqsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Platform A: Career Studio */}
            <Route
              path="/studio"
              element={
                <ProtectedRoute>
                  <StudioLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<OverviewPage />} />
              <Route path="analyze" element={<AnalyzePage />} />
              <Route path="analyses/:id" element={<ReportPage />} />
              <Route path="market" element={<MarketPage />} />
              <Route path="agents" element={<AgentWorkspacePage />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            {/* Dedicated Admin Operations Portal (Separate from User Studio) */}
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <AdminLayout />
                </AdminRoute>
              }
            >
              <Route index element={<AdminOverviewPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="jobs" element={<AdminJobsAndTasksPage />} />
              <Route path="interviews" element={<AdminInterviewsPage />} />
              <Route path="users" element={<AdminUsersPage />} />
              <Route path="payments" element={<AdminPaymentsPage />} />
              <Route path="governance" element={<AdminGovernancePage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
            </Route>

            {/* Platform B: Practice Arena */}
            <Route
              path="/arena"
              element={
                <ProtectedRoute>
                  <ArenaLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<ArenaHomePage />} />
              <Route path="domains/:domain" element={<DomainTrackPage />} />
              <Route path="solve/:slug" element={<ChallengeIdePage />} />
              <Route path="interviews" element={<MockInterviewsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Analytics />
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
