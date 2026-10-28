import React, { useEffect, useRef, useState } from 'react';
import { Lock, Mail, User, Wallet } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              width?: number;
              text?: 'signin_with' | 'signup_with' | 'continue_with';
              shape?: 'rectangular' | 'pill';
            }
          ) => void;
        };
      };
    };
  }
}

export const AuthPage: React.FC = () => {
  const { googleClientId, loginUser, registerUser, loginWithGoogle } = useFinance();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const googleBtnRef = useRef<HTMLDivElement>(null);

  // Load Google Identity Services script and render button when googleClientId is available
  useEffect(() => {
    if (!googleClientId) return;

    const initGoogleButton = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (response.credential) {
            setError(null);
            setSubmitting(true);
            const res = await loginWithGoogle({ credential: response.credential });
            setSubmitting(false);
            if (!res.ok) {
              setError(res.error || 'Google Sign-In failed');
            }
          }
        },
      });

      const containerWidth = googleBtnRef.current.clientWidth || 280;
      // Google GSI button width: min 200, max 400
      const targetWidth = Math.min(Math.max(Math.floor(containerWidth), 200), 380);

      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: targetWidth,
        text: 'continue_with',
        shape: 'rectangular',
      });
    };

    const existingScript = document.getElementById('google-gsi-script');
    if (existingScript) {
      initGoogleButton();
    } else {
      const script = document.createElement('script');
      script.id = 'google-gsi-script';
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initGoogleButton;
      document.body.appendChild(script);
    }

    const handleResize = () => {
      initGoogleButton();
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [googleClientId, loginWithGoogle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await loginUser(email, password);
        if (!res.ok) setError(res.error || 'Invalid email or password.');
      } else {
        const res = await registerUser(email, fullName, password);
        if (!res.ok) setError(res.error || 'Could not create account.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col justify-center items-center px-4 py-6 sm:py-12 bg-[#FAF8F5] dark:bg-[#0C0D10] text-stone-900 dark:text-stone-100">
      <div className="w-full max-w-[400px] rounded-3xl bg-white dark:bg-[#14161B] border border-stone-200/90 dark:border-stone-800 shadow-elevated p-6 sm:p-8 overflow-hidden">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-11 h-11 rounded-2xl bg-stone-900 dark:bg-emerald-600 text-white flex items-center justify-center shadow-sm mb-3">
            <Wallet className="w-5 h-5" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-white tracking-tight">
            Welcome to Ledgerly
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-[280px]">
            Sign in or create your personal finance workspace
          </p>
        </div>

        {/* Google Sign-In Button */}
        {googleClientId && (
          <>
            <div className="mb-5 w-full flex flex-col items-center overflow-hidden">
              <div
                ref={googleBtnRef}
                className="w-full flex justify-center min-h-[44px] overflow-hidden [&_iframe]:!max-w-full [&>div]:!max-w-full"
              />
            </div>

            <div className="relative flex py-2 items-center mb-5">
              <div className="flex-grow border-t border-stone-200 dark:border-stone-800" />
              <span className="flex-shrink mx-3 text-[10px] sm:text-[11px] uppercase tracking-wider text-stone-400 font-semibold select-none">
                Or with email
              </span>
              <div className="flex-grow border-t border-stone-200 dark:border-stone-800" />
            </div>
          </>
        )}

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 dark:bg-stone-900 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-all ${
              mode === 'login'
                ? 'bg-white dark:bg-[#1C1F26] text-stone-900 dark:text-white shadow-sm'
                : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-300'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-all ${
              mode === 'register'
                ? 'bg-white dark:bg-[#1C1F26] text-stone-900 dark:text-white shadow-sm'
                : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-300'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5">
                Your Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full pl-10 pr-3.5 py-3 rounded-xl text-base sm:text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full pl-10 pr-3.5 py-3 rounded-xl text-base sm:text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-3.5 py-3 rounded-xl text-base sm:text-sm bg-stone-50 dark:bg-[#1C1F26] border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-900/10"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl text-sm font-semibold text-white bg-stone-900 hover:bg-stone-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors shadow-sm disabled:opacity-50"
          >
            {submitting
              ? 'Please wait…'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
};
