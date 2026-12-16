import React, { useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from './components/ToastProvider';
import { useAuthStore } from './stores/authStore';
import { LandingPage } from './pages/LandingPage';
import {
  LoginPage,
  RegisterPage,
  OAuthCallbackPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { PortfoliosPage } from './pages/PortfoliosPage';
import { PortfolioPreviewPage } from './pages/PortfolioPreviewPage';
import { EditorPage } from './pages/EditorPage';
import { PublicPortfolioPage } from './pages/PublicPortfolioPage';
import { ShowcasePage } from './pages/ShowcasePage';
import { DesignsPage } from './pages/DesignsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { BillingPage } from './pages/BillingPage';
import { DomainsPage } from './pages/DomainsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TeamPage } from './pages/TeamPage';
import { TrashPage } from './pages/TrashPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { AdminPage } from './pages/AdminPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResumeTemplatesPage } from './pages/ResumeTemplatesPage';
import { ResumeEditorPage } from './pages/ResumeEditorPage';
import { ResumePreviewPage } from './pages/ResumePreviewPage';
import { PortfolioCreatePage } from './pages/PortfolioCreatePage';
import { MyComponentsPage } from './pages/MyComponentsPage';
import { PublicResumePage } from './pages/PublicResumePage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const ProtectedRoute: React.FC<{ children: React.ReactNode; requireAdmin?: boolean }> = ({
  children,
  requireAdmin = false,
}) => {
  const { user, isInitialized } = useAuthStore();

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-[#FFF8E8] flex items-center justify-center text-[#4D4F40] text-sm font-medium">
        Initializing Pagecraft workspace...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && user.role !== 'super_admin' && user.role !== 'admin') {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

const NotFoundPage: React.FC = () => {
  const { user } = useAuthStore();
  return (
    <div className="min-h-screen bg-[#FFF8E8] text-[#191A16] flex flex-col items-center justify-center p-6 text-center space-y-4">
      <span className="px-3 py-1 rounded-full bg-[#F4D76B]/55 text-xs font-bold uppercase tracking-wider">
        404 — Page Not Found
      </span>
      <h1 className="font-editorial text-4xl text-[#191A16]">This Pagecraft route does not exist</h1>
      <p className="text-xs text-[#4D4F40] max-w-md">
        The URL you opened may have moved, expired, or been mistyped. Return to your workspace or explore live Showcase sites.
      </p>
      <div className="flex flex-wrap gap-2.5 justify-center pt-2">
        <Link
          to={user ? '/dashboard' : '/'}
          className="px-5 py-2.5 rounded-full bg-[#F4D76B] hover:bg-[#EED05B] text-[#191A16] text-xs font-semibold"
        >
          {user ? 'Go to Dashboard' : 'Back to Home'}
        </Link>
        <Link
          to="/showcase"
          className="px-5 py-2.5 rounded-full border border-[#E7E0D0] bg-[#FFFDF7] text-[#191A16] text-xs font-semibold"
        >
          Browse Showcase
        </Link>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  const bootstrapSession = useAuthStore((s) => s.bootstrapSession);

  useEffect(() => {
    void bootstrapSession();
  }, [bootstrapSession]);

  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/oauth/callback" element={<OAuthCallbackPage />} />
            <Route path="/showcase" element={<ShowcasePage />} />
            <Route path="/designs" element={<DesignsPage />} />
            <Route path="/templates" element={<Navigate to="/designs" replace />} />
            <Route path="/resumes/templates" element={<ResumeTemplatesPage />} />
            <Route path="/r/:shareSlug" element={<PublicResumePage />} />
            <Route path="/p/:slug" element={<PublicPortfolioPage />} />
            <Route path="/p/:slug/:pageSlug" element={<PublicPortfolioPage />} />

            <Route
              path="/onboarding"
              element={
                <ProtectedRoute>
                  <OnboardingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/portfolios"
              element={
                <ProtectedRoute>
                  <PortfoliosPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/portfolios/create"
              element={
                <ProtectedRoute>
                  <PortfolioCreatePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/preview/:portfolioId"
              element={
                <ProtectedRoute>
                  <PortfolioPreviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/resumes"
              element={
                <ProtectedRoute>
                  <ResumeTemplatesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/resumes/:resumeId"
              element={
                <ProtectedRoute>
                  <ResumeEditorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/resumes/:resumeId/preview"
              element={
                <ProtectedRoute>
                  <ResumePreviewPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/components"
              element={
                <ProtectedRoute>
                  <MyComponentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/editor/:portfolioId"
              element={
                <ProtectedRoute>
                  <EditorPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics/:portfolioId"
              element={
                <ProtectedRoute>
                  <AnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/team"
              element={
                <ProtectedRoute>
                  <TeamPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/trash"
              element={
                <ProtectedRoute>
                  <TrashPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/billing"
              element={
                <ProtectedRoute>
                  <BillingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings/domains"
              element={
                <ProtectedRoute>
                  <DomainsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPage />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
};
