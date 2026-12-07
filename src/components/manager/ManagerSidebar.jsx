import React, { useState } from 'react';

export default function ManagerSidebar({
  activeTab,
  setActiveTab,
  onSwitchToPOS,
  managerUser,
  onLogout,
  mobileOpen,
  setMobileOpen,
  subTab,
  setSubTab,
}) {
  const [staffExpanded, setStaffExpanded] = useState(true);
  const [inventoryExpanded, setInventoryExpanded] = useState(true);

  const handleSelectTab = (tabId, childSubTab = null) => {
    setActiveTab(tabId);
    if (childSubTab && setSubTab) {
      setSubTab(childSubTab);
    }
    if (setMobileOpen) {
      setMobileOpen(false);
    }
  };

  const NavContent = () => (
    <div className="flex h-full flex-col justify-between p-3 select-none overflow-y-auto">
      <div>
        {/* Header Branding (Wordmark Only) */}
        <div className="mb-4 flex items-center justify-between px-2 py-1.5 border-b border-slate-200 pb-3">
          <span className="text-lg font-black tracking-tight leading-none select-none">
            <span className="text-slate-900">Nex</span>
            <span className="text-orange-500">POS</span>
          </span>
          <span className="text-[10px] text-slate-500 font-medium">
            Manager Portal
          </span>
        </div>

        {/* Navigation List */}
        <nav className="space-y-0.5 text-xs" aria-label="Manager Navigation">
          {/* 1. Dashboard */}
          <button
            type="button"
            onClick={() => handleSelectTab('overview')}
            className={`w-full cursor-pointer flex items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors ${
              activeTab === 'overview'
                ? 'bg-orange-500 text-white font-medium shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
            }`}
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 5a1 1 0 011-1h4a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 14a1 1 0 011-1h4a1 1 0 011 1v5a1 1 0 01-1 1H5a1 1 0 01-1-1v-5zM14 5a1 1 0 011-1h4a1 1 0 011 1v5a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM14 14a1 1 0 011-1h4a1 1 0 011 1v5a1 1 0 01-1 1h-4a1 1 0 01-1-1v-5z" />
            </svg>
            <span className="flex-1">Dashboard</span>
          </button>

          {/* 2. POS / Billing Shortcut (Only shown if explicitly permitted) */}
          {onSwitchToPOS && (
            <button
              type="button"
              onClick={onSwitchToPOS}
              className="w-full cursor-pointer flex items-center gap-2.5 rounded-md px-3 py-2 text-left text-slate-700 hover:bg-slate-100 font-medium transition-colors border border-slate-200 bg-slate-50/50"
              title="Open Cashier POS"
            >
              <svg className="w-4 h-4 shrink-0 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <span className="flex-1">POS / Register</span>
              <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded font-medium">
                Counter
              </span>
            </button>
          )}

          {/* 3. Orders */}
          <button
            type="button"
            onClick={() => handleSelectTab('orders')}
            className={`w-full cursor-pointer flex items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors ${
              activeTab === 'orders'
                ? 'bg-orange-500 text-white font-medium shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
            }`}
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
            <span className="flex-1">Orders &amp; Billing</span>
          </button>

          {/* 4. Sales Reports */}
          <button
            type="button"
            onClick={() => handleSelectTab('reports')}
            className={`w-full cursor-pointer flex items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors ${
              activeTab === 'reports'
                ? 'bg-orange-500 text-white font-medium shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
            }`}
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <span className="flex-1">Reports</span>
          </button>

          {/* 5. Staff Management (Collapsible) */}
          <div>
            <button
              type="button"
              onClick={() => {
                setStaffExpanded(!staffExpanded);
                if (activeTab !== 'staff') handleSelectTab('staff', 'list');
              }}
              className={`w-full cursor-pointer flex items-center justify-between rounded-md px-3 py-2 text-left transition-colors ${
                activeTab === 'staff'
                  ? 'bg-orange-50 text-orange-700 font-semibold border border-orange-200'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
                <span>Staff Management</span>
              </div>
              <svg className={`w-3.5 h-3.5 transition-transform ${staffExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {staffExpanded && (
              <div className="ml-6 mt-0.5 space-y-0.5 border-l border-slate-200 pl-2">
                {[
                  { id: 'list', label: 'Staff List' },
                  { id: 'attendance', label: 'Attendance' },
                  { id: 'shifts', label: 'Shifts' },
                  { id: 'performance', label: 'Performance' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleSelectTab('staff', st.id)}
                    className={`w-full text-left py-1 px-2 rounded text-xs transition-colors cursor-pointer ${
                      activeTab === 'staff' && subTab === st.id
                        ? 'font-semibold text-orange-600 bg-orange-50'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 6. Inventory (Collapsible) */}
          <div>
            <button
              type="button"
              onClick={() => {
                setInventoryExpanded(!inventoryExpanded);
                if (activeTab !== 'inventory') handleSelectTab('inventory', 'overview');
              }}
              className={`w-full cursor-pointer flex items-center justify-between rounded-md px-3 py-2 text-left transition-colors ${
                activeTab === 'inventory'
                  ? 'bg-orange-50 text-orange-700 font-semibold border border-orange-200'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                </svg>
                <span>Inventory</span>
              </div>
              <svg className={`w-3.5 h-3.5 transition-transform ${inventoryExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {inventoryExpanded && (
              <div className="ml-6 mt-0.5 space-y-0.5 border-l border-slate-200 pl-2">
                {[
                  { id: 'overview', label: 'Stock Overview' },
                  { id: 'movements', label: 'Stock Movements' },
                  { id: 'purchases', label: 'Purchases & Suppliers' },
                  { id: 'wastage', label: 'Wastage Tracking' },
                ].map((inv) => (
                  <button
                    key={inv.id}
                    type="button"
                    onClick={() => handleSelectTab('inventory', inv.id)}
                    className={`w-full text-left py-1 px-2 rounded text-xs transition-colors cursor-pointer ${
                      activeTab === 'inventory' && subTab === inv.id
                        ? 'font-semibold text-orange-600 bg-orange-50'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {inv.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 7. Expenses */}
          <button
            type="button"
            onClick={() => handleSelectTab('expenses')}
            className={`w-full cursor-pointer flex items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors ${
              activeTab === 'expenses'
                ? 'bg-orange-500 text-white font-medium shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
            }`}
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <span className="flex-1">Expenses</span>
          </button>

          {/* 8. Products & Menu */}
          <button
            type="button"
            onClick={() => handleSelectTab('products')}
            className={`w-full cursor-pointer flex items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors ${
              activeTab === 'products'
                ? 'bg-orange-500 text-white font-medium shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
            }`}
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            <span className="flex-1">Products &amp; Menu</span>
          </button>

          {/* 9. Cash Management & Shifts */}
          <button
            type="button"
            onClick={() => handleSelectTab('shifts')}
            className={`w-full cursor-pointer flex items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors ${
              activeTab === 'shifts'
                ? 'bg-orange-500 text-white font-medium shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
            }`}
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <span className="flex-1">Cash &amp; Shifts</span>
          </button>

          {/* 10. Notifications */}
          <button
            type="button"
            onClick={() => handleSelectTab('notifications')}
            className={`w-full cursor-pointer flex items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors ${
              activeTab === 'notifications'
                ? 'bg-orange-500 text-white font-medium shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
            }`}
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            <span className="flex-1">Notifications</span>
          </button>

          {/* 11. Settings */}
          <button
            type="button"
            onClick={() => handleSelectTab('settings')}
            className={`w-full cursor-pointer flex items-center gap-2.5 rounded-md px-3 py-2 text-left transition-colors ${
              activeTab === 'settings'
                ? 'bg-orange-500 text-white font-medium shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
            }`}
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="flex-1">Settings</span>
          </button>
        </nav>
      </div>

      {/* Footer Profile & Actions */}
      <div className="pt-3 border-t border-slate-200 space-y-2">
        {onSwitchToPOS && (
          <button
            type="button"
            onClick={onSwitchToPOS}
            className="w-full cursor-pointer flex items-center justify-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-slate-800"
          >
            <span>← Back to POS</span>
          </button>
        )}

        {/* Manager User Info */}
        <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 p-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="h-6 w-6 rounded bg-orange-100 text-orange-700 font-bold text-xs flex items-center justify-center shrink-0 border border-orange-200">
              {managerUser?.name ? managerUser.name.charAt(0).toUpperCase() : 'M'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {managerUser?.name || 'Store Manager'}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {managerUser?.branch || 'Indiranagar Branch'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="cursor-pointer flex h-7 w-7 shrink-0 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:border-red-200 transition-colors"
            title="Log out"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 z-30 border-r border-slate-200 bg-white shadow-2xs">
        <NavContent />
      </aside>

      {/* Mobile Top Header */}
      <div className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2 shadow-2xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {mobileOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
          <div className="flex items-center gap-1.5">
            <div className="h-6 w-6 rounded bg-orange-500 text-white flex items-center justify-center font-bold text-xs shrink-0">
              POS
            </div>
            <span className="text-sm font-bold text-slate-900">NexPOS</span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-600 border border-slate-200">
              Manager
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onSwitchToPOS && (
            <button
              type="button"
              onClick={onSwitchToPOS}
              className="cursor-pointer inline-flex items-center rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white shadow-2xs"
            >
              ← POS
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="cursor-pointer flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 hover:text-red-600"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Slide-out Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-black/40 transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex w-64 max-w-[85vw] flex-1 flex-col bg-white shadow-xl">
            <NavContent />
          </div>
        </div>
      )}
    </>
  );
}
