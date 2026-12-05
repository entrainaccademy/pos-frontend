import React from 'react';
import AdminOrdersList from './AdminOrdersList';

export default function OrdersPage({ onSwitchToPOS, onOpenTables, onSelectOrderToReprint }) {
  return (
    <div className="flex-1 flex flex-col min-h-screen bg-slate-50 p-4 sm:p-6">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onSwitchToPOS}
            className="cursor-pointer inline-flex items-center gap-1.5 h-10 rounded-md bg-white border border-slate-300 px-3.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 active:bg-slate-100 transition-colors"
            title="Return to Cashier Counter"
          >
            <span>&larr;</span>
            <span>Back to POS</span>
          </button>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                NexPOS Orders &amp; Receipts
              </h1>
              <span className="rounded bg-orange-50 text-orange-700 px-2 py-0.5 text-[10px] font-semibold border border-orange-200">
                Audit Log
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Review transaction history, inspect kitchen notes, and reprint thermal receipts
            </p>
          </div>
        </div>

        {onOpenTables && (
          <button
            type="button"
            onClick={onOpenTables}
            className="cursor-pointer inline-flex items-center gap-1.5 h-10 rounded-md bg-orange-500 hover:bg-orange-600 px-4 text-xs sm:text-sm font-bold text-white transition-colors"
          >
            Dining Tables &amp; Running Orders &rarr;
          </button>
        )}
      </div>

      {/* Orders List Content */}
      <div className="flex-1">
        <AdminOrdersList onSelectOrderToReprint={onSelectOrderToReprint} />
      </div>
    </div>
  );
}
