import { useState, useEffect } from 'react';

export default function KOTModal({
  order,
  settings = {},
  isReprint = false,
  autoPrint = false,
  onClose,
  onNewOrder,
}) {
  if (!order) return null;

  // Ticket mode: 'kot' (Kitchen Prep Ticket) or 'receipt' (Customer Thermal Bill)
  const [ticketMode, setTicketMode] = useState('kot');

  // Auto-open print dialog when order is freshly confirmed by backend
  useEffect(() => {
    if (autoPrint) {
      const timer = setTimeout(() => {
        try {
          window.print();
        } catch (e) {
          console.log('Print dialog triggered:', e);
        }
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [autoPrint]);

  const handleManualPrint = () => {
    window.print();
  };

  const formattedDate = new Date(order.createdAt || Date.now()).toLocaleDateString(
    'en-IN',
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }
  );

  const formattedTime = new Date(order.createdAt || Date.now()).toLocaleTimeString(
    'en-IN',
    {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }
  );

  const totalItemCount = (order.items || []).reduce(
    (sum, item) => sum + (item.quantity || 1),
    0
  );

  // Snapshot or effective billing details
  const billing = order.billingDetails || {};
  const businessName = billing.businessName || settings.businessName || 'NexPOS';
  const address = billing.address || settings.address || 'Food Street, Indiranagar, Bengaluru';
  const phone = billing.phone || settings.phone || '+91 98765 43210';
  const gstin = billing.gstin || settings.gstin || '';
  const receiptFooter = billing.receiptFooter || settings.receiptFooter || 'Thank you for choosing NexPOS! Visit again.';
  const paperSize = billing.paperSize || settings.paperSize || '80mm';

  // Field visibility
  const showGstin = settings.showGstin !== false;
  const showAddress = settings.showAddress !== false;
  const showPhone = settings.showPhone !== false;
  const showTokenOnReceipt = settings.showTokenOnReceipt !== false;
  const showFooterNote = settings.showFooterNote !== false;

  // Tax calculations
  const orderGstRate = order.taxRate ?? (order.gstEnabled !== false ? (settings.gstRate ?? 5) : 0);
  const isTaxInclusive = order.taxPricingType === 'inclusive' || (!order.taxPricingType && settings.taxPricingType === 'inclusive');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-md max-h-[94vh] flex-col overflow-hidden rounded-lg bg-white shadow-xl my-auto border border-slate-200"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Controls (Hidden in actual print) */}
        <div className="flex flex-col border-b border-slate-200 bg-slate-50 p-3 no-print gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-700">
                ✓
              </span>
              <span>
                {isReprint ? 'Saved Order Ticket' : 'Order Confirmed & Saved'}
              </span>
            </div>
            <button
              type="button"
              className="cursor-pointer text-xs text-slate-400 hover:text-slate-700 p-1"
              onClick={onClose}
              title="Close dialog"
            >
              ✕
            </button>
          </div>

          {/* Ticket Type Switcher: KOT vs Customer Receipt */}
          <div className="flex items-center rounded-md border border-slate-300 bg-white p-0.5 gap-1">
            <button
              type="button"
              onClick={() => setTicketMode('kot')}
              className={`flex-1 cursor-pointer rounded py-1.5 text-xs font-medium transition-colors ${
                ticketMode === 'kot'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Kitchen Ticket (KOT)
            </button>
            <button
              type="button"
              onClick={() => setTicketMode('receipt')}
              className={`flex-1 cursor-pointer rounded py-1.5 text-xs font-medium transition-colors ${
                ticketMode === 'receipt'
                  ? 'bg-orange-500 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Customer Receipt ({paperSize})
            </button>
          </div>
        </div>

        {/* Printable Section */}
        <div
          id="printable-kot"
          className={`flex-1 overflow-y-auto bg-white p-5 font-mono text-xs text-black leading-tight mx-auto w-full ${
            ticketMode === 'receipt' && paperSize === '58mm' ? 'max-w-[270px]' : 'max-w-[360px]'
          }`}
        >
          {/* Reprint Banner */}
          {isReprint && (
            <div className="mb-3 border border-dashed border-red-500 bg-red-50 p-1.5 text-center text-[11px] font-bold text-red-700">
              *** DUPLICATE / REPRINT TICKET ***
            </div>
          )}

          {ticketMode === 'kot' ? (
            /* --- KITCHEN ORDER TICKET (KOT) --- */
            <div>
              <div className="text-center">
                <div className="text-xs font-bold tracking-widest text-slate-700">
                  KITCHEN ORDER TICKET
                </div>
                <div className="my-2 border-b border-dashed border-black" />
              </div>

              {/* KOT Meta */}
              <div className="flex flex-col gap-1 text-[11px]">
                <div className="flex justify-between font-bold">
                  <span>Order No:</span>
                  <span className="text-xs font-black">{order.orderNumber}</span>
                </div>

                {/* Pickup token box */}
                <div className="my-1.5 rounded bg-black p-1 text-center text-white">
                  <span className="block text-[9px] font-bold tracking-widest uppercase">
                    PICKUP TOKEN
                  </span>
                  <span className="text-lg font-black tracking-wider">
                    {order.pickupToken}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="font-bold">Type:</span>
                  <span className="font-black underline">
                    {order.serviceType === 'Dine in'
                      ? `DINE IN (${order.tableNumber || 'Table 1'})`
                      : 'TAKEAWAY'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Date:</span>
                  <span>{formattedDate}</span>
                </div>
                <div className="flex justify-between">
                  <span>Time:</span>
                  <span>{formattedTime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold">Payment:</span>
                  <span>
                    {order.paymentMethod} (₹{order.total}) - PAID
                  </span>
                </div>
              </div>

              <div className="my-2 border-b border-black" />

              {/* Items Table */}
              <div>
                <div className="flex justify-between font-black text-[11px]">
                  <span className="w-10">QTY</span>
                  <span className="flex-1">ITEM DESCRIPTION</span>
                </div>
                <div className="my-1.5 border-b border-dashed border-black" />
                <div className="flex flex-col gap-1.5">
                  {(order.items || []).map((item, idx) => (
                    <div key={idx} className="flex items-start text-xs">
                      <span className="w-10 font-black">{item.quantity} x</span>
                      <div className="flex-1">
                        <span className="font-black text-black">{item.name}</span>
                        {item.category && (
                          <span className="ml-1 text-[10px] text-slate-500">
                            [{item.category}]
                          </span>
                        )}
                        {item.notes && (
                          <div className="text-[10px] italic font-semibold text-slate-800">
                            * {item.notes}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {order.kitchenNotes && (
                <div className="mt-2.5 rounded border border-dashed border-black p-1.5 text-[11px]">
                  <span className="block font-bold">Kitchen Notes:</span>
                  <p>&ldquo;{order.kitchenNotes}&rdquo;</p>
                </div>
              )}

              <div className="my-2.5 border-b border-dashed border-black" />

              <div className="text-center text-[11px]">
                <div className="flex justify-between font-black">
                  <span>TOTAL ITEMS:</span>
                  <span>{totalItemCount}</span>
                </div>
                <p className="mt-2 text-[10px] tracking-wider text-slate-600">
                  --- END OF KITCHEN TICKET ---
                </p>
              </div>
            </div>
          ) : (
            /* --- CUSTOMER THERMAL BILL RECEIPT --- */
            <div>
              {/* Store Header */}
              <div className="text-center border-b border-dashed border-black pb-2.5">
                <h2 className="text-sm font-black tracking-wider uppercase">
                  {businessName}
                </h2>
                {showAddress && (
                  <div className="text-[9px] text-gray-700 mt-0.5 leading-tight">
                    {address}
                  </div>
                )}
                {showPhone && (
                  <div className="text-[9px] text-gray-700 mt-0.5">
                    Phone: {phone}
                  </div>
                )}
                {showGstin && gstin && (
                  <div className="text-[9px] font-bold text-gray-800 mt-0.5">
                    GSTIN: {gstin}
                  </div>
                )}
              </div>

              {/* Order Meta */}
              <div className="py-2 border-b border-dashed border-black text-[10px] space-y-0.5">
                <div className="flex justify-between font-bold">
                  <span>Order: {order.orderNumber}</span>
                  <span>{order.serviceType === 'Dine in' ? `Dine in (${order.tableNumber || 'T-1'})` : 'Takeaway'}</span>
                </div>
                <div className="flex justify-between text-gray-700">
                  <span>{formattedDate}, {formattedTime}</span>
                  <span>{order.paymentMethod}</span>
                </div>
                {showTokenOnReceipt && (
                  <div className="mt-1.5 text-center bg-gray-100 py-1 font-black text-xs border border-gray-300">
                    {order.pickupToken}
                  </div>
                )}
              </div>

              {/* Items List */}
              <div className="py-2 border-b border-dashed border-black text-[10px]">
                <div className="flex justify-between font-bold border-b border-gray-300 pb-1 mb-1 text-[9px]">
                  <span>Item</span>
                  <span className="text-right">Qty × Price = Total</span>
                </div>
                <div className="space-y-1">
                  {(order.items || []).map((it, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span className="truncate pr-1">{it.name}</span>
                      <span className="shrink-0 font-bold">
                        {it.quantity} × ₹{it.price} = ₹{it.quantity * it.price}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Financial Totals */}
              <div className="py-2 border-b border-dashed border-black text-[10px] space-y-0.5">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>₹{order.subtotal?.toFixed(2) || '0.00'}</span>
                </div>

                {order.discount > 0 && (
                  <div className="flex justify-between text-gray-700">
                    <span>Discount:</span>
                    <span>-₹{order.discount?.toFixed(2)}</span>
                  </div>
                )}

                {orderGstRate > 0 ? (
                  <div className="flex justify-between">
                    <span>GST ({orderGstRate}% {isTaxInclusive ? 'Inclusive' : 'Exclusive'}):</span>
                    <span>₹{order.tax?.toFixed(2) || '0.00'}{isTaxInclusive ? ' (inc)' : ''}</span>
                  </div>
                ) : (
                  <div className="flex justify-between text-gray-500">
                    <span>GST:</span>
                    <span>Nil (Exempt)</span>
                  </div>
                )}

                <div className="flex justify-between text-xs font-black pt-1 border-t border-gray-300">
                  <span>NET TOTAL:</span>
                  <span>₹{order.total?.toFixed(2) || '0.00'}</span>
                </div>
              </div>

              {/* Footer Note */}
              {showFooterNote && (
                <div className="pt-2 text-center text-[9px] text-gray-600 italic leading-tight">
                  {receiptFooter}
                </div>
              )}

              <div className="mt-3 text-center text-[8px] text-gray-400 tracking-widest">
                - - - - - - THANK YOU - - - - - -
              </div>
            </div>
          )}
        </div>

        {/* Modal Actions (Hidden when printing) */}
        <div className="flex gap-2 border-t border-slate-200 bg-slate-50 p-3 no-print">
          <button
            type="button"
            className="flex-1 cursor-pointer h-8 rounded-md bg-slate-900 px-3 text-xs font-medium text-white transition-colors hover:bg-slate-800 shadow-2xs"
            onClick={handleManualPrint}
          >
            Print {ticketMode === 'kot' ? 'KOT Ticket' : 'Customer Bill'}
          </button>
          <button
            type="button"
            className="flex-1 cursor-pointer h-8 rounded-md bg-orange-500 px-3 text-xs font-medium text-white transition-colors hover:bg-orange-600 shadow-2xs"
            onClick={onNewOrder || onClose}
          >
            Done / Next Order
          </button>
        </div>
      </div>
    </div>
  );
}
