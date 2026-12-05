import { useState, useEffect } from 'react';

export default function POSHeader({
  serviceType,
  setServiceType,
  tableNumber,
  setTableNumber,
  tables = [],
  orderHistoryCount,
  onOpenHistory,
  onOpenMenuManagement,
  backendStatus,
  isAdminLoggedIn = false,
  adminUser = null,
  onOpenAdminLogin,
  onOpenAdminDashboard,
  onAdminLogout,
}) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedTime = currentTime.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const isOnline = backendStatus === 'Connected' || backendStatus.includes('Online');

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 border-b border-slate-200 bg-white px-3 sm:px-5 py-2 sm:py-2.5 shadow-xs max-w-full">
      {/* Brand & Service Mode Toggle */}
      <div className="flex flex-wrap items-center gap-2.5 sm:gap-5">
        {/* Brand */}
        <div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900">
              NexPOS
            </span>
            <span className="hidden sm:inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase bg-orange-50 text-orange-700 border border-orange-200">
              POS
            </span>
          </div>
          <p className="text-[10px] sm:text-[11px] font-medium text-slate-500">
            Smart Counter &amp; Billing
          </p>
        </div>

        {/* Order Mode Switcher (Takeaway vs Dine In) */}
        <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-0.5">
          <button
            type="button"
            className={`cursor-pointer inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              serviceType === 'Takeaway'
                ? 'bg-orange-500 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            onClick={() => setServiceType('Takeaway')}
          >
            Takeaway
          </button>

          <button
            type="button"
            className={`cursor-pointer inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              serviceType === 'Dine in'
                ? 'bg-orange-500 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            onClick={() => setServiceType('Dine in')}
          >
            Dine In
          </button>

          {serviceType === 'Dine in' && (
            <div className="ml-1 flex items-center gap-1.5 border-l border-slate-300 pl-2 text-xs font-medium text-slate-700">
              <span className="hidden sm:inline">Table:</span>
              <select
                value={tables.some((t) => t.name === tableNumber) ? tableNumber : tables[0]?.name || ''}
                onChange={(e) => setTableNumber(e.target.value)}
                className="cursor-pointer h-7 rounded border border-slate-300 bg-white px-1.5 text-xs font-medium text-slate-900 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              >
                {tables.length === 0 ? (
                  <option value="">No active tables</option>
                ) : (
                  tables.map((tbl) => (
                    <option key={tbl._id || tbl.id || tbl.name} value={tbl.name}>
                      {tbl.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Header Actions & Status */}
      <div className="flex items-center gap-2">
        {/* Live Clock */}
        <div className="hidden md:flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 h-8 text-xs font-medium text-slate-600">
          <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{formattedTime}</span>
        </div>

        {/* Order History / Reprint KOT */}
        <button
          type="button"
          onClick={onOpenHistory}
          className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 h-8 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          title="View recent orders and reprint KOT receipts"
        >
          <span>Past Orders</span>
          {orderHistoryCount > 0 && (
            <span className="rounded bg-slate-100 border border-slate-200 px-1 py-0.2 text-[10px] font-bold text-slate-700">
              {orderHistoryCount}
            </span>
          )}
        </button>

        {/* Menu Management Option on Billing Page */}
        {onOpenMenuManagement && (
          <button
            type="button"
            onClick={onOpenMenuManagement}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 h-8 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            title="Open Menu Management (Add items, modify prices, toggle stock)"
          >
            <span>Menu Management</span>
          </button>
        )}

        {/* Admin Session Controls */}
        {isAdminLoggedIn ? (
          <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 p-0.5">
            <span
              className="hidden xl:inline-flex max-w-[130px] items-center gap-1 truncate rounded bg-white border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700"
              title={adminUser?.email || 'Admin'}
            >
              <span className="truncate">{adminUser?.email || 'Admin'}</span>
            </span>
            <button
              type="button"
              className="cursor-pointer inline-flex items-center gap-1 rounded bg-orange-500 px-2.5 h-7 text-xs font-medium text-white shadow-xs transition-colors hover:bg-orange-600"
              onClick={onOpenAdminDashboard}
              title="Open Admin Dashboard"
            >
              Dashboard
            </button>
            <button
              type="button"
              className="cursor-pointer rounded border border-rose-200 bg-white px-2 h-7 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
              onClick={onAdminLogout}
              title="Logout of Admin"
            >
              Logout
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 h-8 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
            onClick={onOpenAdminLogin}
            title="Sign in as Administrator"
          >
            <span>Admin Login</span>
          </button>
        )}

        {/* Backend Connectivity Status Dot */}
        <div
          className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 pl-0.5"
          title={`Backend: ${backendStatus}`}
        >
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              isOnline ? 'bg-emerald-500 shadow-sm shadow-emerald-500' : 'bg-amber-400'
            }`}
          />
          <span className="text-[11px] hidden lg:inline">{backendStatus}</span>
        </div>
      </div>
    </header>
  );
}
