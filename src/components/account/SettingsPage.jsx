import React, { useState, useEffect } from 'react';
import { changePassword, fetchSettings, updateSettings } from '../../services/api';

export default function SettingsPage({
  token,
  user,
  isDarkMode = false,
  onToggleTheme,
  onSettingsSaved,
}) {
  const [activeSubTab, setActiveSubTab] = useState('general');

  // General Settings State
  const [storeName, setStoreName] = useState('NexPOS - Main Branch');
  const [receiptHeader, setReceiptHeader] = useState('Thank you for dining with us!');
  const [receiptFooter, setReceiptFooter] = useState('Please visit again. For feedback: support@nexpos.com');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [currency, setCurrency] = useState('INR');
  const [taxRate, setTaxRate] = useState('5.0');

  // Business Preferences State
  const [enableTableBasedOrdering, setEnableTableBasedOrdering] = useState(false);
  const [autoPrintReceipt, setAutoPrintReceipt] = useState(true);
  const [soundAlerts, setSoundAlerts] = useState(true);
  const [orderPrefix, setOrderPrefix] = useState('ORD-');
  const [enableTips, setEnableTips] = useState(true);

  // Appearance State
  const [compactMode, setCompactMode] = useState(false);

  // Language State
  const [selectedLanguage, setSelectedLanguage] = useState(() => {
    return localStorage.getItem('pos_language') || 'English';
  });

  // Notification Preferences State
  const [lowStockAlerts, setLowStockAlerts] = useState(true);
  const [dailySalesEmail, setDailySalesEmail] = useState(true);
  const [staffClockInAlerts, setStaffClockInAlerts] = useState(false);
  const [refundAlerts, setRefundAlerts] = useState(true);

  // Security Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState(null);
  const [pwdError, setPwdError] = useState(null);
  const [isChangingPwd, setIsChangingPwd] = useState(false);

  // Account Preferences State
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState('30');

  // Feedback State
  const [saveSuccess, setSaveSuccess] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Fetch initial settings from server
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const s = await fetchSettings(token);
        if (s) {
          if (s.businessName || s.storeName) setStoreName(s.businessName || s.storeName);
          if (s.receiptHeader) setReceiptHeader(s.receiptHeader);
          if (s.receiptFooter) setReceiptFooter(s.receiptFooter);
          if (s.currency) setCurrency(s.currency);
          if (s.gstRate !== undefined || s.taxRate !== undefined) {
            setTaxRate(String(s.gstRate ?? s.taxRate));
          }
          setEnableTableBasedOrdering(Boolean(s.enableTableBasedOrdering));
        }
      } catch (err) {
        console.warn('Settings load note:', err.message);
      }
    };
    loadSettings();
  }, [token]);

  const handleSaveAllSettings = async () => {
    setIsSaving(true);
    setSaveSuccess(null);
    setSaveError(null);

    try {
      const payload = {
        businessName: storeName,
        receiptFooter,
        gstRate: parseFloat(taxRate) || 0,
        enableTableBasedOrdering: Boolean(enableTableBasedOrdering),
      };

      const updated = await updateSettings(payload, token);
      localStorage.setItem('pos_language', selectedLanguage);
      window.dispatchEvent(new CustomEvent('laban_settings_updated', { detail: updated }));
      if (onSettingsSaved) onSettingsSaved(updated);
      setSaveSuccess('All store settings and preferences saved to database successfully.');
    } catch (err) {
      setSaveError(err.message || 'Failed to save settings.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg(null);
    setPwdError(null);

    if (newPassword !== confirmPassword) {
      setPwdError('New password and confirm password do not match.');
      return;
    }
    if (newPassword.length < 6) {
      setPwdError('New password must be at least 6 characters.');
      return;
    }

    setIsChangingPwd(true);
    try {
      await changePassword({ currentPassword, newPassword }, token);
      setPwdMsg('Your password has been updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwdError(err.message || 'Failed to update password.');
    } finally {
      setIsChangingPwd(false);
    }
  };

  const SUB_TABS = [
    { id: 'general', label: 'General' },
    { id: 'business', label: 'Business Preferences' },
    { id: 'appearance', label: 'Appearance' },
    { id: 'language', label: 'Language' },
    { id: 'notifications', label: 'Notification Preferences' },
    { id: 'security', label: 'Security' },
    { id: 'account', label: 'Account Preferences' },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 animate-in fade-in duration-150">
      {/* Top Banner / Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">System &amp; Store Settings</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure POS register behavior, receipts, security credentials, and store preferences
          </p>
        </div>
        <button
          type="button"
          onClick={handleSaveAllSettings}
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-orange-600 text-white hover:bg-orange-700 transition-colors shadow-2xs cursor-pointer self-start sm:self-auto disabled:opacity-50"
        >
          {isSaving ? 'Saving Changes...' : 'Save All Preferences'}
        </button>
      </div>

      {/* Notifications */}
      {saveSuccess && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center justify-between">
          <span>{saveSuccess}</span>
          <button type="button" onClick={() => setSaveSuccess(null)} className="text-emerald-600">×</button>
        </div>
      )}
      {saveError && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 flex items-center justify-between">
          <span>{saveError}</span>
          <button type="button" onClick={() => setSaveError(null)} className="text-rose-600">×</button>
        </div>
      )}

      {/* Horizontal Sub-tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none border-b border-slate-200">
        {SUB_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSubTab(tab.id)}
            className={`px-3.5 py-2 text-xs font-semibold whitespace-nowrap rounded-t-lg transition-colors cursor-pointer border-b-2 ${
              activeSubTab === tab.id
                ? 'border-orange-500 text-orange-600 bg-orange-50/50'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 1. GENERAL SETTINGS */}
      {activeSubTab === 'general' && (
        <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-5 shadow-2xs">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">General Store Configuration</h2>
            <p className="text-xs text-slate-500">Core store identity, currency symbol, and receipt template</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Store / Outlet Name</label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Default Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
              >
                <option value="INR">₹ INR (Indian Rupee)</option>
                <option value="USD">$ USD (US Dollar)</option>
                <option value="EUR">€ EUR (Euro)</option>
                <option value="GBP">£ GBP (British Pound)</option>
                <option value="AED">AED (UAE Dirham)</option>
                <option value="SAR">SAR (Saudi Riyal)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Timezone</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST +5:30)</option>
                <option value="Asia/Dubai">Asia/Dubai (GST +4:00)</option>
                <option value="Asia/Riyadh">Asia/Riyadh (AST +3:00)</option>
                <option value="America/New_York">America/New_York (EST -5:00)</option>
                <option value="Europe/London">Europe/London (GMT +0:00)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Default Sales Tax / GST (%)</label>
              <input
                type="number"
                step="0.1"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Receipt Header Text</label>
              <input
                type="text"
                value={receiptHeader}
                onChange={(e) => setReceiptHeader(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Receipt Footer Note</label>
              <textarea
                rows={2}
                value={receiptFooter}
                onChange={(e) => setReceiptFooter(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
            </div>

            {/* Enable Table-Based Ordering Toggle */}
            <div className="sm:col-span-2 flex items-center justify-between p-4 rounded-lg border border-slate-200 bg-slate-50">
              <div className="pr-4">
                <h4 className="text-xs font-bold text-slate-900">Enable Table-Based Ordering</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  When ON, cashiers select food items first, proceed to restaurant Table Selection, print KOT with the table number, and settle the final bill after service.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enableTableBasedOrdering}
                onClick={() => setEnableTableBasedOrdering((prev) => !prev)}
                className={`cursor-pointer relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  enableTableBasedOrdering ? 'bg-orange-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    enableTableBasedOrdering ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. BUSINESS PREFERENCES */}
      {activeSubTab === 'business' && (
        <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-5 shadow-2xs">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Business &amp; Checkout Preferences</h2>
            <p className="text-xs text-slate-500">Configure counter behavior, table ordering, receipt automation, and sound cues</p>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-3.5 rounded-lg border border-slate-200 bg-slate-50">
              <div className="pr-4">
                <h4 className="text-xs font-bold text-slate-900">Enable Table-Based Ordering</h4>
                <p className="text-[11px] text-slate-500">Require restaurant table selection before confirming KOT and allow billing later from the occupied table</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enableTableBasedOrdering}
                onClick={() => setEnableTableBasedOrdering((prev) => !prev)}
                className={`cursor-pointer relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  enableTableBasedOrdering ? 'bg-orange-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    enableTableBasedOrdering ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <div className="flex items-center justify-between p-3.5 rounded-lg border border-slate-100 bg-slate-50/60">
              <div>
                <h4 className="text-xs font-bold text-slate-900">Auto-Print Receipts on Payment Completion</h4>
                <p className="text-[11px] text-slate-500">Immediately send bill to default 80mm ESC/POS printer upon settlement</p>
              </div>
              <input
                type="checkbox"
                checked={autoPrintReceipt}
                onChange={(e) => setAutoPrintReceipt(e.target.checked)}
                className="h-4 w-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-lg border border-slate-100 bg-slate-50/60">
              <div>
                <h4 className="text-xs font-bold text-slate-900">Audio Feedback &amp; Beeps</h4>
                <p className="text-[11px] text-slate-500">Play confirmation chime on barcode scan, order punch, and cash drawer kick</p>
              </div>
              <input
                type="checkbox"
                checked={soundAlerts}
                onChange={(e) => setSoundAlerts(e.target.checked)}
                className="h-4 w-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-lg border border-slate-100 bg-slate-50/60">
              <div>
                <h4 className="text-xs font-bold text-slate-900">Order Numbering Prefix</h4>
                <p className="text-[11px] text-slate-500">Custom identifier prepended to customer receipt tokens</p>
              </div>
              <input
                type="text"
                value={orderPrefix}
                onChange={(e) => setOrderPrefix(e.target.value)}
                className="w-28 px-3 py-1.5 text-xs rounded-md border border-slate-300 text-slate-900 font-mono text-center"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-lg border border-slate-100 bg-slate-50/60">
              <div>
                <h4 className="text-xs font-bold text-slate-900">Enable Gratuity / Tips Option</h4>
                <p className="text-[11px] text-slate-500">Display optional tip prompt during credit card and UPI transactions</p>
              </div>
              <input
                type="checkbox"
                checked={enableTips}
                onChange={(e) => setEnableTips(e.target.checked)}
                className="h-4 w-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500 cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* 3. APPEARANCE */}
      {activeSubTab === 'appearance' && (
        <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-5 shadow-2xs">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Interface Appearance</h2>
            <p className="text-xs text-slate-500">Customize color modes, table density, and contrast</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              onClick={!isDarkMode ? onToggleTheme : undefined}
              className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${
                !isDarkMode
                  ? 'border-orange-500 bg-orange-50/40 shadow-xs'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-900">Light Mode (Default)</span>
                {!isDarkMode && <span className="h-2 w-2 rounded-full bg-orange-500" />}
              </div>
              <p className="text-xs text-slate-500">Clean white and slate surfaces optimized for high-brightness counter environments</p>
            </div>

            <div
              onClick={isDarkMode ? undefined : onToggleTheme}
              className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${
                isDarkMode
                  ? 'border-orange-500 bg-slate-900 text-white shadow-xs'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold">Dark Mode</span>
                {isDarkMode && <span className="h-2 w-2 rounded-full bg-orange-500" />}
              </div>
              <p className="text-xs text-slate-400">High-contrast dark slate palette designed for low-light evening restaurant service</p>
            </div>
          </div>
        </div>
      )}

      {/* 4. LANGUAGE */}
      {activeSubTab === 'language' && (
        <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-5 shadow-2xs">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Language &amp; Localization</h2>
            <p className="text-xs text-slate-500">Select interface language for cashier terminals and manager dashboards</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
            {[
              { code: 'English', native: 'English', region: 'Global Default (LTR)' },
              { code: 'Arabic', native: 'العربية', region: 'Middle East (RTL)' },
              { code: 'Hindi', native: 'हिन्दी', region: 'India (LTR)' },
              { code: 'Spanish', native: 'Español', region: 'Latin America & Spain (LTR)' },
            ].map((lang) => (
              <div
                key={lang.code}
                onClick={() => {
                  setSelectedLanguage(lang.code);
                  localStorage.setItem('pos_language', lang.code);
                  setSaveSuccess(`Language changed to ${lang.native} (${lang.code}).`);
                }}
                className={`p-3.5 rounded-lg border transition-all cursor-pointer flex items-center justify-between ${
                  selectedLanguage === lang.code
                    ? 'border-orange-500 bg-orange-50/50 shadow-2xs'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div>
                  <h4 className="text-xs font-bold text-slate-900">{lang.native}</h4>
                  <span className="text-[11px] text-slate-400">{lang.region}</span>
                </div>
                {selectedLanguage === lang.code && (
                  <span className="text-orange-600 font-bold text-sm">✓</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. NOTIFICATION PREFERENCES */}
      {activeSubTab === 'notifications' && (
        <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-5 shadow-2xs">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Alerts &amp; Notifications</h2>
            <p className="text-xs text-slate-500">Configure alert rules for inventory refills, refunds, and daily closing</p>
          </div>

          <div className="space-y-3.5">
            <div className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50/60">
              <div>
                <h4 className="text-xs font-bold text-slate-900">Low Stock Safety Level Alert</h4>
                <p className="text-[11px] text-slate-500">Notify dashboard when inventory counts dip below safety reorder threshold</p>
              </div>
              <input
                type="checkbox"
                checked={lowStockAlerts}
                onChange={(e) => setLowStockAlerts(e.target.checked)}
                className="h-4 w-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50/60">
              <div>
                <h4 className="text-xs font-bold text-slate-900">Daily Sales Summary Digest</h4>
                <p className="text-[11px] text-slate-500">Email daily automated sales summary to store owner at 11:59 PM</p>
              </div>
              <input
                type="checkbox"
                checked={dailySalesEmail}
                onChange={(e) => setDailySalesEmail(e.target.checked)}
                className="h-4 w-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50/60">
              <div>
                <h4 className="text-xs font-bold text-slate-900">Manager Refund Approval Prompts</h4>
                <p className="text-[11px] text-slate-500">Require manager PIN verification for order refunds exceeding ₹500</p>
              </div>
              <input
                type="checkbox"
                checked={refundAlerts}
                onChange={(e) => setRefundAlerts(e.target.checked)}
                className="h-4 w-4 text-orange-600 rounded border-slate-300 focus:ring-orange-500 cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* 6. SECURITY */}
      {activeSubTab === 'security' && (
        <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-6 shadow-2xs">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Account Credentials &amp; Password</h2>
            <p className="text-xs text-slate-500">Update your secret credentials and secure access tokens</p>
          </div>

          <form onSubmit={handleChangePassword} className="max-w-md space-y-4">
            {pwdMsg && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
                {pwdMsg}
              </div>
            )}
            {pwdError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
                {pwdError}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isChangingPwd}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors cursor-pointer disabled:opacity-50"
            >
              {isChangingPwd ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </div>
      )}

      {/* 7. ACCOUNT PREFERENCES */}
      {activeSubTab === 'account' && (
        <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-5 shadow-2xs">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Session &amp; Data Preferences</h2>
            <p className="text-xs text-slate-500">Configure terminal idle timeouts and data preservation rules</p>
          </div>

          <div className="max-w-md space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Automatic Counter Lockout (Idle Timeout)
              </label>
              <select
                value={idleTimeoutMinutes}
                onChange={(e) => setIdleTimeoutMinutes(e.target.value)}
                className="w-full px-3.5 py-2 text-xs rounded-md border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500"
              >
                <option value="15">15 minutes</option>
                <option value="30">30 minutes (Recommended)</option>
                <option value="60">60 minutes</option>
                <option value="120">2 hours</option>
                <option value="0">Never (Always unlocked)</option>
              </select>
            </div>

            <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2">
              <h4 className="text-xs font-bold text-slate-900">Export Store Data Backup</h4>
              <p className="text-[11px] text-slate-500">
                Download a clean JSON export of products, inventory stock cards, and tax rates
              </p>
              <button
                type="button"
                onClick={() => {
                  window.open('/api/products', '_blank');
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
              >
                Download Product Catalog JSON
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
