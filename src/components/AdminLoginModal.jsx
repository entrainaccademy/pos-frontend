import React, { useState, useEffect } from 'react';
import { loginAdmin, resetPassword } from '../services/api';

export default function AdminLoginModal({
  isOpen,
  onClose,
  onLoginSuccess,
  initialRole = 'manager',
}) {
  const [selectedRole, setSelectedRole] = useState(initialRole); // 'cashier' | 'manager' | 'admin'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // Sync selectedRole with initialRole whenever modal opens or initialRole changes
  useEffect(() => {
    if (initialRole) {
      setSelectedRole(initialRole);
    }
    setErrorMessage(null);
  }, [initialRole, isOpen]);

  // Forgot password flow
  const [showResetForm, setShowResetForm] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetMsg, setResetMsg] = useState(null);

  if (!isOpen) return null;

  const handleRoleSelect = (role) => {
    setSelectedRole(role);
    setErrorMessage(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const data = await loginAdmin({ email, password });
      const role = data.role || (email.toLowerCase().includes('admin') ? 'admin' : 'manager');
      const userObj = data.user || data.admin;
      onLoginSuccess(data.token, userObj, role);
      setPassword('');
      onClose();
    } catch (err) {
      setErrorMessage(err.message || 'Login failed. Please verify credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetEmail) return;
    try {
      const res = await resetPassword(resetEmail);
      setResetMsg(res.message);
    } catch (err) {
      setErrorMessage(err.message || 'Password reset failed');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-lg bg-white shadow-xl my-auto border border-slate-200"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Toolbar */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {selectedRole === 'superadmin'
                ? 'Platform Super Admin Sign In'
                : selectedRole === 'admin'
                ? 'Shop Admin Sign In'
                : selectedRole === 'manager'
                ? 'Store Manager Sign In'
                : 'Cashier Counter Sign In'}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {selectedRole === 'superadmin' ? 'Multi-Tenant Master Control' : 'NexPOS System Access'}
            </p>
          </div>
          <button
            type="button"
            className="cursor-pointer text-xs text-slate-400 hover:text-slate-700 p-1"
            onClick={onClose}
            title="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* Role Selector Tabs */}
        {!showResetForm && (
          <div className="p-5 pb-0">
            <div className="grid grid-cols-4 rounded-md bg-slate-100 p-0.5 gap-1 border border-slate-200">
              <button
                type="button"
                onClick={() => handleRoleSelect('superadmin')}
                className={`flex items-center justify-center py-1.5 text-xs font-medium transition-colors cursor-pointer rounded ${
                  selectedRole === 'superadmin'
                    ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Platform
              </button>
              <button
                type="button"
                onClick={() => handleRoleSelect('admin')}
                className={`flex items-center justify-center py-1.5 text-xs font-medium transition-colors cursor-pointer rounded ${
                  selectedRole === 'admin'
                    ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => handleRoleSelect('manager')}
                className={`flex items-center justify-center py-1.5 text-xs font-medium transition-colors cursor-pointer rounded ${
                  selectedRole === 'manager'
                    ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Manager
              </button>
              <button
                type="button"
                onClick={() => handleRoleSelect('cashier')}
                className={`flex items-center justify-center py-1.5 text-xs font-medium transition-colors cursor-pointer rounded ${
                  selectedRole === 'cashier'
                    ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cashier
              </button>
            </div>
          </div>
        )}

        {/* Form Body */}
        {showResetForm ? (
          <form className="flex flex-col gap-3.5 p-5" onSubmit={handleResetPassword}>
            <p className="text-xs text-slate-500">
              Enter your registered manager or admin email to receive a temporary recovery password.
            </p>

            {resetMsg && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800 font-medium">
                {resetMsg}
              </div>
            )}
            {errorMessage && (
              <div className="rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-800 font-medium">
                {errorMessage}
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label className="text-xs font-medium text-slate-700">Account Email:</label>
              <input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="manager@nexpos.com"
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowResetForm(false)}
                className="text-xs font-medium text-slate-600 hover:underline cursor-pointer"
              >
                ← Back to Login
              </button>
              <button
                type="submit"
                className="h-8 px-3 bg-orange-500 text-white rounded-md text-xs font-medium hover:bg-orange-600 shadow-2xs transition-colors cursor-pointer"
              >
                Reset Password
              </button>
            </div>
          </form>
        ) : (
          <form className="flex flex-col gap-3.5 p-5" onSubmit={handleSubmit}>
            <p className="text-xs leading-relaxed text-slate-500">
              {selectedRole === 'superadmin'
                ? 'Sign in to access platform-wide controls, manage multi-tenant shops, provision shop admins, and view consolidated sales.'
                : selectedRole === 'manager'
                ? 'Sign in to access store operations, daily shift reconciliation, staff attendance, expenses, and sales reports.'
                : selectedRole === 'admin'
                ? 'Sign in to access shop configuration, staff accounts, billing credentials, and store security.'
                : 'Sign in to access counter POS billing, payment checkout, and shift registry.'}
            </p>

            {errorMessage && (
              <div className="rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-800 font-medium">
                {errorMessage}
              </div>
            )}

            {/* Email */}
            <div className="flex flex-col gap-1">
              <label htmlFor="auth-email" className="text-xs font-medium text-slate-700">
                {selectedRole === 'superadmin'
                  ? 'Super Admin Email:'
                  : selectedRole === 'admin'
                  ? 'Shop Admin Email:'
                  : selectedRole === 'manager'
                  ? 'Manager Email:'
                  : 'Cashier Account Email:'}
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  selectedRole === 'superadmin'
                    ? 'superadmin@posplatform.com'
                    : selectedRole === 'admin'
                    ? 'admin@nexpos.com'
                    : selectedRole === 'manager'
                    ? 'manager@nexpos.com'
                    : 'cashier@nexpos.com'
                }
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-password" className="text-xs font-medium text-slate-700">
                  Password:
                </label>
                <button
                  type="button"
                  onClick={() => setShowResetForm(true)}
                  className="text-[11px] font-medium text-orange-600 hover:underline cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 pr-8 text-xs text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
                <button
                  type="button"
                  className="absolute right-2 top-2 cursor-pointer text-slate-400 hover:text-slate-600"
                  onClick={() => setShowPassword(!showPassword)}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    {showPassword ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    )}
                  </svg>
                </button>
              </div>
            </div>

            {/* Form Actions */}
            <div className="mt-2 flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                className="cursor-pointer h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="cursor-pointer h-8 rounded-md bg-orange-500 px-3.5 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-orange-600 disabled:opacity-60"
              >
                {isSubmitting
                  ? 'Signing In...'
                  : selectedRole === 'superadmin'
                  ? 'Sign In to Super Admin'
                  : selectedRole === 'admin'
                  ? 'Sign In as Shop Admin'
                  : selectedRole === 'manager'
                  ? 'Sign In to Manager Portal'
                  : 'Sign In to Cashier POS'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
