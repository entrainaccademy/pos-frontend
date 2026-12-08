import React, { useState, useEffect, useRef } from 'react';
import {
  fetchUsers,
  fetchRoles,
  createUser,
  updateUser,
  toggleUserStatus,
  adminResetPassword,
  resendUserWelcomeEmail,
  resendUserActivationEmail,
} from '../services/api';

const ROLE_BADGES = {
  superadmin: { label: 'Super Admin', bg: 'bg-purple-50 text-purple-700 border-purple-200' },
  admin: { label: 'Admin', bg: 'bg-purple-50 text-purple-700 border-purple-200' },
  shopadmin: { label: 'Shop Admin', bg: 'bg-purple-50 text-purple-700 border-purple-200' },
  manager: { label: 'Store Manager', bg: 'bg-orange-50 text-orange-700 border-orange-200' },
  cashier: { label: 'Cashier', bg: 'bg-blue-50 text-blue-700 border-blue-200' },
  waiter: { label: 'Waiter', bg: 'bg-teal-50 text-teal-700 border-teal-200' },
  kitchen: { label: 'Kitchen Staff', bg: 'bg-amber-50 text-amber-700 border-amber-200' },
  accountant: { label: 'Accountant', bg: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  inventory: { label: 'Inventory Keeper', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  staff: { label: 'Staff', bg: 'bg-slate-50 text-slate-700 border-slate-200' },
};

const formatPermissionLabel = (perm) =>
  String(perm || '')
    .split(':')
    .map((part) => part.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
    .join(' · ');

export default function AdminUserManagement({ token, currentAdminUser, subTab = 'users', onChangeSubTab }) {
  const [activeView, setActiveView] = useState(subTab === 'roles' ? 'roles' : 'users');
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Roles & Permissions state
  const [roles, setRoles] = useState([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [rolesError, setRolesError] = useState(null);
  const [serverCanManageRoles, setServerCanManageRoles] = useState(false);
  const [expandedRoleId, setExpandedRoleId] = useState(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const searchMountedRef = useRef(false);

  // Caller capability flags
  const normalizedCurrentRole = (currentAdminUser?.role || '').toLowerCase();
  const currentPerms = Array.isArray(currentAdminUser?.effectivePermissions)
    ? currentAdminUser.effectivePermissions
    : Array.isArray(currentAdminUser?.permissions)
      ? currentAdminUser.permissions
      : [];
  const isFullAdmin = ['admin', 'superadmin', 'shopadmin'].includes(normalizedCurrentRole);
  const canManageUsers = isFullAdmin || normalizedCurrentRole === 'manager' || currentPerms.includes('users:manage');
  const canManageRoles = serverCanManageRoles || isFullAdmin || currentPerms.includes('roles:assign');

  useEffect(() => {
    setActiveView(subTab === 'roles' ? 'roles' : 'users');
  }, [subTab]);

  const handleSwitchView = (nextView) => {
    setActiveView(nextView);
    if (onChangeSubTab) {
      onChangeSubTab(nextView);
    }
  };

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [passwordResetUser, setPasswordResetUser] = useState(null);
  const [inspectingUserHistory, setInspectingUserHistory] = useState(null);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'cashier',
    phone: '',
    jobRole: 'Counter Cashier',
    branch: 'Main Branch - Indiranagar',
    salary: 22000,
    canEditPrices: false,
    canManageExpenses: false,
    canApproveRefunds: false,
    canManageStaff: false,
  });

  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showAdminNewPassword, setShowAdminNewPassword] = useState(false);
  const [notifyUserOnReset, setNotifyUserOnReset] = useState(true);
  const [passwordModalError, setPasswordModalError] = useState(null);
  const [resendingEmailId, setResendingEmailId] = useState(null);
  const [warningMessage, setWarningMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadUsersList = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchUsers(token, {
        search: searchQuery,
        role: selectedRole,
        status: selectedStatus,
      });
      setUsers(data || []);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load user accounts.');
    } finally {
      setIsLoading(false);
    }
  };

  const loadRolesList = async () => {
    setRolesLoading(true);
    setRolesError(null);
    try {
      const result = await fetchRoles(token);
      setRoles(result.roles || []);
      setServerCanManageRoles(!!result.canManageRoles);
    } catch (err) {
      setRolesError(err.message || 'Failed to load roles and permissions.');
    } finally {
      setRolesLoading(false);
    }
  };

  useEffect(() => {
    loadUsersList();
  }, [token, selectedRole, selectedStatus]);

  useEffect(() => {
    if (!searchMountedRef.current) {
      searchMountedRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      loadUsersList();
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (activeView === 'roles') {
      loadRolesList();
    }
  }, [token, activeView]);

  // Handle Create User (Option A: Initial Password + Welcome Email, Option B: Self-Activation Email)
  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!formData.name?.trim() || !formData.email?.trim()) {
      alert('Please fill in name and email address.');
      return;
    }

    const trimmedPassword = (formData.password || '').trim();
    if (trimmedPassword && trimmedPassword.length < 6) {
      alert('Initial password must be at least 6 characters (or leave it blank to send an activation link).');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setWarningMessage(null);
    try {
      const result = await createUser(
        {
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: trimmedPassword,
          role: formData.role,
          phone: formData.phone,
          jobRole: formData.jobRole,
          branch: formData.branch,
          salary: Number(formData.salary) || 0,
          permissions: {
            canEditPrices: formData.canEditPrices,
            canManageExpenses: formData.canManageExpenses,
            canApproveRefunds: formData.canApproveRefunds,
            canManageStaff: formData.canManageStaff,
          },
        },
        token
      );

      setShowAddModal(false);
      if (result.emailDelivery?.status === 'failed') {
        setWarningMessage(
          result.message ||
            `Account for ${formData.name} was created, but sending email failed (${result.emailDelivery.error}). You can resend it below.`
        );
      } else {
        setSuccessMessage(result.message || `Account for ${formData.name} created successfully.`);
        setTimeout(() => setSuccessMessage(null), 5000);
      }
      loadUsersList();
      setFormData({
        name: '',
        email: '',
        password: '',
        role: 'cashier',
        phone: '',
        jobRole: 'Counter Cashier',
        branch: 'Main Branch - Indiranagar',
        salary: 22000,
        canEditPrices: false,
        canManageExpenses: false,
        canApproveRefunds: false,
        canManageStaff: false,
      });
    } catch (err) {
      alert(err.message || 'Failed to create user');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Edit User
  const handleUpdateUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;

    setIsSubmitting(true);
    try {
      await updateUser(
        editingUser._id || editingUser.id,
        {
          name: editingUser.name,
          phone: editingUser.phone,
          jobRole: editingUser.jobRole,
          branch: editingUser.branch,
          salary: editingUser.salary,
          role: editingUser.role,
          permissions: editingUser.permissions || {},
        },
        token
      );

      setEditingUser(null);
      setSuccessMessage(`User updated successfully.`);
      setTimeout(() => setSuccessMessage(null), 4000);
      loadUsersList();
    } catch (err) {
      alert(err.message || 'Failed to update user');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Toggle Active / Inactive Status
  const handleToggleStatus = async (user) => {
    const newStatus = user.status === 'active' ? 'inactive' : 'active';
    const actionLabel = newStatus === 'active' ? 'activate' : 'deactivate';

    if (!window.confirm(`Are you sure you want to ${actionLabel} account for ${user.name}? ${newStatus === 'inactive' ? 'The user will immediately lose access.' : ''}`)) {
      return;
    }

    try {
      await toggleUserStatus(user._id || user.id, newStatus, token);
      setSuccessMessage(`User ${user.name} is now ${newStatus}.`);
      setTimeout(() => setSuccessMessage(null), 4000);
      loadUsersList();
    } catch (err) {
      alert(err.message || 'Failed to update user status');
    }
  };

  // Handle Password Reset (Admin Change Password)
  const handlePasswordReset = async (e) => {
    e.preventDefault();
    setPasswordModalError(null);
    if (!passwordResetUser) return;

    if (!newPasswordInput || newPasswordInput.length < 6) {
      setPasswordModalError('New password must be at least 6 characters.');
      return;
    }
    if (newPasswordInput !== confirmPasswordInput) {
      setPasswordModalError('Passwords do not match. Please enter the same password twice.');
      return;
    }

    setIsSubmitting(true);
    setWarningMessage(null);
    try {
      const targetName = passwordResetUser.name;
      const res = await adminResetPassword(
        passwordResetUser._id || passwordResetUser.id,
        {
          newPassword: newPasswordInput,
          confirmPassword: confirmPasswordInput,
          notifyUser: notifyUserOnReset,
        },
        token
      );
      setPasswordResetUser(null);
      setNewPasswordInput('');
      setConfirmPasswordInput('');
      setShowAdminNewPassword(false);
      setPasswordModalError(null);

      if (notifyUserOnReset && res.emailNotification?.status === 'failed') {
        setWarningMessage(
          `Password updated for ${targetName}, but email notification failed (${res.emailNotification.error}).`
        );
      } else {
        setSuccessMessage(
          notifyUserOnReset
            ? `Password updated for ${targetName} and security notification email sent.`
            : `Password has been updated for ${targetName}.`
        );
        setTimeout(() => setSuccessMessage(null), 5000);
      }
    } catch (err) {
      setPasswordModalError(err.message || 'Failed to update password');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Resend Welcome or Activation Email
  const handleResendEmail = async (u) => {
    const uid = u._id || u.id;
    const isPending = u.status === 'pending_activation';
    setResendingEmailId(uid);
    setWarningMessage(null);
    setSuccessMessage(null);
    try {
      const res = isPending
        ? await resendUserActivationEmail(uid, token)
        : await resendUserWelcomeEmail(uid, token);
      setSuccessMessage(
        res.message || `${isPending ? 'Activation' : 'Welcome'} email sent to ${u.email}.`
      );
      setTimeout(() => setSuccessMessage(null), 5000);
      loadUsersList();
    } catch (err) {
      setWarningMessage(err.message || 'Failed to resend email.');
      loadUsersList();
    } finally {
      setResendingEmailId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 text-slate-800 antialiased">
      {/* Top Header & Actions */}
      <div className="flex flex-col gap-3 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              User Management &amp; Access Control
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              View store staff, filter operational roles, and inspect role permissions.
            </p>
          </div>

          {activeView === 'users' && canManageUsers && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors self-start sm:self-auto"
            >
              <span>+ Add User</span>
            </button>
          )}
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => handleSwitchView('users')}
            className={`cursor-pointer px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeView === 'users'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            Users ({users.length})
          </button>
          <button
            type="button"
            onClick={() => handleSwitchView('roles')}
            className={`cursor-pointer px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
              activeView === 'roles'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            Roles &amp; Permissions
          </button>
        </div>
      </div>

      {/* Success / Warning Notification Alerts */}
      {successMessage && (
        <div className="flex items-center justify-between p-3 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          <span>{successMessage}</span>
          <button onClick={() => setSuccessMessage(null)} className="cursor-pointer text-emerald-600 font-bold">✕</button>
        </div>
      )}
      {warningMessage && (
        <div className="flex items-center justify-between p-3 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
          <span>{warningMessage}</span>
          <button onClick={() => setWarningMessage(null)} className="cursor-pointer text-amber-700 font-bold">✕</button>
        </div>
      )}

      {activeView === 'users' && (
        <>
          {/* Search and Filters Bar */}
          <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
            {/* Search */}
            <div className="relative flex-1 w-full md:w-auto">
              <input
                type="text"
                placeholder="Search by name, email, phone, or outlet branch..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && loadUsersList()}
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
              />
            </div>

            {/* Filters */}
            <div className="flex items-center gap-2 w-full md:w-auto">
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 cursor-pointer"
              >
                <option value="all">All Roles</option>
                <option value="admin">Admin</option>
                <option value="shopadmin">Shop Admin</option>
                <option value="manager">Store Manager</option>
                <option value="cashier">Cashier</option>
                <option value="waiter">Waiter</option>
                <option value="kitchen">Kitchen Staff</option>
                <option value="accountant">Accountant</option>
                <option value="inventory">Inventory Keeper</option>
                <option value="staff">Staff</option>
              </select>

              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 cursor-pointer"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="pending_activation">Pending Activation</option>
                <option value="inactive">Inactive Only</option>
              </select>

              <button
                type="button"
                onClick={loadUsersList}
                className="h-8 px-3 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer transition-colors flex items-center gap-1.5"
                title="Refresh list"
              >
                <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>

      {/* Users Table Card */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
            <p className="mt-2 text-xs text-slate-500">Loading user accounts...</p>
          </div>
        ) : errorMessage ? (
          <div className="p-8 text-center text-rose-600 font-medium text-xs">
            {errorMessage}
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            No users match the search and filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs whitespace-nowrap">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Contact / Branch</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Key Permissions</th>
                  <th className="px-4 py-2.5">Last Login</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const badge = ROLE_BADGES[u.role] || ROLE_BADGES.staff;
                  const isCurrentUser = String(currentAdminUser?.id || currentAdminUser?._id) === String(u._id || u.id);

                  return (
                    <tr key={u._id || u.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* User Info */}
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-slate-100 text-xs font-semibold text-slate-700 border border-slate-200">
                            {u.name ? u.name.charAt(0).toUpperCase() : 'U'}
                          </span>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-900">{u.name}</span>
                              {isCurrentUser && (
                                <span className="rounded bg-slate-100 border border-slate-200 px-1.5 py-0.2 text-[9px] font-medium text-slate-600">
                                  You
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-500 block">{u.email}</span>
                          </div>
                        </div>
                      </td>

                      {/* Role Badge */}
                      <td className="px-4 py-2.5">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${badge.bg}`}>
                          <span>{badge.label}</span>
                        </span>
                      </td>

                      {/* Contact & Branch */}
                      <td className="px-4 py-2.5 text-slate-600">
                        <p className="font-medium text-slate-900">{u.branch || 'Main Outlet'}</p>
                        <p className="text-[11px] text-slate-500">{u.phone || 'No phone'}</p>
                      </td>

                      {/* Status & Onboarding Email State */}
                      <td className="px-4 py-2.5">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium border ${
                              u.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : u.status === 'pending_activation'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                u.status === 'active'
                                  ? 'bg-emerald-500'
                                  : u.status === 'pending_activation'
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                            />
                            {u.status === 'active'
                              ? 'Active'
                              : u.status === 'pending_activation'
                              ? 'Pending Activation'
                              : 'Inactive'}
                          </span>
                          {(u.activationEmailStatus === 'failed' || u.welcomeEmailStatus === 'failed') && (
                            <span className="text-[10px] font-medium text-rose-600" title={u.lastEmailError || 'Email failed'}>
                              Email delivery failed
                            </span>
                          )}
                          {u.status === 'pending_activation' && u.activationEmailStatus === 'sent' && (
                            <span className="text-[10px] text-slate-500">Activation email sent</span>
                          )}
                          {u.status === 'active' && u.welcomeEmailStatus === 'sent' && (
                            <span className="text-[10px] text-slate-500">Welcome email sent</span>
                          )}
                        </div>
                      </td>

                      {/* Key Permissions summary */}
                      <td className="px-4 py-2.5">
                        {u.role === 'admin' ? (
                          <span className="text-[11px] font-medium text-purple-700">Full System Access</span>
                        ) : (
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {u.permissions?.canEditPrices && (
                              <span className="bg-slate-100 text-slate-700 border border-slate-200 px-1.5 py-0.5 rounded text-[10px] font-medium">Price Edit</span>
                            )}
                            {u.permissions?.canApproveRefunds && (
                              <span className="bg-slate-100 text-slate-700 border border-slate-200 px-1.5 py-0.5 rounded text-[10px] font-medium">Refunds</span>
                            )}
                            {u.permissions?.canManageExpenses && (
                              <span className="bg-slate-100 text-slate-700 border border-slate-200 px-1.5 py-0.5 rounded text-[10px] font-medium">Expenses</span>
                            )}
                            {u.permissions?.canManageStaff && (
                              <span className="bg-slate-100 text-slate-700 border border-slate-200 px-1.5 py-0.5 rounded text-[10px] font-medium">Staff</span>
                            )}
                            {u.role === 'cashier' && (
                              <span className="bg-slate-100 text-slate-700 border border-slate-200 px-1.5 py-0.5 rounded text-[10px] font-medium">POS Shifts</span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Last Login */}
                      <td className="px-4 py-2.5 text-slate-500 text-[11px]">
                        {u.lastLogin ? new Date(u.lastLogin).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Never'}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-2.5 text-right">
                        {(() => {
                          const targetRole = (u.role || '').toLowerCase();
                          const targetIsProtectedAdmin = ['admin', 'shopadmin', 'superadmin'].includes(targetRole);
                          const canModifyTarget = canManageUsers && (isFullAdmin || !targetIsProtectedAdmin);

                          return (
                            <div className="flex items-center justify-end gap-1">
                              {canModifyTarget && (
                                <>
                                  {/* Edit User Button */}
                                  <button
                                    type="button"
                                    onClick={() => setEditingUser(u)}
                                    className="px-2 py-1 rounded text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                                    title="Edit User"
                                  >
                                    Edit
                                  </button>

                                  {/* Change / Reset Password Button */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPasswordResetUser(u);
                                      setNewPasswordInput('');
                                      setConfirmPasswordInput('');
                                      setPasswordModalError(null);
                                      setNotifyUserOnReset(true);
                                    }}
                                    className="px-2 py-1 rounded text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                                    title="Change or Reset Password"
                                  >
                                    Password
                                  </button>

                                  {/* Resend Activation (Pending) or Welcome Email (Active) */}
                                  {u.status === 'pending_activation' && (
                                    <button
                                      type="button"
                                      disabled={resendingEmailId === (u._id || u.id)}
                                      onClick={() => handleResendEmail(u)}
                                      className="px-2 py-1 rounded text-xs font-medium text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer disabled:opacity-50"
                                      title="Resend 15-minute Account Activation Email"
                                    >
                                      {resendingEmailId === (u._id || u.id) ? 'Sending...' : 'Resend Activation'}
                                    </button>
                                  )}
                                  {u.status === 'active' && (
                                    <button
                                      type="button"
                                      disabled={resendingEmailId === (u._id || u.id)}
                                      onClick={() => handleResendEmail(u)}
                                      className="px-2 py-1 rounded text-xs font-medium text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer disabled:opacity-50"
                                      title="Resend Welcome Email"
                                    >
                                      {resendingEmailId === (u._id || u.id) ? 'Sending...' : 'Resend Welcome'}
                                    </button>
                                  )}
                                </>
                              )}

                              {/* Login History Button */}
                              {u.loginHistory && u.loginHistory.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setInspectingUserHistory(u)}
                                  className="px-2 py-1 rounded text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                                  title="View Login History"
                                >
                                  History
                                </button>
                              )}

                              {/* Status Toggle Button (Cannot deactivate own account) */}
                              {canModifyTarget && !isCurrentUser && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(u)}
                                  className={`px-2 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                                    u.status === 'active'
                                      ? 'text-rose-600 hover:bg-rose-50'
                                      : 'text-emerald-600 hover:bg-emerald-50'
                                  }`}
                                  title={u.status === 'active' ? 'Deactivate Account' : 'Activate Account'}
                                >
                                  {u.status === 'active' ? 'Deactivate' : 'Activate'}
                                </button>
                              )}

                              {!canModifyTarget && !(u.loginHistory && u.loginHistory.length > 0) && (
                                <span className="text-[11px] text-slate-400 px-2">View only</span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
        </>
      )}

      {/* ROLES & PERMISSIONS MATRIX */}
      {activeView === 'roles' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-lg border border-slate-200 p-4 shadow-xs">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">System Roles &amp; Assigned Permissions</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Review each role&apos;s responsibilities and exact module permissions enforced by the system.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!canManageRoles && (
                <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  Read-only access
                </span>
              )}
              <button
                type="button"
                onClick={loadRolesList}
                className="h-8 px-3 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer transition-colors"
              >
                Refresh Roles
              </button>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 shadow-xs overflow-hidden">
            {rolesLoading ? (
              <div className="p-12 text-center">
                <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
                <p className="mt-2 text-xs text-slate-500">Loading roles and permissions...</p>
              </div>
            ) : rolesError ? (
              <div className="p-8 text-center text-rose-600 font-medium text-xs">
                {rolesError}
              </div>
            ) : roles.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-xs">
                No roles available.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {roles.map((roleItem) => {
                  const badge = ROLE_BADGES[roleItem.id] || ROLE_BADGES.staff;
                  const isExpanded = expandedRoleId === roleItem.id;
                  const perms = Array.isArray(roleItem.permissions) ? roleItem.permissions : [];
                  const visiblePerms = isExpanded ? perms : perms.slice(0, 8);

                  return (
                    <div key={roleItem.id} className="p-4 hover:bg-slate-50/60 transition-colors">
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                        <div className="space-y-1 max-w-xl">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-semibold border ${badge.bg}`}>
                              {roleItem.name}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">key: {roleItem.id}</span>
                            <span className="inline-flex items-center rounded bg-slate-100 border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                              {roleItem.userCount || 0} {roleItem.userCount === 1 ? 'user' : 'users'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">{roleItem.description}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] font-medium text-slate-500">
                            {perms.length} {perms.length === 1 ? 'permission' : 'permissions'}
                          </span>
                          {perms.length > 8 && (
                            <button
                              type="button"
                              onClick={() => setExpandedRoleId(isExpanded ? null : roleItem.id)}
                              className="px-2.5 py-1 rounded border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
                            >
                              {isExpanded ? 'Show Less' : `Show All (${perms.length})`}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {visiblePerms.map((permKey) => (
                          <span
                            key={permKey}
                            title={permKey}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                          >
                            <span className="font-medium">{formatPermissionLabel(permKey)}</span>
                            <span className="text-[10px] font-mono text-slate-400">({permKey})</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADD USER MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-lg bg-white shadow-xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
              <h3 className="text-sm font-semibold text-slate-900">Add New User Account</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 text-sm font-semibold cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleCreateUser} className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Kumar"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    placeholder="ramesh@nexpos.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">
                    Initial Password <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="password"
                    placeholder="Leave blank to email setup link"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">System Role *</label>
                  <select
                    value={formData.role}
                    onChange={(e) => {
                      const r = e.target.value;
                      setFormData({
                        ...formData,
                        role: r,
                        jobRole: r === 'admin' ? 'Administrator' : r === 'manager' ? 'Store Manager' : r === 'accountant' ? 'Accountant' : 'Counter Cashier',
                        canEditPrices: r === 'manager' || r === 'admin',
                        canApproveRefunds: r === 'manager' || r === 'admin',
                        canManageExpenses: r === 'manager' || r === 'admin' || r === 'accountant',
                        canManageStaff: r === 'manager' || r === 'admin',
                      });
                    }}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  >
                    <option value="cashier">Cashier (POS &amp; Invoices)</option>
                    <option value="waiter">Waiter / Server (Table Ordering)</option>
                    <option value="kitchen">Kitchen Staff (KDS)</option>
                    <option value="accountant">Accountant (Reports &amp; Ledger)</option>
                    <option value="inventory">Inventory Keeper (Stock)</option>
                    <option value="manager">Store Manager (Operations &amp; Reports)</option>
                    {isFullAdmin && <option value="admin">Admin (Full Store Access)</option>}
                    <option value="staff">Staff (Operational Staff)</option>
                  </select>
                </div>
              </div>

              {/* Onboarding Method Indicator */}
              <div
                className={`rounded-md border px-3 py-2 text-[11px] leading-relaxed ${
                  formData.password.trim()
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {formData.password.trim() ? (
                  <>
                    <strong>Active Immediately + Welcome Email:</strong> This account will be created as{' '}
                    <strong>Active</strong> with your initial password, and a <strong>Welcome Email</strong> containing the initial password and a <strong>Change Password</strong> link will be sent to the user.
                  </>
                ) : (
                  <>
                    <strong>Self-Activation Link:</strong> This account will be created as{' '}
                    <strong>Pending Activation</strong>, and a single-use 15-minute <strong>Activation Email</strong> will be sent so the user can set their own password.
                  </>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">Contact Phone</label>
                  <input
                    type="text"
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">Store Branch</label>
                  <input
                    type="text"
                    value={formData.branch}
                    onChange={(e) => setFormData({ ...formData, branch: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
              </div>

              {/* Granular Permission Toggles */}
              {formData.role !== 'admin' && (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <p className="text-xs font-semibold text-slate-800">Operational Permissions:</p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.canEditPrices}
                        onChange={(e) => setFormData({ ...formData, canEditPrices: e.target.checked })}
                      />
                      <span>Allow Price Changes</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.canApproveRefunds}
                        onChange={(e) => setFormData({ ...formData, canApproveRefunds: e.target.checked })}
                      />
                      <span>Approve Order Refunds</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.canManageExpenses}
                        onChange={(e) => setFormData({ ...formData, canManageExpenses: e.target.checked })}
                      />
                      <span>Manage Expenses</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.canManageStaff}
                        onChange={(e) => setFormData({ ...formData, canManageStaff: e.target.checked })}
                      />
                      <span>Manage Staff Roster</span>
                    </label>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT USER MODAL */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg bg-white shadow-xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3">
              <h3 className="text-sm font-semibold text-slate-900">Edit User: {editingUser.name}</h3>
              <button onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 text-sm font-semibold cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleUpdateUser} className="p-5 space-y-3.5 overflow-y-auto flex-1 text-xs">
              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editingUser.name}
                  onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                  className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">Phone</label>
                  <input
                    type="text"
                    value={editingUser.phone || ''}
                    onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">Role</label>
                  <select
                    value={editingUser.role}
                    onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  >
                    <option value="cashier">Cashier</option>
                    <option value="waiter">Waiter / Server</option>
                    <option value="kitchen">Kitchen Staff</option>
                    <option value="accountant">Accountant</option>
                    <option value="inventory">Inventory Keeper</option>
                    <option value="manager">Store Manager</option>
                    {isFullAdmin && <option value="admin">Admin</option>}
                    <option value="staff">Staff</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">Job Role Title</label>
                  <input
                    type="text"
                    value={editingUser.jobRole || ''}
                    onChange={(e) => setEditingUser({ ...editingUser, jobRole: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-700 block mb-1">Branch</label>
                  <input
                    type="text"
                    value={editingUser.branch || ''}
                    onChange={(e) => setEditingUser({ ...editingUser, branch: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
              </div>

              {/* Permission toggles */}
              {editingUser.role !== 'admin' && (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <p className="text-xs font-semibold text-slate-800">Operational Permissions:</p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!editingUser.permissions?.canEditPrices}
                        onChange={(e) =>
                          setEditingUser({
                            ...editingUser,
                            permissions: { ...(editingUser.permissions || {}), canEditPrices: e.target.checked },
                          })
                        }
                      />
                      <span>Allow Price Changes</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!editingUser.permissions?.canApproveRefunds}
                        onChange={(e) =>
                          setEditingUser({
                            ...editingUser,
                            permissions: { ...(editingUser.permissions || {}), canApproveRefunds: e.target.checked },
                          })
                        }
                      />
                      <span>Approve Order Refunds</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!editingUser.permissions?.canManageExpenses}
                        onChange={(e) =>
                          setEditingUser({
                            ...editingUser,
                            permissions: { ...(editingUser.permissions || {}), canManageExpenses: e.target.checked },
                          })
                        }
                      />
                      <span>Manage Expenses</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!editingUser.permissions?.canManageStaff}
                        onChange={(e) =>
                          setEditingUser({
                            ...editingUser,
                            permissions: { ...(editingUser.permissions || {}), canManageStaff: e.target.checked },
                          })
                        }
                      />
                      <span>Manage Staff Roster</span>
                    </label>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-3.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CHANGE / RESET PASSWORD MODAL */}
      {passwordResetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg bg-white shadow-xl border border-slate-200 p-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Change Password for {passwordResetUser.name}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Set a new password for <span className="font-medium text-slate-700">{passwordResetUser.email}</span>. Existing passwords are never displayed, and this change is recorded in the audit log.
            </p>

            {passwordModalError && (
              <div className="mt-3 p-2.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {passwordModalError}
              </div>
            )}

            <form onSubmit={handlePasswordReset} className="mt-4 space-y-3.5 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">New Password *</label>
                  <button
                    type="button"
                    onClick={() => setShowAdminNewPassword((v) => !v)}
                    className="text-[11px] font-medium text-orange-600 hover:text-orange-700 cursor-pointer"
                  >
                    {showAdminNewPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
                <input
                  type={showAdminNewPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  placeholder="Min 6 characters"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-700 block mb-1">Confirm New Password *</label>
                <input
                  type={showAdminNewPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  placeholder="Re-enter new password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={notifyUserOnReset}
                  onChange={(e) => setNotifyUserOnReset(e.target.checked)}
                />
                <span>Send email notice to user (password is never included)</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setPasswordResetUser(null);
                    setPasswordModalError(null);
                  }}
                  className="px-3.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 rounded-md bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* LOGIN HISTORY MODAL */}
      {inspectingUserHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg bg-white shadow-xl border border-slate-200 p-5 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Login History: {inspectingUserHistory.name}
                </h3>
                <span className="text-xs text-slate-500">{inspectingUserHistory.email}</span>
              </div>
              <button onClick={() => setInspectingUserHistory(null)} className="text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 text-sm font-semibold cursor-pointer">✕</button>
            </div>

            <div className="mt-3 divide-y divide-slate-100 overflow-y-auto flex-1">
              {(inspectingUserHistory.loginHistory || []).map((lh, idx) => (
                <div key={idx} className="py-2 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-medium text-slate-900 block">
                      {new Date(lh.timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">IP: {lh.ip}</span>
                  </div>
                  <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded text-[10px] font-medium">
                    {lh.status || 'Success'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
