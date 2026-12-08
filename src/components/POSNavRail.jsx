import React from 'react';

export default function POSNavRail({
  activeView = 'pos',
  onNavigate,
  onOpenHistory,
  onOpenMenuManagement,
  currentUser = null,
  isSuperAdminLoggedIn = false,
  superAdminUser = null,
  isAdminLoggedIn = false,
  adminUser = null,
  isManagerLoggedIn = false,
  managerUser = null,
  isCashierLoggedIn = false,
  cashierUser = null,
  onOpenLoginModal,
  onOpenAdminLogin,
  onLogout,
  onOpenProfile,
  onAdminLogout,
  onManagerLogout,
  onCashierLogout,
}) {
  // Determine active authenticated user across sessions
  const activeUser =
    currentUser ||
    (isSuperAdminLoggedIn ? { ...superAdminUser, role: 'superadmin' } : null) ||
    (isAdminLoggedIn ? { ...adminUser, role: adminUser?.role || 'admin' } : null) ||
    (isManagerLoggedIn ? { ...managerUser, role: 'manager' } : null) ||
    (isCashierLoggedIn ? { ...cashierUser, role: 'cashier' } : null);

  const getRoleMeta = (role = '') => {
    switch (role.toLowerCase()) {
      case 'superadmin':
        return { label: 'Super Admin', color: 'bg-purple-100 text-purple-700' };
      case 'shopadmin':
      case 'admin':
        return { label: 'Shop Admin', color: 'bg-orange-100 text-orange-700' };
      case 'manager':
        return { label: 'Store Manager', color: 'bg-amber-100 text-amber-700' };
      case 'waiter':
        return { label: 'Waiter', color: 'bg-emerald-100 text-emerald-700' };
      case 'kitchen':
        return { label: 'Kitchen Chef', color: 'bg-rose-100 text-rose-700' };
      case 'accountant':
        return { label: 'Accountant', color: 'bg-cyan-100 text-cyan-700' };
      case 'inventory':
        return { label: 'Inventory Manager', color: 'bg-indigo-100 text-indigo-700' };
      case 'cashier':
      default:
        return { label: 'Cashier', color: 'bg-blue-100 text-blue-700' };
    }
  };

  const roleMeta = activeUser ? getRoleMeta(activeUser.role) : null;

  // Counter navigation items
  const navItems = [
    {
      id: 'pos',
      label: 'POS Register',
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        </svg>
      ),
      action: () => onNavigate('pos'),
      isActive: activeView === 'pos',
    },
    {
      id: 'table-select',
      label: 'Tables',
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M4 10v8m16-8v8M8 10v8m8-8v8M5 6h14a1 1 0 011 1v3H4V7a1 1 0 011-1z" />
        </svg>
      ),
      action: () => onNavigate('table-select'),
      isActive: activeView === 'table-select',
    },
    {
      id: 'orders',
      label: 'Order',
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      action: () => onNavigate('orders'),
      isActive: activeView === 'orders',
    },
    {
      id: 'refund',
      label: 'Refunds',
      icon: (
        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h10a5 5 0 015 5v2M3 10l5-5M3 10l5 5" />
        </svg>
      ),
      action: () => onNavigate('refund'),
      isActive: activeView === 'refund',
    },
  ];

  const handleOpenLogin = onOpenLoginModal || onOpenAdminLogin;

  const handleSignOutClick = () => {
    if (onLogout) {
      onLogout();
    } else if (isCashierLoggedIn && onCashierLogout) {
      onCashierLogout();
    } else if (isManagerLoggedIn && onManagerLogout) {
      onManagerLogout();
    } else if (isAdminLoggedIn && onAdminLogout) {
      onAdminLogout();
    }
  };

  return (
    <aside className="w-full shrink-0 bg-white border-t border-slate-200 flex items-center gap-3 px-3 py-2 z-30 select-none">
      {/* Left Corner: Clean Authentication Action */}
      <div className="flex items-center shrink-0 pr-3 border-r border-slate-200">
        {activeUser ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleSignOutClick}
              className="flex h-11 w-11 items-center justify-center rounded-md text-slate-600 hover:bg-rose-50 active:bg-rose-100 hover:text-rose-600 transition-colors cursor-pointer"
              aria-label="Sign Out"
              title={`Sign Out (${activeUser.name || roleMeta?.label || 'Staff'})`}
            >
              <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="flex h-11 items-center px-2.5 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                title="My Profile & Password"
              >
                Profile
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={handleOpenLogin}
            className="flex h-11 items-center gap-2 px-4 rounded-md bg-slate-50 text-xs sm:text-sm font-medium text-slate-700 hover:bg-orange-50 hover:text-orange-600 transition-colors cursor-pointer border border-slate-200"
            aria-label="Account Login"
            title="Sign In"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span>Sign In</span>
          </button>
        )}
      </div>

      {/* Horizontal POS Navigation Row */}
      <nav className="flex items-center gap-2 overflow-x-auto scrollbar-none min-w-0 flex-1" aria-label="POS Bottom Navigation">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.action}
            className={`relative flex h-11 items-center gap-2 px-4 rounded-md text-xs sm:text-sm whitespace-nowrap transition-colors cursor-pointer ${
              item.isActive
                ? 'bg-orange-50 text-orange-600 font-semibold border border-orange-200'
                : 'text-slate-600 hover:bg-slate-50 active:bg-slate-100 hover:text-slate-900 font-medium border border-transparent'
            }`}
            aria-label={item.label}
            title={item.label}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </aside>
  );
}
