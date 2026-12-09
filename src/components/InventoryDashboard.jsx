import React, { useState, useEffect } from 'react';
import { fetchInventoryProducts, adjustProductStock } from '../services/api';

export default function InventoryDashboard({ user, token, products: parentProducts = null, onLogout, onOpenProfile, onSwitchToPOS }) {
  const [products, setProducts] = useState(() => (Array.isArray(parentProducts) ? parentProducts : []));
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(() => !(Array.isArray(parentProducts) && parentProducts.length > 0));
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Quick Adjustment modal
  const [adjustingProduct, setAdjustingProduct] = useState(null);
  const [adjustUnits, setAdjustUnits] = useState(10);
  const [adjustType, setAdjustType] = useState('added');
  const [adjustReason, setAdjustReason] = useState('Fresh inventory refill');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [flashMsg, setFlashMsg] = useState(null);

  const loadInventory = async () => {
    setIsLoading(true);
    try {
      const data = await fetchInventoryProducts(token);
      if (data) {
        const list = data.products || data.data || [];
        setProducts(list);
        setSummary(data.summary || null);
      }
    } catch (err) {
      console.warn('Inventory loading error:', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (Array.isArray(parentProducts) && parentProducts.length > 0) {
      setProducts(parentProducts);
      setIsLoading(false);
      return;
    }
    loadInventory();
  }, [parentProducts, token]);

  const filteredProducts = products.filter((p) => {
    const matchCat = categoryFilter === 'All' || p.category === categoryFilter;
    const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const handleStockSubmit = async (e) => {
    e.preventDefault();
    if (!adjustingProduct) return;
    setIsSubmitting(true);
    try {
      const delta = adjustType === 'added' ? Number(adjustUnits) : -Number(adjustUnits);
      await adjustProductStock(
        adjustingProduct._id || adjustingProduct.id,
        {
          quantityChange: delta,
          type: adjustType,
          reason: adjustReason,
        },
        token
      );
      setFlashMsg(`Stock adjusted for ${adjustingProduct.name}!`);
      setAdjustingProduct(null);
      await loadInventory();
      setTimeout(() => setFlashMsg(null), 3500);
    } catch (err) {
      alert('Failed to adjust stock: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans select-none">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 sticky top-0 z-30 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-md bg-orange-500 text-white flex items-center justify-center shadow-xs">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-slate-900 tracking-tight">NexPOS Inventory &amp; Stock Manager</h1>
              <span className="rounded px-1.5 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold uppercase tracking-wider">
                Stock Control
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Manager: <span className="font-medium text-slate-700">{user?.name || 'Inventory Manager'}</span> • Real-Time Stock Tracking
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onSwitchToPOS && (
            <button
              type="button"
              onClick={onSwitchToPOS}
              className="rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
            >
              POS Register
            </button>
          )}
          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
            >
              My Profile
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="rounded-md border border-rose-200 bg-white hover:bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-600 transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </header>

      {flashMsg && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2 text-xs text-emerald-800 font-medium text-center">
          {flashMsg}
        </div>
      )}

      {/* Main Inventory Body */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Total Catalog Items</span>
            <div className="text-xl font-bold text-slate-900">{products.length}</div>
            <p className="text-[11px] text-slate-400">Tracked items &amp; beverages</p>
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Available in Stock</span>
            <div className="text-xl font-bold text-emerald-600">
              {products.filter((p) => p.stockStatus === 'In Stock').length}
            </div>
            <p className="text-[11px] text-slate-400">Ready for cashier sale</p>
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Low Stock Alerts</span>
            <div className="text-xl font-bold text-amber-600">
              {products.filter((p) => p.stockStatus === 'Low Stock').length}
            </div>
            <p className="text-[11px] text-slate-400">Needs replenishment soon</p>
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Total Stock Units</span>
            <div className="text-xl font-bold text-slate-900">
              {products.reduce((sum, p) => sum + (Number(p.stockQuantity) || 0), 0)}
            </div>
            <p className="text-[11px] text-slate-400">Units in storage &amp; kitchen</p>
          </div>
        </div>

        {/* Inventory Stock Register Table */}
        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Stock Inventory Register</h2>
              <p className="text-xs text-slate-500">Real-time stock counts, alerts, and adjustments</p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product..."
                className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 cursor-pointer"
              >
                <option value="All">All Categories</option>
                <option value="Dessert">Desserts</option>
                <option value="Drink">Drinks</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-md border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Product Name</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Price</th>
                  <th className="py-2.5 px-3">Current Stock</th>
                  <th className="py-2.5 px-3">Low Alert At</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-slate-400">Loading stock data...</td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-8 text-center text-slate-500">No products match your search.</td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => (
                    <tr key={p._id || p.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-2.5 px-3 font-medium text-slate-900">{p.name}</td>
                      <td className="py-2.5 px-3 text-slate-500">{p.category}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-800">₹{p.price}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        {p.stockQuantity ?? 50} units
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">{p.lowStockAlert ?? 10} units</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-medium border ${
                            p.stockStatus === 'Low Stock'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : p.stockStatus === 'Out of Stock'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          }`}
                        >
                          {p.stockStatus || 'In Stock'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setAdjustingProduct(p)}
                          className="rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                        >
                          Adjust
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* QUICK STOCK ADJUST MODAL */}
      {adjustingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setAdjustingProduct(null)}
        >
          <div
            className="w-full max-w-sm rounded-lg bg-white p-5 shadow-lg border border-slate-200 space-y-4 text-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">Adjust Stock Quantity</h3>
              <button
                type="button"
                onClick={() => setAdjustingProduct(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer text-sm"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Product: <span className="font-semibold text-slate-800">{adjustingProduct.name}</span> (Current:{' '}
              {adjustingProduct.stockQuantity ?? 50} units)
            </p>

            <form onSubmit={handleStockSubmit} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-medium text-slate-700">Action Type:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustType('added')}
                    className={`py-1.5 rounded-md font-medium border text-xs transition-colors cursor-pointer ${
                      adjustType === 'added'
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                        : 'border-slate-300 text-slate-600 bg-white hover:bg-slate-50'
                    }`}
                  >
                    + Restock (Add)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustType('deducted')}
                    className={`py-1.5 rounded-md font-medium border text-xs transition-colors cursor-pointer ${
                      adjustType === 'deducted'
                        ? 'border-rose-500 bg-rose-50 text-rose-800'
                        : 'border-slate-300 text-slate-600 bg-white hover:bg-slate-50'
                    }`}
                  >
                    - Wastage / Loss
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-medium text-slate-700">Units Count:</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={adjustUnits}
                  onChange={(e) => setAdjustUnits(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 font-semibold"
                />
              </div>

              <div className="space-y-1">
                <label className="font-medium text-slate-700">Audit Reason:</label>
                <input
                  type="text"
                  required
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="e.g. Supplier delivery invoice #440"
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAdjustingProduct(null)}
                  className="h-8 px-3 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-8 px-3 rounded-md bg-orange-500 hover:bg-orange-600 text-xs font-medium text-white shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Updating...' : 'Save Stock Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
