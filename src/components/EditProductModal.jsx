import { useState, useEffect } from 'react';
import { updateProduct } from '../services/api';

const EMOJI_OPTIONS = [
  '🍰', '🧇', '🧁', '🍨', '🍮', '🥮', '🍫', '🍩',
  '🥤', '🧋', '☕', '🍹', '🍵', '🧊', '🥭', '🍑',
];

export default function EditProductModal({ isOpen, onClose, product, token, onProductUpdated }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Dessert');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('🍰');
  const [isAvailable, setIsAvailable] = useState(true);
  const [popular, setPopular] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  useEffect(() => {
    if (product) {
      setName(product.name || '');
      setCategory(product.category || 'Dessert');
      setPrice(product.price !== undefined ? String(product.price) : '');
      setDescription(product.description || '');
      setIcon(product.icon || (product.category === 'Drink' ? '🥤' : '🍰'));
      setIsAvailable(product.isAvailable !== undefined ? Boolean(product.isAvailable) : true);
      setPopular(product.popular !== undefined ? Boolean(product.popular) : false);
      setErrorMessage(null);
    }
  }, [product, isOpen]);

  if (!isOpen || !product) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();

    const priceNum = parseFloat(price);
    if (!name.trim()) {
      setErrorMessage('Please enter a product name.');
      return;
    }
    if (isNaN(priceNum) || priceNum < 0) {
      setErrorMessage('Please enter a valid non-negative price.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const payload = {
        name: name.trim(),
        category,
        price: priceNum,
        description: description.trim(),
        icon,
        isAvailable,
        popular,
      };

      const productId = product.id || product._id;
      const updated = await updateProduct(productId, payload, token);
      onProductUpdated(updated);

      onClose();
    } catch (err) {
      setErrorMessage(err.message || 'Failed to update menu item.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-lg bg-white shadow-xl my-auto border border-slate-200 select-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Edit Menu Item</h2>
            <p className="text-xs text-slate-500 mt-0.5">Update item details, price, and stock availability</p>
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
            <div className="rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 font-medium">
              {errorMessage}
            </div>
          )}

          {/* Name & Category Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2 flex flex-col gap-1">
              <label htmlFor="edit-prod-name" className="text-xs font-medium text-slate-700">
                Item Name *
              </label>
              <input
                id="edit-prod-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Lotus Biscoff Shake"
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="edit-prod-category" className="text-xs font-medium text-slate-700">
                Category *
              </label>
              <select
                id="edit-prod-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 font-medium"
              >
                <option value="Dessert">Dessert</option>
                <option value="Drink">Beverage</option>
              </select>
            </div>
          </div>

          {/* Price */}
          <div className="flex flex-col gap-1">
            <label htmlFor="edit-prod-price" className="text-xs font-medium text-slate-700">
              Price (₹) *
            </label>
            <div className="relative">
              <span className="absolute left-2.5 top-1.5 text-xs text-slate-400">₹</span>
              <input
                id="edit-prod-price"
                type="number"
                step="1"
                min="0"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="220"
                className="w-full h-8 rounded-md border border-slate-300 bg-white pl-6 pr-2.5 text-xs text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
            </div>
          </div>

          {/* Description */}
          <div className="flex flex-col gap-1">
            <label htmlFor="edit-prod-desc" className="text-xs font-medium text-slate-700">
              Description (Optional)
            </label>
            <textarea
              id="edit-prod-desc"
              rows="2"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description for cashier menu cards..."
              className="w-full resize-none rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
            />
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-700">
              <div className="flex flex-col">
                <span className="font-medium">In Stock</span>
                <span className="text-[10px] text-slate-500">
                  {isAvailable ? 'Visible on register' : 'Hidden from register'}
                </span>
              </div>
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-orange-500 focus:ring-orange-500"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-700">
              <div className="flex flex-col">
                <span className="font-medium">Highlight Bestseller</span>
                <span className="text-[10px] text-slate-500">
                  {popular ? 'Show "Popular" badge' : 'Standard catalog listing'}
                </span>
              </div>
              <input
                type="checkbox"
                checked={popular}
                onChange={(e) => setPopular(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-orange-500 focus:ring-orange-500"
              />
            </label>
          </div>

          {/* Actions */}
          <div className="mt-2 flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
            <button
              type="button"
              className="cursor-pointer h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="cursor-pointer h-8 rounded-md bg-orange-500 hover:bg-orange-600 px-4 text-xs font-medium text-white shadow-2xs transition-colors disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
