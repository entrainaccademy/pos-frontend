import React, { useState, useEffect } from 'react';
import { fetchManagerReports } from '../../services/api';
import { getKolkataTodayString, getKolkataYesterdayString } from '../../utils/dateUtils';

const REPORT_TYPES = [
  { id: 'daily_sales', label: '1. Daily Sales' },
  { id: 'weekly_sales', label: '2. Weekly Sales' },
  { id: 'monthly_sales', label: '3. Monthly Sales' },
  { id: 'custom_date', label: '4. Custom Date Range' },
  { id: 'product_wise', label: '5. Product-Wise Sales' },
  { id: 'category_wise', label: '6. Category-Wise Sales' },
  { id: 'payment_method', label: '7. Payment Method' },
  { id: 'cashier_wise', label: '8. Cashier-Wise Sales' },
  { id: 'discounts', label: '9. Discounts' },
  { id: 'refunds_cancellations', label: '10. Refunds & Cancellations' },
  { id: 'tax_gst', label: '11. Tax / GST' },
  { id: 'profit_loss', label: '12. Profit & Loss' },
  { id: 'hourly_sales', label: '13. Hourly Sales' },
  { id: 'order_history', label: '14. Order History' },
  { id: 'aov_metrics', label: '15. Average Order Value' },
];

export default function ManagerReports({ token }) {
  const [selectedType, setSelectedType] = useState('daily_sales');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const [reportData, setReportData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadReport = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchManagerReports(
        {
          type: selectedType,
          startDate,
          endDate,
          paymentMethod,
        },
        token
      );
      setReportData(data);
    } catch (err) {
      setError(err.message || 'Failed to generate report');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [selectedType, startDate, endDate, paymentMethod, token]);

  const handleExportCSV = () => {
    if (!reportData || !reportData.rows || reportData.rows.length === 0) return;
    const rows = reportData.rows;
    const headers = Object.keys(rows[0]).join(',');
    const csvContent = [
      headers,
      ...rows.map((row) =>
        Object.values(row)
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${selectedType}_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex flex-col gap-5 text-slate-800">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Store Sales &amp; Financial Reports
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit transactions, export spreadsheets, and reconcile collected payments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={!reportData || !reportData.rows?.length}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-white border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shadow-2xs transition-colors disabled:opacity-50"
          >
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 px-3.5 py-1.5 text-xs font-medium text-white shadow-2xs hover:bg-orange-600 transition-colors"
          >
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Report Type Selector Pills */}
      <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-2xs">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-2">
          Select Report Type:
        </span>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.id}
              type="button"
              onClick={() => setSelectedType(rt.id)}
              className={`cursor-pointer shrink-0 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                selectedType === rt.id
                  ? 'bg-orange-500 text-white font-semibold shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {rt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Date & Filter Controls */}
      <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setStartDate(getKolkataTodayString());
              setEndDate(getKolkataTodayString());
            }}
            className="cursor-pointer px-2.5 h-7 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 font-medium text-slate-700"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => {
              setStartDate(getKolkataYesterdayString());
              setEndDate(getKolkataYesterdayString());
            }}
            className="cursor-pointer px-2.5 h-7 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 font-medium text-slate-700"
          >
            Yesterday
          </button>
          <div className="flex items-center gap-1 pl-1">
            <span className="text-slate-500 font-medium">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-white border border-slate-300 rounded h-7 px-2 text-xs text-slate-800 outline-none font-medium"
            />
          </div>
          <div className="flex items-center gap-1">
            <span className="text-slate-500 font-medium">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-white border border-slate-300 rounded h-7 px-2 text-xs text-slate-800 outline-none font-medium"
            />
          </div>
          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="text-orange-600 font-medium hover:underline text-xs ml-1 cursor-pointer"
            >
              Clear Filter
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-500 font-medium">Payment:</span>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="bg-white border border-slate-300 rounded h-7 px-2 text-xs text-slate-800 outline-none font-medium"
          >
            <option value="All">All Methods</option>
            <option value="UPI">UPI</option>
            <option value="Cash">Cash</option>
            <option value="Card">Card</option>
          </select>
        </div>
      </div>

      {/* Summary KPI Cards for Report */}
      {reportData?.summary && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-2xs">
            <span className="text-[10px] font-medium text-slate-500 uppercase">Gross Sales</span>
            <p className="text-base font-bold font-mono text-slate-900 mt-0.5">
              ₹{reportData.summary.grossSales.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-2xs">
            <span className="text-[10px] font-medium text-slate-500 uppercase">Discounts</span>
            <p className="text-base font-bold font-mono text-emerald-600 mt-0.5">
              -₹{reportData.summary.discounts.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-2xs">
            <span className="text-[10px] font-medium text-slate-500 uppercase">Taxes (GST)</span>
            <p className="text-base font-bold font-mono text-slate-700 mt-0.5">
              ₹{reportData.summary.taxes.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-2xs">
            <span className="text-[10px] font-medium text-slate-500 uppercase">Net Sales</span>
            <p className="text-base font-bold font-mono text-orange-600 mt-0.5">
              ₹{reportData.summary.netSales.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-2xs">
            <span className="text-[10px] font-medium text-slate-500 uppercase">Refunds</span>
            <p className="text-base font-bold font-mono text-red-600 mt-0.5">
              ₹{reportData.summary.refunds.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="bg-white rounded-lg p-3 border border-slate-200 shadow-2xs">
            <span className="text-[10px] font-medium text-slate-500 uppercase">Orders</span>
            <p className="text-base font-bold font-mono text-slate-900 mt-0.5">
              {reportData.summary.orderCount}
            </p>
          </div>
        </div>
      )}

      {/* Interactive Report Table */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center text-slate-500">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-orange-500 border-t-transparent mx-auto mb-2" />
            <p className="text-xs font-medium">Generating report data...</p>
          </div>
        ) : error ? (
          <div className="py-12 text-center text-red-600">
            <p className="text-xs font-semibold">{error}</p>
          </div>
        ) : !reportData || !reportData.rows || reportData.rows.length === 0 ? (
          <div className="py-16 text-center text-slate-500">
            <p className="text-sm font-semibold text-slate-800">No records found for this period</p>
            <p className="text-xs text-slate-400 mt-1">Try broadening your date filter or clearing constraints.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                  {Object.keys(reportData.rows[0]).map((col) => (
                    <th key={col} className="px-3.5 py-2.5 capitalize">
                      {col.replace(/([A-Z])/g, ' $1')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-normal">
                {reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                    {Object.entries(row).map(([k, v], cellIdx) => (
                      <td key={cellIdx} className="px-3.5 py-2.5">
                        {typeof v === 'number' && (k.toLowerCase().includes('sales') || k.toLowerCase().includes('total') || k.toLowerCase().includes('amount') || k.toLowerCase().includes('revenue') || k.toLowerCase().includes('gross') || k.toLowerCase().includes('net') || k.toLowerCase().includes('discount') || k.toLowerCase().includes('tax') || k.toLowerCase().includes('cash') || k.toLowerCase().includes('upi') || k.toLowerCase().includes('card'))
                          ? `₹${v.toLocaleString('en-IN')}`
                          : String(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
