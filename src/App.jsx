import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import LoginPage from './components/LoginPage';
import { lazyWithRetry, LazyBoundary, PortalLoadingFallback } from './utils/lazyWithRetry';
import {
  checkBackendHealth,
  fetchProducts,
  fetchRecipes,
  fetchMasterData,
  fetchTables,
  createOrder,
  addItemsToOrder,
  fetchSavedOrders,
  fetchSettings,
  fetchCurrentAuthUser,
  logoutWithAttendance,
  revokeOwnSession,
  cancelRequestsForToken,
  isStaleAuthContext,
} from './services/api';
import {
  SOCKET_EVENTS,
  connectRealtime,
  disconnectRealtime,
  subscribeRealtimeEvents,
  onRealtimeReconnect,
  isRealtimeHealthy,
} from './services/realtime';
import {
  upsertRealtimeOrder,
  applyOrderEventToTablesList,
  applyTableRealtimeEvent,
  applyMenuRealtimePatch,
  createConnectionAwareSyncController,
} from './utils/realtimeSync';
import {
  PORTALS,
  portalForRole,
  readPortalToken,
  readPortalUser,
  writePortalSession,
  portalsReferencing,
  decodeSessionRefs,
  getActivePortal,
  setActivePortal,
  PRIVILEGED_PORTALS,
  removeSessionReferences,
  portalFromStorageKey,
} from './services/authSessions';
import './App.css';

// Lazy-loaded role portals, route views, and heavy modals (placed above route helper exports)
const ActivateAccountPage = lazyWithRetry(() => import('./components/ActivateAccountPage'), 'activate_account');
const CashierPOSWorkspace = lazyWithRetry(() => import('./components/CashierPOSWorkspace'), 'cashier_pos');
const POSNavRail = lazyWithRetry(() => import('./components/POSNavRail'), 'pos_nav_rail');
const OrdersPage = lazyWithRetry(() => import('./components/OrdersPage'), 'orders_page');
const RefundsPage = lazyWithRetry(() => import('./components/RefundsPage'), 'refunds_page');
const TableSelectionPage = lazyWithRetry(() => import('./components/TableSelectionPage'), 'table_select');
const AdminDashboard = lazyWithRetry(() => import('./components/AdminDashboard'), 'admin_dash');
const ManagerDashboard = lazyWithRetry(() => import('./components/manager/ManagerDashboard'), 'manager_dash');
const SuperAdminDashboard = lazyWithRetry(() => import('./components/SuperAdminDashboard'), 'superadmin_dash');
const WaiterDashboard = lazyWithRetry(() => import('./components/WaiterDashboard'), 'waiter_dash');
const KitchenDashboard = lazyWithRetry(() => import('./components/KitchenDashboard'), 'kitchen_dash');
const AccountantDashboard = lazyWithRetry(() => import('./components/AccountantDashboard'), 'accountant_dash');
const InventoryDashboard = lazyWithRetry(() => import('./components/InventoryDashboard'), 'inventory_dash');
const MyProfilePage = lazyWithRetry(() => import('./components/account/MyProfilePage'), 'profile_page');
const ChangePasswordPage = lazyWithRetry(() => import('./components/account/ChangePasswordPage'), 'change_pw');
const KOTModal = lazyWithRetry(() => import('./components/KOTModal'), 'kot_modal');
const OrderHistoryModal = lazyWithRetry(() => import('./components/OrderHistoryModal'), 'order_history_modal');
const AddProductModal = lazyWithRetry(() => import('./components/AddProductModal'), 'add_product_modal');
const EditProductModal = lazyWithRetry(() => import('./components/EditProductModal'), 'edit_product_modal');
const UpdateBillItemModal = lazyWithRetry(() => import('./components/UpdateBillItemModal'), 'update_bill_item_modal');
const MenuManagementModal = lazyWithRetry(() => import('./components/MenuManagementModal'), 'menu_mgmt_modal');
const MergeBillsModal = lazyWithRetry(() => import('./components/MergeBillsModal'), 'merge_bills_modal');

