import React, { useState, useEffect, useCallback, useRef } from 'react';
import Dashboard from '../dashboard/Dashboard';
import AiInsightsComingSoon from '../dashboard/AiInsightsComingSoon';
import { fetchManagerStats } from '../../services/api';
import {
  SOCKET_EVENTS,
  subscribeRealtimeEvents,
  onRealtimeReconnect,
  isRealtimeConnected,
} from '../../services/realtime';
import { lazyWithRetry, LazyBoundary, TabLoadingFallback } from '../../utils/lazyWithRetry';

const ManagerReports = lazyWithRetry(() => import('./ManagerReports'), 'mgr_reports');
const ManagerStaff = lazyWithRetry(() => import('./ManagerStaff'), 'mgr_staff');
const ManagerInventory = lazyWithRetry(() => import('./ManagerInventory'), 'mgr_inventory');
const ManagerExpenses = lazyWithRetry(() => import('./ManagerExpenses'), 'mgr_expenses');
const ManagerShifts = lazyWithRetry(() => import('./ManagerShifts'), 'mgr_shifts');
const ManagerNotifications = lazyWithRetry(() => import('./ManagerNotifications'), 'mgr_notif');
const ManagerSettings = lazyWithRetry(() => import('./ManagerSettings'), 'mgr_settings');
const ManagerOrders = lazyWithRetry(() => import('./ManagerOrders'), 'mgr_orders');
const ManagerTables = lazyWithRetry(() => import('./ManagerTables'), 'mgr_tables');
const ManagerCustomers = lazyWithRetry(() => import('./ManagerCustomers'), 'mgr_customers');
const ItemsManager = lazyWithRetry(() => import('../items/ItemsManager'), 'mgr_items');
const AdminUserManagement = lazyWithRetry(() => import('../AdminUserManagement'), 'mgr_users');
const MyProfilePage = lazyWithRetry(() => import('../account/MyProfilePage'), 'profile_page');
const SettingsPage = lazyWithRetry(() => import('../account/SettingsPage'), 'acct_settings');
const BillingPage = lazyWithRetry(() => import('../account/BillingPage'), 'acct_billing');
const HelpCenterPage = lazyWithRetry(() => import('../account/HelpCenterPage'), 'acct_help');
const SupportPage = lazyWithRetry(() => import('../account/SupportPage'), 'acct_support');

// Account & Management Route Maps
export const ACCOUNT_ROUTES = {
  '/profile': 'profile',
  '/settings': 'settings',
  '/billing': 'billing',
  '/help': 'help',
  '/support': 'support',
};

export const TAB_TO_ACCOUNT_ROUTE = {
  profile: '/profile',
  settings: '/settings',
  billing: '/billing',
  help: '/help',
  support: '/support',
};

// Items Route Maps for direct URL access, refresh & history navigation
export const ITEMS_ROUTES = {
  '/items': 'items_all',
  '/menu-import': 'items_ai_import',
  '/categories': 'items_categories',
  '/units': 'items_units',
  '/brands': 'items_brands',
  '/price-book': 'items_pricebook',
  '/menus': 'items_menus',
  '/modifiers': 'items_modifier',
  '/discount-charges': 'items_discounts',
  '/recipes': 'items_recipes',
};

export const TAB_TO_ITEMS_ROUTE = {
  items: '/items',
  items_all: '/items',
  items_ai_import: '/menu-import',
  items_categories: '/categories',
  items_units: '/units',
  items_brands: '/brands',
  items_pricebook: '/price-book',
  items_menus: '/menus',
  items_modifier: '/modifiers',
  items_discounts: '/discount-charges',
  items_recipes: '/recipes',
};

// Inventory Route Maps for direct URL access, refresh & history navigation
export const INVENTORY_ROUTES = {
  '/purchase-orders': 'inv_po',
  '/purchase-returns': 'inv_returns',
  '/suppliers': 'inv_suppliers',
  '/stock-on-hand': 'inv_onhand',
  '/stock-integrity': 'inv_integrity',
  '/stock-movements': 'inv_movements',
  '/stock-transfers': 'inv_transfers',
  '/stock-adjustments': 'inv_adjustments',
};

