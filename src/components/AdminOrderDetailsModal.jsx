import { useState, useEffect } from 'react';
import { formatKolkataDateTime } from '../utils/dateUtils';
import {
  cancelOrderWithStockRestore,
  refundOrderWithStockRestore,
} from '../services/api';

export default function AdminOrderDetailsModal({
  order,
  isOpen,
  onClose,
  onReprintKOT,
  onOrderUpdated,
  token,
  initialActionMode = null,
}) {
  const [actionMode, setActionMode] = useState(null); // null | 'cancel' | 'refund'
  const [actionReason, setActionReason] = useState('');
  const [refundQtys, setRefundQtys] = useState({});
  const [isProcessingAction, setIsProcessingAction] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  useEffect(() => {
    if (order && isOpen) {
      const orderClosed =
        order.orderStatus === 'CANCELLED' ||
        order.orderStatus === 'REFUNDED' ||
        order.paymentStatus === 'CANCELLED' ||
        order.paymentStatus === 'REFUNDED' ||
        Boolean(order.stockRestored);
      setActionMode(initialActionMode && !orderClosed ? initialActionMode : null);
      setActionReason('');
      setActionError('');
      setActionSuccess('');
      const initial = {};
      (order.items || []).forEach((it, idx) => {
        const key = it._id || idx;
        const remaining = Math.max(0, Number(it.quantity || 0) - Number(it.refundedQuantity || 0));
        initial[key] = remaining;
      });
      setRefundQtys(initial);
    }
  }, [order, isOpen, initialActionMode]);

  if (!isOpen || !order) return null;

  const items = order.items || [];
  const subtotal = Number(order.subtotal) || 0;
  const discount = Number(order.discount) || 0;
  const tax = Number(order.tax) || 0;
  const total = Number(order.total) || 0;
  const isCash = order.paymentMethod === 'Cash';
  const isClosed =
    order.orderStatus === 'CANCELLED' ||
    order.orderStatus === 'REFUNDED' ||
    order.paymentStatus === 'CANCELLED' ||
    order.paymentStatus === 'REFUNDED' ||
    order.stockRestored;

  const handleCancelOrder = async () => {
    setActionError('');
    setActionSuccess('');
    setIsProcessingAction(true);
    try {
      const res = await cancelOrderWithStockRestore(
        order._id || order.orderNumber,
        actionReason.trim() || 'Cancelled from Order Details',
        token
      );
      setActionSuccess(res.message || 'Order cancelled and inventory restored.');
      setActionMode(null);
      if (onOrderUpdated) onOrderUpdated(res.data);
      window.dispatchEvent(new CustomEvent('laban_order_updated', { detail: res.data }));
    } catch (err) {
      setActionError(err.message || 'Failed to cancel order');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleRefundOrder = async () => {
    setActionError('');
    setActionSuccess('');
    const selectedItems = items
      .map((it, idx) => {
        const key = it._id || idx;
        const qty = Number(refundQtys[key] || 0);
        if (qty <= 0) return null;
        return {
          itemId: it._id,
          recipeId: it.recipeId,
          name: it.name,
          quantity: qty,
        };
      })
      .filter(Boolean);

    if (selectedItems.length === 0) {
      setActionError('Select at least 1 item quantity to refund.');
      return;
    }

    setIsProcessingAction(true);
    try {
      const res = await refundOrderWithStockRestore(
        order._id || order.orderNumber,
        {
          items: selectedItems,
          reason: actionReason.trim() || 'Refund processed',
        },
        token
      );
      setActionSuccess(res.message || 'Refund processed and inventory restored.');
      setActionMode(null);
      if (onOrderUpdated) onOrderUpdated(res.data);
      window.dispatchEvent(new CustomEvent('laban_order_updated', { detail: res.data }));
    } catch (err) {
      setActionError(err.message || 'Failed to process refund');
    } finally {
      setIsProcessingAction(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 overflow-y-auto"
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
            {Number(order.refundedAmount || 0) > 0 && (
              <div className="flex justify-between text-[11px] text-rose-700 font-semibold pt-1">
                <span className="font-sans">Refunded Amount</span>
                <span>-₹{Number(order.refundedAmount).toFixed(2)}</span>
              </div>
            )}
          </div>

          {actionError && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 font-medium">
              {actionError}
            </div>
          )}

          {actionSuccess && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 font-medium">
              {actionSuccess}
            </div>
          )}

          {!isClosed && actionMode === 'cancel' && (
            <div className="rounded-md border border-rose-200 bg-rose-50/70 p-3 space-y-2.5">
              <div className="font-semibold text-rose-900">
                Cancel Bill &amp; Restore Inventory Stock
              </div>
              <input
                type="text"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Reason for cancellation (e.g. Customer cancelled)"
                className="w-full h-8 rounded-md border border-rose-200 bg-white px-2.5 text-xs text-slate-800"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActionMode(null)}
                  className="px-3 py-1 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={isProcessingAction}
                  onClick={handleCancelOrder}
                  className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isProcessingAction ? 'Cancelling...' : 'Confirm Cancel & Restore Stock'}
                </button>
              </div>
            </div>
          )}

          {!isClosed && actionMode === 'refund' && (
            <div className="rounded-md border border-amber-200 bg-amber-50/70 p-3 space-y-2.5">
              <div className="font-semibold text-amber-900">
                Partial / Full Refund &amp; Stock Restoration
              </div>
              <div className="space-y-1.5">
                {items.map((it, idx) => {
                  const key = it._id || idx;
                  const maxRefundable = Math.max(0, Number(it.quantity || 0) - Number(it.refundedQuantity || 0));
                  return (
                    <div key={key} className="flex items-center justify-between gap-2 bg-white rounded border border-amber-200/80 px-2.5 py-1.5">
                      <div className="text-xs font-medium text-slate-800">
                        {it.name} <span className="text-slate-400">(refundable: {maxRefundable})</span>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={maxRefundable}
                        value={refundQtys[key] ?? 0}
                        onChange={(e) =>
                          setRefundQtys((prev) => ({
                            ...prev,
                            [key]: Math.min(maxRefundable, Math.max(0, Number(e.target.value) || 0)),
                          }))
                        }
                        className="w-16 h-7 rounded border border-slate-300 px-2 text-xs text-center font-semibold"
                      />
                    </div>
                  );
                })}
              </div>
              <input
                type="text"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Reason for refund"
                className="w-full h-8 rounded-md border border-amber-200 bg-white px-2.5 text-xs text-slate-800"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActionMode(null)}
                  className="px-3 py-1 rounded border border-slate-300 bg-white text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={isProcessingAction}
                  onClick={handleRefundOrder}
                  className="px-3 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {isProcessingAction ? 'Refunding...' : 'Confirm Refund & Restore Stock'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
          <span className="text-xs text-slate-500 font-medium">
            Cashier: <strong className="text-slate-800">{order.cashierName || 'Counter Staff'}</strong>
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {!isClosed && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setActionError('');
                    setActionMode(actionMode === 'refund' ? null : 'refund');
                  }}
                  className="cursor-pointer rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 px-3 py-1.5 text-xs font-medium transition-colors"
                >
                  Refund Items
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActionError('');
                    setActionMode(actionMode === 'cancel' ? null : 'cancel');
                  }}
                  className="cursor-pointer rounded-md border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 px-3 py-1.5 text-xs font-medium transition-colors"
                >
                  Cancel Bill
                </button>
              </>
            )}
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
