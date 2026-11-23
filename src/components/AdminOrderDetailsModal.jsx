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
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#2C1810]/60 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="flex flex-col w-full max-w-lg max-h-[92vh] overflow-hidden rounded-3xl bg-[#FAF7F2] border border-[#EADBCE] text-[#2C1810] shadow-2xl my-auto"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#EADBCE] bg-white px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F7EFE6] text-xl border border-[#EADBCE]">
              🧾
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black tracking-tight text-[#2C1810]">
                  {order.orderNumber || 'Order Details'}
                </h2>
                <span className="rounded-lg bg-[#C68B59]/15 px-2 py-0.5 text-xs font-black text-[#A2622F] border border-[#C68B59]/30">
                  {order.pickupToken || 'Token'}
                </span>
              </div>
              <p className="text-[11px] font-medium text-[#7A6455]">
                {formatKolkataDateTime(order.createdAt)}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="cursor-pointer flex h-8 w-8 items-center justify-center rounded-xl border border-[#EADBCE] bg-white text-xs font-bold text-[#7A6455] hover:bg-[#F7EFE6] hover:text-[#2C1810] transition-all active:scale-95 shadow-2xs"
            onClick={onClose}
            title="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Order Meta Badges */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            <div className="rounded-2xl border border-[#EADBCE] bg-white p-3">
              <span className="text-[10px] font-bold text-[#7A6455] uppercase tracking-wider block">Service Type</span>
              <span className="font-extrabold text-[#2C1810] flex items-center gap-1 mt-0.5">
                {order.serviceType === 'Dine in' ? '🍽️ Dine In' : '🛍️ Takeaway'}
              </span>
            </div>

            <div className="rounded-2xl border border-[#EADBCE] bg-white p-3">
              <span className="text-[10px] font-bold text-[#7A6455] uppercase tracking-wider block">Table Number</span>
              <span className="font-extrabold text-[#2C1810] mt-0.5 block">
                {order.tableNumber || 'Takeaway (N/A)'}
              </span>
            </div>

            <div className="rounded-2xl border border-[#EADBCE] bg-white p-3 col-span-2 sm:col-span-1">
              <span className="text-[10px] font-bold text-[#7A6455] uppercase tracking-wider block">Payment Mode</span>
              <span className="font-extrabold text-[#2C1810] mt-0.5 flex items-center gap-1">
                {order.paymentMethod === 'UPI' && '📱 UPI QR'}
                {order.paymentMethod === 'Cash' && '💵 Cash'}
                {order.paymentMethod === 'Card' && '💳 Card POS'}
                {!['UPI', 'Cash', 'Card'].includes(order.paymentMethod) && order.paymentMethod}
              </span>
            </div>
          </div>

          {/* Kitchen / Special Instructions */}
          {order.kitchenNotes && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950">
              <span className="font-bold flex items-center gap-1.5 text-[#A2622F]">
                <span>📝</span>
                <span>Kitchen Notes &amp; Special Instructions:</span>
              </span>
              <p className="mt-1 font-semibold pl-5 italic text-[#2C1810]">
                &ldquo;{order.kitchenNotes}&rdquo;
              </p>
            </div>
          )}

          {/* Items Table */}
          <div className="rounded-2xl border border-[#EADBCE] bg-white overflow-hidden shadow-2xs">
            <div className="border-b border-[#EADBCE] bg-[#F7EFE6]/70 px-4 py-2.5 text-xs font-bold text-[#7A6455] flex justify-between">
              <span>Ordered Items ({items.length})</span>
              <span>Amount (₹)</span>
            </div>
            <div className="divide-y divide-[#F0EAE1]">
              {items.map((item, idx) => {
                const itemTotal = Number(item.total) || (Number(item.price) * Number(item.quantity || 1));
                return (
                  <div key={idx} className="flex items-start justify-between p-3.5 text-xs">
                    <div className="flex-1 pr-3">
                      <div className="font-bold text-[#2C1810] flex items-center gap-1.5">
                        <span>{item.icon || '🧁'}</span>
                        <span>{item.name}</span>
                      </div>
                      <div className="text-[11px] text-[#7A6455] mt-0.5">
                        Qty: <strong className="text-[#2C1810]">{item.quantity}</strong> × ₹{item.price}
                      </div>
                      {item.notes && (
                        <div className="text-[10px] text-[#A2622F] font-semibold mt-1">
                          * {item.notes}
                        </div>
                      )}
                    </div>
                    <div className="font-black text-[#2C1810] text-sm pt-0.5">
                      ₹{itemTotal}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bill Summary Breakdown */}
          <div className="rounded-2xl border border-[#EADBCE] bg-white p-4 space-y-2 text-xs">
            <div className="flex justify-between text-[#7A6455]">
              <span>Subtotal</span>
              <span className="font-bold text-[#2C1810]">₹{subtotal}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Discount Applied</span>
                <span>- ₹{discount}</span>
              </div>
            )}
            <div className="flex justify-between text-[#7A6455]">
              <span>GST (5%)</span>
              <span className="font-bold text-[#2C1810]">₹{tax}</span>
            </div>
            <div className="border-t border-[#EADBCE] pt-2 flex justify-between text-sm font-black text-[#2C1810]">
              <span>Total Paid</span>
              <span className="text-base text-[#A2622F]">₹{total}</span>
            </div>

            {/* Cash Tendered / Change */}
            {isCash && (order.cashTendered !== null && order.cashTendered !== undefined) && (
              <div className="border-t border-dashed border-[#EADBCE] pt-2 text-[11px] text-[#7A6455] flex justify-between">
                <span>Cash Tendered: ₹{order.cashTendered}</span>
                <span>Change Returned: ₹{order.changeDue || 0}</span>
              </div>
            )}
          </div>
        </div>

        {/* Modal Actions Footer */}
        <div className="flex items-center justify-between border-t border-[#EADBCE] bg-white px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-[#EADBCE] bg-white px-4 py-2 text-xs font-bold text-[#7A6455] hover:bg-[#F7EFE6] hover:text-[#2C1810] transition-all active:scale-95"
          >
            Close
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              if (onReprintKOT) onReprintKOT(order);
            }}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-[#C68B59] px-4 py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-[#B37947] active:scale-95"
          >
            <span>🖨️</span>
            <span>Reprint KOT Receipt</span>
          </button>
        </div>
      </div>
    </div>
  );
}
