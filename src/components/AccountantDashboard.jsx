import React, { useState, useEffect } from 'react';
import { fetchSavedOrders, fetchManagerExpenses, fetchManagerStats } from '../services/api';

export default function AccountantDashboard({ user, token, orders: parentOrders = null, onLogout, onOpenProfile, onSwitchToPOS }) {
  const [orders, setOrders] = useState(() => (Array.isArray(parentOrders) ? parentOrders : []));
  const [expenses, setExpenses] = useState([]);
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (Array.isArray(parentOrders) && parentOrders.length > 0) {
      setOrders(parentOrders);
    }
  }, [parentOrders]);

  useEffect(() => {
    async function loadFinances() {
      const hasParentOrders = Array.isArray(parentOrders) && parentOrders.length > 0;
      try {
        const [ords, exps, st] = await Promise.all([
          hasParentOrders ? Promise.resolve(parentOrders) : fetchSavedOrders(token).catch(() => []),
          fetchManagerExpenses(token).catch(() => []),
          fetchManagerStats(token).catch(() => null),
        ]);
        if (ords) setOrders(ords);
        if (exps) setExpenses(exps);
        if (st) setStats(st);
      } catch (err) {
        console.warn('Accountant dashboard error:', err.message);
      } finally {
        setIsLoading(false);
      }
    }
    loadFinances();
  }, [token]);

  // Financial calculations
  const totalGrossSales = orders
    .filter((o) => o.paymentStatus === 'PAID')
    .reduce((sum, o) => sum + (o.totalAmount || o.total || 0), 0);

  const totalTaxCollected = orders
    .filter((o) => o.paymentStatus === 'PAID')
    .reduce((sum, o) => sum + (o.tax || 0), 0);

  const totalExpenses = (expenses || []).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const netEarnings = Math.max(0, totalGrossSales - totalExpenses);

  const cashSales = orders
    .filter((o) => o.paymentStatus === 'PAID' && o.paymentMethod === 'Cash')
    .reduce((sum, o) => sum + (o.totalAmount || o.total || 0), 0);

  const upiSales = orders
    .filter((o) => o.paymentStatus === 'PAID' && o.paymentMethod === 'UPI')
    .reduce((sum, o) => sum + (o.totalAmount || o.total || 0), 0);

  const cardSales = orders
    .filter((o) => o.paymentStatus === 'PAID' && o.paymentMethod === 'Card')
    .reduce((sum, o) => sum + (o.totalAmount || o.total || 0), 0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans select-none">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 sticky top-0 z-30 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-md bg-orange-500 text-white flex items-center justify-center shadow-xs">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-slate-900 tracking-tight">NexPOS Financial &amp; GST Ledger</h1>
              <span className="rounded px-1.5 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold uppercase tracking-wider">
                Accountant Portal
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Accountant: <span className="font-medium text-slate-700">{user?.name || 'Store Accountant'}</span> • Daily Store Reconciliation
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onSwitchToPOS && (
            <button
              type="button"
              onClick={onSwitchToPOS}
              className="rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
            >
              POS Register
            </button>
          )}
          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
            >
              My Profile
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="rounded-md border border-rose-200 bg-white hover:bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-600 transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Accountant Body */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
        {/* KPI Summaries */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Gross Revenue</span>
            <div className="text-xl font-bold text-slate-900">
              ₹{totalGrossSales.toLocaleString()}
            </div>
            <p className="text-[11px] text-slate-400">From {orders.length} total orders</p>
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">GST Tax (5%)</span>
            <div className="text-xl font-bold text-slate-900">
              ₹{totalTaxCollected.toLocaleString()}
            </div>
            <p className="text-[11px] text-slate-400">CGST 2.5% + SGST 2.5%</p>
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Total Expenses</span>
            <div className="text-xl font-bold text-slate-900">
              ₹{totalExpenses.toLocaleString()}
            </div>
            <p className="text-[11px] text-slate-400">{expenses.length} approved vouchers</p>
          </div>

          <div className="bg-white p-3.5 rounded-lg border border-slate-200 shadow-2xs space-y-1">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Net Store Earnings</span>
            <div className="text-xl font-bold text-emerald-600">
              ₹{netEarnings.toLocaleString()}
            </div>
            <p className="text-[11px] text-slate-400">Revenue minus expenses</p>
          </div>
        </div>

        {/* Payment Methods Breakdown */}
        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs space-y-3">
          <h2 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Payment Mode Reconciliation</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <span className="text-xs font-medium text-slate-600">UPI Payments</span>
              <div className="text-lg font-bold text-slate-900 mt-0.5">₹{upiSales.toLocaleString()}</div>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <span className="text-xs font-medium text-slate-600">Cash in Drawer</span>
              <div className="text-lg font-bold text-slate-900 mt-0.5">₹{cashSales.toLocaleString()}</div>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <span className="text-xs font-medium text-slate-600">Card Terminal</span>
              <div className="text-lg font-bold text-slate-900 mt-0.5">₹{cardSales.toLocaleString()}</div>
            </div>
          </div>
        </div>

        {/* Recent Transactions Table */}
        <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-2xs space-y-3">
          <h2 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Recent Settled Invoices</h2>
          <div className="overflow-x-auto rounded-md border border-slate-200 max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200 sticky top-0">
                <tr>
                  <th className="py-2.5 px-3">Order #</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Mode</th>
                  <th className="py-2.5 px-3">Subtotal</th>
                  <th className="py-2.5 px-3">GST Tax</th>
                  <th className="py-2.5 px-3">Total Amount</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.slice(0, 15).map((o) => (
                  <tr key={o._id || o.orderNumber} className="hover:bg-slate-50/60">
                    <td className="py-2 px-3 font-mono font-medium text-slate-800">{o.orderNumber}</td>
                    <td className="py-2 px-3 text-slate-500">{new Date(o.createdAt).toLocaleDateString()}</td>
                    <td className="py-2 px-3 font-medium text-slate-700">{o.paymentMethod || 'Cash'}</td>
                    <td className="py-2 px-3 text-slate-600">₹{o.subtotal || o.total}</td>
                    <td className="py-2 px-3 text-slate-600">₹{o.tax || 0}</td>
                    <td className="py-2 px-3 font-semibold text-slate-900">₹{o.totalAmount || o.total}</td>
                    <td className="py-2 px-3">
                      <span className="rounded px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-medium">
                        {o.paymentStatus || 'PAID'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
