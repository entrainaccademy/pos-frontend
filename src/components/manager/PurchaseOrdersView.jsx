import React, { useState, useMemo, useCallback } from 'react';
import { createPurchase, updatePurchase, deletePurchase } from '../../services/api';

/**
 * Normalizes purchase order status to one of: Draft, Pending, Received, Cancelled
 */
function getPOStatus(po) {
  if (po.status && ['Draft', 'Pending', 'Received', 'Cancelled'].includes(po.status)) {
    return po.status;
  }
  const pay = String(po.paymentStatus || '').toUpperCase();
  if (pay === 'PENDING' || pay === 'PARTIAL') return 'Pending';
  return 'Received';
}

function formatDate(dateInput) {
  if (!dateInput) return '—';
  try {
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return '—';
  }
}

export default function PurchaseOrdersView({
  token,
  purchases = [],
  suppliersList = [],
  inventoryList = [],
  onRefresh,
  showToast,
  shopName = 'NexPOS',
}) {
  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingPo, setEditingPo] = useState(null);
  const [viewingPo, setViewingPo] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionMenuPoId, setActionMenuPoId] = useState(null);

  // Filters and search states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Form state
  const initialFormState = {
    invoiceNumber: '',
    supplierName: '',
    supplierContact: '',
    purchaseDate: new Date().toISOString().split('T')[0],
    expectedDelivery: '',
    status: 'Pending',
    paymentStatus: 'PAID',
    taxRate: 5,
    discount: 0,
    notes: '',
    items: [
      {
        itemName: '',
        category: 'Raw Materials',
        quantity: 1,
        unit: 'KG',
        unitCost: 0,
      },
    ],
  };

  const [formData, setFormData] = useState(initialFormState);

  // Open Create Modal
  const handleOpenCreate = () => {
    setFormData({
      ...initialFormState,
      invoiceNumber: `PO-${Date.now().toString().slice(-6)}`,
      purchaseDate: new Date().toISOString().split('T')[0],
    });
    setShowCreateModal(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (po) => {
    setActionMenuPoId(null);
    const pDate = po.purchaseDate || po.createdAt;
    setEditingPo(po);
    setFormData({
      invoiceNumber: po.invoiceNumber || '',
      supplierName: po.supplierName || '',
      supplierContact: po.supplierContact || '',
      purchaseDate: pDate ? new Date(pDate).toISOString().split('T')[0] : '',
      expectedDelivery: po.expectedDelivery ? new Date(po.expectedDelivery).toISOString().split('T')[0] : '',
      status: getPOStatus(po),
      paymentStatus: po.paymentStatus || 'PAID',
      taxRate: po.taxRate !== undefined ? Number(po.taxRate) : 5,
      discount: po.discount || 0,
      notes: po.notes || '',
      items: (po.items && po.items.length > 0)
        ? po.items.map((it) => ({
            itemName: it.itemName || '',
            category: it.category || 'Raw Materials',
            quantity: Number(it.quantity) || 1,
            unit: it.unit || 'KG',
            unitCost: Number(it.unitCost) || 0,
          }))
        : [
            {
              itemName: '',
              category: 'Raw Materials',
              quantity: 1,
              unit: 'KG',
              unitCost: 0,
            },
          ],
    });
  };

  // Supplier selection helper
  const handleSupplierSelect = (name) => {
    const matched = suppliersList.find((s) => s.name === name);
    setFormData((prev) => ({
      ...prev,
      supplierName: name,
      supplierContact: matched?.contact || prev.supplierContact,
    }));
  };

  // Line item handlers
  const handleAddItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          itemName: '',
          category: 'Raw Materials',
          quantity: 1,
          unit: 'KG',
          unitCost: 0,
        },
      ],
    }));
  };

  const handleRemoveItemRow = (index) => {
    if (formData.items.length <= 1) return;
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  const handleItemFieldChange = (index, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.items];
      updated[index] = { ...updated[index], [field]: value };
      return { ...prev, items: updated };
    });
  };

  const handleSelectCatalogItem = (index, prodName) => {
    const prod = inventoryList.find((p) => p.name === prodName);
    if (!prod) return;
    setFormData((prev) => {
      const updated = [...prev.items];
      updated[index] = {
        ...updated[index],
        itemName: prod.name,
        category: prod.category || 'Raw Materials',
        unitCost: prod.costPrice || (prod.price ? Math.round(prod.price * 0.5) : 50),
      };
      return { ...prev, items: updated };
    });
  };

  // Calculations
  const calculatedSubtotal = useMemo(() => {
    return formData.items.reduce((sum, item) => {
      const q = Number(item.quantity) || 0;
      const c = Number(item.unitCost) || 0;
      return sum + q * c;
    }, 0);
  }, [formData.items]);

  const discountAmount = Math.max(0, Math.min(Number(formData.discount) || 0, calculatedSubtotal));
  const taxableAmount = Math.max(0, calculatedSubtotal - discountAmount);
  const taxRate = Number(formData.taxRate) || 0;
  const calculatedTax = (taxableAmount * taxRate) / 100;
  const grandTotal = taxableAmount + calculatedTax;

  // Submit Handler
  const handleSubmitForm = async (targetStatus) => {
    if (!formData.supplierName.trim()) {
      alert('Please enter or select a Supplier.');
      return;
    }
    const hasInvalidItem = formData.items.some((it) => !it.itemName.trim() || Number(it.quantity) <= 0);
    if (hasInvalidItem) {
      alert('Please make sure all items have a description and quantity greater than zero.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        invoiceNumber: formData.invoiceNumber.trim() || `PO-${Date.now().toString().slice(-6)}`,
        supplierName: formData.supplierName.trim(),
        supplierContact: formData.supplierContact.trim(),
        purchaseDate: formData.purchaseDate || new Date().toISOString(),
        expectedDelivery: formData.expectedDelivery || null,
        status: targetStatus || formData.status,
        paymentStatus: targetStatus === 'Draft' ? 'PENDING' : formData.paymentStatus,
        subtotal: calculatedSubtotal,
        discount: discountAmount,
        tax: calculatedTax,
        taxRate: taxRate,
        totalAmount: grandTotal,
        notes: formData.notes.trim(),
        items: formData.items.map((it) => ({
          itemName: it.itemName.trim(),
          category: it.category || 'Raw Materials',
          quantity: Number(it.quantity) || 1,
          unit: it.unit || 'KG',
          unitCost: Number(it.unitCost) || 0,
          totalCost: (Number(it.quantity) || 1) * (Number(it.unitCost) || 0),
        })),
      };

      if (editingPo) {
        await updatePurchase(editingPo._id || editingPo.id, payload, token);
        if (showToast) showToast(`Purchase order ${payload.invoiceNumber} updated.`);
        setEditingPo(null);
      } else {
        await createPurchase(payload, token);
        if (showToast) {
          showToast(
            targetStatus === 'Draft'
              ? `Purchase order ${payload.invoiceNumber} saved as draft.`
              : `Purchase order ${payload.invoiceNumber} created successfully.`
          );
        }
        setShowCreateModal(false);
      }

      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.message || 'Failed to save purchase order.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Quick Status Transition (e.g. Mark as Received)
  const handleUpdateStatus = async (po, newStatus) => {
    setActionMenuPoId(null);
    try {
      await updatePurchase(po._id || po.id, { status: newStatus }, token);
      if (showToast) showToast(`PO ${po.invoiceNumber} marked as ${newStatus}.`);
      if (viewingPo && (viewingPo._id === po._id || viewingPo.id === po.id)) {
        setViewingPo({ ...viewingPo, status: newStatus });
      }
      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.message || 'Failed to update status.');
    }
  };

  // Delete Draft PO
  const handleDeletePo = async (po) => {
    setActionMenuPoId(null);
    if (!window.confirm(`Are you sure you want to delete purchase order ${po.invoiceNumber}?`)) {
      return;
    }
    try {
      await deletePurchase(po._id || po.id, token);
      if (showToast) showToast(`Purchase order ${po.invoiceNumber} deleted.`);
      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.message || 'Failed to delete purchase order.');
    }
  };

  // Summary Metrics
  const poStats = useMemo(() => {
    let draftCount = 0;
    let pendingCount = 0;
    let receivedCount = 0;
    let totalSpend = 0;

    purchases.forEach((p) => {
      const st = getPOStatus(p);
      const amt = Number(p.totalAmount) || 0;
      totalSpend += amt;
      if (st === 'Draft') draftCount++;
      else if (st === 'Pending') pendingCount++;
      else if (st === 'Received') receivedCount++;
    });

    return {
      totalCount: purchases.length,
      draftCount,
      pendingCount,
      receivedCount,
      totalSpend,
    };
  }, [purchases]);

  // Filtering Logic
  const filteredPurchases = useMemo(() => {
    return purchases.filter((po) => {
      // 1. Status Filter
      if (statusFilter !== 'ALL') {
        const currentSt = getPOStatus(po);
        if (currentSt.toLowerCase() !== statusFilter.toLowerCase()) return false;
      }

      // 2. Search Filter (PO Number or Supplier)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const poNum = (po.invoiceNumber || '').toLowerCase();
        const sup = (po.supplierName || '').toLowerCase();
        const hasItemMatch = (po.items || []).some((it) => (it.itemName || '').toLowerCase().includes(q));
        if (!poNum.includes(q) && !sup.includes(q) && !hasItemMatch) return false;
      }

      // 3. Date Range Filter
      const poDate = po.purchaseDate || po.createdAt;
      if (startDate && poDate) {
        const d = new Date(poDate).toISOString().split('T')[0];
        if (d < startDate) return false;
      }
      if (endDate && poDate) {
        const d = new Date(poDate).toISOString().split('T')[0];
        if (d > endDate) return false;
      }

      return true;
    });
  }, [purchases, statusFilter, searchQuery, startDate, endDate]);

  // Active filters indicator
  const hasActiveFilters = Boolean(searchQuery.trim() || statusFilter !== 'ALL' || startDate || endDate);

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setStartDate('');
    setEndDate('');
    setCurrentPage(1);
  };

  // Pagination Logic
  const totalPages = Math.ceil(filteredPurchases.length / pageSize) || 1;
  const paginatedPurchases = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredPurchases.slice(start, start + pageSize);
  }, [filteredPurchases, currentPage, pageSize]);

  // Render Status Badge helper
  const renderStatusBadge = (status) => {
    const st = status || 'Pending';
    switch (st) {
      case 'Draft':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
            Draft
          </span>
        );
      case 'Pending':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
            Pending
          </span>
        );
      case 'Received':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            Received
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
            Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
            {st}
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 text-slate-800 antialiased font-sans">
      {/* ----------------------------------------------------------------- */}
      {/* 1. PAGE HEADER                                                    */}
      {/* ----------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Purchase Orders
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage supplier purchases and incoming stock.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleOpenCreate}
            className="cursor-pointer inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white text-xs sm:text-sm font-medium px-4 py-2 rounded-lg shadow-xs transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            <span>Create Purchase Order</span>
          </button>
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* 2. SUMMARY CARDS                                                  */}
      {/* ----------------------------------------------------------------- */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total Purchase Orders */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
            Total Purchase Orders
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              {poStats.totalCount}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              ₹{poStats.totalSpend.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </span>
          </div>
        </div>

        {/* Draft */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
            Draft
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-700 font-mono">
              {poStats.draftCount}
            </span>
            <span className="text-xs text-slate-400">Not submitted</span>
          </div>
        </div>

        {/* Pending */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
            Pending
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-amber-600 font-mono">
              {poStats.pendingCount}
            </span>
            <span className="text-xs text-amber-600/80 font-medium">Awaiting delivery</span>
          </div>
        </div>

        {/* Received */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
            Received
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-emerald-600 font-mono">
              {poStats.receivedCount}
            </span>
            <span className="text-xs text-emerald-600/80 font-medium">Stock fulfilled</span>
          </div>
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* 3. FILTERS AND SEARCH                                             */}
      {/* ----------------------------------------------------------------- */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 sm:p-4 shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by PO number or supplier..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                title="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          {/* Filters Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Status Filter */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-slate-500 font-medium">Status:</label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="text-xs bg-white border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Pending">Pending</option>
                <option value="Received">Received</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            {/* Date Range: From */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-slate-500 font-medium">From:</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="text-xs bg-white border border-slate-300 rounded-md px-2 py-1.5 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 cursor-pointer"
              />
            </div>

            {/* Date Range: To */}
            <div className="flex items-center gap-1.5">
              <label className="text-xs text-slate-500 font-medium">To:</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setCurrentPage(1);
                }}
                className="text-xs bg-white border border-slate-300 rounded-md px-2 py-1.5 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 cursor-pointer"
              />
            </div>

            {/* Clear Filters Button */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="cursor-pointer text-xs text-orange-600 hover:text-orange-700 font-medium px-2 py-1 rounded hover:bg-orange-50 transition-colors"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* 4. PURCHASE ORDERS TABLE                                          */}
      {/* ----------------------------------------------------------------- */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/75 text-slate-600 font-semibold uppercase text-[11px] tracking-wider">
                <th className="py-3 px-4">PO Number</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4">Order Date</th>
                <th className="py-3 px-4">Expected Delivery</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4 text-right">Total Amount</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedPurchases.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <div className="max-w-sm mx-auto space-y-2">
                      <div className="text-sm font-semibold text-slate-700">
                        {hasActiveFilters ? 'No matching purchase orders' : 'No purchase orders yet'}
                      </div>
                      <p className="text-xs text-slate-400">
                        {hasActiveFilters
                          ? 'Try adjusting your search query, status, or date range filters.'
                          : 'Create your first purchase order to manage incoming inventory from suppliers.'}
                      </p>
                      {hasActiveFilters ? (
                        <button
                          type="button"
                          onClick={handleClearFilters}
                          className="mt-2 inline-flex items-center text-xs font-semibold text-orange-600 hover:text-orange-700"
                        >
                          Reset filters
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleOpenCreate}
                          className="mt-2 inline-flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium px-3.5 py-1.5 rounded-md shadow-xs transition-colors cursor-pointer"
                        >
                          + Create Purchase Order
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedPurchases.map((po) => {
                  const currentSt = getPOStatus(po);
                  const itemsCount = Array.isArray(po.items) ? po.items.length : 0;
                  const itemsSummary = (po.items || []).map((it) => it.itemName).filter(Boolean).slice(0, 2).join(', ');
                  const itemsDisplay = itemsCount > 2 ? `${itemsSummary} +${itemsCount - 2} more` : itemsSummary || 'No items';

                  return (
                    <tr
                      key={po._id || po.id || po.invoiceNumber}
                      className="hover:bg-slate-50/75 transition-colors"
                    >
                      {/* PO Number */}
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {po.invoiceNumber}
                      </td>

                      {/* Supplier */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{po.supplierName}</div>
                        {po.supplierContact && (
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                            {po.supplierContact}
                          </div>
                        )}
                      </td>

                      {/* Order Date */}
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {formatDate(po.purchaseDate || po.createdAt)}
                      </td>

                      {/* Expected Delivery */}
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {formatDate(po.expectedDelivery)}
                      </td>

                      {/* Items */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 max-w-xs">
                          <span className="font-semibold text-slate-700 shrink-0">
                            {itemsCount} {itemsCount === 1 ? 'item' : 'items'}
                          </span>
                          {itemsSummary && (
                            <span className="text-slate-400 truncate text-[11px]" title={itemsSummary}>
                              ({itemsDisplay})
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Total Amount */}
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        ₹{(Number(po.totalAmount) || 0).toLocaleString('en-IN', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 text-center">
                        {renderStatusBadge(currentSt)}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right relative">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewingPo(po)}
                            className="cursor-pointer px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded transition-colors shadow-2xs"
                            title="View Purchase Order Details"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(po)}
                            className="cursor-pointer px-2.5 py-1 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded transition-colors shadow-2xs"
                            title="Edit Purchase Order"
                          >
                            Edit
                          </button>

                          {/* More Actions Dropdown Trigger */}
                          <div className="relative inline-block text-left">
                            <button
                              type="button"
                              onClick={() => setActionMenuPoId(actionMenuPoId === (po._id || po.id) ? null : (po._id || po.id))}
                              className="cursor-pointer px-1.5 py-1 text-slate-500 hover:text-slate-700 border border-slate-300 rounded hover:bg-slate-50"
                              title="More Options"
                            >
                              •••
                            </button>

                            {actionMenuPoId === (po._id || po.id) && (
                              <div className="absolute right-0 mt-1 w-44 bg-white rounded-md shadow-lg border border-slate-200 py-1 z-30 text-left">
                                {currentSt !== 'Received' && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateStatus(po, 'Received')}
                                    className="w-full text-left px-3 py-1.5 text-xs text-emerald-700 hover:bg-emerald-50 font-medium cursor-pointer"
                                  >
                                    ✓ Mark as Received
                                  </button>
                                )}
                                {currentSt !== 'Pending' && currentSt !== 'Cancelled' && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateStatus(po, 'Pending')}
                                    className="w-full text-left px-3 py-1.5 text-xs text-amber-700 hover:bg-amber-50 font-medium cursor-pointer"
                                  >
                                    ⏳ Mark as Pending
                                  </button>
                                )}
                                {currentSt !== 'Cancelled' && (
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateStatus(po, 'Cancelled')}
                                    className="w-full text-left px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 font-medium cursor-pointer"
                                  >
                                    ✕ Mark as Cancelled
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionMenuPoId(null);
                                    setViewingPo(po);
                                    setTimeout(() => window.print(), 200);
                                  }}
                                  className="w-full text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 font-medium cursor-pointer border-t border-slate-100"
                                >
                                  Print Order Slip
                                </button>
                                {currentSt === 'Draft' && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeletePo(po)}
                                    className="w-full text-left px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 font-medium cursor-pointer border-t border-slate-100"
                                  >
                                    Delete Draft
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50/50 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-white border border-slate-300 rounded px-2 py-1 text-slate-700 font-medium focus:outline-none"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span>
              Showing {filteredPurchases.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to{' '}
              {Math.min(currentPage * pageSize, filteredPurchases.length)} of {filteredPurchases.length} purchase orders
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="cursor-pointer px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <span className="px-2 text-slate-600 font-medium">
              Page {currentPage} of {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="cursor-pointer px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* ----------------------------------------------------------------- */}
      {/* 5. CREATE / EDIT PURCHASE ORDER MODAL                             */}
      {/* ----------------------------------------------------------------- */}
      {(showCreateModal || editingPo) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-xl w-full max-w-3xl shadow-xl border border-slate-200 overflow-hidden my-6">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {editingPo ? `Edit Purchase Order (${editingPo.invoiceNumber})` : 'Create Purchase Order'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingPo
                    ? 'Update supplier information, delivery dates, or line item details.'
                    : 'Fill in supplier and line item details to generate a purchase order.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCreateModal(false);
                  setEditingPo(null);
                }}
                className="cursor-pointer text-slate-400 hover:text-slate-600 p-1 rounded-md text-base font-bold"
              >
                ✕
              </button>
            </div>

            {/* Modal Form Body */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmitForm(formData.status);
              }}
              className="p-6 space-y-5 text-xs max-h-[75vh] overflow-y-auto"
            >
              {/* Order Primary Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    PO Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.invoiceNumber}
                    onChange={(e) => setFormData({ ...formData, invoiceNumber: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 font-mono font-semibold text-slate-900 focus:bg-white focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Order Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.purchaseDate}
                    onChange={(e) => setFormData({ ...formData, purchaseDate: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-md px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Expected Delivery Date
                  </label>
                  <input
                    type="date"
                    value={formData.expectedDelivery}
                    onChange={(e) => setFormData({ ...formData, expectedDelivery: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-md px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                </div>
              </div>

              {/* Supplier Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Supplier <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    list="po-suppliers-datalist"
                    placeholder="Select or enter supplier name..."
                    value={formData.supplierName}
                    onChange={(e) => handleSupplierSelect(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-md px-3 py-1.5 text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                  <datalist id="po-suppliers-datalist">
                    {suppliersList.map((s) => (
                      <option key={s.id || s._id} value={s.name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Supplier Contact / Phone
                  </label>
                  <input
                    type="text"
                    placeholder="+91 98765 43210"
                    value={formData.supplierContact}
                    onChange={(e) => setFormData({ ...formData, supplierContact: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-md px-3 py-1.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                </div>
              </div>

              {/* Items Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                    Line Items ({formData.items.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="cursor-pointer text-xs font-semibold text-orange-600 hover:text-orange-700 flex items-center gap-1"
                  >
                    <span>+ Add Line Item</span>
                  </button>
                </div>

                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Item / Description</th>
                        <th className="py-2.5 px-2 w-20 text-center">Quantity</th>
                        <th className="py-2.5 px-2 w-24">Unit</th>
                        <th className="py-2.5 px-2 w-28 text-right">Purchase Price (₹)</th>
                        <th className="py-2.5 px-3 w-28 text-right">Total (₹)</th>
                        <th className="py-2.5 px-2 w-10 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {formData.items.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          {/* Item Description */}
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              required
                              placeholder="Item description..."
                              value={row.itemName}
                              onChange={(e) => handleItemFieldChange(idx, 'itemName', e.target.value)}
                              className="w-full bg-transparent font-medium text-slate-900 outline-none placeholder:text-slate-400"
                            />
                            {inventoryList.length > 0 && (
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                Pick from catalog:{' '}
                                <select
                                  onChange={(e) => {
                                    if (e.target.value) handleSelectCatalogItem(idx, e.target.value);
                                  }}
                                  className="text-[11px] bg-transparent text-orange-600 font-medium underline outline-none cursor-pointer"
                                >
                                  <option value="">Select item...</option>
                                  {inventoryList.map((p) => (
                                    <option key={p.id || p._id} value={p.name}>
                                      {p.name}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </td>

                          {/* Quantity */}
                          <td className="py-2 px-2">
                            <input
                              type="number"
                              min="1"
                              required
                              value={row.quantity}
                              onChange={(e) => handleItemFieldChange(idx, 'quantity', e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-center font-semibold text-slate-900 focus:bg-white focus:outline-none"
                            />
                          </td>

                          {/* Unit */}
                          <td className="py-2 px-2">
                            <select
                              value={row.unit}
                              onChange={(e) => handleItemFieldChange(idx, 'unit', e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 rounded px-1.5 py-1 text-slate-700 font-medium text-xs focus:bg-white focus:outline-none cursor-pointer"
                            >
                              <option value="KG">KG</option>
                              <option value="LTR">LTR</option>
                              <option value="PCS">PCS</option>
                              <option value="NOS">NOS</option>
                              <option value="PACK">PACK</option>
                              <option value="BOX">BOX</option>
                              <option value="GM">GM</option>
                            </select>
                          </td>

                          {/* Purchase Price */}
                          <td className="py-2 px-2 text-right">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              required
                              value={row.unitCost}
                              onChange={(e) => handleItemFieldChange(idx, 'unitCost', e.target.value)}
                              className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-right font-mono font-medium text-slate-900 focus:bg-white focus:outline-none"
                            />
                          </td>

                          {/* Line Total */}
                          <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">
                            ₹{((Number(row.quantity) || 0) * (Number(row.unitCost) || 0)).toFixed(2)}
                          </td>

                          {/* Remove Row */}
                          <td className="py-2 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveItemRow(idx)}
                              disabled={formData.items.length <= 1}
                              className="cursor-pointer text-slate-400 hover:text-rose-500 disabled:opacity-20 font-bold p-1"
                              title="Remove item"
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Financial Breakdown & Notes */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Notes &amp; Instructions
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Enter delivery instructions, terms, or remarks..."
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-md p-2.5 text-slate-800 text-xs focus:bg-white focus:outline-none focus:ring-1 focus:ring-orange-500"
                  />
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2 text-xs">
                  {/* Subtotal */}
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span className="font-mono font-semibold">₹{calculatedSubtotal.toFixed(2)}</span>
                  </div>

                  {/* Discount */}
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Discount:</span>
                    <div className="flex items-center gap-1">
                      <span>- ₹</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={formData.discount}
                        onChange={(e) => setFormData({ ...formData, discount: e.target.value })}
                        className="w-20 bg-white border border-slate-300 rounded px-1.5 py-0.5 text-right font-mono text-xs focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Tax */}
                  <div className="flex items-center justify-between text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <span>Tax (GST):</span>
                      <select
                        value={formData.taxRate}
                        onChange={(e) => setFormData({ ...formData, taxRate: e.target.value })}
                        className="bg-white border border-slate-300 rounded px-1.5 py-0.5 text-[11px] font-medium"
                      >
                        <option value={0}>0%</option>
                        <option value={5}>5%</option>
                        <option value={12}>12%</option>
                        <option value={18}>18%</option>
                      </select>
                    </div>
                    <span className="font-mono font-semibold">+ ₹{calculatedTax.toFixed(2)}</span>
                  </div>

                  {/* Grand Total */}
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-slate-900">
                    <span className="font-bold uppercase tracking-wider text-xs">Grand Total:</span>
                    <span className="text-base font-bold font-mono text-slate-900">
                      ₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    setEditingPo(null);
                  }}
                  disabled={isSubmitting}
                  className="cursor-pointer w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-md bg-white text-slate-700 font-medium text-xs hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>

                {!editingPo && (
                  <button
                    type="button"
                    onClick={() => handleSubmitForm('Draft')}
                    disabled={isSubmitting}
                    className="cursor-pointer w-full sm:w-auto px-4 py-2 border border-slate-300 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium text-xs transition-colors"
                  >
                    Save as Draft
                  </button>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="cursor-pointer w-full sm:w-auto px-5 py-2 rounded-md bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white font-medium text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <span>Processing...</span>
                  ) : editingPo ? (
                    <span>Save Changes</span>
                  ) : (
                    <span>Create Purchase Order</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------------------- */}
      {/* 6. VIEW PURCHASE ORDER SLIP MODAL                                 */}
      {/* ----------------------------------------------------------------- */}
      {viewingPo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-xl w-full max-w-xl shadow-xl border border-slate-200 p-6 space-y-5 my-6">
            {/* Slip Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3.5">
              <div>
                <span className="text-[11px] font-semibold uppercase text-slate-400 tracking-wider">
                  Purchase Order
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <h2 className="text-lg font-bold font-mono text-slate-900">
                    {viewingPo.invoiceNumber}
                  </h2>
                  {renderStatusBadge(getPOStatus(viewingPo))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingPo(null)}
                className="cursor-pointer text-slate-400 hover:text-slate-600 p-1 font-bold text-base"
              >
                ✕
              </button>
            </div>

            {/* Slip Meta Info */}
            <div className="grid grid-cols-2 gap-4 p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
              <div>
                <span className="text-slate-400 block text-[11px] uppercase font-semibold">
                  Supplier
                </span>
                <span className="font-bold text-slate-900 text-sm block mt-0.5">
                  {viewingPo.supplierName}
                </span>
                {viewingPo.supplierContact && (
                  <span className="text-slate-500 font-mono text-[11px]">
                    {viewingPo.supplierContact}
                  </span>
                )}
              </div>
              <div>
                <span className="text-slate-400 block text-[11px] uppercase font-semibold">
                  Dates
                </span>
                <div className="mt-0.5 space-y-0.5 text-slate-700">
                  <div>Ordered: {formatDate(viewingPo.purchaseDate || viewingPo.createdAt)}</div>
                  {viewingPo.expectedDelivery && (
                    <div className="text-slate-500">
                      Expected: {formatDate(viewingPo.expectedDelivery)}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Items Table */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 text-[11px]">
                  <tr>
                    <th className="py-2 px-3">Item Description</th>
                    <th className="py-2 px-2 text-center w-20">Qty</th>
                    <th className="py-2 px-2 text-right w-24">Unit Cost</th>
                    <th className="py-2 px-3 text-right w-24">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(viewingPo.items || []).map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2 px-3 font-medium text-slate-900">{it.itemName}</td>
                      <td className="py-2 px-2 text-center text-slate-600 font-mono">
                        {it.quantity} {it.unit || 'units'}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-600 font-mono">
                        ₹{(Number(it.unitCost) || 0).toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">
                        ₹{(Number(it.totalCost) || Number(it.quantity) * Number(it.unitCost)).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Slip Financial Totals */}
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5 text-xs">
              {viewingPo.subtotal !== undefined && viewingPo.subtotal > 0 && (
                <div className="flex items-center justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span className="font-mono">₹{Number(viewingPo.subtotal).toFixed(2)}</span>
                </div>
              )}
              {viewingPo.discount !== undefined && viewingPo.discount > 0 && (
                <div className="flex items-center justify-between text-slate-600">
                  <span>Discount:</span>
                  <span className="font-mono text-emerald-600">- ₹{Number(viewingPo.discount).toFixed(2)}</span>
                </div>
              )}
              {viewingPo.tax !== undefined && viewingPo.tax > 0 && (
                <div className="flex items-center justify-between text-slate-600">
                  <span>Tax:</span>
                  <span className="font-mono">+ ₹{Number(viewingPo.tax).toFixed(2)}</span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-slate-900 font-bold">
                <span className="uppercase text-[11px] tracking-wider">Grand Total:</span>
                <span className="text-base font-mono">
                  ₹{(Number(viewingPo.totalAmount) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Notes */}
            {viewingPo.notes && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                <span className="text-slate-400 font-semibold uppercase text-[10px] block">Notes:</span>
                <p className="text-slate-700 mt-0.5">{viewingPo.notes}</p>
              </div>
            )}

            {/* Slip Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => window.print()}
                className="cursor-pointer px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs flex items-center gap-1.5 transition-colors"
              >
                <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                <span>Print Order Slip</span>
              </button>

              <div className="flex items-center gap-2">
                {getPOStatus(viewingPo) !== 'Received' && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(viewingPo, 'Received')}
                    className="cursor-pointer px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs transition-colors"
                  >
                    ✓ Mark as Received
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewingPo(null)}
                  className="cursor-pointer px-3.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
