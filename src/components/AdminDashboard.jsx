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

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800 font-sans">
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
      <div className="flex-1 lg:pl-60 flex flex-col min-h-screen">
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
