import { useState, useEffect, useCallback, useMemo } from 'react';
import POSNavRail from './components/POSNavRail';
import OrdersPage from './components/OrdersPage';
import RefundsPage from './components/RefundsPage';
import TableSelectionPage from './components/TableSelectionPage';
import POSHeader from './components/POSHeader';
import BillManagerBar from './components/BillManagerBar';
import ProductCatalog from './components/ProductCatalog';
import OrderSummary from './components/OrderSummary';
import KOTModal from './components/KOTModal';
import OrderHistoryModal from './components/OrderHistoryModal';
import LoginPage from './components/LoginPage';
import AddProductModal from './components/AddProductModal';
import EditProductModal from './components/EditProductModal';
import UpdateBillItemModal from './components/UpdateBillItemModal';
import MenuManagementModal from './components/MenuManagementModal';
import MergeBillsModal from './components/MergeBillsModal';
import AdminDashboard from './components/AdminDashboard';
import ManagerDashboard from './components/manager/ManagerDashboard';
import SuperAdminDashboard from './components/SuperAdminDashboard';
import WaiterDashboard from './components/WaiterDashboard';
import KitchenDashboard from './components/KitchenDashboard';
import AccountantDashboard from './components/AccountantDashboard';
import InventoryDashboard from './components/InventoryDashboard';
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
  logoutWithAttendance,
} from './services/api';
import './App.css';

