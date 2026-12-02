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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Inventory &amp; Stock Control
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor real-time item stock, manage restocks and damage, and track automated POS sales deductions.
          </p>
        </div>

        <button
          type="button"
          onClick={loadInventory}
          disabled={isLoading}
          className="cursor-pointer self-start sm:self-auto h-8 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 shadow-2xs hover:bg-slate-50 transition-colors disabled:opacity-60"
        >
          <svg className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Refresh Stock</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Total Menu Items
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold text-slate-900 font-mono">
              {summary.totalItems || inventoryList.length}
            </span>
            <span className="text-xs text-slate-500">
              ({summary.totalStockUnits || 0} units)
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            In Stock
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900 font-mono">
            {summary.inStock || 0}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            Low Stock Alerts
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900 font-mono">
            {summary.lowStock || 0}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            Out of Stock
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900 font-mono">
            {summary.outOfStock || 0}
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs flex flex-col justify-center">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Automated POS Sync
          </div>
          <div className="text-xs font-medium text-slate-700 mt-1 flex items-center gap-1.5">
            <span className="text-emerald-700 font-semibold">● Active</span>
            <span className="text-slate-500">- Idempotent on sale</span>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-xs space-y-2.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1">
            <svg className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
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
        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-100">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mr-1">
            Status:
          </span>
          {[
            { id: 'All', label: 'All Items' },
            { id: 'Needs Refill', label: 'Needs Refill (Low & Out)' },
            { id: 'In Stock', label: 'In Stock Only' },
            { id: 'Low Stock', label: 'Low Stock' },
            { id: 'Out of Stock', label: 'Out of Stock' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setStatusFilter(s.id);
                if (onResetInitialFilter) onResetInitialFilter();
              }}
              className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                statusFilter === s.id
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase tracking-wider text-[11px] font-semibold">
              <tr>
                <th className="px-3 py-2.5">Menu Item</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Price</th>
                <th className="px-3 py-2.5">Stock Level</th>
                <th className="px-3 py-2.5">Threshold</th>
                <th className="px-3 py-2.5">Shelf Status</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-xs text-slate-500">
                    Loading inventory data...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-xs text-slate-500">
                    <p className="font-medium text-slate-700">No inventory items found matching your filters.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('All');
                        setCategoryFilter('All');
                      }}
                      className="cursor-pointer text-xs font-medium text-orange-600 underline hover:text-orange-700 mt-1"
                    >
                      Reset filters
                    </button>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const qty = Number(item.stockQuantity ?? 50);
                  const threshold = Number(item.lowStockAlert ?? 10);
                  const tracking = item.trackStock !== false;

                  let statusBadge = (
                    <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {tracking ? `${qty} in stock` : 'Available (Untracked)'}
                    </span>
                  );

                  if (!item.isAvailable || (tracking && qty <= 0)) {
                    statusBadge = (
                      <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[10px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                        Out of Stock
                      </span>
                    );
                  } else if (tracking && qty <= threshold) {
                    statusBadge = (
                      <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[10px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        Low Stock ({qty})
                      </span>
                    );
                  }

                  return (
                    <tr key={item.id || item._id} className="hover:bg-slate-50 transition-colors">
                      {/* Name */}
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900 leading-tight">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate max-w-[200px]">
                          {item.description || 'Standard catalog item'}
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-3 py-2.5">
                        <span className="inline-block rounded px-2 py-0.5 text-[10px] font-medium border border-slate-200 bg-slate-100 text-slate-700">
                          {item.category}
                        </span>
                      </td>

                      {/* Price */}
                      <td className="px-3 py-2.5 font-bold font-mono text-slate-900">
                        ₹{item.price}
                      </td>

                      {/* Stock Level & Status Badge */}
                      <td className="px-3 py-2.5">
                        {statusBadge}
                      </td>

                      {/* Low Stock Alert Threshold */}
                      <td className="px-3 py-2.5 text-slate-500 font-medium">
                        {tracking ? (
                          <span className="font-mono text-[11px] bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200">
                            ≤ {threshold} units
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">Disabled</span>
                        )}
                      </td>

                      {/* Manual Shelf Availability Toggle */}
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(item)}
                          disabled={actionInProgressId === (item.id || item._id)}
                          className={`cursor-pointer inline-flex items-center rounded px-2 py-0.5 text-[10px] font-medium border transition-colors ${
                            item.isAvailable
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                          }`}
                          title="Click to toggle availability on the cashier counter"
                        >
                          {item.isAvailable ? 'Active' : 'Hidden'}
                        </button>
                      </td>

                      {/* Actions: Adjust Stock & View History */}
                      <td className="px-3 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedProductForAdjust(item)}
                            className="cursor-pointer inline-flex items-center rounded-md bg-orange-500 px-2 py-1 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-orange-600"
                            title="Record stock added, damaged, wasted, or corrected"
                          >
                            Adjust
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedProductForHistory(item)}
                            className="cursor-pointer inline-flex items-center rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                            title="View stock movement logs"
                          >
                            Logs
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40">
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
                    'Recipe Sale': 'text-orange-700 bg-orange-50 border-orange-200',
                    'Product Sale': 'text-purple-700 bg-purple-50 border-purple-200',
                    'Recipe Refund': 'text-emerald-700 bg-emerald-50 border-emerald-200',
                    'Order Cancellation': 'text-emerald-700 bg-emerald-50 border-emerald-200',
                    'Stock Restoration': 'text-emerald-700 bg-emerald-50 border-emerald-200',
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
