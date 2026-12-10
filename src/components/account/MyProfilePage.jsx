import React, { useState, useEffect, useRef } from 'react';
import { decodeSessionRefs } from '../../services/authSessions.js';
import {
  fetchUserProfile,
  updateUserProfile,
  fetchUserSessions,
  terminateUserSession,
  logoutOtherSessions,
  logoutAllSessions,
  changePassword,
} from '../../services/api';

export default function MyProfilePage({ token, currentUser, onUpdateUser, onLogout, onSessionsRevoked }) {
  const [profileData, setProfileData] = useState(null);
  const [organization, setOrganization] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Form Editing State
  const [isEditing, setIsEditing] = useState(false);
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formAvatar, setFormAvatar] = useState('');
  const [avatarError, setAvatarError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showProfilePasswords, setShowProfilePasswords] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState(null);
  const [passwordSuccess, setPasswordSuccess] = useState(null);

  // Confirmation Modals State
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    type: null, // 'terminate_single' | 'logout_others' | 'logout_all'
    targetSessionId: null,
    targetDeviceName: '',
  });

  const fileInputRef = useRef(null);

  // Load profile & active sessions
  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchUserProfile(token);
      if (res && res.user) {
        setProfileData(res.user);
        setOrganization(res.organization || null);
        setFormName(res.user.name || '');
        setFormEmail(res.user.email || '');
        setFormAvatar(res.user.avatar || '');
        setSessions(res.sessions || []);
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
      setError(err.message || 'Unable to load profile data.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  // Handle Avatar File Selection (Validation: <= 64KB, ~256x256)
  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAvatarError(null);

    // Max file size: 64 KB (65,536 bytes)
    const MAX_SIZE_BYTES = 64 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      setAvatarError(
        `File size (${(file.size / 1024).toFixed(1)} KB) exceeds the maximum allowed limit of 64 KB. Please select a smaller photo.`
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      const base64String = loadEvent.target?.result;
      setFormAvatar(base64String);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = () => {
    setFormAvatar('');
    setAvatarError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Save Profile Form
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!formName.trim()) {
      setError('Full name cannot be empty.');
      return;
    }
    if (!formEmail.trim() || !formEmail.includes('@')) {
      setError('Please provide a valid email address.');
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const payload = {
        name: formName.trim(),
        email: formEmail.trim().toLowerCase(),
        avatar: formAvatar,
      };

      const res = await updateUserProfile(payload, token);
      if (res.success) {
        setProfileData((prev) => ({
          ...prev,
          name: payload.name,
          email: payload.email,
          avatar: payload.avatar,
        }));
        setIsEditing(false);
        setSuccessMsg('Profile details updated successfully.');
        if (onUpdateUser) {
          onUpdateUser({
            ...currentUser,
            name: payload.name,
            email: payload.email,
            avatar: payload.avatar,
          });
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setIsSaving(false);
    }
  };

  // Change Own Password (all authenticated roles)
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword || !newPassword) {
      setPasswordError('Please enter your current password and a new password.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await changePassword({ currentPassword, newPassword }, token);
      setPasswordSuccess(res.message || 'Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setShowProfilePasswords(false);
    } catch (err) {
      setPasswordError(err.message || 'Failed to update password.');
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setFormName(profileData?.name || '');
    setFormEmail(profileData?.email || '');
    setFormAvatar(profileData?.avatar || '');
    setAvatarError(null);
    setError(null);
  };

  // Session Actions
  const handleConfirmAction = async () => {
    const { type, targetSessionId } = confirmModal;
    // The acting user and session are captured NOW, before the request: a delayed answer can then only ever affect them
    const refs = decodeSessionRefs(token);
    const actor = refs?.id ? { userId: refs.id, sessionId: refs.sessionId } : null;
    setConfirmModal({ isOpen: false, type: null, targetSessionId: null, targetDeviceName: '' });

    try {
      if (type === 'terminate_single' && targetSessionId) {
        await terminateUserSession(targetSessionId, token);
        setSessions((prev) => prev.filter((s) => s.sessionId !== targetSessionId));
        if (onSessionsRevoked) onSessionsRevoked({ scope: 'session', sessionId: targetSessionId, actor });
        setSuccessMsg('Session terminated successfully.');
      } else if (type === 'logout_others') {
        await logoutOtherSessions(token);
        setSessions((prev) => prev.filter((s) => s.isCurrent));
        if (onSessionsRevoked) onSessionsRevoked({ scope: 'others', actor });
        setSuccessMsg('Successfully logged out of all other devices.');
      } else if (type === 'logout_all') {
        await logoutAllSessions(token);
        // The server already ended every session of this user: clear their browser references without a second logout call
        if (onSessionsRevoked) onSessionsRevoked({ scope: 'all', actor });
        else if (onLogout) onLogout();
      }
    } catch (err) {
      setError(err.message || 'Action failed.');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <svg className="w-5 h-5 animate-spin text-orange-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
          <span>Loading profile information...</span>
        </div>
      </div>
    );
  }

  const initials = (profileData?.name || 'AD')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 animate-in fade-in duration-150">
      {/* Top Banner / Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">My Profile &amp; Account</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage your personal credentials, organizational assignment, and active devices
          </p>
        </div>
        {!isEditing && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-orange-600 text-white hover:bg-orange-700 transition-colors shadow-2xs cursor-pointer self-start sm:self-auto"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
            <span>Edit Profile</span>
          </button>
        )}
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center justify-between">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-800">
            ×
          </button>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-rose-600 hover:text-rose-800">
            ×
          </button>
        </div>
      )}

      {/* SECTION A: PROFILE DETAILS */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-orange-500" />
            <h2 className="text-sm font-bold text-slate-900">Personal Information</h2>
          </div>
          <span className="text-xs text-slate-500">Avatar requirement: max 64 KB (256×256 px)</span>
        </div>

        <form onSubmit={handleSaveProfile} className="p-6 space-y-6">
          {/* Avatar Upload Block */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="relative shrink-0">
              {formAvatar ? (
                <img
                  src={formAvatar}
                  alt={formName}
                  className="h-20 w-20 rounded-full object-cover border-2 border-orange-500 shadow-xs"
                />
              ) : (
                <div className="h-20 w-20 rounded-full bg-linear-to-tr from-orange-500 to-amber-500 text-white font-black text-xl flex items-center justify-center shadow-xs">
                  {initials}
                </div>
              )}
            </div>

            <div className="space-y-1.5 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/png, image/jpeg, image/webp"
                  onChange={handleAvatarChange}
                  disabled={!isEditing}
                  className="hidden"
                  id="avatar-upload-input"
                />
                <label
                  htmlFor="avatar-upload-input"
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                    isEditing
                      ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:border-slate-400'
                      : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  Upload New Avatar
                </label>
                {formAvatar && isEditing && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    className="px-3 py-1.5 text-xs font-medium text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                  >
                    Remove Photo
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Recommended 256×256 px image. Supported formats: JPG, PNG, WEBP. Strictly under 64 KB.
              </p>
              {avatarError && (
                <p className="text-xs font-semibold text-rose-600 animate-in fade-in">{avatarError}</p>
              )}
            </div>
          </div>

          {/* Name & Email Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                disabled={!isEditing}
                placeholder="Enter full name"
                className={`w-full px-3.5 py-2 text-xs rounded-md border transition-colors ${
                  isEditing
                    ? 'bg-white border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500'
                    : 'bg-slate-50 border-slate-200 text-slate-600 cursor-not-allowed'
                }`}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                disabled={!isEditing}
                placeholder="user@posplatform.com"
                className={`w-full px-3.5 py-2 text-xs rounded-md border transition-colors ${
                  isEditing
                    ? 'bg-white border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500'
                    : 'bg-slate-50 border-slate-200 text-slate-600 cursor-not-allowed'
                }`}
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Assignment</label>
              <input
                type="text"
                value={profileData?.branch || 'Main Branch'}
                disabled
                className="w-full px-3.5 py-2 text-xs rounded-md border bg-slate-50 border-slate-200 text-slate-600 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Designated Role</label>
              <input
                type="text"
                value={(profileData?.role || 'admin').toUpperCase()}
                disabled
                className="w-full px-3.5 py-2 text-xs rounded-md border bg-slate-50 border-slate-200 text-slate-600 cursor-not-allowed"
              />
            </div>
          </div>

          {/* Edit Mode Save / Cancel Buttons */}
          {isEditing && (
            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={isSaving}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 text-xs font-semibold text-white bg-orange-600 rounded-md hover:bg-orange-700 transition-colors shadow-2xs cursor-pointer flex items-center gap-1.5"
              >
                {isSaving ? (
                  <>
                    <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    <span>Saving Changes...</span>
                  </>
                ) : (
                  <span>Save Changes</span>
                )}
              </button>
            </div>
          )}
        </form>
      </div>

      {/* SECTION B: ORGANIZATION & BUSINESS DETAILS */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-slate-400" />
            <h2 className="text-sm font-bold text-slate-900">Organization &amp; Store Information</h2>
          </div>
          <span className="text-xs text-slate-500">Tenant Workspace ID: {organization?.companyId || 'NEX-88210'}</span>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-lg border border-slate-100 bg-slate-50/60">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Business Name</span>
            <p className="text-sm font-bold text-slate-900 mt-1 truncate">
              {organization?.businessName || 'NexPOS Store'}
            </p>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-100 bg-slate-50/60">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">User Role</span>
            <p className="text-sm font-bold text-slate-900 mt-1">
              {organization?.role || 'Administrator'}
            </p>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-100 bg-slate-50/60">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active Plan</span>
            <div className="flex items-center gap-1.5 mt-1">
              <span className="text-sm font-bold text-slate-900">{organization?.plan || 'Professional'}</span>
              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700">
                ACTIVE
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-100 bg-slate-50/60">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Company ID (Read-only)</span>
            <div className="flex items-center justify-between mt-1">
              <code className="text-xs font-mono font-bold text-slate-700">
                {organization?.companyId || 'NEX-88210'}
              </code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(organization?.companyId || 'NEX-88210');
                  setSuccessMsg('Company ID copied to clipboard.');
                }}
                className="text-[10px] text-orange-600 hover:text-orange-700 font-semibold cursor-pointer"
              >
                Copy
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION C: SECURITY & CHANGE PASSWORD */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <h2 className="text-sm font-bold text-slate-900">Security &amp; Password</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowProfilePasswords((v) => !v)}
            className="text-xs font-medium text-orange-600 hover:text-orange-700 cursor-pointer"
          >
            {showProfilePasswords ? 'Hide passwords' : 'Show passwords'}
          </button>
        </div>

        <form onSubmit={handleChangePassword} className="p-6 space-y-4">
          {passwordError && (
            <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
              {passwordError}
            </div>
          )}
          {passwordSuccess && (
            <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
              {passwordSuccess}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Current Password *</label>
              <input
                type={showProfilePasswords ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                placeholder="Enter current password"
                className="w-full h-9 px-3 rounded-md border border-slate-300 text-xs text-slate-800 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">New Password *</label>
              <input
                type={showProfilePasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={6}
                placeholder="Min 6 characters"
                className="w-full h-9 px-3 rounded-md border border-slate-300 text-xs text-slate-800 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Confirm New Password *</label>
              <input
                type={showProfilePasswords ? 'text' : 'password'}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                required
                minLength={6}
                placeholder="Re-enter new password"
                className="w-full h-9 px-3 rounded-md border border-slate-300 text-xs text-slate-800 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isChangingPassword}
              className="px-4 py-2 text-xs font-semibold rounded-md bg-slate-900 hover:bg-slate-800 text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              {isChangingPassword ? 'Updating Password...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>

      {/* SECTION D: WHERE YOU'RE LOGGED IN */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <h2 className="text-sm font-bold text-slate-900">Where You're Logged In</h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Active sessions across web browsers, desktop terminals, and handheld tablets
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() =>
                setConfirmModal({
                  isOpen: true,
                  type: 'logout_others',
                  targetSessionId: null,
                  targetDeviceName: 'all other devices',
                })
              }
              className="px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Log out other devices
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirmModal({
                  isOpen: true,
                  type: 'logout_all',
                  targetSessionId: null,
                  targetDeviceName: 'all devices including this one',
                })
              }
              className="px-3 py-1.5 text-xs font-semibold rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              Log out all devices
            </button>
          </div>
        </div>

        {/* Sessions Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-6 py-3">Device / Browser</th>
                <th className="px-6 py-3">Operating System</th>
                <th className="px-6 py-3">IP Address &amp; Location</th>
                <th className="px-6 py-3">Login Date</th>
                <th className="px-6 py-3">Last Active</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessions.map((sess) => (
                <tr key={sess.sessionId} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="h-8 w-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                        {sess.device === 'Mobile' ? '📱' : sess.device === 'Tablet' ? '📟' : '💻'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">{sess.browser || 'Chrome'}</span>
                          {sess.isCurrent && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                              Current Session
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">{sess.device || 'Desktop'}</span>
                      </div>
                    </div>
                  </td>

                  <td className="px-6 py-3.5 text-slate-700 font-medium">
                    {sess.os || 'Windows 11 / 10'}
                  </td>

                  <td className="px-6 py-3.5">
                    <div className="text-slate-700 font-mono text-[11px]">{sess.ip || '127.0.0.1'}</div>
                    <div className="text-[11px] text-slate-400">{sess.location || 'Local Network'}</div>
                  </td>

                  <td className="px-6 py-3.5 text-slate-600">
                    {new Date(sess.loginDate || Date.now()).toLocaleDateString([], {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>

                  <td className="px-6 py-3.5 text-slate-600">
                    {sess.isCurrent
                      ? 'Active now'
                      : new Date(sess.lastActive || Date.now()).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                  </td>

                  <td className="px-6 py-3.5 text-right">
                    {sess.isCurrent ? (
                      <span className="text-[11px] text-slate-400 font-medium italic">Current device</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmModal({
                            isOpen: true,
                            type: 'terminate_single',
                            targetSessionId: sess.sessionId,
                            targetDeviceName: `${sess.browser} on ${sess.os}`,
                          })
                        }
                        className="text-xs font-semibold text-rose-600 hover:text-rose-800 transition-colors cursor-pointer"
                      >
                        Terminate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Dialog Modal */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Confirm Session Termination</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Are you sure you want to log out {confirmModal.targetDeviceName}? The user will be required to authenticate again.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmModal({ isOpen: false, type: null, targetSessionId: null, targetDeviceName: '' })}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAction}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 rounded-md hover:bg-rose-700 transition-colors cursor-pointer"
              >
                Yes, Log Out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
