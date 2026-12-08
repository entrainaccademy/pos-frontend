import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal, flushSync } from 'react-dom';
import {
  formatKotShareText,
  buildWhatsAppShareUrl,
  copyTextToClipboard,
  canUseNativeShare,
  shareKotNative,
} from '../utils/kotShare';

function KOTTicketContent({
  order,
  kotOverride = null,
  businessName = 'NexPOS',
  isReprint,
  formattedDate,
  formattedTime,
  totalItemCount,
}) {
  const kotItems = kotOverride?.items || order.items || [];
  const kotNotes = kotOverride?.notes !== undefined ? kotOverride.notes : order.kitchenNotes;
  const displayKotNumber =
    kotOverride?.kotNumber ||
    (Array.isArray(order.kotRecords) && order.kotRecords.length > 0
      ? order.kotRecords[order.kotRecords.length - 1].kotNumber
      : `KOT-${order.orderNumber}-1`);
  const displayTable =
    Array.isArray(order.tableNames) && order.tableNames.length > 1
      ? order.tableNames.join(' + ')
      : order.tableNumber || 'Table 1';

  return (
    <div data-template="kot">
      {/* Reprint Banner */}
      {isReprint && (
        <div className="mb-3 border border-dashed border-red-500 bg-red-50 p-1.5 text-center text-[11px] font-bold text-red-700">
          *** DUPLICATE / REPRINT TICKET ***
        </div>
      )}

      {/* --- KITCHEN ORDER TICKET (KOT) --- */}
      <div>
        <div className="text-center">
          <div className="text-xs font-black tracking-wider uppercase text-black">
            {businessName}
          </div>
          <div className="text-[11px] font-bold tracking-widest text-slate-700 mt-0.5">
            {kotOverride ? 'ADDITIONAL KITCHEN ORDER TICKET' : 'KITCHEN ORDER TICKET'}
          </div>
          <div className="my-2 border-b border-dashed border-black" />
        </div>

        {/* KOT Meta */}
        <div className="flex flex-col gap-1 text-[11px]">
          <div className="flex justify-between font-bold">
            <span>KOT No:</span>
            <span className="font-black">{displayKotNumber}</span>
          </div>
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
                ? `DINE IN (${displayTable})`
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
            {kotItems.map((item, idx) => (
              <div key={idx} className="thermal-item-row flex items-start text-xs">
                <span className="w-10 shrink-0 font-black">{item.quantity} x</span>
                <div className="flex-1 min-w-0">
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

        {kotNotes && (
          <div className="mt-2.5 rounded border border-dashed border-black p-1.5 text-[11px]">
            <span className="block font-bold">Special Instructions:</span>
            <p>&ldquo;{kotNotes}&rdquo;</p>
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
    </div>
  );
}

function CustomerBillContent({
  order,
  isReprint,
  formattedDate,
  formattedTime,
  businessName,
  showAddress,
  address,
  showPhone,
  phone,
  showGstin,
  gstin,
  showTokenOnReceipt,
  orderGstRate,
  isTaxInclusive,
  showFooterNote,
  receiptFooter,
}) {
  return (
    <div data-template="customer-bill">
      {/* Reprint Banner */}
      {isReprint && (
        <div className="mb-3 border border-dashed border-red-500 bg-red-50 p-1.5 text-center text-[11px] font-bold text-red-700">
          *** DUPLICATE / REPRINT TICKET ***
        </div>
      )}

      {/* --- CUSTOMER THERMAL BILL RECEIPT --- */}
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
            <span>Bill: {order.billNumber || `BILL-${order.orderNumber}`}</span>
            <span>Order: {order.orderNumber}</span>
          </div>
          <div className="flex justify-between font-bold">
            <span>
              {order.serviceType === 'Dine in'
                ? `Dine in (${Array.isArray(order.tableNames) && order.tableNames.length > 1 ? order.tableNames.join(' + ') : (order.tableNumber || 'Table 1')})`
                : 'Takeaway'}
            </span>
            <span>{order.paymentMethod} ({order.paymentStatus === 'PENDING' ? 'UNPAID' : 'PAID'})</span>
          </div>
          <div className="flex justify-between text-gray-700">
            <span>{formattedDate}, {formattedTime}</span>
            {order.paymentMethod === 'Cash' && order.cashTendered ? (
              <span>Tender: ₹{order.cashTendered} (Chg ₹{order.changeDue || 0})</span>
            ) : null}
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
              <div key={idx} className="thermal-item-row flex justify-between gap-2">
                <span className="truncate pr-1 min-w-0">{it.name}</span>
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
    </div>
  );
}

export default function KOTModal({
  order,
  kotOverride = null,
  settings = {},
  waiterName = '',
  isReprint = false,
  autoPrint = false,
  initialMode = 'kot', // 'kot' | 'receipt' | 'both'
  allowBillPrint = true,
  allowKotPrint = true,
  onClose,
  onNewOrder,
}) {
  // Ticket preview & isolated print target: 'kot' | 'receipt' | 'both'
  const [ticketMode, setTicketMode] = useState(
    initialMode === 'receipt' ? 'receipt' : 'kot'
  );
  const [printMode, setPrintMode] = useState(
    initialMode === 'both' ? 'both' : initialMode === 'receipt' ? 'receipt' : 'kot'
  );
  const [kotCopied, setKotCopied] = useState(false);

  useEffect(() => {
    setTicketMode(initialMode === 'receipt' ? 'receipt' : 'kot');
    setPrintMode(initialMode === 'both' ? 'both' : initialMode === 'receipt' ? 'receipt' : 'kot');
    setKotCopied(false);
  }, [initialMode, order?._id, kotOverride?.kotNumber]);

  const printRootRef = useRef(null);
  const isPrintingRef = useRef(false);
  const autoPrintedOrderKeyRef = useRef(null);
  const cleanupTimerRef = useRef(null);

  // Snapshot or effective billing details
  const billing = order?.billingDetails || {};
  const businessName = billing.businessName || settings.businessName || 'NexPOS';
  const address = billing.address || settings.address || 'Food Street, Indiranagar, Bengaluru';
  const kotShareText = formatKotShareText(order, kotOverride, {
    restaurantName: businessName,
    waiterName,
  });

  const handleCopyKot = async () => {
    if (!kotShareText) return;
    const ok = await copyTextToClipboard(kotShareText);
    if (ok) {
      setKotCopied(true);
      setTimeout(() => setKotCopied(false), 2500);
    }
  };

  const handleWhatsAppShare = () => {
    if (!kotShareText) return;
    const url = buildWhatsAppShareUrl(kotShareText);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };
  const phone = billing.phone || settings.phone || '+91 98765 43210';
  const gstin = billing.gstin || settings.gstin || '';
  const receiptFooter = billing.receiptFooter || settings.receiptFooter || 'Thank you for choosing NexPOS! Visit again.';
  const rawPaperSize = settings.paperSize || billing.paperSize || '88mm';
  const paperSize = rawPaperSize === '58mm' ? '58mm' : rawPaperSize === '80mm' ? '80mm' : '88mm';

  const cleanupPrintState = useCallback(() => {
    if (cleanupTimerRef.current) {
      clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('nexpos-printing-receipt');
      document.body.classList.remove('nexpos-printing-receipt');
      const styleEl = document.getElementById('nexpos-dynamic-page-style');
      if (styleEl) styleEl.remove();
    }
    isPrintingRef.current = false;
  }, []);

  // Measure receipt height at exact thermal width and configure @page dynamically
  const preparePrintDocument = useCallback(
    (targetMode) => {
      const mode = targetMode === 'both' ? 'both' : targetMode === 'receipt' ? 'receipt' : 'kot';

      // Synchronously commit ONLY the target template into the isolated print portal
      flushSync(() => {
        if (mode !== 'both') setTicketMode(mode);
        setPrintMode(mode);
      });

      const el = printRootRef.current;
      const paperMm = paperSize === '58mm' ? 58 : paperSize === '80mm' ? 80 : 88;
      let finalHeightMm = 120;

      if (el && typeof document !== 'undefined') {
        el.style.display = 'block';
        el.style.position = 'fixed';
        el.style.left = '-10000px';
        el.style.top = '0';
        el.style.width = `${paperMm}mm`;
        el.style.height = 'auto';
        el.style.visibility = 'hidden';

        const contentEl = el.firstElementChild;
        if (contentEl) {
          contentEl.style.width = `${paperMm}mm`;
          contentEl.style.maxWidth = `${paperMm}mm`;
          contentEl.style.padding =
            paperSize === '58mm' ? '2.5mm 2.5mm' : paperSize === '88mm' ? '3mm 5mm' : '3mm 3mm';
          contentEl.style.boxSizing = 'border-box';
          contentEl.style.fontSize = paperSize === '58mm' ? '9pt' : '10pt';
          contentEl.style.lineHeight = paperSize === '58mm' ? '1.25' : '1.28';
        }

        const measuredPx = Math.max(el.scrollHeight, contentEl ? contentEl.scrollHeight : 0);

        el.removeAttribute('style');
        if (contentEl) {
          contentEl.removeAttribute('style');
        }

        if (measuredPx > 0) {
          // Convert CSS px (96 DPI) to mm + small thermal cutter feed margin (continuous height, no extra blank tail)
          const measuredMm = Math.ceil((measuredPx * 25.4) / 96) + 5;
          finalHeightMm = Math.max(40, measuredMm);
        }
      }

      if (typeof document !== 'undefined') {
        let styleEl = document.getElementById('nexpos-dynamic-page-style');
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.id = 'nexpos-dynamic-page-style';
          document.head.appendChild(styleEl);
        }
        styleEl.textContent = `
          @media print {
            @page {
              size: ${paperMm}mm auto;
              size: ${paperMm}mm ${finalHeightMm}mm;
              margin: 0mm !important;
            }
          }
        `;
        document.documentElement.classList.add('nexpos-printing-receipt');
        document.body.classList.add('nexpos-printing-receipt');
      }
    },
    [paperSize]
  );

  const triggerPrint = useCallback(
    (targetMode) => {
      if (!order || isPrintingRef.current) return;

      isPrintingRef.current = true;
      if (cleanupTimerRef.current) {
        clearTimeout(cleanupTimerRef.current);
        cleanupTimerRef.current = null;
      }

      try {
        preparePrintDocument(targetMode);
        window.print();
      } catch (e) {
        console.warn('Print dialog warning:', e);
      } finally {
        // If afterprint already cleaned up synchronously inside window.print(), nothing left to schedule.
        if (document.body.classList.contains('nexpos-printing-receipt')) {
          cleanupTimerRef.current = setTimeout(() => {
            cleanupPrintState();
          }, 300);
        } else {
          isPrintingRef.current = false;
        }
      }
    },
    [order, preparePrintDocument, cleanupPrintState]
  );

  // Sync browser Ctrl+P & afterprint lifecycle events
  useEffect(() => {
    if (!order) return;

    const handleBeforePrint = () => {
      if (!document.body.classList.contains('nexpos-printing-receipt')) {
        preparePrintDocument(ticketMode);
      }
    };

    const handleAfterPrint = () => {
      cleanupPrintState();
    };

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);

    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
      cleanupPrintState();
    };
  }, [order, ticketMode, preparePrintDocument, cleanupPrintState]);

  // Auto-open print dialog once when order is freshly confirmed
  useEffect(() => {
    if (!order || !autoPrint) return;
    const kotSuffix = kotOverride?.kotNumber || initialMode;
    const orderKey = `${order._id || order.id || order.orderNumber || 'order'}_${kotSuffix}_${isReprint ? 'reprint' : 'fresh'}`;
    if (autoPrintedOrderKeyRef.current === orderKey) return;

    const timer = setTimeout(() => {
      if (autoPrintedOrderKeyRef.current === orderKey) return;
      autoPrintedOrderKeyRef.current = orderKey;
      const targetAutoMode =
        initialMode === 'both' ? 'both' : initialMode === 'receipt' ? 'receipt' : 'kot';
      triggerPrint(targetAutoMode);
    }, 350);

    return () => clearTimeout(timer);
  }, [order, kotOverride, autoPrint, isReprint, initialMode, triggerPrint]);

  if (!order) return null;

  const kotSourceDate = kotOverride?.printedAt || order.createdAt || Date.now();
  const formattedDate = new Date(kotSourceDate).toLocaleDateString(
    'en-IN',
    {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }
  );

  const formattedTime = new Date(kotSourceDate).toLocaleTimeString(
    'en-IN',
    {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }
  );

  const totalItemCount = (kotOverride?.items || order.items || []).reduce(
    (sum, item) => sum + (item.quantity || 1),
    0
  );

  // Field visibility
  const showGstin = settings.showGstin !== false;
  const showAddress = settings.showAddress !== false;
  const showPhone = settings.showPhone !== false;
  const showTokenOnReceipt = settings.showTokenOnReceipt !== false;
  const showFooterNote = settings.showFooterNote !== false;

  // Tax calculations
  const orderGstRate = order.taxRate ?? (order.gstEnabled !== false ? (settings.gstRate ?? 5) : 0);
  const isTaxInclusive =
    order.taxPricingType === 'inclusive' ||
    (!order.taxPricingType && settings.taxPricingType === 'inclusive');

  const kotTemplateProps = {
    order,
    kotOverride,
    businessName,
    isReprint,
    formattedDate,
    formattedTime,
    totalItemCount,
  };

  const customerBillProps = {
    order,
    isReprint,
    formattedDate,
    formattedTime,
    businessName,
    showAddress,
    address,
    showPhone,
    phone,
    showGstin,
    gstin,
    showTokenOnReceipt,
    orderGstRate,
    isTaxInclusive,
    showFooterNote,
    receiptFooter,
  };

  const thermalSizeClass =
    paperSize === '58mm'
      ? 'thermal-receipt-58mm'
      : paperSize === '80mm'
      ? 'thermal-receipt-80mm'
      : 'thermal-receipt-88mm';

  // Isolated Print Portal rendered directly under document.body (outside #root)
  const printPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <div id="nexpos-print-root" ref={printRootRef} aria-hidden="true">
            {printMode === 'both' ? (
              <div
                id="kot-and-bill-print-template"
                className={`thermal-receipt-sheet ${thermalSizeClass} bg-white font-mono text-xs text-black leading-tight`}
              >
                <KOTTicketContent {...kotTemplateProps} />
                <div style={{ pageBreakBefore: 'always', breakBefore: 'page', marginTop: '6mm', paddingTop: '4mm', borderTop: '1px dashed #000' }} />
                <CustomerBillContent {...customerBillProps} />
              </div>
            ) : printMode === 'kot' ? (
              <div
                id="kot-print-template"
                className={`thermal-receipt-sheet ${thermalSizeClass} bg-white font-mono text-xs text-black leading-tight`}
              >
                <KOTTicketContent {...kotTemplateProps} />
              </div>
            ) : (
              <div
                id="customer-bill-print-template"
                className={`thermal-receipt-sheet ${thermalSizeClass} bg-white font-mono text-xs text-black leading-tight`}
              >
                <CustomerBillContent {...customerBillProps} />
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 overflow-y-auto no-print"
        onClick={onClose}
      >
        <div
          className="flex w-full max-w-md max-h-[94vh] flex-col overflow-hidden rounded-lg bg-white shadow-xl my-auto border border-slate-200"
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
        >
          {/* Modal Controls (Preview Switcher) */}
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

            {/* Ticket Type Switcher: Respects Dine In vs Final Bill print separation */}
            {(allowKotPrint || allowBillPrint) && (
            <div className="flex items-center rounded-md border border-slate-300 bg-white p-0.5 gap-1">
              {allowKotPrint && (
              <button
                type="button"
                onClick={() => setTicketMode('kot')}
                className={`flex-1 cursor-pointer rounded py-1.5 text-xs font-medium transition-colors ${
                  ticketMode === 'kot'
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {kotOverride ? 'New Items KOT' : 'Kitchen Ticket (KOT)'}
              </button>
              )}
              {allowBillPrint && (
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
              )}
            </div>
            )}
          </div>

          {/* On-Screen Preview Section */}
          <div
            data-preview-mode={ticketMode}
            className={`flex-1 overflow-y-auto bg-white p-5 font-mono text-xs text-black leading-tight mx-auto w-full ${
              paperSize === '58mm' ? 'max-w-[270px]' : paperSize === '88mm' ? 'max-w-[390px]' : 'max-w-[360px]'
            }`}
          >
            {ticketMode === 'kot' ? (
              <KOTTicketContent {...kotTemplateProps} />
            ) : (
              <CustomerBillContent {...customerBillProps} />
            )}
          </div>

          {/* Modal Actions: Dedicated KOT Print, Share KOT, Customer Bill Print, and Done */}
          <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50 p-3 no-print">
            <div className="flex flex-wrap gap-2">
              {allowKotPrint && (
              <button
                type="button"
                id="btn-print-kot"
                className="flex-1 min-w-[115px] cursor-pointer min-h-[44px] sm:min-h-0 h-11 sm:h-9 rounded-md bg-slate-900 px-3 text-xs font-medium text-white transition-colors hover:bg-slate-800 shadow-2xs"
                onClick={() => triggerPrint('kot')}
              >
                Print KOT
              </button>
              )}
              {allowBillPrint && (
              <button
                type="button"
                id="btn-print-customer-bill"
                className="flex-1 min-w-[130px] cursor-pointer min-h-[44px] sm:min-h-0 h-11 sm:h-9 rounded-md bg-orange-500 px-3 text-xs font-medium text-white transition-colors hover:bg-orange-600 shadow-2xs"
                onClick={() => triggerPrint('receipt')}
              >
                Print Customer Bill
              </button>
              )}
              {initialMode === 'both' && allowKotPrint && allowBillPrint && (
              <button
                type="button"
                className="flex-1 min-w-[130px] cursor-pointer min-h-[44px] sm:min-h-0 h-11 sm:h-9 rounded-md bg-emerald-600 px-3 text-xs font-medium text-white transition-colors hover:bg-emerald-700 shadow-2xs"
                onClick={() => triggerPrint('both')}
              >
                Print Both
              </button>
              )}
              <button
                type="button"
                className="w-full sm:w-auto cursor-pointer min-h-[44px] sm:min-h-0 h-11 sm:h-9 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 shadow-2xs"
                onClick={onNewOrder || onClose}
              >
                Done / Next Order
              </button>
            </div>

            {allowKotPrint && ticketMode === 'kot' && kotShareText && (
              <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-slate-200">
                <span className="text-[11px] font-semibold text-slate-500 mr-1">Share KOT:</span>
                <button
                  type="button"
                  id="btn-share-kot-whatsapp"
                  onClick={handleWhatsAppShare}
                  className="flex-1 min-w-[115px] cursor-pointer min-h-[44px] sm:min-h-0 h-11 sm:h-8 rounded-md bg-emerald-600 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 shadow-2xs"
                >
                  WhatsApp Share
                </button>
                <button
                  type="button"
                  id="btn-copy-kot-details"
                  onClick={handleCopyKot}
                  className="flex-1 min-w-[115px] cursor-pointer min-h-[44px] sm:min-h-0 h-11 sm:h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 shadow-2xs"
                >
                  {kotCopied ? 'KOT Copied!' : 'Copy KOT Details'}
                </button>
                {canUseNativeShare() && (
                  <button
                    type="button"
                    id="btn-share-kot-native"
                    onClick={() =>
                      shareKotNative(order, kotOverride, {
                        restaurantName: businessName,
                        waiterName,
                      })
                    }
                    className="flex-1 min-w-[100px] cursor-pointer min-h-[44px] sm:min-h-0 h-11 sm:h-8 rounded-md bg-orange-500 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-orange-600 shadow-2xs"
                  >
                    Share Sheet
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {printPortal}
    </>
  );
}