// URL path parsing & routing helpers (/login, /superadmin, /admin, /manager, /waiter, /kitchen, /accountant, /inventory, /orders, /pos, /cashier)
export function getInitialViewMode(pathname = typeof window !== 'undefined' ? window.location.pathname : '/') {
  if (typeof window === 'undefined' && !pathname) return 'login';
  const path = String(pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  if (path === '/activate-account' || path.startsWith('/activate-account/')) return 'activate-account';
  if (path === '/reset-password' || path.startsWith('/reset-password/')) return 'reset-password';
  if (path === '/change-password' || path.startsWith('/change-password/')) return 'change-password';
  if (path === '/profile' || path.startsWith('/profile/')) return 'profile';
  if (path === '/login') return 'login';
  if (path === '/superadmin' || path.startsWith('/superadmin/')) return 'superadmin';
  if (path === '/admin' || path.startsWith('/admin/')) return 'admin';
  if (
    path === '/manager' ||
    path.startsWith('/manager/') ||
    path === '/maneger' ||
    path.startsWith('/maneger/') ||
    path === '/dashboard' ||
    path.startsWith('/dashboard/') ||
    path === '/reports' ||
    path.startsWith('/reports/') ||
    path === '/ai-insights' ||
    path.startsWith('/ai-insights/') ||
    path === '/settings' ||
    path.startsWith('/settings/') ||
    path === '/billing' ||
    path.startsWith('/billing/') ||
    path === '/help' ||
    path.startsWith('/help/') ||
    path === '/support' ||
    path.startsWith('/support/') ||
    path === '/purchase-orders' ||
    path === '/purchase-returns' ||
    path === '/suppliers' ||
    path === '/stock-on-hand' ||
    path === '/stock-integrity' ||
    path === '/stock-movements' ||
    path === '/stock-transfers' ||
    path === '/stock-adjustments' ||
    path === '/items' ||
    path === '/menu-import' ||
    path === '/categories' ||
    path === '/units' ||
    path === '/brands' ||
    path === '/price-book' ||
    path === '/menus' ||
    path === '/modifiers' ||
    path === '/discount-charges' ||
    path === '/recipes'
  ) {
    return 'manager';
  }
  if (path === '/waiter' || path.startsWith('/waiter/')) return 'waiter';
  if (path === '/kitchen' || path.startsWith('/kitchen/')) return 'kitchen';
  if (path === '/accountant' || path.startsWith('/accountant/')) return 'accountant';
  if (path === '/inventory' || path.startsWith('/inventory/')) return 'inventory';
  if (path === '/orders' || path.startsWith('/orders/')) return 'orders';
  if (path === '/tables' || path.startsWith('/tables/') || path === '/table-selection') return 'table-select';
  if (path === '/refund' || path.startsWith('/refund/') || path === '/refunds' || path.startsWith('/refunds/')) return 'refund';
  if (
    path === '/cashier' ||
    path.startsWith('/cashier/') ||
    path === '/cashir' ||
    path.startsWith('/cashir/') ||
    path === '/pos' ||
    path.startsWith('/pos/')
  ) {
    return 'pos';
  }
  return 'login';
}

export function getCanonicalPath(mode) {
  switch (mode) {
    case 'activate-account':
      return '/activate-account';
    case 'reset-password':
      return '/reset-password';
    case 'change-password':
      return '/change-password';
    case 'profile':
      return '/profile';
    case 'login':
      return '/login';
    case 'superadmin':
      return '/superadmin';
    case 'admin':
      return '/admin';
    case 'manager':
      return '/manager';
    case 'waiter':
      return '/waiter';
    case 'kitchen':
      return '/kitchen';
    case 'accountant':
      return '/accountant';
    case 'inventory':
      return '/inventory';
    case 'orders':
      return '/orders';
    case 'table-select':
      return '/tables';
    case 'refund':
      return '/refunds';
    case 'pos':
      return '/cashier';
    default:
      return '/login';
  }
}

export function getHomeModeForRole(role = '') {
  switch (String(role || '').toLowerCase()) {
    case 'superadmin':
      return 'superadmin';
    case 'admin':
    case 'shopadmin':
      return 'admin';
    case 'manager':
      return 'manager';
    case 'waiter':
      return 'waiter';
    case 'kitchen':
      return 'kitchen';
    case 'accountant':
      return 'accountant';
    case 'inventory':
      return 'inventory';
    case 'cashier':
      return 'pos';
    default:
      return 'login';
  }
}

export function isRoleAllowedForMode(role = '', mode = '') {
  if (mode === 'activate-account' || mode === 'reset-password') return true;
  const r = String(role || '').toLowerCase();
  if (!r) return mode === 'login';
  if (mode === 'login') return true;
  if (mode === 'profile' || mode === 'change-password') return true;
  if (['pos', 'orders', 'refund', 'table-select'].includes(mode)) {
    return r === 'cashier';
  }
  if (mode === 'superadmin') return r === 'superadmin';
  if (mode === 'admin') return r === 'admin' || r === 'shopadmin';
  if (mode === 'manager') return ['manager', 'admin', 'shopadmin'].includes(r);
  if (mode === 'waiter') return ['waiter', 'manager', 'admin', 'shopadmin'].includes(r);
  if (mode === 'kitchen') return ['kitchen', 'manager', 'admin', 'shopadmin'].includes(r);
  if (mode === 'accountant') return ['accountant', 'manager', 'admin', 'shopadmin'].includes(r);
  if (mode === 'inventory') return ['inventory', 'manager', 'admin', 'shopadmin'].includes(r);
  return false;
}

// Role each portal signs in as (the portal key and the role that is allowed to use it)
const PORTAL_ROLE = {
  superadmin: 'superadmin',
  admin: 'admin',
  manager: 'manager',
  cashier: 'cashier',
  waiter: 'waiter',
  kitchen: 'kitchen',
  accountant: 'accountant',
  inventory: 'inventory',
};

/**
 * Which stored session THIS TAB acts as. A tab acts as exactly one session and navigation never changes it.
 *   1. the session this tab is already bound to (survives reload, back/forward); it is re-verified by the server, else
 *   2. an UNBOUND tab (new tab, restarted browser) may restore only a non-privileged staff portal when it opened that
 *      portal's own page (cashier at /cashier ...) - never an admin, manager or Super Admin session, and never a
 *      session chosen because the URL's role permissions would accept it, else
 *   3. nothing: the existing login screen is shown and the user authenticates (fresh authentication).
 */
export function restoreBoundPortal(mode = 'login') {
  const bound = getActivePortal();
  if (bound) return bound;
  return (
    PORTALS.find(
      (p) => !PRIVILEGED_PORTALS.includes(p) && getHomeModeForRole(PORTAL_ROLE[p]) === mode && readPortalToken(p)
    ) || null
  );
}

export default function App() {
  // --- Platform Super Admin Authentication State ---
  const [superAdminToken, setSuperAdminToken] = useState(() => {
    try {
      return localStorage.getItem('laban_superadmin_token') || null;
    } catch {
      return null;
    }
  });

  const [superAdminUser, setSuperAdminUser] = useState(() => {
    try {
      const user = localStorage.getItem('laban_superadmin_user');
      return user ? JSON.parse(user) : null;
    } catch {
      return null;
    }
  });

  // --- Shop Admin Authentication State ---
  const [adminToken, setAdminToken] = useState(() => {
    try {
      const user = localStorage.getItem('laban_admin_user');
      if (user) {
        const parsed = JSON.parse(user);
        if (parsed.email === 'counter@thelabanwala.pos' || parsed.email === 'counter@nexpos.pos') {
          localStorage.removeItem('laban_admin_token');
          localStorage.removeItem('laban_admin_user');
          return null;
        }
      }
    } catch {}
    return localStorage.getItem('laban_admin_token') || null;
  });

  const [adminUser, setAdminUser] = useState(() => {
    try {
      const user = localStorage.getItem('laban_admin_user');
      if (user) {
        const parsed = JSON.parse(user);
        if (parsed.email === 'counter@thelabanwala.pos' || parsed.email === 'counter@nexpos.pos') return null;
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  });

  // --- Manager Authentication State (Role-Based Store Manager) ---
  const [managerToken, setManagerToken] = useState(() => {
    try {
      return localStorage.getItem('laban_manager_token') || null;
    } catch {
      return null;
    }
  });

  const [managerUser, setManagerUser] = useState(() => {
    try {
      const user = localStorage.getItem('laban_manager_user');
      return user ? JSON.parse(user) : null;
    } catch {
      return null;
    }
  });

  // --- Cashier Authentication State (Role-Based Cashier POS) ---
  const [cashierToken, setCashierToken] = useState(() => {
    try {
      return localStorage.getItem('laban_cashier_token') || null;
    } catch {
      return null;
    }
  });

  const [cashierUser, setCashierUser] = useState(() => {
    try {
      const user = localStorage.getItem('laban_cashier_user');
      return user ? JSON.parse(user) : null;
    } catch {
      return null;
    }
  });

  // --- Waiter Authentication State ---
  const [waiterToken, setWaiterToken] = useState(() => {
    try {
      return localStorage.getItem('laban_waiter_token') || null;
    } catch {
      return null;
    }
  });
  const [waiterUser, setWaiterUser] = useState(() => {
    try {
      const user = localStorage.getItem('laban_waiter_user');
      return user ? JSON.parse(user) : null;
    } catch {
      return null;
    }
  });

  // --- Kitchen Staff Authentication State ---
  const [kitchenToken, setKitchenToken] = useState(() => {
    try {
      return localStorage.getItem('laban_kitchen_token') || null;
    } catch {
      return null;
    }
  });
  const [kitchenUser, setKitchenUser] = useState(() => {
    try {
      const user = localStorage.getItem('laban_kitchen_user');
      return user ? JSON.parse(user) : null;
    } catch {
      return null;
    }
  });

  // --- Accountant Authentication State ---
  const [accountantToken, setAccountantToken] = useState(() => {
    try {
      return localStorage.getItem('laban_accountant_token') || null;
    } catch {
      return null;
    }
  });
  const [accountantUser, setAccountantUser] = useState(() => {
    try {
      const user = localStorage.getItem('laban_accountant_user');
      return user ? JSON.parse(user) : null;
    } catch {
      return null;
    }
  });

  // --- Inventory Manager Authentication State ---
  const [inventoryToken, setInventoryToken] = useState(() => {
    try {
      return localStorage.getItem('laban_inventory_token') || null;
    } catch {
      return null;
    }
  });
  const [inventoryUser, setInventoryUser] = useState(() => {
    try {
      const user = localStorage.getItem('laban_inventory_user');
      return user ? JSON.parse(user) : null;
    } catch {
      return null;
    }
  });

  // The portal THIS TAB acts as. Several portals may hold independent sessions in this browser; requests, the realtime
  // connection and the visible identity always belong to exactly one of them (no "first token wins" fallback).
  const [activePortal, setActivePortalState] = useState(() => {
    const portal = restoreBoundPortal(getInitialViewMode(typeof window !== 'undefined' ? window.location.pathname : '/'));
    setActivePortal(portal); // binds this tab to that exact session (survives reload / back / forward)
    return portal;
  });
  const portalTokens = {
    superadmin: superAdminToken,
    admin: adminToken,
    manager: managerToken,
    cashier: cashierToken,
    waiter: waiterToken,
    kitchen: kitchenToken,
    accountant: accountantToken,
    inventory: inventoryToken,
  };
  const portalUsers = {
    superadmin: superAdminUser,
    admin: adminUser,
    manager: managerUser,
    cashier: cashierUser,
    waiter: waiterUser,
    kitchen: kitchenUser,
    accountant: accountantUser,
    inventory: inventoryUser,
  };

  const activeUser = useMemo(() => {
    const token = activePortal ? portalTokens[activePortal] : null;
    const user = activePortal ? portalUsers[activePortal] : null;
    if (!token || !user) return null;
    return { ...user, role: activePortal === 'admin' ? user.role || 'admin' : PORTAL_ROLE[activePortal] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activePortal,
    superAdminToken, superAdminUser,
    adminToken, adminUser,
    managerToken, managerUser,
    waiterToken, waiterUser,
    kitchenToken, kitchenUser,
    accountantToken, accountantUser,
    inventoryToken, inventoryUser,
    cashierToken, cashierUser,
  ]);

  // Ephemeral Counter PIN Token (Auto-locks immediately after menu update/modal close)
  const [menuPinToken, setMenuPinToken] = useState(null);

  // Authentication token of the portal this tab acts as (used for shop-scoped data fetching)
  const activePortalToken = (activePortal && portalTokens[activePortal]) || null;

  const [verifiedAuth, setVerifiedAuth] = useState({
    token: null,
    user: null,
    isChecking: false,
  });

  const portalStateSetters = {
    superadmin: [setSuperAdminToken, setSuperAdminUser],
    admin: [setAdminToken, setAdminUser],
    manager: [setManagerToken, setManagerUser],
    cashier: [setCashierToken, setCashierUser],
    waiter: [setWaiterToken, setWaiterUser],
    kitchen: [setKitchenToken, setKitchenUser],
    accountant: [setAccountantToken, setAccountantUser],
    inventory: [setInventoryToken, setInventoryUser],
  };
  const activePortalRef = useRef(activePortal);
  activePortalRef.current = activePortal;
  const activeTokenRef = useRef(activePortalToken);
  activeTokenRef.current = activePortalToken;

  /** React state only (no storage writes) for one portal. */
  const applyPortalState = useCallback((portal, token, user) => {
    const setters = portalStateSetters[portal];
    if (!setters) return;
    setters[0](token || null);
    setters[1](token ? user || null : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Binds this tab to one portal's current session (sign-in / restore only), or unbinds it with null. */
  const switchPortal = useCallback((portal) => {
    setActivePortal(portal);
    setActivePortalState(portal || null);
  }, []);

  /**
   * Removes the browser references to ONE exact session: stored portals whose token equals it or carry the same session
   * id (state + storage), and aborts its pending protected requests. Anything else - another portal, or a NEWER session
   * that replaced this one in the same portal - is untouched. Does not call the server.
   */
  const clearSessionReferences = useCallback(
    (token) => {
      if (!token) return { cleared: [], activeWas: false };
      const activeWas = Boolean(activeTokenRef.current) && activeTokenRef.current === token;
      const cleared = removeSessionReferences(token);
      cleared.forEach((p) => applyPortalState(p, null, null));
      cancelRequestsForToken(token);
      if (activeWas) {
        disconnectRealtime();
        switchPortal(null);
      }
      return { cleared, activeWas };
    },
    [applyPortalState, switchPortal]
  );

  const resetAfterPortalCleared = useCallback(() => {
    setVerifiedAuth({ token: null, user: null, isChecking: false });
    setViewMode('login');
    window.history.replaceState({ mode: 'login' }, '', '/login');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The server's answer is applied only if it still describes THIS tab's current session and the same identity. */
  const answerStillApplies = (portal, token, liveUser) => {
    if (portal !== activePortalRef.current || activeTokenRef.current !== token || readPortalToken(portal) !== token) return false;
    const refs = decodeSessionRefs(token);
    if (refs?.id && String(liveUser?.id ?? '') !== refs.id) return false;
    if (refs?.tenantId && liveUser?.tenantId && String(liveUser.tenantId) !== refs.tenantId) return false;
    return true;
  };

  const verifiedUser = useMemo(() => {
    if (!activePortalToken) return null;
    if (verifiedAuth.token === activePortalToken && verifiedAuth.user) {
      return verifiedAuth.user;
    }
    if (verifiedAuth.isChecking) return null;
    if (activeUser?.role === 'superadmin') return null;
    return activeUser;
  }, [activePortalToken, verifiedAuth, activeUser]);

  const verifiedRole = String(verifiedUser?.role || '').toLowerCase();
  const isVerifyingInitialAuth = Boolean(
    activePortalToken && verifiedAuth.token !== activePortalToken && verifiedAuth.isChecking
  );

  // Singleton Socket.IO session lifecycle: connect after verification, disconnect on logout
  useEffect(() => {
    if (verifiedUser && activePortalToken) {
      connectRealtime(activePortalToken);
    } else {
      disconnectRealtime();
    }
  }, [verifiedUser, activePortalToken]);

  // Store & Billing Settings
  const initialSettingsRef = useRef(null);
  const [settings, setSettings] = useState({
    businessName: 'NexPOS',
    address: 'Shop 4, Ground Floor, Food Street, Indiranagar, Bengaluru, Karnataka 560038',
    phone: '+91 98765 43210',
    email: 'orders@nexpos.com',
    gstin: '29ABCDE1234F1Z5',
    logoUrl: '',
    receiptFooter: 'Thank you for choosing NexPOS! Visit again.',
    gstEnabled: true,
    gstRate: 5,
    taxPricingType: 'exclusive',
    paperSize: '88mm',
    showGstin: true,
    showAddress: true,
    showPhone: true,
    showTokenOnReceipt: true,
    showFooterNote: true,
    enableTableBasedOrdering: false,
  });

  useEffect(() => {
    const handleSettingsUpdated = (e) => {
      if (e?.detail) {
        setSettings((prev) => ({ ...prev, ...e.detail }));
      } else {
        loadStoreSettings(activePortalToken);
      }
      };
    window.addEventListener('laban_settings_updated', handleSettingsUpdated);
    return () => window.removeEventListener('laban_settings_updated', handleSettingsUpdated);
  }, [activePortalToken]);

  const loadStoreSettings = useCallback(async (overrideToken = activePortalToken) => {
    try {
      const data = await fetchSettings(overrideToken);
      if (activeTokenRef.current !== overrideToken) return; // the identity changed meanwhile: never show another tenant's settings
      if (data) {
        setSettings((prev) => ({ ...prev, ...data }));
      }
    } catch (e) {
      if (isStaleAuthContext(e)) return;
      console.warn('Failed to load store settings:', e.message);
    }
  }, [activePortalToken]);

  useEffect(() => {
    if (verifiedUser && activePortalToken) {
      loadStoreSettings(activePortalToken);
    }
  }, [loadStoreSettings, verifiedUser, activePortalToken]);

  const [showAddProductModal, setShowAddProductModal] = useState(false);

  // URL Synchronized View Mode: 'login' (/login) | 'pos' (/cashier) | 'manager' (/manager) | 'admin' (/admin) | etc.
  const [viewMode, setViewMode] = useState(getInitialViewMode);
  const [activeLoginRole, setActiveLoginRole] = useState(() => {
    const initialMode = getInitialViewMode();
    if (initialMode === 'superadmin') return 'superadmin';
    if (initialMode === 'admin') return 'shopadmin';
    if (initialMode === 'manager') return 'manager';
    if (initialMode === 'waiter') return 'waiter';
    if (initialMode === 'kitchen') return 'kitchen';
    if (initialMode === 'accountant') return 'accountant';
    if (initialMode === 'inventory') return 'inventory';
    if (initialMode === 'pos') return 'cashier';
    return 'shopadmin';
  });

  const [adminInitialTab, setAdminInitialTab] = useState('overview');
  const [pendingAdminNav, setPendingAdminNav] = useState(null);
  // Mobile / Tablet navigation tab: 'catalog' | 'order'
  const [mobileTab, setMobileTab] = useState('catalog');

  // Push / Replace URL state synchronized with viewMode
  const navigateTo = useCallback((mode, replace = false) => {
    setViewMode(mode);
    const targetPath = getCanonicalPath(mode);
    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState({ mode }, '', targetPath);
      } else {
        window.history.pushState({ mode }, '', targetPath);
      }
    }
  }, []);

  // Validate active token against backend database so stale or tampered localStorage roles are rejected
  useEffect(() => {
    let cancelled = false;
    const portal = activePortal;
    const token = activePortalToken;

    if (!token) {
      setVerifiedAuth({ token: null, user: null, isChecking: false });
      return () => {
        cancelled = true;
        };
    }

    setVerifiedAuth((prev) => ({
      token: prev.token === token ? prev.token : null,
      user: prev.token === token ? prev.user : null,
      isChecking: true,
    }));

    fetchCurrentAuthUser(token)
      .then((liveUser) => {
        if (cancelled || !answerStillApplies(portal, token, liveUser)) return; // outdated answer: never overwrites newer state
        setVerifiedAuth({ token, user: liveUser, isChecking: false });
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.status === 401 || err?.status === 403) {
          if (readPortalToken(portal) !== token) return; // that session was already replaced: nothing of the new one is cleared
          // Confirmed by the server: end only THIS exact session; other portals and newer sessions keep theirs
          const { activeWas } = clearSessionReferences(token);
          if (activeWas) resetAfterPortalCleared();
        } else {
          // Offline / transient network or 5xx: keep the token, it is re-validated on the next attempt
          setVerifiedAuth({ token, user: null, isChecking: false });
        }
      });

    return () => {
      cancelled = true;
      };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePortalToken, activePortal, clearSessionReferences, resetAfterPortalCleared]);

  // Confirms a stored session with the server. One check per EXACT session at a time (a newer session of the same portal
  // is never suppressed by an older check). Only a confirmed 401/403 clears that exact session; network failure and 5xx
  // keep it. The answer is applied only if it still describes the tab's current session.
  const pendingChecksRef = useRef(new Set());
  const revalidateStored = useCallback(
    (portal, token) => {
      if (!portal || !token || pendingChecksRef.current.has(token)) return;
      pendingChecksRef.current.add(token);
      fetchCurrentAuthUser(token)
        .then((liveUser) => {
          if (readPortalToken(portal) !== token) return; // replaced meanwhile: outdated answer
          if (portal === activePortalRef.current) {
            if (answerStillApplies(portal, token, liveUser)) setVerifiedAuth({ token, user: liveUser, isChecking: false });
            else if (activeTokenRef.current === token) {
              // the server describes a different identity than this token claims: refuse that session
              const { activeWas } = clearSessionReferences(token);
              if (activeWas) resetAfterPortalCleared();
            }
          }
        })
        .catch((err) => {
          if (err?.status !== 401 && err?.status !== 403) return;
          if (readPortalToken(portal) !== token) return; // replaced meanwhile: an outdated failure clears nothing
          const { activeWas } = clearSessionReferences(token);
          if (activeWas) resetAfterPortalCleared();
        })
        .finally(() => pendingChecksRef.current.delete(token));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clearSessionReferences, resetAfterPortalCleared]
  );

  // A request or the realtime connection reported that a session was rejected: confirm before clearing anything.
  useEffect(() => {
    const onRejected = (e) => {
      const portal = e?.detail?.portal;
      revalidateStored(portal, portal ? readPortalToken(portal) : null);
    };
    const onRealtimeRejected = (e) => {
      // identified by the SESSION the socket belonged to; a socket of an already replaced session matches nothing
      const sessionId = e?.detail?.sessionId;
      if (!sessionId) return;
      portalsReferencing({ sessionId }).forEach((p) => revalidateStored(p, readPortalToken(p)));
    };
    window.addEventListener('laban:auth-rejected', onRejected);
    window.addEventListener('laban:realtime-auth-rejected', onRealtimeRejected);
    return () => {
      window.removeEventListener('laban:auth-rejected', onRejected);
      window.removeEventListener('laban:realtime-auth-rejected', onRealtimeRejected);
    };
  }, [revalidateStored]);

  // Cross-tab synchronization: other tabs signing in/out change the stored portal sessions; this tab mirrors that.
  // If the exact session THIS tab is bound to was removed or replaced elsewhere, this tab signs out locally - it never
  // silently becomes the identity another tab signed in.
  useEffect(() => {
    const onStorage = (e) => {
      const portal = e.key === null ? null : portalFromStorageKey(e.key);
      if (e.key !== null && !portal) return;
      const affected = portal ? [portal] : PORTALS;
      for (const p of affected) {
        if (p === activePortalRef.current && getActivePortal() === null) {
          cancelRequestsForToken(activeTokenRef.current);
          disconnectRealtime();
          switchPortal(null);
          const stored = readPortalToken(p); // whatever another tab stored there is mirrored, but this tab does not adopt it
          applyPortalState(p, stored, stored ? readPortalUser(p) : null);
          resetAfterPortalCleared();
          continue;
        }
        const token = readPortalToken(p);
        applyPortalState(p, token, token ? readPortalUser(p) : null);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [applyPortalState, switchPortal, resetAfterPortalCleared]);

  // Sync URL history on initial mount & enforce backend-verified RBAC routes
  useEffect(() => {
    const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    // Normalize user typos / aliases in address bar
    if (path === '/maneger' || path.startsWith('/maneger/')) {
      window.history.replaceState({ mode: 'manager' }, '', '/manager');
    } else if (
      path === '/cashir' ||
      path.startsWith('/cashir/')
    ) {
      window.history.replaceState({ mode: 'pos' }, '', '/cashier');
    }

    if (isVerifyingInitialAuth) {
      return;
    }

    // Check if path is one of the dedicated inventory routes
    const isInventoryPath = [
      '/purchase-orders',
      '/purchase-returns',
      '/suppliers',
      '/stock-on-hand',
      '/stock-integrity',
      '/stock-movements',
      '/stock-transfers',
      '/stock-adjustments',
    ].includes(path);

    // Check if path is one of the dedicated items routes
    const isItemPath = [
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
    ].includes(path);

    // Check if path is one of the account & support routes
    const isAccountPath = [
      '/profile',
      '/change-password',
      '/settings',
      '/billing',
      '/help',
      '/support',
    ].includes(path);

    // 1. Unauthenticated users: allow public /activate-account & /reset-password, redirect other protected paths to /login
    if (!verifiedUser) {
      if (path === '/activate-account' || path.startsWith('/activate-account/')) {
        setViewMode('activate-account');
        return;
      }
      if (path === '/reset-password' || path.startsWith('/reset-password/')) {
        setViewMode('reset-password');
        return;
      }
      if (isInventoryPath || isItemPath || isAccountPath) {
        setActiveLoginRole('manager');
        try {
          sessionStorage.setItem('laban_redirect_after_login', path);
        } catch {}
      } else if (path === '/superadmin' || path.startsWith('/superadmin/')) {
        setActiveLoginRole('superadmin');
      } else if (path === '/admin' || path.startsWith('/admin/')) {
        setActiveLoginRole('shopadmin');
      } else if (path === '/manager' || path.startsWith('/manager/') || path === '/maneger') {
        setActiveLoginRole('manager');
      } else if (path === '/waiter' || path.startsWith('/waiter/')) {
        setActiveLoginRole('waiter');
      } else if (path === '/kitchen' || path.startsWith('/kitchen/')) {
        setActiveLoginRole('kitchen');
      } else if (path === '/accountant' || path.startsWith('/accountant/')) {
        setActiveLoginRole('accountant');
      } else if (path === '/inventory' || path.startsWith('/inventory/')) {
        setActiveLoginRole('inventory');
      } else if (path === '/cashier' || path.startsWith('/cashier/') || path === '/pos' || path.startsWith('/pos/')) {
        setActiveLoginRole('cashier');
      }
      setViewMode('login');
      if (path !== '/login') {
        window.history.replaceState({ mode: 'login' }, '', '/login');
      }
    } else {
      const homeMode = getHomeModeForRole(verifiedRole);
      // 2. Authenticated user opening / or /login:
      // Super Admin sessions should not auto-redirect root / or /login into /superadmin; show Admin Login instead.
      if (path === '/' || path === '/login') {
        if (verifiedRole === 'superadmin') {
          setActiveLoginRole('shopadmin');
          setViewMode('login');
          if (path !== '/login') {
            window.history.replaceState({ mode: 'login' }, '', '/login');
          }
          return;
        }
        const savedRedirect = sessionStorage.getItem('laban_redirect_after_login');
        if (savedRedirect) {
          sessionStorage.removeItem('laban_redirect_after_login');
          const savedMode = getInitialViewMode(savedRedirect);
          if (isRoleAllowedForMode(verifiedRole, savedMode)) {
            window.history.replaceState({ mode: savedMode }, '', savedRedirect);
            setViewMode(savedMode);
            return;
          }
        }
        navigateTo(homeMode, true);
      } else if (!isRoleAllowedForMode(verifiedRole, viewMode)) {
        // 3. Authenticated user attempting to access a route forbidden for their role: redirect to home dashboard
        navigateTo(homeMode, true);
      }
    }

    const handlePopState = () => {
      const mode = getInitialViewMode();
      setViewMode(mode);
      };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [verifiedUser, verifiedRole, viewMode, isVerifyingInitialAuth, navigateTo]);

  // --- Open Bills State (Hold, Switch, Merge) ---
  const [openBills, setOpenBills] = useState(() => {
    return [
      {
        id: 'bill_1',
        title: 'Bill #1',
        serviceType: 'Takeaway',
        tableNumber: '',
        cartItems: [],
        isHeld: false,
        createdAt: new Date().toISOString(),
      },
    ];
  });

  const [activeBillId, setActiveBillId] = useState('bill_1');
  const [showMergeModal, setShowMergeModal] = useState(false);

  // Item updation state: in the current bill (cart) & on the POS menu catalog
  const [billItemToUpdate, setBillItemToUpdate] = useState(null);
  const [productToEditOnPOS, setProductToEditOnPOS] = useState(null);
  const [showMenuManagementModal, setShowMenuManagementModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pendingPinAction, setPendingPinAction] = useState(null);

  // Current active bill object
  const activeBill = useMemo(() => {
    return openBills.find((b) => b.id === activeBillId) || openBills[0];
  }, [openBills, activeBillId]);

  // Derived active cart metrics for mobile sticky bar and badge
  const activeCartItems = useMemo(() => activeBill?.cartItems || [], [activeBill]);
  const activeItemCount = useMemo(
    () => activeCartItems.reduce((sum, item) => sum + (item.quantity || 1), 0),
    [activeCartItems]
  );
  const activeCartTotal = useMemo(() => {
    const sub = activeCartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    return Math.round(sub * 1.05);
  }, [activeCartItems]);

  // Catalog Products & Recipes
  const [products, setProducts] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [masterCategories, setMasterCategories] = useState([]);
  const [activeTables, setActiveTables] = useState([]);
  const [pendingTableDraft, setPendingTableDraft] = useState(null);
  const [addingToOrder, setAddingToOrder] = useState(null);
  const [kotInitialMode, setKotInitialMode] = useState('kot');
  const [kotOverrideData, setKotOverrideData] = useState(null);
  const [allowBillInModal, setAllowBillInModal] = useState(true);
  const [allowKotInModal, setAllowKotInModal] = useState(true);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [catalogError, setCatalogError] = useState(null);

  // Order Submission State & Errors
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState(null);

  // Modals & History
  const [orderHistory, setOrderHistory] = useState([]);
  const [activeKOTOrder, setActiveKOTOrder] = useState(null);
  const [isReprintMode, setIsReprintMode] = useState(false);
  const [autoPrintTrigger, setAutoPrintTrigger] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Backend Health check status
  const [backendStatus, setBackendStatus] = useState('Checking...');

  // 1. Check Backend Health
  const verifyHealth = useCallback(async () => {
    try {
      const data = await checkBackendHealth();
      if (data.status === 'ok') {
        const dbStatus =
          data.database === 'connected' ? 'Connected' : 'Online (Memory Mode)';
        setBackendStatus(dbStatus);
        return true;
      }
      setBackendStatus('Degraded');
      return false;
    } catch {
      setBackendStatus('Offline (Demo)');
      return false;
    }
  }, []);

  // 2. Load Products from MongoDB
  const loadBackendProducts = useCallback(async (overrideToken = activePortalToken) => {
    setIsLoadingProducts(true);
    setCatalogError(null);
    try {
      const liveProducts = await fetchProducts(overrideToken);
      if (activeTokenRef.current !== overrideToken) return; // the identity changed meanwhile: discard
      if (liveProducts && liveProducts.length > 0) {
        setProducts(liveProducts);
      } else {
        setProducts([]);
      }
    } catch (err) {
      if (isStaleAuthContext(err)) return;
      console.warn('Could not load products from backend API:', err);
      setCatalogError('Unable to reach backend catalog. Check your server connection.');
    } finally {
      setIsLoadingProducts(false);
    }
  }, [activePortalToken]);

  const loadBackendRecipes = useCallback(async (overrideToken = activePortalToken) => {
    try {
      const [liveRecipes, masterData] = await Promise.all([
        fetchRecipes({ status: 'Active' }, overrideToken),
        fetchMasterData(overrideToken).catch(() => null),
      ]);
      if (activeTokenRef.current !== overrideToken) return; // the identity changed meanwhile: discard
      setRecipes(Array.isArray(liveRecipes) ? liveRecipes : []);
      if (masterData && Array.isArray(masterData.categories)) {
        setMasterCategories(masterData.categories);
      }
    } catch (err) {
      if (isStaleAuthContext(err)) return;
      console.warn('Could not load recipes from backend API:', err);
    }
  }, [activePortalToken]);

  const posCatalogItems = useMemo(() => {
    const categoryNameSet = new Set(
      (masterCategories || [])
        .map((c) => String(c.name || '').trim().toLowerCase())
        .filter(Boolean)
    );

    const recipeById = new Map();
    const recipeImageByName = new Map();
    (recipes || []).forEach((r) => {
      const rid = String(r._id || r.id || '').trim();
      const rImg = String(r.image || '').trim();
      if (rid) recipeById.set(rid, r);
      const rName = String(r.dishName || '').trim().toLowerCase();
      if (rName && rImg) recipeImageByName.set(rName, rImg);
    });

    // Show ONLY valid, active, Available-for-Sale products — resolve linked recipe images when product lacks its own
    const saleableProducts = (products || [])
      .filter((p) => {
        if (!p || !String(p.name || '').trim()) return false;
        if (p.isAvailable === false || p.status === 'Inactive' || p.isDeleted === true) return false;
        if (p.itemType === 'category' || p.isCategory === true) return false;
        const normName = String(p.name || '').trim().toLowerCase();
        const normCat = String(p.category || '').trim().toLowerCase();
        if (categoryNameSet.has(normName) && Number(p.price || 0) <= 0) return false;
        if (normCat && normName === normCat && Number(p.price || 0) <= 0) return false;
        return true;
      })
      .map((p) => {
        const directImg = String(p.image || p.imageUrl || '').trim();
        if (directImg) return { ...p, image: directImg, imageUrl: directImg };

        const linkedRecipeId =
          String(p.recipeId || '').trim() ||
          (Array.isArray(p.variants)
            ? String(p.variants.find((v) => v?.recipeId)?.recipeId || '').trim()
            : '');
        const linkedRecipe = linkedRecipeId ? recipeById.get(linkedRecipeId) : null;
        const resolvedImg =
          String(linkedRecipe?.image || '').trim() ||
          recipeImageByName.get(String(p.name || '').trim().toLowerCase()) ||
          '';

        return resolvedImg ? { ...p, image: resolvedImg, imageUrl: resolvedImg } : p;
      });

    const activeRecipeCards = (recipes || [])
      .filter((r) => r.status === 'Active' && r.isAvailable !== false)
      .map((r) => {
        const rid = String(r._id || r.id);
        const hasKnownServings = r.maxServings !== null && r.maxServings !== undefined;
        const available = r.isAvailable !== false && (!hasKnownServings || Number(r.maxServings) > 0);
        const recipeImg = String(r.image || r.imageUrl || '').trim();
        return {
          _id: `recipe_${rid}`,
          id: `recipe_${rid}`,
          recipeId: rid,
          itemType: 'recipe',
          isRecipe: true,
          name: r.dishName,
          category: r.category || 'Main Course',
          price: Number(r.sellingPrice || 0),
          image: recipeImg,
          imageUrl: recipeImg,
          instructions: r.instructions || '',
          trackStock: true,
          stockTracking: true,
          stockQuantity: hasKnownServings ? Number(r.maxServings) : 999,
          maxServings: r.maxServings,
          isAvailable: available,
          ingredients: r.ingredients || [],
        };
      })
      .filter((rc) => rc.isAvailable !== false);

    return [...saleableProducts, ...activeRecipeCards];
  }, [products, recipes, masterCategories]);

  // 3. Load Saved Orders from Backend
  const loadSavedOrders = useCallback(async (overrideToken = activePortalToken) => {
    try {
      const savedOrders = await fetchSavedOrders(overrideToken);
      if (activeTokenRef.current !== overrideToken) return; // the identity changed meanwhile: discard
      if (savedOrders) {
        setOrderHistory(savedOrders);
      }
    } catch (err) {
      if (isStaleAuthContext(err)) return;
      console.warn('Could not load saved orders from backend:', err);
    }
  }, [activePortalToken]);

  const loadActiveTables = useCallback(async (overrideToken = activePortalToken) => {
    if (!overrideToken) {
      setActiveTables([]);
      return;
    }
    try {
      const liveTables = await fetchTables({ activeOnly: true }, overrideToken);
      if (activeTokenRef.current !== overrideToken) return; // the identity changed meanwhile: discard
      setActiveTables(Array.isArray(liveTables) ? liveTables : []);
    } catch (err) {
      if (isStaleAuthContext(err)) return;
      console.warn('Could not load active restaurant tables:', err);
    }
  }, [activePortalToken]);

  // Whenever the acting identity changes (sign-in, sign-out, another session), everything fetched under the previous
  // identity is removed at once, so the previous user's / tenant's data is never visible while the new session loads.
  useEffect(() => {
    if (!initialSettingsRef.current) initialSettingsRef.current = settings;
    setProducts([]);
    setRecipes([]);
    setMasterCategories([]);
    setActiveTables([]);
    setOrderHistory([]);
    setSettings(initialSettingsRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePortalToken]);

  const posHydratedTokenRef = useRef(null);

  // Role-scoped & Staged Initial Fetch (prevents pre-login waste & middleware DB contention)
  useEffect(() => {
    if (!verifiedUser || !activePortalToken) {
      posHydratedTokenRef.current = null;
      verifyHealth();
      return;
    }

    const role = String(verifiedUser.role || '').toLowerCase();
    const isPosInteractiveView = ['pos', 'waiter', 'table-select'].includes(viewMode);
    let cancelled = false;

    const initialize = async () => {
      await verifyHealth();
      if (cancelled) return;

      if (role === 'superadmin') {
        return;
      }

      if (role === 'kitchen') {
        return;
      }

      if (role === 'inventory') {
        await loadBackendProducts(activePortalToken);
        return;
      }

      if (role === 'accountant') {
        await loadSavedOrders(activePortalToken);
        return;
      }

      if (role === 'waiter' || role === 'cashier' || isPosInteractiveView) {
        if (posHydratedTokenRef.current === activePortalToken) return;
        posHydratedTokenRef.current = activePortalToken;
        // Stage in two small batches to avoid simultaneous DB middleware contention
        await Promise.all([
          loadBackendProducts(activePortalToken),
          loadActiveTables(activePortalToken),
        ]);
        if (cancelled) return;
        await Promise.all([
          loadBackendRecipes(activePortalToken),
          loadSavedOrders(activePortalToken),
        ]);
        return;
      }

      // admin / shopadmin / manager on portal views: load catalog products only; defer POS tables/recipes/orders until POS view
      await loadBackendProducts(activePortalToken);
    };

    initialize();
    return () => {
      cancelled = true;
    };
  }, [
    verifiedUser,
    activePortalToken,
    viewMode,
    verifyHealth,
    loadBackendProducts,
    loadBackendRecipes,
    loadSavedOrders,
    loadActiveTables,
  ]);

  // Incremental Socket.IO state synchronization (0-HTTP-call patching on order/KOT/table/availability events)
  useEffect(() => {
    if (!verifiedUser || !activePortalToken) return;

    let tableSyncTimer = null;
    let productSyncTimer = null;
    let recipeSyncTimer = null;
    let orderSyncTimer = null;

    const scheduleTableSync = () => {
      if (tableSyncTimer) return;
      tableSyncTimer = setTimeout(() => {
        tableSyncTimer = null;
        loadActiveTables();
      }, 120);
    };

    const scheduleOrderTableFallbackSync = () => {
      if (orderSyncTimer) return;
      orderSyncTimer = setTimeout(() => {
        orderSyncTimer = null;
        loadSavedOrders();
        loadActiveTables();
      }, 120);
    };

    const scheduleProductSync = () => {
      if (productSyncTimer) return;
      productSyncTimer = setTimeout(() => {
        productSyncTimer = null;
        loadBackendProducts();
      }, 120);
    };

    const scheduleRecipeSync = () => {
      if (recipeSyncTimer) return;
      recipeSyncTimer = setTimeout(() => {
        recipeSyncTimer = null;
        fetchRecipes({ status: 'Active' }, activePortalToken)
          .then((list) => setRecipes(Array.isArray(list) ? list : []))
          .catch(() => {});
      }, 120);
    };

    const handleOrderKotEvent = (payload) => {
      if (!payload || payload.action === 'merge') {
        scheduleOrderTableFallbackSync();
        return;
      }
      const ord = payload.order || (payload.orderId || payload._id ? payload : null);
      if (!ord || (!ord._id && !ord.id && !ord.orderId && !ord.orderNumber)) {
        scheduleOrderTableFallbackSync();
        return;
      }
      setOrderHistory((prev) => upsertRealtimeOrder(prev, ord));
      setActiveTables((prev) => applyOrderEventToTablesList(prev, ord));
    };

    const handleTableEvent = (payload) => {
      setActiveTables((prev) => {
        const { nextTables, needsRefetch } = applyTableRealtimeEvent(prev, payload);
        if (needsRefetch) scheduleTableSync();
        return nextTables;
      });
    };

    const handleMenuEvent = (payload) => {
      if (payload?.type === 'recipe') {
        setRecipes((prev) => {
          const { nextList, needsRefetch } = applyMenuRealtimePatch(prev, payload, 'recipe');
          if (needsRefetch) scheduleRecipeSync();
          return nextList;
        });
        return;
      }
      setProducts((prev) => {
        const { nextList, needsRefetch } = applyMenuRealtimePatch(prev, payload, 'product');
        if (needsRefetch) scheduleProductSync();
        return nextList;
      });
    };

    const handleReconnectSync = () => {
      const role = String(verifiedUser.role || '').toLowerCase();
      if (['superadmin', 'kitchen'].includes(role)) return;
      if (['waiter', 'cashier'].includes(role) || ['pos', 'waiter', 'table-select'].includes(viewMode)) {
        loadSavedOrders();
        loadActiveTables();
      }
    };

    const unsubOrderKot = subscribeRealtimeEvents(
      [
        SOCKET_EVENTS.ORDER_CREATED,
        SOCKET_EVENTS.ORDER_UPDATED,
        SOCKET_EVENTS.ORDER_CANCELLED,
        SOCKET_EVENTS.ORDER_COMPLETED,
        SOCKET_EVENTS.KOT_CREATED,
        SOCKET_EVENTS.KOT_UPDATED,
        SOCKET_EVENTS.KOT_CANCELLED,
      ],
      handleOrderKotEvent
    );
    const unsubTables = subscribeRealtimeEvents(
      [
        SOCKET_EVENTS.TABLE_CREATED,
        SOCKET_EVENTS.TABLE_UPDATED,
        SOCKET_EVENTS.TABLE_STATUS_CHANGED,
      ],
      handleTableEvent
    );
    const unsubMenu = subscribeRealtimeEvents(
      [
        SOCKET_EVENTS.MENU_ITEM_CREATED,
        SOCKET_EVENTS.MENU_ITEM_UPDATED,
        SOCKET_EVENTS.MENU_AVAILABILITY_CHANGED,
      ],
      handleMenuEvent
    );
    // Reconciles on reconnect / online / wake-from-sleep; polls only while Socket.IO is unhealthy
    const syncController = createConnectionAwareSyncController({
      syncFn: handleReconnectSync,
      isHealthyFn: isRealtimeHealthy,
      onReconnectSubscribe: onRealtimeReconnect,
      disconnectedPollMs: 15000,
      healthyReconcileMs: 300000,
      sleepThresholdMs: 30000,
    });

    window.addEventListener('laban_recipes_updated', scheduleRecipeSync);
    return () => {
      if (tableSyncTimer) clearTimeout(tableSyncTimer);
      if (productSyncTimer) clearTimeout(productSyncTimer);
      if (recipeSyncTimer) clearTimeout(recipeSyncTimer);
      if (orderSyncTimer) clearTimeout(orderSyncTimer);
      unsubOrderKot();
      unsubTables();
      unsubMenu();
      syncController.destroy();
      window.removeEventListener('laban_recipes_updated', scheduleRecipeSync);
    };
  }, [verifiedUser, activePortalToken, viewMode, loadBackendProducts, loadSavedOrders, loadActiveTables]);

  // Portal Auth Handlers (Super Admin, Shop Admin, Manager, Cashier, Waiter, Kitchen, Accountant, Inventory)
  const handleAdminLoginSuccess = (token, user, role) => {
    const rawRole = (user?.role || role || '').toLowerCase();
    const resolvedRole = rawRole || 'cashier';
    const portal = portalForRole(resolvedRole);

    // Signing in writes ONLY this portal; sessions held by other portals stay exactly as they are.
    // A different session previously stored under this same portal is superseded: end it on the server
    // (session-only revoke, no attendance side effect) so it is not left alive without any reference.
    const superseded = readPortalToken(portal);
    if (superseded && superseded !== token) revokeOwnSession(superseded);

    writePortalSession(portal, token, user);
    applyPortalState(portal, token, user);
    switchPortal(portal); // binds THIS tab to the session that was just authenticated
    setVerifiedAuth({ token, user: { ...user, role: resolvedRole }, isChecking: false });

    if (portal === 'admin' && pendingAdminNav) {
      setAdminInitialTab(pendingAdminNav);
      setPendingAdminNav(null);
    }
    navigateTo(getHomeModeForRole(PORTAL_ROLE[portal]));

    try {
      const savedRedirect = sessionStorage.getItem('laban_redirect_after_login');
      if (savedRedirect) {
        sessionStorage.removeItem('laban_redirect_after_login');
        const savedMode = getInitialViewMode(savedRedirect);
        if (savedMode !== 'login' && isRoleAllowedForMode(resolvedRole, savedMode)) {
          navigateTo(savedMode, true);
        }
      }
    } catch {}
  };

  const resetProtectedUi = () => {
    setVerifiedAuth({ token: null, user: null, isChecking: false });
    setProducts([]);
    setRecipes([]);
    setActiveTables([]);
    setOrderHistory([]);
  };

  /**
   * Signs ONE session out. The exact session (portal, token, user, tenant, session id) is captured when the click
   * happens; the server ends exactly that session (and checks that same user's attendance out). When the answer arrives
   * only the browser references to THAT session are removed: a newer session that replaced it, another user's session
   * and other portals are never touched, and the visible identity is not signed out unless it was this session.
   * If the server cannot confirm (network, outage) the device is still signed out locally, but the user is told the
   * server-side session could not be confirmed ended - never a false "revoked".
   */
  const signOutPortal = async (portal) => {
    const token = portal ? readPortalToken(portal) : null;
    if (!token) {
      if (!activeTokenRef.current) navigateTo('login');
      return;
    }
    const outcome = await logoutWithAttendance(token);
    if (outcome.revoked && !outcome.alreadyInvalid) {
      try {
        window.dispatchEvent(new CustomEvent('laban_attendance_updated'));
      } catch {}
    }

    const { activeWas } = clearSessionReferences(token);
    if (activeWas) {
      resetProtectedUi();
      navigateTo('login');
    }

    if (!outcome.revoked) {
      try {
        window.alert(
          'You were signed out on this device, but the server could not confirm that your session was ended ' +
            '(' + (outcome.reason || 'no response') + '). It stays valid on the server until it expires; ' +
            'sign in again and use "Log out of all devices" in your profile to end it now.'
        );
      } catch {}
    }
  };

  // The visible "Sign out" always ends the session this tab is acting as
  const handleLogout = () => signOutPortal(activePortalRef.current);
  const handleSuperAdminLogout = () => signOutPortal('superadmin');
  const handleManagerLogout = () => signOutPortal('manager');
  const handleCashierLogout = () => signOutPortal('cashier');
  const handleAdminLogout = () => signOutPortal('admin');

  /**
   * The server revoked sessions on request of this user (profile page). The acting user and session were captured
   * when the request STARTED (actor), never read from whatever is active when the answer arrives.
   *   'session'  one session id (the server confirmed it)
   *   'all'      every session of the actor: the actor's own session is confirmed revoked; the actor's other stored
   *              sessions are re-checked with the server (a session created meanwhile survives, a revoked one is cleared)
   *   'others'   same re-check for every stored session of the actor except the one that stays
   * Other users' sessions are never examined.
   */
  const handleSessionsRevoked = ({ scope, sessionId = null, actor = null } = {}) => {
    const clearExact = (sid) => {
      let activeCleared = false;
      portalsReferencing({ sessionId: sid }).forEach((p) => {
        const { activeWas } = clearSessionReferences(readPortalToken(p));
        activeCleared = activeCleared || activeWas;
      });
      if (activeCleared) {
        resetProtectedUi();
        navigateTo('login');
      }
    };
    if (scope === 'session' && sessionId) {
      clearExact(sessionId);
      return;
    }
    if (!actor?.userId) return;
    if (scope === 'all' && actor.sessionId) clearExact(actor.sessionId);
    if (scope === 'all' || scope === 'others') {
      portalsReferencing({ userId: actor.userId, exceptSessionId: scope === 'others' ? actor.sessionId : null }).forEach((p) =>
        revalidateStored(p, readPortalToken(p))
      );
    }
  };

  const handleNavigateRail = (view) => {
    if (view === 'superadmin') {
      if (verifiedRole === 'superadmin') {
        navigateTo('superadmin');
      } else {
        alert('Access restricted: Super Admin platform credentials required.');
      }
      return;
    }
    if (view === 'profile') {
      navigateTo('profile');
      return;
    }
    if (['pos', 'orders', 'refund', 'table-select'].includes(view)) {
      if (verifiedRole !== 'cashier') {
        alert('Access restricted: Only Cashier accounts can access Counter POS.');
        navigateTo(getHomeModeForRole(verifiedRole), true);
        return;
      }
      navigateTo(view);
      return;
    }
    if (view === 'menu') {
      if (verifiedRole !== 'cashier') {
        alert('Access restricted: Only Cashier accounts can open POS counter menu.');
        return;
      }
      handleOpenMenuManagement();
      return;
    }
    if (view === 'manager') {
      if (['manager', 'admin', 'shopadmin'].includes(verifiedRole)) {
        navigateTo('manager');
      } else {
        alert('Access restricted: Cashier accounts cannot open the Manager Portal.');
      }
      return;
    }
    if (view === 'waiter' || view === 'kitchen' || view === 'accountant' || view === 'inventory') {
      if (isRoleAllowedForMode(verifiedRole, view)) {
        navigateTo(view);
      } else {
        alert('Access restricted for your account role.');
      }
      return;
    }
    if (view === 'admin' || view === 'overview') {
      if (['admin', 'shopadmin'].includes(verifiedRole)) {
        setAdminInitialTab('overview');
        navigateTo('admin');
      } else if (verifiedRole === 'manager') {
        navigateTo('manager');
      } else {
        alert('Access restricted: Shop Administrator permissions required.');
      }
      return;
    }
    if (view === 'settings') {
      if (['admin', 'shopadmin'].includes(verifiedRole)) {
        setAdminInitialTab('settings');
        navigateTo('admin');
      } else if (verifiedRole === 'manager') {
        navigateTo('manager');
      } else {
        alert('Access restricted: Shop Administrator permissions required.');
      }
      return;
    }
  };

  const handleProductCreated = (newProduct) => {
    // If product is created, make it appear in the catalog immediately
    setProducts((prev) => {
      const exists = prev.some((p) => p.name.toLowerCase() === newProduct.name.toLowerCase());
      if (exists) {
        return prev.map((p) => (p.name.toLowerCase() === newProduct.name.toLowerCase() ? newProduct : p));
      }
      return [newProduct, ...prev];
    });
  };

  const handleProductUpdated = (updatedProduct) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === updatedProduct.id || p._id === updatedProduct.id || p.name.toLowerCase() === updatedProduct.name.toLowerCase()
          ? { ...p, ...updatedProduct, id: updatedProduct.id || updatedProduct._id }
          : p
      )
    );
  };

  // --- Bill Manager Handlers (Hold, Switch, New, Merge) ---
  const updateActiveBill = useCallback((updater) => {
    setOpenBills((prevBills) =>
      prevBills.map((b) => (b.id === activeBillId ? updater(b) : b))
    );
  }, [activeBillId]);

  const handleHoldCurrentBill = () => {
    if (!activeBill) return;

    const willBeHeld = !activeBill.isHeld;
    updateActiveBill((bill) => ({
      ...bill,
      isHeld: willBeHeld,
      title: bill.title.replace(' [HELD]', '') + (willBeHeld ? ' [HELD]' : ''),
    }));

    // If holding the current bill, switch to an unheld open bill or create a new one
    if (willBeHeld) {
      const otherUnheldBill = openBills.find(
        (b) => b.id !== activeBill.id && !b.isHeld
      );
      if (otherUnheldBill) {
        setActiveBillId(otherUnheldBill.id);
      } else {
        handleNewBill();
      }
    }
  };

  const handleNewBill = () => {
    const newId = `bill_${Date.now()}`;
    const seq = openBills.length + 1;
    const defaultTableName =
      activeTables.find((t) => t.status === 'Available')?.name ||
      activeTables[0]?.name ||
      '';
    const newBill = {
      id: newId,
      title: `Bill #${seq}`,
      serviceType: 'Takeaway',
      tableNumber: defaultTableName,
      cartItems: [],
      isHeld: false,
      createdAt: new Date().toISOString(),
      };

    setOpenBills((prev) => [...prev, newBill]);
    setActiveBillId(newId);
  };

  const handleSwitchBill = (billId) => {
    setActiveBillId(billId);
    setOrderError(null);
  };

  const handleCloseBill = (billId) => {
    const billToClose = openBills.find((b) => b.id === billId);
    if (!billToClose) return;

    if ((billToClose.cartItems || []).length > 0) {
      if (!window.confirm(`Discard ${billToClose.title} with ${(billToClose.cartItems || []).length} items?`)) {
        return;
      }
    }

    if (openBills.length === 1) {
      // Just clear items if it's the last bill
      updateActiveBill((b) => ({ ...b, cartItems: [], isHeld: false }));
      return;
    }

    const remaining = openBills.filter((b) => b.id !== billId);
    setOpenBills(remaining);
    if (activeBillId === billId) {
      setActiveBillId(remaining[0].id);
    }
  };

  const handleMergeBills = ({
    sourceBillId,
    targetBillId,
    resultingServiceType,
    resultingTableNumber,
  }) => {
    const target = openBills.find((b) => b.id === targetBillId);
    const source = openBills.find((b) => b.id === sourceBillId);

    if (!target || !source) return;

    // Combine matching products by adding their quantities
    const combinedMap = new Map();

    (target.cartItems || []).forEach((item) => {
      combinedMap.set(item.name, { ...item });
    });

    (source.cartItems || []).forEach((item) => {
      if (combinedMap.has(item.name)) {
        const existing = combinedMap.get(item.name);
        existing.quantity += item.quantity;
        existing.total = existing.price * existing.quantity;
      } else {
        combinedMap.set(item.name, { ...item });
      }
    });

    const combinedItems = Array.from(combinedMap.values());

    setOpenBills((prev) => {
      // Update target bill with combined items and resulting order type
      const updatedTarget = {
        ...target,
        serviceType: resultingServiceType,
        tableNumber: resultingServiceType === 'Dine in' ? resultingTableNumber : null,
        cartItems: combinedItems,
        isHeld: false,
        title: `${target.title} (Merged)`,
        };

      // Remove source bill and update target
      return prev
        .filter((b) => b.id !== sourceBillId)
        .map((b) => (b.id === targetBillId ? updatedTarget : b));
    });

    setActiveBillId(targetBillId);
  };

  // Cart operations on Active Bill (stable identities so memoized POS children skip unrelated renders)
  const activeBillRef = useRef(activeBill);
  activeBillRef.current = activeBill;

  const handleAddToCart = useCallback((product) => {
    // Do not allow adding parent Variants item directly without picking a variant
    if (
      product.itemType === 'variants' &&
      Array.isArray(product.variants) &&
      product.variants.length > 0 &&
      !product.variantName
    ) {
      return;
    }

    const lineKey = product.id || product._id;
    const trackItemStock = product.trackStock !== false && !product.isRecipe;
    const availableStock = product.stockQuantity !== undefined ? Number(product.stockQuantity) : Infinity;

    const currentCartItem = (activeBillRef.current?.cartItems || []).find((it) => (it.id || it._id) === lineKey);
    const nextQty = (currentCartItem?.quantity || 0) + 1;
    if (trackItemStock && nextQty > availableStock) {
      setOrderError(
        `Only ${availableStock} unit(s) available in stock for "${product.name}".`
      );
      return;
    }

    setOrderError(null);
    updateActiveBill((bill) => {
      const existing = (bill.cartItems || []).find((item) => (item.id || item._id) === lineKey);
      let updatedCart;
      if (existing) {
        updatedCart = bill.cartItems.map((item) =>
          (item.id || item._id) === lineKey
            ? { ...item, quantity: item.quantity + 1, total: item.price * (item.quantity + 1) }
            : item
        );
      } else {
        updatedCart = [...(bill.cartItems || []), { ...product, id: lineKey, quantity: 1, total: product.price }];
      }
      return { ...bill, cartItems: updatedCart };
    });
  }, [updateActiveBill]);

  const handleRemoveItem = useCallback((id) => {
    updateActiveBill((bill) => ({
      ...bill,
      cartItems: bill.cartItems.filter((item) => item.id !== id),
    }));
  }, [updateActiveBill]);

  const handleUpdateQuantity = useCallback((id, newQty) => {
    if (newQty <= 0) {
      handleRemoveItem(id);
      return;
    }
    const targetItem = (activeBillRef.current?.cartItems || []).find((it) => (it.id || it._id) === id);
    if (
      targetItem &&
      targetItem.trackStock !== false &&
      !targetItem.isRecipe &&
      targetItem.stockQuantity !== undefined &&
      newQty > Number(targetItem.stockQuantity)
    ) {
      setOrderError(
        `Only ${targetItem.stockQuantity} unit(s) available in stock for "${targetItem.name}".`
      );
      return;
    }
    setOrderError(null);
    updateActiveBill((bill) => ({
      ...bill,
      cartItems: bill.cartItems.map((item) =>
        (item.id || item._id) === id
          ? { ...item, quantity: newQty, total: item.price * newQty }
          : item
      ),
    }));
  }, [updateActiveBill, handleRemoveItem]);

  const handleClearCart = useCallback(() => {
    if ((activeBillRef.current?.cartItems || []).length === 0) return;
    if (window.confirm('Clear all items from this order?')) {
      updateActiveBill((bill) => ({ ...bill, cartItems: [] }));
      setOrderError(null);
    }
  }, [updateActiveBill]);

  // Updation for an item already in the current bill (quantity, custom price, instructions)
  const handleUpdateCartItem = (updatedItem) => {
    updateActiveBill((bill) => ({
      ...bill,
      cartItems: bill.cartItems.map((item) =>
        item.id === updatedItem.id
          ? {
              ...item,
              quantity: Number(updatedItem.quantity) || 1,
              price: Number(updatedItem.price) !== undefined ? Number(updatedItem.price) : item.price,
              notes: (updatedItem.notes || '').trim(),
              total: (Number(updatedItem.price) !== undefined ? Number(updatedItem.price) : item.price) * (Number(updatedItem.quantity) || 1),
            }
          : item
      ),
    }));
    setBillItemToUpdate(null);
  };

  // Active menu token: the signed-in Admin, Manager, Cashier or Super Admin session (null when signed out)
  const activeMenuToken =
    adminToken || managerToken || cashierToken || superAdminToken || null;

  // Updation for a menu item directly from the billing side catalog (Direct edit without number lock)
  const handleOpenEditProductFromPOS = (product) => {
    setProductToEditOnPOS(product);
  };

  // After menu update directly from catalog
  const handleProductUpdatedFromPOS = (updatedProd) => {
    handleProductUpdated(updatedProd);
    setProductToEditOnPOS(null);
  };

  const handleCloseEditProductModal = () => {
    setProductToEditOnPOS(null);
  };

  // Open Menu Management directly from Billing page (Direct access without number lock)
  const handleOpenMenuManagement = useCallback(() => {
    setShowMenuManagementModal(true);
  }, []);

  // Close Menu Management modal
  const handleCloseMenuManagementModal = useCallback(() => {
    setShowMenuManagementModal(false);
    setProductToEditOnPOS(null);
    setShowAddProductModal(false);
  }, []);

  const handleProductCreatedFromPOS = (newProduct) => {
    handleProductCreated(newProduct);
    setShowAddProductModal(false);
  };

  const handleCloseAddProductModal = () => {
    setShowAddProductModal(false);
  };

  // 4. Confirm Payment and Send Order to Backend
  const handleConfirmOrder = async (orderPayload) => {
    setIsSubmittingOrder(true);
    setOrderError(null);

    try {
      // Send order to backend API
      const token = cashierToken || adminToken || managerToken || superAdminToken;
      const savedOrder = await createOrder(orderPayload, token);

      // ONLY after backend successfully saves the order:
      // - Update order history
      setOrderHistory((prev) => [savedOrder, ...prev]);

      try {
        const stored = JSON.parse(localStorage.getItem('laban_pos_orders') || '[]');
        const nextList = [savedOrder, ...stored.filter((o) => (o._id || o.id) !== (savedOrder._id || savedOrder.id))].slice(0, 100);
        localStorage.setItem('laban_pos_orders', JSON.stringify(nextList));
      } catch {}

      // - Deduct stock immediately from frontend products catalog state (including per-variant stock)
      const itemsSold = orderPayload.cartItems || orderPayload.items || [];
      if (Array.isArray(itemsSold) && itemsSold.length > 0) {
        setProducts((prev) =>
          prev.map((prod) => {
            const prodIdStr = String(prod._id || prod.id);
            const soldLines = itemsSold.filter(
              (it) =>
                (it.product && String(it.product) === prodIdStr) ||
                (!it.variantName && it.name && it.name.trim().toLowerCase() === prod.name.trim().toLowerCase())
            );
            if (soldLines.length === 0) return prod;

            if (prod.itemType === 'variants' && Array.isArray(prod.variants) && prod.variants.length > 0) {
              const nextVariants = prod.variants.map((v) => {
                const matchLine = soldLines.find(
                  (sl) =>
                    (sl.variantId && v._id && String(v._id) === String(sl.variantId)) ||
                    (sl.variantName && String(v.name || '').trim().toLowerCase() === String(sl.variantName).trim().toLowerCase())
                );
                if (!matchLine) return v;
                const soldQty = Number(matchLine.quantity) || 1;
                const nextVarStock = Math.max(0, Number(v.stockQuantity ?? 0) - soldQty);
                return { ...v, stockQuantity: nextVarStock };
              });
              const totalVarStock = nextVariants.reduce((sum, v) => sum + Number(v.stockQuantity ?? 0), 0);
              return {
                ...prod,
                variants: nextVariants,
                stockQuantity: totalVarStock,
                stock: totalVarStock,
                };
            }

            const totalQty = soldLines.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0);
            const currentStock = Number(prod.stockQuantity ?? prod.stock ?? 50);
            const nextStock = Math.max(0, currentStock - totalQty);
            return {
              ...prod,
              stockQuantity: nextStock,
              stock: nextStock,
              isAvailable: nextStock > 0 ? (prod.isAvailable !== false) : false,
              };
          })
        );
      }

      // Patch activeTables immediately from savedOrder (no redundant products/recipes/tables HTTP refetch)
      setActiveTables((prev) => applyOrderEventToTablesList(prev, savedOrder));

      try {
        localStorage.setItem('laban_last_order_timestamp', String(Date.now()));
      } catch {}

      // Separate printing workflows:
      // - Takeaway: Auto-print KOT + Customer Bill together ('both')
      // - Dine In: Auto-print KOT ONLY ('kot'), never customer bill during initial creation
      const isSavedDineIn = savedOrder.serviceType === 'Dine in';
      setKotOverrideData(null);
      setKotInitialMode(isSavedDineIn ? 'kot' : 'both');
      setAllowBillInModal(!isSavedDineIn);
      setAllowKotInModal(true);
      setActiveKOTOrder(savedOrder);
      setIsReprintMode(false);
      setAutoPrintTrigger(true);
      setPendingTableDraft(null);
      if (viewMode === 'table-select') {
        navigateTo('pos');
      }

      // - If multiple bills open, close the paid bill; otherwise reset active bill
      if (openBills.length > 1) {
        const remaining = openBills.filter((b) => b.id !== activeBillId);
        setOpenBills(remaining);
        setActiveBillId(remaining[0].id);
      } else {
        updateActiveBill((b) => ({ ...b, cartItems: [], isHeld: false }));
      }
      setMobileTab('catalog');
    } catch (err) {
      console.error('Order creation error:', err);
      // DO NOT mark order as paid if backend saving fails
      setOrderError(
        err.message || 'Could not save order to backend database. Please check connection and retry.'
      );
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  // 4b. Append additional items to an occupied Dine In order & print KOT for new items only
  const handleAddItemsToExistingOrder = async (draftPayload) => {
    if (!addingToOrder?.order) return;
    setIsSubmittingOrder(true);
    setOrderError(null);
    try {
      const token = cashierToken || adminToken || managerToken || superAdminToken;
      const targetId = addingToOrder.order._id || addingToOrder.order.orderNumber;
      const { order: updatedOrder, newKot } = await addItemsToOrder(
        targetId,
        {
          items: draftPayload.items,
          kitchenNotes: draftPayload.kitchenNotes || '',
        },
        token
      );

      setOrderHistory((prev) => upsertRealtimeOrder(prev, updatedOrder));
      setActiveTables((prev) => applyOrderEventToTablesList(prev, updatedOrder));

      try {
        localStorage.setItem('laban_last_order_timestamp', String(Date.now()));
      } catch {}

      setKotOverrideData(newKot);
      setKotInitialMode('kot');
      setAllowBillInModal(false);
      setAllowKotInModal(true);
      setActiveKOTOrder(updatedOrder);
      setIsReprintMode(false);
      setAutoPrintTrigger(true);

      setAddingToOrder(null);
      updateActiveBill((b) => ({ ...b, cartItems: [], isHeld: false }));
      setMobileTab('catalog');
    } catch (err) {
      setOrderError(err.message || 'Could not add items to table order.');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  // 5. Reprint KOT Action
  const handleSelectOrderToReprint = (order) => {
    setKotOverrideData(null);
    setKotInitialMode(order?.paymentStatus === 'PENDING' ? 'kot' : 'receipt');
    setAllowBillInModal(order?.paymentStatus !== 'PENDING' || order?.orderStatus === 'BILLED');
    setAllowKotInModal(true);
    setActiveKOTOrder(order);
    setIsReprintMode(true);
    setAutoPrintTrigger(false);
    setShowHistoryModal(false);
  };

  const handleOpenHistoryModal = useCallback(() => {
    navigateTo('orders');
  }, [navigateTo]);

  const handleOpenMergeModal = useCallback(() => setShowMergeModal(true), []);
  const handleRetryCatalogLoad = useCallback(() => {
    loadBackendProducts();
    loadBackendRecipes();
  }, [loadBackendProducts, loadBackendRecipes]);
  const handleOpenEditCartItem = useCallback((item) => setBillItemToUpdate(item), []);
  const handleCancelAddItems = useCallback(() => {
    setAddingToOrder(null);
    updateActiveBill((b) => ({ ...b, cartItems: [] }));
  }, [updateActiveBill]);
  const handleClearOrderError = useCallback(() => setOrderError(null), []);
  const handleProceedToTableSelect = useCallback((draft) => {
    setOrderError(null);
    setPendingTableDraft(draft);
    navigateTo('table-select');
  }, [navigateTo]);
  const handleOpenTablesFromPOS = useCallback(() => {
    setOrderError(null);
    setPendingTableDraft(null);
    navigateTo('table-select');
  }, [navigateTo]);

  // Selective idle preload of KOT/receipt print modal only for Cashier & Waiter workflows
  useEffect(() => {
    if (!verifiedUser || viewMode === 'login') return;
    if (verifiedRole !== 'cashier' && verifiedRole !== 'waiter') return;
    const timer = setTimeout(() => {
      import('./components/KOTModal').catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [verifiedUser, verifiedRole, viewMode]);

  // =============================================================
  // 0. PUBLIC ACCOUNT ACTIVATION & PASSWORD RESET ROUTES
  // =============================================================
  if (viewMode === 'activate-account') {
    return (
      <LazyBoundary resetKey="activate-account" fallback={<PortalLoadingFallback label="Loading account activation..." />}>
        <ActivateAccountPage mode="activate" onGoToLogin={() => navigateTo('login', true)} />
      </LazyBoundary>
    );
  }
  if (viewMode === 'reset-password') {
    return (
      <LazyBoundary resetKey="reset-password" fallback={<PortalLoadingFallback label="Loading password reset..." />}>
        <ActivateAccountPage mode="reset" onGoToLogin={() => navigateTo('login', true)} />
      </LazyBoundary>
    );
  }

  // =============================================================
  // 0. SESSION VERIFICATION GATE (Prevents rendering protected routes before backend role validation)
  // =============================================================
  if (isVerifyingInitialAuth) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-slate-700 font-sans antialiased">
        <div className="inline-block h-7 w-7 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
        <p className="mt-3 text-xs font-medium text-slate-500">Verifying account permissions...</p>
      </div>
    );
  }

  // =============================================================
  // 1. FULL-SCREEN LOGIN PAGE (Unauthenticated Users or /login)
  // =============================================================
  if (!verifiedUser || viewMode === 'login') {
    return (
      <LoginPage
        initialRole={activeLoginRole}
        onLoginSuccess={handleAdminLoginSuccess}
      />
    );
  }

  // =============================================================
  // 2. STRICT ROLE-BASED ROUTE GUARD
  // =============================================================
  if (!isRoleAllowedForMode(verifiedRole, viewMode)) {
    const safeHomeMode = getHomeModeForRole(verifiedRole);
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-slate-800 font-sans antialiased">
        <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xs border border-slate-200 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-rose-50 text-rose-600 border border-rose-200 mb-3">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-base font-bold text-slate-900">Access Restricted</h2>
          <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
            Your role ({verifiedRole || 'unknown'}) does not have permission to access this page.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => navigateTo(safeHomeMode, true)}
              className="w-full h-8 rounded-md bg-orange-500 text-xs font-medium text-white hover:bg-orange-600 transition-colors cursor-pointer"
            >
              Go to My Dashboard
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full h-8 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Sign Out / Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render Dedicated Orders & Receipts Page View (/orders)
  if (viewMode === 'orders') {
    return (
      <LazyBoundary resetKey="orders" fallback={<PortalLoadingFallback label="Loading orders..." />}>
        <div className="flex flex-col min-h-screen bg-[#F4F5F7] text-slate-800 font-sans antialiased">
          {/* Orders Page Main Content */}
          <div className="flex-1 flex flex-col min-w-0">
            <OrdersPage
              onSwitchToPOS={() => navigateTo('pos')}
              onOpenTables={() => {
                setPendingTableDraft(null);
                navigateTo('table-select');
              }}
              onSelectOrderToReprint={handleSelectOrderToReprint}
            />
          </div>

          {/* Bottom Navigation Bar */}
          <div className="w-full shrink-0 sticky bottom-0 z-30">
            <POSNavRail
              activeView={showMenuManagementModal ? 'menu' : 'orders'}
              onNavigate={handleNavigateRail}
              onOpenHistory={() => navigateTo('orders')}
              onOpenMenuManagement={handleOpenMenuManagement}
              currentUser={verifiedUser}
              isSuperAdminLoggedIn={!!superAdminToken}
              superAdminUser={superAdminUser}
              isAdminLoggedIn={!!adminToken}
              adminUser={adminUser}
              isManagerLoggedIn={!!managerToken}
              managerUser={managerUser}
              isCashierLoggedIn={!!cashierToken}
              cashierUser={cashierUser}
              onLogout={handleLogout}
              onOpenProfile={() => navigateTo('profile')}
              onSuperAdminLogout={handleSuperAdminLogout}
              onAdminLogout={handleAdminLogout}
              onManagerLogout={handleManagerLogout}
              onCashierLogout={handleCashierLogout}
            />
          </div>

          {/* Printable KOT Modal for orders viewed in Orders & Receipts */}
          {activeKOTOrder && (
            <Suspense fallback={null}>
              <KOTModal
                order={activeKOTOrder}
                settings={settings}
                isReprint={isReprintMode}
                autoPrint={autoPrintTrigger}
                initialMode={kotInitialMode}
                allowBillPrint={allowBillInModal}
                allowKotPrint={allowKotInModal}
                onClose={() => {
                  setActiveKOTOrder(null);
                  setAutoPrintTrigger(false);
                }}
                onNewOrder={() => {
                  setActiveKOTOrder(null);
                  setAutoPrintTrigger(false);
                }}
              />
            </Suspense>
          )}
          {/* Menu Management Modal (When accessed from Orders View) */}
          {showMenuManagementModal && (
            <Suspense fallback={null}>
              <MenuManagementModal
                isOpen={showMenuManagementModal}
                onClose={handleCloseMenuManagementModal}
                products={products}
                token={activeMenuToken}
                onOpenAddProduct={() => setShowAddProductModal(true)}
                onOpenEditProduct={(prod) => setProductToEditOnPOS(prod)}
                onProductUpdated={handleProductUpdatedFromPOS}
              />
            </Suspense>
          )}

          {/* Edit Menu Product Modal */}
          {!!productToEditOnPOS && (
            <Suspense fallback={null}>
              <EditProductModal
                isOpen={!!productToEditOnPOS}
                onClose={handleCloseEditProductModal}
                product={productToEditOnPOS}
                token={activeMenuToken}
                onProductUpdated={handleProductUpdatedFromPOS}
              />
            </Suspense>
          )}

          {/* Add New Product Modal */}
          {showAddProductModal && (
            <Suspense fallback={null}>
              <AddProductModal
                isOpen={showAddProductModal}
                onClose={handleCloseAddProductModal}
                token={activeMenuToken}
                onProductCreated={handleProductCreatedFromPOS}
              />
            </Suspense>
          )}
        </div>
      </LazyBoundary>
    );
  }

  // Render Dedicated Refunds & Cancellations View (/refunds)
  if (viewMode === 'refund') {
    return (
      <LazyBoundary resetKey="refund" fallback={<PortalLoadingFallback label="Loading refunds..." />}>
        <div className="flex flex-col min-h-screen bg-[#F4F5F7] text-slate-800 font-sans antialiased">
          {/* Refunds Page Main Content */}
          <div className="flex-1 flex flex-col min-w-0">
            <RefundsPage
              token={adminToken || managerToken || cashierToken || superAdminToken || null}
              onSwitchToPOS={() => navigateTo('pos')}
              onSelectOrderToReprint={handleSelectOrderToReprint}
              onRefundCompleted={() => {
                loadBackendProducts();
                loadBackendRecipes();
                loadSavedOrders();
              }}
            />
          </div>

          {/* Bottom Navigation Bar */}
          <div className="w-full shrink-0 sticky bottom-0 z-30">
            <POSNavRail
              activeView="refund"
              onNavigate={handleNavigateRail}
              onOpenHistory={() => navigateTo('orders')}
              onOpenMenuManagement={handleOpenMenuManagement}
              currentUser={verifiedUser}
              isSuperAdminLoggedIn={!!superAdminToken}
              superAdminUser={superAdminUser}
              isAdminLoggedIn={!!adminToken}
              adminUser={adminUser}
              isManagerLoggedIn={!!managerToken}
              managerUser={managerUser}
              isCashierLoggedIn={!!cashierToken}
              cashierUser={cashierUser}
              onLogout={handleLogout}
              onOpenProfile={() => navigateTo('profile')}
              onSuperAdminLogout={handleSuperAdminLogout}
              onAdminLogout={handleAdminLogout}
              onManagerLogout={handleManagerLogout}
              onCashierLogout={handleCashierLogout}
            />
          </div>

          {/* Printable KOT Modal for orders viewed in Refunds */}
          {activeKOTOrder && (
            <Suspense fallback={null}>
              <KOTModal
                order={activeKOTOrder}
                settings={settings}
                isReprint={isReprintMode}
                autoPrint={autoPrintTrigger}
                initialMode={kotInitialMode}
                onClose={() => {
                  setActiveKOTOrder(null);
                  setAutoPrintTrigger(false);
                }}
                onNewOrder={() => {
                  setActiveKOTOrder(null);
                  setAutoPrintTrigger(false);
                }}
              />
            </Suspense>
          )}
        </div>
      </LazyBoundary>
    );
  }

  // Render Table Selection & Settlement View (/tables when Enable Table-Based Ordering is ON)
  if (viewMode === 'table-select') {
    return (
      <LazyBoundary resetKey="table-select" fallback={<PortalLoadingFallback label="Loading tables..." />}>
        <div className="flex flex-col min-h-screen lg:h-screen lg:overflow-hidden bg-[#F4F5F7] text-slate-800 font-sans antialiased">
          <div className="flex-1 flex flex-col min-w-0 lg:min-h-0">
            <TableSelectionPage
              token={activePortalToken}
              tables={activeTables}
              settings={settings}
              pendingDraft={pendingTableDraft}
              isSubmittingOrder={isSubmittingOrder}
              orderError={orderError}
              onBackToPOS={() => {
                setOrderError(null);
                navigateTo('pos');
              }}
              onConfirmTableOrder={(tableOrderPayload) => handleConfirmOrder(tableOrderPayload)}
              onAddMoreItemsToTable={(table, order) => {
                setOrderError(null);
                setPendingTableDraft(null);
                setAddingToOrder({ table, order });
                updateActiveBill((b) => ({
                  ...b,
                  serviceType: 'Dine in',
                  tableNumber: table.name,
                  cartItems: [],
                }));
                navigateTo('pos');
              }}
              onPrintTableKOT={(order, kotOverride = null) => {
                setKotOverrideData(kotOverride);
                setKotInitialMode('kot');
                setAllowBillInModal(false);
                setAllowKotInModal(true);
                setActiveKOTOrder(order);
                setIsReprintMode(true);
                setAutoPrintTrigger(false);
              }}
              onTableBillGenerated={(billedOrder) => {
                setOrderHistory((prev) => upsertRealtimeOrder(prev, billedOrder));
                setActiveTables((prev) => applyOrderEventToTablesList(prev, billedOrder));
                setKotOverrideData(null);
                setKotInitialMode('receipt');
                setAllowBillInModal(true);
                setAllowKotInModal(false);
                setActiveKOTOrder(billedOrder);
                setIsReprintMode(false);
                setAutoPrintTrigger(true);
              }}
              onTableOrderSettled={(settledOrder) => {
                setOrderHistory((prev) => upsertRealtimeOrder(prev, settledOrder));
                setActiveTables((prev) => applyOrderEventToTablesList(prev, settledOrder));
                setKotOverrideData(null);
                setKotInitialMode('receipt');
                setAllowBillInModal(true);
                setAllowKotInModal(false);
                setActiveKOTOrder(settledOrder);
                setIsReprintMode(false);
                setAutoPrintTrigger(true);
                navigateTo('pos');
              }}
            />
          </div>

          <div className="w-full shrink-0 sticky bottom-0 z-30">
            <POSNavRail
              activeView="table-select"
              onNavigate={handleNavigateRail}
              onOpenHistory={() => navigateTo('orders')}
              onOpenMenuManagement={handleOpenMenuManagement}
              currentUser={verifiedUser}
              isSuperAdminLoggedIn={!!superAdminToken}
              superAdminUser={superAdminUser}
              isAdminLoggedIn={!!adminToken}
              adminUser={adminUser}
              isManagerLoggedIn={!!managerToken}
              managerUser={managerUser}
              isCashierLoggedIn={!!cashierToken}
              cashierUser={cashierUser}
              onLogout={handleLogout}
              onOpenProfile={() => navigateTo('profile')}
              onSuperAdminLogout={handleSuperAdminLogout}
              onAdminLogout={handleAdminLogout}
              onManagerLogout={handleManagerLogout}
              onCashierLogout={handleCashierLogout}
            />
          </div>

          {activeKOTOrder && (
            <Suspense fallback={null}>
              <KOTModal
                order={activeKOTOrder}
                kotOverride={kotOverrideData}
                settings={settings}
                waiterName={verifiedUser?.name || ''}
                isReprint={isReprintMode}
                autoPrint={autoPrintTrigger}
                initialMode={kotInitialMode}
                allowBillPrint={allowBillInModal}
                allowKotPrint={allowKotInModal}
                onClose={() => {
                  setActiveKOTOrder(null);
                  setKotOverrideData(null);
                  setAutoPrintTrigger(false);
                }}
                onNewOrder={() => {
                  setActiveKOTOrder(null);
                  setKotOverrideData(null);
                  setAutoPrintTrigger(false);
                }}
              />
            </Suspense>
          )}
        </div>
      </LazyBoundary>
    );
  }

  // Render Manager Dashboard View (/manager or /maneger)
  if (viewMode === 'manager') {
    if (!['manager', 'admin', 'shopadmin'].includes(verifiedRole)) {
      return null;
    }

    return (
      <LazyBoundary resetKey="manager" fallback={<PortalLoadingFallback label="Loading manager dashboard..." />}>
        <div className="flex min-h-screen flex-col bg-[#F4F5F7]">
          <ManagerDashboard
            managerUser={verifiedUser}
            token={managerToken || adminToken}
            products={products}
            onProductCreated={handleProductCreated}
            onProductUpdated={handleProductUpdated}
            onRecipesChanged={() => {
              loadBackendRecipes();
              loadBackendProducts();
            }}
            onLogout={handleLogout}
            onSettingsSaved={(newSettings) => setSettings((prev) => ({ ...prev, ...newSettings }))}
            onReprintOrder={(order) => {
              setActiveKOTOrder(order);
              setIsReprintMode(true);
              setAutoPrintTrigger(false);
            }}
            settings={settings}
          />

          {/* Printable KOT Modal for orders viewed in Manager Orders */}
          {activeKOTOrder && (
            <Suspense fallback={null}>
              <KOTModal
                order={activeKOTOrder}
                settings={settings}
                isReprint={isReprintMode}
                autoPrint={autoPrintTrigger}
                onClose={() => {
                  setActiveKOTOrder(null);
                  setAutoPrintTrigger(false);
                }}
                onNewOrder={() => {
                  setActiveKOTOrder(null);
                  setAutoPrintTrigger(false);
                }}
              />
            </Suspense>
          )}
        </div>
      </LazyBoundary>
    );
  }

  // Render Platform Super Admin Dashboard View (/superadmin)
  if (viewMode === 'superadmin') {
    if (verifiedRole !== 'superadmin') {
      return null;
    }

    return (
      <LazyBoundary resetKey="superadmin" fallback={<PortalLoadingFallback label="Loading platform console..." />}>
        <SuperAdminDashboard
          token={superAdminToken}
          user={verifiedUser}
          onLogout={handleLogout}
        />
      </LazyBoundary>
    );
  }

  // Render Authenticated Change Password View (/change-password)
  if (viewMode === 'change-password') {
    const homeMode = getHomeModeForRole(verifiedRole);
    return (
      <LazyBoundary resetKey="change-password" fallback={<PortalLoadingFallback label="Loading security settings..." />}>
        <ChangePasswordPage
          token={activePortalToken}
          currentUser={verifiedUser}
          onBackToWorkspace={() => navigateTo(homeMode, true)}
          onLogout={handleLogout}
        />
      </LazyBoundary>
    );
  }

  // Render My Profile & Password Management View (/profile) for any authenticated staff role
  if (viewMode === 'profile') {
    const homeMode = getHomeModeForRole(verifiedRole);
    return (
      <LazyBoundary resetKey="profile" fallback={<PortalLoadingFallback label="Loading profile..." />}>
        <div className="min-h-screen bg-[#F4F5F7] text-slate-800 font-sans antialiased">
          <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 sm:px-6 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigateTo(homeMode, true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
              >
                &larr; Back to Workspace
              </button>
              <span className="text-lg font-black tracking-tight leading-none select-none">
                <span className="text-slate-900">Nex</span>
                <span className="text-orange-500">POS</span>
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="cursor-pointer rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
            >
              Sign Out
            </button>
          </header>
          <main className="p-4 sm:p-6">
            <MyProfilePage
              token={activePortalToken}
              currentUser={verifiedUser}
              onUpdateUser={(updated) => {
                setVerifiedAuth((prev) => ({
                  ...prev,
                  user: prev.user ? { ...prev.user, ...updated } : updated,
                }));
              }}
              onLogout={handleLogout}
              onSessionsRevoked={handleSessionsRevoked}
            />
          </main>
        </div>
      </LazyBoundary>
    );
  }

  // Render Admin Dashboard View (/admin)
  if (viewMode === 'admin') {
    if (!['admin', 'shopadmin'].includes(verifiedRole)) {
      return null;
    }

    return (
      <LazyBoundary resetKey="admin" fallback={<PortalLoadingFallback label="Loading admin dashboard..." />}>
        <div className="flex min-h-screen flex-col bg-[#F4F5F7]">
          <AdminDashboard
            adminUser={verifiedUser}
            token={adminToken}
            products={products}
            onProductCreated={handleProductCreated}
            onProductUpdated={handleProductUpdated}
            onRecipesChanged={() => {
              loadBackendRecipes();
              loadBackendProducts();
            }}
            onLogout={handleLogout}
            onOpenProfile={() => navigateTo('profile')}
            onSettingsSaved={(newSettings) => setSettings(newSettings)}
            onReprintOrder={(order) => {
              setActiveKOTOrder(order);
              setIsReprintMode(true);
              setAutoPrintTrigger(false);
            }}
            initialTab={adminInitialTab}
          />

          {/* Printable KOT Modal for orders viewed in Admin Orders */}
          {activeKOTOrder && (
            <Suspense fallback={null}>
              <KOTModal
                order={activeKOTOrder}
                settings={settings}
                isReprint={isReprintMode}
                autoPrint={autoPrintTrigger}
                onClose={() => {
                  setActiveKOTOrder(null);
                  setAutoPrintTrigger(false);
                }}
                onNewOrder={() => {
                  setActiveKOTOrder(null);
                  setAutoPrintTrigger(false);
                }}
              />
            </Suspense>
          )}
        </div>
      </LazyBoundary>
    );
  }

  // Render Waiter Dashboard View (/waiter)
  if (viewMode === 'waiter') {
    if (!['waiter', 'manager', 'admin', 'shopadmin'].includes(verifiedRole)) {
      return null;
    }

    return (
      <LazyBoundary resetKey="waiter" fallback={<PortalLoadingFallback label="Loading waiter portal..." />}>
        <WaiterDashboard
          user={verifiedUser}
          token={waiterToken || managerToken || adminToken}
          products={posCatalogItems}
          tables={activeTables}
          orders={orderHistory}
          settings={settings}
          onLogout={handleLogout}
          onOpenProfile={() => navigateTo('profile')}
          onOrderCompleted={(savedOrder) => {
            if (savedOrder) {
              setOrderHistory((prev) => upsertRealtimeOrder(prev, savedOrder));
              setActiveTables((prev) => applyOrderEventToTablesList(prev, savedOrder));
            }
          }}
          onSendKOT={(order, kotOverride = null, isReprint = false) => {
            setKotOverrideData(kotOverride);
            setKotInitialMode('kot');
            setAllowBillInModal(false);
            setAllowKotInModal(true);
            setActiveKOTOrder(order);
            setIsReprintMode(Boolean(isReprint));
            setAutoPrintTrigger(!isReprint);
          }}
        />

        {activeKOTOrder && (
          <Suspense fallback={null}>
            <KOTModal
              order={activeKOTOrder}
              kotOverride={kotOverrideData}
              settings={settings}
              waiterName={verifiedUser?.name || ''}
              isReprint={isReprintMode}
              autoPrint={autoPrintTrigger}
              initialMode={kotInitialMode}
              allowBillPrint={false}
              allowKotPrint={true}
              onClose={() => {
                setActiveKOTOrder(null);
                setKotOverrideData(null);
                setAutoPrintTrigger(false);
              }}
              onNewOrder={() => {
                setActiveKOTOrder(null);
                setKotOverrideData(null);
                setAutoPrintTrigger(false);
              }}
            />
          </Suspense>
        )}
      </LazyBoundary>
    );
  }

  // Render Kitchen Staff Dashboard View (/kitchen)
  if (viewMode === 'kitchen') {
    if (!['kitchen', 'manager', 'admin', 'shopadmin'].includes(verifiedRole)) {
      return null;
    }

    return (
      <LazyBoundary resetKey="kitchen" fallback={<PortalLoadingFallback label="Loading kitchen display..." />}>
        <KitchenDashboard
          user={verifiedUser}
          token={kitchenToken || managerToken || adminToken}
          onLogout={handleLogout}
          onOpenProfile={() => navigateTo('profile')}
        />
      </LazyBoundary>
    );
  }

  // Render Accountant Financial Dashboard View (/accountant)
  if (viewMode === 'accountant') {
    if (!['accountant', 'manager', 'admin', 'shopadmin'].includes(verifiedRole)) {
      return null;
    }

    return (
      <LazyBoundary resetKey="accountant" fallback={<PortalLoadingFallback label="Loading accountant dashboard..." />}>
        <AccountantDashboard
          user={verifiedUser}
          token={accountantToken || managerToken || adminToken}
          orders={orderHistory}
          onLogout={handleLogout}
          onOpenProfile={() => navigateTo('profile')}
        />
      </LazyBoundary>
    );
  }

  // Render Inventory Manager Dashboard View (/inventory)
  if (viewMode === 'inventory') {
    if (!['inventory', 'manager', 'admin', 'shopadmin'].includes(verifiedRole)) {
      return null;
    }

    return (
      <LazyBoundary resetKey="inventory" fallback={<PortalLoadingFallback label="Loading inventory portal..." />}>
        <InventoryDashboard
          user={verifiedUser}
          token={inventoryToken || managerToken || adminToken}
          products={products}
          onLogout={handleLogout}
          onOpenProfile={() => navigateTo('profile')}
          onProductUpdated={handleProductUpdated}
        />
      </LazyBoundary>
    );
  }

  // Strict Cashier-only Gate for Counter POS Billing Screen
  if (verifiedRole !== 'cashier') {
    navigateTo(getHomeModeForRole(verifiedRole), true);
    return null;
  }

  return (
    <LazyBoundary resetKey="pos" fallback={<PortalLoadingFallback label="Loading Cashier POS..." />}>
      <CashierPOSWorkspace
        mobileTab={mobileTab}
        setMobileTab={setMobileTab}
        handleNavigateRail={handleNavigateRail}
        openBills={openBills}
        activeBillId={activeBillId}
        handleSwitchBill={handleSwitchBill}
        handleHoldCurrentBill={handleHoldCurrentBill}
        handleNewBill={handleNewBill}
        handleCloseBill={handleCloseBill}
        onOpenMergeModal={handleOpenMergeModal}
        activeItemCount={activeItemCount}
        activeCartTotal={activeCartTotal}
        posCatalogItems={posCatalogItems}
        activeCartItems={activeCartItems}
        handleAddToCart={handleAddToCart}
        handleOpenEditProductFromPOS={handleOpenEditProductFromPOS}
        handleOpenMenuManagement={handleOpenMenuManagement}
        isLoadingProducts={isLoadingProducts}
        catalogError={catalogError}
        onRetryLoad={handleRetryCatalogLoad}
        cashierName={adminUser?.name || 'Cashier'}
        handleUpdateQuantity={handleUpdateQuantity}
        handleRemoveItem={handleRemoveItem}
        onOpenEditItem={handleOpenEditCartItem}
        handleClearCart={handleClearCart}
        activeBill={activeBill}
        updateActiveBill={updateActiveBill}
        activeTables={activeTables}
        addingToOrder={addingToOrder}
        onCancelAddItems={handleCancelAddItems}
        handleAddItemsToExistingOrder={handleAddItemsToExistingOrder}
        handleConfirmOrder={handleConfirmOrder}
        isSubmittingOrder={isSubmittingOrder}
        orderError={orderError}
        onClearError={handleClearOrderError}
        onProceedToTableSelect={handleProceedToTableSelect}
        onOpenTables={handleOpenTablesFromPOS}
        settings={settings}
        showMenuManagementModal={showMenuManagementModal}
        handleOpenHistoryModal={handleOpenHistoryModal}
        verifiedUser={verifiedUser}
        superAdminToken={superAdminToken}
        superAdminUser={superAdminUser}
        adminToken={adminToken}
        adminUser={adminUser}
        managerToken={managerToken}
        managerUser={managerUser}
        cashierToken={cashierToken}
        cashierUser={cashierUser}
        handleLogout={handleLogout}
        handleSuperAdminLogout={handleSuperAdminLogout}
        handleAdminLogout={handleAdminLogout}
        handleManagerLogout={handleManagerLogout}
        handleCashierLogout={handleCashierLogout}
      />

      {/* Printable KOT Modal */}
      {activeKOTOrder && (
        <Suspense fallback={null}>
          <KOTModal
            order={activeKOTOrder}
            kotOverride={kotOverrideData}
            settings={settings}
            isReprint={isReprintMode}
            autoPrint={autoPrintTrigger}
            initialMode={kotInitialMode}
            allowBillPrint={allowBillInModal}
            allowKotPrint={allowKotInModal}
            onClose={() => {
              setActiveKOTOrder(null);
              setKotOverrideData(null);
              setAutoPrintTrigger(false);
            }}
            onNewOrder={() => {
              setActiveKOTOrder(null);
              setKotOverrideData(null);
              setAutoPrintTrigger(false);
              setOrderError(null);
            }}
          />
        </Suspense>
      )}

      {/* Recent Orders / Reprint History Modal */}
      {showHistoryModal && (
        <Suspense fallback={null}>
          <OrderHistoryModal
            orders={orderHistory}
            onSelectOrderToReprint={handleSelectOrderToReprint}
            onClose={() => setShowHistoryModal(false)}
          />
        </Suspense>
      )}

      {/* Update Bill Item Modal (Directly in Current Order on Billing side) */}
      {!!billItemToUpdate && (
        <Suspense fallback={null}>
          <UpdateBillItemModal
            isOpen={!!billItemToUpdate}
            onClose={() => setBillItemToUpdate(null)}
            item={billItemToUpdate}
            onSaveItem={handleUpdateCartItem}
            onRemoveItem={handleRemoveItem}
          />
        </Suspense>
      )}

      {/* Menu Management Modal (Directly on Billing Page) */}
      {showMenuManagementModal && (
        <Suspense fallback={null}>
          <MenuManagementModal
            isOpen={showMenuManagementModal}
            onClose={handleCloseMenuManagementModal}
            products={products}
            token={activeMenuToken}
            onOpenAddProduct={() => setShowAddProductModal(true)}
            onOpenEditProduct={(prod) => setProductToEditOnPOS(prod)}
            onProductUpdated={handleProductUpdatedFromPOS}
          />
        </Suspense>
      )}

      {/* Edit Menu Product Modal (Directly from Billing side Catalog or Menu Management) */}
      {!!productToEditOnPOS && (
        <Suspense fallback={null}>
          <EditProductModal
            isOpen={!!productToEditOnPOS}
            onClose={handleCloseEditProductModal}
            product={productToEditOnPOS}
            token={activeMenuToken}
            onProductUpdated={handleProductUpdatedFromPOS}
          />
        </Suspense>
      )}

      {/* Add New Product Modal (Directly from Menu Management) */}
      {showAddProductModal && (
        <Suspense fallback={null}>
          <AddProductModal
            isOpen={showAddProductModal}
            onClose={handleCloseAddProductModal}
            token={activeMenuToken}
            onProductCreated={handleProductCreatedFromPOS}
          />
        </Suspense>
      )}

      {/* Merge Open Bills Modal */}
      {showMergeModal && (
        <Suspense fallback={null}>
          <MergeBillsModal
            isOpen={showMergeModal}
            onClose={() => setShowMergeModal(false)}
            openBills={openBills}
            activeBillId={activeBillId}
            tables={activeTables}
            onConfirmMerge={handleMergeBills}
          />
        </Suspense>
      )}
    </LazyBoundary>
  );
}
