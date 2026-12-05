import { useState, useEffect } from 'react';
import AdminSidebar from './AdminSidebar';
import AdminOverview from './AdminOverview';
import MenuManagement from './MenuManagement';
import AdminOrdersList from './AdminOrdersList';
import InventoryManagement from './InventoryManagement';
import AdminSettings from './AdminSettings';
import AdminUserManagement from './AdminUserManagement';
import AdminActivityLogs from './AdminActivityLogs';
import AddProductModal from './AddProductModal';
import EditProductModal from './EditProductModal';
import ManagerTables from './manager/ManagerTables';
import { fetchAdminStats } from '../services/api';

export default function AdminDashboard({
  adminUser,
  token,
  products = [],
  onProductCreated,
  onProductUpdated,
  onSwitchToPOS,
  onLogout,
  onReprintOrder,
  onSettingsSaved,
  initialTab = 'overview',
}) {
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [inventoryInitialFilter, setInventoryInitialFilter] = useState('All');
  const [stats, setStats] = useState(null);
  const [isStatsLoading, setIsStatsLoading] = useState(true);

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState(null);

  const loadStats = async () => {
    if (!token) return;
    setIsStatsLoading(true);
    try {
      const data = await fetchAdminStats(token);
      setStats(data);
    } catch (err) {
      console.error('Failed to load admin metrics:', err);
    } finally {
      setIsStatsLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, [token]);

  const handleOpenEdit = (product) => {
    setProductToEdit(product);
    setIsEditModalOpen(true);
  };

  const handleProductCreatedInternal = (newProd) => {
    onProductCreated(newProd);
    setIsAddModalOpen(false);
    loadStats();
  };

  const handleProductUpdatedInternal = (updatedProd) => {
    onProductUpdated(updatedProd);
    setIsEditModalOpen(false);
    setProductToEdit(null);
    loadStats();
  };

  const adminName = adminUser?.name || 'Administrator';
  const adminInitials =
    adminName
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'AD';

  const topTabs = [
    { id: 'overview', label: 'Dashboard' },
    { id: 'orders', label: 'Orders' },
    { id: 'tables', label: 'Tables' },
    { id: 'menu', label: 'Menu' },
    { id: 'inventory', label: 'Inventory' },
    { id: 'users', label: 'Users' },
    { id: 'settings', label: 'Settings' },
  ];

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex flex-col text-slate-800 font-sans antialiased">
      {/* Matching Top Navigation Bar (Text-only NexPOS Wordmark + Pill Navigation) */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-slate-200/80 bg-white px-4 sm:px-6 py-2.5 shadow-2xs">
        {/* Left: Mobile Sidebar Toggle + NexPOS Wordmark Only (No Icon Box) */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden cursor-pointer p-1.5 rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            aria-label="Toggle navigation menu"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              {mobileOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="flex items-center cursor-pointer focus:outline-none"
            title="NexPOS Admin Portal"
          >
            <span className="text-xl font-black tracking-tight leading-none select-none">
              <span className="text-slate-900">Nex</span>
              <span className="text-orange-500">POS</span>
            </span>
          </button>
        </div>

        {/* Center: Segmented Pill Navigation */}
        <nav className="hidden md:flex items-center gap-1 p-1 rounded-full border bg-slate-100/90 border-slate-200/70">
          {topTabs.map((t) => {
            const isTabActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer relative ${
                  isTabActive
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{t.label}</span>
                {isTabActive && (
                  <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-3.5 h-0.5 bg-orange-500 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Quick POS Switch, User Avatar, Sign Out */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSwitchToPOS}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 h-8 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            title="Switch to Cashier POS Counter"
          >
            <span>Counter POS</span>
          </button>

          <div
            className="h-8 w-8 rounded-full bg-linear-to-tr from-orange-500 to-amber-500 text-white font-bold text-xs flex items-center justify-center shadow-2xs"
            title={`${adminName} (${adminUser?.email || 'Admin'})`}
          >
            {adminInitials}
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="cursor-pointer rounded-full border border-rose-200 bg-white px-3 h-8 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
            title="Sign Out"
          >
            Sign Out
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-w-0 relative">
        {/* Admin Sidebar Navigation (Desktop sidebar & Mobile drawer) */}
        <AdminSidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onSwitchToPOS={onSwitchToPOS}
          adminUser={adminUser}
          onLogout={onLogout}
          mobileOpen={mobileOpen}
          setMobileOpen={setMobileOpen}
        />

        {/* Main Admin Tab Content - Offset left on desktop for sidebar */}
        <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
          <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {activeTab === 'overview' && (
            <AdminOverview
              products={products}
              token={token}
              onSelectOrderToReprint={onReprintOrder}
              onViewAllOrders={() => setActiveTab('orders')}
              onNavigateToInventoryRefills={() => {
                setInventoryInitialFilter('Refill');
                setActiveTab('inventory');
              }}
              onNavigateToMenu={() => setActiveTab('menu')}
            />
          )}

          {activeTab === 'orders' && (
            <AdminOrdersList token={token} onSelectOrderToReprint={onReprintOrder} />
          )}

          {activeTab === 'tables' && (
            <ManagerTables token={token} onSwitchToPOS={onSwitchToPOS} />
          )}

          {activeTab === 'menu' && (
            <MenuManagement
              products={products}
              token={token}
              onOpenAddProduct={() => setIsAddModalOpen(true)}
              onOpenEditProduct={handleOpenEdit}
              onProductUpdated={handleProductUpdatedInternal}
            />
          )}

          {activeTab === 'inventory' && (
            <InventoryManagement
              token={token}
              adminUser={adminUser}
              initialFilter={inventoryInitialFilter}
              onResetInitialFilter={() => setInventoryInitialFilter('All')}
              onProductUpdated={handleProductUpdatedInternal}
            />
          )}

          {activeTab === 'users' && (
            <AdminUserManagement
              token={token}
              currentAdminUser={adminUser}
            />
          )}

          {activeTab === 'logs' && (
            <AdminActivityLogs
              token={token}
            />
          )}

          {activeTab === 'settings' && (
            <AdminSettings
              token={token}
              adminUser={adminUser}
              onSettingsSaved={onSettingsSaved}
            />
          )}
          </main>
        </div>
      </div>

      {/* Add Product Modal */}
      <AddProductModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        token={token}
        onProductCreated={handleProductCreatedInternal}
      />

      {/* Edit Product Modal */}
      <EditProductModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setProductToEdit(null);
        }}
        product={productToEdit}
        token={token}
        onProductUpdated={handleProductUpdatedInternal}
      />
    </div>
  );
}
