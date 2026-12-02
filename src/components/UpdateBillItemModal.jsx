import { useState, useEffect } from 'react';

const NOTE_PRESETS = [
  'Less Sweet',
  'Extra Sweet',
  'No Ice',
  'Extra Cold',
  'Warm',
  'Pack Separately',
  'Extra Topping',
  'Urgent / Quick',
];

export default function UpdateBillItemModal({
  isOpen,
  onClose,
  item,
  onSaveItem,
  onRemoveItem,
}) {
  const [quantity, setQuantity] = useState(1);
  const [price, setPrice] = useState(0);
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState(null);

  useEffect(() => {
    if (item) {
      setQuantity(item.quantity || 1);
      setPrice(item.price !== undefined ? item.price : 0);
      setNotes(item.notes || '');
      setErrorMessage(null);
    }
  }, [item, isOpen]);

  if (!isOpen || !item) return null;

  const originalPrice = item.originalPrice !== undefined ? item.originalPrice : item.price;
  const numQuantity = Math.max(1, parseInt(quantity, 10) || 1);
  const numPrice = Math.max(0, parseFloat(price) || 0);
  const lineTotal = Math.round(numQuantity * numPrice);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (numQuantity <= 0) {
      setErrorMessage('Quantity must be at least 1.');
      return;
    }
    if (numPrice < 0) {
      setErrorMessage('Price cannot be negative.');
      return;
    }

    onSaveItem({
      ...item,
      quantity: numQuantity,
      price: numPrice,
      notes: notes.trim(),
      total: lineTotal,
    });
    onClose();
  };

  const handleAddPresetNote = (preset) => {
    if (!notes) {
      setNotes(preset);
    } else if (!notes.includes(preset)) {
      setNotes(`${notes}, ${preset}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-lg bg-white shadow-xl my-auto text-slate-900 border border-slate-200 select-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Update Item in Bill</h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[280px]">
              {item.name}
            </p>
          </div>
          <button
            type="button"
            className="cursor-pointer text-xs text-slate-400 hover:text-slate-700 p-1 rounded hover:bg-slate-100 transition-colors"
            onClick={onClose}
            title="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form className="flex flex-col gap-3.5 p-5" onSubmit={handleSubmit}>
          {errorMessage && (
            <div className="rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-700 font-medium">
              {errorMessage}
            </div>
          )}

          {/* Quantity Controls */}
          <div className="flex flex-col gap-1">
            <label htmlFor="bill-item-qty" className="text-xs font-medium text-slate-700">
              Quantity:
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-300 bg-slate-50 text-sm font-bold text-slate-700 hover:bg-slate-100 transition-colors"
                onClick={() => setQuantity((q) => Math.max(1, (parseInt(q, 10) || 1) - 1))}
              >
                -
              </button>
              <input
                id="bill-item-qty"
                type="number"
                min="1"
                step="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="flex-1 h-8 rounded-md border border-slate-300 bg-white text-center text-xs font-bold text-slate-900 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
              <button
                type="button"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-slate-300 bg-slate-50 text-sm font-bold text-slate-700 hover:bg-slate-100 transition-colors"
                onClick={() => setQuantity((q) => (parseInt(q, 10) || 1) + 1)}
              >
                +
              </button>
            </div>

            {/* Fast Quantity Presets */}
            <div className="flex flex-wrap items-center gap-1 pt-1">
              {[1, 2, 3, 5, 10].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setQuantity(preset)}
                  className={`cursor-pointer rounded px-2 py-0.5 text-xs font-medium transition-colors ${
                    numQuantity === preset
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Unit Price Override */}
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <label htmlFor="bill-item-price" className="text-xs font-medium text-slate-700">
                Unit Price (₹):
              </label>
              {originalPrice !== undefined && numPrice !== originalPrice && (
                <button
                  type="button"
                  onClick={() => setPrice(originalPrice)}
                  className="cursor-pointer text-[10px] font-medium text-orange-600 hover:underline"
                >
                  Reset to ₹{originalPrice}
                </button>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-2.5 top-1.5 text-xs text-slate-400">₹</span>
              <input
                id="bill-item-price"
                type="number"
                min="0"
                step="1"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder={String(originalPrice)}
                className="w-full h-8 rounded-md border border-slate-300 bg-white pl-6 pr-2.5 text-xs text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>
          </div>

          {/* Item Special Instructions / Notes */}
          <div className="flex flex-col gap-1">
            <label htmlFor="bill-item-notes" className="text-xs font-medium text-slate-700">
              Kitchen Instructions / Notes:
            </label>
            <input
              id="bill-item-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Less sweet, extra ice, parcel..."
              className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
            />

            {/* Quick Note Suggestions */}
            <div className="flex flex-wrap items-center gap-1 pt-1">
              {NOTE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAddPresetNote(preset)}
                  className="cursor-pointer rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Total Preview */}
          <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs">
            <span className="text-slate-600">
              Item Total ({numQuantity} × ₹{numPrice}):
            </span>
            <span className="text-sm font-bold text-slate-900">₹{lineTotal}</span>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between border-t border-slate-200 pt-3">
            {onRemoveItem ? (
              <button
                type="button"
                onClick={() => {
                  onRemoveItem(item.id);
                  onClose();
                }}
                className="cursor-pointer text-xs font-medium text-red-600 hover:text-red-700 hover:underline"
              >
                Remove from Bill
              </button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cursor-pointer h-8 rounded-md bg-orange-500 hover:bg-orange-600 px-4 text-xs font-medium text-white shadow-2xs transition-colors"
              >
                Update Item
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

