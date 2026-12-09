import React, { useState, useEffect, useCallback } from 'react';
import { fetchSavedOrders, updateOrderStatus } from '../services/api';
import {
  SOCKET_EVENTS,
  subscribeRealtimeEvents,
  onRealtimeReconnect,
  isRealtimeConnected,
} from '../services/realtime';
import { upsertRealtimeOrder } from '../utils/realtimeSync';

export default function KitchenDashboard({ user, token, onLogout, onOpenProfile, onSwitchToPOS }) {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('active'); // 'active' | 'preparing' | 'ready' | 'all'
  const [isLoading, setIsLoading] = useState(true);
  const [ticketStatuses, setTicketStatuses] = useState({});

  const loadKitchenOrders = useCallback(async () => {
    try {
      const live = await fetchSavedOrders(token);
      if (live && Array.isArray(live)) {
        setOrders(live);
      }
    } catch (err) {
      console.warn('Could not load kitchen orders:', err.message);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadKitchenOrders();

    const syncFromSocket = (payload) => {
      const ord = payload?.order || (payload?.orderId || payload?._id ? payload : null);
      if (ord && (ord._id || ord.id || ord.orderId || ord.orderNumber) && Array.isArray(ord.items)) {
        const oid = String(ord._id || ord.id || ord.orderId || ord.orderNumber);
        setTicketStatuses((prev) => {
          if (!prev[oid]) return prev;
          const next = { ...prev };
          delete next[oid];
          return next;
        });
        setOrders((prev) => upsertRealtimeOrder(prev, ord));
        setIsLoading(false);
        return;
      }
      setTicketStatuses({});
      loadKitchenOrders();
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
      syncFromSocket
    );
    const unsubReconnect = onRealtimeReconnect(() => {
      setTicketStatuses({});
      loadKitchenOrders();
    });

    // Fallback polling: run rarely when Socket.IO is healthy, more often only if disconnected
    const interval = setInterval(() => {
      if (!isRealtimeConnected()) {
        loadKitchenOrders();
      }
    }, 15000);
    const safetyInterval = setInterval(loadKitchenOrders, 60000);

    return () => {
      unsubEvents();
      unsubReconnect();
      clearInterval(interval);
      clearInterval(safetyInterval);
    };
  }, [loadKitchenOrders]);

  const handleUpdateStatus = async (orderId, newStatus) => {
    setTicketStatuses((prev) => ({
      ...prev,
      [orderId]: newStatus,
    }));
    try {
      await updateOrderStatus(orderId, newStatus, token);
      setOrders((prev) =>
        prev.map((o) =>
          (o._id || o.id || o.orderNumber) === orderId ? { ...o, orderStatus: newStatus } : o
        )
      );
    } catch (err) {
      console.warn('Kitchen status sync warning:', err.message);
    }
  };

  const getOrderStatus = (order) => {
    const custom = ticketStatuses[order._id || order.orderNumber];
    if (custom) return custom;
    return order.orderStatus || 'CONFIRMED';
  };

  const filteredOrders = orders.filter((o) => {
    const status = getOrderStatus(o);
    if (filter === 'active') return status !== 'SERVED';
    if (filter === 'preparing') return status === 'PREPARING';
    if (filter === 'ready') return status === 'READY';
    return true;
  });

  const activeCount = orders.filter((o) => getOrderStatus(o) !== 'SERVED').length;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans select-none">
      {/* Top KDS Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-3 sticky top-0 z-30 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-md bg-orange-500 text-white flex items-center justify-center shadow-xs">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-white tracking-tight">NexPOS Kitchen Display (KDS)</h1>
              <span className="rounded px-1.5 py-0.5 bg-orange-500/20 text-orange-300 border border-orange-500/30 text-[10px] font-semibold uppercase tracking-wider">
                Live Feed
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Chef: <span className="font-medium text-slate-200">{user?.name || 'Kitchen Chef'}</span> •{' '}
              <span className="text-amber-400 font-semibold">{activeCount} active tickets</span>
            </p>
          </div>
        </div>

        {/* Filter Chips & Action Controls */}
        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1 bg-slate-900 p-0.5 rounded-md border border-slate-700">
            {['active', 'preparing', 'ready', 'all'].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-2.5 py-1 rounded text-xs font-medium capitalize transition-colors cursor-pointer ${
                  filter === f
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadKitchenOrders}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            title="Refresh Orders"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>

          {onSwitchToPOS && (
            <button
              type="button"
              onClick={onSwitchToPOS}
              className="rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              POS Register
            </button>
          )}

          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="rounded-md border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              My Profile
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="rounded-md border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-300 transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Main KDS Grid */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
        {isLoading ? (
          <div className="py-20 text-center text-slate-400 text-xs">Connecting to live KOT order stream...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-20 text-center text-slate-500 text-xs">
            No pending tickets in kitchen display. All orders prepared.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredOrders.map((order) => {
              const currentStatus = getOrderStatus(order);
              const isPreparing = currentStatus === 'PREPARING';
              const isReady = currentStatus === 'READY';
              const isServed = currentStatus === 'SERVED';

              const cardBorder = isReady
                ? 'border-emerald-500/50 bg-slate-800'
                : isPreparing
                ? 'border-amber-500/50 bg-slate-800'
                : 'border-slate-700 bg-slate-800';

              return (
                <div
                  key={order._id || order.orderNumber}
                  className={`rounded-lg border ${cardBorder} p-3.5 flex flex-col justify-between shadow-xs transition-colors`}
                >
                  {/* Ticket Header */}
                  <div className="space-y-3">
                    <div className="flex items-start justify-between border-b border-slate-700 pb-2">
                      <div>
                        <span className="font-mono text-sm font-bold text-orange-400">
                          {order.pickupToken || order.orderNumber?.slice(-4)}
                        </span>
                        <div className="text-[11px] font-medium text-slate-300">
                          {order.serviceType === 'Dine in' ? `Table: ${order.tableNumber || 'Dine In'}` : 'Takeaway'}
                        </div>
                      </div>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider border ${
                          isReady
                            ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                            : isPreparing
                            ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                            : 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                        }`}
                      >
                        {currentStatus}
                      </span>
                    </div>

                    {/* Special Kitchen Instructions */}
                    {order.kitchenNotes && (
                      <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] font-medium text-amber-300">
                        Notes: {order.kitchenNotes}
                      </div>
                    )}

                    {/* Item lines */}
                    <div className="space-y-1.5 py-1">
                      {(order.items || []).map((it, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-200">{it.name}</span>
                          <span className="h-5 w-5 rounded bg-slate-700 flex items-center justify-center font-bold text-white text-[11px]">
                            {it.quantity}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Ticket Action Buttons */}
                  <div className="pt-3 border-t border-slate-700 mt-3 grid grid-cols-2 gap-2">
                    {!isPreparing && !isReady && !isServed && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(order._id || order.orderNumber, 'PREPARING')}
                        className="col-span-2 py-1.5 rounded-md bg-orange-500 hover:bg-orange-600 text-xs font-medium text-white shadow-xs transition-colors cursor-pointer"
                      >
                        Start Preparing
                      </button>
                    )}

                    {isPreparing && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(order._id || order.orderNumber, 'READY')}
                        className="col-span-2 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white shadow-xs transition-colors cursor-pointer"
                      >
                        Mark Ready
                      </button>
                    )}

                    {isReady && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(order._id || order.orderNumber, 'SERVED')}
                        className="col-span-2 py-1.5 rounded-md bg-slate-700 hover:bg-slate-600 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                      >
                        Mark as Served
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
