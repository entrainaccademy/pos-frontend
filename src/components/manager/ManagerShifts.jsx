import React, { useState, useEffect } from 'react';
import { fetchCurrentShift, openShift, closeShift } from '../../services/api';

export default function ManagerShifts({ token }) {
  const [currentShift, setCurrentShift] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);

  // Form states
  const [openingCash, setOpeningCash] = useState(2000);
  const [actualClosingCash, setActualClosingCash] = useState('');
  const [closingNotes, setClosingNotes] = useState('');

  const loadShift = async () => {
    setIsLoading(true);
    try {
      const data = await fetchCurrentShift(token);
      setCurrentShift(data);
      if (data) {
        setActualClosingCash(String(data.expectedCash || data.openingCash || 2000));
      }
    } catch (err) {
      console.warn('Failed to load shift:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadShift();
  }, [token]);

  const handleOpenShift = async (e) => {
    e.preventDefault();
    try {
      await openShift({ openingCash: Number(openingCash) }, token);
      setShowOpenModal(false);
      loadShift();
    } catch (err) {
      alert(err.message || 'Failed to open shift');
    }
  };

  const handleCloseShift = async (e) => {
    e.preventDefault();
    try {
      await closeShift(
        {
          id: currentShift?._id,
          actualCash: Number(actualClosingCash),
          notes: closingNotes,
        },
        token
      );
      setShowCloseModal(false);
      loadShift();
    } catch (err) {
      alert(err.message || 'Failed to close shift');
    }
  };

  return (
    <div className="flex flex-col gap-5 text-slate-800">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Shift &amp; Cash Drawer Reconciliation
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit register opening cash, cash sales, cash refunds, and close daily shifts with discrepancy checks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!currentShift ? (
            <button
              type="button"
              onClick={() => setShowOpenModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 px-3.5 py-1.5 text-xs font-medium text-white shadow-2xs hover:bg-orange-600 transition-colors"
            >
              <span>Open New Shift</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowCloseModal(true)}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white shadow-2xs hover:bg-slate-800 transition-colors"
            >
              <span>Reconcile &amp; Close Shift</span>
            </button>
          )}
        </div>
      </div>

      {/* Current Active Shift Card */}
      {currentShift ? (
        <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Active Shift: {currentShift.shiftNumber}
                </h3>
                <p className="text-xs text-slate-500">
                  Opened at {new Date(currentShift.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} by {currentShift.cashierName}
                </p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-medium text-[10px] uppercase tracking-wider">
              {currentShift.status}
            </span>
          </div>

          {/* Cash Drawer Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
            <div className="bg-slate-50 p-3 rounded-md border border-slate-200">
              <span className="text-[10px] font-medium text-slate-500 uppercase">Opening Drawer Cash</span>
              <p className="text-xl font-bold font-mono text-slate-900 mt-0.5">₹{currentShift.openingCash.toLocaleString('en-IN')}</p>
            </div>
            <div className="bg-slate-50 p-3 rounded-md border border-slate-200">
              <span className="text-[10px] font-medium text-slate-500 uppercase">Cash Sales Collected</span>
              <p className="text-xl font-bold font-mono text-emerald-600 mt-0.5">+₹{currentShift.cashSales.toLocaleString('en-IN')}</p>
            </div>
            <div className="bg-slate-50 p-3 rounded-md border border-slate-200">
              <span className="text-[10px] font-medium text-slate-500 uppercase">Cash Expenses Payout</span>
              <p className="text-xl font-bold font-mono text-red-600 mt-0.5">-₹{currentShift.cashExpenses.toLocaleString('en-IN')}</p>
            </div>
            <div className="bg-orange-50/30 p-3 rounded-md border border-orange-200">
              <span className="text-[10px] font-semibold text-orange-700 uppercase">Expected Closing Cash</span>
              <p className="text-xl font-bold font-mono text-slate-900 mt-0.5">₹{currentShift.expectedCash.toLocaleString('en-IN')}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg p-10 text-center border border-slate-200 shadow-2xs text-slate-500">
          <p className="text-sm font-semibold text-slate-800">No Shift Currently Open</p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Open a register shift with starting drawer cash to begin tracking cash sales and disbursements.
          </p>
          <button
            type="button"
            onClick={() => setShowOpenModal(true)}
            className="mt-3 px-4 h-8 rounded-md bg-orange-500 text-white font-medium text-xs hover:bg-orange-600 shadow-2xs transition-colors cursor-pointer"
          >
            Open Shift Now
          </button>
        </div>
      )}

      {/* Open Shift Modal */}
      {showOpenModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg p-5 w-full max-w-md shadow-xl border border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Open New Cash Register Shift</h3>
            <form onSubmit={handleOpenShift} className="space-y-3 text-xs">
              <div>
                <label className="font-medium text-slate-700 block mb-1">Opening Cash Balance (₹)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={openingCash}
                  onChange={(e) => setOpeningCash(e.target.value)}
                  className="w-full h-8 bg-white border border-slate-300 rounded-md px-2.5 text-xs font-bold font-mono text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">Starting drawer float for giving change.</span>
              </div>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowOpenModal(false)}
                  className="px-3 h-8 rounded-md text-slate-600 hover:bg-slate-100 font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 h-8 rounded-md bg-orange-500 text-white font-medium hover:bg-orange-600 shadow-2xs transition-colors cursor-pointer"
                >
                  Confirm &amp; Open Shift
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Close Shift Modal */}
      {showCloseModal && currentShift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg p-5 w-full max-w-md shadow-xl border border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900 mb-1">Close Shift Reconciliation</h3>
            <p className="text-xs text-slate-500 mb-3">Count the physical cash in drawer and record actual total.</p>
            <form onSubmit={handleCloseShift} className="space-y-3 text-xs">
              <div className="bg-slate-50 p-2.5 rounded-md border border-slate-200 flex justify-between font-medium">
                <span className="text-slate-600">Expected Drawer Total:</span>
                <span className="text-slate-900 font-bold font-mono">₹{currentShift.expectedCash}</span>
              </div>
              <div>
                <label className="font-medium text-slate-700 block mb-1">Actual Counted Cash (₹)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={actualClosingCash}
                  onChange={(e) => setActualClosingCash(e.target.value)}
                  className="w-full h-8 bg-white border border-slate-300 rounded-md px-2.5 text-xs font-bold font-mono text-slate-900 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>
              {actualClosingCash && (
                <div className="text-xs font-medium flex justify-between pt-1">
                  <span className="text-slate-600">Difference / Discrepancy:</span>
                  <span className={`font-mono font-bold ${Number(actualClosingCash) - currentShift.expectedCash === 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    ₹{Number(actualClosingCash) - currentShift.expectedCash}
                  </span>
                </div>
              )}
              <div>
                <label className="font-medium text-slate-700 block mb-1">Notes / Discrepancy Reason</label>
                <input
                  type="text"
                  placeholder="Optional notes on cash count..."
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  className="w-full h-8 bg-white border border-slate-300 rounded-md px-2.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 font-normal"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCloseModal(false)}
                  className="px-3 h-8 rounded-md text-slate-600 hover:bg-slate-100 font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-3 h-8 rounded-md bg-slate-900 text-white font-medium hover:bg-slate-800 shadow-2xs transition-colors cursor-pointer"
                >
                  Approve &amp; Close Shift
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
