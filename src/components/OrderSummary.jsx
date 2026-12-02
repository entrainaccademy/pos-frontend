import React, { useState } from 'react';
import { getProductImageUrl } from '../utils/productImages';

export default function OrderSummary({
  cartItems = [],
  onUpdateQuantity,
  onRemoveItem,
  onOpenEditItem,
  onClearCart,
  serviceType = 'Takeaway',
  setServiceType,
  tableNumber = 'T-1',
  setTableNumber,
  onConfirmOrder,
  isSubmittingOrder = false,
  orderError = null,
  onClearError,
  onBackToMenu,
  settings = {},
}) {
  const [discountType, setDiscountType] = useState('percent');
  const [discountValue, setDiscountValue] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [cashTendered, setCashTendered] = useState('');
  const [kitchenNotes, setKitchenNotes] = useState('');
  const [isPaymentStep, setIsPaymentStep] = useState(false);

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

  const handleCheckout = () => {
    if (cartItems.length === 0 || isSubmittingOrder) return;
    if (onClearError) onClearError();

    const idempotencyKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `ord_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    onConfirmOrder({
      idempotencyKey,
      serviceType,
      tableNumber: serviceType === 'Dine in' ? tableNumber : null,
      items: cartItems.map((item) => ({
        product: !item.isRecipe && !item.recipeId ? (item._id || item.id) : undefined,
        recipeId: item.recipeId || undefined,
        itemType: item.isRecipe || item.recipeId ? 'recipe' : 'product',
        name: item.name,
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
    });
  };

  const totalItemCount = cartItems.reduce((acc, i) => acc + (i.quantity || 1), 0);

  return (
    <aside className="bg-white rounded-lg p-5 border border-slate-200 shadow-xs flex flex-col justify-between sticky top-4 lg:h-[calc(100vh-2rem)] select-none">
      {/* Top Section: Header & Dining Mode Controls */}
      <div>
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            {onBackToMenu && (
              <button
                type="button"
                onClick={onBackToMenu}
                className="lg:hidden cursor-pointer flex h-8 w-8 items-center justify-center rounded-xl bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95 text-xs font-bold"
                title="Return to Menu Catalog"
              >
                ←
              </button>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                  Current Order
                </h2>
                {totalItemCount > 0 && (
                  <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-black text-orange-600">
                    {totalItemCount}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {cartItems.length > 0 && (
              <button
                type="button"
                onClick={onClearCart}
                disabled={isSubmittingOrder}
                className="text-xs font-bold text-slate-400 hover:text-red-600 transition-colors cursor-pointer px-2 py-1 rounded-lg hover:bg-red-50"
                title="Clear order"
              >
                Clear
              </button>
            )}

            <button
              type="button"
              className="w-8 h-8 rounded-xl bg-slate-50 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
              title="Order Settings"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
          </div>
        </div>

        {/* Compact Dining Mode & Table Selector */}
        <div className="mt-3 flex items-center justify-between gap-2 bg-slate-50 p-1 rounded-md border border-slate-200">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setServiceType && setServiceType('Dine in')}
              className={`cursor-pointer px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                serviceType === 'Dine in'
                  ? 'bg-white text-orange-600 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dine In
            </button>
            <button
              type="button"
              onClick={() => setServiceType && setServiceType('Takeaway')}
              className={`cursor-pointer px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                serviceType === 'Takeaway'
                  ? 'bg-white text-orange-600 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Takeaway
            </button>
          </div>

          {serviceType === 'Dine in' && setTableNumber && (
            <div className="flex items-center gap-1 pr-1">
              <span className="text-[11px] font-medium text-slate-500">Table:</span>
              <select
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                className="bg-white border border-slate-300 text-xs font-medium text-slate-800 rounded px-1.5 py-0.5 outline-none focus:border-orange-500 cursor-pointer"
              >
                {Array.from({ length: 12 }, (_, i) => `T-${i + 1}`).map((tbl) => (
                  <option key={tbl} value={tbl}>
                    {tbl}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Item List or Payment Flow */}
      <div className="flex-1 overflow-y-auto py-3 space-y-3 my-2 scrollbar-none max-h-[380px] lg:max-h-none">
        {isPaymentStep ? (
          /* Payment Mode Screen */
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Choose Payment Method
              </span>
              <button
                type="button"
                onClick={() => setIsPaymentStep(false)}
                className="text-xs font-medium text-orange-600 hover:underline cursor-pointer"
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
                    <svg className="w-4 h-4 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                    </svg>
                  ),
                },
                {
                  id: 'Cash',
                  label: 'Cash',
                  icon: (
                    <svg className="w-4 h-4 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  ),
                },
                {
                  id: 'Card',
                  label: 'Card POS',
                  icon: (
                    <svg className="w-4 h-4 mb-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                  ),
                },
              ].map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id)}
                  className={`cursor-pointer flex flex-col items-center justify-center rounded-md border p-2.5 text-xs font-medium transition-colors ${
                    paymentMethod === pm.id
                      ? 'border-orange-500 bg-orange-50/50 text-orange-600 ring-1 ring-orange-500 shadow-2xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {pm.icon}
                  <span>{pm.label}</span>
                </button>
              ))}
            </div>

            {/* UPI QR Details */}
            {paymentMethod === 'UPI' && (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3 text-xs flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-800">Counter QR Ready</p>
                  <p className="text-[11px] text-slate-400">Scan via GPay, PhonePe, Paytm</p>
                </div>
                <code className="rounded-lg bg-white border border-slate-200 px-2 py-1 font-bold text-orange-600 shadow-2xs">
                  nexpos@upi
                </code>
              </div>
            )}

            {/* Card POS Details */}
            {paymentMethod === 'Card' && (
              <div className="rounded-2xl border border-slate-100 bg-slate-50/80 p-3 text-xs flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-800">EDC Terminal Ready</p>
                  <p className="text-[11px] text-slate-400">Tap, chip or swipe</p>
                </div>
                <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
                  Connected
                </span>
              </div>
            )}

            {/* Cash Details: Tendered & Change */}
            {paymentMethod === 'Cash' && (
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between font-bold text-slate-700">
                  <label htmlFor="tender-input">Cash Tendered:</label>
                  <div className="flex items-center rounded-xl border border-slate-200 bg-white px-2.5 py-1 shadow-2xs">
                    <span className="text-slate-400 mr-1">₹</span>
                    <input
                      id="tender-input"
                      type="number"
                      min="0"
                      placeholder={String(grandTotal)}
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      className="w-20 text-right font-black text-slate-900 outline-none bg-transparent"
                    />
                  </div>
                </div>

                {/* Fast Cash Presets */}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCashTendered(String(grandTotal))}
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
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
                          className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                        >
                          ₹{amt}
                        </button>
                      )
                  )}
                </div>

                {tenderedNum > 0 && (
                  <div className="flex items-center justify-between border-t border-slate-200 pt-2 font-bold">
                    <span>Change Due:</span>
                    <span className={isCashInsufficient ? 'text-red-600' : 'text-emerald-600 text-sm font-black'}>
                      {isCashInsufficient ? `Short by ₹${grandTotal - tenderedNum}` : `₹${changeDue}`}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : cartItems.length === 0 ? (
          <div className="flex h-full min-h-[180px] flex-col items-center justify-center text-center text-slate-300">
            <svg className="w-12 h-12 text-slate-200 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            <p className="text-sm font-bold text-slate-600">No items in order</p>
            <p className="text-xs text-slate-400 mt-0.5">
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
                className="flex items-center justify-between gap-3 group/row transition-all"
              >
                {/* Product Thumbnail matching screenshot */}
                <div className="w-14 h-14 rounded-2xl overflow-hidden shrink-0 bg-slate-100 border border-slate-100">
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
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate hover:text-orange-500 transition-colors">
                    {item.name}
                  </h4>
                  <div className="text-xs font-semibold text-slate-400 mt-0.5">
                    ₹{item.price}
                  </div>
                  {item.notes && (
                    <span className="inline-block mt-0.5 max-w-full truncate rounded bg-amber-50 px-1.5 py-0.2 text-[10px] font-medium text-amber-800 border border-amber-200">
                      Notes: {item.notes}
                    </span>
                  )}
                </div>

                {/* Orange Stepper matching screenshot */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUpdateQuantity(pId, item.quantity - 1)}
                    disabled={isSubmittingOrder}
                    className="w-6 h-6 rounded-md bg-orange-500 text-white flex items-center justify-center font-bold text-xs hover:bg-orange-600 active:scale-95 transition-all cursor-pointer shadow-2xs"
                    title="Decrease"
                  >
                    −
                  </button>
                  <span className="text-xs font-bold text-slate-900 min-w-[18px] text-center">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateQuantity(pId, item.quantity + 1)}
                    disabled={isSubmittingOrder}
                    className="w-6 h-6 rounded-md bg-orange-500 text-white flex items-center justify-center font-bold text-xs hover:bg-orange-600 active:scale-95 transition-all cursor-pointer shadow-2xs"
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
                  className="w-6 h-6 rounded-lg text-slate-300 hover:text-red-500 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer text-xs"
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
      <div className="pt-3 border-t border-slate-100 space-y-3">
        {/* Kitchen Notes */}
        {!isPaymentStep && (
          <div className="relative">
            <input
              type="text"
              placeholder="Special kitchen notes..."
              value={kitchenNotes}
              onChange={(e) => setKitchenNotes(e.target.value)}
              disabled={isSubmittingOrder}
              className="w-full rounded-2xl bg-slate-50 border border-slate-100 px-3.5 py-2 text-xs font-medium text-slate-800 outline-none placeholder:text-slate-400 focus:bg-white focus:border-orange-500"
            />
          </div>
        )}

        {/* Pricing Breakdown matching screenshot */}
        <div className="space-y-1.5 text-xs text-slate-500">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-bold text-slate-800">₹{subtotal.toFixed(2)}</span>
          </div>

          <div className="flex justify-between items-center">
            <span>Discount sales</span>
            <div className="flex items-center gap-1.5">
              {discountAmount > 0 && (
                <span className="font-bold text-emerald-600">
                  -₹{discountAmount.toFixed(2)}
                </span>
              )}
              {/* Discount preset chips */}
              <div className="flex items-center gap-1">
                {[0, 5, 10].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => handleApplyPresetDiscount(pct)}
                    className={`cursor-pointer rounded-md px-1.5 py-0.5 text-[10px] font-bold transition-all ${
                      discountType === 'percent' && Number(discountValue) === pct
                        ? 'bg-orange-500 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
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
            <span className="font-bold text-slate-800">₹{taxAmount.toFixed(2)}</span>
          </div>
        </div>

        {/* Dashed Separator Line matching screenshot */}
        <div className="border-t border-dashed border-slate-200 my-2" />

        {/* Grand Total matching screenshot */}
        <div className="flex items-center justify-between">
          <span className="text-base font-bold text-slate-900">Total</span>
          <span className="text-2xl font-black text-slate-900 tracking-tight">
            ₹{grandTotal.toFixed(2)}
          </span>
        </div>

        {/* Error banner */}
        {orderError && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
            <span>⚠️ {orderError}</span>
          </div>
        )}

        {/* Action Button: Continue to Payment or Confirm & Print */}
        {isPaymentStep ? (
          <button
            type="button"
            disabled={cartItems.length === 0 || isCashInsufficient || isSubmittingOrder}
            onClick={handleCheckout}
            className="w-full cursor-pointer flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3.5 text-white font-bold shadow-md shadow-emerald-600/20 hover:bg-emerald-700 active:scale-98 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmittingOrder ? (
              <span className="text-sm font-extrabold">Recording Order...</span>
            ) : (
              <span className="text-sm font-extrabold">
                Confirm & Print KOT (₹{grandTotal.toFixed(2)})
              </span>
            )}
          </button>
        ) : (
          <button
            type="button"
            disabled={cartItems.length === 0}
            onClick={() => setIsPaymentStep(true)}
            className="w-full cursor-pointer flex items-center justify-center rounded-2xl bg-orange-500 py-3.5 text-white font-bold shadow-sm shadow-orange-500/20 hover:bg-orange-600 active:scale-98 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="text-sm sm:text-base font-extrabold tracking-wide">
              Continue to Payment
            </span>
          </button>
        )}
      </div>
    </aside>
  );
}
