import React, { useState, useEffect } from 'react';
import { loginAdmin, resetPassword } from '../services/api';

export default function LoginSelectionModal({
  isOpen,
  onClose,
  onLoginSuccess,
  initialSelection = null, // 'superadmin' | 'shopadmin' | 'staff'
}) {
  // Step 1: 'select' (3 cards: Super Admin, Shop Admin, Staff Login)
  // Step 2: 'form' (Selected category login form)
  const [step, setStep] = useState('select');
  const [selectedCategory, setSelectedCategory] = useState('shopadmin');
  const [staffRole, setStaffRole] = useState('manager'); // 'manager' | 'cashier' | 'waiter' | 'kitchen' | 'accountant' | 'inventory'

  // Form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // Forgot password state
  const [showResetForm, setShowResetForm] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetMsg, setResetMsg] = useState(null);

  // Sync initial selection if provided
  useEffect(() => {
    if (initialSelection) {
      if (initialSelection === 'superadmin' || initialSelection === 'shopadmin') {
        setSelectedCategory(initialSelection);
        setStep('form');
      } else {
        setSelectedCategory('staff');
        setStaffRole(initialSelection);
        setStep('form');
      }
    } else {
      setStep('select');
    }
    setErrorMessage(null);
    setShowResetForm(false);
  }, [initialSelection, isOpen]);

  // Reset form errors on category or role change
  useEffect(() => {
    setErrorMessage(null);
  }, [selectedCategory, staffRole]);

  if (!isOpen) return null;

  // Handlers for category selection
  const handleSelectCategory = (category) => {
    setSelectedCategory(category);
    setStep('form');
    setErrorMessage(null);

    // Set intelligent defaults for email based on category
    if (category === 'superadmin') {
      setEmail('');
    } else if (category === 'shopadmin') {
      setEmail('');
    } else if (category === 'staff') {
      setEmail('');
    }
  };

  const handleBackToSelect = () => {
    setStep('select');
    setErrorMessage(null);
    setShowResetForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMessage('Please enter both email/username and password.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const data = await loginAdmin({ email, password });
      const userObj = data.user || data.admin;
      const role = data.role || userObj?.role || 'cashier';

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
      setErrorMessage(err.message || 'Password reset request failed.');
    }
  };

  // Quick Demo Prefills helper
  const handlePrefillDemo = (demoType) => {
    if (demoType === 'superadmin') {
      setEmail('superadmin@posplatform.com');
      setPassword('PlatformMaster@2026');
    } else if (demoType === 'shopadmin') {
      setEmail('admin@nexpos.com');
      setPassword('NexPOSAdmin@2026');
    } else if (demoType === 'manager') {
      setEmail('manager@nexpos.com');
      setPassword('Manager@2026');
    } else if (demoType === 'cashier') {
      setEmail('cashier@nexpos.com');
      setPassword('Cashier@2026');
    } else if (demoType === 'waiter') {
      setEmail('waiter@nexpos.com');
      setPassword('Waiter@2026');
    } else if (demoType === 'kitchen') {
      setEmail('kitchen@nexpos.com');
      setPassword('Kitchen@2026');
    } else if (demoType === 'accountant') {
      setEmail('accountant@nexpos.com');
      setPassword('Accountant@2026');
    } else if (demoType === 'inventory') {
      setEmail('inventory@nexpos.com');
      setPassword('Inventory@2026');
    }
  };

  const staffRolesList = [
    { id: 'manager', label: 'Manager', desc: 'Store operations & reports' },
    { id: 'cashier', label: 'Cashier', desc: 'POS billing & counter checkout' },
    { id: 'waiter', label: 'Waiter', desc: 'Table service & floor orders' },
    { id: 'kitchen', label: 'Kitchen', desc: 'KDS orders & prep status' },
    { id: 'accountant', label: 'Accountant', desc: 'Finances, GST & audit' },
    { id: 'inventory', label: 'Inventory', desc: 'Stock replenishment & logs' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-lg bg-white shadow-xl border border-slate-200 my-auto select-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* ======================================================== */}
        {/* STEP 1: ROLE SELECTION POPUP                             */}
        {/* ======================================================== */}
        {step === 'select' ? (
          <div className="p-5 space-y-4">
            {/* Top Toolbar */}
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-base font-bold tracking-tight text-slate-900">
                  Sign In to NexPOS
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select your access category to continue
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="h-7 w-7 rounded-md flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer text-xs"
                title="Close"
              >
                ✕
              </button>
            </div>

            {/* Three Access Level Cards */}
            <div className="space-y-2.5 pt-1">
              {/* 1. Super Admin Card */}
              <button
                type="button"
                onClick={() => handleSelectCategory('superadmin')}
                className="w-full text-left p-3.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 transition-colors group cursor-pointer flex items-center justify-between"
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Super Admin
                    </span>
                    <span className="rounded bg-slate-100 text-slate-600 text-[10px] font-semibold px-2 py-0.5 border border-slate-200">
                      Platform
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-1">
                    Platform-wide management &amp; multi-tenant shops
                  </p>
                </div>
                <span className="text-slate-400 text-xs font-semibold pl-2">
                  &rarr;
                </span>
              </button>

              {/* 2. Shop Admin Card */}
              <button
                type="button"
                onClick={() => handleSelectCategory('shopadmin')}
                className="w-full text-left p-3.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 transition-colors group cursor-pointer flex items-center justify-between"
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Shop Admin
                    </span>
                    <span className="rounded bg-orange-50 text-orange-700 text-[10px] font-semibold px-2 py-0.5 border border-orange-200">
                      Store Owner
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 truncate mt-1">
                    Shop settings, products, staff &amp; sales reports
                  </p>
                </div>
                <span className="text-slate-400 text-xs font-semibold pl-2">
                  &rarr;
                </span>
              </button>

              {/* 3. Staff Login Card */}
              <button
                type="button"
                onClick={() => handleSelectCategory('staff')}
                className="w-full text-left p-3.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 transition-colors group cursor-pointer flex items-center justify-between"
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Staff Login
                    </span>
                    <span className="rounded bg-slate-100 text-slate-600 text-[10px] font-semibold px-2 py-0.5 border border-slate-200">
                      Operations
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 mt-1.5">
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium border border-slate-200">Manager</span>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium border border-slate-200">Cashier</span>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium border border-slate-200">Waiter</span>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium border border-slate-200">Kitchen</span>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium border border-slate-200">Accountant</span>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium border border-slate-200">Inventory</span>
                  </div>
                </div>
                <span className="text-slate-400 text-xs font-semibold pl-2">
                  &rarr;
                </span>
              </button>
            </div>

            {/* Bottom Footer Note */}
            <div className="pt-2 text-center border-t border-slate-100">
              <p className="text-[11px] text-slate-400">
                NexPOS Billing &amp; Enterprise Management
              </p>
            </div>
          </div>
        ) : (
          /* ======================================================== */
          /* STEP 2: LOGIN FORM (One Form Active At A Time)           */
          /* ======================================================== */
          <div>
            {/* Header with Back button */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleBackToSelect}
                  className="h-7 w-7 rounded-md bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 flex items-center justify-center text-xs font-semibold transition-colors cursor-pointer"
                  title="Back to portal selection"
                >
                  &larr;
                </button>
                <div>
                  <h2 className="text-xs font-bold text-slate-900">
                    {selectedCategory === 'superadmin'
                      ? 'Platform Super Admin Sign In'
                      : selectedCategory === 'shopadmin'
                      ? 'Shop Admin Sign In'
                      : 'Staff Member Sign In'}
                  </h2>
                  <p className="text-[10px] text-slate-500">
                    {selectedCategory === 'superadmin'
                      ? 'Master platform credentials'
                      : selectedCategory === 'shopadmin'
                      ? 'Shop administrator access'
                      : 'Operational store credentials'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="h-7 w-7 rounded-md flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer text-xs"
                title="Close dialog"
              >
                ✕
              </button>
            </div>

            {/* Staff Role Selector Bar (Only displayed if Staff Login selected) */}
            {selectedCategory === 'staff' && !showResetForm && (
              <div className="px-5 pt-3 pb-1">
                <label className="text-[11px] font-semibold text-slate-600 mb-1.5 block">
                  Select Staff Role:
                </label>
                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-md border border-slate-200">
                  {staffRolesList.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setStaffRole(r.id);
                        handlePrefillDemo(r.id);
                      }}
                      className={`flex items-center justify-center py-1 px-1.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                        staffRole === r.id
                          ? 'bg-white text-orange-600 font-semibold shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>{r.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Form Body */}
            {showResetForm ? (
              <form className="flex flex-col gap-3.5 p-5" onSubmit={handleResetPassword}>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Enter your registered account email to request a temporary recovery password.
                </p>

                {resetMsg && (
                  <div className="rounded-md border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-800 font-medium">
                    {resetMsg}
                  </div>
                )}
                {errorMessage && (
                  <div className="rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 font-medium">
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
                    placeholder="name@nexpos.com"
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowResetForm(false)}
                    className="text-xs font-medium text-slate-500 hover:underline cursor-pointer"
                  >
                    &larr; Back to Login
                  </button>
                  <button
                    type="submit"
                    className="h-8 px-3 bg-orange-500 text-white rounded-md text-xs font-medium hover:bg-orange-600 cursor-pointer shadow-2xs transition-colors"
                  >
                    Reset Password
                  </button>
                </div>
              </form>
            ) : (
              <form className="flex flex-col gap-3.5 p-5" onSubmit={handleSubmit}>
                {errorMessage && (
                  <div className="rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 font-medium">
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Email / Username */}
                <div className="flex flex-col gap-1">
                  <label htmlFor="login-email" className="text-xs font-medium text-slate-700">
                    {selectedCategory === 'superadmin'
                      ? 'Super Admin Email:'
                      : selectedCategory === 'shopadmin'
                      ? 'Shop Admin Email:'
                      : `${staffRolesList.find((r) => r.id === staffRole)?.label || 'Staff'} Email / Username:`}
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      selectedCategory === 'superadmin'
                        ? 'superadmin@posplatform.com'
                        : selectedCategory === 'shopadmin'
                        ? 'admin@nexpos.com'
                        : `${staffRole}@nexpos.com`
                    }
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  />
                </div>

                {/* Password with Show/Hide toggle */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <label htmlFor="login-password" className="text-xs font-medium text-slate-700">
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
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter account password"
                      className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 pr-8"
                    />
                    <button
                      type="button"
                      className="absolute right-2 top-2 cursor-pointer text-slate-400 hover:text-slate-700"
                      onClick={() => setShowPassword(!showPassword)}
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                        {showPassword ? (
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                        ) : (
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        )}
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Demo Credentials Quick-Fill Chip */}
                <div className="pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (selectedCategory === 'superadmin') handlePrefillDemo('superadmin');
                      else if (selectedCategory === 'shopadmin') handlePrefillDemo('shopadmin');
                      else handlePrefillDemo(staffRole);
                    }}
                    className="text-[11px] font-medium text-slate-500 hover:text-orange-600 transition-colors cursor-pointer"
                  >
                    <span className="underline">Use demo credentials for {selectedCategory === 'superadmin' ? 'Super Admin' : selectedCategory === 'shopadmin' ? 'Shop Admin' : staffRole}</span>
                  </button>
                </div>

                {/* Form Actions */}
                <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-3">
                  <button
                    type="button"
                    onClick={handleBackToSelect}
                    className="cursor-pointer h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors"
                  >
                    &larr; Back
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="cursor-pointer h-8 rounded-md bg-orange-500 hover:bg-orange-600 px-4 text-xs font-medium text-white shadow-2xs transition-colors disabled:opacity-50"
                  >
                    {isSubmitting
                      ? 'Signing In...'
                      : selectedCategory === 'superadmin'
                      ? 'Sign In as Super Admin'
                      : selectedCategory === 'shopadmin'
                      ? 'Sign In as Shop Admin'
                      : `Sign In as ${staffRolesList.find((r) => r.id === staffRole)?.label || 'Staff'}`}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
