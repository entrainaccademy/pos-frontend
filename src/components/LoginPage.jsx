import React, { useState } from 'react';
import { loginAdmin, resetPassword } from '../services/api';

export default function LoginPage({ onLoginSuccess }) {
  // Form Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  // Forgot Password Mode
  const [isResetMode, setIsResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSuccessMsg, setResetSuccessMsg] = useState(null);
  const [resetLoading, setResetLoading] = useState(false);

  // Handle Form Submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg('Please enter your email or username and password.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const data = await loginAdmin({ email: email.trim(), password: password.trim() });
      const userObj = data.user || data.admin;
      let returnedRole = (data.role || userObj?.role || '').toLowerCase();

      // Resolve role if not returned explicitly
      if (!returnedRole) {
        const lowerEmail = email.toLowerCase();
        if (lowerEmail.includes('superadmin')) returnedRole = 'superadmin';
        else if (lowerEmail.includes('admin')) returnedRole = 'admin';
        else if (lowerEmail.includes('manager')) returnedRole = 'manager';
        else if (lowerEmail.includes('waiter')) returnedRole = 'waiter';
        else if (lowerEmail.includes('kitchen')) returnedRole = 'kitchen';
        else if (lowerEmail.includes('accountant')) returnedRole = 'accountant';
        else if (lowerEmail.includes('inventory')) returnedRole = 'inventory';
        else returnedRole = 'cashier';
      } else if (returnedRole === 'shopadmin') {
        returnedRole = 'admin';
      }

      onLoginSuccess(data.token, userObj, returnedRole);
    } catch (err) {
      setErrorMsg(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Password Reset Submission
  const handlePasswordReset = async (e) => {
    e.preventDefault();
    if (!resetEmail) {
      setErrorMsg('Please enter your registered email address.');
      return;
    }

    setResetLoading(true);
    setErrorMsg(null);
    setResetSuccessMsg(null);

    try {
      const res = await resetPassword(resetEmail.trim());
      setResetSuccessMsg(res.message || 'Reset link sent! Please check your email.');
    } catch (err) {
      setErrorMsg(err.message || 'Password reset request failed.');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 flex flex-col justify-between font-sans antialiased text-slate-800 select-none">
      {/* Top Navbar */}
      <header className="w-full bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded bg-orange-500 text-white flex items-center justify-center font-bold text-xs tracking-tight shrink-0 shadow-2xs">
              POS
            </div>
            <div>
              <span className="text-sm font-bold text-slate-900">
                NexPOS
              </span>
              <p className="text-[10px] text-slate-500">
                Point of Sale &amp; Store Management
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Centered Login Card */}
      <main className="flex-1 w-full max-w-sm mx-auto px-4 py-12 flex flex-col justify-center">
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-6 sm:p-7">
          {/* Card Header */}
          <div className="text-center mb-6">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Sign In
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Enter your credentials to access the management portal.
            </p>
          </div>

          {/* Error Message Alert */}
          {errorMsg && (
            <div className="mb-4 p-2.5 rounded-md bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {/* Success Message Alert */}
          {resetSuccessMsg && (
            <div className="mb-4 p-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
              {resetSuccessMsg}
            </div>
          )}

          {/* Login Form */}
          {!isResetMode ? (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Email / Username Field */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email / Username
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.206"
                      />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full h-8 pl-8 pr-3 rounded-md bg-white border border-slate-300 text-slate-900 text-xs font-normal outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-colors placeholder:text-slate-400"
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              {/* Password Field */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsResetMode(true);
                      setResetEmail(email);
                      setErrorMsg(null);
                    }}
                    className="text-[11px] font-medium text-orange-600 hover:text-orange-700 cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    </svg>
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full h-8 pl-8 pr-8 rounded-md bg-white border border-slate-300 text-slate-900 text-xs font-normal outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-colors placeholder:text-slate-400"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"
                        />
                      </svg>
                    ) : (
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                        />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-8 mt-1 rounded-md bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs shadow-2xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    <span>Signing in...</span>
                  </>
                ) : (
                  <span>Sign In</span>
                )}
              </button>
            </form>
          ) : (
            /* Forgot Password Form */
            <form onSubmit={handlePasswordReset} className="space-y-3.5">
              <div className="p-2.5 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-600">
                Enter your registered email address to receive password reset instructions.
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Registered Email Address
                </label>
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-8 px-2.5 rounded-md bg-white border border-slate-300 text-slate-900 text-xs font-normal outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-colors placeholder:text-slate-400"
                  required
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="flex-1 h-8 rounded-md bg-orange-500 hover:bg-orange-600 text-white font-medium text-xs shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
                >
                  {resetLoading ? 'Sending...' : 'Send Reset Link'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsResetMode(false);
                    setErrorMsg(null);
                    setResetSuccessMsg(null);
                  }}
                  className="h-8 px-3 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs transition-colors cursor-pointer"
                >
                  Back
                </button>
              </div>
            </form>
          )}
        </div>
      </main>

      {/* Clean Light Footer */}
      <footer className="w-full py-3 text-center text-xs text-slate-400 font-normal border-t border-slate-200 bg-white">
        POS &amp; Cloud Platform
      </footer>
    </div>
  );
}
