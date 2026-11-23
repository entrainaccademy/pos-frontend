import { useState, useEffect } from 'react';
import AdminOverview from './AdminOverview';
import MenuManagement from './MenuManagement';
import AdminOrdersList from './AdminOrdersList';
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
}) {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'menu' | 'orders'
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
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col text-[#2C1810]">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-30 border-b border-[#EADBCE] bg-white px-3 sm:px-5 py-2.5 sm:py-3 shadow-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 sm:gap-4">
          {/* Brand & Badge */}
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#F7EFE6] text-lg border border-[#EADBCE]">
              🍰
            </span>
            <div>
              <h1 className="text-base sm:text-lg font-black tracking-tight text-[#2C1810] leading-none">
                The Laban Wala
              </h1>
              <span className="text-[10px] font-bold text-[#A2622F] tracking-wide">
                Admin Management Portal
              </span>
            </div>
          </div>

          {/* Navigation Tabs - Full width row on mobile, centered inline on lg */}
          <nav className="order-last lg:order-none w-full lg:w-auto flex items-center gap-1 rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] p-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`flex-1 lg:flex-none cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                activeTab === 'overview'
                  ? 'bg-[#C68B59] text-white shadow-xs'
                  : 'text-[#7A6455] hover:text-[#2C1810]'
              }`}
            >
              <span>📊</span>
              <span>Dashboard</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`flex-1 lg:flex-none cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                activeTab === 'orders'
                  ? 'bg-[#C68B59] text-white shadow-xs'
                  : 'text-[#7A6455] hover:text-[#2C1810]'
              }`}
            >
              <span>📦</span>
              <span>Orders</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('menu')}
              className={`flex-1 lg:flex-none cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                activeTab === 'menu'
                  ? 'bg-[#C68B59] text-white shadow-xs'
                  : 'text-[#7A6455] hover:text-[#2C1810]'
              }`}
            >
              <span>🍰</span>
              <span>Menu Management</span>
            </button>
          </nav>

          {/* Right Controls: Back to POS, Admin Info, Logout */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onSwitchToPOS}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-2xl bg-[#C68B59] px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs transition-all hover:bg-[#B37947] active:scale-95"
              title="Return to the cashier POS screen (Active open bills are safely preserved)"
            >
              <span>←</span>
              <span>Back to POS</span>
            </button>

            <span
              className="hidden md:inline-flex max-w-[140px] items-center gap-1 truncate rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] px-2.5 py-1.5 text-[11px] font-bold text-[#7A6455]"
              title={adminUser?.email || 'Admin'}
            >
              <span>👤</span>
              <span className="truncate">{adminUser?.email || 'Admin'}</span>
            </span>

            <button
              type="button"
              onClick={onLogout}
              className="cursor-pointer inline-flex items-center gap-1 rounded-2xl border border-red-200 bg-red-50/80 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-red-700 shadow-2xs transition-all hover:bg-red-100 active:scale-95"
              title="Sign out of Admin Portal"
            >
              <span>🚪</span>
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Admin Tab Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 p-3.5 sm:p-5 lg:p-6">
        {activeTab === 'overview' && (
          <AdminOverview
            products={products}
            token={token}
            onSelectOrderToReprint={onReprintOrder}
            onViewAllOrders={() => setActiveTab('orders')}
          />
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

        {activeTab === 'orders' && (
          <AdminOrdersList onSelectOrderToReprint={onReprintOrder} />
        )}
      </main>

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
