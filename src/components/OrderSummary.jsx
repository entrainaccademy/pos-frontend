import React, { useState, useEffect } from 'react';
import { getProductImageUrl, STANDARD_PLACEHOLDER_IMAGE } from '../utils/productImages';

export default function OrderSummary({
  cartItems = [],
  onUpdateQuantity,
  onRemoveItem,
  onOpenEditItem,
  onClearCart,
  serviceType = 'Takeaway',
  setServiceType,
  tableNumber = '',
  setTableNumber,
  tables = [],
  addingToOrder = null,
  onCancelAddItems,
  onAddItemsToExistingOrder,
  onConfirmOrder,
  isSubmittingOrder = false,
  orderError = null,
  onClearError,
  onBackToMenu,
  onProceedToTableSelect,
  onOpenTables,
  settings = {},
  waiterMode = false,
  selectedTable = null,
  onClearSelectedTable = null,
  showExistingOrderItems = false,
  resetNotesSignal = 0,
  savedKotOrder = null,
  savedKotRecord = null,
  onShareKotWhatsApp = null,
  onCopyKotDetails = null,
  onPrintSavedKot = null,
  onNativeShareKot = null,
  supportsNativeShare = false,
  kotCopiedFeedback = false,
}) {
  const isTableOrderingEnabled = Boolean(settings?.enableTableBasedOrdering);
  const [discountType, setDiscountType] = useState('percent');
  const [discountValue, setDiscountValue] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [cashTendered, setCashTendered] = useState('');
  const [kitchenNotes, setKitchenNotes] = useState('');
  const [isPaymentStep, setIsPaymentStep] = useState(false);
  const [showExistingItemsList, setShowExistingItemsList] = useState(true);

  // Ensure Dine In / Waiter Mode never stays stuck in Takeaway payment step
  useEffect(() => {
    if (waiterMode || serviceType === 'Dine in' || addingToOrder) {
      setIsPaymentStep(false);
    }
    if (waiterMode) {
      setDiscountType('percent');
      setDiscountValue(0);
    }
  }, [waiterMode, serviceType, addingToOrder]);

  useEffect(() => {
    if (resetNotesSignal > 0) {
      setKitchenNotes('');
    }
  }, [resetNotesSignal]);

  const effectiveServiceType = waiterMode ? 'Dine in' : serviceType;
  const effectiveTableNumber = waiterMode ? (selectedTable?.name || selectedTable?.number || '') : tableNumber;

  // Sync selected table with live active tables from MongoDB
  useEffect(() => {
    if (!waiterMode && effectiveServiceType === 'Dine in' && setTableNumber && Array.isArray(tables) && tables.length > 0) {
      const hasMatch = tables.some((t) => t.name === tableNumber);
      if (!hasMatch) {
        const preferred = tables.find((t) => t.status === 'Available')?.name || tables[0].name;
        setTableNumber(preferred);
      }
    }
  }, [waiterMode, effectiveServiceType, tables, tableNumber, setTableNumber]);

  // Calculations
  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  let discountAmount = 0;
  if (discountType === 'percent') {
    discountAmount = (subtotal * (Number(discountValue) || 0)) / 100;
  } else {
    discountAmount = Number(discountValue) || 0;
  }
  discountAmount = Math.min(discountAmount, subtotal);

  const taxableAmount = Math.max(0, subtotal - discountAmount);

  // Dynamic GST calculation from store settings
  const gstEnabled = settings.gstEnabled !== false;
  const gstRate = Number(settings.gstRate ?? 5);
  const taxPricingType = settings.taxPricingType || 'exclusive';

  let taxAmount = 0;
  let grandTotal = taxableAmount;

  if (gstEnabled && gstRate > 0) {
    if (taxPricingType === 'inclusive') {
      const baseAmount = taxableAmount / (1 + gstRate / 100);
      taxAmount = Math.round((taxableAmount - baseAmount) * 100) / 100;
      grandTotal = Math.round(taxableAmount);
    } else {
      taxAmount = Math.round(taxableAmount * (gstRate / 100) * 100) / 100;
      grandTotal = Math.round(taxableAmount + taxAmount);
    }
  }

  // Cash change calculation
  const tenderedNum = Number(cashTendered) || 0;
  const changeDue = tenderedNum >= grandTotal ? tenderedNum - grandTotal : 0;
  const isCashInsufficient =
    paymentMethod === 'Cash' &&
    cartItems.length > 0 &&
    tenderedNum > 0 &&
    tenderedNum < grandTotal;

  const handleApplyPresetDiscount = (percent) => {
    setDiscountType('percent');
    setDiscountValue(percent);
    if (onClearError) onClearError();
  };

  const buildOrderDraftPayload = () => {
    const idempotencyKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `ord_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    const matchedTable =
      waiterMode && selectedTable
        ? selectedTable
        : effectiveServiceType === 'Dine in' && Array.isArray(tables)
        ? tables.find((t) => t.name === effectiveTableNumber)
        : null;

    return {
      idempotencyKey,
      serviceType: effectiveServiceType,
      tableId: matchedTable ? matchedTable._id || matchedTable.id : undefined,
      tableNumber: effectiveServiceType === 'Dine in' ? (effectiveTableNumber || null) : null,
      items: cartItems.map((item) => ({
        product: !item.isRecipe && !item.recipeId ? (item.product || item._id || item.id) : undefined,
        recipeId: item.recipeId || undefined,
        itemType: item.isRecipe || item.recipeId ? 'recipe' : 'product',
        name: item.name,
        variantId: item.variantId || '',
        variantName: item.variantName || '',
        variantSku: item.variantSku || '',
        variant: item.variant || item.variantName || '',
        category: item.category,
        price: item.price,
        quantity: item.quantity,
        total: item.price * item.quantity,
        notes: item.notes || '',
      })),
      subtotal,
      discount: discountAmount,
      discountPercent: discountType === 'percent' ? Number(discountValue) : 0,
      tax: taxAmount,
      taxRate: gstEnabled ? gstRate : 0,
      taxPricingType,
      gstEnabled,
      total: grandTotal,
      paymentMethod: waiterMode ? 'Pending' : paymentMethod,
      ...(waiterMode ? { paymentStatus: 'PENDING', orderStatus: 'CONFIRMED' } : {}),
      cashTendered: !waiterMode && paymentMethod === 'Cash' ? tenderedNum : null,
      changeDue: !waiterMode && paymentMethod === 'Cash' ? changeDue : null,
      kitchenNotes: kitchenNotes.trim(),
      settings,
    };
  };

  const handleCheckout = () => {
    if (cartItems.length === 0 || isSubmittingOrder) return;
    if (onClearError) onClearError();
    onConfirmOrder(buildOrderDraftPayload());
  };

  const handleProceedToTables = () => {
    if (cartItems.length === 0 || isSubmittingOrder) return;
    if (onClearError) onClearError();
    if (onProceedToTableSelect) {
      onProceedToTableSelect(buildOrderDraftPayload());
    }
  };

  const totalItemCount = cartItems.reduce((acc, i) => acc + (i.quantity || 1), 0);
  const waiterTableStatusRaw = String(selectedTable?.rawStatus || selectedTable?.status || '').toLowerCase();
  const isWaiterTableBilled =
    waiterMode && (waiterTableStatusRaw === 'reserved' || waiterTableStatusRaw === 'ready_to_bill' || waiterTableStatusRaw === 'billed');

  return (
    <aside className="bg-white rounded-t-2xl lg:rounded-none p-3 sm:p-3.5 border border-slate-200 lg:border-y-0 lg:border-r-0 flex flex-col justify-between h-full min-h-0 max-h-[90dvh] lg:max-h-none select-none overflow-hidden">
      {/* Top Section: Header & Dining Mode Controls */}
      <div className="shrink-0">
        {waiterMode && (
          <div className="lg:hidden flex justify-center pb-2" aria-hidden="true">
            <span className="h-1 w-10 rounded-full bg-slate-300" />
          </div>
        )}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight truncate">
                {waiterMode ? 'Current Order' : 'Current Order'}
              </h2>
              {totalItemCount > 0 && (
                <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[11px] font-bold text-orange-700 shrink-0">
                  {totalItemCount}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!waiterMode && onOpenTables && !addingToOrder && (
              <button
                type="button"
                onClick={onOpenTables}
                className="h-9 px-3 rounded-md border border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100 text-xs font-semibold cursor-pointer transition-colors"
                title="View Dining Tables, Occupied Orders & Settlement"
              >
                Tables
              </button>
            )}
            {waiterMode && selectedTable && onClearSelectedTable && (
              <button
                type="button"
                onClick={onClearSelectedTable}
                disabled={isSubmittingOrder}
                className="min-h-[44px] lg:min-h-0 h-11 lg:h-8 px-2.5 rounded-md border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 text-[11px] font-semibold cursor-pointer transition-colors"
                title="Deselect table"
              >
                Switch Table
              </button>
            )}
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                disabled={isSubmittingOrder}
                className="min-h-[44px] lg:min-h-0 h-11 lg:h-9 px-2.5 lg:px-3 text-xs font-semibold text-slate-500 hover:text-red-600 active:bg-red-100 transition-colors cursor-pointer rounded-md hover:bg-red-50"
                title="Clear order"
              >
                Clear
              </button>
            )}
            {onBackToMenu && (
              <button
                type="button"
                onClick={onBackToMenu}
                className="lg:hidden cursor-pointer flex h-11 w-11 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:bg-slate-200 text-base font-bold"
                title="Close Order Drawer"
                aria-label="Close Order Drawer"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Waiter Mode Table Header OR Cashier Dine-In/Takeaway Bar */}
        {waiterMode ? (
          !selectedTable ? (
            <div className="mt-2 rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Select a table above to create or update a kitchen order ticket.
            </div>
          ) : isWaiterTableBilled ? (
            <div className="mt-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-xs">
              <div className="font-bold text-blue-900">
                {selectedTable.name || selectedTable.number}
                {Number(selectedTable.capacity || 0) > 0 ? ` (${selectedTable.capacity} seats)` : ''} &bull; Billed
              </div>
              <div className="text-[11px] text-blue-700 mt-0.5">
                Bill requested / settlement handled at Cashier counter.
              </div>
            </div>
          ) : addingToOrder ? (
            <div className="mt-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-amber-900 truncate">
                    {selectedTable.name || selectedTable.number}
                    {Number(selectedTable.capacity || 0) > 0 ? ` (${selectedTable.capacity} seats)` : ''} &bull; Occupied
                  </div>
                  <div className="text-[11px] font-mono text-amber-700">
                    Active Order: {addingToOrder.order?.orderNumber} &bull; ₹{Number(addingToOrder.order?.total || 0).toFixed(0)}
                  </div>
                </div>
                {showExistingOrderItems && Array.isArray(addingToOrder.order?.items) && addingToOrder.order.items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowExistingItemsList((v) => !v)}
                    className="cursor-pointer rounded border border-amber-300 bg-white px-2 py-1 text-[10px] font-semibold text-amber-800 hover:bg-amber-100 shrink-0"
                  >
                    {showExistingItemsList ? 'Hide Existing' : `Existing (${addingToOrder.order.items.length})`}
                  </button>
                )}
              </div>
              {showExistingOrderItems && showExistingItemsList && Array.isArray(addingToOrder.order?.items) && addingToOrder.order.items.length > 0 && (
                <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] max-h-28 overflow-y-auto space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <span>Already Sent to Kitchen</span>
                    <span className="text-amber-700">{addingToOrder.order.orderStatus || 'CONFIRMED'}</span>
                  </div>
                  {addingToOrder.order.items.map((ex, idx) => (
                    <div key={`${ex.name}_${idx}`} className="flex items-center justify-between text-slate-700">
                      <span className="truncate pr-2">
                        {ex.quantity}× {ex.name}
                      </span>
                      <span className="font-semibold tabular-nums shrink-0">₹{Number(ex.total ?? ex.price * ex.quantity).toFixed(0)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs">
              <div>
                <div className="font-bold text-emerald-900">
                  {selectedTable.name || selectedTable.number}
                  {Number(selectedTable.capacity || 0) > 0 ? ` (${selectedTable.capacity} seats)` : ''} &bull; Available
                </div>
                <div className="text-[11px] text-emerald-700">
                  Dine In Order &bull; Sends ticket directly to Kitchen (KOT)
                </div>
              </div>
              <span className="rounded bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                KOT Only
              </span>
            </div>
          )
        ) : addingToOrder ? (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs">
            <div className="min-w-0">
              <div className="font-bold text-amber-900 truncate">
                Adding Items &bull; {addingToOrder.table?.name || addingToOrder.order?.tableNumber}
              </div>
              <div className="text-[11px] font-mono text-amber-700">
                Existing Order: {addingToOrder.order?.orderNumber}
              </div>
            </div>
            {onCancelAddItems && (
              <button
                type="button"
                onClick={onCancelAddItems}
                className="cursor-pointer rounded border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 shrink-0"
              >
                Cancel
              </button>
            )}
          </div>
        ) : (
          <div className="mt-2 flex items-center justify-between gap-2 bg-slate-50 p-1 rounded-md border border-slate-200">
            <div className="flex items-center gap-1 flex-1">
              <button
                type="button"
                onClick={() => {
                  if (onClearError) onClearError();
                  setIsPaymentStep(false);
                  if (setServiceType) setServiceType('Dine in');
                }}
                className={`flex-1 cursor-pointer h-9 px-3.5 rounded text-xs sm:text-sm font-medium transition-colors ${
                  serviceType === 'Dine in'
                    ? 'bg-white text-orange-600 shadow-xs font-bold border border-orange-200'
                    : 'text-slate-600 hover:text-slate-900 active:bg-slate-200'
                }`}
              >
                Dine In
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onClearError) onClearError();
                  if (setServiceType) setServiceType('Takeaway');
                }}
                className={`flex-1 cursor-pointer h-9 px-3.5 rounded text-xs sm:text-sm font-medium transition-colors ${
                  serviceType === 'Takeaway'
                    ? 'bg-white text-orange-600 shadow-xs font-bold border border-orange-200'
                    : 'text-slate-600 hover:text-slate-900 active:bg-slate-200'
                }`}
              >
                Takeaway
              </button>
            </div>

            {serviceType === 'Dine in' && (
              <span className="hidden sm:inline-block pr-2 text-[11px] font-medium text-orange-700">
                KOT First
              </span>
            )}
          </div>
        )}
      </div>

      {/* Item List or Payment Flow */}
      <div className="flex-1 overflow-y-auto py-2 space-y-2 my-1.5 min-h-0 scrollbar-none max-h-[360px] lg:max-h-none">
        {isPaymentStep ? (
          /* Payment Mode Screen */
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Choose Payment Method
              </span>
              <button
                type="button"
                onClick={() => setIsPaymentStep(false)}
                className="h-9 px-2.5 rounded text-xs font-semibold text-orange-600 hover:bg-orange-50 cursor-pointer"
              >
                ← Back to Items
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  id: 'UPI',
                  label: 'UPI QR',
                  icon: (
                    <svg className="w-5 h-5 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                    </svg>
                  ),
                },
                {
                  id: 'Cash',
                  label: 'Cash',
                  icon: (
                    <svg className="w-5 h-5 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  ),
                },
                {
                  id: 'Card',
                  label: 'Card POS',
                  icon: (
                    <svg className="w-5 h-5 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                  ),
                },
              ].map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id)}
                  className={`cursor-pointer flex flex-col items-center justify-center min-h-[64px] rounded-md border p-3 text-xs sm:text-sm font-medium transition-colors ${
                    paymentMethod === pm.id
                      ? 'border-orange-500 bg-orange-50/50 text-orange-600 ring-1 ring-orange-500'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100'
                  }`}
                >
                  {pm.icon}
                  <span>{pm.label}</span>
                </button>
              ))}
            </div>

            {/* UPI QR Details */}
            {paymentMethod === 'UPI' && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-800">Counter QR Ready</p>
                  <p className="text-[11px] text-slate-500">Scan via GPay, PhonePe, Paytm</p>
                </div>
                <code className="rounded bg-white border border-slate-200 px-2 py-1 font-bold text-orange-600">
                  nexpos@upi
                </code>
              </div>
            )}

            {/* Card POS Details */}
            {paymentMethod === 'Card' && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-xs flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-800">EDC Terminal Ready</p>
                  <p className="text-[11px] text-slate-500">Tap, chip or swipe</p>
                </div>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  Connected
                </span>
              </div>
            )}

            {/* Cash Details: Tendered & Change */}
            {paymentMethod === 'Cash' && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 space-y-2 text-xs">
                <div className="flex items-center justify-between font-semibold text-slate-700">
                  <label htmlFor="tender-input">Cash Tendered:</label>
                  <div className="flex items-center rounded border border-slate-300 bg-white px-2 py-1">
                    <span className="text-slate-400 mr-1">₹</span>
                    <input
                      id="tender-input"
                      type="number"
                      min="0"
                      placeholder={String(grandTotal)}
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      className="w-20 text-right font-bold text-slate-900 outline-none bg-transparent"
                    />
                  </div>
                </div>

                {/* Fast Cash Presets */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCashTendered(String(grandTotal))}
                    className="cursor-pointer h-10 rounded border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 active:bg-slate-200"
                  >
                    Exact (₹{grandTotal})
                  </button>
                  {[200, 500, 1000].map(
                    (amt) =>
                      grandTotal <= amt && (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setCashTendered(String(amt))}
                          className="cursor-pointer h-10 rounded border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 active:bg-slate-200"
                        >
                          ₹{amt}
                        </button>
                      )
                  )}
                </div>

                {tenderedNum > 0 && (
                  <div className="flex items-center justify-between border-t border-slate-200 pt-2 font-bold">
                    <span>Change Due:</span>
                    <span className={isCashInsufficient ? 'text-red-600' : 'text-emerald-600 text-sm font-bold'}>
                      {isCashInsufficient ? `Short by ₹${grandTotal - tenderedNum}` : `₹${changeDue}`}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : cartItems.length === 0 ? (
          <div className="flex h-full min-h-[140px] flex-col items-center justify-center text-center text-slate-400">
            <svg className="w-9 h-9 text-slate-300 mb-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            <p className="text-xs font-semibold text-slate-600">
              {waiterMode && !selectedTable ? 'Select a table first' : 'No items in order'}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5 max-w-[230px]">
              {waiterMode && !selectedTable
                ? 'Choose an Available or Occupied table above before adding food items'
                : 'Select products from catalog to add'}
            </p>
          </div>
        ) : (
          cartItems.map((item) => {
            const pId = item.id || item._id;
            const itemPhoto = getProductImageUrl(item);

            return (
              <div
                key={pId}
                className="flex items-center justify-between gap-2.5 group/row py-0.5"
              >
                {/* Product Thumbnail */}
                <div className="w-10 h-10 rounded overflow-hidden shrink-0 bg-slate-100 border border-slate-200">
                  <img
                    src={itemPhoto}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      if (e.currentTarget.src !== STANDARD_PLACEHOLDER_IMAGE) {
                        e.currentTarget.src = STANDARD_PLACEHOLDER_IMAGE;
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Details */}
                <div
                  className={`min-w-0 flex-1 ${onOpenEditItem ? 'cursor-pointer' : ''}`}
                  onClick={() => onOpenEditItem && onOpenEditItem(item)}
                  title="Click to edit notes / price"
                >
                  <h4 className="text-xs font-semibold text-slate-900 truncate hover:text-orange-600 transition-colors">
                    {item.name}
                  </h4>
                  <div className="text-[11px] font-medium text-slate-500">
                    ₹{item.price}
                    {item.quantity > 1 && (
                      <span className="ml-1.5 font-semibold text-slate-700">
                        = ₹{(item.price * item.quantity).toFixed(0)}
                      </span>
                    )}
                  </div>
                  {item.notes && (
                    <span className="inline-block mt-0.5 max-w-full truncate rounded bg-amber-50 px-1.5 py-0.2 text-[10px] font-medium text-amber-800 border border-amber-200">
                      Notes: {item.notes}
                    </span>
                  )}
                </div>

                {/* Quantity Stepper */}
                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateQuantity(pId, item.quantity - 1)}
                    disabled={isSubmittingOrder}
                    className="w-11 h-11 lg:w-9 lg:h-9 rounded-md bg-orange-500 text-white flex items-center justify-center font-bold text-base hover:bg-orange-600 active:bg-orange-700 transition-colors cursor-pointer"
                    title="Decrease"
                    aria-label={`Decrease quantity of ${item.name}`}
                  >
                    −
                  </button>
                  <span className="text-sm font-bold text-slate-900 min-w-[22px] text-center tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQuantity(pId, item.quantity + 1)}
                    disabled={isSubmittingOrder}
                    className="w-11 h-11 lg:w-9 lg:h-9 rounded-md bg-orange-500 text-white flex items-center justify-center font-bold text-base hover:bg-orange-600 active:bg-orange-700 transition-colors cursor-pointer"
                    title="Increase"
                    aria-label={`Increase quantity of ${item.name}`}
                  >
                    +
                  </button>
                </div>

                {/* Remove button */}
                <button
                  type="button"
                  onClick={() => onRemoveItem(pId)}
                  disabled={isSubmittingOrder}
                  className="w-11 h-11 lg:w-8 lg:h-8 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 active:bg-red-100 flex items-center justify-center transition-colors cursor-pointer text-sm shrink-0"
                  title="Remove item"
                  aria-label={`Remove ${item.name}`}
                >
                  ✕
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Section: Totals & Continue to Payment Button */}
      <div className="pt-2.5 border-t border-slate-100 space-y-2 shrink-0">
        {/* Kitchen Notes */}
        {!isPaymentStep && (
          <div className="relative">
            <input
              type="text"
              placeholder="Special kitchen notes..."
              value={kitchenNotes}
              onChange={(e) => setKitchenNotes(e.target.value)}
              disabled={isSubmittingOrder}
              className="w-full min-h-[44px] lg:min-h-0 rounded bg-slate-50 border border-slate-200 px-2.5 py-2 lg:py-1.5 text-base sm:text-xs font-medium text-slate-800 outline-none placeholder:text-slate-400 focus:bg-white focus:border-orange-500"
            />
          </div>
        )}

        {/* Pricing Breakdown */}
        <div className="space-y-1 text-xs text-slate-500">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-semibold text-slate-800 tabular-nums">₹{subtotal.toFixed(2)}</span>
          </div>

          <div className="flex justify-between items-center">
            <span>Discount sales</span>
            {waiterMode ? (
              <span className="font-semibold text-slate-600 tabular-nums">
                ₹{discountAmount.toFixed(2)}
              </span>
            ) : (
              <div className="flex items-center gap-1.5">
                {discountAmount > 0 && (
                  <span className="font-semibold text-emerald-600 tabular-nums">
                    -₹{discountAmount.toFixed(2)}
                  </span>
                )}
                {/* Discount preset chips */}
                <div className="flex items-center gap-1.5">
                  {[0, 5, 10].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleApplyPresetDiscount(pct)}
                      className={`cursor-pointer h-8 rounded px-2.5 text-xs font-bold transition-colors ${
                        discountType === 'percent' && Number(discountValue) === pct
                          ? 'bg-orange-500 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 active:bg-slate-300'
                      }`}
                    >
                      {pct === 0 ? '0%' : `${pct}%`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-between">
            <span>
              Total sales tax {gstEnabled ? `(${gstRate}%${taxPricingType === 'inclusive' ? ' inc.' : ''})` : '(0%)'}
            </span>
            <span className="font-semibold text-slate-800 tabular-nums">₹{taxAmount.toFixed(2)}</span>
          </div>
        </div>

        {/* Dashed Separator Line */}
        <div className="border-t border-dashed border-slate-200 my-1.5" />

        {/* Grand Total */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-slate-900">Total</span>
          <span className="text-lg font-bold text-slate-900 tracking-tight tabular-nums">
            ₹{grandTotal.toFixed(2)}
          </span>
        </div>

        {/* Error banner */}
        {orderError && (
          <div className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-800">
            <span>{orderError}</span>
          </div>
        )}

        {/* Action Button:
            0) Waiter Mode -> Send Ticket to Kitchen / Add Items & Print KOT (never bills or closes payment)
            1) Adding Items to Occupied Order -> Send Additional KOT (KOT only)
            2) Dine In -> Proceed to Table Selection (KOT only, never bills here)
            3) Takeaway -> Continue to Payment -> Checkout & Print KOT + Bill */}
        {waiterMode ? (
          <div className="space-y-2">
            {addingToOrder ? (
              <button
                type="button"
                disabled={!selectedTable || isWaiterTableBilled || cartItems.length === 0 || isSubmittingOrder}
                onClick={() => {
                  if (onAddItemsToExistingOrder) {
                    onAddItemsToExistingOrder(buildOrderDraftPayload());
                  }
                }}
                className="w-full h-12 cursor-pointer flex items-center justify-center rounded-md bg-orange-500 text-white text-sm sm:text-base font-bold hover:bg-orange-600 active:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmittingOrder ? (
                  <span>Sending Additional KOT...</span>
                ) : (
                  <span>Add Items to Order &amp; Send KOT ({totalItemCount})</span>
                )}
              </button>
            ) : (
              <button
                type="button"
                disabled={!selectedTable || isWaiterTableBilled || cartItems.length === 0 || isSubmittingOrder}
                onClick={handleCheckout}
                className="w-full h-12 cursor-pointer flex items-center justify-center rounded-md bg-orange-500 text-white text-sm sm:text-base font-bold hover:bg-orange-600 active:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmittingOrder ? (
                  <span>Sending Ticket to Kitchen...</span>
                ) : (
                  <span>
                    {selectedTable
                      ? `Send Ticket to Kitchen (${selectedTable.name || selectedTable.number})`
                      : 'Select a Table to Send Ticket'}
                  </span>
                )}
              </button>
            )}

            {/* Share KOT Options — Enabled ONLY after KOT has been saved */}
            {(() => {
              const latestSavedKotNumber =
                savedKotRecord?.kotNumber ||
                (Array.isArray(savedKotOrder?.kotRecords) && savedKotOrder.kotRecords.length > 0
                  ? savedKotOrder.kotRecords[savedKotOrder.kotRecords.length - 1].kotNumber
                  : savedKotOrder?.orderNumber
                  ? `KOT-${savedKotOrder.orderNumber}-1`
                  : '');
              const canShareSavedKot = Boolean(savedKotOrder && savedKotOrder.orderNumber);

              return (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-2">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Share KOT
                    </span>
                    {canShareSavedKot ? (
                      <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                        {latestSavedKotNumber}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400">
                        Send ticket first to share
                      </span>
                    )}
                  </div>
                  <div
                    className={`grid gap-1.5 ${
                      supportsNativeShare && onNativeShareKot
                        ? 'grid-cols-2 lg:grid-cols-4'
                        : 'grid-cols-3'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!canShareSavedKot}
                      onClick={() => onShareKotWhatsApp && onShareKotWhatsApp()}
                      className="cursor-pointer min-h-[44px] lg:min-h-0 h-11 lg:h-8 rounded border border-emerald-200 bg-emerald-600 px-2 text-xs lg:text-[11px] font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      title={canShareSavedKot ? 'Share saved KOT on WhatsApp' : 'Send ticket to kitchen first'}
                    >
                      WhatsApp
                    </button>
                    <button
                      type="button"
                      disabled={!canShareSavedKot}
                      onClick={() => onCopyKotDetails && onCopyKotDetails()}
                      className="cursor-pointer min-h-[44px] lg:min-h-0 h-11 lg:h-8 rounded border border-slate-300 bg-white px-2 text-xs lg:text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      title={canShareSavedKot ? 'Copy KOT text details' : 'Send ticket to kitchen first'}
                    >
                      {kotCopiedFeedback ? 'Copied!' : 'Copy KOT'}
                    </button>
                    <button
                      type="button"
                      disabled={!canShareSavedKot}
                      onClick={() => onPrintSavedKot && onPrintSavedKot()}
                      className="cursor-pointer min-h-[44px] lg:min-h-0 h-11 lg:h-8 rounded border border-slate-300 bg-slate-900 px-2 text-xs lg:text-[11px] font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      title={canShareSavedKot ? 'Print saved KOT' : 'Send ticket to kitchen first'}
                    >
                      Print KOT
                    </button>
                    {supportsNativeShare && onNativeShareKot && (
                      <button
                        type="button"
                        disabled={!canShareSavedKot}
                        onClick={() => onNativeShareKot()}
                        className="cursor-pointer min-h-[44px] lg:min-h-0 h-11 lg:h-8 rounded border border-orange-300 bg-orange-500 px-2 text-xs lg:text-[11px] font-semibold text-white hover:bg-orange-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        title={canShareSavedKot ? 'Share KOT using device share sheet' : 'Send ticket to kitchen first'}
                      >
                        Share KOT
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        ) : addingToOrder ? (
          <button
            type="button"
            disabled={cartItems.length === 0 || isSubmittingOrder}
            onClick={() => {
              if (onAddItemsToExistingOrder) {
                onAddItemsToExistingOrder(buildOrderDraftPayload());
              }
            }}
            className="w-full h-12 cursor-pointer flex items-center justify-center rounded-md bg-amber-600 text-white text-sm sm:text-base font-bold hover:bg-amber-700 active:bg-amber-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmittingOrder ? (
              <span>Adding Items &amp; Printing KOT...</span>
            ) : (
              <span>Add Items &amp; Print KOT ({totalItemCount})</span>
            )}
          </button>
        ) : serviceType === 'Dine in' || isTableOrderingEnabled ? (
          <button
            type="button"
            disabled={cartItems.length === 0 || isSubmittingOrder}
            onClick={handleProceedToTables}
            className="w-full h-12 cursor-pointer flex items-center justify-center rounded-md bg-orange-500 text-white text-sm sm:text-base font-bold hover:bg-orange-600 active:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>Proceed: Select Table &rarr;</span>
          </button>
        ) : isPaymentStep ? (
          <button
            type="button"
            disabled={cartItems.length === 0 || isCashInsufficient || isSubmittingOrder}
            onClick={handleCheckout}
            className="w-full h-12 cursor-pointer flex items-center justify-center gap-2 rounded-md bg-emerald-600 text-white text-sm sm:text-base font-bold hover:bg-emerald-700 active:bg-emerald-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmittingOrder ? (
              <span>Recording Order...</span>
            ) : (
              <span>
                Complete Order &amp; Print KOT + Bill (₹{grandTotal.toFixed(2)})
              </span>
            )}
          </button>
        ) : (
          <button
            type="button"
            disabled={cartItems.length === 0}
            onClick={() => setIsPaymentStep(true)}
            className="w-full h-12 cursor-pointer flex items-center justify-center rounded-md bg-orange-500 text-white text-sm sm:text-base font-bold hover:bg-orange-600 active:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>Checkout / Continue to Payment</span>
          </button>
        )}
      </div>
    </aside>
  );
}
