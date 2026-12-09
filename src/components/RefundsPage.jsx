import { useState, useEffect, useCallback, useMemo } from 'react';
import { fetchFilteredOrders } from '../services/api';
import {
  SOCKET_EVENTS,
  subscribeRealtimeEvents,
  onRealtimeReconnect,
  isRealtimeConnected,
} from '../services/realtime';
import { upsertRealtimeOrder } from '../utils/realtimeSync';
import { formatKolkataDateTime } from '../utils/dateUtils';
import AdminOrderDetailsModal from './AdminOrderDetailsModal';

export default function RefundsPage({
  token,
  onSwitchToPOS,
  onSelectOrderToReprint,
  onRefundCompleted,
}) {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState('all'); // 'all' | 'refunded' | 'partial' | 'cancelled'
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalInitialAction, setModalInitialAction] = useState(null);

  const loadOrders = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const data = await fetchFilteredOrders({ limit: 300 }, token);
      const sorted = (Array.isArray(data) ? data : []).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setOrders(sorted);
    } catch (err) {
      setErrorMessage(err.message || 'Failed to load orders for refund');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    let lastTabSyncAt = 0;
    const handleSync = () => loadOrders();
    const handleSocketRefundEvent = (payload) => {
      const ord = payload?.order || (payload?.orderId || payload?._id ? payload : null);
      const os = String(ord?.orderStatus || '').toUpperCase();
      const ps = String(ord?.paymentStatus || '').toUpperCase();
      const isRelevant =
        ['REFUNDED', 'PARTIALLY_REFUNDED', 'CANCELLED'].includes(os) ||
        ['REFUNDED', 'PARTIALLY_REFUNDED', 'CANCELLED'].includes(ps);
      if (!isRelevant) return;
      if (ord && (ord._id || ord.id || ord.orderId || ord.orderNumber)) {
        setOrders((prev) => upsertRealtimeOrder(prev, ord));
        return;
      }
      loadOrders();
    };
    const handleFocusOrVisible = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      if (isRealtimeConnected()) return;
      const now = Date.now();
      if (now - lastTabSyncAt < 1500) return;
      lastTabSyncAt = now;
      loadOrders();
    };

    const unsubEvents = subscribeRealtimeEvents(
      [SOCKET_EVENTS.ORDER_UPDATED, SOCKET_EVENTS.ORDER_CANCELLED],
      handleSocketRefundEvent
    );
    const unsubReconnect = onRealtimeReconnect(handleSync);

    window.addEventListener('laban_order_updated', handleSync);
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    return () => {
      unsubEvents();
      unsubReconnect();
      window.removeEventListener('laban_order_updated', handleSync);
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [loadOrders]);

  const isRefundedOrCancelled = (ord) =>
    ['REFUNDED', 'PARTIALLY_REFUNDED', 'CANCELLED'].includes(ord.orderStatus) ||
    ['REFUNDED', 'PARTIALLY_REFUNDED', 'CANCELLED'].includes(ord.paymentStatus) ||
    Boolean(ord.stockRestored) ||
    Number(ord.refundedAmount || 0) > 0 ||
    (ord.items || []).some((it) => Number(it.refundedQuantity || 0) > 0);

  const refundOrders = useMemo(
    () => orders.filter(isRefundedOrCancelled),
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return refundOrders.filter((ord) => {
      const status = ord.orderStatus || ord.paymentStatus || '';
      if (filterTab === 'refunded' && status !== 'REFUNDED') return false;
      if (filterTab === 'partial' && status !== 'PARTIALLY_REFUNDED') return false;
      if (filterTab === 'cancelled' && status !== 'CANCELLED') return false;

      if (!q) return true;
      const matchesNum = String(ord.orderNumber || '').toLowerCase().includes(q);
      const matchesToken = String(ord.pickupToken || '').toLowerCase().includes(q);
      const matchesCashier = String(ord.cashierName || '').toLowerCase().includes(q);
      const matchesItem = (ord.items || []).some((it) =>
        String(it.name || '').toLowerCase().includes(q)
      );
      return matchesNum || matchesToken || matchesCashier || matchesItem;
    });
  }, [refundOrders, filterTab, searchQuery]);

  const counts = useMemo(() => {
    let refunded = 0;
    let partial = 0;
    let cancelled = 0;
    refundOrders.forEach((ord) => {
      const status = ord.orderStatus || ord.paymentStatus || '';
      if (status === 'CANCELLED') cancelled++;
      else if (status === 'PARTIALLY_REFUNDED') partial++;
      else refunded++;
    });
    return { all: refundOrders.length, refunded, partial, cancelled };
  }, [refundOrders]);

  const handleOpenRefund = (ord) => {
    setModalInitialAction(null);
    setSelectedOrder(ord);
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-[#F4F5F7] p-3 sm:p-4 gap-3">
      {/* Compact Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <span className="text-xl font-black tracking-tight leading-none select-none">
            <span className="text-slate-900">Nex</span>
            <span className="text-orange-500">POS</span>
          </span>
          <span className="text-slate-300">|</span>
          <h1 className="text-sm font-bold text-slate-900">Refunds &amp; Cancellations</h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadOrders}
            disabled={isLoading}
            className="cursor-pointer h-10 rounded-md border border-slate-300 bg-white px-3.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 active:bg-slate-100 transition-colors"
          >
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            type="button"
            onClick={onSwitchToPOS}
            className="cursor-pointer h-10 rounded-md border border-slate-300 bg-white px-3.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 active:bg-slate-100 transition-colors"
          >
            &larr; Back to POS
          </button>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `All Refunds (${counts.all})` },
            { id: 'refunded', label: `Refunded (${counts.refunded})` },
            { id: 'partial', label: `Partial (${counts.partial})` },
            { id: 'cancelled', label: `Cancelled (${counts.cancelled})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterTab(tab.id)}
              className={`cursor-pointer h-10 rounded-md px-3.5 text-xs sm:text-sm font-medium transition-colors ${
                filterTab === tab.id
                  ? 'bg-orange-500 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64 flex items-center rounded-md border border-slate-300 bg-white h-10 px-3 focus-within:border-orange-500">
          <svg
            className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search bill #, token, item..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="cursor-pointer text-xs text-slate-400 hover:text-slate-700"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="flex items-center justify-between rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <span>{errorMessage}</span>
          <button type="button" onClick={loadOrders} className="cursor-pointer underline font-medium">
            Retry
          </button>
        </div>
      )}

      {/* Orders Table */}
      <div className="rounded-md border border-slate-200 bg-white overflow-hidden">
        {isLoading ? (
          <div className="flex h-48 items-center justify-center text-xs text-slate-400 font-medium">
            Loading orders...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <p className="text-xs font-semibold text-slate-700">No refunded orders found</p>
            <p className="text-[11px] mt-0.5">
              {searchQuery.trim()
                ? 'Try clearing the search query or switching filter tabs.'
                : 'Orders refunded from Orders & Receipts will appear here.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2 px-3">Order ID</th>
                  <th className="py-2 px-3">Date &amp; Time</th>
                  <th className="py-2 px-3">Token</th>
                  <th className="py-2 px-3">Payment</th>
                  <th className="py-2 px-3">Items</th>
                  <th className="py-2 px-3 text-right">Total</th>
                  <th className="py-2 px-3 text-center">Status</th>
                  <th className="py-2 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((ord) => {
                  const statusLabel = ord.orderStatus || ord.paymentStatus || 'REFUNDED';
                  const statusClass =
                    statusLabel === 'CANCELLED'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200';

                  return (
                    <tr key={ord.id || ord._id} className="hover:bg-slate-50/70">
                      <td className="py-2 px-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                        {ord.orderNumber}
                      </td>
                      <td className="py-2 px-3 text-slate-500 whitespace-nowrap">
                        {formatKolkataDateTime(ord.createdAt)}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                          {ord.pickupToken || '—'}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                        {ord.paymentMethod || 'Cash'}
                      </td>
                      <td className="py-2 px-3 max-w-[240px] truncate text-slate-700">
                        {(ord.items || []).map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        ₹{(Number(ord.total) || 0).toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-center whitespace-nowrap">
                        <span className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold border ${statusClass}`}>
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenRefund(ord)}
                          className="cursor-pointer h-9 rounded-md px-3 text-xs font-medium border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100 transition-colors"
                        >
                          View Details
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

      {/* Reuse existing Order Details & Refund/Cancellation Modal */}
      <AdminOrderDetailsModal
        order={selectedOrder}
        isOpen={Boolean(selectedOrder)}
        initialActionMode={modalInitialAction}
        token={token}
        onClose={() => {
          setSelectedOrder(null);
          setModalInitialAction(null);
        }}
        onOrderUpdated={(updatedOrder) => {
          if (updatedOrder) {
            setSelectedOrder(updatedOrder);
            setOrders((prev) =>
              prev.map((o) =>
                (o._id || o.orderNumber) === (updatedOrder._id || updatedOrder.orderNumber)
                  ? updatedOrder
                  : o
              )
            );
          }
          if (onRefundCompleted) onRefundCompleted(updatedOrder);
        }}
        onReprintKOT={(ord) => {
          setSelectedOrder(null);
          if (onSelectOrderToReprint) {
            onSelectOrderToReprint(ord);
          }
        }}
      />
    </div>
  );
}
