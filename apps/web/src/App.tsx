import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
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
import { EditorPage } from './pages/EditorPage';
import { PublicPortfolioPage } from './pages/PublicPortfolioPage';
import { ShowcasePage } from './pages/ShowcasePage';
import { DesignsPage } from './pages/DesignsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { BillingPage } from './pages/BillingPage';
import { DomainsPage } from './pages/DomainsPage';
import { AdminPage } from './pages/AdminPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { ProfilePage } from './pages/ProfilePage';
import { ResumeTemplatesPage } from './pages/ResumeTemplatesPage';
import { ResumeEditorPage } from './pages/ResumeEditorPage';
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
              path="/portfolios/create"
              element={
                <ProtectedRoute>
                  <PortfolioCreatePage />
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
              path="/billing"
              element={
                <ProtectedRoute>
                  <BillingPage />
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
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
};
