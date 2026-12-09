import { useState, useEffect, useRef } from 'react';
import { fetchFilteredOrders } from '../services/api';
import {
  SOCKET_EVENTS,
  subscribeRealtimeEvents,
  onRealtimeReconnect,
  isRealtimeConnected,
} from '../services/realtime';
import { upsertRealtimeOrder } from '../utils/realtimeSync';
import {
  getKolkataTodayString,
  getKolkataYesterdayString,
  getKolkataDayRangeISO,
  formatKolkataDateTime,
} from '../utils/dateUtils';
import AdminOrderDetailsModal from './AdminOrderDetailsModal';

export default function AdminOrdersList({ token, onSelectOrderToReprint }) {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);

  // Filter states
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedServiceType, setSelectedServiceType] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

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
      }, token);

      const sorted = (data || []).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setOrders(sorted);
      setCurrentPage(1);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load order history.');
    } finally {
      setIsLoading(false);
    }
  };

  const loadOrdersRef = useRef(loadOrders);
  loadOrdersRef.current = loadOrders;

  const filtersRef = useRef({ selectedDate, selectedStatus, selectedServiceType, searchQuery });
  filtersRef.current = { selectedDate, selectedStatus, selectedServiceType, searchQuery };

  useEffect(() => {
    loadOrders();
  }, [selectedDate, selectedStatus, selectedServiceType]);

  // Real-time synchronization (incremental Socket.IO updates + preserved fallback polling)
  useEffect(() => {
    let lastTabSyncAt = 0;
    const triggerLoad = () => loadOrdersRef.current?.();

    const handleSocketOrder = (payload) => {
      const ord = payload?.order || (payload?.orderId || payload?._id ? payload : null);
      const { selectedDate: sd, searchQuery: sq } = filtersRef.current;
      if (ord && (ord._id || ord.id || ord.orderId || ord.orderNumber) && !sd && !sq.trim()) {
        setOrders((prev) => upsertRealtimeOrder(prev, ord));
        return;
      }
      triggerLoad();
    };

    const handleSync = () => triggerLoad();
    const handleStorage = (e) => {
      if (e.key === 'laban_last_order_timestamp') triggerLoad();
    };
    const handleFocusOrVisible = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      if (isRealtimeConnected()) return;
      const now = Date.now();
      if (now - lastTabSyncAt < 1500) return;
      lastTabSyncAt = now;
      triggerLoad();
    };

    const unsubEvents = subscribeRealtimeEvents(
      [
        SOCKET_EVENTS.ORDER_CREATED,
        SOCKET_EVENTS.ORDER_UPDATED,
        SOCKET_EVENTS.ORDER_CANCELLED,
        SOCKET_EVENTS.ORDER_COMPLETED,
        SOCKET_EVENTS.KOT_CREATED,
        SOCKET_EVENTS.KOT_UPDATED,
        SOCKET_EVENTS.KOT_CANCELLED,
      ],
      handleSocketOrder
    );
    const unsubReconnect = onRealtimeReconnect(handleSync);

    window.addEventListener('laban_order_created', handleSync);
    window.addEventListener('storage', handleStorage);
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    const disconnectPollTimer = setInterval(() => {
      if (!isRealtimeConnected()) {
        triggerLoad();
      }
    }, 15000);
    const pollTimer = setInterval(triggerLoad, 60000);

    return () => {
      unsubEvents();
      unsubReconnect();
      window.removeEventListener('laban_order_created', handleSync);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
      clearInterval(disconnectPollTimer);
      clearInterval(pollTimer);
    };
  }, []);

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

  const totalFilteredSales = orders.reduce(
    (sum, ord) => sum + (Number(ord.total) || 0),
    0
  );

  // Pagination
  const totalPages = Math.ceil(orders.length / pageSize) || 1;
  const paginatedOrders = orders.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="flex flex-col gap-4 text-slate-800 select-none">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Order Records</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit history of completed customer transactions in Indian Standard Time (IST)
          </p>
        </div>

        <button
          type="button"
          onClick={loadOrders}
          disabled={isLoading}
          className="cursor-pointer inline-flex h-10 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 active:bg-slate-100 transition-colors disabled:opacity-50"
        >
          <svg className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-orange-500' : 'text-slate-500'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Search Form */}
          <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-[240px] max-w-md">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order # or Token..."
              className="h-10 w-full rounded-md border border-slate-300 bg-slate-50 px-3 pr-20 text-xs sm:text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-orange-500 focus:bg-white"
            />
            <button
              type="submit"
              className="absolute right-1 top-1 h-8 cursor-pointer rounded bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 active:bg-slate-950"
            >
              Search
            </button>
          </form>

          {/* Date Picker & Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-10 rounded-md border border-slate-300 bg-white px-3 text-xs sm:text-sm text-slate-900 outline-none focus:border-orange-500"
            />
            <button
              type="button"
              onClick={() => setSelectedDate(getKolkataTodayString())}
              className={`h-10 cursor-pointer rounded-md px-3.5 text-xs sm:text-sm font-medium transition-colors ${
                selectedDate === getKolkataTodayString()
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(getKolkataYesterdayString())}
              className={`h-10 cursor-pointer rounded-md px-3.5 text-xs sm:text-sm font-medium transition-colors ${
                selectedDate === getKolkataYesterdayString()
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100'
              }`}
            >
              Yesterday
            </button>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate('')}
                className="cursor-pointer h-10 px-2.5 text-xs font-medium text-orange-600 hover:underline"
              >
                Clear Date
              </button>
            )}
          </div>
        </div>

        {/* Status & Dining Mode Selectors */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-slate-500">Status:</span>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="h-9 cursor-pointer rounded border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none"
              >
                <option value="All">All Statuses</option>
                <option value="PAID">PAID</option>
                <option value="CONFIRMED">CONFIRMED</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-medium text-slate-500">Service:</span>
              <select
                value={selectedServiceType}
                onChange={(e) => setSelectedServiceType(e.target.value)}
                className="h-9 cursor-pointer rounded border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 outline-none"
              >
                <option value="All">All Dining Modes</option>
                <option value="Takeaway">Takeaway</option>
                <option value="Dine in">Dine In</option>
              </select>
            </div>

            {(selectedDate || selectedStatus !== 'All' || selectedServiceType !== 'All' || searchQuery) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="cursor-pointer text-xs font-medium text-orange-600 hover:underline"
              >
                Reset Filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span>
              Orders: <strong className="text-slate-900">{orders.length}</strong>
            </span>
            <span>•</span>
            <span>
              Total Sales: <strong className="text-slate-900 font-mono">₹{totalFilteredSales.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Error State */}
      {errorMessage && (
        <div className="flex items-center justify-between rounded-md border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
          <span>{errorMessage}</span>
          <button type="button" onClick={loadOrders} className="cursor-pointer underline">
            Retry
          </button>
        </div>
      )}

      {/* Orders Table Container */}
      <div className="rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {isLoading ? (
          <div className="flex h-48 items-center justify-center text-xs text-slate-400 font-medium">
            Loading order records...
          </div>
        ) : orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400">
            <h3 className="text-sm font-semibold text-slate-700">No orders match your filter criteria</h3>
            <p className="mt-1 text-xs">
              Try selecting a different date range or clearing the search query.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-3">Order ID</th>
                  <th className="py-2.5 px-3">Date &amp; Time</th>
                  <th className="py-2.5 px-3">Token</th>
                  <th className="py-2.5 px-3">Service</th>
                  <th className="py-2.5 px-3">Payment</th>
                  <th className="py-2.5 px-3">Items Summary</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedOrders.map((ord) => {
                  const isPaid = (ord.paymentStatus || ord.orderStatus) === 'PAID' || ord.orderStatus === 'CONFIRMED';
                  return (
                    <tr key={ord.id || ord._id} className="transition-colors hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                        {ord.orderNumber}
                      </td>

                      <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                        {formatKolkataDateTime(ord.createdAt)}
                      </td>

                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-[11px] font-medium">
                          {ord.pickupToken || '—'}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {ord.serviceType === 'Dine in' ? `Dine In (${ord.tableNumber || 'Table'})` : 'Takeaway'}
                      </td>

                      <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">
                        {ord.paymentMethod || 'Cash'}
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="max-w-[220px] truncate text-slate-700">
                          {(ord.items || [])
                            .map((i) => `${i.quantity}x ${i.name}`)
                            .join(', ')}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                        ₹{(Number(ord.total) || 0).toFixed(2)}
                      </td>

                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                          isPaid
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}>
                          {ord.orderStatus || ord.paymentStatus || 'PAID'}
                        </span>
                      </td>

                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setInspectingOrder(ord)}
                          className="cursor-pointer h-9 px-3 rounded-md text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 active:bg-slate-200 border border-slate-200 transition-colors"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-200 px-4 py-2.5 bg-slate-50 text-xs">
                <span className="text-slate-500">
                  Showing {(currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, orders.length)} of {orders.length} orders
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="cursor-pointer h-9 px-3.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="px-2 text-slate-600 font-medium">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="cursor-pointer h-9 px-3.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Order Details Modal for inspecting / reprinting KOT */}
      <AdminOrderDetailsModal
        order={inspectingOrder}
        isOpen={Boolean(inspectingOrder)}
        token={token}
        onClose={() => setInspectingOrder(null)}
        onOrderUpdated={(updatedOrder) => {
          if (updatedOrder) {
            setInspectingOrder(updatedOrder);
            setOrders((prev) =>
              prev.map((o) =>
                (o._id || o.orderNumber) === (updatedOrder._id || updatedOrder.orderNumber)
                  ? updatedOrder
                  : o
              )
            );
          }
        }}
        onReprintKOT={(ord) => {
          setInspectingOrder(null);
          if (onSelectOrderToReprint) {
            onSelectOrderToReprint(ord);
          }
        }}
      />
    </div>
  );
}
