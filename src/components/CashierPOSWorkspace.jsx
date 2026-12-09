import { memo } from 'react';
import BillManagerBar from './BillManagerBar';
import ProductCatalog from './ProductCatalog';
import OrderSummary from './OrderSummary';
import POSNavRail from './POSNavRail';

function CashierPOSWorkspace({
  mobileTab,
  setMobileTab,
  handleNavigateRail,
  openBills,
  activeBillId,
  handleSwitchBill,
  handleHoldCurrentBill,
  handleNewBill,
  handleCloseBill,
  onOpenMergeModal,
  activeItemCount,
  activeCartTotal,
  posCatalogItems,
  activeCartItems,
  handleAddToCart,
  handleOpenEditProductFromPOS,
  handleOpenMenuManagement,
  isLoadingProducts,
  catalogError,
  onRetryLoad,
  cashierName,
  handleUpdateQuantity,
  handleRemoveItem,
  onOpenEditItem,
  handleClearCart,
  activeBill,
  updateActiveBill,
  activeTables,
  addingToOrder,
  onCancelAddItems,
  handleAddItemsToExistingOrder,
  handleConfirmOrder,
  isSubmittingOrder,
  orderError,
  onClearError,
  onProceedToTableSelect,
  onOpenTables,
  settings,
  showMenuManagementModal,
  handleOpenHistoryModal,
  verifiedUser,
  superAdminToken,
  superAdminUser,
  adminToken,
  adminUser,
  managerToken,
  managerUser,
  cashierToken,
  cashierUser,
  handleLogout,
  handleSuperAdminLogout,
  handleAdminLogout,
  handleManagerLogout,
  handleCashierLogout,
}) {
  return (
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
              onOpenMergeModal={onOpenMergeModal}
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
            onRetryLoad={onRetryLoad}
            cashierName={cashierName}
          />
        </div>
      </div>

      {/* Right Column: Full-height Current Order (edge-to-edge top-to-bottom on desktop) */}
      <div className={`w-full lg:w-auto lg:h-full lg:min-h-0 p-2.5 sm:p-3 lg:p-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 ${mobileTab === 'order' ? 'flex-1 flex flex-col' : 'hidden lg:block'}`}>
        <OrderSummary
          cartItems={activeCartItems}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          onOpenEditItem={onOpenEditItem}
          onClearCart={handleClearCart}
          serviceType={activeBill?.serviceType || 'Takeaway'}
          setServiceType={(type) => updateActiveBill((b) => ({ ...b, serviceType: type }))}
          tableNumber={activeBill?.tableNumber || ''}
          setTableNumber={(tbl) => updateActiveBill((b) => ({ ...b, tableNumber: tbl }))}
          tables={activeTables}
          addingToOrder={addingToOrder}
          onCancelAddItems={onCancelAddItems}
          onAddItemsToExistingOrder={handleAddItemsToExistingOrder}
          onConfirmOrder={handleConfirmOrder}
          isSubmittingOrder={isSubmittingOrder}
          orderError={orderError}
          onClearError={onClearError}
          onBackToMenu={() => setMobileTab('catalog')}
          onProceedToTableSelect={onProceedToTableSelect}
          onOpenTables={onOpenTables}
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

      {/* Bottom Horizontal POS Navigation Bar */}
      <div className="w-full shrink-0 sticky bottom-0 z-30 lg:static lg:col-start-1 lg:row-start-2">
        <POSNavRail
          activeView={showMenuManagementModal ? 'menu' : 'pos'}
          onNavigate={handleNavigateRail}
          onOpenHistory={handleOpenHistoryModal}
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
          onSuperAdminLogout={handleSuperAdminLogout}
          onAdminLogout={handleAdminLogout}
          onManagerLogout={handleManagerLogout}
          onCashierLogout={handleCashierLogout}
        />
      </div>
    </div>
  );
}

export default memo(CashierPOSWorkspace);
