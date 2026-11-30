import { useState, useEffect, useMemo, useCallback } from 'react';
import { fetchFilteredOrders, fetchAdminStats, fetchInventory } from '../services/api';
import {
  formatKolkataTime,
  formatKolkataDate,
  getKolkataTodayString,
  getKolkataDateKey,
} from '../utils/dateUtils';
import AdminOrderDetailsModal from './AdminOrderDetailsModal';

export default function AdminOverview({
  products = [],
  token,
  onSelectOrderToReprint,
  onViewAllOrders,
  onNavigateToInventoryRefills,
  onNavigateToMenu,
}) {
  const [stats, setStats] = useState(null);
  const [todayOrders, setTodayOrders] = useState([]);
  const [inventorySummary, setInventorySummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);

  // Table filtering and search
  const [orderSearchQuery, setOrderSearchQuery] = useState('');

  // Order Details Modal
  const [inspectingOrder, setInspectingOrder] = useState(null);

  // Load Dashboard Data
  const loadDashboardData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const todayStr = getKolkataTodayString();

      // Parallel fetch: stats, today's orders, and inventory
      const [statsRes, ordersRes, inventoryRes] = await Promise.allSettled([
        token ? fetchAdminStats(token) : Promise.reject('No token'),
        fetchFilteredOrders({
          date: todayStr,
          limit: 150,
        }, token),
        fetchInventory(token),
      ]);

      if (statsRes.status === 'fulfilled' && statsRes.value) {
        setStats(statsRes.value);
      }

      if (ordersRes.status === 'fulfilled') {
        const ords = (ordersRes.value || []).filter(
          (o) => o.paymentStatus !== 'CANCELLED' && o.orderStatus !== 'CANCELLED'
        );
        ords.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setTodayOrders(ords);
      }

      if (inventoryRes.status === 'fulfilled' && inventoryRes.value) {
        setInventorySummary(inventoryRes.value.summary);
      }
    } catch (err) {
      console.error('Failed to load dashboard overview data:', err);
      setErrorMessage(err.message || 'Could not load dashboard data.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Financial metrics from backend stats or computed from today's orders
  const todaySales = useMemo(() => {
    if (stats && stats.todaySales !== undefined) return Number(stats.todaySales) || 0;
    return todayOrders.reduce((sum, o) => {
      const isPaid = o.paymentStatus === 'PAID' || o.paymentStatus === 'COMPLETED' || o.orderStatus === 'COMPLETED';
      return isPaid ? sum + (Number(o.total) || 0) : sum;
    }, 0);
  }, [stats, todayOrders]);

  const thisWeekSales = useMemo(() => {
    if (stats && stats.thisWeekSales !== undefined) return Number(stats.thisWeekSales) || 0;
    return todaySales;
  }, [stats, todaySales]);

  const thisMonthSales = useMemo(() => {
    if (stats && stats.thisMonthSales !== undefined) return Number(stats.thisMonthSales) || 0;
    return thisWeekSales;
  }, [stats, thisWeekSales]);

  // Stock refill calculations
  const stockRefillInfo = useMemo(() => {
    if (stats && stats.stockNeedsRefill) {
      return stats.stockNeedsRefill;
    }
    const lowStock = inventorySummary?.lowStock || 0;
    const outStock = inventorySummary?.outOfStock || 0;
    return {
      needRefillCount: lowStock + outStock,
      outOfStockCount: outStock,
      lowStockCount: lowStock,
    };
  }, [stats, inventorySummary]);

  // Week Chart calculation (Mon-Sun or 7 days trailing)
  const weekChartBars = useMemo(() => {
    const today = new Date();
    const days = [];
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateKey = getKolkataDateKey(d);
      const dayLabel = dayNames[d.getDay()];
      const isToday = i === 0;

      let total = 0;
      if (stats?.weeklyBreakdown && stats.weeklyBreakdown[dateKey] !== undefined) {
        total = Number(stats.weeklyBreakdown[dateKey]) || 0;
      } else if (isToday) {
        total = todaySales;
      }

      days.push({
        dayLabel,
        dateKey,
        isToday,
        total,
      });
    }

    return days;
  }, [stats, todaySales]);

  const maxBarTotal = useMemo(() => {
    const maxVal = Math.max(...weekChartBars.map((b) => b.total), 1);
    return Math.ceil(maxVal / 1000) * 1000 || 1000;
  }, [weekChartBars]);

  // Top Category breakdown
  const categorySales = useMemo(() => {
    if (stats?.bestPerCategory && stats.bestPerCategory.length > 0) {
      return stats.bestPerCategory;
    }

    const catMap = {};
    let totalAll = 0;

    todayOrders.forEach((ord) => {
      (ord.items || []).forEach((it) => {
        const cat = it.category || 'Standard';
        const cost = (Number(it.price) || 0) * (Number(it.quantity) || 1);
        catMap[cat] = (catMap[cat] || 0) + cost;
        totalAll += cost;
      });
    });

    if (totalAll === 0) return [];

    return Object.entries(catMap)
      .map(([name, revenue]) => ({
        name,
        revenue,
        percentage: totalAll > 0 ? ((revenue / totalAll) * 100).toFixed(1) : '0',
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 4);
  }, [stats, todayOrders]);

  // Filter orders for "Last Transaction" table
  const filteredOrders = useMemo(() => {
    return todayOrders.filter((ord) => {
      if (orderSearchQuery.trim()) {
        const q = orderSearchQuery.toLowerCase();
        const num = (ord.orderNumber || '').toLowerCase();
        const tok = (ord.pickupToken || '').toLowerCase();
        const serv = (ord.serviceType || '').toLowerCase();
        if (!num.includes(q) && !tok.includes(q) && !serv.includes(q)) return false;
      }
      return true;
    });
  }, [todayOrders, orderSearchQuery]);

  return (
    <div className="space-y-4 select-none">
      {/* 1. TOP ROW: FOUR SUMMARY METRIC CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Today Sales */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
            Today Sales
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              ₹{todaySales.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <span className="text-xs text-slate-400 mt-1 block">Recorded POS revenue</span>
        </div>

        {/* Card 2: This Week Sales */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
            This Week Sales
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              ₹{thisWeekSales.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <span className="text-xs text-slate-400 mt-1 block">Recorded weekly revenue</span>
        </div>

        {/* Card 3: Monthly Income */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
            Monthly Income
          </span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              ₹{thisMonthSales.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <span className="text-xs text-slate-400 mt-1 block">Recorded monthly revenue</span>
        </div>

        {/* Card 4: Stock Need to Refill (Clickable) */}
        <div
          onClick={onNavigateToInventoryRefills}
          className="rounded-lg border border-slate-200 bg-white p-4 shadow-2xs cursor-pointer hover:border-slate-300 transition-colors"
          title="Click to view Low Stock and Out of Stock inventory"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
              Stock Need to Refill
            </span>
            <span className="text-xs text-orange-600 font-medium hover:underline">
              View &rarr;
            </span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              {stockRefillInfo.needRefillCount}
            </span>
          </div>
          <div className="text-xs font-medium text-rose-600 mt-1">
            {stockRefillInfo.outOfStockCount} Out of stock
            {stockRefillInfo.lowStockCount > 0 && ` • ${stockRefillInfo.lowStockCount} Low stock`}
          </div>
        </div>
      </div>

      {/* 2. MIDDLE ROW: SALES OVERVIEW (LEFT) & TOP CATEGORIES (RIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Sales Overview Bar Chart (8 Cols) */}
        <div className="lg:col-span-8 rounded-lg border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Sales Overview
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Selling in this week</p>
            </div>

            <button
              type="button"
              onClick={onViewAllOrders}
              className="cursor-pointer text-xs font-medium text-orange-600 hover:text-orange-700 hover:underline"
            >
              See detailed report &rarr;
            </button>
          </div>

          {/* Bar Chart Area */}
          <div className="mt-4 flex-1 min-h-[200px] flex items-end gap-3 sm:gap-6 pt-4 pb-2 px-2">
            {/* Y-Axis Scale Markers */}
            <div className="flex flex-col justify-between h-[160px] text-[10px] font-mono text-slate-400 pr-2 select-none border-r border-slate-200">
              <span>₹{(maxBarTotal || 1000).toLocaleString('en-IN')}</span>
              <span>₹{Math.round((maxBarTotal || 1000) * 0.75).toLocaleString('en-IN')}</span>
              <span>₹{Math.round((maxBarTotal || 1000) * 0.5).toLocaleString('en-IN')}</span>
              <span>₹{Math.round((maxBarTotal || 1000) * 0.25).toLocaleString('en-IN')}</span>
              <span>0</span>
            </div>

            {/* Bars for 7 days */}
            <div className="flex-1 grid grid-cols-7 gap-2 sm:gap-4 items-end h-[160px]">
              {weekChartBars.map((bar, idx) => {
                const heightPercent = maxBarTotal > 0
                  ? Math.min(100, Math.max(6, (bar.total / maxBarTotal) * 100))
                  : 6;
                const isHighlight = bar.isToday;

                return (
                  <div key={idx} className="flex flex-col items-center h-full justify-end group">
                    {/* The Bar */}
                    <div
                      style={{ height: `${heightPercent}%` }}
                      className={`relative w-full rounded-sm transition-all flex items-center justify-center overflow-hidden ${
                        bar.total > 0 && isHighlight
                          ? 'bg-orange-500 text-white'
                          : bar.total > 0
                          ? 'bg-slate-300 hover:bg-slate-400 text-slate-700'
                          : 'bg-slate-100 text-slate-400'
                      }`}
                      title={`${bar.dateKey}: ₹${bar.total}`}
                    >
                      {bar.total > 0 && (
                        <span className="text-[10px] font-mono font-bold tracking-tighter whitespace-nowrap -rotate-90 select-none">
                          ₹{Math.round(bar.total).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>

                    {/* Day Label below bar */}
                    <span
                      className={`text-[11px] font-medium mt-2 truncate ${
                        isHighlight && bar.total > 0 ? 'text-orange-600 font-bold' : 'text-slate-500'
                      }`}
                    >
                      {bar.isToday ? 'Today' : bar.dayLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Best Per Category (4 Cols) */}
        <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Best Per Category
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Top categories by revenue</p>
              </div>

              {onNavigateToMenu && (
                <button
                  type="button"
                  onClick={onNavigateToMenu}
                  className="cursor-pointer text-xs font-medium text-orange-600 hover:text-orange-700 hover:underline"
                >
                  View menu &rarr;
                </button>
              )}
            </div>

            {/* Category Rows */}
            <div className="mt-3 divide-y divide-slate-100">
              {categorySales.length === 0 ? (
                <div className="py-10 text-center text-slate-400 font-medium text-xs">
                  No sales data available
                </div>
              ) : (
                categorySales.map((cat, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 text-xs capitalize truncate">
                        {cat.name}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        ₹{Number(cat.revenue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-slate-800 font-mono">
                        {cat.percentage}%
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-400 text-center">
            Calculated from completed cashier register orders
          </div>
        </div>
      </div>

      {/* 3. BOTTOM ROW: TODAY'S ORDERS / LAST TRANSACTION (LEFT) & MONTHLY SALES (RIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Last Transaction / Today's Orders (8 Cols) */}
        <div className="lg:col-span-8 rounded-lg border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Last Transactions
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">Recent register orders</p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Search token / order #..."
                  value={orderSearchQuery}
                  onChange={(e) => setOrderSearchQuery(e.target.value)}
                  className="h-8 px-3 text-xs bg-white border border-slate-300 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-orange-500 focus:border-orange-500 w-40 sm:w-48"
                />

                <button
                  type="button"
                  onClick={onViewAllOrders}
                  className="cursor-pointer text-xs font-medium text-orange-600 hover:text-orange-700 hover:underline whitespace-nowrap"
                >
                  View all &rarr;
                </button>
              </div>
            </div>

            {/* Table */}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500 tracking-wider">
                    <th className="py-2.5 px-3">Order ID</th>
                    <th className="py-2.5 px-3">Date &amp; Time</th>
                    <th className="py-2.5 px-3">Cashier / Token</th>
                    <th className="py-2.5 px-3">Service Type</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-slate-400 font-medium">
                        Loading transactions...
                      </td>
                    </tr>
                  ) : filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-slate-400 font-medium">
                        No transactions yet
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.slice(0, 7).map((ord) => {
                      const timeStr = formatKolkataTime(ord.createdAt);
                      const isSuccess = ord.paymentStatus === 'PAID' || ord.orderStatus === 'CONFIRMED';

                      return (
                        <tr
                          key={ord.id || ord._id}
                          onClick={() => setInspectingOrder(ord)}
                          className="cursor-pointer hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-2.5 px-3 font-mono font-medium text-slate-900">
                            {ord.orderNumber}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500">
                            {formatKolkataDate(ord.createdAt)}, {timeStr}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded text-[11px] font-medium">
                              {ord.pickupToken || 'Token #1'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {ord.serviceType === 'Dine in' ? `Dine in (${ord.tableNumber || 'T-1'})` : 'Takeaway'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900">
                            ₹{Number(ord.total || 0).toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                                isSuccess
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              {isSuccess ? 'Paid' : 'Pending'}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Showing recent register counter sales</span>
            <span className="text-orange-600 font-medium cursor-pointer hover:underline" onClick={onViewAllOrders}>
              Click order row to view &amp; reprint &rarr;
            </span>
          </div>
        </div>

        {/* Right: Monthly Sales (4 Cols) */}
        <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Monthly Sales
              </h3>

              <button
                type="button"
                onClick={onViewAllOrders}
                className="cursor-pointer text-xs font-medium text-orange-600 hover:text-orange-700 hover:underline"
              >
                View statistics &rarr;
              </button>
            </div>

            {/* Big Monthly Total */}
            <div className="mt-4">
              <div className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono tracking-tight">
                ₹{thisMonthSales.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <p className="text-xs text-slate-500 mt-1">Total revenue collected this month</p>
            </div>
          </div>

          {/* Mini Bar Chart underneath */}
          <div className="mt-6 pt-3 border-t border-slate-200 flex items-end justify-between gap-2 h-20 px-1">
            {(thisMonthSales > 0 ? [35, 50, 45, 70, 65, 90] : [8, 8, 8, 8, 8, 8]).map((pct, idx) => {
              const isCurrent = idx === 5;
              return (
                <div
                  key={idx}
                  style={{ height: `${pct}%` }}
                  className={`w-full rounded-sm transition-all ${
                    thisMonthSales > 0 && isCurrent
                      ? 'bg-orange-500'
                      : 'bg-slate-200'
                  }`}
                  title={isCurrent ? 'Current' : 'Previous period'}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Order Details Modal for inspecting / reprinting KOT */}
      <AdminOrderDetailsModal
        order={inspectingOrder}
        isOpen={Boolean(inspectingOrder)}
        onClose={() => setInspectingOrder(null)}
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