// URL path parsing & routing helpers (/login, /superadmin, /admin, /manager, /waiter, /kitchen, /accountant, /inventory, /orders, /pos, /cashier)
export function getInitialViewMode() {
  if (typeof window === 'undefined') return 'login';
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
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
    path === '/profile' ||
    path.startsWith('/profile/') ||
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

  // Derived unified active authenticated user across all roles
  const activeUser = useMemo(() => {
    if (superAdminToken && superAdminUser) return { ...superAdminUser, role: 'superadmin' };
    if (adminToken && adminUser) return { ...adminUser, role: adminUser.role || 'admin' };
    if (managerToken && managerUser) return { ...managerUser, role: 'manager' };
    if (waiterToken && waiterUser) return { ...waiterUser, role: 'waiter' };
    if (kitchenToken && kitchenUser) return { ...kitchenUser, role: 'kitchen' };
    if (accountantToken && accountantUser) return { ...accountantUser, role: 'accountant' };
    if (inventoryToken && inventoryUser) return { ...inventoryUser, role: 'inventory' };
    if (cashierToken && cashierUser) return { ...cashierUser, role: 'cashier' };
    return null;
  }, [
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

  // Unified active authentication token across portals for shop-scoped data fetching
  const activePortalToken =
    adminToken ||
    managerToken ||
    cashierToken ||
    inventoryToken ||
    waiterToken ||
    kitchenToken ||
    accountantToken ||
    superAdminToken ||
    null;

  // Store & Billing Settings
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
      if (data) {
        setSettings((prev) => ({ ...prev, ...data }));
      }
    } catch (e) {
      console.warn('Failed to load store settings:', e.message);
    }
  }, [activePortalToken]);

  useEffect(() => {
    loadStoreSettings(activePortalToken);
  }, [loadStoreSettings, activePortalToken]);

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
    return 'cashier';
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

  // Sync URL history on initial mount & listen to browser back/forward buttons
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
      '/settings',
      '/billing',
      '/help',
      '/support',
    ].includes(path);

    // 1. Unauthenticated users: redirect any protected path directly to /login
    if (!activeUser) {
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
      // 2. Authenticated user opening / or /login: redirect to their role's canonical dashboard or stored redirect
      if (path === '/' || path === '/login') {
        const savedRedirect = sessionStorage.getItem('laban_redirect_after_login');
        if (savedRedirect) {
          sessionStorage.removeItem('laban_redirect_after_login');
          window.history.replaceState({ mode: 'manager' }, '', savedRedirect);
          setViewMode('manager');
          return;
        }

        const role = (activeUser.role || '').toLowerCase();
        if (role === 'superadmin') navigateTo('superadmin', true);
        else if (role === 'admin' || role === 'shopadmin') navigateTo('admin', true);
        else if (role === 'manager') navigateTo('manager', true);
        else if (role === 'waiter') navigateTo('waiter', true);
        else if (role === 'kitchen') navigateTo('kitchen', true);
        else if (role === 'accountant') navigateTo('accountant', true);
        else if (role === 'inventory') navigateTo('inventory', true);
        else navigateTo('pos', true);
      }
    }

    const handlePopState = () => {
      const mode = getInitialViewMode();
      setViewMode(mode);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [activeUser, navigateTo]);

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
      if (liveProducts && liveProducts.length > 0) {
        setProducts(liveProducts);
      } else {
        setProducts([]);
      }
    } catch (err) {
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
      setRecipes(Array.isArray(liveRecipes) ? liveRecipes : []);
      if (masterData && Array.isArray(masterData.categories)) {
        setMasterCategories(masterData.categories);
      }
    } catch (err) {
      console.warn('Could not load recipes from backend API:', err);
    }
  }, [activePortalToken]);

  const posCatalogItems = useMemo(() => {
    const categoryNameSet = new Set(
      (masterCategories || [])
        .map((c) => String(c.name || '').trim().toLowerCase())
        .filter(Boolean)
    );

    // Show ONLY valid, active, Available-for-Sale products — never show category entries or hidden/inactive items
    const saleableProducts = (products || []).filter((p) => {
      if (!p || !String(p.name || '').trim()) return false;
      if (p.isAvailable === false || p.status === 'Inactive' || p.isDeleted === true) return false;
      if (p.itemType === 'category' || p.isCategory === true) return false;
      const normName = String(p.name || '').trim().toLowerCase();
      const normCat = String(p.category || '').trim().toLowerCase();
      if (categoryNameSet.has(normName) && Number(p.price || 0) <= 0) return false;
      if (normCat && normName === normCat && Number(p.price || 0) <= 0) return false;
      return true;
    });

    const activeRecipeCards = (recipes || [])
      .filter((r) => r.status === 'Active' && r.isAvailable !== false)
      .map((r) => {
        const rid = String(r._id || r.id);
        const hasKnownServings = r.maxServings !== null && r.maxServings !== undefined;
        const available = r.isAvailable !== false && (!hasKnownServings || Number(r.maxServings) > 0);
        return {
          _id: `recipe_${rid}`,
          id: `recipe_${rid}`,
          recipeId: rid,
          itemType: 'recipe',
          isRecipe: true,
          name: r.dishName,
          category: r.category || 'Main Course',
          price: Number(r.sellingPrice || 0),
          image: r.image || '',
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
      if (savedOrders) {
        setOrderHistory(savedOrders);
      }
    } catch (err) {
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
      setActiveTables(Array.isArray(liveTables) ? liveTables : []);
    } catch (err) {
      console.warn('Could not load active restaurant tables:', err);
    }
  }, [activePortalToken]);

  // Initial & Shop-Switch Data Fetch (Hydrate directly from MongoDB for active shop)
  useEffect(() => {
    const initialize = async () => {
      await verifyHealth();
      await loadBackendProducts(activePortalToken);
      await loadBackendRecipes(activePortalToken);
      await loadSavedOrders(activePortalToken);
      await loadActiveTables(activePortalToken);
    };
    initialize();
  }, [verifyHealth, loadBackendProducts, loadBackendRecipes, loadSavedOrders, loadActiveTables, activePortalToken]);

  useEffect(() => {
    const handleOrderUpdated = () => {
      loadBackendProducts();
      loadBackendRecipes();
      loadSavedOrders();
      loadActiveTables();
    };
    const handleTablesUpdated = () => {
      loadActiveTables();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadActiveTables();
      }
    };

    window.addEventListener('laban_order_updated', handleOrderUpdated);
    window.addEventListener('laban_order_created', handleTablesUpdated);
    window.addEventListener('laban_tables_updated', handleTablesUpdated);
    window.addEventListener('focus', handleTablesUpdated);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('laban_order_updated', handleOrderUpdated);
      window.removeEventListener('laban_order_created', handleTablesUpdated);
      window.removeEventListener('laban_tables_updated', handleTablesUpdated);
      window.removeEventListener('focus', handleTablesUpdated);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [loadBackendProducts, loadBackendRecipes, loadSavedOrders, loadActiveTables]);

  // Portal Auth Handlers (Super Admin, Shop Admin, Manager, Cashier, Waiter, Kitchen, Accountant, Inventory)
  const handleAdminLoginSuccess = (token, user, role) => {
    const rawRole = (role || user?.role || '').toLowerCase();
    let resolvedRole = rawRole;
    if (!resolvedRole) {
      if (user?.email?.toLowerCase().includes('superadmin')) resolvedRole = 'superadmin';
      else if (user?.email?.toLowerCase().includes('admin')) resolvedRole = 'admin';
      else if (user?.email?.toLowerCase().includes('manager')) resolvedRole = 'manager';
      else if (user?.email?.toLowerCase().includes('waiter')) resolvedRole = 'waiter';
      else if (user?.email?.toLowerCase().includes('kitchen')) resolvedRole = 'kitchen';
      else if (user?.email?.toLowerCase().includes('accountant')) resolvedRole = 'accountant';
      else if (user?.email?.toLowerCase().includes('inventory')) resolvedRole = 'inventory';
      else resolvedRole = 'cashier';
    }

    if (resolvedRole === 'superadmin') {
      setSuperAdminToken(token);
      setSuperAdminUser(user);
      localStorage.setItem('laban_superadmin_token', token);
      localStorage.setItem('laban_superadmin_user', JSON.stringify(user));
      navigateTo('superadmin');
    } else if (resolvedRole === 'admin' || resolvedRole === 'shopadmin') {
      setAdminToken(token);
      setAdminUser(user);
      localStorage.setItem('laban_admin_token', token);
      localStorage.setItem('laban_admin_user', JSON.stringify(user));
      if (pendingAdminNav) {
        setAdminInitialTab(pendingAdminNav);
        setPendingAdminNav(null);
      }
      navigateTo('admin');
    } else if (resolvedRole === 'manager') {
      setManagerToken(token);
      setManagerUser(user);
      localStorage.setItem('laban_manager_token', token);
      localStorage.setItem('laban_manager_user', JSON.stringify(user));
      navigateTo('manager');
    } else if (resolvedRole === 'waiter') {
      setWaiterToken(token);
      setWaiterUser(user);
      localStorage.setItem('laban_waiter_token', token);
      localStorage.setItem('laban_waiter_user', JSON.stringify(user));
      navigateTo('waiter');
    } else if (resolvedRole === 'kitchen') {
      setKitchenToken(token);
      setKitchenUser(user);
      localStorage.setItem('laban_kitchen_token', token);
      localStorage.setItem('laban_kitchen_user', JSON.stringify(user));
      navigateTo('kitchen');
    } else if (resolvedRole === 'accountant') {
      setAccountantToken(token);
      setAccountantUser(user);
      localStorage.setItem('laban_accountant_token', token);
      localStorage.setItem('laban_accountant_user', JSON.stringify(user));
      navigateTo('accountant');
    } else if (resolvedRole === 'inventory') {
      setInventoryToken(token);
      setInventoryUser(user);
      localStorage.setItem('laban_inventory_token', token);
      localStorage.setItem('laban_inventory_user', JSON.stringify(user));
      navigateTo('inventory');
    } else {
      setCashierToken(token);
      setCashierUser(user);
      localStorage.setItem('laban_cashier_token', token);
      localStorage.setItem('laban_cashier_user', JSON.stringify(user));
      navigateTo('pos');
    }
  };

  const handleLogout = async () => {
    const logoutToken = cashierToken || activePortalToken;
    if (logoutToken) {
      await logoutWithAttendance(logoutToken);
      try {
        window.dispatchEvent(new CustomEvent('laban_attendance_updated'));
      } catch {}
    }

    setSuperAdminToken(null);
    setSuperAdminUser(null);
    setAdminToken(null);
    setAdminUser(null);
    setManagerToken(null);
    setManagerUser(null);
    setCashierToken(null);
    setCashierUser(null);
    setWaiterToken(null);
    setWaiterUser(null);
    setKitchenToken(null);
    setKitchenUser(null);
    setAccountantToken(null);
    setAccountantUser(null);
    setInventoryToken(null);
    setInventoryUser(null);

    localStorage.removeItem('laban_superadmin_token');
    localStorage.removeItem('laban_superadmin_user');
    localStorage.removeItem('laban_admin_token');
    localStorage.removeItem('laban_admin_user');
    localStorage.removeItem('laban_manager_token');
    localStorage.removeItem('laban_manager_user');
    localStorage.removeItem('laban_cashier_token');
    localStorage.removeItem('laban_cashier_user');
    localStorage.removeItem('laban_waiter_token');
    localStorage.removeItem('laban_waiter_user');
    localStorage.removeItem('laban_kitchen_token');
    localStorage.removeItem('laban_kitchen_user');
    localStorage.removeItem('laban_accountant_token');
    localStorage.removeItem('laban_accountant_user');
    localStorage.removeItem('laban_inventory_token');
    localStorage.removeItem('laban_inventory_user');

    setProducts([]);
    setRecipes([]);
    setActiveTables([]);
    setOrderHistory([]);

    navigateTo('login');
  };

  const handleSuperAdminLogout = () => {
    setSuperAdminToken(null);
    setSuperAdminUser(null);
    localStorage.removeItem('laban_superadmin_token');
    localStorage.removeItem('laban_superadmin_user');
    navigateTo('login');
  };

  const handleManagerLogout = () => {
    setManagerToken(null);
    setManagerUser(null);
    localStorage.removeItem('laban_manager_token');
    localStorage.removeItem('laban_manager_user');
    navigateTo('login');
  };

  const handleCashierLogout = async () => {
    if (cashierToken) {
      await logoutWithAttendance(cashierToken);
      try {
        window.dispatchEvent(new CustomEvent('laban_attendance_updated'));
      } catch {}
    }
    setCashierToken(null);
    setCashierUser(null);
    localStorage.removeItem('laban_cashier_token');
    localStorage.removeItem('laban_cashier_user');
    navigateTo('login');
  };

  const handleAdminLogout = () => {
    setAdminToken(null);
    setAdminUser(null);
    localStorage.removeItem('laban_admin_token');
    localStorage.removeItem('laban_admin_user');
    navigateTo('login');
  };

  const handleNavigateRail = (view) => {
    if (view === 'superadmin') {
      if (superAdminToken || activeUser?.role === 'superadmin') {
        navigateTo('superadmin');
      } else {
        alert('Access restricted: Super Admin platform credentials required.');
      }
      return;
    }
    if (view === 'pos') {
      navigateTo('pos');
      return;
    }
    if (view === 'orders') {
      navigateTo('orders');
      return;
    }
    if (view === 'refund') {
      navigateTo('refund');
      return;
    }
    if (view === 'table-select') {
      navigateTo('table-select');
      return;
    }
    if (view === 'menu') {
      handleOpenMenuManagement();
      return;
    }
    if (view === 'manager') {
      if (managerToken || ['manager', 'admin', 'shopadmin'].includes(activeUser?.role)) {
        navigateTo('manager');
      } else {
        alert('Access restricted: Cashier accounts cannot open the Manager Portal.');
      }
      return;
    }
    if (view === 'waiter') {
      navigateTo('waiter');
      return;
    }
    if (view === 'kitchen') {
      navigateTo('kitchen');
      return;
    }
    if (view === 'accountant') {
      navigateTo('accountant');
      return;
    }
    if (view === 'inventory') {
      navigateTo('inventory');
      return;
    }
    if (view === 'admin' || view === 'overview') {
      if (cashierToken && !adminToken && !['admin', 'shopadmin'].includes(activeUser?.role)) {
        alert('Access restricted: Cashier accounts cannot open the Admin Portal.');
        return;
      }
      if (adminToken || ['admin', 'shopadmin'].includes(activeUser?.role)) {
        setAdminInitialTab('overview');
        navigateTo('admin');
      } else if (managerToken) {
        navigateTo('manager');
      } else {
        alert('Access restricted: Shop Administrator permissions required.');
      }
      return;
    }
    if (view === 'settings') {
      if (cashierToken && !adminToken && !['admin', 'shopadmin'].includes(activeUser?.role)) {
        alert('Access restricted: Cashier accounts cannot open Settings.');
        return;
      }
      if (adminToken || ['admin', 'shopadmin'].includes(activeUser?.role)) {
        setAdminInitialTab('settings');
        navigateTo('admin');
      } else if (managerToken) {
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

  // Cart operations on Active Bill
  const handleAddToCart = (product) => {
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

    const currentCartItem = (activeBill?.cartItems || []).find((it) => (it.id || it._id) === lineKey);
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
  };

  const handleUpdateQuantity = (id, newQty) => {
    if (newQty <= 0) {
      handleRemoveItem(id);
      return;
    }
    const targetItem = (activeBill?.cartItems || []).find((it) => (it.id || it._id) === id);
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
  };

  const handleRemoveItem = (id) => {
    updateActiveBill((bill) => ({
      ...bill,
      cartItems: bill.cartItems.filter((item) => item.id !== id),
    }));
  };

  const handleClearCart = () => {
    if ((activeBill?.cartItems || []).length === 0) return;
    if (window.confirm('Clear all items from this order?')) {
      updateActiveBill((bill) => ({ ...bill, cartItems: [] }));
      setOrderError(null);
    }
  };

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

  // Active menu token: Super Admin, Logged-in Manager, Cashier, or local counter token
  const activeMenuToken =
    adminToken || managerToken || cashierToken || superAdminToken || 'local_counter_manager_1234';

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

      // Re-fetch backend products, recipes & tables in background to stay 100% in sync with database
      loadBackendProducts();
      loadBackendRecipes();
      loadActiveTables();

      // Broadcast order created event across browser tabs and components for real-time synchronization
      try {
        localStorage.setItem('laban_last_order_timestamp', String(Date.now()));
        window.dispatchEvent(new CustomEvent('laban_order_created', { detail: savedOrder }));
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

      setOrderHistory((prev) => [
        updatedOrder,
        ...prev.filter((o) => (o._id || o.orderNumber) !== (updatedOrder._id || updatedOrder.orderNumber)),
      ]);
      loadBackendProducts();
      loadBackendRecipes();
      loadActiveTables();

      try {
        window.dispatchEvent(new CustomEvent('laban_order_updated', { detail: updatedOrder }));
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

  const handleOpenHistoryModal = () => {
    navigateTo('orders');
  };

  // =============================================================
  // 1. FULL-SCREEN LOGIN PAGE (Unauthenticated Users or /login)
  // =============================================================
  if (!activeUser || viewMode === 'login') {
    return (
      <LoginPage
        initialRole={activeLoginRole}
        onLoginSuccess={handleAdminLoginSuccess}
      />
    );
  }

  // Render Dedicated Orders & Receipts Page View (/orders)
  if (viewMode === 'orders') {
    return (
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
            currentUser={activeUser}
            isSuperAdminLoggedIn={!!superAdminToken}
            superAdminUser={superAdminUser}
            isAdminLoggedIn={!!adminToken}
            adminUser={adminUser}
            isManagerLoggedIn={!!managerToken}
            managerUser={managerUser}
            isCashierLoggedIn={!!cashierToken}
            cashierUser={cashierUser}
            onLogout={handleLogout}
            onSuperAdminLogout={handleSuperAdminLogout}
            onAdminLogout={handleAdminLogout}
            onManagerLogout={handleManagerLogout}
            onCashierLogout={handleCashierLogout}
          />
        </div>

        {/* Printable KOT Modal for orders viewed in Orders & Receipts */}
        {activeKOTOrder && (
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
        )}
        {/* Menu Management Modal (When accessed from Orders View) */}
        <MenuManagementModal
          isOpen={showMenuManagementModal}
          onClose={handleCloseMenuManagementModal}
          products={products}
          token={activeMenuToken}
          onOpenAddProduct={() => setShowAddProductModal(true)}
          onOpenEditProduct={(prod) => setProductToEditOnPOS(prod)}
          onProductUpdated={handleProductUpdatedFromPOS}
        />

        {/* Edit Menu Product Modal */}
        <EditProductModal
          isOpen={!!productToEditOnPOS}
          onClose={handleCloseEditProductModal}
          product={productToEditOnPOS}
          token={activeMenuToken}
          onProductUpdated={handleProductUpdatedFromPOS}
        />

        {/* Add New Product Modal */}
        <AddProductModal
          isOpen={showAddProductModal}
          onClose={handleCloseAddProductModal}
          token={activeMenuToken}
          onProductCreated={handleProductCreatedFromPOS}
        />
      </div>
    );
  }

  // Render Dedicated Refunds & Cancellations View (/refunds)
  if (viewMode === 'refund') {
    return (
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
              loadBackendOrders();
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
            currentUser={activeUser}
            isSuperAdminLoggedIn={!!superAdminToken}
            superAdminUser={superAdminUser}
            isAdminLoggedIn={!!adminToken}
            adminUser={adminUser}
            isManagerLoggedIn={!!managerToken}
            managerUser={managerUser}
            isCashierLoggedIn={!!cashierToken}
            cashierUser={cashierUser}
            onLogout={handleLogout}
            onSuperAdminLogout={handleSuperAdminLogout}
            onAdminLogout={handleAdminLogout}
            onManagerLogout={handleManagerLogout}
            onCashierLogout={handleCashierLogout}
          />
        </div>

        {/* Printable KOT Modal for orders viewed in Refunds */}
        {activeKOTOrder && (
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
        )}
      </div>
    );
  }

  // Render Table Selection & Settlement View (/tables when Enable Table-Based Ordering is ON)
  if (viewMode === 'table-select') {
    return (
      <div className="flex flex-col min-h-screen lg:h-screen lg:overflow-hidden bg-[#F4F5F7] text-slate-800 font-sans antialiased">
        <div className="flex-1 flex flex-col min-w-0 lg:min-h-0">
          <TableSelectionPage
            token={activePortalToken}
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
              setOrderHistory((prev) => [
                billedOrder,
                ...prev.filter((o) => (o._id || o.orderNumber) !== (billedOrder._id || billedOrder.orderNumber)),
              ]);
              loadActiveTables();
              try {
                window.dispatchEvent(new CustomEvent('laban_order_updated', { detail: billedOrder }));
              } catch {}
              setKotOverrideData(null);
              setKotInitialMode('receipt');
              setAllowBillInModal(true);
              setAllowKotInModal(false);
              setActiveKOTOrder(billedOrder);
              setIsReprintMode(false);
              setAutoPrintTrigger(true);
            }}
            onTableOrderSettled={(settledOrder) => {
              setOrderHistory((prev) => [
                settledOrder,
                ...prev.filter((o) => (o._id || o.orderNumber) !== (settledOrder._id || settledOrder.orderNumber)),
              ]);
              loadActiveTables();
              try {
                window.dispatchEvent(new CustomEvent('laban_order_updated', { detail: settledOrder }));
              } catch {}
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
            currentUser={activeUser}
            isSuperAdminLoggedIn={!!superAdminToken}
            superAdminUser={superAdminUser}
            isAdminLoggedIn={!!adminToken}
            adminUser={adminUser}
            isManagerLoggedIn={!!managerToken}
            managerUser={managerUser}
            isCashierLoggedIn={!!cashierToken}
            cashierUser={cashierUser}
            onLogout={handleLogout}
            onSuperAdminLogout={handleSuperAdminLogout}
            onAdminLogout={handleAdminLogout}
            onManagerLogout={handleManagerLogout}
            onCashierLogout={handleCashierLogout}
          />
        </div>

        {activeKOTOrder && (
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
            }}
          />
        )}
      </div>
    );
  }

  // Render Manager Dashboard View (/manager or /maneger)
  if (viewMode === 'manager') {
    if (!managerToken && !adminToken && !['manager', 'admin', 'shopadmin', 'cashier'].includes(activeUser?.role)) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-slate-800 font-sans antialiased">
          <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xs border border-slate-200 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-slate-600 border border-slate-200 mb-3">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h2 className="text-base font-bold text-slate-900">NexPOS Store Manager Portal</h2>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              Access restricted: Your account ({activeUser?.role}) does not have permission to view store manager operations.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full h-8 rounded-md bg-orange-500 text-xs font-medium text-white hover:bg-orange-600 transition-colors cursor-pointer"
              >
                Return to Workspace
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

    return (
      <div className="flex min-h-screen flex-col bg-[#F4F5F7]">
        <ManagerDashboard
          managerUser={managerUser || activeUser}
          token={managerToken || adminToken || cashierToken || superAdminToken || 'local_counter_manager_1234'}
          products={products}
          onProductCreated={handleProductCreated}
          onProductUpdated={handleProductUpdated}
          onRecipesChanged={() => {
            loadBackendRecipes();
            loadBackendProducts();
          }}
          onSwitchToPOS={() => navigateTo('pos')}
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
        )}
      </div>
    );
  }

  // Render Platform Super Admin Dashboard View (/superadmin)
  if (viewMode === 'superadmin') {
    if (!superAdminToken && activeUser?.role !== 'superadmin') {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-slate-800 font-sans antialiased">
          <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xs border border-slate-200 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-slate-600 border border-slate-200 mb-3">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h2 className="text-base font-bold text-slate-900">NexPOS Platform Super Admin Portal</h2>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed font-medium">
              Access restricted: Master platform credentials required to view global shops and consolidated reports.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full h-8 rounded-md bg-orange-500 text-xs font-medium text-white hover:bg-orange-600 transition-colors cursor-pointer"
              >
                Return to Workspace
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

    return (
      <SuperAdminDashboard
        token={superAdminToken}
        user={superAdminUser || activeUser}
        onLogout={handleLogout}
      />
    );
  }

  // Render Admin Dashboard View (/admin)
  if (viewMode === 'admin') {
    if (!adminToken && !['admin', 'shopadmin'].includes(activeUser?.role)) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-slate-800 font-sans antialiased">
          <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xs border border-slate-200 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-slate-600 border border-slate-200 mb-3">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h2 className="text-base font-bold text-slate-900">NexPOS Shop Admin Portal</h2>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              Access restricted: Shop Administrator permissions required to manage products, staff, and store settings.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full h-8 rounded-md bg-orange-500 text-xs font-medium text-white hover:bg-orange-600 transition-colors cursor-pointer"
              >
                Return to Workspace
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

    return (
      <div className="flex min-h-screen flex-col bg-[#F4F5F7]">
        <AdminDashboard
          adminUser={adminUser || activeUser}
          token={adminToken}
          products={products}
          onProductCreated={handleProductCreated}
          onProductUpdated={handleProductUpdated}
          onRecipesChanged={() => {
            loadBackendRecipes();
            loadBackendProducts();
          }}
          onSwitchToPOS={() => navigateTo('pos')}
          onLogout={handleLogout}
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
        )}
      </div>
    );
  }

  // Render Waiter Dashboard View (/waiter)
  if (viewMode === 'waiter') {
    if (!waiterToken && !['waiter', 'manager', 'admin', 'shopadmin'].includes(activeUser?.role)) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-slate-800 font-sans antialiased">
          <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xs border border-slate-200 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-slate-600 border border-slate-200 mb-3">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h2 className="text-base font-bold text-slate-900">NexPOS Waiter Floor Portal</h2>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              Access restricted: Waiter account required to access table floor occupancy and take orders.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full h-8 rounded-md bg-orange-500 text-xs font-medium text-white hover:bg-orange-600 transition-colors cursor-pointer"
              >
                Return to Workspace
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

    return (
      <WaiterDashboard
        user={waiterUser || activeUser}
        products={products}
        onSwitchToPOS={() => navigateTo('pos')}
        onLogout={handleLogout}
        onSendKOT={(order) => {
          setActiveKOTOrder(order);
          setAutoPrintTrigger(true);
        }}
      />
    );
  }

  // Render Kitchen Staff Dashboard View (/kitchen)
  if (viewMode === 'kitchen') {
    if (!kitchenToken && !['kitchen', 'manager', 'admin', 'shopadmin'].includes(activeUser?.role)) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-900 p-4 text-slate-100 font-sans antialiased">
          <div className="w-full max-w-sm rounded-lg bg-slate-800 p-6 shadow-xs border border-slate-700 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-slate-700 text-slate-300 border border-slate-600 mb-3">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h2 className="text-base font-bold text-white">NexPOS Kitchen Display System (KDS)</h2>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              Access restricted: Kitchen Staff permissions required to view live ticket orders.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full h-8 rounded-md bg-orange-500 text-xs font-medium text-white hover:bg-orange-600 transition-colors cursor-pointer"
              >
                Return to Workspace
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full h-8 rounded-md border border-slate-700 bg-slate-800 text-xs font-medium text-slate-300 hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Sign Out / Switch Account
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <KitchenDashboard
        user={kitchenUser || activeUser}
        onSwitchToPOS={() => navigateTo('pos')}
        onLogout={handleLogout}
      />
    );
  }

  // Render Accountant Financial Dashboard View (/accountant)
  if (viewMode === 'accountant') {
    if (!accountantToken && !['accountant', 'manager', 'admin', 'shopadmin'].includes(activeUser?.role)) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-slate-800 font-sans antialiased">
          <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xs border border-slate-200 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-slate-600 border border-slate-200 mb-3">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h2 className="text-base font-bold text-slate-900">NexPOS Accountant Financial Portal</h2>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              Access restricted: Accountant credentials required to view ledger and revenue analytics.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full h-8 rounded-md bg-orange-500 text-xs font-medium text-white hover:bg-orange-600 transition-colors cursor-pointer"
              >
                Return to Workspace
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

    return (
      <AccountantDashboard
        user={accountantUser || activeUser}
        orders={orderHistory}
        onSwitchToPOS={() => navigateTo('pos')}
        onLogout={handleLogout}
      />
    );
  }

  // Render Inventory Manager Dashboard View (/inventory)
  if (viewMode === 'inventory') {
    if (!inventoryToken && !['inventory', 'manager', 'admin', 'shopadmin'].includes(activeUser?.role)) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-4 text-slate-800 font-sans antialiased">
          <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xs border border-slate-200 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-md bg-slate-100 text-slate-600 border border-slate-200 mb-3">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h2 className="text-base font-bold text-slate-900">NexPOS Inventory Management Portal</h2>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              Access restricted: Inventory Manager permissions required to view and adjust stock levels.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full h-8 rounded-md bg-orange-500 text-xs font-medium text-white hover:bg-orange-600 transition-colors cursor-pointer"
              >
                Return to Workspace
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

    return (
      <InventoryDashboard
        user={inventoryUser || activeUser}
        products={products}
        onSwitchToPOS={() => navigateTo('pos')}
        onLogout={handleLogout}
        onProductUpdated={handleProductUpdated}
      />
    );
  }

  // Guard POS Billing Screen: Non-counter operational staff should be redirected to their workspace
  if (['waiter', 'kitchen', 'accountant', 'inventory'].includes(activeUser?.role)) {
    navigateTo(activeUser.role, true);
    return null;
  }

  return (
    <>
    <div className="flex flex-col min-h-screen lg:h-screen lg:overflow-hidden lg:grid lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_410px] lg:grid-rows-[minmax(0,1fr)_auto] bg-[#F4F5F7] text-slate-800 font-sans antialiased">
      {/* Left Column Top: NexPOS Logo + Bill Tabs + Product Catalog */}
      <div className={`flex-1 flex flex-col min-w-0 lg:min-h-0 p-2.5 sm:p-3 gap-2.5 lg:col-start-1 lg:row-start-1 ${mobileTab === 'catalog' ? 'flex' : 'hidden lg:flex'}`}>
        {/* Top-left NexPOS Logo on Line 1, Bill Manager Bar on Line 2 */}
        <div className="flex flex-col gap-2 shrink-0">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => handleNavigateRail('pos')}
              className="inline-flex items-center px-0.5 cursor-pointer focus:outline-none"
              title="NexPOS Cashier Counter"
            >
              <span className="text-2xl font-black tracking-tight leading-none select-none">
                <span className="text-slate-900">Nex</span>
                <span className="text-orange-500">POS</span>
              </span>
            </button>
          </div>

          <div className="w-full min-w-0">
            <BillManagerBar
              openBills={openBills}
              activeBillId={activeBillId}
              onSwitchBill={handleSwitchBill}
              onHoldCurrentBill={handleHoldCurrentBill}
              onNewBill={handleNewBill}
              onCloseBill={handleCloseBill}
              onOpenMergeModal={() => setShowMergeModal(true)}
            />
          </div>
        </div>

        {/* Mobile / Tablet Segmented Tab Switcher (< lg screens) */}
        <div className="lg:hidden shrink-0">
          <div className="flex items-center rounded-md border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMobileTab('catalog')}
              className={`flex-1 h-10 rounded text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                mobileTab === 'catalog'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-600 hover:text-slate-900 active:bg-slate-200'
              }`}
            >
              Menu Catalog
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('order')}
              className={`flex-1 h-10 flex items-center justify-center gap-1.5 rounded text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                mobileTab === 'order'
                  ? 'bg-white text-slate-900'
                  : 'text-slate-600 hover:text-slate-900 active:bg-slate-200'
              }`}
            >
              <span>Current Order</span>
              {activeItemCount > 0 && (
                <span className="rounded bg-orange-500 px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {activeItemCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Product Catalog (Scrollable in desktop full-height workspace) */}
        <div className="flex-1 lg:overflow-y-auto lg:min-h-0 pr-0.5">
          <ProductCatalog
            products={posCatalogItems}
            cartItems={activeCartItems}
            onAddToCart={handleAddToCart}
            onOpenEditProduct={handleOpenEditProductFromPOS}
            onOpenMenuManagement={handleOpenMenuManagement}
            isLoading={isLoadingProducts}
            loadError={catalogError}
            onRetryLoad={() => {
              loadBackendProducts();
              loadBackendRecipes();
            }}
            cashierName={adminUser?.name || 'Cashier'}
          />
        </div>
      </div>

      {/* Right Column: Full-height Current Order (edge-to-edge top-to-bottom on desktop) */}
      <div className={`w-full lg:w-auto lg:h-full lg:min-h-0 p-2.5 sm:p-3 lg:p-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 ${mobileTab === 'order' ? 'flex-1 flex flex-col' : 'hidden lg:block'}`}>
        <OrderSummary
          cartItems={activeCartItems}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          onOpenEditItem={(item) => setBillItemToUpdate(item)}
          onClearCart={handleClearCart}
          serviceType={activeBill?.serviceType || 'Takeaway'}
          setServiceType={(type) => updateActiveBill((b) => ({ ...b, serviceType: type }))}
          tableNumber={activeBill?.tableNumber || ''}
          setTableNumber={(tbl) => updateActiveBill((b) => ({ ...b, tableNumber: tbl }))}
          tables={activeTables}
          addingToOrder={addingToOrder}
          onCancelAddItems={() => {
            setAddingToOrder(null);
            updateActiveBill((b) => ({ ...b, cartItems: [] }));
          }}
          onAddItemsToExistingOrder={handleAddItemsToExistingOrder}
          onConfirmOrder={handleConfirmOrder}
          isSubmittingOrder={isSubmittingOrder}
          orderError={orderError}
          onClearError={() => setOrderError(null)}
          onBackToMenu={() => setMobileTab('catalog')}
          onProceedToTableSelect={(draft) => {
            setOrderError(null);
            setPendingTableDraft(draft);
            navigateTo('table-select');
          }}
          onOpenTables={() => {
            setOrderError(null);
            setPendingTableDraft(null);
            navigateTo('table-select');
          }}
          settings={settings}
        />
      </div>

      {/* Floating Bottom Cart Bar on Mobile (when in catalog tab with items in cart) */}
      {mobileTab === 'catalog' && activeItemCount > 0 && (
        <div className="sticky bottom-[60px] z-20 border-t border-slate-200 bg-white p-2 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab('order')}
            className="flex w-full h-12 cursor-pointer items-center justify-between rounded-md bg-orange-500 px-4 text-white active:bg-orange-600"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-600 text-xs font-black">
                {activeItemCount}
              </span>
              <span className="text-xs font-bold">Review Current Order</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-black">₹{activeCartTotal}</span>
              <span className="text-xs font-bold">Pay &rarr;</span>
            </div>
          </button>
        </div>
      )}

      {/* Bottom Horizontal POS Navigation Bar (under catalog column on desktop, full width on mobile) */}
      <div className="w-full shrink-0 sticky bottom-0 z-30 lg:static lg:col-start-1 lg:row-start-2">
        <POSNavRail
          activeView={showMenuManagementModal ? 'menu' : 'pos'}
          onNavigate={handleNavigateRail}
          onOpenHistory={handleOpenHistoryModal}
          onOpenMenuManagement={handleOpenMenuManagement}
          currentUser={activeUser}
          isSuperAdminLoggedIn={!!superAdminToken}
          superAdminUser={superAdminUser}
          isAdminLoggedIn={!!adminToken}
          adminUser={adminUser}
          isManagerLoggedIn={!!managerToken}
          managerUser={managerUser}
          isCashierLoggedIn={!!cashierToken}
          cashierUser={cashierUser}
          onLogout={handleLogout}
          onSuperAdminLogout={handleSuperAdminLogout}
          onAdminLogout={handleAdminLogout}
          onManagerLogout={handleManagerLogout}
          onCashierLogout={handleCashierLogout}
        />
      </div>
    </div>

      {/* Printable KOT Modal */}
      {activeKOTOrder && (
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
      )}

      {/* Recent Orders / Reprint History Modal */}
      {showHistoryModal && (
        <OrderHistoryModal
          orders={orderHistory}
          onSelectOrderToReprint={handleSelectOrderToReprint}
          onClose={() => setShowHistoryModal(false)}
        />
      )}

      {/* Update Bill Item Modal (Directly in Current Order on Billing side) */}
      <UpdateBillItemModal
        isOpen={!!billItemToUpdate}
        onClose={() => setBillItemToUpdate(null)}
        item={billItemToUpdate}
        onSaveItem={handleUpdateCartItem}
        onRemoveItem={handleRemoveItem}
      />

      {/* Menu Management Modal (Directly on Billing Page) */}
      <MenuManagementModal
        isOpen={showMenuManagementModal}
        onClose={handleCloseMenuManagementModal}
        products={products}
        token={activeMenuToken}
        onOpenAddProduct={() => setShowAddProductModal(true)}
        onOpenEditProduct={(prod) => setProductToEditOnPOS(prod)}
        onProductUpdated={handleProductUpdatedFromPOS}
      />

      {/* Edit Menu Product Modal (Directly from Billing side Catalog or Menu Management) */}
      <EditProductModal
        isOpen={!!productToEditOnPOS}
        onClose={handleCloseEditProductModal}
        product={productToEditOnPOS}
        token={activeMenuToken}
        onProductUpdated={handleProductUpdatedFromPOS}
      />

      {/* Add New Product Modal (Directly from Menu Management) */}
      <AddProductModal
        isOpen={showAddProductModal}
        onClose={handleCloseAddProductModal}
        token={activeMenuToken}
        onProductCreated={handleProductCreatedFromPOS}
      />

      {/* Merge Open Bills Modal */}
      <MergeBillsModal
        isOpen={showMergeModal}
        onClose={() => setShowMergeModal(false)}
        openBills={openBills}
        activeBillId={activeBillId}
        tables={activeTables}
        onConfirmMerge={handleMergeBills}
      />
    </>
  );
}
