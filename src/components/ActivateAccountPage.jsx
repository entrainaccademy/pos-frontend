import React, { useState, useEffect } from 'react';
import {
  verifyActivationToken,
  completeAccountActivation,
  verifyPasswordResetToken,
  confirmPasswordReset,
} from '../services/api';

export default function ActivateAccountPage({ mode = 'activate', onGoToLogin }) {
  const isReset = mode === 'reset';
  const [token] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('token') || '';
  });

  const [isVerifying, setIsVerifying] = useState(true);
  const [verifyError, setVerifyError] = useState(null);
  const [accountInfo, setAccountInfo] = useState(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [isCompleted, setIsCompleted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setIsVerifying(false);
      setVerifyError(
        isReset
          ? 'Missing password reset token. Please use the exact link sent to your email.'
          : 'Missing activation token. Please use the exact link sent to your email.'
      );
      return () => {
        cancelled = true;
      };
    }

    const verifyFn = isReset ? verifyPasswordResetToken : verifyActivationToken;
    verifyFn(token)
      .then((account) => {
        if (cancelled) return;
        setAccountInfo(account);
        setVerifyError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setVerifyError(err.message || (isReset ? 'Invalid or expired password reset link.' : 'Invalid or expired activation link.'));
      })
      .finally(() => {
        if (!cancelled) setIsVerifying(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, isReset]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);

    if (password.length < 6) {
      setSubmitError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setSubmitError('Passwords do not match. Please enter the same password twice.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isReset) {
        await confirmPasswordReset(token, password);
      } else {
        await completeAccountActivation(token, password);
      }
      setIsCompleted(true);
    } catch (err) {
      setSubmitError(
        err.message || (isReset ? 'Could not reset password. Please try again.' : 'Could not activate account. Please try again.')
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 flex flex-col justify-between font-sans antialiased text-slate-800">
      {/* Top Navbar */}
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded bg-orange-500 text-white flex items-center justify-center font-bold text-xs tracking-tight shrink-0 shadow-2xs">
              POS
            </div>
            <div>
              <span className="text-sm font-bold text-slate-900">NexPOS</span>
              <p className="text-[10px] text-slate-500">
                {isReset
                  ? 'Password Reset'
                  : accountInfo?.role && !['shopadmin', 'admin'].includes(String(accountInfo.role).toLowerCase())
                  ? 'Account Activation'
                  : 'Shop Account Activation'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToLogin}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            Sign In &rarr;
          </button>
        </div>
      </header>

      {/* Main Card */}
      <main className="flex-1 w-full max-w-md mx-auto px-4 py-12 flex flex-col justify-center">
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-6 sm:p-7">
          {isVerifying ? (
            <div className="py-10 text-center">
              <div className="inline-block h-7 w-7 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
              <p className="mt-3 text-xs font-medium text-slate-500">
                {isReset ? 'Verifying reset link...' : 'Verifying activation link...'}
              </p>
            </div>
          ) : verifyError ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-rose-50 text-rose-600 border border-rose-200">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M12 3a9 9 0 110 18 9 9 0 010-18z" />
                </svg>
              </div>
              <div>
                <h1 className="text-base font-bold text-slate-900">
                  {isReset ? 'Password Reset Link Unavailable' : 'Activation Link Unavailable'}
                </h1>
                <p className="mt-1.5 text-xs text-rose-700 leading-relaxed">{verifyError}</p>
              </div>
              <button
                type="button"
                onClick={onGoToLogin}
                className="w-full h-9 rounded-md bg-orange-500 hover:bg-orange-600 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Return to Sign In
              </button>
            </div>
          ) : isCompleted ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-emerald-50 text-emerald-600 border border-emerald-200">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900">
                  {isReset
                    ? 'Password Reset Successfully'
                    : accountInfo?.role && !['shopadmin', 'admin'].includes(String(accountInfo.role).toLowerCase())
                    ? 'Account Activated'
                    : 'Shop Account Activated'}
                </h1>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Your new password has been saved for <span className="font-semibold text-slate-900">{accountInfo?.email}</span>. You can now sign in to <span className="font-semibold text-slate-900">{accountInfo?.shopName || 'NexPOS'}</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToLogin}
                className="w-full h-9 rounded-md bg-orange-500 hover:bg-orange-600 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Proceed to Sign In
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                  {isReset ? 'Reset Your NexPOS Password' : 'Set Your Shop Admin Password'}
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  {isReset
                    ? 'Enter a new secure password for your account.'
                    : 'Complete account setup to activate your store dashboard.'}
                </p>
              </div>

              {accountInfo && (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Store / Scope:</span>
                    <span className="font-semibold text-slate-900">{accountInfo.shopName || 'NexPOS'}</span>
                  </div>
                  {accountInfo.tenantId && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Shop ID:</span>
                      <span className="font-mono text-purple-700 font-medium">{accountInfo.tenantId}</span>
                    </div>
                  )}
                  {accountInfo.role && (
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-500">Role:</span>
                      <span className="font-medium text-slate-800 capitalize">{accountInfo.role}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Account:</span>
                    <span className="font-medium text-slate-800">{accountInfo.name} ({accountInfo.email})</span>
                  </div>
                </div>
              )}

              {submitError && (
                <div className="p-2.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {submitError}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">New Password (min 6 characters)*</label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 pr-14 text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-2 text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Confirm Password*</label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-9 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting
                    ? (isReset ? 'Updating Password...' : 'Activating Account...')
                    : (isReset ? 'Set New Password' : 'Set Password & Activate Account')}
                </button>
              </form>
            </div>
          )}
        </div>
      </main>

      <footer className="py-4 text-center text-[11px] text-slate-400">
        &copy; {new Date().getFullYear()} NexPOS Multi-Tenant Platform
      </footer>
    </div>
  );
}
