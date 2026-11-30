import React, { useState, useEffect } from 'react';
import { fetchExpenses, createExpense, deleteExpense } from '../../services/api';

const EXPENSE_CATEGORIES = [
  'Staff Salary',
  'Rent',
  'Electricity',
  'Water',
  'Raw Materials',
  'Maintenance',
  'Transportation',
  'Packaging',
  'Marketing',
  'Other Expenses',
];

export default function ManagerExpenses({ token }) {
  const [expenses, setExpenses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Raw Materials');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [notes, setNotes] = useState('');

  const loadExpenses = async () => {
    setIsLoading(true);
    try {
      const data = await fetchExpenses(token);
      setExpenses(data);
    } catch (err) {
      console.warn('Failed to load expenses:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, [token]);

  const handleCreateExpense = async (e) => {
    e.preventDefault();
    if (!title.trim() || !amount) return;
    try {
      await createExpense(
        {
          title: title.trim(),
          category,
          amount: Number(amount),
          paymentMethod,
          notes: notes.trim(),
        },
        token
      );
      setShowAddModal(false);
      setTitle('');
      setAmount('');
      setNotes('');
      loadExpenses();
    } catch (err) {
      alert(err.message || 'Failed to record expense');
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!window.confirm('Delete this expense record?')) return;
    try {
      await deleteExpense(id, token);
      loadExpenses();
    } catch (err) {
      alert(err.message || 'Failed to delete expense');
    }
  };

  const totalExpenseSum = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  return (
    <div className="flex flex-col gap-5 text-slate-800">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Store Expense Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track daily store disbursements, utility payouts, raw material costs, and packaging.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 px-3.5 py-1.5 text-xs font-medium text-white shadow-2xs hover:bg-orange-600 transition-colors"
        >
          <span>Record New Expense</span>
        </button>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 uppercase">Total Expenses Recorded</span>
          <p className="text-xl font-bold font-mono text-red-600 mt-1">₹{totalExpenseSum.toLocaleString('en-IN')}</p>
        </div>
        <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 uppercase">Expense Records</span>
          <p className="text-xl font-bold font-mono text-slate-900 mt-1">{expenses.length}</p>
        </div>
        <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-medium text-slate-500 uppercase">Primary Category</span>
          <p className="text-xl font-bold text-slate-800 mt-1">Raw Materials</p>
        </div>
      </div>

      {/* Expense List Table */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider">Expenses Log</h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                <th className="px-3.5 py-2.5">Expense Title</th>
                <th className="px-3.5 py-2.5">Category</th>
                <th className="px-3.5 py-2.5">Date</th>
                <th className="px-3.5 py-2.5">Method</th>
                <th className="px-3.5 py-2.5">Recorded By</th>
                <th className="px-3.5 py-2.5 text-right">Amount</th>
                <th className="px-3.5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-normal">
              {expenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-400">
                    No expense records found.
                  </td>
                </tr>
              ) : (
                expenses.map((exp) => (
                  <tr key={exp._id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-2.5">
                      <span className="font-semibold text-slate-900 block">{exp.title}</span>
                      {exp.notes && <span className="text-[10px] text-slate-500">{exp.notes}</span>}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium text-[10px] border border-slate-200">
                        {exp.category}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">{new Date(exp.date).toLocaleDateString()}</td>
                    <td className="px-3.5 py-2.5 text-slate-700 font-medium">{exp.paymentMethod}</td>
                    <td className="px-3.5 py-2.5 text-slate-500">{exp.recordedBy}</td>
                    <td className="px-3.5 py-2.5 text-right font-bold font-mono text-red-600">
                      ₹{Number(exp.amount).toLocaleString('en-IN')}
                    </td>
                    <td className="px-3.5 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(exp._id)}
                        className="cursor-pointer text-slate-400 hover:text-red-600 transition-colors p-1"
                        title="Delete expense"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Expense Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg p-5 w-full max-w-md shadow-xl border border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Record New Store Expense</h3>
            <form onSubmit={handleCreateExpense} className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">Expense Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Electricity bill for November"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-8 bg-white border border-slate-300 rounded-md px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-normal"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full h-8 bg-white border border-slate-300 rounded-md px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-normal"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-700 block mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full h-8 bg-white border border-slate-300 rounded-md px-2.5 text-xs font-bold font-mono text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">Payment Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full h-8 bg-white border border-slate-300 rounded-md px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-normal"
                >
                  <option value="Cash">Cash (from drawer)</option>
                  <option value="UPI">UPI / NetBanking</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Card">Card</option>
                </select>
              </div>

              <div>
                <label className="font-medium text-slate-700 block mb-1">Notes / Description</label>
                <input
                  type="text"
                  placeholder="Optional notes or invoice ref..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full h-8 bg-white border border-slate-300 rounded-md px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-normal"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 h-8 rounded-md text-slate-600 hover:bg-slate-100 font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 h-8 rounded-md bg-orange-500 text-white font-medium hover:bg-orange-600 shadow-2xs transition-colors cursor-pointer"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
