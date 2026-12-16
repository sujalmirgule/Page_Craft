import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';
import { PagecraftMark } from '../components/landing/Navbar';
import {
  OAuthProviderButtons,
  mapOAuthErrorMessage,
} from '../components/OAuthProviderButtons';

const AuthShell: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <div
    className="min-h-screen bg-[#FFF8E8] text-[#191A16] flex items-center justify-center p-6 relative overflow-hidden"
    style={{
      backgroundImage:
        'radial-gradient(circle at 82% 18%, rgba(244,215,107,0.18), transparent 42%), radial-gradient(circle at 12% 85%, rgba(119,123,82,0.12), transparent 45%)',
    }}
  >
    <div className="w-full max-w-md rounded-3xl border border-[#E7E0D0] bg-[#FFFDF7] p-8 space-y-6 shadow-[0_24px_60px_-28px_rgba(25,26,22,0.18)] relative z-10">
      <div className="text-center space-y-2">
        <Link to="/" className="inline-flex items-center gap-2.5 text-[#191A16] font-bold text-lg">
          <PagecraftMark className="w-7 h-7" />
          <span>Pagecraft</span>
        </Link>
        <h1 className="font-editorial text-3xl text-[#191A16] leading-tight">{title}</h1>
        <p className="text-xs text-[#4D4F40]">{subtitle}</p>
      </div>
      {children}
    </div>
  </div>
);

