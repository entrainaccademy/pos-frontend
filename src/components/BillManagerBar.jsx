export default function BillManagerBar({
  openBills,
  activeBillId,
  onSwitchBill,
  onHoldCurrentBill,
  onNewBill,
  onCloseBill,
  onOpenMergeModal,
}) {
  const activeBill = openBills.find((b) => b.id === activeBillId) || openBills[0];
  const canMerge = openBills.length >= 2;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-md px-2.5 py-1.5">
      {/* Scrollable Bill Tabs */}
      <div className="flex min-w-0 w-full sm:w-auto sm:flex-1 items-center gap-1.5 overflow-x-auto py-0.5 scrollbar-none">
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          Bills:
        </span>
        <div className="flex items-center gap-1.5">
          {openBills.map((bill, index) => {
            const isActive = bill.id === activeBillId;
            const itemCount = (bill.cartItems || []).reduce(
              (sum, item) => sum + (item.quantity || 1),
              0
            );
            const billTotal = Math.round(
              (bill.cartItems || []).reduce(
                (sum, item) => sum + item.price * item.quantity,
                0
              ) * 1.05
            );

            return (
              <div
                key={bill.id}
                onClick={() => onSwitchBill(bill.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    onSwitchBill(bill.id);
                  }
                }}
                className={`group flex h-10 cursor-pointer select-none items-center gap-2 rounded-md border px-3 text-xs sm:text-sm whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-orange-500 bg-orange-50/30 font-semibold text-slate-900 shadow-2xs ring-1 ring-orange-500'
                    : bill.isHeld
                    ? 'border-dashed border-amber-300 bg-amber-50/50 text-amber-900 hover:bg-amber-100'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center gap-1">
                  <span className="font-medium">{bill.title || `Bill #${index + 1}`}</span>
                  {bill.isHeld && (
                    <span className="rounded bg-amber-200 px-1 py-0.2 text-[9px] font-bold text-amber-800">
                      HELD
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 border-l border-slate-200 pl-1.5 text-[11px] text-slate-500">
                  <span>{itemCount} items</span>
                  {itemCount > 0 && (
                    <span className="font-semibold font-mono text-slate-900">₹{billTotal}</span>
                  )}
                </div>

                {openBills.length > 1 && (
                  <button
                    type="button"
                    className="ml-0.5 flex h-7 w-7 items-center justify-center rounded text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseBill(bill.id);
                    }}
                    title="Close / Discard bill"
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bill Controls: Hold, New Bill, Merge */}
      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
        {/* Hold or Resume */}
        <button
          type="button"
          onClick={onHoldCurrentBill}
          className={`cursor-pointer inline-flex h-10 items-center gap-1 rounded-md border px-3.5 text-xs sm:text-sm font-medium transition-colors ${
            activeBill?.isHeld
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 active:bg-emerald-200'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100'
          }`}
          title={
            activeBill?.isHeld
              ? 'Resume this held bill for payment'
              : 'Hold this unpaid bill without taking payment'
          }
        >
          <span>{activeBill?.isHeld ? 'Resume' : 'Hold'}</span>
        </button>

        {/* New Bill */}
        <button
          type="button"
          onClick={onNewBill}
          className="cursor-pointer inline-flex h-10 items-center gap-1 rounded-md border border-slate-300 bg-white px-3.5 text-xs sm:text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 active:bg-slate-100"
          title="Open another fresh unpaid bill"
        >
          <span>+ New Bill</span>
        </button>

        {/* Merge Bills */}
        <button
          type="button"
          disabled={!canMerge}
          onClick={onOpenMergeModal}
          className={`cursor-pointer inline-flex h-10 items-center gap-1 rounded-md border px-3.5 text-xs sm:text-sm font-medium transition-colors ${
            canMerge
              ? 'border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100 active:bg-orange-200'
              : 'border-slate-200 bg-slate-100 text-slate-400 opacity-60 cursor-not-allowed'
          }`}
          title={canMerge ? 'Combine two open unpaid bills into one' : 'Requires at least 2 open bills to merge'}
        >
          <span>Merge</span>
        </button>
      </div>
    </div>
  );
}
