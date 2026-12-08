import React, { useState } from 'react';
import { changePassword } from '../../services/api';

export default function ChangePasswordPage({ token, currentUser, onBackToWorkspace, onLogout }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [isCompleted, setIsCompleted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!currentPassword) {
      setErrorMsg('Please enter your current or initial password.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and Confirm New Password do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMsg('New password must be different from your current password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await changePassword({ currentPassword, newPassword }, token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setIsCompleted(true);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update password. Please verify your current password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 flex flex-col justify-between font-sans antialiased text-slate-800">
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-xl font-black tracking-tight leading-none select-none">
              <span className="text-slate-900">Nex</span>
              <span className="text-orange-500">POS</span>
            </span>
            <span className="text-xs text-slate-400">|</span>
            <span className="text-xs font-medium text-slate-600">Change Password</span>
          </div>

          <div className="flex items-center gap-2">
            {onBackToWorkspace && (
              <button
                type="button"
                onClick={onBackToWorkspace}
                className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer transition-colors"
              >
                Back to Workspace
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="px-3 py-1.5 rounded-md border border-rose-200 bg-white hover:bg-rose-50 text-xs font-medium text-rose-600 cursor-pointer transition-colors"
              >
                Sign Out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-md mx-auto px-4 py-12 flex flex-col justify-center">
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-6 sm:p-7">
          {isCompleted ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-emerald-50 text-emerald-600 border border-emerald-200">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900">Password Changed Successfully</h1>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Your new password has been saved securely for{' '}
                  <span className="font-semibold text-slate-900">{currentUser?.email}</span>. Use your new password on future logins.
                </p>
              </div>
              <div className="pt-1 flex flex-col gap-2">
                {onBackToWorkspace && (
                  <button
                    type="button"
                    onClick={onBackToWorkspace}
                    className="w-full h-9 rounded-md bg-orange-500 hover:bg-orange-600 text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    Continue to Workspace
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div className="mb-5">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">Change Password</h1>
                <p className="text-xs text-slate-500 mt-1">
                  Update your password for secure access to {currentUser?.shopName || 'NexPOS'}.
                </p>
              </div>

              <div className="mb-5 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Account:</span>
                  <span className="font-semibold text-slate-900">{currentUser?.name || 'User'}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Email:</span>
                  <span className="font-mono text-[11px] text-slate-800">{currentUser?.email}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Role:</span>
                  <span className="capitalize font-medium text-orange-600">{currentUser?.role || 'staff'}</span>
                </div>
              </div>

              {errorMsg && (
                <div className="mb-4 p-2.5 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-medium text-slate-700">Current / Initial Password *</label>
                    <button
                      type="button"
                      onClick={() => setShowPasswords((v) => !v)}
                      className="text-[11px] font-medium text-orange-600 hover:text-orange-700 cursor-pointer"
                    >
                      {showPasswords ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    autoComplete="current-password"
                    required
                    className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">New Password *</label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    autoComplete="new-password"
                    minLength={6}
                    required
                    className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Confirm New Password *</label>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                    minLength={6}
                    required
                    className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-9 mt-2 rounded-md bg-orange-500 hover:bg-orange-600 text-white font-semibold text-xs shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? 'Updating Password...' : 'Save New Password'}
                </button>
              </form>
            </>
          )}
        </div>
      </main>

      <footer className="w-full py-3 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
        NexPOS &middot; Secure Account Management
      </footer>
    </div>
  );
}
