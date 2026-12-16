import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { getApiBaseUrl } from '../lib/api';

export function mapOAuthErrorMessage(code?: string | null): string | null {
  if (!code) return null;
  switch (code) {
    case 'GOOGLE_NOT_CONFIGURED':
    case 'OAUTH_NOT_CONFIGURED':
      return 'Google OAuth credentials are not configured on the backend server yet.';
    case 'GITHUB_NOT_CONFIGURED':
      return 'GitHub OAuth credentials (GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET) are not configured on the backend server yet.';
    case 'OAUTH_CANCELLED':
      return 'Sign-in was cancelled at the provider screen.';
    case 'OAUTH_CSRF_FAILED':
      return 'Sign-in verification expired or failed security checks. Please try again.';
    case 'OAUTH_CODE_MISSING':
    case 'OAUTH_TOKEN_EXCHANGE_FAILED':
    case 'OAUTH_PROFILE_FAILED':
      return 'Provider authorization failed or expired. Please try signing in again.';
    case 'GITHUB_EMAIL_PRIVATE':
      return 'Your GitHub account did not share a verified email address. Verify a primary email on GitHub and grant email access.';
    case 'OAUTH_EMAIL_UNVERIFIED':
      return 'A verified email address from the provider is required before linking or creating an account.';
    case 'OAUTH_ACCOUNT_CONFLICT':
      return 'This Pagecraft account is already linked to a different provider identity.';
    case 'OAUTH_SESSION_FAILED':
      return 'Unable to establish your secure Pagecraft session. Please sign in again.';
    default:
      return 'Unable to complete OAuth sign-in. Please try again.';
  }
}

const GoogleGIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      fill="#4285F4"
    />
    <path
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      fill="#34A853"
    />
    <path
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      fill="#FBBC05"
    />
    <path
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      fill="#EA4335"
    />
  </svg>
);

const GitHubOctocatIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="currentColor"
    className={className}
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
    />
  </svg>
);

export const OAuthProviderButtons: React.FC<{
  disabled?: boolean;
}> = ({ disabled = false }) => {
  const [loadingProvider, setLoadingProvider] = useState<'google' | 'github' | null>(null);
  const apiBase = getApiBaseUrl();

  const handleStartOAuth = (provider: 'google' | 'github') => {
    if (disabled || loadingProvider) return;
    setLoadingProvider(provider);
    window.location.assign(`${apiBase}/auth/${provider}`);
  };

  const isBusy = disabled || loadingProvider !== null;

  return (
    <div className="space-y-3">
      <div className="relative py-1">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-[#E7E0D0]" />
        </div>
        <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
          <span className="bg-[#FFFDF7] px-2.5 text-[#777B52] font-semibold">
            Or continue with
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={isBusy}
          data-testid="oauth-google-btn"
          aria-label="Continue with Google"
          onClick={() => handleStartOAuth('google')}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] hover:border-[#777B52] hover:bg-[#F5EFE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#777B52] disabled:opacity-60 px-4 py-2.5 text-xs font-semibold text-[#191A16] transition-colors"
        >
          {loadingProvider === 'google' ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <GoogleGIcon className="w-4 h-4 shrink-0" />
          )}
          <span>{loadingProvider === 'google' ? 'Redirecting...' : 'Continue with Google'}</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          data-testid="oauth-github-btn"
          aria-label="Continue with GitHub"
          onClick={() => handleStartOAuth('github')}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#E7E0D0] bg-[#FFF8E8] hover:border-[#777B52] hover:bg-[#F5EFE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#777B52] disabled:opacity-60 px-4 py-2.5 text-xs font-semibold text-[#191A16] transition-colors"
        >
          {loadingProvider === 'github' ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : (
            <GitHubOctocatIcon className="w-4 h-4 shrink-0" />
          )}
          <span>{loadingProvider === 'github' ? 'Redirecting...' : 'Continue with GitHub'}</span>
        </button>
      </div>
    </div>
  );
};
