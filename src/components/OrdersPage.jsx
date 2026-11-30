import React from 'react';
import AdminOrdersList from './AdminOrdersList';

export default function OrdersPage({ onSwitchToPOS, onSelectOrderToReprint }) {
  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[#F4F5F7] p-4 sm:p-6 lg:p-8">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onSwitchToPOS}
            className="cursor-pointer inline-flex items-center gap-2 rounded-2xl bg-white border border-slate-200 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 shadow-2xs hover:bg-slate-50 hover:border-slate-300 active:scale-95 transition-all"
            title="Return to Cashier Counter"
          >
            <span>←</span>
            <span>Back to POS Counter</span>
          </button>

          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <span>Orders &amp; Receipts</span>
              <span className="rounded-xl bg-orange-50 text-orange-600 px-2.5 py-0.5 text-xs font-bold border border-orange-200">
                Audit Log
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Review transaction history, inspect kitchen notes, and reprint thermal receipts
            </p>
          </div>
        </div>
      </div>

      {/* Orders List Content */}
      <div className="flex-1">
        <AdminOrdersList onSelectOrderToReprint={onSelectOrderToReprint} />
      </div>
    </div>
  );
}
