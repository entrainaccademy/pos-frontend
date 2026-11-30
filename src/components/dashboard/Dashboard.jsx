import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';

/**
 * Dashboard
 * Clean responsive dashboard following the reference dashboard design.
 */
export default function Dashboard({
  user,
  stats,
  isLoading = false,
  onRefresh,
  onSwitchToPOS,
  onNavigateTab,
  onLogout,
  brandName = 'LithosPOS',
  activeTab = 'overview',
  children = null,
}) {
  // Navigation tabs
  const [activeNavTab, setActiveNavTab] = useState(activeTab === 'reports' ? 'reports' : 'dashboard');
  const [revenuePeriod, setRevenuePeriod] = useState('week'); // 'week' | 'month'
  const [channelFilter, setChannelFilter] = useState('today'); // 'today' | 'week' | 'month'
  const [showChannelDropdown, setShowChannelDropdown] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Hover-to-expand and Pin state
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const hoverTimeoutRef = useRef(null);

  const isExpanded = isPinned || isHovered;
  const isSidebarCollapsed = !isExpanded;

  const handleMouseEnter = useCallback(() => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setIsHovered(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    hoverTimeoutRef.current = setTimeout(() => {
      setIsHovered(false);
    }, 150);
  }, []);

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  // Expandable group state (Strict Requirements 9 & 10)
  const [expandedGroups, setExpandedGroups] = useState({
    items: true,
    users: false,
    inventory: false,
  });

  // Automatically expand parent group when a submenu page is active (Strict Requirement 7)
  useEffect(() => {
    const isInvPath = typeof window !== 'undefined' && [
      '/purchase-orders',
      '/purchase-returns',
      '/suppliers',
      '/stock-on-hand',
      '/stock-integrity',
      '/stock-movements',
      '/stock-transfers',
      '/stock-adjustments',
    ].includes(window.location.pathname.toLowerCase().replace(/\/+$/, ''));

    const isItemPath = typeof window !== 'undefined' && [
      '/items',
      '/menu-import',
      '/categories',
      '/units',
      '/brands',
      '/price-book',
      '/menus',
      '/modifiers',
      '/discount-charges',
      '/recipes',
    ].includes(window.location.pathname.toLowerCase().replace(/\/+$/, ''));

    if (activeTab === 'items' || activeTab.startsWith('items_') || isItemPath) {
      setExpandedGroups((prev) => ({ ...prev, items: true }));
    } else if (activeTab === 'users' || activeTab.startsWith('users_')) {
      setExpandedGroups((prev) => ({ ...prev, users: true }));
    } else if (activeTab === 'inventory' || activeTab.startsWith('inv_') || isInvPath) {
      setExpandedGroups((prev) => ({ ...prev, inventory: true }));
    }
  }, [activeTab]);

  const toggleGroup = useCallback((groupId) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  }, []);

  // Keep activeNavTab synchronized with activeTab
  useEffect(() => {
    if (activeTab === 'reports') {
      setActiveNavTab('reports');
    } else if (activeTab === 'overview' || activeTab === 'dashboard') {
      setActiveNavTab('dashboard');
    }
  }, [activeTab]);

  const isItemActive = useCallback((tabId) => {
    if (tabId === 'overview' || tabId === 'dashboard') {
      return (
        (!activeTab || activeTab === 'overview' || activeTab === 'dashboard') &&
        activeNavTab === 'dashboard'
      );
    }
    return activeTab === tabId;
  }, [activeTab, activeNavTab]);

  const isTabActive = isItemActive;

  const isGroupHeaderActive = useCallback((group) => {
    if (group.id === 'dashboard') {
      return (!activeTab || activeTab === 'overview' || activeTab === 'dashboard') && activeNavTab === 'dashboard';
    }
    if (group.type === 'single') {
      return activeTab === group.id;
    }
    if (group.id === 'items') {
      const isItemPath = typeof window !== 'undefined' && [
        '/items',
        '/menu-import',
        '/categories',
        '/units',
        '/brands',
        '/price-book',
        '/menus',
        '/modifiers',
        '/discount-charges',
        '/recipes',
      ].includes(window.location.pathname.toLowerCase().replace(/\/+$/, ''));
      return activeTab === 'items' || activeTab.startsWith('items_') || isItemPath;
    }
    if (group.id === 'users') {
      return activeTab === 'users' || activeTab.startsWith('users_');
    }
    if (group.id === 'inventory') {
      const isInvPath = typeof window !== 'undefined' && [
        '/purchase-orders',
        '/purchase-returns',
        '/suppliers',
        '/stock-on-hand',
        '/stock-integrity',
        '/stock-movements',
        '/stock-transfers',
        '/stock-adjustments',
      ].includes(window.location.pathname.toLowerCase().replace(/\/+$/, ''));
      return activeTab === 'inventory' || activeTab.startsWith('inv_') || isInvPath;
    }
    return false;
  }, [activeTab, activeNavTab]);

  // Combined Final Sidebar Structure (Strict Requirement 10)
  const menuGroups = useMemo(() => [
    {
      id: 'dashboard',
      label: 'Dashboard',
      type: 'single',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      ),
    },
    {
      id: 'items',
      label: 'Items',
      type: 'expandable',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4m14-5l-4-4m-8 4l4-4m8 10l-4 4m-8-4l4 4" />
        </svg>
      ),
      subItems: [
        { id: 'items_all', subTab: 'items', label: 'Items', path: '/items' },
        { id: 'items_ai_import', subTab: 'ai_import', label: 'Menu Import (AI)', path: '/menu-import' },
        { id: 'items_categories', subTab: 'categories', label: 'Categories', path: '/categories' },
        { id: 'items_units', subTab: 'units', label: 'Units', path: '/units' },
        { id: 'items_brands', subTab: 'brands', label: 'Brands', path: '/brands' },
        { id: 'items_pricebook', subTab: 'pricebook', label: 'Price Book', path: '/price-book' },
        { id: 'items_menus', subTab: 'menus', label: 'Menus', path: '/menus' },
        { id: 'items_modifier', subTab: 'modifier', label: 'Modifier', path: '/modifiers' },
        { id: 'items_discounts', subTab: 'discounts', label: 'Discount/Charges', path: '/discount-charges' },
        { id: 'items_recipes', subTab: 'recipes', label: 'Recipes', path: '/recipes' },
      ],
    },
       {
      id: 'inventory',
      label: 'Inventory',
      type: 'expandable',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      ),
      subItems: [
        { id: 'inv_po', subTab: 'purchases', label: 'Purchase Orders', path: '/purchase-orders' },
        { id: 'inv_returns', subTab: 'returns', label: 'Purchase Returns', path: '/purchase-returns' },
        { id: 'inv_suppliers', subTab: 'suppliers', label: 'Suppliers', path: '/suppliers' },
        { id: 'inv_onhand', subTab: 'overview', label: 'Stock on Hand', path: '/stock-on-hand' },
        { id: 'inv_integrity', subTab: 'integrity', label: 'Stock Integrity', path: '/stock-integrity' },
        { id: 'inv_movements', subTab: 'movements', label: 'Stock Movements', path: '/stock-movements' },
        { id: 'inv_transfers', subTab: 'transfers', label: 'Stock Transfers', path: '/stock-transfers' },
        { id: 'inv_adjustments', subTab: 'wastage', label: 'Stock Adjustments', path: '/stock-adjustments' },
      ],
    },
    {
      id: 'orders',
      label: 'Orders',
      type: 'single',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
        </svg>
      ),
    },
    {
      id: 'customers',
      label: 'Customers',
      type: 'single',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      ),
    },
    {
      id: 'users',
      label: 'Users',
      type: 'expandable',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
          <circle cx="9" cy="7" r="4" strokeWidth={1.8} />
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 11l2 2 4-4" />
        </svg>
      ),
      subItems: [
        { id: 'users_list', subTab: 'users', label: 'Users' },
        { id: 'users_roles', subTab: 'roles', label: 'Roles' },
      ],
    },
    {
      id: 'staff',
      label: 'Staff',
      type: 'single',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V4a2 2 0 114 0v2m-4 0c0 1.105.895 2 2 2s2-.895 2-2m-7 8h10" />
        </svg>
      ),
    },
 
    {
      id: 'expenses',
      label: 'Expenses',
      type: 'single',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      ),
    },
    {
      id: 'reports',
      label: 'Reports',
      type: 'single',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      id: 'settings',
      label: 'Settings',
      type: 'single',
      icon: (
        <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
  ], []);

  // Keyboard shortcut: Cmd+K / Ctrl+K opens Ask AI
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setShowAiModal((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Format today's date matching screenshot: "Friday, November 27, 2026"
  const formattedDate = useMemo(() => {
    try {
      const now = new Date();
      return new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }).format(now);
    } catch {
      return 'Friday, November 27, 2026';
    }
  }, []);

  // Format user display name (e.g. Kasim)
  const userName = useMemo(() => {
    if (user?.name) {
      return user.name.split(' ')[0];
    }
    return 'Kasim';
  }, [user]);

  // Extract Lithos metrics from backend payload or provide safe defaults
  const lStats = stats?.lithosStats || {};

  // Card 1: Today's Revenue
  const todayRev = lStats.todayRevenue || {
    total: stats?.kpis?.todaySales || stats?.todaySales || 0,
    dineIn: 0,
    homeDelivery: 0,
    takeaway: stats?.kpis?.todaySales || stats?.todaySales || 0,
    growthPercent: stats?.todayComparison || 0,
  };

  // Card 2: Orders
  const ordersMetric = lStats.orders || {
    total: stats?.kpis?.todayOrdersCount || stats?.todayOrders || 0,
    completed: stats?.kpis?.todayOrdersCount || stats?.todayOrders || 0,
    active: stats?.kpis?.pendingOrdersCount || 0,
    cancelled: 0,
    growthPercent: 0,
  };

  // Card 3: Covers
  const coversMetric = lStats.covers || {
    total: ordersMetric.total,
    revPerCover: ordersMetric.total > 0 ? Math.round(todayRev.total / ordersMetric.total) : 0,
    peakHour: '—',
    growthPercent: 0,
  };

  // Card 4: Table Turnover
  const tableTurnover = lStats.tableTurnover || {
    rate: '0x',
    avgTime: ordersMetric.total > 0 ? '25 min' : '0 min',
    tablesUsed: '0/0',
    growthPercent: 0,
  };

  // Card 5: Online Orders
  const onlineOrders = lStats.onlineOrders || {
    total: 0,
    revenue: 0,
    avgPrepTime: '0 min',
    percentage: 0,
    growthPercent: 0,
  };

  // Revenue 7-Day Chart data
  const revenue7Days = useMemo(() => {
    if (lStats.revenueLast7Days?.days && lStats.revenueLast7Days.days.length > 0) {
      return lStats.revenueLast7Days.days;
    }
    // Fallback: 7 days with zero values
    const days = ['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
    return days.map((d, i) => ({
      day: d,
      revenue: 0,
      orders: 0,
      isToday: i === days.length - 1,
    }));
  }, [lStats]);

  // Calculate chart points for SVG Area/Line Chart
  const chartMax = useMemo(() => {
    const maxVal = Math.max(...revenue7Days.map((d) => d.revenue || 0), 0);
    return maxVal > 0 ? maxVal * 1.25 : 100;
  }, [revenue7Days]);

  // Channel Performance
  const channelData = useMemo(() => {
    if (lStats.channelPerformance?.channels) {
      return lStats.channelPerformance;
    }
    return {
      totalRevenue: todayRev.total,
      channelsCount: todayRev.total > 0 ? 1 : 0,
      channels: [
        { id: 'dine_in', name: 'Dine-In', revenue: todayRev.dineIn || 0, percentage: 0, color: '#3B82F6' },
        { id: 'takeaway', name: 'Takeaway', revenue: todayRev.takeaway || 0, percentage: 0, color: '#F97316' },
        { id: 'home_delivery', name: 'Home Delivery', revenue: todayRev.homeDelivery || 0, percentage: 0, color: '#10B981' },
      ],
    };
  }, [lStats, todayRev]);

  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-[#F4F5F7] text-slate-800'} font-sans flex flex-col antialiased transition-colors duration-200`}>
      {/* ============================================================== */}
      {/* 1. TOP HEADER NAVIGATION BAR                                   */}
      {/* ============================================================== */}
      <header className={`sticky top-0 z-40 flex items-center justify-between border-b px-4 sm:px-6 py-2.5 transition-colors ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80 shadow-2xs'}`}>
        {/* Left: Brand Logo */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onSwitchToPOS}
            className="flex items-center gap-2 cursor-pointer group focus:outline-none"
            title="Open POS Register"
          >
            {/* Lithos Style Logo Mark */}
            <div className="flex items-center gap-1.5">
              <svg className="w-7 h-7 text-orange-500" viewBox="0 0 32 32" fill="none">
                <path
                  d="M6 10C6 7.79086 7.79086 6 10 6H14C16.2091 6 18 7.79086 18 10V12H10C7.79086 12 6 10.2091 6 10Z"
                  fill="#F97316"
                />
                <path
                  d="M14 16H22C24.2091 16 26 17.7909 26 20C26 22.2091 24.2091 24 22 24H10C7.79086 24 6 22.2091 6 20V16H14Z"
                  fill="#0F172A"
                />
                <circle cx="23" cy="9" r="3" fill="#F97316" />
              </svg>
              <span className={`text-xl font-extrabold tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                <span className="text-orange-500">pos</span>
              </span>
            </div>
          </button>
        </div>

        {/* Center: Top Segmented Pill Navigation */}
        <nav className={`hidden md:flex items-center gap-1 p-1 rounded-full border ${isDarkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-100/80 border-slate-200/60'}`}>
          {activeTab === 'items' || activeTab.startsWith('items_') ? (
            <button
              type="button"
              className="px-5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer bg-white text-slate-900 shadow-xs relative"
            >
              <span>Items</span>
              <span className="absolute bottom-0.5 left-1/2 transform -translate-x-1/2 w-4 h-0.5 bg-orange-500 rounded-full" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setActiveNavTab('dashboard');
                if (onNavigateTab) onNavigateTab('overview');
              }}
              className={`px-4 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
                activeNavTab === 'dashboard'
                  ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setActiveNavTab('reports');
              if (onNavigateTab) onNavigateTab('reports');
            }}
            className={`px-4 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
              activeNavTab === 'reports'
                ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Reports
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveNavTab('ai');
              setShowAiModal(true);
            }}
            className={`px-4 py-1.5 rounded-md text-xs font-medium transition-all cursor-pointer ${
              activeNavTab === 'ai'
                ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            AI Insights
          </button>
        </nav>

        {/* Right: Utility Icons */}
        <div className="flex items-center gap-2">
          {/* Theme Toggle Button (Sun/Moon) */}
          <button
            type="button"
            onClick={() => setIsDarkMode(!isDarkMode)}
            className={`h-8 w-8 rounded-md flex items-center justify-center transition-colors cursor-pointer border ${
              isDarkMode
                ? 'bg-slate-800 border-slate-700 text-amber-400'
                : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
            title="Toggle Light / Dark Mode"
          >
            {isDarkMode ? (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </button>

          {/* Refresh Sales & Metrics Button */}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className={`h-9 w-9 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer ${
                isDarkMode ? 'hover:bg-slate-800 text-slate-400' : ''
              }`}
              title="Refresh Sales & Metrics"
            >
              <svg
                className={`w-4 h-4 ${isLoading ? 'animate-spin text-orange-500' : ''}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            </button>
          )}

          {/* Search Icon Button */}
          <button
            type="button"
            onClick={() => setShowSearchModal(true)}
            className={`h-9 w-9 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer ${isDarkMode ? 'hover:bg-slate-800 text-slate-400' : ''}`}
            title="Search Orders or Menu"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>

          {/* Notification Bell */}
          <button
            type="button"
            onClick={() => setShowNotifModal(true)}
            className={`relative h-9 w-9 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer ${isDarkMode ? 'hover:bg-slate-800 text-slate-400' : ''}`}
            title="Notifications"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-orange-500 ring-2 ring-white" />
          </button>

          {/* User Profile Avatar */}
          <div className="relative group">
            <button
              type="button"
              className="flex items-center gap-1.5 focus:outline-none cursor-pointer"
              title={`${user?.name || 'Kasim'} (${user?.role || 'Manager'})`}
            >
              <div className="h-9 w-9 rounded-full overflow-hidden border-2 border-orange-400 bg-orange-100 flex items-center justify-center text-xs font-black text-orange-700 shadow-2xs">
                {user?.name ? user.name.slice(0, 2).toUpperCase() : 'KA'}
              </div>
            </button>
          </div>
        </div>
      </header>

      {/* ============================================================== */}
      {/* 2. BODY SHELL: SLIM ROUNDED SIDEBAR + MAIN CONTENT             */}
      {/* ============================================================== */}
      <div className="flex flex-1 min-w-0 relative">
        {/* ============================================================== */}
        {/* 2. EXPANDABLE LITHOS SIDEBAR (STRICT REQS 9 & 10)              */}
        {/* ============================================================== */}
        {/* Outer spacer keeping stable layout slot (w-16 when unpinned, w-64 when pinned) */}
        <div
          className={`shrink-0 hidden sm:block relative transition-[width] duration-300 ease-in-out ${
            isPinned ? 'w-64' : 'w-16'
          }`}
        >
          <aside
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            className={`sticky top-[57px] h-[calc(100vh-57px)] z-30 border-r select-none flex flex-col justify-between transition-[width,box-shadow,padding] duration-300 ease-in-out ${
              isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200/80'
            } ${
              isExpanded
                ? 'w-64 shadow-2xl py-3.5 px-3'
                : 'w-16 shadow-none py-4 px-2'
            }`}
          >
            {/* Scrollable Navigation Area */}
            <div
              className={`flex-1 overflow-y-auto scrollbar-thin ${
                isExpanded ? 'space-y-1.5 pr-1' : 'space-y-2 flex flex-col items-center pr-0'
              }`}
            >
              {/* Header row with Pin toggle when expanded */}
              {isExpanded && (
                <div className="flex items-center justify-between pb-2 px-1 border-b border-slate-100 mb-1">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider pl-1">
                    Navigation
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsPinned(!isPinned)}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer text-xs ${
                      isPinned
                        ? 'bg-orange-50 text-orange-600 hover:bg-orange-100'
                        : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                    }`}
                    title={isPinned ? 'Sidebar Pinned (click to enable auto-collapse on hover)' : 'Pin sidebar open'}
                  >
                    <svg
                      className="w-3.5 h-3.5"
                      viewBox="0 0 24 24"
                      fill={isPinned ? 'currentColor' : 'none'}
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M16 4v4l2 3v2h-7v7l-1 1-1-1v-7H4V11l2-3V4a1 1 0 011-1h8a1 1 0 011 1z"
                      />
                    </svg>
                  </button>
                </div>
              )}

            {menuGroups.map((group) => {
              const isExp = expandedGroups[group.id];
              const isHeaderActive = isGroupHeaderActive(group);

              // Single (non-expandable) parent item
              if (group.type === 'single') {
                const isSingleActive = isItemActive(group.id);
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => {
                      if (group.id === 'dashboard') {
                        setActiveNavTab('dashboard');
                        if (onNavigateTab) onNavigateTab('overview');
                      } else {
                        if (onNavigateTab) onNavigateTab(group.id);
                      }
                    }}
                    className={`w-full flex items-center gap-2.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      isSidebarCollapsed ? 'h-9 w-9 justify-center p-0 mx-auto' : 'px-3 py-2'
                    } ${
                      isSingleActive
                        ? 'bg-orange-500 text-white shadow-xs'
                        : isDarkMode
                        ? 'text-slate-300 hover:bg-slate-800'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                    title={group.label}
                  >
                    <span className={isSingleActive ? 'text-white' : 'text-slate-500'}>
                      {group.icon}
                    </span>
                    {!isSidebarCollapsed && <span className="truncate">{group.label}</span>}
                  </button>
                );
              }

              // Expandable parent item (Items, Users, Inventory)
              return (
                <div key={group.id} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (isSidebarCollapsed) {
                        setIsHovered(true);
                        setExpandedGroups((prev) => ({ ...prev, [group.id]: true }));
                      } else {
                        toggleGroup(group.id);
                      }
                    }}
                    className={`w-full flex items-center justify-between rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      isSidebarCollapsed ? 'h-9 w-9 justify-center p-0 mx-auto' : 'px-3 py-2'
                    } ${
                      isHeaderActive && !isExp
                        ? 'bg-orange-500 text-white shadow-xs'
                        : isHeaderActive && isExp
                        ? 'bg-slate-100 text-slate-900 font-semibold'
                        : isDarkMode
                        ? 'text-slate-300 hover:bg-slate-800'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                    title={group.label}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={isHeaderActive && !isExp ? 'text-white' : 'text-slate-500'}>
                        {group.icon}
                      </span>
                      {!isSidebarCollapsed && <span className="truncate">{group.label}</span>}
                    </div>
                    {!isSidebarCollapsed && (
                      <svg
                        className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 shrink-0 ${
                          isExp ? 'rotate-180' : 'rotate-0'
                        }`}
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth={2}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                      </svg>
                    )}
                  </button>

                  {/* Expandable Submenu matching reference screenshot */}
                  {!isSidebarCollapsed && isExp && (
                    <div className="flex flex-col py-0.5 pl-5 space-y-0.5">
                      {group.subItems.map((sub) => {
                        const isSubActive =
                          activeTab === sub.id ||
                          (sub.path &&
                            typeof window !== 'undefined' &&
                            window.location.pathname.toLowerCase().replace(/\/+$/, '') === sub.path);
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              if (onNavigateTab) onNavigateTab(sub.id, sub.subTab, sub.path);
                            }}
                            className={`w-full flex items-center gap-2 py-1.5 px-2.5 rounded-md text-xs transition-colors text-left cursor-pointer ${
                              isSubActive
                                ? 'text-orange-600 font-semibold bg-orange-50'
                                : isDarkMode
                                ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                isSubActive ? 'bg-orange-500' : 'bg-slate-300'
                              }`}
                            />
                            <span className="truncate">{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom Utility Actions: POS Counter, Logout */}
          <div className="pt-2 border-t border-slate-200 flex flex-col gap-1 w-full">
            <button
              type="button"
              onClick={onSwitchToPOS}
              className={`w-full flex items-center gap-2.5 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer ${
                isSidebarCollapsed ? 'h-9 w-9 justify-center p-0 mx-auto' : 'px-3 py-2'
              }`}
              title="Open POS Register Counter"
            >
              <svg className="w-4 h-4 text-slate-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              {!isSidebarCollapsed && <span>Back to POS</span>}
            </button>

            <button
              type="button"
              onClick={onLogout}
              className={`w-full flex items-center gap-2.5 rounded-md text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer ${
                isSidebarCollapsed ? 'h-9 w-9 justify-center p-0 mx-auto' : 'px-3 py-2'
              }`}
              title="Sign Out"
            >
              <svg className="w-4 h-4 text-rose-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              {!isSidebarCollapsed && <span>Sign Out</span>}
            </button>
          </div>
        </aside>
      </div>

        {/* Main Dashboard Content Area */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 space-y-6 w-full">
          {children && activeTab !== 'overview' && activeTab !== 'dashboard' ? (
            children
          ) : (
            <>
              {/* ============================================================== */}
              {/* 3. GREETING & DATE HEADER                                      */}
          {/* ============================================================== */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span>{formattedDate}</span>
            </div>

            <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
              Good morning, <span className="capitalize">{userName}</span>
            </h1>

            <p className={`text-xs sm:text-sm ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Heres whats happening at <span className="font-bold text-slate-800">your restaurant</span> today.
            </p>
          </div>

          {/* ============================================================== */}
          {/* 4. 5 DASHBOARD STATISTICS CARDS IN ONE HORIZONTAL ROW          */}
          {/* ============================================================== */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
            {/* ---------------- CARD 1: TODAY'S REVENUE ---------------- */}
            <div className={`rounded-lg p-3.5 border transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-2xs'}`}>
              <div className="flex items-start justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Today's Revenue
                </span>
                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ▲ {todayRev.growthPercent || 0}%
                </span>
              </div>

              <div className={`text-2xl font-bold font-mono my-1 tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                ₹{(Number(todayRev.total) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>

              <div className="grid grid-cols-3 gap-1 pt-2 border-t border-slate-100 text-left">
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Dine-In</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    ₹{(Number(todayRev.dineIn) || 0).toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Delivery</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    ₹{(Number(todayRev.homeDelivery) || 0).toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Takeaway</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    ₹{(Number(todayRev.takeaway) || 0).toFixed(2)}
                  </div>
                </div>
              </div>
            </div>

            {/* ---------------- CARD 2: ORDERS ---------------- */}
            <div className={`rounded-lg p-3.5 border transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-2xs'}`}>
              <div className="flex items-start justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Orders
                </span>
                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ▲ {ordersMetric.growthPercent || 0}%
                </span>
              </div>

              <div className={`text-2xl font-bold font-mono my-1 tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                {ordersMetric.total || 0}
              </div>

              <div className="grid grid-cols-3 gap-1 pt-2 border-t border-slate-100 text-left">
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Done</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    {ordersMetric.completed || 0}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Active</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    {ordersMetric.active || 0}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Cancelled</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    {ordersMetric.cancelled || 0}
                  </div>
                </div>
              </div>
            </div>

            {/* ---------------- CARD 3: COVERS ---------------- */}
            <div className={`rounded-lg p-3.5 border transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-2xs'}`}>
              <div className="flex items-start justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Covers
                </span>
                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ▲ {coversMetric.growthPercent || 0}%
                </span>
              </div>

              <div className={`text-2xl font-bold font-mono my-1 tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                {coversMetric.total || 0}
              </div>

              <div className="grid grid-cols-2 gap-1 pt-2 border-t border-slate-100 text-left">
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Rev / Cover</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    ₹{(Number(coversMetric.revPerCover) || 0).toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Peak Hour</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    {coversMetric.peakHour || '—'}
                  </div>
                </div>
              </div>
            </div>

            {/* ---------------- CARD 4: TABLE TURNOVER ---------------- */}
            <div className={`rounded-lg p-3.5 border transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-2xs'}`}>
              <div className="flex items-start justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Table Turnover
                </span>
                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ▲ {tableTurnover.growthPercent || 0}x
                </span>
              </div>

              <div className={`text-2xl font-bold font-mono my-1 tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                {tableTurnover.rate || '0x'}
              </div>

              <div className="grid grid-cols-2 gap-1 pt-2 border-t border-slate-100 text-left">
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Avg Time</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    {tableTurnover.avgTime || '0 min'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Tables Used</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    {tableTurnover.tablesUsed || '0/0'}
                  </div>
                </div>
              </div>
            </div>

            {/* ---------------- CARD 5: ONLINE ORDERS ---------------- */}
            <div className={`rounded-lg p-3.5 border transition-all ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-2xs'}`}>
              <div className="flex items-start justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Online Orders
                </span>
                <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  ▲ {onlineOrders.growthPercent || 0}%
                </span>
              </div>

              <div className={`text-2xl font-bold font-mono my-1 tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                {onlineOrders.total || 0}
              </div>

              <div className="grid grid-cols-3 gap-1 pt-2 border-t border-slate-100 text-left">
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Revenue</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    ₹{(Number(onlineOrders.revenue) || 0).toFixed(0)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Avg Prep</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    {onlineOrders.avgPrepTime || '0 min'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-medium text-slate-400 uppercase">Share</div>
                  <div className={`text-xs font-semibold mt-0.5 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                    {onlineOrders.percentage || 0}%
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* 5. MAIN LOWER SECTIONS: REVENUE CHART + CHANNEL PERFORMANCE    */}
          {/* ============================================================== */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* ---------------- LEFT SECTION (8 COLS): REVENUE GRAPH ---------------- */}
            <div className={`lg:col-span-8 rounded-lg p-4 border transition-all flex flex-col justify-between ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-2xs'}`}>
              {/* Header with Switcher */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h3 className={`text-sm font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                    Revenue · Last 7 Days
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">Daily register sales comparison</p>
                </div>

                {/* This Week / This Month Toggle Pill */}
                <div className={`flex items-center p-0.5 rounded-md border ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'}`}>
                  <button
                    type="button"
                    onClick={() => setRevenuePeriod('week')}
                    className={`cursor-pointer px-3 py-1 rounded-sm text-xs font-medium transition-colors ${
                      revenuePeriod === 'week'
                        ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    This Week
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevenuePeriod('month')}
                    className={`cursor-pointer px-3 py-1 rounded-sm text-xs font-medium transition-colors ${
                      revenuePeriod === 'month'
                        ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    This Month
                  </button>
                </div>
              </div>

              {/* Chart SVG Rendering Area matching screenshot */}
              <div className="relative pt-6 pb-2 w-full h-64 sm:h-72">
                {/* Horizontal Guide Lines */}
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none pb-8">
                  {[2, 1, 1, 1, 0].map((val, idx) => (
                    <div key={idx} className="flex items-center gap-3 w-full">
                      <span className="text-[11px] font-medium text-slate-300 w-6 text-right">
                        ₹{val}
                      </span>
                      <div className="h-px bg-slate-100 flex-1 w-full" />
                    </div>
                  ))}
                </div>

                {/* SVG Area / Line Chart with Gradient */}
                <div className="relative h-full w-full pl-9 pb-6">
                  <svg className="w-full h-full overflow-visible" preserveAspectRatio="none" viewBox="0 0 700 200">
                    <defs>
                      <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.25" />
                        <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {/* Gradient Area Fill */}
                    <path
                      d={
                        revenue7Days.reduce((acc, curr, idx) => {
                          const x = (idx / 6) * 700;
                          const y = 185 - ((curr.revenue || 0) / chartMax) * 150;
                          return `${acc} L ${x} ${y}`;
                        }, `M 0 ${185 - ((revenue7Days[0]?.revenue || 0) / chartMax) * 150}`) +
                        ` L 700 185 L 0 185 Z`
                      }
                      fill="url(#revenueGradient)"
                    />

                    {/* Main Line Stroke */}
                    <path
                      d={revenue7Days.reduce((acc, curr, idx) => {
                        const x = (idx / 6) * 700;
                        const y = 185 - ((curr.revenue || 0) / chartMax) * 150;
                        return `${acc} ${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
                      }, '')}
                      fill="none"
                      stroke="#3B82F6"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Points on Line */}
                    {revenue7Days.map((curr, idx) => {
                      const x = (idx / 6) * 700;
                      const y = 185 - ((curr.revenue || 0) / chartMax) * 150;
                      return (
                        <g key={idx} className="group cursor-pointer">
                          <circle cx={x} cy={y} r="4" fill="#FFFFFF" stroke="#3B82F6" strokeWidth="2.5" />
                          <circle cx={x} cy={y} r="8" fill="#3B82F6" fillOpacity="0" className="hover:fill-opacity-20 transition-all" />
                        </g>
                      );
                    })}
                  </svg>

                  {/* X-Axis Day Labels */}
                  <div className="flex justify-between items-center pt-3 text-[11px] font-bold text-slate-400">
                    {revenue7Days.map((d, i) => (
                      <span key={i} className={d.isToday ? 'text-slate-900 font-extrabold' : ''}>
                        {d.day}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* ---------------- RIGHT SECTION (4 COLS): CHANNEL PERFORMANCE ---------------- */}
            <div className={`lg:col-span-4 rounded-lg p-4 border transition-all flex flex-col justify-between ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-2xs'}`}>
              {/* Header with Today Filter */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className={`text-sm font-bold tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  Channel Performance
                </h3>

                {/* Dropdown Filter (Today / This Week / This Month) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowChannelDropdown(!showChannelDropdown)}
                    className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
                  >
                    <span className="capitalize">{channelFilter}</span>
                    <span className="text-[10px] text-slate-400">▼</span>
                  </button>

                  {showChannelDropdown && (
                    <div className="absolute right-0 mt-1 w-32 rounded-md bg-white border border-slate-200 shadow-md py-1 z-30 text-xs">
                      {['today', 'week', 'month'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setChannelFilter(opt);
                            setShowChannelDropdown(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 font-medium hover:bg-slate-50 capitalize cursor-pointer ${channelFilter === opt ? 'font-semibold text-orange-600 bg-orange-50' : 'text-slate-700'}`}
                        >
                          {opt === 'today' ? 'Today' : opt === 'week' ? 'This Week' : 'This Month'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Subtotal Revenue */}
              <div className="flex items-baseline gap-2 py-1">
                <span className={`text-2xl font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  ₹{todayRev.total.toFixed(0)}
                </span>
                <span className="text-xs font-bold text-slate-400">Revenue</span>
              </div>

              {/* Donut Chart matching screenshot */}
              <div className="relative flex flex-col items-center justify-center py-4">
                <div className="relative h-44 w-44 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                    {/* Background circle */}
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      stroke="#F1F5F9"
                      strokeWidth="14"
                      fill="transparent"
                    />

                    {/* Channel Arcs */}
                    {todayRev.total > 0 ? (
                      <>
                        {/* Dine-in Arc */}
                        <circle
                          cx="50"
                          cy="50"
                          r="40"
                          stroke="#3B82F6"
                          strokeWidth="14"
                          fill="transparent"
                          strokeDasharray={`${(todayRev.dineIn / todayRev.total) * 251.2 || 0} 251.2`}
                          strokeDashoffset="0"
                        />
                        {/* Takeaway Arc */}
                        <circle
                          cx="50"
                          cy="50"
                          r="40"
                          stroke="#F97316"
                          strokeWidth="14"
                          fill="transparent"
                          strokeDasharray={`${(todayRev.takeaway / todayRev.total) * 251.2 || 0} 251.2`}
                          strokeDashoffset={`-${(todayRev.dineIn / todayRev.total) * 251.2 || 0}`}
                        />
                        {/* Home Delivery Arc */}
                        <circle
                          cx="50"
                          cy="50"
                          r="40"
                          stroke="#10B981"
                          strokeWidth="14"
                          fill="transparent"
                          strokeDasharray={`${(todayRev.homeDelivery / todayRev.total) * 251.2 || 0} 251.2`}
                          strokeDashoffset={`-${((todayRev.dineIn + todayRev.takeaway) / todayRev.total) * 251.2 || 0}`}
                        />
                      </>
                    ) : (
                      <circle
                        cx="50"
                        cy="50"
                        r="40"
                        stroke="#E2E8F0"
                        strokeWidth="14"
                        fill="transparent"
                      />
                    )}
                  </svg>

                  {/* Center of Donut */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className={`text-3xl font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                      {channelData.channelsCount || 0}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">
                      Channels
                    </span>
                  </div>
                </div>

                {/* Legend Breakdown */}
                <div className="w-full space-y-2 mt-4 pt-3 border-t border-slate-100 text-xs">
                  {channelData.channels.map((ch) => (
                    <div key={ch.id} className="flex items-center justify-between text-slate-600">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ch.color }} />
                        <span className="font-semibold">{ch.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">₹{Number(ch.revenue || 0).toFixed(0)}</span>
                        <span className="text-slate-400 font-medium">({ch.percentage || 0}%)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </main>
  </div>

      {/* ============================================================== */}
      {/* 6. INTERACTIVE AI INSIGHTS MODAL (ASK LIO)                     */}
      {/* ============================================================== */}
      {showAiModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
          onClick={() => setShowAiModal(false)}
        >
          <div
            className="w-full max-w-xl rounded-3xl bg-white border border-slate-200 p-6 shadow-2xl space-y-4 text-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-gradient-to-r from-[#FF5E3A] via-[#FF3B66] to-[#8A3FFC] flex items-center justify-center text-white text-sm font-bold shadow-xs">
                  ✦
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Ask Lio — Restaurant AI Assistant</h3>
                  <p className="text-[11px] text-slate-400">Live operational &amp; revenue insights powered by LithosPOS Intelligence</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="text-slate-400 hover:text-slate-700 font-bold cursor-pointer text-sm"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-md bg-orange-50/70 border border-orange-200 text-orange-950 space-y-1">
                <p className="font-semibold text-slate-900">Real-Time Performance Summary</p>
                <p className="text-slate-700 leading-relaxed">
                  Today's total revenue is <strong>₹{todayRev.total.toFixed(2)}</strong> across <strong>{ordersMetric.total}</strong> orders.
                  {todayRev.growthPercent !== 0 && ` Sales are pacing ${todayRev.growthPercent > 0 ? '+' : ''}${todayRev.growthPercent}% compared to yesterday.`}
                  {coversMetric.peakHour !== '—' && ` Peak operational hour recorded at ${coversMetric.peakHour}.`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-md border border-slate-200 bg-slate-50">
                  <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Channel Mix</span>
                  <p className="font-semibold text-slate-800 mt-1">
                    Dine-In: ₹{todayRev.dineIn.toFixed(0)} | Takeaway: ₹{todayRev.takeaway.toFixed(0)}
                  </p>
                </div>
                <div className="p-3 rounded-md border border-slate-200 bg-slate-50">
                  <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Average Order Value</span>
                  <p className="font-semibold text-slate-800 mt-1">
                    ₹{ordersMetric.total > 0 ? Math.round(todayRev.total / ordersMetric.total) : 0} / order
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="px-3 py-1.5 rounded-md bg-slate-900 text-white font-medium text-xs hover:bg-slate-800 cursor-pointer"
              >
                Close Insights
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search Modal */}
      {showSearchModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setShowSearchModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-lg bg-white border border-slate-200 p-4 shadow-lg space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
              <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                autoFocus
                placeholder="Search orders, tickets, menu items or staff..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-xs outline-none font-medium text-slate-800"
              />
              <button
                type="button"
                onClick={() => setShowSearchModal(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-xs"
              >
                ESC
              </button>
            </div>
            <div className="text-xs text-slate-400 py-3 text-center">
              Type to quickly find any ticket or catalog recipe
            </div>
          </div>
        </div>
      )}

      {/* Notifications Modal */}
      {showNotifModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4"
          onClick={() => setShowNotifModal(false)}
        >
          <div
            className="w-full max-w-md rounded-lg bg-white border border-slate-200 p-4 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
              <button
                type="button"
                onClick={() => setShowNotifModal(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-xs"
              >
                ✕
              </button>
            </div>
            <div className="py-6 text-center text-xs text-slate-400">
              No unread operational notifications for today.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export { Dashboard as LithosDashboard };
