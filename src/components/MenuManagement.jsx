import React, { useState, useMemo, memo } from 'react';
import { toggleProductAvailability } from '../services/api';

function MenuManagement({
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

  // High-performance single-pass filter & stats computation
  const { filteredProducts, dessertCount, drinkCount, inStockCount } = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();
    let desserts = 0;
    let drinks = 0;
    let inStock = 0;

    const filtered = [];
    for (const p of products) {
      if (p.category === 'Dessert') desserts++;
      if (p.category === 'Drink') drinks++;
      if (p.isAvailable) inStock++;

      const matchesSearch =
        !search ||
        p.name?.toLowerCase().includes(search) ||
        p.description?.toLowerCase().includes(search);
      const matchesCategory =
        categoryFilter === 'All' || p.category === categoryFilter;
      const matchesStock =
        stockFilter === 'All' ||
        (stockFilter === 'in_stock' && p.isAvailable) ||
        (stockFilter === 'out_of_stock' && !p.isAvailable);

      if (matchesSearch && matchesCategory && matchesStock) {
        filtered.push(p);
      }
    }

    return {
      filteredProducts: filtered,
      dessertCount: desserts,
      drinkCount: drinks,
      inStockCount: inStock,
    };
  }, [products, searchTerm, categoryFilter, stockFilter]);

  return (
    <div className="flex flex-col gap-4 text-slate-800 antialiased">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">Menu &amp; Catalog Management</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Add new recipes, modify prices, toggle stock availability, and update descriptions.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddProduct}
          className="cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-md bg-orange-500 hover:bg-orange-600 px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-colors w-full sm:w-auto"
        >
          <span>+ Add Food Item</span>
        </button>
      </div>

      {/* Catalog Quick Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Items</span>
          <div className="mt-1 text-xl font-bold text-slate-900">{products.length}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">In Stock</span>
          <div className="mt-1 text-xl font-bold text-emerald-700">{inStockCount}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Desserts</span>
          <div className="mt-1 text-xl font-bold text-slate-900">{dessertCount}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Beverages</span>
          <div className="mt-1 text-xl font-bold text-slate-900">{drinkCount}</div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-xs">
        {/* Search */}
        <div className="relative w-full sm:min-w-[240px] sm:flex-1">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search items by title or description..."
            className="w-full h-8 rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
          />
        </div>

        {/* Category & Stock Filters Container */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {/* Category Filter */}
          <div className="flex flex-1 sm:flex-none items-center gap-1 rounded-md bg-slate-100 p-0.5 overflow-x-auto">
            {['All', 'Dessert', 'Drink'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`flex-1 sm:flex-none whitespace-nowrap cursor-pointer rounded px-3 py-1.5 text-xs font-medium transition-all ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'All' ? 'All' : cat === 'Dessert' ? 'Desserts' : 'Drinks'}
              </button>
            ))}
          </div>

          {/* Stock Status Filter */}
          <div className="flex flex-1 sm:flex-none items-center gap-1 rounded-md bg-slate-100 p-0.5 overflow-x-auto">
            {[
              { id: 'All', label: 'All Stock' },
              { id: 'in_stock', label: 'In Stock' },
              { id: 'out_of_stock', label: 'Out of Stock' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStockFilter(item.id)}
                className={`flex-1 sm:flex-none whitespace-nowrap cursor-pointer rounded px-3 py-1.5 text-xs font-medium transition-all ${
                  stockFilter === item.id
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200 font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Products Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
        {filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-sm font-semibold text-slate-800">No items match the filters</p>
            <p className="text-xs text-slate-500 mt-1">
              Try adjusting your query or category selection.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3">Food Item</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Price</th>
                  <th className="py-2.5 px-3">Stock Status</th>
                  <th className="py-2.5 px-3">Highlight</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((prod) => (
                  <tr key={prod.id || prod._id} className="transition-colors hover:bg-slate-50/80">
                    {/* Item */}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
                          {prod.name ? prod.name.charAt(0).toUpperCase() : 'P'}
                        </span>
                        <div>
                          <div className="font-semibold text-slate-900">{prod.name}</div>
                          <div className="line-clamp-1 max-w-[280px] text-[11px] text-slate-500">
                            {prod.description || 'Standard store item.'}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-2.5 px-3">
                      <span className="inline-block rounded px-2 py-0.5 text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                        {prod.category || 'Dessert'}
                      </span>
                    </td>

                    {/* Price */}
                    <td className="py-2.5 px-3 font-semibold text-slate-900 text-xs">
                      ₹{prod.price}
                    </td>

                    {/* Stock Status with 1-click toggle */}
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        disabled={togglingId === (prod.id || prod._id)}
                        onClick={() => handleToggleStock(prod)}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium border transition-colors ${
                          prod.isAvailable
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                        }`}
                        title="Click to toggle availability on cashier register"
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            prod.isAvailable ? 'bg-emerald-500' : 'bg-rose-500'
                          }`}
                        />
                        <span>{prod.isAvailable ? 'In Stock' : 'Out of Stock'}</span>
                      </button>
                    </td>

                    {/* Popular */}
                    <td className="py-2.5 px-3">
                      {prod.popular ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                          Bestseller
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">Standard</span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenEditProduct(prod)}
                        className="cursor-pointer inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                      >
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

export default memo(MenuManagement);
