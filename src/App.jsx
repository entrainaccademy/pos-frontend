import { useState, useEffect, useCallback, useMemo } from 'react';
import POSNavRail from './components/POSNavRail';
import OrdersPage from './components/OrdersPage';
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
import { sampleProducts } from './data/sampleProducts';
import {
  checkBackendHealth,
  fetchProducts,
  createOrder,
  fetchSavedOrders,
  fetchSettings,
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
    paperSize: '80mm',
    showGstin: true,
    showAddress: true,
    showPhone: true,
    showTokenOnReceipt: true,
    showFooterNote: true,
  });

  const loadStoreSettings = async () => {
    try {
      const data = await fetchSettings();
      if (data) {
        setSettings((prev) => ({ ...prev, ...data }));
      }
    } catch (e) {
      console.warn('Failed to load store settings:', e.message);
    }
  };

  useEffect(() => {
    loadStoreSettings();
  }, []);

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

    // 1. Unauthenticated users: redirect any protected path directly to /login
    if (!activeUser) {
      if (isInventoryPath || isItemPath) {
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
        tableNumber: 'T-1',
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

  // Catalog Products
  const [products, setProducts] = useState(sampleProducts);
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
  const loadBackendProducts = useCallback(async () => {
    setIsLoadingProducts(true);
    setCatalogError(null);
    try {
      const liveProducts = await fetchProducts();
      if (liveProducts && liveProducts.length > 0) {
        setProducts(liveProducts);
      } else {
        setProducts(sampleProducts);
      }
    } catch (err) {
      console.warn('Could not load products from backend API, using local fallback:', err);
      setCatalogError('Using offline sample menu. Backend catalog unreachable.');
      setProducts(sampleProducts);
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  // 3. Load Saved Orders from Backend
  const loadSavedOrders = useCallback(async () => {
    try {
      const savedOrders = await fetchSavedOrders();
      if (savedOrders) {
        setOrderHistory(savedOrders);
      }
    } catch (err) {
      console.warn('Could not load saved orders from backend:', err);
      try {
        const local = localStorage.getItem('laban_pos_orders');
        if (local) setOrderHistory(JSON.parse(local));
      } catch {
        // ignore
      }
    }
  }, []);

  // Initial Data Fetch
  useEffect(() => {
    const initialize = async () => {
      await verifyHealth();
      await loadBackendProducts();
      await loadSavedOrders();
    };
    initialize();
  }, [verifyHealth, loadBackendProducts, loadSavedOrders]);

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

  const handleLogout = () => {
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

  const handleCashierLogout = () => {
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
    const newBill = {
      id: newId,
      title: `Bill #${seq}`,
      serviceType: 'Takeaway',
      tableNumber: 'T-1',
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
    updateActiveBill((bill) => {
      const existing = (bill.cartItems || []).find((item) => item.id === product.id);
      let updatedCart;
      if (existing) {
        updatedCart = bill.cartItems.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1, total: item.price * (item.quantity + 1) }
            : item
        );
      } else {
        updatedCart = [...(bill.cartItems || []), { ...product, quantity: 1, total: product.price }];
      }
      return { ...bill, cartItems: updatedCart };
    });
  };

  const handleUpdateQuantity = (id, newQty) => {
    if (newQty <= 0) {
      handleRemoveItem(id);
      return;
    }
    updateActiveBill((bill) => ({
      ...bill,
      cartItems: bill.cartItems.map((item) =>
        item.id === id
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

      // - Deduct stock immediately from frontend products catalog state
      const itemsSold = orderPayload.cartItems || orderPayload.items || [];
      if (Array.isArray(itemsSold) && itemsSold.length > 0) {
        setProducts((prev) =>
          prev.map((prod) => {
            const soldItem = itemsSold.find(
              (it) => it.name && it.name.trim().toLowerCase() === prod.name.trim().toLowerCase()
            );
            if (soldItem) {
              const qty = Number(soldItem.quantity) || 1;
              const currentStock = Number(prod.stockQuantity ?? prod.stock ?? 50);
              const nextStock = Math.max(0, currentStock - qty);
              return {
                ...prod,
                stockQuantity: nextStock,
                stock: nextStock,
                isAvailable: nextStock > 0 ? (prod.isAvailable !== false) : false,
              };
            }
            return prod;
          })
        );
      }

      // Re-fetch backend products in background to stay 100% in sync with database
      loadBackendProducts();

      // Broadcast order created event across browser tabs and components for real-time synchronization
      try {
        localStorage.setItem('laban_last_order_timestamp', String(Date.now()));
        window.dispatchEvent(new CustomEvent('laban_order_created', { detail: savedOrder }));
      } catch {}

      // - Show order number on KOT modal and trigger browser print dialog
      setActiveKOTOrder(savedOrder);
      setIsReprintMode(false);
      setAutoPrintTrigger(true);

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

  // 5. Reprint KOT Action
  const handleSelectOrderToReprint = (order) => {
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
      <div className="flex min-h-screen bg-[#F4F5F7] text-slate-800 font-sans antialiased">
        {/* Desktop Slim Left Navigation Rail */}
        <div className="hidden lg:block shrink-0">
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

        {/* Orders Page Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          <OrdersPage
            onSwitchToPOS={() => navigateTo('pos')}
            onSelectOrderToReprint={handleSelectOrderToReprint}
          />
        </div>

        {/* Printable KOT Modal for orders viewed in Orders & Receipts */}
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

  // Render Manager Dashboard View (/manager or /maneger)
  if (viewMode === 'manager') {
    if (!managerToken && !adminToken && !['manager', 'admin', 'shopadmin', 'cashier'].includes(activeUser?.role)) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F5F7] p-4 text-slate-800 font-sans antialiased">
          <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl border border-slate-100 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50 text-3xl border border-orange-200 mb-4 shadow-2xs">
              👨‍💼
            </div>
            <h2 className="text-xl font-black text-slate-900">Store Manager Portal</h2>
            <p className="mt-2 text-sm text-slate-500 leading-relaxed">
              Access restricted: Your account ({activeUser?.role}) does not have permission to view store manager operations.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full rounded-2xl bg-orange-500 py-3.5 text-sm font-bold text-white shadow-md shadow-orange-500/20 hover:bg-orange-600 transition-all cursor-pointer"
              >
                ← Back to Permitted Workspace
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-2xl bg-slate-100 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition-all cursor-pointer"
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
          onSwitchToPOS={() => navigateTo('pos')}
          onLogout={handleLogout}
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
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F5F7] p-4 text-slate-800 font-sans antialiased">
          <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl border border-slate-100 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-50 text-3xl border border-purple-200 mb-4 shadow-2xs">
              👑
            </div>
            <h2 className="text-xl font-black text-slate-900">Platform Super Admin Portal</h2>
            <p className="mt-2 text-sm text-slate-500 leading-relaxed font-medium">
              Access restricted: Master platform credentials required to view global shops and consolidated reports.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full rounded-2xl bg-purple-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-purple-600/25 hover:bg-purple-700 transition-all cursor-pointer"
              >
                Return to Workspace
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-2xl bg-slate-100 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-200 transition-all cursor-pointer"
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
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F5F7] p-4 text-slate-800 font-sans antialiased">
          <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl border border-slate-100 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-50 text-3xl border border-orange-200 mb-4 shadow-2xs">
              🔑
            </div>
            <h2 className="text-xl font-black text-slate-900">Shop Admin Portal</h2>
            <p className="mt-2 text-sm text-slate-500 leading-relaxed">
              Access restricted: Shop Administrator permissions required to manage products, staff, and store settings.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full rounded-2xl bg-orange-500 py-3.5 text-sm font-bold text-white shadow-md shadow-orange-500/20 hover:bg-orange-600 transition-all cursor-pointer"
              >
                Return to Workspace
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-2xl bg-slate-100 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition-all cursor-pointer"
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
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F5F7] p-4 text-slate-800 font-sans antialiased">
          <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl border border-slate-100 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-3xl border border-emerald-200 mb-4 shadow-2xs">
              🍽️
            </div>
            <h2 className="text-xl font-black text-slate-900">Waiter Floor Portal</h2>
            <p className="mt-2 text-sm text-slate-500 leading-relaxed">
              Access restricted: Waiter account required to access table floor occupancy and take orders.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full rounded-2xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 transition-all cursor-pointer"
              >
                Return to Workspace
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-2xl bg-slate-100 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition-all cursor-pointer"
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
          <div className="w-full max-w-md rounded-3xl bg-slate-800 p-8 shadow-2xl border border-slate-700 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/20 text-3xl border border-rose-500/30 mb-4 shadow-lg">
              🍳
            </div>
            <h2 className="text-xl font-black text-white">Kitchen Display System (KDS)</h2>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">
              Access restricted: Kitchen Staff permissions required to view live ticket orders.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full rounded-2xl bg-rose-600 py-3.5 text-sm font-bold text-white shadow-lg shadow-rose-600/30 hover:bg-rose-500 transition-all cursor-pointer"
              >
                Return to Workspace
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-2xl bg-slate-700/60 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-700 transition-all cursor-pointer"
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
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F5F7] p-4 text-slate-800 font-sans antialiased">
          <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl border border-slate-100 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-50 text-3xl border border-cyan-200 mb-4 shadow-2xs">
              📊
            </div>
            <h2 className="text-xl font-black text-slate-900">Accountant Financial Portal</h2>
            <p className="mt-2 text-sm text-slate-500 leading-relaxed">
              Access restricted: Accountant credentials required to view ledger and revenue analytics.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full rounded-2xl bg-cyan-600 py-3.5 text-sm font-bold text-white shadow-md shadow-cyan-600/20 hover:bg-cyan-700 transition-all cursor-pointer"
              >
                Return to Workspace
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-2xl bg-slate-100 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition-all cursor-pointer"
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
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F5F7] p-4 text-slate-800 font-sans antialiased">
          <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl border border-slate-100 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-3xl border border-indigo-200 mb-4 shadow-2xs">
              📦
            </div>
            <h2 className="text-xl font-black text-slate-900">Inventory Management Portal</h2>
            <p className="mt-2 text-sm text-slate-500 leading-relaxed">
              Access restricted: Inventory Manager permissions required to view and adjust stock levels.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => navigateTo('pos')}
                className="w-full rounded-2xl bg-indigo-600 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 hover:bg-indigo-700 transition-all cursor-pointer"
              >
                Return to Workspace
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-2xl bg-slate-100 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition-all cursor-pointer"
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
    <div className="flex min-h-screen bg-[#F4F5F7] text-slate-800 font-sans antialiased">
      {/* Desktop Slim Left Navigation Rail matching screenshot */}
      <div className="hidden lg:block shrink-0">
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

      {/* Main Cashier Workspace (Center Catalog + Right Current Order) */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile / Tablet Compact Top Header (< lg screens) */}
        <header className="lg:hidden flex items-center justify-between bg-white border-b border-slate-100 px-4 py-3 sticky top-0 z-20 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-2xl bg-orange-500 text-white flex items-center justify-center font-bold text-xs shadow-xs">
              NP
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900 leading-tight">NexPOS</h2>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="text-[10px] text-slate-400 font-medium">Counter POS</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenHistoryModal}
              className="px-3 py-1.5 rounded-xl bg-slate-50 text-slate-700 hover:bg-slate-100 text-xs font-bold border border-slate-100 cursor-pointer"
              title="Recent Orders"
            >
              🕒 Orders ({orderHistory.length})
            </button>
            {managerToken ? (
              <button
                type="button"
                onClick={() => navigateTo('manager')}
                className="px-3 py-1.5 rounded-xl bg-orange-50 text-orange-600 hover:bg-orange-100 text-xs font-bold border border-orange-100 cursor-pointer"
                title="Manager Portal (/manager)"
              >
                👨‍💼 Manager
              </button>
            ) : adminToken ? (
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className="px-3 py-1.5 rounded-xl bg-orange-50 text-orange-600 hover:bg-orange-100 text-xs font-bold border border-orange-100 cursor-pointer"
                title="Admin Portal (/admin)"
              >
                ⚙️ Admin
              </button>
            ) : cashierToken ? (
              <button
                type="button"
                onClick={handleCashierLogout}
                className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold border border-blue-200 cursor-pointer"
                title="Sign Out Cashier"
              >
                🛒 {cashierUser?.name || 'Cashier'} (Logout)
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-xl bg-orange-50 text-orange-600 hover:bg-orange-100 text-xs font-bold border border-orange-100 cursor-pointer"
                title="Sign Out"
              >
                Sign Out
              </button>
            )}
          </div>
        </header>

        {/* Mobile / Tablet Segmented Tab Switcher (< lg screens) */}
        <div className="px-3 pt-3 lg:hidden">
          <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-200/50 p-1">
            <button
              type="button"
              onClick={() => setMobileTab('catalog')}
              className={`flex-1 rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
                mobileTab === 'catalog'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              🍽️ Menu Catalog
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('order')}
              className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
                mobileTab === 'order'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>🧾 Current Order</span>
              {activeItemCount > 0 && (
                <span className="rounded-full bg-orange-500 px-1.5 py-0.2 text-[10px] font-black text-white">
                  {activeItemCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* 3-Column Content Body */}
        <main className="flex-1 flex flex-col lg:flex-row p-3 sm:p-5 gap-5 pb-24 lg:pb-5">
          {/* Centre Column: Bill Tabs + Product Catalog */}
          <div className={`flex-1 min-w-0 space-y-4 ${mobileTab === 'catalog' ? 'block' : 'hidden lg:block'}`}>
            {/* Compact Bill Manager Bar */}
            <BillManagerBar
              openBills={openBills}
              activeBillId={activeBillId}
              onSwitchBill={handleSwitchBill}
              onHoldCurrentBill={handleHoldCurrentBill}
              onNewBill={handleNewBill}
              onCloseBill={handleCloseBill}
              onOpenMergeModal={() => setShowMergeModal(true)}
            />

            {/* Product Catalog */}
            <ProductCatalog
              products={products}
              cartItems={activeCartItems}
              onAddToCart={handleAddToCart}
              onOpenEditProduct={handleOpenEditProductFromPOS}
              onOpenMenuManagement={handleOpenMenuManagement}
              isLoading={isLoadingProducts}
              loadError={catalogError}
              onRetryLoad={loadBackendProducts}
              cashierName={adminUser?.name || 'Cashier'}
            />
          </div>

          {/* Right Column: Sticky Current Order */}
          <div className={`w-full lg:w-[380px] xl:w-[420px] shrink-0 ${mobileTab === 'order' ? 'block' : 'hidden lg:block'}`}>
            <OrderSummary
              cartItems={activeCartItems}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveItem}
              onOpenEditItem={(item) => setBillItemToUpdate(item)}
              onClearCart={handleClearCart}
              serviceType={activeBill?.serviceType || 'Takeaway'}
              setServiceType={(type) => updateActiveBill((b) => ({ ...b, serviceType: type }))}
              tableNumber={activeBill?.tableNumber || 'T-1'}
              setTableNumber={(tbl) => updateActiveBill((b) => ({ ...b, tableNumber: tbl }))}
              onConfirmOrder={handleConfirmOrder}
              isSubmittingOrder={isSubmittingOrder}
              orderError={orderError}
              onClearError={() => setOrderError(null)}
              onBackToMenu={() => setMobileTab('catalog')}
              settings={settings}
            />
          </div>
        </main>
      </div>

      {/* Floating Bottom Cart Bar on Mobile (when in catalog tab with items in cart) */}
      {mobileTab === 'catalog' && activeItemCount > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-slate-200 bg-white p-3 shadow-lg lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTab('order')}
            className="flex w-full cursor-pointer items-center justify-between rounded-2xl bg-orange-500 px-4 py-3 text-white shadow-md active:scale-98"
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

      {/* Printable KOT Modal */}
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
        onConfirmMerge={handleMergeBills}
      />
    </div>
  );
}
