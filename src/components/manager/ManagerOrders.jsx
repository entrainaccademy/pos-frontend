import React from 'react';
import AdminOrdersList from '../AdminOrdersList';

export default function ManagerOrders({ onSelectOrderToReprint, token }) {
  return (
    <div className="flex flex-col gap-4 text-slate-800">
      <div className="border-b border-slate-200 pb-3">
        <h2 className="text-xl font-bold text-slate-900 tracking-tight">
          Orders &amp; POS Billing Audit
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Monitor counter transactions, review kitchen notes, and reprint thermal kitchen tickets
        </p>
      </div>

      <AdminOrdersList token={token} onSelectOrderToReprint={onSelectOrderToReprint} />
    </div>
  );
}
