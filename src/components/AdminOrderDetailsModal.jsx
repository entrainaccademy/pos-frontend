import { formatKolkataDateTime } from '../utils/dateUtils';

export default function AdminOrderDetailsModal({ order, isOpen, onClose, onReprintKOT }) {
  if (!isOpen || !order) return null;

  const items = order.items || [];
  const subtotal = Number(order.subtotal) || 0;
  const discount = Number(order.discount) || 0;
  const tax = Number(order.tax) || 0;
  const total = Number(order.total) || 0;
  const isCash = order.paymentMethod === 'Cash';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 backdrop-blur-2xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="flex flex-col w-full max-w-lg max-h-[92vh] overflow-hidden rounded-lg bg-white border border-slate-200 text-slate-800 shadow-xl my-auto select-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold tracking-tight text-slate-900">
                {order.orderNumber || 'Order Details'}
              </h2>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 border border-slate-200">
                Token: {order.pickupToken || '—'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {formatKolkataDateTime(order.createdAt)}
            </p>
          </div>
          <button
            type="button"
            className="cursor-pointer p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            onClick={onClose}
            title="Close dialog"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {/* Order Meta Badges */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Service Type</span>
              <span className="font-semibold text-slate-900 mt-0.5 block">
                {order.serviceType || 'Takeaway'}
              </span>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Table Number</span>
              <span className="font-semibold text-slate-900 mt-0.5 block">
                {order.tableNumber || 'N/A'}
              </span>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 col-span-2 sm:col-span-1">
              <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">Payment Mode</span>
              <span className="font-semibold text-slate-900 mt-0.5 block">
                {order.paymentMethod || 'Cash'}
              </span>
            </div>
          </div>

          {/* Kitchen / Special Instructions */}
          {order.kitchenNotes && (
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <span className="font-semibold block">Kitchen Notes:</span>
              <p className="mt-0.5 italic text-slate-700">
                &ldquo;{order.kitchenNotes}&rdquo;
              </p>
            </div>
          )}

          {/* Items Table */}
          <div className="rounded-md border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-[11px] font-semibold uppercase text-slate-500 tracking-wider flex justify-between">
              <span>Items ({items.length})</span>
              <span>Amount</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between px-3.5 py-2.5">
                  <div>
                    <div className="font-medium text-slate-900">
                      {item.quantity}x {item.name}
                    </div>
                    {item.variant && (
                      <div className="text-[11px] text-slate-500">{item.variant}</div>
                    )}
                  </div>
                  <div className="font-mono font-semibold text-slate-900">
                    ₹{((Number(item.price) || 0) * (Number(item.quantity) || 1)).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Financial Breakdown */}
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-1.5 font-mono">
            <div className="flex justify-between text-slate-600">
              <span className="font-sans">Subtotal</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span className="font-sans">Discount</span>
                <span>-₹{discount.toFixed(2)}</span>
              </div>
            )}
            {tax > 0 && (
              <div className="flex justify-between text-slate-600">
                <span className="font-sans">Tax (GST)</span>
                <span>+₹{tax.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-bold text-slate-900 pt-1.5 border-t border-slate-200">
              <span className="font-sans">Grand Total</span>
              <span>₹{total.toFixed(2)}</span>
            </div>
            {isCash && (
              <div className="flex justify-between text-[11px] text-slate-500 pt-1">
                <span className="font-sans">Cash Received / Change</span>
                <span>₹{Number(order.cashReceived || total).toFixed(2)} / ₹{Number(order.changeDue || 0).toFixed(2)}</span>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
          <span className="text-xs text-slate-500 font-medium">
            Cashier: <strong className="text-slate-800">{order.cashierName || 'Counter Staff'}</strong>
          </span>

          <div className="flex items-center gap-2">
            {onReprintKOT && (
              <button
                type="button"
                onClick={() => onReprintKOT(order)}
                className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 text-white px-3.5 py-1.5 text-xs font-medium transition-colors"
              >
                <span>Reprint Slip</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
