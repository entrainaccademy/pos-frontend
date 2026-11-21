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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl my-auto text-slate-900"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-lg">
              {item.icon || (item.category === 'Drink' ? '🥤' : '🍰')}
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Update Item in Bill</h2>
              <p className="text-[11px] font-medium text-slate-500 truncate max-w-[240px]">
                {item.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="cursor-pointer text-sm text-slate-400 hover:text-slate-700"
            onClick={onClose}
            title="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* Form Body */}
        <form className="flex flex-col gap-4 p-5" onSubmit={handleSubmit}>
          {errorMessage && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 font-medium">
              ⚠️ {errorMessage}
            </div>
          )}

          {/* Quantity Controls */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="bill-item-qty" className="text-xs font-bold text-slate-700">
              Quantity:
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-base font-black text-slate-700 hover:bg-slate-100 active:scale-95"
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
                className="flex-1 rounded-xl border border-slate-300 bg-white py-2 text-center text-sm font-black text-slate-900 outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
              />
              <button
                type="button"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-base font-black text-slate-700 hover:bg-slate-100 active:scale-95"
                onClick={() => setQuantity((q) => (parseInt(q, 10) || 1) + 1)}
              >
                +
              </button>
            </div>

            {/* Fast Quantity Presets */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {[1, 2, 3, 5, 10].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setQuantity(preset)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                    numQuantity === preset
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Unit Price Override */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="bill-item-price" className="text-xs font-bold text-slate-700">
                Unit Price (₹):
              </label>
              {originalPrice !== undefined && numPrice !== originalPrice && (
                <button
                  type="button"
                  onClick={() => setPrice(originalPrice)}
                  className="cursor-pointer text-[10px] font-bold text-blue-600 hover:underline"
                >
                  Reset to ₹{originalPrice}
                </button>
              )}
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-2.5 text-xs font-bold text-slate-400">₹</span>
              <input
                id="bill-item-price"
                type="number"
                min="0"
                step="1"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder={String(originalPrice)}
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs font-bold text-slate-900 outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
              />
            </div>
            <span className="text-[10px] text-slate-400">
              Customize or discount the unit price specifically for this customer order.
            </span>
          </div>

          {/* Item Special Instructions / Notes */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="bill-item-notes" className="text-xs font-bold text-slate-700">
              Special Instructions / Kitchen Notes:
            </label>
            <input
              id="bill-item-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Extra chocolate, less sweet, parcel..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
            />

            {/* Quick Note Suggestions */}
            <div className="flex flex-wrap items-center gap-1 pt-1">
              {NOTE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAddPresetNote(preset)}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 active:scale-95"
                >
                  + {preset}
                </button>
              ))}
            </div>
          </div>

          {/* Total Preview */}
          <div className="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50/60 p-3 text-xs">
            <span className="font-semibold text-slate-700">
              Item Total ({numQuantity} × ₹{numPrice}):
            </span>
            <span className="text-base font-black text-blue-700">₹{lineTotal}</span>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            {onRemoveItem ? (
              <button
                type="button"
                onClick={() => {
                  onRemoveItem(item.id);
                  onClose();
                }}
                className="cursor-pointer text-xs font-bold text-red-600 hover:text-red-700 hover:underline"
              >
                Remove from Bill
              </button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-95"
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