const inputClass =
  'w-full rounded-xl border border-[#E7E0D0] bg-[#FFF8E8]/60 px-3.5 py-2.5 text-sm text-[#191A16] placeholder:text-[#8E907E] focus:border-[#777B52] focus:bg-[#FFFDF7] focus:outline-none transition-colors';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { setSession } = useAuthStore();
  const { notify } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(() =>
    mapOAuthErrorMessage(searchParams.get('oauthError'))
  );

  useEffect(() => {
    const oauthErr = searchParams.get('oauthError');
    if (oauthErr) {
      setErrorMsg(mapOAuthErrorMessage(oauthErr));
      const next = new URLSearchParams(searchParams);
      next.delete('oauthError');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const data = await apiRequest<{ user: any; accessToken: string }>('/auth/login', {
        method: 'POST',
        body: { email, password },
        skipAuthRetry: true,
      });
      setSession({ user: data.user, accessToken: data.accessToken });
      await useAuthStore.getState().bootstrapSession();
      notify('success', 'Signed in', `Welcome back, ${data.user.name}`);
      navigate('/dashboard');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Sign in to your workspace"
      subtitle="Access your portfolio studio, team workspaces, and analytics."
    >
      {errorMsg && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="login-email" className="block text-xs font-semibold text-[#191A16]">
            Email address
          </label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-semibold text-[#191A16]">
              Password
            </label>
            <Link to="/forgot-password" className="text-[11px] font-medium text-[#777B52] hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            className={inputClass}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-[#F4D76B] hover:bg-[#EED05B] disabled:opacity-60 text-[#191A16] font-semibold py-2.5 text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
        </button>
      </form>

      <OAuthProviderButtons disabled={submitting} />

      <p className="text-center text-xs text-[#4D4F40]">
        Need an account?{' '}
        <Link to="/register" className="text-[#777B52] hover:underline font-semibold">
          Create one free
        </Link>
      </p>
    </AuthShell>
  );
};

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { setSession } = useAuthStore();
  const { notify } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const data = await apiRequest<{ user: any; defaultWorkspace: any; accessToken: string }>('/auth/register', {
        method: 'POST',
        body: { name, email, password },
        skipAuthRetry: true,
      });
      setSession({
        user: data.user,
        workspaces: data.defaultWorkspace ? [data.defaultWorkspace] : [],
        accessToken: data.accessToken,
      });
      notify('success', 'Workspace created', 'Let’s set up your Pagecraft profile.');
      navigate(data.user?.onboardingCompleted || data.user?.onboardingDismissed ? '/dashboard' : '/onboarding');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to register account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Create your Pagecraft studio"
      subtitle="Includes a personal workspace and canonical 14-block editor."
    >
      {errorMsg && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="reg-name" className="block text-xs font-semibold text-[#191A16]">
            Full name
          </label>
          <input
            id="reg-name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Morgan"
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-email" className="block text-xs font-semibold text-[#191A16]">
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alex@domain.com"
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-password" className="block text-xs font-semibold text-[#191A16]">
            Password
          </label>
          <input
            id="reg-password"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className={inputClass}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-[#F4D76B] hover:bg-[#EED05B] disabled:opacity-60 text-[#191A16] font-semibold py-2.5 text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{submitting ? 'Creating studio...' : 'Create Free Account'}</span>
        </button>
      </form>

      <OAuthProviderButtons disabled={submitting} />

      <p className="text-center text-xs text-[#4D4F40]">
        Already have an account?{' '}
        <Link to="/login" className="text-[#777B52] hover:underline font-semibold">
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
};

export const OAuthCallbackPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { notify } = useToast();

  useEffect(() => {
    let active = true;
    const provider = params.get('provider');
    const providerLabel =
      provider === 'google' ? 'Google' : provider === 'github' ? 'GitHub' : 'OAuth';

    const completeHttpOnlySession = async () => {
      try {
        // Deduplicated bootstrap uses HttpOnly refresh_token cookie via tryRefreshAccessToken mutex (zero tokens in URL)
        await useAuthStore.getState().bootstrapSession();
        if (!active) return;
        const authedUser = useAuthStore.getState().user;
        if (authedUser) {
          notify('success', `Signed in with ${providerLabel}`, 'Your workspace is ready.');
          navigate(
            authedUser.onboardingCompleted || authedUser.onboardingDismissed
              ? '/dashboard'
              : '/onboarding',
            { replace: true }
          );
        } else {
          navigate('/login?oauthError=OAUTH_SESSION_FAILED', { replace: true });
        }
      } catch {
        if (active) {
          navigate('/login?oauthError=OAUTH_SESSION_FAILED', { replace: true });
        }
      }
    };

    void completeHttpOnlySession();
    return () => {
      active = false;
    };
  }, [navigate, notify, params]);

  return (
    <div className="min-h-screen bg-[#FFF8E8] flex items-center justify-center text-[#4D4F40] text-sm font-medium">
      Completing OAuth authentication...
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { notify } = useToast();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSubmittedMsg(null);
    try {
      const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: { email },
        skipAuthRetry: true,
      });
      setSubmittedMsg(
        res.message ||
          'If an account exists for that email address, a password reset link has been sent.'
      );
      notify('success', 'Reset instructions requested');
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Unable to process password reset right now. Check email configuration.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your account email and we will send a single-use password reset link valid for 30 minutes."
    >
      {errorMsg && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">
          {errorMsg}
        </div>
      )}

      {submittedMsg && (
        <div role="status" className="rounded-xl border border-[#777B52]/40 bg-[#F5EFE0] p-3 text-xs text-[#191A16]">
          {submittedMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="forgot-email" className="block text-xs font-semibold text-[#191A16]">
            Email address
          </label>
          <input
            id="forgot-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@domain.com"
            className={inputClass}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-[#F4D76B] hover:bg-[#EED05B] disabled:opacity-60 text-[#191A16] font-semibold py-2.5 text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{submitting ? 'Sending link...' : 'Send Reset Link'}</span>
        </button>
      </form>

      <p className="text-center text-xs text-[#4D4F40]">
        Remembered your password?{' '}
        <Link to="/login" className="text-[#777B52] hover:underline font-semibold">
          Back to Sign In
        </Link>
      </p>
    </AuthShell>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [token, setToken] = useState(() => params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiRequest<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: { token: token.trim(), password: newPassword },
        skipAuthRetry: true,
      });
      notify('success', 'Password updated', 'Please sign in with your new password.');
      navigate('/login');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Setting a new password will revoke any active sessions across devices."
    >
      {errorMsg && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-900">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {!params.get('token') && (
          <div className="space-y-1.5">
            <label htmlFor="reset-token" className="block text-xs font-semibold text-[#191A16]">
              Reset token
            </label>
            <input
              id="reset-token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste reset token"
              className={inputClass}
            />
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="reset-password" className="block text-xs font-semibold text-[#191A16]">
            New password
          </label>
          <input
            id="reset-password"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="At least 8 characters"
            className={inputClass}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reset-confirm-password" className="block text-xs font-semibold text-[#191A16]">
            Confirm new password
          </label>
          <input
            id="reset-confirm-password"
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter new password"
            className={inputClass}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-[#F4D76B] hover:bg-[#EED05B] disabled:opacity-60 text-[#191A16] font-semibold py-2.5 text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{submitting ? 'Updating password...' : 'Reset Password'}</span>
        </button>
      </form>
    </AuthShell>
  );
};
