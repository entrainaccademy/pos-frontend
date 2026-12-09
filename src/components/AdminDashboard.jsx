import { useState, useEffect, Suspense } from 'react';
import AdminSidebar from './AdminSidebar';
import AdminOverview from './AdminOverview';
import { lazyWithRetry, LazyBoundary, TabLoadingFallback } from '../utils/lazyWithRetry';

const MenuManagement = lazyWithRetry(() => import('./MenuManagement'), 'admin_menu');
const AdminOrdersList = lazyWithRetry(() => import('./AdminOrdersList'), 'admin_orders');
const InventoryManagement = lazyWithRetry(() => import('./InventoryManagement'), 'admin_inv');
const AdminSettings = lazyWithRetry(() => import('./AdminSettings'), 'admin_settings');
const AdminUserManagement = lazyWithRetry(() => import('./AdminUserManagement'), 'admin_users');
const AdminActivityLogs = lazyWithRetry(() => import('./AdminActivityLogs'), 'admin_logs');
const AddProductModal = lazyWithRetry(() => import('./AddProductModal'), 'add_product_modal');
const EditProductModal = lazyWithRetry(() => import('./EditProductModal'), 'edit_product_modal');
const ManagerTables = lazyWithRetry(() => import('./manager/ManagerTables'), 'admin_tables');

export default function AdminDashboard({
  adminUser,
  token,
  products = [],
  onProductCreated,
  onProductUpdated,
  onSwitchToPOS,
  onLogout,
  onOpenProfile,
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

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState(null);

  const handleOpenEdit = (product) => {
    setProductToEdit(product);
    setIsEditModalOpen(true);
  };

  const handleProductCreatedInternal = (newProd) => {
    onProductCreated(newProd);
    setIsAddModalOpen(false);
  };

  const handleProductUpdatedInternal = (updatedProd) => {
    onProductUpdated(updatedProd);
    setIsEditModalOpen(false);
    setProductToEdit(null);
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

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex flex-col text-slate-800 font-sans antialiased">
      {/* Top Header Bar */}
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

        {/* Right: User Avatar, Profile Icon, Sign Out Icon */}
        <div className="flex items-center gap-2">
        

          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-full  border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              aria-label="My Profile"
              title="My Profile & Password"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-full  border-rose-200 bg-white text-rose-600 hover:bg-rose-50 transition-colors"
            aria-label="Sign Out"
            title="Sign Out"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-w-0 relative">
        {/* Admin Sidebar Navigation (Desktop sidebar & Mobile drawer) */}
        <AdminSidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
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

          {activeTab !== 'overview' && (
            <LazyBoundary resetKey={`admin_${activeTab}`} fallback={<TabLoadingFallback />}>
              {activeTab === 'orders' && (
                <AdminOrdersList token={token} onSelectOrderToReprint={onReprintOrder} />
              )}

              {activeTab === 'tables' && (
                <ManagerTables token={token} />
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
            </LazyBoundary>
          )}
          </main>
        </div>
      </div>

      {/* Add Product Modal */}
      {isAddModalOpen && (
        <Suspense fallback={null}>
          <AddProductModal
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            token={token}
            onProductCreated={handleProductCreatedInternal}
          />
        </Suspense>
      )}

      {/* Edit Product Modal */}
      {isEditModalOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}
    </div>
  );
}
