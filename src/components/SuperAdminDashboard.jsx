import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  fetchPlatformStats,
  fetchShops,
  createShop,
  toggleShopStatus,
  resetShopAdminPassword,
  fetchShopStaff,
  resendShopRegistrationEmail,
} from '../services/api';

const STAFF_ROLE_LABELS = {
  shopadmin: { label: 'Shop Admin', style: 'bg-purple-50 text-purple-700 border-purple-200' },
  admin: { label: 'Admin', style: 'bg-purple-50 text-purple-700 border-purple-200' },
  manager: { label: 'Store Manager', style: 'bg-amber-50 text-amber-800 border-amber-200' },
  cashier: { label: 'Cashier', style: 'bg-blue-50 text-blue-700 border-blue-200' },
  waiter: { label: 'Waiter', style: 'bg-teal-50 text-teal-700 border-teal-200' },
  kitchen: { label: 'Kitchen Staff', style: 'bg-orange-50 text-orange-700 border-orange-200' },
  accountant: { label: 'Accountant', style: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  inventory: { label: 'Inventory Keeper', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  staff: { label: 'Staff', style: 'bg-slate-100 text-slate-700 border-slate-200' },
};

export default function SuperAdminDashboard({ token, user, onLogout }) {
  const [stats, setStats] = useState(null);
  const [shops, setShops] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Modals & Staff Details view state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [selectedShop, setSelectedShop] = useState(null);
  const [staffDirectoryShop, setStaffDirectoryShop] = useState(null);
  const [shopStaffList, setShopStaffList] = useState([]);
  const [isStaffLoading, setIsStaffLoading] = useState(false);
  const [staffError, setStaffError] = useState(null);
  const [staffSearchQuery, setStaffSearchQuery] = useState('');

  // Form states
  const [newShopForm, setNewShopForm] = useState({
    shopId: '',
    name: '',
    branch: 'Main Branch',
    address: '',
    phone: '',
    email: '',
    gstin: '',
    plan: 'Standard',
    adminName: 'Store Administrator',
    adminEmail: '',
    adminPassword: '',
  });
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [actionSuccessMsg, setActionSuccessMsg] = useState(null);
  const [actionErrorMsg, setActionErrorMsg] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendingShopId, setResendingShopId] = useState(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [statsData, shopsData] = await Promise.all([
        fetchPlatformStats(token),
        fetchShops(token),
      ]);
      setStats(statsData);
      setShops(shopsData);
    } catch (err) {
      setError(err.message || 'Failed to load platform data.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Flash message timer
  useEffect(() => {
    if (actionSuccessMsg) {
      const t = setTimeout(() => setActionSuccessMsg(null), 4000);
      return () => clearTimeout(t);
    }
  }, [actionSuccessMsg]);

  // Filtered shops
  const filteredShops = useMemo(() => {
    return shops.filter((s) => {
      const matchSearch =
        !searchQuery ||
        s.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.shopId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.branch?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.shopAdminEmail?.toLowerCase().includes(searchQuery.toLowerCase());

      const matchStatus =
        statusFilter === 'all' || s.status === statusFilter;

      return matchSearch && matchStatus;
    });
  }, [shops, searchQuery, statusFilter]);

  // Handle Toggle Status
  const handleToggleStatus = async (shop) => {
    const nextStatus = shop.status === 'active' ? 'inactive' : 'active';
    const confirmMsg =
      nextStatus === 'inactive'
        ? `Are you sure you want to DEACTIVATE shop [${shop.name}]? All staff belonging to this shop will be locked out.`
        : `Activate shop [${shop.name}]?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await toggleShopStatus(shop.shopId, nextStatus, token);
      setActionSuccessMsg(res.message || `Shop status updated to ${nextStatus}.`);
      setShops((prev) =>
        prev.map((s) =>
          s.shopId === shop.shopId ? { ...s, status: nextStatus } : s
        )
      );
      if (stats) {
        setStats({
          ...stats,
          activeShops:
            nextStatus === 'active' ? stats.activeShops + 1 : stats.activeShops - 1,
          inactiveShops:
            nextStatus === 'inactive'
              ? stats.inactiveShops + 1
              : stats.inactiveShops - 1,
        });
      }
    } catch (err) {
      setActionErrorMsg(err.message || 'Failed to update shop status.');
    }
  };

  // Handle Create Shop Submit
  const handleCreateShopSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setActionErrorMsg(null);
    setActionSuccessMsg(null);
    try {
      const payload = { ...newShopForm };
      const res = await createShop(payload, token);
      const createdShop = res?.shop || res?.data?.shop || res?.data;
      const shopName = createdShop?.name || payload.name;
      const emailStatus = res?.emailDelivery?.status;

      if (emailStatus === 'failed') {
        setActionErrorMsg(
          `Shop [${shopName}] was created, but registration email delivery failed (${res.emailDelivery.error || 'Email service error'}). Click "Resend Email" in the Shops Directory to retry.`
        );
      } else {
        setActionSuccessMsg(
          res?.message || `Shop [${shopName}] provisioned and registration email sent to ${payload.adminEmail}!`
        );
      }

      setShowCreateModal(false);
      setNewShopForm({
        shopId: '',
        name: '',
        branch: 'Main Branch',
        address: '',
        phone: '',
        email: '',
        gstin: '',
        plan: 'Standard',
        adminName: 'Store Administrator',
        adminEmail: '',
        adminPassword: '',
      });
      await loadData();
    } catch (err) {
      setActionErrorMsg(err.message || 'Failed to create shop.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Resend Shop Registration Email
  const handleResendRegistrationEmail = async (shop) => {
    if (!shop?.shopId || resendingShopId) return;
    setResendingShopId(shop.shopId);
    setActionErrorMsg(null);
    setActionSuccessMsg(null);
    try {
      const res = await resendShopRegistrationEmail(shop.shopId, token);
      setActionSuccessMsg(res.message || `Registration email resent to ${shop.shopAdminEmail}.`);
      await loadData();
    } catch (err) {
      setActionErrorMsg(err.message || 'Failed to resend registration email.');
      await loadData();
    } finally {
      setResendingShopId(null);
    }
  };

  // Handle Reset Shop Admin Password
  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!resetPasswordVal || resetPasswordVal.length < 6) {
      setActionErrorMsg('Password must be at least 6 characters long.');
      return;
    }
    setIsSubmitting(true);
    setActionErrorMsg(null);
    try {
      const res = await resetShopAdminPassword(
        selectedShop.shopId,
        resetPasswordVal,
        token
      );
      setActionSuccessMsg(
        res.message || `Password reset successfully for ${selectedShop.name}.`
      );
      setShowResetModal(false);
      setResetPasswordVal('');
    } catch (err) {
      setActionErrorMsg(err.message || 'Failed to reset password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Open Shop Staff Details View
  const handleOpenStaffDetails = async (shop) => {
    setStaffDirectoryShop(shop);
    setShopStaffList([]);
    setStaffError(null);
    setStaffSearchQuery('');
    setIsStaffLoading(true);
    try {
      const data = await fetchShopStaff(shop.shopId, token);
      const staffRows = Array.isArray(data?.staff) ? data.staff : [];
      setShopStaffList(staffRows);
      if (data?.shop) {
        setStaffDirectoryShop((prev) => ({ ...(prev || {}), ...data.shop }));
      }
    } catch (err) {
      setStaffError(err.message || 'Failed to load staff members for this shop.');
    } finally {
      setIsStaffLoading(false);
    }
  };

  const handleCloseStaffDetails = () => {
    setStaffDirectoryShop(null);
    setShopStaffList([]);
    setStaffError(null);
    setStaffSearchQuery('');
  };

  const filteredStaffList = useMemo(() => {
    const q = staffSearchQuery.trim().toLowerCase();
    if (!q) return shopStaffList;
    return shopStaffList.filter(
      (member) =>
        (member.name || '').toLowerCase().includes(q) ||
        (member.email || '').toLowerCase().includes(q) ||
        (member.role || '').toLowerCase().includes(q) ||
        (member.status || '').toLowerCase().includes(q)
    );
  }, [shopStaffList, staffSearchQuery]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans antialiased">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 sticky top-0 z-30 flex items-center justify-between shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-md bg-purple-600 text-white flex items-center justify-center font-bold text-xs tracking-tight shrink-0 shadow-2xs">
            POS
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold tracking-tight text-slate-900 leading-none">
                NexPOS Platform Super Admin
              </h1>
              <span className="rounded bg-purple-50 px-1.5 py-0.5 text-[9px] font-semibold text-purple-700 border border-purple-200">
                Multi-Tenant Master
              </span>
            </div>
            <p className="text-[10px] text-slate-500 mt-0.5">
              Logged in as <span className="font-medium text-slate-700">{user?.email || 'superadmin@posplatform.com'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-3 h-8 text-xs font-medium text-slate-700 transition-colors cursor-pointer shadow-2xs"
            title="Refresh Data"
          >
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1 rounded-md bg-purple-600 hover:bg-purple-700 px-3 h-8 text-xs font-medium text-white shadow-2xs transition-colors cursor-pointer"
          >
            <span>+ Create New Shop</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="rounded-md border border-slate-300 bg-white hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700 px-3 h-8 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 p-4 sm:p-5 max-w-7xl w-full mx-auto space-y-4">
        {/* Flash Notifications */}
        {actionSuccessMsg && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 flex items-center justify-between shadow-2xs">
            <span>{actionSuccessMsg}</span>
            <button
              onClick={() => setActionSuccessMsg(null)}
              className="cursor-pointer text-emerald-600 hover:text-emerald-800 font-bold px-1"
            >
              ✕
            </button>
          </div>
        )}
        {actionErrorMsg && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 flex items-center justify-between shadow-2xs">
            <span>{actionErrorMsg}</span>
            <button
              onClick={() => setActionErrorMsg(null)}
              className="cursor-pointer text-rose-600 hover:text-rose-800 font-bold px-1"
            >
              ✕
            </button>
          </div>
        )}

        {/* Platform Overview Metric Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="text-slate-500 text-[10px] font-semibold uppercase tracking-wider mb-1">
              Registered Shops
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900">
              {isLoading ? '...' : stats?.totalShops ?? 0}
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-normal">
              Active: <span className="text-emerald-600 font-semibold">{stats?.activeShops ?? 0}</span> | Inactive: <span className="text-rose-600 font-semibold">{stats?.inactiveShops ?? 0}</span>
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="text-slate-500 text-[10px] font-semibold uppercase tracking-wider mb-1">
              Total Orders
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900">
              {isLoading ? '...' : stats?.totalOrders?.toLocaleString() ?? 0}
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-normal">Platform-wide orders count</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="text-slate-500 text-[10px] font-semibold uppercase tracking-wider mb-1">
              Combined Sales
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-600">
              ₹{isLoading ? '...' : (stats?.totalRevenue ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-normal">All shops combined revenue</p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="text-slate-500 text-[10px] font-semibold uppercase tracking-wider mb-1">
              Staff Registered
            </div>
            <div className="text-xl sm:text-2xl font-bold font-mono text-purple-600">
              {isLoading ? '...' : stats?.totalStaff ?? 0}
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-normal">Across all tenant shops</p>
          </div>
        </section>

        {error && (
          <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 flex items-center justify-between shadow-2xs">
            <span>{error}</span>
            <button
              type="button"
              onClick={loadData}
              className="cursor-pointer rounded border border-rose-300 bg-white px-2 py-0.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
            >
              Retry
            </button>
          </div>
        )}

        {/* Shops Management Directory OR Selected Shop Staff Details */}
        {staffDirectoryShop ? (
          <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCloseStaffDetails}
                    className="h-7 rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-2.5 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                  >
                    &larr; Back to Managed Shops Directory
                  </button>
                  <span className="rounded bg-purple-50 px-2 py-0.5 text-[11px] font-mono font-medium text-purple-700 border border-purple-200">
                    {staffDirectoryShop.shopId}
                  </span>
                </div>
                <h2 className="text-base font-extrabold text-slate-900 pt-1">
                  {staffDirectoryShop.name} &mdash; Shop Staff
                </h2>
                <p className="text-xs text-slate-500">
                  {staffDirectoryShop.branch || 'Main Branch'} &bull; Registered staff members belonging strictly to this shop
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center">
                <span className="rounded-md bg-purple-50 border border-purple-200 px-2.5 py-1 text-xs font-semibold text-purple-700">
                  {isStaffLoading ? '...' : `${shopStaffList.length} ${shopStaffList.length === 1 ? 'Staff Member' : 'Staff Members'}`}
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenStaffDetails(staffDirectoryShop)}
                  className="h-8 rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-3 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                >
                  Refresh
                </button>
              </div>
            </div>

            {staffError && (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 flex items-center justify-between">
                <span>{staffError}</span>
                <button
                  type="button"
                  onClick={() => handleOpenStaffDetails(staffDirectoryShop)}
                  className="cursor-pointer rounded border border-rose-300 bg-white px-2 py-0.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="relative w-full sm:w-72">
                <input
                  type="text"
                  value={staffSearchQuery}
                  onChange={(e) => setStaffSearchQuery(e.target.value)}
                  placeholder="Search staff by name, email, role..."
                  className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors font-normal"
                />
                {staffSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setStaffSearchQuery('')}
                    className="absolute right-2.5 top-2 text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 shadow-2xs">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="py-2.5 px-3.5 min-w-[180px]">Staff Name</th>
                    <th className="py-2.5 px-3.5 min-w-[200px]">Email</th>
                    <th className="py-2.5 px-3.5 min-w-[130px]">Role</th>
                    <th className="py-2.5 px-3.5 min-w-[140px]">Branch / Contact</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-normal">
                  {isStaffLoading ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-slate-500">
                        Loading staff members...
                      </td>
                    </tr>
                  ) : staffError ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-rose-600">
                        Unable to load staff list.
                      </td>
                    </tr>
                  ) : filteredStaffList.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-slate-400">
                        {staffSearchQuery
                          ? 'No staff members match your search criteria.'
                          : 'No staff members registered for this shop yet.'}
                      </td>
                    </tr>
                  ) : (
                    filteredStaffList.map((member) => {
                      const roleKey = (member.role || 'cashier').toLowerCase();
                      const roleMeta = STAFF_ROLE_LABELS[roleKey] || STAFF_ROLE_LABELS.staff;
                      const memberStatus = (member.status || 'active').toLowerCase();

                      return (
                        <tr key={member._id || member.email} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-3.5">
                            <div className="font-semibold text-slate-900">{member.name || 'Staff Member'}</div>
                            {member.jobRole && (
                              <div className="text-[10px] text-slate-500">{member.jobRole}</div>
                            )}
                          </td>

                          <td className="py-2.5 px-3.5 font-mono text-xs text-slate-700">
                            {member.email || '—'}
                          </td>

                          <td className="py-2.5 px-3.5">
                            <span className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium border ${roleMeta.style}`}>
                              {roleMeta.label}
                            </span>
                          </td>

                          <td className="py-2.5 px-3.5 text-slate-600">
                            <div className="text-slate-800 font-medium">{member.branch || staffDirectoryShop.branch || 'Main Branch'}</div>
                            <div className="text-[10px] text-slate-500">{member.phone || 'No phone'}</div>
                          </td>

                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[10px] font-medium border ${
                                memberStatus === 'active'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${memberStatus === 'active' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                              {memberStatus === 'active' ? 'ACTIVE' : 'INACTIVE'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs space-y-3.5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Managed Shops Directory</h2>
              <p className="text-xs text-slate-500">Manage tenant shops, configure subscriptions, and inspect store staff</p>
            </div>

            {/* Search and Filters */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-60">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search shop, ID, admin..."
                  className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 transition-colors font-normal"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-2 text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-purple-500 cursor-pointer font-medium"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
            </div>
          </div>

          {/* Shops Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 shadow-2xs">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-3.5 min-w-[170px]">Shop ID &amp; Name</th>
                  <th className="py-2.5 px-3.5 min-w-[150px]">Branch &amp; Contact</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Plan</th>
                  <th className="py-2.5 px-3.5 min-w-[180px]">Shop Admin</th>
                  <th className="py-2.5 px-3.5 min-w-[125px]">Shop Staff</th>
                  <th className="py-2.5 px-3.5 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-3.5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-normal">
                {isLoading ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-slate-500">
                      Loading tenant shops...
                    </td>
                  </tr>
                ) : filteredShops.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-slate-400">
                      No shops found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  filteredShops.map((shop) => {
                    const staffCount = Number(shop.staffCount ?? 0);
                    return (
                      <tr key={shop._id || shop.shopId} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-3.5 font-medium text-slate-900">
                          <div className="font-semibold text-slate-900">{shop.name}</div>
                          <div className="text-[10px] font-mono text-purple-700 font-medium">{shop.shopId}</div>
                        </td>

                        <td className="py-2.5 px-3.5 text-slate-700">
                          <div className="font-medium text-slate-800">{shop.branch || 'Main Branch'}</div>
                          <div className="text-[10px] text-slate-500">{shop.phone || shop.email || 'No contact'}</div>
                        </td>

                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 border border-slate-200">
                            {shop.plan || 'Standard'}
                          </span>
                        </td>

                        <td className="py-2.5 px-3.5 text-slate-700">
                          <div className="font-mono text-xs text-slate-800 font-medium">{shop.shopAdminEmail || 'Not assigned'}</div>
                          {shop.adminUser?.name && (
                            <div className="text-[10px] text-slate-400">{shop.adminUser.name}</div>
                          )}
                          {shop.registrationEmailStatus && (
                            <div className="mt-1">
                              <span
                                title={
                                  shop.registrationEmailStatus === 'failed'
                                    ? shop.registrationEmailError || 'Email delivery failed'
                                    : shop.registrationEmailSentAt
                                      ? `Sent at ${new Date(shop.registrationEmailSentAt).toLocaleString()}`
                                      : 'Registration email pending'
                                }
                                className={`inline-flex items-center rounded px-1.5 py-0.2 text-[10px] font-medium border ${
                                  shop.registrationEmailStatus === 'sent'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : shop.registrationEmailStatus === 'failed'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                Email:{' '}
                                {shop.registrationEmailStatus === 'sent'
                                  ? 'Sent'
                                  : shop.registrationEmailStatus === 'failed'
                                    ? 'Failed'
                                    : 'Pending'}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleOpenStaffDetails(shop)}
                            className="group text-left cursor-pointer rounded px-2 py-1 -mx-2 -my-1 hover:bg-purple-50 transition-colors"
                            title="View Shop Staff Members"
                          >
                            <div className="font-bold font-mono text-purple-700 group-hover:text-purple-800">
                              {staffCount} {staffCount === 1 ? 'Member' : 'Members'}
                            </div>
                            <div className="text-[10px] text-slate-500 group-hover:text-purple-700 font-medium">
                              View Staff &rarr;
                            </div>
                          </button>
                        </td>

                        <td className="py-2.5 px-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[10px] font-medium border ${
                              shop.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${shop.status === 'active' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                            {shop.status === 'active' ? 'ACTIVE' : 'DEACTIVATED'}
                          </span>
                        </td>

                        <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {(shop.registrationEmailStatus === 'failed' ||
                              shop.registrationEmailStatus === 'pending' ||
                              (shop.shopAdminEmail && !shop.activationCompletedAt && shop.shopId !== 'shop_laban_01')) && (
                              <button
                                type="button"
                                disabled={resendingShopId === shop.shopId}
                                onClick={() => handleResendRegistrationEmail(shop)}
                                className={`h-7 rounded border px-2.5 text-xs font-medium transition-colors cursor-pointer shadow-2xs disabled:opacity-50 ${
                                  shop.registrationEmailStatus === 'failed'
                                    ? 'border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700'
                                    : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                                }`}
                                title="Send or resend Shop Registration & Password Setup Email"
                              >
                                {resendingShopId === shop.shopId ? 'Sending...' : 'Resend Email'}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleOpenStaffDetails(shop)}
                              className="h-7 rounded border border-purple-200 bg-purple-50 hover:bg-purple-100 px-2.5 text-xs font-medium text-purple-700 transition-colors cursor-pointer shadow-2xs"
                              title="View Shop Staff"
                            >
                              View Staff
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedShop(shop);
                                setShowResetModal(true);
                              }}
                              className="h-7 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 px-2.5 text-xs font-medium text-amber-800 transition-colors cursor-pointer shadow-2xs"
                              title="Reset Shop Admin Password"
                            >
                              Reset Pass
                            </button>

                            {shop.shopId !== 'shop_laban_01' && (
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(shop)}
                                className={`h-7 rounded px-2.5 text-xs font-medium transition-colors cursor-pointer border shadow-2xs ${
                                  shop.status === 'active'
                                    ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                }`}
                              >
                                {shop.status === 'active' ? 'Deactivate' : 'Activate'}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
        )}
      </main>

      {/* CREATE SHOP MODAL */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-lg bg-white border border-slate-200 p-5 shadow-xl space-y-3.5 my-auto text-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-semibold text-slate-900">Create New Tenant Shop</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer text-xs p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateShopSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Shop ID (unique)*</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. shop_koramangala_02"
                    value={newShopForm.shopId}
                    onChange={(e) => setNewShopForm({ ...newShopForm, shopId: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 font-mono text-slate-800 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 font-normal"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Shop Name*</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. NexPOS - Koramangala"
                    value={newShopForm.name}
                    onChange={(e) => setNewShopForm({ ...newShopForm, name: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-slate-800 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 font-normal"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Branch Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Koramangala 5th Block"
                    value={newShopForm.branch}
                    onChange={(e) => setNewShopForm({ ...newShopForm, branch: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-slate-800 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 font-normal"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Plan</label>
                  <select
                    value={newShopForm.plan}
                    onChange={(e) => setNewShopForm({ ...newShopForm, plan: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-slate-800 outline-none focus:border-purple-500 cursor-pointer font-normal"
                  >
                    <option value="Starter">Starter</option>
                    <option value="Standard">Standard</option>
                    <option value="Enterprise">Enterprise</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-medium text-slate-700">Phone</label>
                  <input
                    type="text"
                    placeholder="+91 98765 00000"
                    value={newShopForm.phone}
                    onChange={(e) => setNewShopForm({ ...newShopForm, phone: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-slate-800 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 font-normal"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-slate-700">GSTIN</label>
                  <input
                    type="text"
                    placeholder="29ABCDE1234F1Z5"
                    value={newShopForm.gstin}
                    onChange={(e) => setNewShopForm({ ...newShopForm, gstin: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-slate-800 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 font-normal"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3">
                <h4 className="font-semibold text-purple-700 mb-2">Initial Shop Admin &amp; Registration Email</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-2.5">
                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Admin Name*</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Store Administrator"
                      value={newShopForm.adminName}
                      onChange={(e) => setNewShopForm({ ...newShopForm, adminName: e.target.value })}
                      className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-slate-800 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 font-normal"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-medium text-slate-700">Admin Email*</label>
                    <input
                      type="email"
                      required
                      placeholder="admin.koramangala@nexpos.com"
                      value={newShopForm.adminEmail}
                      onChange={(e) => setNewShopForm({ ...newShopForm, adminEmail: e.target.value })}
                      className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-slate-800 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 font-normal"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-medium text-slate-700">
                    Initial Password <span className="text-[10px] font-normal text-slate-500">(Optional — leave blank to send 15-min password setup link)</span>
                  </label>
                  <input
                    type="password"
                    minLength={6}
                    placeholder="Optional (min 6 characters)"
                    value={newShopForm.adminPassword}
                    onChange={(e) => setNewShopForm({ ...newShopForm, adminPassword: e.target.value })}
                    className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-slate-800 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 font-normal"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="h-8 rounded-md border border-slate-300 bg-white px-3 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-8 rounded-md bg-purple-600 hover:bg-purple-700 px-3.5 font-medium text-white shadow-2xs cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {isSubmitting ? 'Creating Shop...' : 'Create & Provision Shop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET ADMIN PASSWORD MODAL */}
      {showResetModal && selectedShop && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setShowResetModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-lg bg-white border border-slate-200 p-5 shadow-xl space-y-3.5 text-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-semibold text-slate-900">Reset Shop Admin Password</h3>
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="text-slate-400 hover:text-slate-700 font-medium cursor-pointer text-xs"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500 font-normal">
              Reset master password for Shop Admin{' '}
              <span className="font-mono font-medium text-purple-700">{selectedShop.shopAdminEmail}</span> of{' '}
              <span className="font-medium text-slate-900">{selectedShop.name}</span>.
            </p>

            <form onSubmit={handleResetPasswordSubmit} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-medium text-slate-700">New Password (min 6 chars):</label>
                <input
                  type="password"
                  required
                  placeholder="Enter new password"
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                  className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-slate-800 outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500 font-normal"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="h-8 rounded-md border border-slate-300 bg-white px-3 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-8 rounded-md bg-amber-600 hover:bg-amber-700 px-3.5 font-medium text-white shadow-2xs cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {isSubmitting ? 'Updating...' : 'Set New Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
