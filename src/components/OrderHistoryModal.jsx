export default function OrderHistoryModal({
  orders,
  onSelectOrderToReprint,
  onClose,
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-3 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-3xl max-h-[90vh] flex-col overflow-hidden rounded-lg bg-white shadow-xl my-auto border border-slate-200 select-none"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Toolbar */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-3.5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Recent Orders &amp; Reprint KOT
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review completed orders and reprint thermal kitchen tickets
            </p>
          </div>
          <button
            type="button"
            className="cursor-pointer text-xs text-slate-400 hover:text-slate-700 p-1 rounded hover:bg-slate-100 transition-colors"
            onClick={onClose}
            title="Close dialog"
          >
            ✕
          </button>
        </div>

        {/* List Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {orders.length === 0 ? (
            <div className="py-16 text-center text-slate-500">
              <p className="text-sm font-semibold text-slate-800">No completed orders yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Complete an order on the POS counter to generate and reprint KOT tickets here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-slate-200 bg-white">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2.5">Order #</th>
                    <th className="px-3 py-2.5">Pickup Token</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Time</th>
                    <th className="px-3 py-2.5">Items</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                    <th className="px-3 py-2.5">Payment</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((ord) => {
                    const timeStr = new Date(
                      ord.createdAt || Date.now()
                    ).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    const itemCount = (ord.items || []).reduce(
                      (sum, it) => sum + (it.quantity || 1),
                      0
                    );

                    return (
                      <tr key={ord.id || ord._id} className="transition-colors hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-bold text-slate-900">
                          {ord.orderNumber}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-700">
                          {ord.pickupToken}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="inline-block rounded px-2 py-0.5 text-[10px] font-medium border border-slate-200 bg-slate-100 text-slate-700">
                            {ord.serviceType === 'Dine in'
                              ? `Dine In (${ord.tableNumber || 'Table'})`
                              : 'Takeaway'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-500">{timeStr}</td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {itemCount} items
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                          ₹{ord.total}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {ord.paymentMethod}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            className="cursor-pointer inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                            onClick={() => onSelectOrderToReprint(ord)}
                          >
                            Reprint KOT
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
