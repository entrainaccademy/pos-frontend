import React, { memo } from 'react';
import MenuManagement from './MenuManagement';

function MenuManagementModal({
  isOpen,
  onClose,
  products = [],
  token,
  onOpenAddProduct,
  onOpenEditProduct,
  onProductUpdated,
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="flex flex-col w-full max-w-6xl max-h-[92vh] overflow-hidden rounded-lg bg-white shadow-xl my-auto text-slate-900 border border-slate-200"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3 shrink-0">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              Menu Management
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Add new items, modify prices, and toggle in-stock availability for the cashier register
            </p>
          </div>
          <button
            type="button"
            className="cursor-pointer text-slate-400 hover:text-slate-600 p-1 rounded hover:bg-slate-100 text-sm font-semibold transition-colors"
            onClick={onClose}
            title="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50/30">
          <MenuManagement
            products={products}
            token={token}
            onOpenAddProduct={onOpenAddProduct}
            onOpenEditProduct={onOpenEditProduct}
            onProductUpdated={onProductUpdated}
          />
        </div>
      </div>
    </div>
  );
}

export default memo(MenuManagementModal);
