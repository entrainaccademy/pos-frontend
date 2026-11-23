import { useState, useEffect } from 'react';
import { fetchFilteredOrders } from '../services/api';
import {
  getKolkataTodayString,
  getKolkataYesterdayString,
  getKolkataDayRangeISO,
  formatKolkataDateTime,
} from '../utils/dateUtils';
import AdminOrderDetailsModal from './AdminOrderDetailsModal';

export default function AdminOrdersList({ onSelectOrderToReprint }) {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);

  // Filter states
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedServiceType, setSelectedServiceType] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Order Details Modal
  const [inspectingOrder, setInspectingOrder] = useState(null);

  const loadOrders = async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      let startISO;
      let endISO;
      if (selectedDate) {
        const range = getKolkataDayRangeISO(selectedDate);
        startISO = range.startISO;
        endISO = range.endISO;
      }

      const data = await fetchFilteredOrders({
        startDate: startISO,
        endDate: endISO,
        status: selectedStatus !== 'All' ? selectedStatus : undefined,
        serviceType: selectedServiceType !== 'All' ? selectedServiceType : undefined,
        search: searchQuery.trim() || undefined,
        limit: 300,
      });

      // Filter to completed/paid orders and sort newest first
      const sorted = (data || []).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setOrders(sorted);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load order history.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [selectedDate, selectedStatus, selectedServiceType]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadOrders();
  };

  const handleResetFilters = () => {
    setSelectedDate('');
    setSelectedStatus('All');
    setSelectedServiceType('All');
    setSearchQuery('');
  };

  const handleSetToday = () => {
    setSelectedDate(getKolkataTodayString());
  };

  const handleSetYesterday = () => {
    setSelectedDate(getKolkataYesterdayString());
  };

  const totalFilteredSales = orders.reduce(
    (sum, ord) => sum + (Number(ord.total) || 0),
    0
  );

  return (
    <div className="flex flex-col gap-6 text-[#2C1810]">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div>
          <h2 className="text-lg font-black text-[#2C1810]">All Orders &amp; Audit Log</h2>
          <p className="text-xs font-semibold text-[#7A6455]">
            Historical audit log of customer transactions in Indian Standard Time (Asia/Kolkata)
          </p>
        </div>

        <button
          type="button"
          onClick={loadOrders}
          disabled={isLoading}
          className="cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#EADBCE] bg-white px-4 py-2 text-xs font-bold text-[#7A6455] shadow-2xs transition-all hover:bg-[#F7EFE6] hover:text-[#2C1810] active:scale-95 disabled:opacity-50 w-full sm:w-auto"
        >
          <span className={isLoading ? 'animate-spin' : ''}>🔄</span>
          <span>Refresh Orders</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3.5 rounded-3xl border border-[#EADBCE] bg-white p-4 sm:p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search Form */}
          <form onSubmit={handleSearchSubmit} className="relative w-full sm:min-w-[260px] sm:flex-1">
            <span className="absolute left-3.5 top-2.5 text-xs text-[#7A6455]">🔍</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order # (e.g. LBN-1001) or Token..."
              className="w-full rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] py-2 pl-9 pr-16 text-xs font-bold text-[#2C1810] outline-none focus:border-[#C68B59] focus:bg-white"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1.5 cursor-pointer rounded-xl bg-[#C68B59] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#B37947]"
            >
              Search
            </button>
          </form>

          {/* Date Picker & Presets */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="flex-1 sm:flex-none rounded-xl border border-[#EADBCE] bg-[#FAF7F2] px-3 py-1.5 text-xs font-bold text-[#2C1810] outline-none focus:border-[#C68B59]"
            />
            <button
              type="button"
              onClick={handleSetToday}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                selectedDate === getKolkataTodayString()
                  ? 'bg-[#C68B59] text-white shadow-2xs'
                  : 'border border-[#EADBCE] bg-[#FAF7F2] text-[#7A6455] hover:bg-[#F7EFE6]'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleSetYesterday}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                selectedDate === getKolkataYesterdayString()
                  ? 'bg-[#C68B59] text-white shadow-2xs'
                  : 'border border-[#EADBCE] bg-[#FAF7F2] text-[#7A6455] hover:bg-[#F7EFE6]'
              }`}
            >
              Yesterday
            </button>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate('')}
                className="cursor-pointer text-xs font-bold text-[#A2622F] hover:underline"
              >
                Clear Date
              </button>
            )}
          </div>
        </div>

        {/* Status & Dining Mode Selectors */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F0EAE1] pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {/* Status Selector */}
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-[#7A6455]">Status:</span>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="cursor-pointer rounded-xl border border-[#EADBCE] bg-[#FAF7F2] px-2.5 py-1 text-xs font-bold text-[#2C1810] outline-none"
              >
                <option value="All">All Statuses</option>
                <option value="PAID">PAID</option>
                <option value="CONFIRMED">CONFIRMED</option>
              </select>
            </div>

            {/* Service Type Selector */}
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-[#7A6455]">Mode:</span>
              <select
                value={selectedServiceType}
                onChange={(e) => setSelectedServiceType(e.target.value)}
                className="cursor-pointer rounded-xl border border-[#EADBCE] bg-[#FAF7F2] px-2.5 py-1 text-xs font-bold text-[#2C1810] outline-none"
              >
                <option value="All">All Dining Modes</option>
                <option value="Takeaway">🛍️ Takeaway</option>
                <option value="Dine in">🍽️ Dine In</option>
              </select>
            </div>

            {(selectedDate || selectedStatus !== 'All' || selectedServiceType !== 'All' || searchQuery) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="cursor-pointer font-bold text-[#A2622F] hover:underline"
              >
                Reset All Filters
              </button>
            )}
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-3 font-bold text-[#7A6455]">
            <span>
              Orders: <strong className="text-[#2C1810]">{orders.length}</strong>
            </span>
            <span>•</span>
            <span>
              Filtered Sales: <strong className="text-[#A2622F]">₹{totalFilteredSales.toLocaleString('en-IN')}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Error State */}
      {errorMessage && (
        <div className="flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-bold text-red-800">
          <span>⚠️ {errorMessage}</span>
          <button type="button" onClick={loadOrders} className="cursor-pointer underline">
            Retry
          </button>
        </div>
      )}

      {/* Orders Table Container */}
      <div className="rounded-3xl border border-[#EADBCE] bg-white shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="flex flex-col items-center gap-2">
              <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#C68B59] border-t-transparent" />
              <p className="text-xs font-bold text-[#7A6455]">Loading orders...</p>
            </div>
          </div>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-14 text-center">
            <span className="text-4xl mb-2">🔍</span>
            <h3 className="text-sm font-black text-[#2C1810]">No orders match your filter criteria</h3>
            <p className="mt-1 text-xs font-medium text-[#7A6455]">
              Try selecting a different date range or resetting search query.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#EADBCE] bg-[#F7EFE6]/70 text-[11px] font-black uppercase tracking-wider text-[#7A6455]">
                  <th className="py-3 px-4">Order # &amp; Token</th>
                  <th className="py-3 px-4">Date &amp; Time (IST)</th>
                  <th className="py-3 px-4">Dining Mode</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Items Summary</th>
                  <th className="py-3 px-4 text-right">Total Bill</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE1]">
                {orders.map((ord) => (
                  <tr key={ord.id || ord._id} className="transition-colors hover:bg-[#FAF7F2]">
                    {/* Order # and Token */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-black text-[#2C1810]">{ord.orderNumber}</div>
                      <div className="text-[11px] font-bold text-[#A2622F]">{ord.pickupToken}</div>
                    </td>

                    {/* Date and Time */}
                    <td className="py-3.5 px-4 text-[#7A6455] whitespace-nowrap">
                      <div className="font-bold text-[#2C1810]">
                        {formatKolkataDateTime(ord.createdAt)}
                      </div>
                    </td>

                    {/* Dining Mode */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                          ord.serviceType === 'Dine in'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-blue-100 text-blue-900'
                        }`}
                      >
                        {ord.serviceType === 'Dine in'
                          ? `🍽️ Dine In (${ord.tableNumber || 'Table'})`
                          : '🛍️ Takeaway'}
                      </span>
                    </td>

                    {/* Payment Method */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-bold text-[#2C1810]">{ord.paymentMethod}</span>
                      {ord.paymentMethod === 'Cash' && ord.changeDue > 0 && (
                        <div className="text-[10px] text-[#7A6455]">Change: ₹{ord.changeDue}</div>
                      )}
                    </td>

                    {/* Items */}
                    <td className="py-3.5 px-4">
                      <div className="max-w-[200px] truncate font-bold text-[#2C1810]">
                        {(ord.items || [])
                          .map((i) => `${i.quantity}x ${i.name}`)
                          .join(', ')}
                      </div>
                      <div className="text-[10px] text-[#7A6455]">
                        {(ord.items || []).reduce((acc, i) => acc + (i.quantity || 1), 0)} items total
                      </div>
                    </td>

                    {/* Total */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="text-sm font-black text-[#2C1810]">₹{ord.total}</div>
                      {ord.discount > 0 && (
                        <div className="text-[10px] font-bold text-emerald-700">
                          -₹{ord.discount} off
                        </div>
                      )}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-black text-emerald-800 border border-emerald-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                        {ord.orderStatus || ord.paymentStatus || 'PAID'}
                      </span>
                    </td>

                    {/* Action */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectingOrder(ord)}
                          className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-[#EADBCE] bg-white px-2.5 py-1 text-xs font-bold text-[#7A6455] hover:border-[#C68B59] hover:text-[#2C1810] active:scale-95 shadow-2xs transition-all"
                        >
                          <span>👁️</span>
                          <span>Details</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectOrderToReprint(ord)}
                          className="cursor-pointer inline-flex items-center gap-1 rounded-xl bg-[#F7EFE6] border border-[#EADBCE] px-2.5 py-1 text-xs font-bold text-[#A2622F] hover:bg-[#C68B59] hover:text-white active:scale-95 shadow-2xs transition-all"
                        >
                          <span>🖨️</span>
                          <span>KOT</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Details Modal */}
      <AdminOrderDetailsModal
        order={inspectingOrder}
        isOpen={!!inspectingOrder}
        onClose={() => setInspectingOrder(null)}
        onReprintKOT={onSelectOrderToReprint}
      />
    </div>
  );
}
