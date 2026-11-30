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
        return { icon: '👑', label: 'Super Admin', color: 'bg-purple-100 text-purple-700' };
      case 'shopadmin':
      case 'admin':
        return { icon: '🔑', label: 'Shop Admin', color: 'bg-orange-100 text-orange-700' };
      case 'manager':
        return { icon: '👨‍💼', label: 'Store Manager', color: 'bg-amber-100 text-amber-700' };
      case 'waiter':
        return { icon: '🍽️', label: 'Waiter', color: 'bg-emerald-100 text-emerald-700' };
      case 'kitchen':
        return { icon: '🍳', label: 'Kitchen Chef', color: 'bg-rose-100 text-rose-700' };
      case 'accountant':
        return { icon: '📊', label: 'Accountant', color: 'bg-cyan-100 text-cyan-700' };
      case 'inventory':
        return { icon: '📦', label: 'Inventory Manager', color: 'bg-indigo-100 text-indigo-700' };
      case 'cashier':
      default:
        return { icon: '🛒', label: 'Cashier', color: 'bg-blue-100 text-blue-700' };
    }
  };

  const roleMeta = activeUser ? getRoleMeta(activeUser.role) : null;

  // Counter navigation items
  const navItems = [
    {
      id: 'pos',
      label: 'POS Register',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        </svg>
      ),
      action: () => onNavigate('pos'),
      isActive: activeView === 'pos',
    },
    {
      id: 'orders',
      label: 'Orders & Receipts',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      action: () => onNavigate('orders'),
      isActive: activeView === 'orders',
    },
    {
      id: 'menu',
      label: 'Menu Management',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
      ),
      action: () => (onOpenMenuManagement ? onOpenMenuManagement() : onNavigate('menu')),
      isActive: activeView === 'menu',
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
    <aside className="w-16 shrink-0 bg-white border-r border-slate-100 flex flex-col items-center justify-between py-5 min-h-screen sticky top-0 z-30 select-none shadow-xs">
      {/* Top: Brand Logo Mark */}
      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={() => onNavigate('pos')}
          className="group relative flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-sm transition-transform active:scale-95 cursor-pointer"
          title="NexPOS"
        >
          {/* Stylized wavy dessert mark */}
          <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 11a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v1a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-1z" />
            <path d="M7 7c0-2 2-3 5-3s5 1 5 3" />
            <path d="M9 17v2a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-2" />
          </svg>
          <span className="absolute left-full ml-3 hidden rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white shadow-md group-hover:block whitespace-nowrap z-50">
            NexPOS
          </span>
        </button>

        {/* Core POS Navigation Items */}
        <nav className="mt-8 flex flex-col items-center gap-3 w-full">
          {navItems.map((item) => (
            <div key={item.id} className="relative group w-full flex items-center justify-center">
              <button
                type="button"
                onClick={item.action}
                className={`relative flex h-11 w-11 items-center justify-center rounded-2xl transition-all cursor-pointer ${
                  item.isActive
                    ? 'bg-orange-50 text-orange-500 font-bold shadow-2xs'
                    : 'text-slate-400 hover:bg-slate-50 hover:text-slate-700'
                }`}
                aria-label={item.label}
              >
                {item.icon}

                {/* Orange Vertical Right Indicator for Active Tab */}
                {item.isActive && (
                  <span className="absolute -right-0 w-1 h-6 bg-orange-500 rounded-l-full" />
                )}
              </button>

              {/* Tooltip */}
              <div className="absolute left-full ml-3 px-2.5 py-1 bg-slate-900 text-white text-xs font-semibold rounded-lg shadow-md whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                {item.label}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* ======================================================== */}
      {/* BOTTOM: SINGLE CLEAN AUTHENTICATION ENTRY               */}
      {/* ======================================================== */}
      <div className="flex flex-col items-center gap-3 w-full">
        {activeUser ? (
          /* Single Logout Button */
          <div className="relative group w-full flex items-center justify-center">
            <button
              type="button"
              onClick={handleSignOutClick}
              className="relative flex h-11 w-11 items-center justify-center rounded-2xl text-slate-400 hover:bg-red-50 hover:text-red-500 transition-all cursor-pointer border border-transparent hover:border-red-100"
              aria-label="Sign Out"
              title="Sign Out"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>

            {/* Tooltip */}
            <div className="absolute left-full ml-3 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg shadow-md whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
              <div className="font-extrabold text-white">Sign Out</div>
              <div className="text-[10px] text-slate-400 capitalize">
                {activeUser.name || roleMeta?.label}
              </div>
            </div>
          </div>
        ) : (
          /* Single Login Button When Signed Out */
          <div className="relative group w-full flex items-center justify-center">
            <button
              type="button"
              onClick={handleOpenLogin}
              className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-50 text-slate-500 hover:bg-orange-50 hover:text-orange-500 transition-all cursor-pointer border border-slate-200/80 shadow-2xs"
              aria-label="Account Login"
              title="Sign In (Super Admin / Shop Admin / Staff)"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </button>

            {/* Tooltip */}
            <div className="absolute left-full ml-3 px-3 py-1.5 bg-slate-900 text-white text-xs font-semibold rounded-lg shadow-md whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
              <div className="font-extrabold text-white">Sign In</div>
              <div className="text-[10px] text-slate-400">Super Admin • Shop Admin • Staff</div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
