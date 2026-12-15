import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Layers, Loader2 } from 'lucide-react';
import { apiRequest, getApiBaseUrl } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { useToast } from '../components/ToastProvider';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { setSession } = useAuthStore();
  const { notify } = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const apiBase = getApiBaseUrl();

  return (
    <div className="min-h-screen bg-[#0A0D10] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#1E2630] bg-[#11161C] p-8 space-y-6 shadow-2xl">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2 text-white font-bold text-lg">
            <Layers className="w-5 h-5 text-emerald-400" />
            <span>
              PAGE<span className="text-emerald-400">CRAFT</span>
            </span>
          </Link>
          <h1 className="text-xl font-bold text-white">Sign in to your workspace</h1>
          <p className="text-xs text-slate-400">Access your portfolio studio, team workspaces, and analytics.</p>
        </div>

        {errorMsg && (
          <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-300">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-xs font-medium text-slate-300">
                Password
              </label>
              <Link to="/forgot-password" className="text-[11px] text-emerald-400 hover:underline">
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
              className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#0A0D10] font-semibold py-2.5 text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#1E2630]" />
          </div>
          <div className="relative flex justify-center text-[11px] uppercase">
            <span className="bg-[#11161C] px-2 text-slate-500">Or continue with OAuth</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <a
            href={`${apiBase}/auth/google`}
            className="rounded-xl border border-[#242D38] bg-[#0A0D10] hover:border-slate-500 py-2 text-xs font-medium text-slate-200 text-center transition-colors"
          >
            Google
          </a>
          <a
            href={`${apiBase}/auth/github`}
            className="rounded-xl border border-[#242D38] bg-[#0A0D10] hover:border-slate-500 py-2 text-xs font-medium text-slate-200 text-center transition-colors"
          >
            GitHub
          </a>
        </div>

        <p className="text-center text-xs text-slate-400">
          Need an account?{' '}
          <Link to="/register" className="text-emerald-400 hover:underline font-medium">
            Create one free
          </Link>
        </p>
      </div>
    </div>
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
      notify('success', 'Workspace created', 'Your studio is ready.');
      navigate('/dashboard');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to register account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0D10] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#1E2630] bg-[#11161C] p-8 space-y-6 shadow-2xl">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2 text-white font-bold text-lg">
            <Layers className="w-5 h-5 text-emerald-400" />
            <span>
              PAGE<span className="text-emerald-400">CRAFT</span>
            </span>
          </Link>
          <h1 className="text-xl font-bold text-white">Create your Pagecraft studio</h1>
          <p className="text-xs text-slate-400">Includes a personal workspace and canonical 14-block editor.</p>
        </div>

        {errorMsg && (
          <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reg-name" className="block text-xs font-medium text-slate-300">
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
              className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="block text-xs font-medium text-slate-300">
              Email address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@domain.com"
              className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-password" className="block text-xs font-medium text-slate-300">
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
              className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#0A0D10] font-semibold py-2.5 text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? 'Creating studio...' : 'Create Free Account'}</span>
          </button>
        </form>

        <p className="text-center text-xs text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="text-emerald-400 hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export const OAuthCallbackPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const token = params.get('accessToken');
    if (token) {
      useAuthStore.getState().setSession({ user: null as any, accessToken: token });
      useAuthStore
        .getState()
        .bootstrapSession()
        .then(() => navigate('/dashboard'));
    } else {
      navigate('/login');
    }
  }, [navigate, params]);

  return (
    <div className="min-h-screen bg-[#0A0D10] flex items-center justify-center text-slate-400 text-sm">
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
    <div className="min-h-screen bg-[#0A0D10] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#1E2630] bg-[#11161C] p-8 space-y-6 shadow-2xl">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2 text-white font-bold text-lg">
            <Layers className="w-5 h-5 text-emerald-400" />
            <span>
              PAGE<span className="text-emerald-400">CRAFT</span>
            </span>
          </Link>
          <h1 className="text-xl font-bold text-white">Reset your password</h1>
          <p className="text-xs text-slate-400">
            Enter your account email and we will send a single-use password reset link valid for 30 minutes.
          </p>
        </div>

        {errorMsg && (
          <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {submittedMsg && (
          <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
            {submittedMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="forgot-email" className="block text-xs font-medium text-slate-300">
              Email address
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#0A0D10] font-semibold py-2.5 text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? 'Sending link...' : 'Send Reset Link'}</span>
          </button>
        </form>

        <p className="text-center text-xs text-slate-400">
          Remembered your password?{' '}
          <Link to="/login" className="text-emerald-400 hover:underline font-medium">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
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
    <div className="min-h-screen bg-[#0A0D10] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-[#1E2630] bg-[#11161C] p-8 space-y-6 shadow-2xl">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2 text-white font-bold text-lg">
            <Layers className="w-5 h-5 text-emerald-400" />
            <span>
              PAGE<span className="text-emerald-400">CRAFT</span>
            </span>
          </Link>
          <h1 className="text-xl font-bold text-white">Choose a new password</h1>
          <p className="text-xs text-slate-400">
            Setting a new password will revoke any active sessions across devices.
          </p>
        </div>

        {errorMsg && (
          <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!params.get('token') && (
            <div className="space-y-1.5">
              <label htmlFor="reset-token" className="block text-xs font-medium text-slate-300">
                Reset token
              </label>
              <input
                id="reset-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste reset token"
                className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="reset-password" className="block text-xs font-medium text-slate-300">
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
              className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reset-confirm-password" className="block text-xs font-medium text-slate-300">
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
              className="w-full rounded-xl border border-[#242D38] bg-[#0A0D10] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#0A0D10] font-semibold py-2.5 text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitting ? 'Updating password...' : 'Reset Password'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
