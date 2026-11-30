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
    { id: 'manager', label: 'Manager', icon: '👨‍💼', desc: 'Store operations & reports' },
    { id: 'cashier', label: 'Cashier', icon: '🛒', desc: 'POS billing & counter checkout' },
    { id: 'waiter', label: 'Waiter', icon: '🍽️', desc: 'Table service & floor orders' },
    { id: 'kitchen', label: 'Kitchen', icon: '🍳', desc: 'KDS orders & prep status' },
    { id: 'accountant', label: 'Accountant', icon: '📊', desc: 'Finances, GST & audit' },
    { id: 'inventory', label: 'Inventory', icon: '📦', desc: 'Stock replenishment & logs' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs transition-opacity duration-200 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-100 my-auto transform transition-all duration-200 select-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* ======================================================== */}
        {/* STEP 1: MODERN ROLE SELECTION POPUP                      */}
        {/* ======================================================== */}
        {step === 'select' ? (
          <div className="p-6 sm:p-7 space-y-6">
            {/* Top Toolbar */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-md shadow-orange-500/20 text-lg font-bold">
                  NP
                </div>
                <div>
                  <h2 className="text-lg font-black tracking-tight text-slate-900">
                    Sign In to Portal
                  </h2>
                  <p className="text-xs font-medium text-slate-500">
                    Select your access category to continue
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="h-8 w-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                title="Close"
              >
                ✕
              </button>
            </div>

            {/* Three Access Level Cards */}
            <div className="space-y-3 pt-1">
              {/* 1. Super Admin Card */}
              <button
                type="button"
                onClick={() => handleSelectCategory('superadmin')}
                className="w-full text-left p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50 hover:bg-purple-50/50 hover:border-purple-300 transition-all duration-150 group cursor-pointer flex items-center justify-between"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-11 w-11 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center text-xl shrink-0 group-hover:scale-105 transition-transform">
                    👑
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900 group-hover:text-purple-900">
                        Super Admin
                      </span>
                      <span className="rounded-full bg-purple-100 text-purple-700 text-[10px] font-bold px-2 py-0.5">
                        Platform
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                      Platform-wide management &amp; multi-tenant shops
                    </p>
                  </div>
                </div>
                <span className="text-slate-400 group-hover:text-purple-600 group-hover:translate-x-0.5 transition-all text-base pl-2">
                  →
                </span>
              </button>

              {/* 2. Shop Admin Card */}
              <button
                type="button"
                onClick={() => handleSelectCategory('shopadmin')}
                className="w-full text-left p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50 hover:bg-orange-50/50 hover:border-orange-300 transition-all duration-150 group cursor-pointer flex items-center justify-between"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-11 w-11 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center text-xl shrink-0 group-hover:scale-105 transition-transform">
                    🔑
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900 group-hover:text-orange-900">
                        Shop Admin
                      </span>
                      <span className="rounded-full bg-orange-100 text-orange-700 text-[10px] font-bold px-2 py-0.5">
                        Store Owner
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                      Shop settings, products, staff &amp; sales reports
                    </p>
                  </div>
                </div>
                <span className="text-slate-400 group-hover:text-orange-600 group-hover:translate-x-0.5 transition-all text-base pl-2">
                  →
                </span>
              </button>

              {/* 3. Staff Login Card */}
              <button
                type="button"
                onClick={() => handleSelectCategory('staff')}
                className="w-full text-left p-4 rounded-2xl border border-slate-200/90 bg-slate-50/50 hover:bg-blue-50/50 hover:border-blue-300 transition-all duration-150 group cursor-pointer flex items-center justify-between"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-11 w-11 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center text-xl shrink-0 group-hover:scale-105 transition-transform">
                    👥
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-extrabold text-slate-900 group-hover:text-blue-900">
                        Staff Login
                      </span>
                      <span className="rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold px-2 py-0.5">
                        Operations
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 mt-1">
                      <span className="text-[10px] bg-slate-200/80 text-slate-700 px-1.5 py-0.5 rounded-md font-semibold">Manager</span>
                      <span className="text-[10px] bg-slate-200/80 text-slate-700 px-1.5 py-0.5 rounded-md font-semibold">Cashier</span>
                      <span className="text-[10px] bg-slate-200/80 text-slate-700 px-1.5 py-0.5 rounded-md font-semibold">Waiter</span>
                      <span className="text-[10px] bg-slate-200/80 text-slate-700 px-1.5 py-0.5 rounded-md font-semibold">Kitchen</span>
                      <span className="text-[10px] bg-slate-200/80 text-slate-700 px-1.5 py-0.5 rounded-md font-semibold">Accountant</span>
                      <span className="text-[10px] bg-slate-200/80 text-slate-700 px-1.5 py-0.5 rounded-md font-semibold">Inventory</span>
                    </div>
                  </div>
                </div>
                <span className="text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all text-base pl-2">
                  →
                </span>
              </button>
            </div>

            {/* Bottom Footer Note */}
            <div className="pt-2 text-center border-t border-slate-100">
              <p className="text-[11px] text-slate-400">
                NexPOS Billing &amp; Multi-Tenant Platform
              </p>
            </div>
          </div>
        ) : (
          /* ======================================================== */
          /* STEP 2: LOGIN FORM (One Form Active At A Time)           */
          /* ======================================================== */
          <div>
            {/* Header with Back button */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleBackToSelect}
                  className="h-8 w-8 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center text-xs font-bold transition-all cursor-pointer"
                  title="Back to portal selection"
                >
                  ←
                </button>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                    <span>
                      {selectedCategory === 'superadmin'
                        ? '👑 Platform Super Admin'
                        : selectedCategory === 'shopadmin'
                        ? '🔑 Shop Admin Sign In'
                        : '👥 Staff Member Sign In'}
                    </span>
                  </h2>
                  <p className="text-[11px] font-medium text-slate-400">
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
                className="h-8 w-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
                title="Close dialog"
              >
                ✕
              </button>
            </div>

            {/* Staff Role Selector Bar (Only displayed if Staff Login selected) */}
            {selectedCategory === 'staff' && !showResetForm && (
              <div className="px-6 pt-4 pb-1">
                <label className="text-[11px] font-bold text-slate-500 mb-1.5 block">
                  Select Staff Role:
                </label>
                <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-2xl">
                  {staffRolesList.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setStaffRole(r.id);
                        handlePrefillDemo(r.id);
                      }}
                      className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                        staffRole === r.id
                          ? 'bg-white text-orange-600 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <span>{r.icon}</span>
                      <span>{r.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Form Body */}
            {showResetForm ? (
              <form className="flex flex-col gap-4 p-6" onSubmit={handleResetPassword}>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Enter your registered account email to request a temporary recovery password.
                </p>

                {resetMsg && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 font-bold">
                    ✓ {resetMsg}
                  </div>
                )}
                {errorMessage && (
                  <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 font-medium">
                    ⚠️ {errorMessage}
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-slate-700">Account Email:</label>
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="name@nexpos.com"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-orange-500 focus:bg-white"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setShowResetForm(false)}
                    className="text-xs font-bold text-slate-500 hover:underline cursor-pointer"
                  >
                    ← Back to Login
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-orange-500 text-white rounded-xl text-xs font-bold hover:bg-orange-600 cursor-pointer shadow-xs"
                  >
                    Reset Password
                  </button>
                </div>
              </form>
            ) : (
              <form className="flex flex-col gap-4 p-6" onSubmit={handleSubmit}>
                {errorMessage && (
                  <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 font-medium animate-fade-in">
                    <span>⚠️ {errorMessage}</span>
                  </div>
                )}

                {/* Email / Username */}
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="login-email" className="text-xs font-bold text-slate-700">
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
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-orange-500 focus:bg-white"
                  />
                </div>

                {/* Password with Show/Hide toggle */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="login-password" className="text-xs font-bold text-slate-700">
                      Password:
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowResetForm(true)}
                      className="text-[11px] font-bold text-orange-600 hover:underline cursor-pointer"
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
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 outline-none focus:border-orange-500 focus:bg-white pr-10"
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-2.5 cursor-pointer text-xs text-slate-400 hover:text-slate-700"
                      onClick={() => setShowPassword(!showPassword)}
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? '👁️' : '🔒'}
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
                    className="text-[11px] font-medium text-slate-500 hover:text-orange-600 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>⚡</span>
                    <span className="underline">Use demo credentials for {selectedCategory === 'superadmin' ? 'Super Admin' : selectedCategory === 'shopadmin' ? 'Shop Admin' : staffRole}</span>
                  </button>
                </div>

                {/* Form Actions */}
                <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={handleBackToSelect}
                    className="cursor-pointer rounded-2xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all"
                  >
                    ← Back
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="cursor-pointer rounded-2xl bg-orange-500 hover:bg-orange-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-orange-500/20 transition-all active:scale-95 disabled:opacity-50"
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
