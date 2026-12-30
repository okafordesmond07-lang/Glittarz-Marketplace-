import { Eye, EyeOff, KeyRound, Lock, Mail, User as UserIcon, X } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { BRAND_LOGO_PATH } from '../data/launchCatalog';
import {
  formatFirebaseAuthError,
  registerWithEmailPassword,
  sendAccountPasswordReset,
  signInWithEmailPassword,
  signInWithGooglePopup,
} from '../firebase';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthSuccess: (message: string) => void;
}

type AuthMode = 'signin' | 'signup' | 'reset';

function GoogleGIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.14-4.06 1.14-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29V6.61H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.99-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1c.95-2.84 3.6-4.95 6.72-4.95z"
      />
    </svg>
  );
}

export function AuthModal({ open, onClose, onAuthSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  if (!open) return null;

  const resetMessages = () => {
    setError('');
    setInfo('');
  };

  const handleGoogleSignIn = async () => {
    resetMessages();
    setBusy(true);
    try {
      await signInWithGooglePopup();
      onAuthSuccess('Signed in with Google.');
      onClose();
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    resetMessages();

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Enter your email address.');
      return;
    }

    if (mode === 'reset') {
      setBusy(true);
      try {
        await sendAccountPasswordReset(cleanEmail);
        setInfo(
          'If an email/password account exists for this address, a password reset link has been sent to your inbox.',
        );
      } catch (err) {
        setError(formatFirebaseAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    if (mode === 'signup') {
      if (fullName.trim().length < 2) {
        setError('Enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === 'signin') {
        await signInWithEmailPassword(cleanEmail, password);
        onAuthSuccess('Signed in to Glittarz Marketplace.');
        onClose();
      } else {
        await registerWithEmailPassword(fullName, cleanEmail, password);
        onAuthSuccess('Account created and signed in.');
        onClose();
      }
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="bg-white w-full max-w-md border border-[#E5E3DD] shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="bg-[#000000] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={BRAND_LOGO_PATH}
              alt="Glittarz The Marketplace"
              referrerPolicy="no-referrer"
              className="h-7 w-auto object-contain"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign-in modal"
            className="p-1.5 text-white/75 hover:text-[#F2B529] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div>
            <h2 id="auth-modal-title" className="font-display text-2xl font-bold uppercase text-[#111113]">
              {mode === 'signin'
                ? 'Sign In to Glittarz'
                : mode === 'signup'
                  ? 'Create Your Account'
                  : 'Reset Password'}
            </h2>
            <p className="text-xs text-[#52525B] mt-1">
              Sync your profile, saved addresses, wishlist, and real-time order tracking.
            </p>
          </div>

          {/* Primary Google Sign-In */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogleSignIn}
              className="w-full py-2.5 px-4 bg-white border border-[#111113] hover:bg-[#FAF9F6] text-[#111113] text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <GoogleGIcon />
              <span>Continue with Google</span>
            </button>
            <p className="text-[11px] text-[#71717A] leading-snug">
              Google handles your password securely during Google sign-in. You can optionally add a
              separate Glittarz password anytime under <strong className="text-[#111113]">Profile &amp; Security</strong>.
            </p>
          </div>

          {/* Divider */}
          <div className="relative flex items-center">
            <div className="flex-1 border-t border-[#E5E3DD]" />
            <span className="px-3 text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
              or with email &amp; password
            </span>
            <div className="flex-1 border-t border-[#E5E3DD]" />
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F5F4F0]">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                resetMessages();
              }}
              className={`py-2 text-xs font-semibold uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                mode === 'signin'
                  ? 'bg-[#111113] text-[#F2B529]'
                  : 'text-[#52525B] hover:text-[#111113]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                resetMessages();
              }}
              className={`py-2 text-xs font-semibold uppercase tracking-[0.08em] cursor-pointer transition-colors ${
                mode === 'signup'
                  ? 'bg-[#111113] text-[#F2B529]'
                  : 'text-[#52525B] hover:text-[#111113]'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Email / Password Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#52525B] mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Chinedu Okafor"
                    autoComplete="name"
                    className="w-full border border-[#D4D2CC] pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:border-[#111113]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#52525B] mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="w-full border border-[#D4D2CC] pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:border-[#111113]"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#52525B]">
                    Password
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        resetMessages();
                      }}
                      className="text-[11px] font-medium text-[#8A5B06] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="w-full border border-[#D4D2CC] pl-9 pr-10 py-2.5 text-sm focus:outline-none focus:border-[#111113]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#71717A] hover:text-[#111113] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#52525B] mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    className="w-full border border-[#D4D2CC] pl-9 pr-3 py-2.5 text-sm focus:outline-none focus:border-[#111113]"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] leading-relaxed">
                {error}
              </div>
            )}

            {info && (
              <div className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534] leading-relaxed">
                {info}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-[#111113] text-white hover:bg-[#F2B529] hover:text-[#000000] text-xs font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy
                ? 'Please wait...'
                : mode === 'signin'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
            </button>

            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  resetMessages();
                }}
                className="w-full py-1.5 text-xs font-medium text-[#52525B] hover:text-[#111113] cursor-pointer"
              >
                Back to Sign In
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
