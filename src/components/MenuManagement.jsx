import { useState } from 'react';
import { toggleProductAvailability } from '../services/api';

export default function MenuManagement({
  products = [],
  token,
  onOpenAddProduct,
  onOpenEditProduct,
  onProductUpdated,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [stockFilter, setStockFilter] = useState('All');
  const [togglingId, setTogglingId] = useState(null);

  const handleToggleStock = async (product) => {
    const prodId = product.id || product._id;
    setTogglingId(prodId);
    try {
      try {
        const updated = await toggleProductAvailability(prodId, token);
        onProductUpdated(updated);
      } catch (backendErr) {
        console.warn('Backend toggle unavailable, toggling locally:', backendErr);
        const fallbackUpdated = {
          ...product,
          isAvailable: !product.isAvailable,
          id: prodId,
          _id: prodId,
        };
        onProductUpdated(fallbackUpdated);
      }
    } finally {
      setTogglingId(null);
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory =
      categoryFilter === 'All' || p.category === categoryFilter;
    const matchesStock =
      stockFilter === 'All' ||
      (stockFilter === 'in_stock' && p.isAvailable) ||
      (stockFilter === 'out_of_stock' && !p.isAvailable);

    return matchesSearch && matchesCategory && matchesStock;
  });

  const dessertCount = products.filter((p) => p.category === 'Dessert').length;
  const drinkCount = products.filter((p) => p.category === 'Drink').length;
  const inStockCount = products.filter((p) => p.isAvailable).length;

  return (
    <div className="flex flex-col gap-6 text-[#2C1810]">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div>
          <h2 className="text-lg font-black text-[#2C1810]">Menu &amp; Catalog Management</h2>
          <p className="text-xs font-semibold text-[#7A6455]">
            Add new recipes, modify prices, toggle stock availability, and update descriptions
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddProduct}
          className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C68B59] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-all hover:bg-[#B37947] active:scale-95 w-full sm:w-auto"
        >
          <span>➕</span>
          <span>Add New Food Item</span>
        </button>
      </div>

      {/* Catalog Quick Stats */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 sm:grid-cols-4">
        <div className="rounded-3xl border border-[#EADBCE] bg-white p-4 shadow-xs">
          <span className="text-[10px] sm:text-[11px] font-black text-[#7A6455] uppercase tracking-wider">Total Items</span>
          <div className="mt-1 text-xl sm:text-2xl font-black text-[#2C1810]">{products.length}</div>
        </div>
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-xs">
          <span className="text-[10px] sm:text-[11px] font-black text-emerald-800 uppercase tracking-wider">In Stock</span>
          <div className="mt-1 text-xl sm:text-2xl font-black text-emerald-900">{inStockCount}</div>
        </div>
        <div className="rounded-3xl border border-[#EADBCE] bg-white p-4 shadow-xs">
          <span className="text-[10px] sm:text-[11px] font-black text-[#A2622F] uppercase tracking-wider">Desserts</span>
          <div className="mt-1 text-xl sm:text-2xl font-black text-[#2C1810]">{dessertCount}</div>
        </div>
        <div className="rounded-3xl border border-[#EADBCE] bg-white p-4 shadow-xs">
          <span className="text-[10px] sm:text-[11px] font-black text-blue-700 uppercase tracking-wider">Beverages</span>
          <div className="mt-1 text-xl sm:text-2xl font-black text-[#2C1810]">{drinkCount}</div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#EADBCE] bg-white p-3.5 sm:p-4 shadow-xs">
        {/* Search */}
        <div className="relative w-full sm:min-w-[240px] sm:flex-1">
          <span className="absolute left-3.5 top-2.5 text-xs text-[#7A6455]">🔍</span>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search items by title or description..."
            className="w-full rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] py-2 pl-9 pr-3 text-xs font-bold text-[#2C1810] outline-none focus:border-[#C68B59] focus:bg-white"
          />
        </div>

        {/* Category & Stock Filters Container */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {/* Category Filter */}
          <div className="flex flex-1 sm:flex-none items-center gap-1 rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] p-1 overflow-x-auto">
            {['All', 'Dessert', 'Drink'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`flex-1 sm:flex-none whitespace-nowrap cursor-pointer rounded-xl px-2.5 sm:px-3.5 py-1.5 text-xs font-bold transition-all ${
                  categoryFilter === cat
                    ? 'bg-[#C68B59] text-white shadow-2xs'
                    : 'text-[#7A6455] hover:text-[#2C1810]'
                }`}
              >
                {cat === 'All' ? 'All' : cat === 'Dessert' ? '🍰 Desserts' : '🥤 Drinks'}
              </button>
            ))}
          </div>

          {/* Stock Status Filter */}
          <div className="flex flex-1 sm:flex-none items-center gap-1 rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] p-1 overflow-x-auto">
            {[
              { id: 'All', label: 'All' },
              { id: 'in_stock', label: '✅ Stock' },
              { id: 'out_of_stock', label: '❌ Out' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStockFilter(item.id)}
                className={`flex-1 sm:flex-none whitespace-nowrap cursor-pointer rounded-xl px-2.5 sm:px-3 py-1.5 text-xs font-bold transition-all ${
                  stockFilter === item.id
                    ? 'bg-[#C68B59] text-white shadow-2xs'
                    : 'text-[#7A6455] hover:text-[#2C1810]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Products Table */}
      <div className="overflow-hidden rounded-3xl border border-[#EADBCE] bg-white shadow-xs">
        {filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <span className="text-4xl">🔍</span>
            <p className="mt-2 text-sm font-bold text-[#2C1810]">No items match the filters</p>
            <p className="text-xs text-[#7A6455]">
              Try adjusting your query or category selection.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#EADBCE] bg-[#F7EFE6]/70 text-[11px] font-black uppercase tracking-wider text-[#7A6455]">
                  <th className="py-3 px-4">Food Item</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">Stock Status</th>
                  <th className="py-3 px-4">Highlight</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE1]">
                {filteredProducts.map((prod) => (
                  <tr key={prod.id || prod._id} className="transition-colors hover:bg-[#FAF7F2]">
                    {/* Item */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] text-2xl shadow-2xs">
                          {prod.icon || (prod.category === 'Drink' ? '🥤' : '🍰')}
                        </span>
                        <div>
                          <div className="font-extrabold text-[#2C1810]">{prod.name}</div>
                          <div className="line-clamp-1 max-w-[280px] text-[11px] text-[#7A6455]">
                            {prod.description || 'Artisanal store item.'}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block rounded-md px-2.5 py-1 text-[11px] font-bold ${
                          prod.category === 'Drink'
                            ? 'bg-blue-100 text-blue-900'
                            : 'bg-purple-100 text-purple-900'
                        }`}
                      >
                        {prod.category === 'Drink' ? '🥤 Beverage' : '🍰 Dessert'}
                      </span>
                    </td>

                    {/* Price */}
                    <td className="py-3.5 px-4 font-black text-[#2C1810] text-sm">
                      ₹{prod.price}
                    </td>

                    {/* Stock Status with 1-click toggle */}
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        disabled={togglingId === (prod.id || prod._id)}
                        onClick={() => handleToggleStock(prod)}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold transition-all active:scale-95 ${
                          prod.isAvailable
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-red-100 text-red-700 hover:bg-red-200'
                        }`}
                        title="Click to toggle availability on the cashier counter"
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            prod.isAvailable ? 'bg-emerald-500' : 'bg-red-500'
                          }`}
                        />
                        <span>{prod.isAvailable ? 'In Stock' : 'Out of Stock'}</span>
                      </button>
                    </td>

                    {/* Popular */}
                    <td className="py-3.5 px-4">
                      {prod.popular ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
                          ⭐ Bestseller
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#7A6455]">Standard</span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenEditProduct(prod)}
                        className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-[#EADBCE] bg-white px-3 py-1.5 text-xs font-bold text-[#7A6455] shadow-2xs transition-all hover:border-[#C68B59] hover:bg-[#F7EFE6] hover:text-[#2C1810] active:scale-95"
                      >
                        <span>✏️</span>
                        <span>Edit Item</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
