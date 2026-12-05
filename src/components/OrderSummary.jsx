import React, { useState, useEffect } from 'react';
import { getProductImageUrl } from '../utils/productImages';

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
}) {
  const isTableOrderingEnabled = Boolean(settings?.enableTableBasedOrdering);
  const [discountType, setDiscountType] = useState('percent');
  const [discountValue, setDiscountValue] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [cashTendered, setCashTendered] = useState('');
  const [kitchenNotes, setKitchenNotes] = useState('');
  const [isPaymentStep, setIsPaymentStep] = useState(false);

  // Ensure Dine In never stays stuck in Takeaway payment step
  useEffect(() => {
    if (serviceType === 'Dine in' || addingToOrder) {
      setIsPaymentStep(false);
    }
  }, [serviceType, addingToOrder]);

  // Sync selected table with live active tables from MongoDB
  useEffect(() => {
    if (serviceType === 'Dine in' && setTableNumber && Array.isArray(tables) && tables.length > 0) {
      const hasMatch = tables.some((t) => t.name === tableNumber);
      if (!hasMatch) {
        const preferred = tables.find((t) => t.status === 'Available')?.name || tables[0].name;
        setTableNumber(preferred);
      }
    }
  }, [serviceType, tables, tableNumber, setTableNumber]);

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
      serviceType === 'Dine in' && Array.isArray(tables)
        ? tables.find((t) => t.name === tableNumber)
        : null;

    return {
      idempotencyKey,
      serviceType,
      tableId: matchedTable ? matchedTable._id || matchedTable.id : undefined,
      tableNumber: serviceType === 'Dine in' ? (tableNumber || null) : null,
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
      paymentMethod,
      cashTendered: paymentMethod === 'Cash' ? tenderedNum : null,
      changeDue: paymentMethod === 'Cash' ? changeDue : null,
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

  return (
    <aside className="bg-white rounded-md lg:rounded-none p-3.5 border border-slate-200 lg:border-y-0 lg:border-r-0 flex flex-col justify-between h-full lg:min-h-0 select-none">
      {/* Top Section: Header & Dining Mode Controls */}
      <div>
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            {onBackToMenu && (
              <button
                type="button"
                onClick={onBackToMenu}
                className="lg:hidden cursor-pointer flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:bg-slate-200 text-sm font-bold"
                title="Return to Menu Catalog"
              >
                ←
              </button>
            )}
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                Current Order
              </h2>
              {totalItemCount > 0 && (
                <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-700">
                  {totalItemCount}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onOpenTables && !addingToOrder && (
              <button
                type="button"
                onClick={onOpenTables}
                className="h-9 px-3 rounded-md border border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100 text-xs font-semibold cursor-pointer transition-colors"
                title="View Dining Tables, Occupied Orders & Settlement"
              >
                Tables
              </button>
            )}
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                disabled={isSubmittingOrder}
                className="h-9 px-3 text-xs font-semibold text-slate-500 hover:text-red-600 active:bg-red-100 transition-colors cursor-pointer rounded-md hover:bg-red-50"
                title="Clear order"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Active Add-Items-to-Table Banner OR Two Order Types (Dine In / Takeaway) */}
        {addingToOrder ? (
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
            <p className="text-xs font-semibold text-slate-600">No items in order</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Select products from catalog to add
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
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateQuantity(pId, item.quantity - 1)}
                    disabled={isSubmittingOrder}
                    className="w-9 h-9 rounded-md bg-orange-500 text-white flex items-center justify-center font-bold text-base hover:bg-orange-600 active:bg-orange-700 transition-colors cursor-pointer"
                    title="Decrease"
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
                    className="w-9 h-9 rounded-md bg-orange-500 text-white flex items-center justify-center font-bold text-base hover:bg-orange-600 active:bg-orange-700 transition-colors cursor-pointer"
                    title="Increase"
                  >
                    +
                  </button>
                </div>

                {/* Remove button */}
                <button
                  type="button"
                  onClick={() => onRemoveItem(pId)}
                  disabled={isSubmittingOrder}
                  className="w-8 h-8 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 active:bg-red-100 flex items-center justify-center transition-colors cursor-pointer text-sm"
                  title="Remove item"
                >
                  ✕
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Section: Totals & Continue to Payment Button */}
      <div className="pt-2.5 border-t border-slate-100 space-y-2">
        {/* Kitchen Notes */}
        {!isPaymentStep && (
          <div className="relative">
            <input
              type="text"
              placeholder="Special kitchen notes..."
              value={kitchenNotes}
              onChange={(e) => setKitchenNotes(e.target.value)}
              disabled={isSubmittingOrder}
              className="w-full rounded bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none placeholder:text-slate-400 focus:bg-white focus:border-orange-500"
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
            1) Adding Items to Occupied Order -> Send Additional KOT (KOT only)
            2) Dine In -> Proceed to Table Selection (KOT only, never bills here)
            3) Takeaway -> Continue to Payment -> Checkout & Print KOT + Bill */}
        {addingToOrder ? (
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
