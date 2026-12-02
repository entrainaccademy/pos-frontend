import React, { useState } from 'react';
import { changePassword } from '../../services/api';

export default function ManagerSettings({ token, managerUser, settings = {} }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState(null);
  const [pwdError, setPwdError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

    setIsSubmitting(true);
    try {
      await changePassword({ currentPassword, newPassword }, token);
      setPwdMsg('Password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwdError(err.message || 'Failed to update password');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 text-slate-800">
      <div>
        <h2 className="text-lg font-bold text-slate-900 tracking-tight">
          Manager Profile &amp; Store Configuration
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          View assigned branch details, update credentials, and inspect store billing parameters.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Profile Card */}
        <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Manager Profile
          </h3>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500 font-medium">Name:</span>
              <span className="font-semibold text-slate-800">{managerUser?.name || 'Store Operations Manager'}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500 font-medium">Email:</span>
              <span className="font-semibold text-slate-800">{managerUser?.email || 'manager@nexpos.com'}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500 font-medium">Assigned Branch:</span>
              <span className="font-semibold text-orange-600">{managerUser?.branch || 'Main Branch - Indiranagar'}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100">
              <span className="text-slate-500 font-medium">Role:</span>
              <span className="font-semibold text-slate-800 uppercase text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                {managerUser?.role || 'manager'}
              </span>
            </div>
          </div>
        </div>

        {/* Change Password Form */}
        <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900 mb-3">
            Change Manager Password
          </h3>

          <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
            {pwdMsg && (
              <div className="p-2 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">
                {pwdMsg}
              </div>
            )}
            {pwdError && (
              <div className="p-2 rounded-md bg-red-50 border border-red-200 text-red-800 font-medium">
                {pwdError}
              </div>
            )}

            <div>
              <label className="font-medium text-slate-700 block mb-1">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full h-8 bg-white border border-slate-300 rounded-md px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-medium"
              />
            </div>

            <div>
              <label className="font-medium text-slate-700 block mb-1">New Password</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-8 bg-white border border-slate-300 rounded-md px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-medium"
              />
            </div>

            <div>
              <label className="font-medium text-slate-700 block mb-1">Confirm New Password</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-8 bg-white border border-slate-300 rounded-md px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-medium"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 w-full h-8 rounded-md bg-orange-500 text-white font-medium hover:bg-orange-600 shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>
      </div>

      {/* Read-Only Store & Billing Configuration for Manager */}
      <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Store &amp; Billing Parameters (View Only)</h3>
            <p className="text-xs text-slate-500">
              Tax, GSTIN, and business billing identity configured by System Owner
            </p>
          </div>
          <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
            Locked by Super Admin
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-50 p-2.5 rounded-md border border-slate-200">
            <span className="text-[10px] font-semibold text-slate-500 uppercase">Billing Name</span>
            <p className="font-semibold text-slate-900 mt-0.5">{settings.businessName || 'NexPOS'}</p>
          </div>
          <div className="bg-slate-50 p-2.5 rounded-md border border-slate-200">
            <span className="text-[10px] font-semibold text-slate-500 uppercase">GSTIN</span>
            <p className="font-semibold text-slate-900 mt-0.5 font-mono">{settings.gstin || '29ABCDE1234F1Z5'}</p>
          </div>
          <div className="bg-slate-50 p-2.5 rounded-md border border-slate-200">
            <span className="text-[10px] font-semibold text-slate-500 uppercase">GST Rate</span>
            <p className="font-semibold text-slate-900 mt-0.5">{settings.gstRate || 5}% ({settings.taxPricingType || 'exclusive'})</p>
          </div>
          <div className="bg-slate-50 p-2.5 rounded-md border border-slate-200">
            <span className="text-[10px] font-semibold text-slate-500 uppercase">Receipt Size</span>
            <p className="font-semibold text-slate-900 mt-0.5">{settings.paperSize || '88mm'} Thermal</p>
          </div>
        </div>
      </div>
    </div>
  );
}