export const TAB_TO_INVENTORY_ROUTE = {
  inv_po: '/purchase-orders',
  inv_returns: '/purchase-returns',
  inv_suppliers: '/suppliers',
  inv_onhand: '/stock-on-hand',
  inv_integrity: '/stock-integrity',
  inv_movements: '/stock-movements',
  inv_transfers: '/stock-transfers',
  inv_adjustments: '/stock-adjustments',
};

export const getTabFromPath = () => {
  if (typeof window === 'undefined') return 'overview';
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (path === '/ai-insights' || path.startsWith('/ai-insights/')) {
    return 'ai_insights';
  }
  if (path === '/reports' || path.startsWith('/reports/')) {
    return 'reports';
  }
  if (ACCOUNT_ROUTES[path]) {
    return ACCOUNT_ROUTES[path];
  }
  if (ITEMS_ROUTES[path]) {
    return ITEMS_ROUTES[path];
  }
  if (INVENTORY_ROUTES[path]) {
    return INVENTORY_ROUTES[path];
  }
  return 'overview';
};

export default function ManagerDashboard({
  managerUser,
  token,
  products = [],
  onProductCreated,
  onProductUpdated,
  onRecipesChanged,
  onSwitchToPOS,
  onLogout,
  onReprintOrder,
  onSettingsSaved,
  settings = {},
}) {
  const [activeTab, setActiveTab] = useState(getTabFromPath);
  const [subTab, setSubTab] = useState(null);
  const [stats, setStats] = useState(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [statsError, setStatsError] = useState(null);

  // Sync activeTab with browser back/forward buttons (popstate)
  useEffect(() => {
    const handlePopState = () => {
      const tab = getTabFromPath();
      setActiveTab(tab);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const effectiveToken =
    token ||
    (typeof window !== 'undefined'
      ? localStorage.getItem('laban_manager_token') ||
        localStorage.getItem('laban_admin_token') ||
        localStorage.getItem('laban_cashier_token')
      : null) ||
    'local_counter_manager_1234';

  const loadStats = useCallback(async () => {
    setIsLoadingStats(true);
    setStatsError(null);
    try {
      let data = null;
      try {
        data = await fetchManagerStats(effectiveToken);
      } catch (innerErr) {
        // Fallback retry with default manager token if effectiveToken had auth troubles
        if (effectiveToken !== 'local_counter_manager_1234') {
          data = await fetchManagerStats('local_counter_manager_1234');
        } else {
          throw innerErr;
        }
      }
      if (data) {
        setStats(data);
      }
    } catch (err) {
      console.warn('Could not load manager statistics:', err.message);
      // Fallback: derive today's stats from locally stored orders if available
      try {
        const rawLocal = localStorage.getItem('laban_pos_orders');
        if (rawLocal) {
          const localOrders = JSON.parse(rawLocal);
          if (Array.isArray(localOrders) && localOrders.length > 0) {
            const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
            const todayOrders = localOrders.filter((o) => {
              const dStr = (o.createdAt ? new Date(o.createdAt) : new Date()).toISOString().slice(0, 10);
              return dStr === todayStr && o.orderStatus !== 'CANCELLED' && o.paymentStatus !== 'CANCELLED';
            });
            const todayRev = todayOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
            const dineIn = todayOrders.filter((o) => String(o.serviceType || '').toLowerCase().includes('dine')).reduce((s, o) => s + (Number(o.total) || 0), 0);
            const takeaway = todayRev - dineIn;
            setStats((prev) => ({
              ...(prev || {}),
              lithosStats: {
                ...(prev?.lithosStats || {}),
                todayRevenue: {
                  total: todayRev,
                  dineIn,
                  homeDelivery: 0,
                  takeaway,
                  growthPercent: prev?.lithosStats?.todayRevenue?.growthPercent || 0,
                },
                orders: {
                  total: todayOrders.length,
                  completed: todayOrders.length,
                  active: 0,
                  cancelled: 0,
                  growthPercent: prev?.lithosStats?.orders?.growthPercent || 0,
                },
              },
            }));
          }
        }
      } catch {}
      setStatsError(err.message || 'Failed to load manager statistics');
    } finally {
      setIsLoadingStats(false);
    }
  }, [effectiveToken]);

  // Initial load
  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Centralized tab navigation with history pushState for items & inventory routes
  const handleNavigateTab = useCallback((tab, childSubTab = null, customPath = null) => {
    setActiveTab(tab);
    if (childSubTab) setSubTab(childSubTab);

    if (typeof window === 'undefined') return;
    const currentPath = window.location.pathname.toLowerCase().replace(/\/+$/, '');
    const isTargetItems = !!TAB_TO_ITEMS_ROUTE[tab] || (customPath && Object.values(TAB_TO_ITEMS_ROUTE).includes(customPath));
    const isTargetInventory = !!TAB_TO_INVENTORY_ROUTE[tab] || (customPath && Object.values(TAB_TO_INVENTORY_ROUTE).includes(customPath));
    const isTargetAccount = !!TAB_TO_ACCOUNT_ROUTE[tab] || (customPath && Object.values(TAB_TO_ACCOUNT_ROUTE).includes(customPath));

    if (tab === 'ai_insights' || customPath === '/ai-insights') {
      if (currentPath !== '/ai-insights') {
        window.history.pushState({ tab: 'ai_insights', subTab: childSubTab }, '', '/ai-insights');
      }
    } else if (tab === 'reports' || customPath === '/reports') {
      if (currentPath !== '/reports') {
        window.history.pushState({ tab: 'reports', subTab: childSubTab }, '', '/reports');
      }
    } else if (isTargetAccount) {
      const targetPath = customPath || TAB_TO_ACCOUNT_ROUTE[tab];
      if (currentPath !== targetPath) {
        window.history.pushState({ tab, subTab: childSubTab }, '', targetPath);
      }
    } else if (isTargetItems) {
      const targetPath = customPath || TAB_TO_ITEMS_ROUTE[tab];
      if (currentPath !== targetPath) {
        window.history.pushState({ tab, subTab: childSubTab }, '', targetPath);
      }
    } else if (isTargetInventory) {
      const targetPath = customPath || TAB_TO_INVENTORY_ROUTE[tab];
      if (currentPath !== targetPath) {
        window.history.pushState({ tab, subTab: childSubTab }, '', targetPath);
      }
    } else {
      if (
        INVENTORY_ROUTES[currentPath] ||
        ITEMS_ROUTES[currentPath] ||
        ACCOUNT_ROUTES[currentPath] ||
        currentPath === '/ai-insights' ||
        currentPath === '/reports'
      ) {
        window.history.pushState({ tab, subTab: childSubTab }, '', '/dashboard');
      }
    }
  }, [loadStats]);

  // AI Menu Import State
  const [aiMenuText, setAiMenuText] = useState('');
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [aiSuccessMessage, setAiSuccessMessage] = useState(null);

  const didMountTabEffectRef = useRef(false);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  // Refresh whenever user switches BACK to overview/dashboard tab (skip redundant initial mount call)
  useEffect(() => {
    if (!didMountTabEffectRef.current) {
      didMountTabEffectRef.current = true;
      return;
    }
    if (activeTab === 'overview' || activeTab === 'dashboard') {
      loadStats();
    }
  }, [activeTab, loadStats]);

  // Real-time synchronization when overview/dashboard is active:
  useEffect(() => {
    let syncTimer = null;
    let lastTabSyncAt = 0;
    const isOverviewActive = () =>
      activeTabRef.current === 'overview' || activeTabRef.current === 'dashboard';

    const scheduleSync = () => {
      if (!isOverviewActive()) return;
      if (syncTimer) return;
      syncTimer = setTimeout(() => {
        syncTimer = null;
        if (isOverviewActive()) loadStats();
      }, 250);
    };

    const handleOrderSync = () => {
      if (isOverviewActive()) loadStats();
    };

    const handleStorage = (e) => {
      if (e.key === 'laban_last_order_timestamp' && isOverviewActive()) {
        loadStats();
      }
    };

    const handleFocusOrVisible = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      if (!isOverviewActive() || isRealtimeConnected()) return;
      const now = Date.now();
      if (now - lastTabSyncAt < 1500) return;
      lastTabSyncAt = now;
      loadStats();
    };

    const unsubEvents = subscribeRealtimeEvents(
      [
        SOCKET_EVENTS.ORDER_CREATED,
        SOCKET_EVENTS.ORDER_UPDATED,
        SOCKET_EVENTS.ORDER_CANCELLED,
        SOCKET_EVENTS.ORDER_COMPLETED,
        SOCKET_EVENTS.KOT_CREATED,
        SOCKET_EVENTS.KOT_UPDATED,
        SOCKET_EVENTS.KOT_CANCELLED,
        SOCKET_EVENTS.TABLE_STATUS_CHANGED,
      ],
      scheduleSync
    );
    const unsubReconnect = onRealtimeReconnect(handleOrderSync);

    window.addEventListener('laban_order_created', handleOrderSync);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    // Fallback polling when socket is disconnected + 60s background safety sync (only on overview)
    const disconnectPollInterval = setInterval(() => {
      if (!isRealtimeConnected() && isOverviewActive()) {
        loadStats();
      }
    }, 15000);
    const pollInterval = setInterval(() => {
      if (isOverviewActive()) {
        loadStats();
      }
    }, 60000);

    return () => {
      if (syncTimer) clearTimeout(syncTimer);
      unsubEvents();
      unsubReconnect();
      window.removeEventListener('laban_order_created', handleOrderSync);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
      clearInterval(disconnectPollInterval);
      clearInterval(pollInterval);
    };
  }, [loadStats]);

  const handleAiMenuParse = (e) => {
    e.preventDefault();
    if (!aiMenuText.trim()) return;
    setIsAiProcessing(true);
    setAiSuccessMessage(null);

    try {
      // Parse lines like "Belgian Waffle - 180" or "Mango Shake: 120"
      const lines = aiMenuText.split('\n').filter((l) => l.trim().length > 0);
      let createdCount = 0;

      lines.forEach((line) => {
        const match = line.match(/(.*?)(?:[-:=₹]|\s+)(\d+(?:\.\d+)?)\s*$/);
        if (match && onProductCreated) {
          const name = match[1].trim();
          const price = parseFloat(match[2]);
          if (name && !isNaN(price)) {
            const isDrink = /shake|juice|tea|coffee|soda|water|drink/i.test(name);
            onProductCreated({
              id: `prod_ai_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
              name,
              price,
              category: isDrink ? 'Drink' : 'Dessert',
              stockQuantity: 50,
              isAvailable: true,
            });
            createdCount++;
          }
        }
      });

      setIsAiProcessing(false);
      setAiSuccessMessage(`Successfully imported ${createdCount} items to your catalog!`);
      setAiMenuText('');
      setTimeout(() => setAiSuccessMessage(null), 5000);
    } catch (err) {
      setIsAiProcessing(false);
      alert('Error parsing menu items: ' + err.message);
    }
  };

  const isItemsTab = activeTab === 'items' || activeTab.startsWith('items_');
  const isUsersTab = activeTab === 'users' || activeTab.startsWith('users_');
  const isInventoryTab = activeTab === 'inventory' || activeTab.startsWith('inv_');

  return (
    <Dashboard
      user={managerUser}
      stats={stats}
      isLoading={isLoadingStats}
      onRefresh={loadStats}
      activeTab={activeTab}
      onNavigateTab={handleNavigateTab}
      onSwitchToPOS={onSwitchToPOS}
      onLogout={onLogout}
    >
      {/* 2. ITEMS & CATALOG MANAGEMENT (MATCHING LITHOS POS SCREENSHOT WITH DEDICATED ROUTES) */}
      {isItemsTab && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            {[
              { id: 'items_all', label: 'Items', path: '/items' },
              { id: 'items_ai_import', label: 'Menu Import (AI)', path: '/menu-import' },
              { id: 'items_categories', label: 'Categories', path: '/categories' },
              { id: 'items_units', label: 'Units', path: '/units' },
              { id: 'items_brands', label: 'Brands', path: '/brands' },
              { id: 'items_pricebook', label: 'Price Book', path: '/price-book' },
              { id: 'items_menus', label: 'Menus', path: '/menus' },
              { id: 'items_modifier', label: 'Modifier', path: '/modifiers' },
              { id: 'items_discounts', label: 'Discount/Charges', path: '/discount-charges' },
              { id: 'items_recipes', label: 'Recipes', path: '/recipes' },
            ].map((sub) => {
              const isSubActive =
                activeTab === sub.id ||
                (typeof window !== 'undefined' &&
                  window.location.pathname.toLowerCase().replace(/\/+$/, '') === sub.path);
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => handleNavigateTab(sub.id, null, sub.path)}
                  className={`cursor-pointer px-3.5 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                    isSubActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {sub.label}
                </button>
              );
            })}
          </div>

          <LazyBoundary resetKey="mgr_items" fallback={<TabLoadingFallback />}>
            <ItemsManager
              products={products}
              token={token}
              activeTab={activeTab}
              onNavigateTab={handleNavigateTab}
              onProductCreated={onProductCreated}
              onProductUpdated={onProductUpdated}
              onRecipesChanged={onRecipesChanged}
              userName={managerUser?.name || 'Kasim'}
            />
          </LazyBoundary>
        </div>
      )}

      <LazyBoundary resetKey={`mgr_${activeTab}`} fallback={<TabLoadingFallback />}>
        {/* 3. ORDERS */}
        {activeTab === 'orders' && (
          <ManagerOrders
            token={token}
            onSelectOrderToReprint={onReprintOrder}
          />
        )}

        {/* 4. TABLES */}
        {activeTab === 'tables' && (
          <ManagerTables
            token={token}
            onSwitchToPOS={onSwitchToPOS}
          />
        )}

        {/* 5. CUSTOMERS */}
        {activeTab === 'customers' && (
          <ManagerCustomers
            token={token}
          />
        )}

        {/* 6. USERS & ROLES */}
        {isUsersTab && (
          <AdminUserManagement
            token={effectiveToken}
            currentAdminUser={managerUser}
            subTab={activeTab === 'users_roles' ? 'roles' : 'users'}
            onChangeSubTab={(t) => setActiveTab(t === 'roles' ? 'users_roles' : 'users_list')}
          />
        )}

        {/* 7. STAFF & ATTENDANCE */}
        {(activeTab === 'staff' || activeTab.startsWith('staff_')) && (
          <ManagerStaff
            token={effectiveToken}
            subTab={
              activeTab === 'staff_attendance'
                ? 'attendance'
                : activeTab === 'staff_list'
                  ? 'list'
                  : (subTab || 'list')
            }
          />
        )}

        {/* 8. INVENTORY (With all 8 submenus / separate routes) */}
        {isInventoryTab && (
          <ManagerInventory
            token={token}
            activeTab={activeTab}
            onNavigateTab={handleNavigateTab}
            products={products}
            onProductUpdated={onProductUpdated}
          />
        )}

        {/* 9. EXPENSES */}
        {activeTab === 'expenses' && (
          <ManagerExpenses token={token} />
        )}

        {/* 10. REPORTS */}
        {activeTab === 'reports' && (
          <ManagerReports token={token} />
        )}

        {/* 10B. AI INSIGHTS - COMING SOON */}
        {activeTab === 'ai_insights' && (
          <AiInsightsComingSoon
            onBackToDashboard={() => handleNavigateTab('overview', null, '/dashboard')}
          />
        )}

        {/* 11. MY PROFILE */}
        {activeTab === 'profile' && (
          <MyProfilePage
            token={effectiveToken}
            currentUser={managerUser}
            onLogout={onLogout}
          />
        )}

        {/* 12. SETTINGS */}
        {activeTab === 'settings' && (
          <SettingsPage
            token={effectiveToken}
            user={managerUser}
            onSettingsSaved={onSettingsSaved}
          />
        )}

        {/* 13. BILLING & SUBSCRIPTION */}
        {activeTab === 'billing' && (
          <BillingPage
            token={effectiveToken}
          />
        )}

        {/* 14. HELP CENTER */}
        {activeTab === 'help' && (
          <HelpCenterPage
            onNavigate={handleNavigateTab}
          />
        )}

        {/* 15. CONTACT SUPPORT */}
        {activeTab === 'support' && (
          <SupportPage
            token={effectiveToken}
            user={managerUser}
          />
        )}

        {/* NOTIFICATIONS TAB */}
        {activeTab === 'notifications' && (
          <ManagerNotifications token={token} />
        )}

        {/* SHIFTS TAB */}
        {activeTab === 'shifts' && (
          <ManagerShifts token={token} />
        )}
      </LazyBoundary>
    </Dashboard>
  );
}
