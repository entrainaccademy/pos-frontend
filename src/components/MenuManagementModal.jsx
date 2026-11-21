import MenuManagement from './MenuManagement';

export default function MenuManagementModal({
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-2 sm:p-4 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="flex flex-col w-full max-w-6xl max-h-[92vh] overflow-hidden rounded-2xl bg-white shadow-2xl my-auto text-slate-900"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/90 px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-lg">
              🍰
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Menu Management
              </h2>
              <p className="text-[11px] font-medium text-slate-500">
                Add new items, modify prices, and toggle in-stock availability for the cashier menu
              </p>
            </div>
          </div>
          <button
            type="button"
            className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-all active:scale-95 shadow-2xs"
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
