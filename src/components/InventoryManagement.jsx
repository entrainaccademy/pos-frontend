import { useState, useEffect } from 'react';
import { fetchInventory, toggleProductAvailability } from '../services/api';
import AdjustStockModal from './AdjustStockModal';

export default function InventoryManagement({
  token,
  adminUser,
  initialFilter = 'All',
  onResetInitialFilter,
  onProductUpdated,
}) {
  const [inventoryList, setInventoryList] = useState([]);
  const [summary, setSummary] = useState({
    totalItems: 0,
    inStock: 0,
    lowStock: 0,
    outOfStock: 0,
    totalStockUnits: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(initialFilter === 'Refill' ? 'Needs Refill' : (initialFilter || 'All'));
  const [categoryFilter, setCategoryFilter] = useState('All'); // 'All' | 'Dessert' | 'Drink'

  useEffect(() => {
    if (initialFilter === 'Refill') {
      setStatusFilter('Needs Refill');
    } else if (initialFilter && initialFilter !== 'All') {
      setStatusFilter(initialFilter);
    }
  }, [initialFilter]);

  // Modals
  const [selectedProductForAdjust, setSelectedProductForAdjust] = useState(null);
  const [selectedProductForHistory, setSelectedProductForHistory] = useState(null);
  const [actionInProgressId, setActionInProgressId] = useState(null);

  const loadInventory = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchInventory();
      setInventoryList(data.products || []);
      setSummary(data.summary || {});
    } catch (err) {
      console.error('Failed to load inventory:', err);
      setError(err.message || 'Unable to load inventory data.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const handleStockAdjusted = (updatedProd) => {
    setInventoryList((prev) =>
      prev.map((item) => ((item.id === updatedProd.id || item._id === updatedProd._id) ? { ...item, ...updatedProd } : item))
    );
    if (onProductUpdated) {
      onProductUpdated(updatedProd);
    }
    // Refresh inventory stats
    loadInventory();
  };

  const handleToggleAvailability = async (item) => {
    const itemId = item.id || item._id;
    setActionInProgressId(itemId);
    try {
      const updated = await toggleProductAvailability(itemId, token);
      setInventoryList((prev) =>
        prev.map((p) => ((p.id === itemId || p._id === itemId) ? { ...p, isAvailable: updated.isAvailable } : p))
      );
      if (onProductUpdated) {
        onProductUpdated(updated);
      }
      loadInventory();
    } catch (err) {
      alert(`Failed to toggle availability: ${err.message}`);
    } finally {
      setActionInProgressId(null);
    }
  };

  // Filtered Items
  const filteredItems = inventoryList.filter((item) => {
    const matchesSearch =
      !searchQuery ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory =
      categoryFilter === 'All' || item.category === categoryFilter;

    // Stock status computation
    const qty = Number(item.stockQuantity ?? 50);
    const threshold = Number(item.lowStockAlert ?? 10);
    const tracking = item.trackStock !== false;

    let computedStatus = 'In Stock';
    if (!item.isAvailable || (tracking && qty <= 0)) {
      computedStatus = 'Out of Stock';
    } else if (tracking && qty <= threshold) {
      computedStatus = 'Low Stock';
    }

    const matchesStatus =
      statusFilter === 'All'
        ? true
        : statusFilter === 'Needs Refill'
        ? computedStatus === 'Low Stock' || computedStatus === 'Out of Stock'
        : computedStatus === statusFilter;

    return matchesSearch && matchesCategory && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner & Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Inventory &amp; Stock Control
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Monitor real-time item stock, manage restocks and damage, and track automated POS sales deductions.
          </p>
        </div>

        <button
          type="button"
          onClick={loadInventory}
          disabled={isLoading}
          className="cursor-pointer self-start sm:self-auto inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs transition-all hover:bg-slate-50 active:scale-95 disabled:opacity-60"
        >
          <span className={isLoading ? 'animate-spin' : ''}>🔄</span>
          <span>Refresh Stock</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Total Menu Items
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono">
              {summary.totalItems || inventoryList.length}
            </span>
            <span className="text-xs font-bold text-slate-500">
              ({summary.totalStockUnits || 0} units)
            </span>
          </div>
        </div>

        <div className="rounded-3xl border border-emerald-100 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            In Stock
          </div>
          <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono">
            {summary.inStock || 0}
          </div>
        </div>

        <div className="rounded-3xl border border-amber-100 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold text-amber-600 uppercase tracking-wider flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            Low Stock Alerts
          </div>
          <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono">
            {summary.lowStock || 0}
          </div>
        </div>

        <div className="rounded-3xl border border-rose-100 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-bold text-rose-600 uppercase tracking-wider flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            Out of Stock
          </div>
          <div className="mt-1 text-2xl sm:text-3xl font-extrabold text-slate-900 font-mono">
            {summary.outOfStock || 0}
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-3xl border border-slate-100 bg-white p-4 shadow-xs flex flex-col justify-center">
          <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Automated POS Sync
          </div>
          <div className="text-xs font-semibold text-slate-800 mt-1 flex items-center gap-1.5">
            <span className="text-emerald-600 font-bold">● Active</span>
            <span className="text-slate-500">- Idempotent on sale</span>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="rounded-3xl border border-slate-100 bg-white p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <span className="absolute inset-y-0 left-3.5 flex items-center text-sm text-slate-400">
              🔍
            </span>
            <input
              type="text"
              placeholder="Search inventory by item name or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 rounded-md border border-slate-300 bg-white pl-8 pr-3 text-xs font-normal text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
            />
          </div>

          {/* Category Filter */}
          <div className="flex items-center gap-1 overflow-x-auto">
            {['All', 'Dessert', 'Drink'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  categoryFilter === cat
                    ? 'bg-orange-500 text-white font-semibold shadow-2xs'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {cat === 'All' ? 'All Categories' : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Stock Status Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pt-1 border-t border-slate-100">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">
            Status:
          </span>
          {[
            { id: 'All', label: 'All Items' },
            { id: 'Needs Refill', label: '⚠️ Needs Refill (Low & Out)', color: 'hover:text-orange-600' },
            { id: 'In Stock', label: 'In Stock Only', color: 'hover:text-emerald-600' },
            { id: 'Low Stock', label: 'Low Stock', color: 'hover:text-amber-600' },
            { id: 'Out of Stock', label: 'Out of Stock', color: 'hover:text-rose-600' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setStatusFilter(s.id);
                if (onResetInitialFilter) onResetInitialFilter();
              }}
              className={`cursor-pointer whitespace-nowrap rounded-xl px-3 py-1 text-xs font-bold transition-all ${
                statusFilter === s.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : `border border-slate-200 bg-slate-50 text-slate-600 ${s.color || ''}`
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-slate-400 uppercase tracking-wider text-[10px] font-bold">
              <tr>
                <th className="px-4 py-3.5">Menu Item</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Price</th>
                <th className="px-4 py-3.5">Stock Level</th>
                <th className="px-4 py-3.5">Threshold</th>
                <th className="px-4 py-3.5">Shelf Toggle</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-sm font-semibold text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <span className="text-2xl animate-spin">⏳</span>
                      <span>Loading inventory data...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-sm font-semibold text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <span className="text-3xl">📦</span>
                      <p>No inventory items found matching your filters.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('All');
                          setCategoryFilter('All');
                        }}
                        className="cursor-pointer text-xs font-semibold text-orange-600 underline hover:text-orange-700"
                      >
                        Reset filters
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const qty = Number(item.stockQuantity ?? 50);
                  const threshold = Number(item.lowStockAlert ?? 10);
                  const tracking = item.trackStock !== false;

                  let statusBadge = (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {tracking ? `${qty} in stock` : 'Available (Untracked)'}
                    </span>
                  );

                  if (!item.isAvailable || (tracking && qty <= 0)) {
                    statusBadge = (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 border border-rose-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                        Out of Stock
                      </span>
                    );
                  } else if (tracking && qty <= threshold) {
                    statusBadge = (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 border border-amber-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        Low Stock ({qty})
                      </span>
                    );
                  }

                  return (
                    <tr key={item.id || item._id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Name & Icon */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-lg border border-slate-200">
                            {item.icon || '🍰'}
                          </span>
                          <div>
                            <div className="font-bold text-slate-800 leading-tight">
                              {item.name}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate max-w-[200px]">
                              {item.description || 'Artisanal sweet creation'}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-4 py-3.5">
                        <span className={`inline-block rounded-xl px-2.5 py-0.5 text-[10px] font-bold border ${
                          item.category === 'Dessert'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-cyan-50 text-cyan-800 border-cyan-200'
                        }`}>
                          {item.category}
                        </span>
                      </td>

                      {/* Price */}
                      <td className="px-4 py-3.5 font-bold font-mono text-slate-900">
                        ₹{item.price}
                      </td>

                      {/* Stock Level & Status Badge */}
                      <td className="px-4 py-3.5">
                        {statusBadge}
                      </td>

                      {/* Low Stock Alert Threshold */}
                      <td className="px-4 py-3.5 text-slate-500 font-semibold">
                        {tracking ? (
                          <span className="font-mono text-[11px] bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200">
                            ≤ {threshold} units
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">Disabled</span>
                        )}
                      </td>

                      {/* Manual Shelf Availability Toggle */}
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(item)}
                          disabled={actionInProgressId === (item.id || item._id)}
                          className={`cursor-pointer inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-[11px] font-bold transition-all active:scale-95 ${
                            item.isAvailable
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100'
                          }`}
                          title="Click to toggle availability on the cashier counter"
                        >
                          <span>{item.isAvailable ? '🟢 Active' : '🔴 Hidden'}</span>
                        </button>
                      </td>

                      {/* Actions: Adjust Stock & View History */}
                      <td className="px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedProductForAdjust(item)}
                            className="cursor-pointer inline-flex items-center gap-1 rounded-md bg-orange-500 px-2.5 py-1 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-orange-600"
                            title="Record stock added, damaged, wasted, or corrected"
                          >
                            <span>Adjust</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedProductForHistory(item)}
                            className="cursor-pointer flex h-7 w-7 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-600 transition-all hover:bg-slate-100 hover:text-slate-900"
                            title="View stock movement logs"
                          >
                            📜
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust Stock Modal */}
      <AdjustStockModal
        isOpen={Boolean(selectedProductForAdjust)}
        onClose={() => setSelectedProductForAdjust(null)}
        product={selectedProductForAdjust}
        token={token}
        adminUser={adminUser}
        onStockAdjusted={handleStockAdjusted}
      />

      {/* Stock Movement History Slide-over / Modal */}
      {selectedProductForHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-xs">
          <div className="relative flex max-h-[85vh] w-full max-w-xl flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Movement Log: {selectedProductForHistory.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Current Stock: {selectedProductForHistory.stockQuantity ?? 50} units
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProductForHistory(null)}
                className="cursor-pointer flex h-7 w-7 items-center justify-center rounded border border-slate-200 bg-white text-xs text-slate-500 hover:bg-slate-50 hover:text-slate-800"
              >
                ✕
              </button>
            </div>

            {/* History Items List */}
            <div className="flex-1 overflow-y-auto py-3 space-y-2">
              {(!selectedProductForHistory.stockHistory || selectedProductForHistory.stockHistory.length === 0) ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No movement logs recorded yet for this item.
                </div>
              ) : (
                [...selectedProductForHistory.stockHistory].reverse().map((hist, idx) => {
                  const typeColors = {
                    added: 'text-emerald-700 bg-emerald-50 border-emerald-200',
                    restocked: 'text-emerald-700 bg-emerald-50 border-emerald-200',
                    damaged: 'text-rose-700 bg-rose-50 border-rose-200',
                    wasted: 'text-amber-700 bg-amber-50 border-amber-200',
                    corrected: 'text-blue-700 bg-blue-50 border-blue-200',
                    sold: 'text-purple-700 bg-purple-50 border-purple-200',
                  };

                  const timeStr = hist.createdAt
                    ? new Date(hist.createdAt).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })
                    : 'Recent';

                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${typeColors[hist.type] || 'bg-slate-100 text-slate-800 border-slate-200'}`}>
                            {hist.type}
                          </span>
                          <span className="font-semibold text-slate-900">
                            {hist.reason || 'Stock Movement'}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          By {hist.staff || 'Staff'} • {timeStr}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="font-mono text-xs font-bold text-slate-900">
                          {hist.previousStock} → {hist.newStock}
                        </div>
                        <div className="text-[10px] font-medium text-slate-500">
                          Δ {hist.quantity} units
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedProductForHistory(null)}
                className="cursor-pointer rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 shadow-2xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
