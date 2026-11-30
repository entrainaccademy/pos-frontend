import { useState } from 'react';
import { adjustProductStock } from '../services/api';

export default function AdjustStockModal({
  isOpen,
  onClose,
  product,
  token,
  adminUser,
  onStockAdjusted,
}) {
  if (!isOpen || !product) return null;

  const currentStock = Number(product.stockQuantity ?? 0);

  const [adjustmentType, setAdjustmentType] = useState('added'); // 'added' | 'damaged' | 'wasted' | 'corrected'
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [staff, setStaff] = useState(adminUser?.name || adminUser?.email?.split('@')[0] || 'Store Staff');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const numQty = Number(quantity) || 0;

  // Calculate projected new stock
  let projectedStock = currentStock;
  let deltaText = '+0';

  if (adjustmentType === 'added') {
    projectedStock = currentStock + numQty;
    deltaText = `+${numQty}`;
  } else if (adjustmentType === 'damaged' || adjustmentType === 'wasted') {
    projectedStock = Math.max(0, currentStock - numQty);
    deltaText = `-${Math.min(currentStock, numQty)}`;
  } else if (adjustmentType === 'corrected') {
    projectedStock = Math.max(0, numQty);
    const diff = projectedStock - currentStock;
    deltaText = diff >= 0 ? `+${diff}` : `${diff}`;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (quantity === '' || isNaN(numQty) || numQty < 0) {
      setErrorMessage('Please enter a valid non-negative quantity.');
      return;
    }

    if (adjustmentType !== 'corrected' && numQty === 0) {
      setErrorMessage('Adjustment quantity must be greater than 0.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        adjustmentType,
        quantity: numQty,
        ...(adjustmentType === 'corrected' && { targetQuantity: numQty }),
        reason: reason.trim() || `Inventory ${adjustmentType}`,
        staff: staff.trim() || 'Store Staff',
      };

      const updated = await adjustProductStock(product.id || product._id, payload, token);
      if (onStockAdjusted) {
        onStockAdjusted(updated);
      }
      onClose();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to record stock movement.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const types = [
    { id: 'added', label: 'Stock Added', desc: 'New batch or restock' },
    { id: 'damaged', label: 'Damaged', desc: 'Broken or unfit goods' },
    { id: 'wasted', label: 'Wasted', desc: 'Expired or discarded' },
    { id: 'corrected', label: 'Corrected Count', desc: 'Physical audit adjustment' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-xs">
      <div className="relative w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 leading-tight">
              Adjust Stock: {product.name}
            </h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-slate-600 font-medium">
                Current Stock: <span className="font-mono font-bold text-slate-900">{currentStock}</span> units
              </span>
              <span className="text-[10px] rounded bg-slate-100 px-1.5 py-0.5 border border-slate-200 text-slate-600 font-medium">
                Threshold: ≤ {product.lowStockAlert ?? 10}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-xs text-slate-500 hover:bg-slate-50 hover:text-slate-800"
          >
            ✕
          </button>
        </div>

        {errorMessage && (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-800 font-medium">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {/* Movement Type Selector */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5 uppercase tracking-wide">
              Movement Reason / Type
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {types.map((t) => {
                const isSelected = adjustmentType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setAdjustmentType(t.id)}
                    className={`cursor-pointer rounded-md border p-2 text-left transition-colors ${
                      isSelected
                        ? 'border-orange-500 bg-orange-50/30 text-orange-950 font-semibold shadow-2xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-tight">{t.label}</div>
                    <div className="text-[10px] text-slate-500 leading-tight mt-0.5">{t.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity Input & Projected Outcome */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {adjustmentType === 'corrected' ? 'New Count (Physical Stock)' : 'Quantity to Apply'} *
              </label>
              <input
                type="number"
                min="0"
                step="1"
                required
                placeholder={adjustmentType === 'corrected' ? 'e.g. 40' : 'e.g. 10'}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold font-mono text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
              />
            </div>

            {/* Projected Outcome Card */}
            <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 flex flex-col justify-center">
              <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">
                Projected New Stock
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-base font-bold font-mono text-slate-900">
                  {projectedStock}
                </span>
                <span className="text-xs font-medium font-mono text-slate-600">
                  ({deltaText} units)
                </span>
              </div>
              <span className="text-[10px] text-slate-500 mt-0.5">
                {projectedStock === 0 ? 'Will mark as Out of Stock' : projectedStock <= (product.lowStockAlert ?? 10) ? 'Will flag as Low Stock' : 'In Stock'}
              </span>
            </div>
          </div>

          {/* Reason / Notes */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Reason / Reference Notes (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Morning delivery, Shelf drop, Recipe batch prep"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-normal"
            />
          </div>

          {/* Staff Member Name */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Staff Member Recording Adjustment
            </label>
            <input
              type="text"
              required
              placeholder="e.g. John (Manager)"
              value={staff}
              onChange={(e) => setStaff(e.target.value)}
              className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-normal"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="cursor-pointer h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cursor-pointer inline-flex items-center gap-1.5 h-8 rounded-md bg-orange-500 px-3.5 text-xs font-medium text-white shadow-2xs hover:bg-orange-600 transition-colors disabled:opacity-60"
            >
              {isSubmitting ? 'Saving...' : 'Confirm Adjustment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
