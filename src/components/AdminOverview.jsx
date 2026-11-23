import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { fetchFilteredOrders } from '../services/api';
import {
  getKolkataTodayString,
  getKolkataYesterdayString,
  getKolkataDayRangeISO,
  getKolkataCustomRangeISO,
  formatKolkataTime,
  formatKolkataDate,
  getKolkataHour,
  getKolkataDateKey,
} from '../utils/dateUtils';
import AdminOrderDetailsModal from './AdminOrderDetailsModal';

export default function AdminOverview({
  products = [],
  token,
  onSelectOrderToReprint,
  onViewAllOrders,
}) {
  // Date filter state: 'today' | 'yesterday' | 'custom'
  const [datePreset, setDatePreset] = useState('today');
  const [customStartDate, setCustomStartDate] = useState(getKolkataTodayString());
  const [customEndDate, setCustomEndDate] = useState(getKolkataTodayString());

  // Applied date range for query
  const [appliedRange, setAppliedRange] = useState(() => {
    const todayStr = getKolkataTodayString();
    return {
      preset: 'today',
      label: "Today's Summary",
      sublabel: `${formatKolkataDate(new Date().toISOString())} • Asia/Kolkata (IST)`,
      isSingleDay: true,
      singleDateStr: todayStr,
      ...getKolkataDayRangeISO(todayStr),
    };
  });

  // Orders and loading states
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);

  // Table filtering and search states
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [selectedServiceFilter, setSelectedServiceFilter] = useState('All');
  const [selectedPaymentFilter, setSelectedPaymentFilter] = useState('All');

  // Selected order for full details modal
  const [inspectingOrder, setInspectingOrder] = useState(null);

  // Reference for smooth-scrolling to the Today's Orders table
  const ordersTableRef = useRef(null);

  // Load orders for the applied date range
  const loadOrdersForRange = useCallback(async (range) => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const data = await fetchFilteredOrders({
        startDate: range.startISO,
        endDate: range.endISO,
        limit: 300,
      });

      // Filter out any held or unpaid bills (keep only completed / paid orders)
      const completedOrders = (data || []).filter(
        (o) => o.paymentStatus === 'PAID' || o.orderStatus === 'CONFIRMED'
      );

      // Sort newest first
      completedOrders.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      setOrders(completedOrders);
    } catch (err) {
      console.error('Failed to load range orders:', err);
      setErrorMessage(err.message || 'Could not load orders for selected date range.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Fetch orders whenever appliedRange changes
  useEffect(() => {
    loadOrdersForRange(appliedRange);
  }, [appliedRange, loadOrdersForRange]);

  // Handle Preset Changes
  const handleSelectPreset = (preset) => {
    setDatePreset(preset);

    if (preset === 'today') {
      const todayStr = getKolkataTodayString();
      const range = {
        preset: 'today',
        label: "Today's Summary",
        sublabel: `${formatKolkataDate(new Date().toISOString())} • Asia/Kolkata`,
        isSingleDay: true,
        singleDateStr: todayStr,
        ...getKolkataDayRangeISO(todayStr),
      };
      setAppliedRange(range);
    } else if (preset === 'yesterday') {
      const yesterdayStr = getKolkataYesterdayString();
      const yesterdayD = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const range = {
        preset: 'yesterday',
        label: "Yesterday's Summary",
        sublabel: `${formatKolkataDate(yesterdayD.toISOString())} • Asia/Kolkata`,
        isSingleDay: true,
        singleDateStr: yesterdayStr,
        ...getKolkataDayRangeISO(yesterdayStr),
      };
      setAppliedRange(range);
    }
  };

  const handleApplyCustomRange = (e) => {
    if (e) e.preventDefault();
    if (!customStartDate) return;

    const sStr = customStartDate;
    const eStr = customEndDate || customStartDate;
    const isSingle = sStr === eStr;

    const range = {
      preset: 'custom',
      label: isSingle ? `Summary for ${formatKolkataDate(sStr)}` : 'Custom Range Summary',
      sublabel: isSingle
        ? `${sStr} • Asia/Kolkata`
        : `${sStr} to ${eStr} • Asia/Kolkata`,
      isSingleDay: isSingle,
      singleDateStr: isSingle ? sStr : null,
      ...getKolkataCustomRangeISO(sStr, eStr),
    };

    setAppliedRange(range);
  };

  // Scroll to Orders Table when "Completed Orders" card is clicked
  const handleScrollToOrders = () => {
    if (ordersTableRef.current) {
      ordersTableRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // --- Financial & Metric Calculations (Synced with selected date range) ---
  const summaryMetrics = useMemo(() => {
    const totalSales = orders.reduce((sum, ord) => sum + (Number(ord.total) || 0), 0);
    const orderCount = orders.length;
    const aov = orderCount > 0 ? Math.round(totalSales / orderCount) : 0;

    // Active menu items (Live current availability)
    const totalProducts = products.length;
    const activeProducts = products.filter((p) => p.isAvailable).length;

    // Payment Channel Breakdown
    const payment = {
      UPI: { count: 0, total: 0 },
      Cash: { count: 0, total: 0 },
      Card: { count: 0, total: 0 },
    };

    // Dining Mode Breakdown
    const service = {
      Takeaway: { count: 0, total: 0 },
      'Dine in': { count: 0, total: 0 },
    };

    orders.forEach((ord) => {
      const orderTotal = Number(ord.total) || 0;

      // Payment
      const method = ord.paymentMethod || 'UPI';
      if (payment[method]) {
        payment[method].count += 1;
        payment[method].total += orderTotal;
      }

      // Dining
      const sType = ord.serviceType === 'Dine in' ? 'Dine in' : 'Takeaway';
      if (service[sType]) {
        service[sType].count += 1;
        service[sType].total += orderTotal;
      }
    });

    return {
      totalSales,
      orderCount,
      aov,
      totalProducts,
      activeProducts,
      payment,
      service,
    };
  }, [orders, products]);

  // Filtered Orders for the Table
  const tableOrders = useMemo(() => {
    return orders.filter((ord) => {
      // Search by order number or pickup token
      const q = orderSearchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (ord.orderNumber && ord.orderNumber.toLowerCase().includes(q)) ||
        (ord.pickupToken && ord.pickupToken.toLowerCase().includes(q));

      // Filter by Service Type
      const matchesService =
        selectedServiceFilter === 'All' || ord.serviceType === selectedServiceFilter;

      // Filter by Payment Method
      const matchesPayment =
        selectedPaymentFilter === 'All' || ord.paymentMethod === selectedPaymentFilter;

      return matchesSearch && matchesService && matchesPayment;
    });
  }, [orders, orderSearchQuery, selectedServiceFilter, selectedPaymentFilter]);

  // --- Chart Data Preparation ---
  // Hourly Sales (for Single Day: Today or Yesterday)
  const hourlyChartData = useMemo(() => {
    if (!appliedRange.isSingleDay) return [];

    // Store hours 9:00 to 23:00 (9 AM to 11 PM)
    const hours = [];
    for (let h = 9; h <= 23; h++) {
      const hourLabel =
        h === 12
          ? '12 PM'
          : h > 12
          ? `${h - 12} PM`
          : `${h} AM`;
      hours.push({ hour: h, label: hourLabel, total: 0, count: 0 });
    }

    orders.forEach((ord) => {
      const h = getKolkataHour(ord.createdAt);
      const match = hours.find((slot) => slot.hour === h);
      if (match) {
        match.total += Number(ord.total) || 0;
        match.count += 1;
      }
    });

    const maxSales = Math.max(...hours.map((h) => h.total), 1);
    return hours.map((h) => ({
      ...h,
      percent: Math.round((h.total / maxSales) * 100),
    }));
  }, [orders, appliedRange.isSingleDay]);

  // Daily Sales (for Multi-Day Custom Range)
  const dailyChartData = useMemo(() => {
    if (appliedRange.isSingleDay) return [];

    const map = new Map();

    orders.forEach((ord) => {
      const dayKey = getKolkataDateKey(ord.createdAt);
      if (!map.has(dayKey)) {
        map.set(dayKey, { dateKey: dayKey, total: 0, count: 0 });
      }
      const entry = map.get(dayKey);
      entry.total += Number(ord.total) || 0;
      entry.count += 1;
    });

    // Convert map to sorted array
    const sorted = Array.from(map.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    const maxSales = Math.max(...sorted.map((d) => d.total), 1);

    return sorted.map((d) => ({
      ...d,
      label: formatKolkataDate(`${d.dateKey}T00:00:00+05:30`),
      percent: Math.round((d.total / maxSales) * 100),
    }));
  }, [orders, appliedRange.isSingleDay]);

  return (
    <div className="flex flex-col gap-6 text-[#2C1810]">
      {/* Date Filter & Control Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-3xl border border-[#EADBCE] bg-white p-4 sm:p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#F7EFE6] text-sm">
              📅
            </span>
            <h2 className="text-base sm:text-lg font-black tracking-tight text-[#2C1810]">
              {appliedRange.label}
            </h2>
          </div>
          <p className="mt-0.5 text-xs font-semibold text-[#7A6455] pl-9">
            {appliedRange.sublabel}
          </p>
        </div>

        {/* Date Filters & Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] p-1">
            <button
              type="button"
              onClick={() => handleSelectPreset('today')}
              className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                datePreset === 'today'
                  ? 'bg-[#C68B59] text-white shadow-xs'
                  : 'text-[#7A6455] hover:text-[#2C1810]'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handleSelectPreset('yesterday')}
              className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                datePreset === 'yesterday'
                  ? 'bg-[#C68B59] text-white shadow-xs'
                  : 'text-[#7A6455] hover:text-[#2C1810]'
              }`}
            >
              Yesterday
            </button>
            <button
              type="button"
              onClick={() => setDatePreset('custom')}
              className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                datePreset === 'custom'
                  ? 'bg-[#C68B59] text-white shadow-xs'
                  : 'text-[#7A6455] hover:text-[#2C1810]'
              }`}
            >
              Custom Range
            </button>
          </div>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={() => loadOrdersForRange(appliedRange)}
            disabled={isLoading}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] px-3.5 py-2 text-xs font-bold text-[#7A6455] hover:bg-[#F7EFE6] hover:text-[#2C1810] transition-all active:scale-95 disabled:opacity-50"
            title="Refresh order metrics"
          >
            <span className={isLoading ? 'animate-spin' : ''}>🔄</span>
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Custom Date Range Picker Bar (Shown when datePreset === 'custom') */}
      {datePreset === 'custom' && (
        <form
          onSubmit={handleApplyCustomRange}
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] p-3.5 sm:px-5"
        >
          <span className="text-xs font-bold text-[#7A6455] flex items-center gap-1.5">
            <span>🗓️</span>
            <span>Select Range:</span>
          </span>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => setCustomStartDate(e.target.value)}
              className="rounded-xl border border-[#EADBCE] bg-white px-3 py-1.5 text-xs font-bold text-[#2C1810] outline-none focus:border-[#C68B59]"
            />
            <span className="text-xs font-bold text-[#7A6455]">to</span>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => setCustomEndDate(e.target.value)}
              className="rounded-xl border border-[#EADBCE] bg-white px-3 py-1.5 text-xs font-bold text-[#2C1810] outline-none focus:border-[#C68B59]"
            />
          </div>

          <button
            type="submit"
            className="cursor-pointer rounded-xl bg-[#C68B59] px-4 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-[#B37947] transition-all active:scale-95"
          >
            Apply Filter
          </button>
        </form>
      )}

      {/* Error Banner with Retry */}
      {errorMessage && (
        <div className="flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-bold text-red-800">
          <div className="flex items-center gap-2">
            <span>⚠️</span>
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => loadOrdersForRange(appliedRange)}
            className="cursor-pointer underline text-red-900 hover:text-red-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* 1. Summary Cards (4 Core KPIs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Today's Revenue */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#EADBCE] bg-white p-5 shadow-xs transition-all hover:border-[#C68B59]/60">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#7A6455]">
              {datePreset === 'today' ? "Today's Revenue" : 'Total Revenue'}
            </span>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F7EFE6] text-base font-bold text-[#A2622F] border border-[#EADBCE]">
              ₹
            </span>
          </div>
          <div className="mt-4">
            <div className="text-2xl sm:text-3xl font-black text-[#2C1810]">
              ₹{summaryMetrics.totalSales.toLocaleString('en-IN')}
            </div>
            <p className="mt-1 text-[11px] font-bold text-[#7A6455]">
              Recorded for {appliedRange.isSingleDay ? 'this date' : 'selected range'}
            </p>
          </div>
        </div>

        {/* Card 2: Completed Orders (Clickable -> Scrolls to Orders Table) */}
        <div
          onClick={handleScrollToOrders}
          className="group cursor-pointer flex flex-col justify-between rounded-3xl border border-[#EADBCE] bg-white p-5 shadow-xs transition-all hover:border-[#C68B59] hover:shadow-md hover:-translate-y-0.5 active:scale-98"
          title="Click to view Today's Orders table below"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
              Completed Orders
            </span>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-base font-bold text-emerald-700 border border-emerald-200 group-hover:bg-emerald-100 transition-colors">
              🧾
            </span>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-black text-[#2C1810]">
                {summaryMetrics.orderCount}
              </span>
              <span className="text-xs font-bold text-[#7A6455]">orders</span>
            </div>
            <p className="mt-1 text-[11px] font-bold text-emerald-700 flex items-center gap-1 group-hover:underline">
              <span>View Today&apos;s Orders Table</span>
              <span>&darr;</span>
            </p>
          </div>
        </div>

        {/* Card 3: Average Order Value (AOV) */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#EADBCE] bg-white p-5 shadow-xs transition-all hover:border-[#C68B59]/60">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#7A6455]">
              Average Order Value
            </span>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F7EFE6] text-base font-bold text-[#A2622F] border border-[#EADBCE]">
              📈
            </span>
          </div>
          <div className="mt-4">
            <div className="text-2xl sm:text-3xl font-black text-[#2C1810]">
              ₹{summaryMetrics.aov.toLocaleString('en-IN')}
            </div>
            <p className="mt-1 text-[11px] font-bold text-[#7A6455]">
              Average ticket size per order
            </p>
          </div>
        </div>

        {/* Card 4: Active Menu Items (Live stock availability) */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#EADBCE] bg-white p-5 shadow-xs transition-all hover:border-[#C68B59]/60">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#7A6455]">
              Active Menu Items
            </span>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F7EFE6] text-base font-bold text-[#A2622F] border border-[#EADBCE]">
              🍰
            </span>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black text-[#2C1810]">
                {summaryMetrics.activeProducts}
              </span>
              <span className="text-sm font-bold text-[#7A6455]">
                / {summaryMetrics.totalProducts} In Stock
              </span>
            </div>
            <p className="mt-1 text-[11px] font-bold text-[#A2622F]">
              {summaryMetrics.totalProducts > 0
                ? `${Math.round((summaryMetrics.activeProducts / summaryMetrics.totalProducts) * 100)}% available on POS register`
                : 'Live catalog status'}
            </p>
          </div>
        </div>
      </div>

      {/* 2. Today's Orders Table (Placed directly below Summary Cards) */}
      <section
        ref={ordersTableRef}
        id="todays-orders-table"
        className="flex flex-col rounded-3xl border border-[#EADBCE] bg-white shadow-xs overflow-hidden scroll-mt-20"
      >
        {/* Table Header & Search/Filters */}
        <div className="border-b border-[#EADBCE] bg-white p-4 sm:p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-[#2C1810]">
                  {appliedRange.isSingleDay ? "Today's Orders" : 'Completed Orders'}
                </h3>
                <span className="rounded-full bg-[#F7EFE6] px-2.5 py-0.5 text-xs font-black text-[#A2622F] border border-[#EADBCE]">
                  {tableOrders.length} {tableOrders.length === 1 ? 'order' : 'orders'}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-semibold text-[#7A6455]">
                Every completed transaction for {appliedRange.sublabel} (newest first)
              </p>
            </div>

            {/* Total Filtered Value */}
            <div className="text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#7A6455] block">Period Total</span>
              <span className="text-lg font-black text-[#A2622F]">
                ₹{tableOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[220px]">
              <span className="absolute left-3.5 top-2.5 text-xs text-[#7A6455]">🔍</span>
              <input
                type="text"
                placeholder="Search order # (LBN-1001) or token..."
                value={orderSearchQuery}
                onChange={(e) => setOrderSearchQuery(e.target.value)}
                className="w-full rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] py-2 pl-9 pr-8 text-xs font-bold text-[#2C1810] placeholder:text-[#8C7667] outline-none focus:border-[#C68B59] focus:bg-white"
              />
              {orderSearchQuery && (
                <button
                  type="button"
                  onClick={() => setOrderSearchQuery('')}
                  className="cursor-pointer absolute right-3 top-2.5 text-xs text-[#7A6455] hover:text-[#2C1810]"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Dining Mode Filter */}
            <div className="flex items-center gap-1 rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] p-1 text-xs">
              {['All', 'Takeaway', 'Dine in'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSelectedServiceFilter(mode)}
                  className={`cursor-pointer rounded-xl px-2.5 sm:px-3 py-1 font-bold transition-all ${
                    selectedServiceFilter === mode
                      ? 'bg-[#C68B59] text-white shadow-2xs'
                      : 'text-[#7A6455] hover:text-[#2C1810]'
                  }`}
                >
                  {mode === 'All' ? 'All Modes' : mode === 'Dine in' ? '🍽️ Dine In' : '🛍️ Takeaway'}
                </button>
              ))}
            </div>

            {/* Payment Method Filter */}
            <div className="flex items-center gap-1 rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] p-1 text-xs">
              {['All', 'UPI', 'Cash', 'Card'].map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => setSelectedPaymentFilter(pm)}
                  className={`cursor-pointer rounded-xl px-2.5 sm:px-3 py-1 font-bold transition-all ${
                    selectedPaymentFilter === pm
                      ? 'bg-[#C68B59] text-white shadow-2xs'
                      : 'text-[#7A6455] hover:text-[#2C1810]'
                  }`}
                >
                  {pm === 'All' ? 'All Pay' : pm}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Orders Table Container */}
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="flex h-56 items-center justify-center">
              <div className="flex flex-col items-center gap-2">
                <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#C68B59] border-t-transparent" />
                <p className="text-xs font-bold text-[#7A6455]">Loading orders from store database...</p>
              </div>
            </div>
          ) : tableOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <span className="text-4xl mb-2">🍽️</span>
              <h4 className="text-sm font-black text-[#2C1810]">No Orders Found</h4>
              <p className="text-xs font-medium text-[#7A6455] max-w-sm mt-1">
                {orders.length === 0
                  ? `No completed orders were logged for ${appliedRange.sublabel}.`
                  : 'No orders match your search keyword or selected filters.'}
              </p>
              {(orderSearchQuery || selectedServiceFilter !== 'All' || selectedPaymentFilter !== 'All') && (
                <button
                  type="button"
                  onClick={() => {
                    setOrderSearchQuery('');
                    setSelectedServiceFilter('All');
                    setSelectedPaymentFilter('All');
                  }}
                  className="mt-3 cursor-pointer text-xs font-bold text-[#A2622F] hover:underline"
                >
                  Reset search &amp; filters
                </button>
              )}
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#EADBCE] bg-[#F7EFE6]/70 text-[11px] font-black uppercase tracking-wider text-[#7A6455]">
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Token</th>
                  <th className="py-3 px-4">Time (IST)</th>
                  <th className="py-3 px-4">Dining Mode</th>
                  <th className="py-3 px-4">Table</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Order Total</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EAE1]">
                {tableOrders.map((ord) => (
                  <tr
                    key={ord._id || ord.id || ord.orderNumber}
                    className="hover:bg-[#FAF7F2] transition-colors"
                  >
                    {/* Order # */}
                    <td className="py-3.5 px-4 font-black text-[#2C1810] whitespace-nowrap">
                      {ord.orderNumber}
                    </td>

                    {/* Token */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex rounded-lg bg-[#F7EFE6] px-2 py-0.5 text-[11px] font-black text-[#A2622F] border border-[#EADBCE]">
                        {ord.pickupToken || '--'}
                      </span>
                    </td>

                    {/* Time */}
                    <td className="py-3.5 px-4 text-[#7A6455] font-semibold whitespace-nowrap">
                      {formatKolkataTime(ord.createdAt)}
                    </td>

                    {/* Dining Mode */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          ord.serviceType === 'Dine in'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-blue-100 text-blue-900'
                        }`}
                      >
                        {ord.serviceType === 'Dine in' ? '🍽️ Dine In' : '🛍️ Takeaway'}
                      </span>
                    </td>

                    {/* Table */}
                    <td className="py-3.5 px-4 text-[#2C1810] font-bold whitespace-nowrap">
                      {ord.tableNumber || '-'}
                    </td>

                    {/* Payment Method */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-black ${
                          ord.paymentMethod === 'UPI'
                            ? 'bg-blue-50 text-blue-800 border border-blue-200'
                            : ord.paymentMethod === 'Cash'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-purple-50 text-purple-800 border border-purple-200'
                        }`}
                      >
                        {ord.paymentMethod}
                      </span>
                    </td>

                    {/* Order Total */}
                    <td className="py-3.5 px-4 text-right font-black text-[#2C1810] whitespace-nowrap">
                      ₹{Number(ord.total).toLocaleString('en-IN')}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-black text-emerald-800 border border-emerald-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                        <span>PAID</span>
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setInspectingOrder(ord)}
                          className="cursor-pointer inline-flex items-center gap-1 rounded-xl border border-[#EADBCE] bg-white px-2.5 py-1 text-[11px] font-bold text-[#7A6455] hover:border-[#C68B59] hover:text-[#2C1810] active:scale-95 shadow-2xs transition-all"
                          title="View order details and item instructions"
                        >
                          <span>👁️</span>
                          <span>Details</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (onSelectOrderToReprint) onSelectOrderToReprint(ord);
                          }}
                          className="cursor-pointer inline-flex items-center gap-1 rounded-xl bg-[#F7EFE6] border border-[#EADBCE] px-2.5 py-1 text-[11px] font-bold text-[#A2622F] hover:bg-[#C68B59] hover:text-white active:scale-95 shadow-2xs transition-all"
                          title="Reprint Kitchen Order Ticket"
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
          )}
        </div>
      </section>

      {/* 3. Sales Breakdown & Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payment Methods Breakdown */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#EADBCE] bg-white p-5 sm:p-6 shadow-xs">
          <div>
            <div className="flex items-center justify-between border-b border-[#F0EAE1] pb-3.5">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#F7EFE6] text-sm">
                  💳
                </span>
                <h3 className="text-base font-black text-[#2C1810]">
                  Payment Collections
                </h3>
              </div>
              <span className="text-xs font-bold text-[#7A6455]">
                Total: ₹{summaryMetrics.totalSales.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="mt-5 space-y-4">
              {/* UPI */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2 text-blue-800">
                    <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                    UPI QR ({summaryMetrics.payment.UPI.count} orders)
                  </span>
                  <span className="text-[#2C1810] font-black">
                    ₹{summaryMetrics.payment.UPI.total.toLocaleString('en-IN')}{' '}
                    <span className="text-[#7A6455] font-semibold text-[11px]">
                      (
                      {summaryMetrics.totalSales > 0
                        ? Math.round((summaryMetrics.payment.UPI.total / summaryMetrics.totalSales) * 100)
                        : 0}
                      %)
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#FAF7F2]">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-500"
                    style={{
                      width: `${
                        summaryMetrics.totalSales > 0
                          ? Math.round((summaryMetrics.payment.UPI.total / summaryMetrics.totalSales) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              {/* Cash */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2 text-emerald-800">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                    Cash Tendered ({summaryMetrics.payment.Cash.count} orders)
                  </span>
                  <span className="text-[#2C1810] font-black">
                    ₹{summaryMetrics.payment.Cash.total.toLocaleString('en-IN')}{' '}
                    <span className="text-[#7A6455] font-semibold text-[11px]">
                      (
                      {summaryMetrics.totalSales > 0
                        ? Math.round((summaryMetrics.payment.Cash.total / summaryMetrics.totalSales) * 100)
                        : 0}
                      %)
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#FAF7F2]">
                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                    style={{
                      width: `${
                        summaryMetrics.totalSales > 0
                          ? Math.round((summaryMetrics.payment.Cash.total / summaryMetrics.totalSales) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              {/* Card */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-2 text-purple-800">
                    <span className="h-2.5 w-2.5 rounded-full bg-purple-600" />
                    Card POS ({summaryMetrics.payment.Card.count} orders)
                  </span>
                  <span className="text-[#2C1810] font-black">
                    ₹{summaryMetrics.payment.Card.total.toLocaleString('en-IN')}{' '}
                    <span className="text-[#7A6455] font-semibold text-[11px]">
                      (
                      {summaryMetrics.totalSales > 0
                        ? Math.round((summaryMetrics.payment.Card.total / summaryMetrics.totalSales) * 100)
                        : 0}
                      %)
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#FAF7F2]">
                  <div
                    className="h-full rounded-full bg-purple-600 transition-all duration-500"
                    style={{
                      width: `${
                        summaryMetrics.totalSales > 0
                          ? Math.round((summaryMetrics.payment.Card.total / summaryMetrics.totalSales) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Dining Formats Breakdown */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#EADBCE] bg-white p-5 sm:p-6 shadow-xs">
          <div>
            <div className="flex items-center justify-between border-b border-[#F0EAE1] pb-3.5">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#F7EFE6] text-sm">
                  🍽️
                </span>
                <h3 className="text-base font-black text-[#2C1810]">
                  Dining Mode Split
                </h3>
              </div>
              <span className="text-xs font-bold text-[#7A6455]">
                {summaryMetrics.orderCount} total completed
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4">
              {/* Takeaway Box */}
              <div className="flex flex-col rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] p-4">
                <span className="text-2xl">🛍️</span>
                <span className="mt-2 text-xs font-black text-[#2C1810]">Takeaway</span>
                <div className="mt-1 text-2xl font-black text-[#2C1810]">
                  {summaryMetrics.service.Takeaway.count}
                  <span className="text-xs font-bold text-[#7A6455] ml-1">orders</span>
                </div>
                <span className="mt-1 text-xs font-black text-[#A2622F]">
                  ₹{summaryMetrics.service.Takeaway.total.toLocaleString('en-IN')}
                </span>
              </div>

              {/* Dine-In Box */}
              <div className="flex flex-col rounded-2xl border border-[#EADBCE] bg-[#FAF7F2] p-4">
                <span className="text-2xl">🍽️</span>
                <span className="mt-2 text-xs font-black text-[#2C1810]">Dine In</span>
                <div className="mt-1 text-2xl font-black text-[#2C1810]">
                  {summaryMetrics.service['Dine in'].count}
                  <span className="text-xs font-bold text-[#7A6455] ml-1">orders</span>
                </div>
                <span className="mt-1 text-xs font-black text-[#A2622F]">
                  ₹{summaryMetrics.service['Dine in'].total.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Hourly Sales Chart (Today/Yesterday) OR Daily Sales Chart (Multi-day) */}
      <div className="flex flex-col rounded-3xl border border-[#EADBCE] bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#F0EAE1] pb-3.5">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#F7EFE6] text-sm">
              📊
            </span>
            <div>
              <h3 className="text-base font-black text-[#2C1810]">
                {appliedRange.isSingleDay ? 'Hourly Sales Velocity' : 'Daily Sales Trend'}
              </h3>
              <p className="text-[11px] font-semibold text-[#7A6455]">
                {appliedRange.isSingleDay
                  ? 'Transaction volume by hour (9 AM – 11 PM IST)'
                  : 'Daily recorded sales across the selected date range'}
              </p>
            </div>
          </div>
          <span className="text-xs font-black text-[#A2622F] bg-[#F7EFE6] px-3 py-1 rounded-xl border border-[#EADBCE] self-start sm:self-auto">
            All amounts in ₹
          </span>
        </div>

        {/* Chart Visualization */}
        <div className="mt-6">
          {appliedRange.isSingleDay ? (
            /* Hourly Bars */
            <div className="flex items-end gap-1.5 sm:gap-2.5 h-44 sm:h-52 pt-6 pb-2 overflow-x-auto">
              {hourlyChartData.map((slot) => (
                <div
                  key={slot.hour}
                  className="flex flex-1 min-w-[28px] sm:min-w-[36px] flex-col items-center h-full justify-end group relative"
                >
                  {/* Tooltip */}
                  <div className="pointer-events-none absolute -top-12 z-20 hidden rounded-xl bg-[#2C1810] px-2.5 py-1 text-[10px] font-bold text-white shadow-lg group-hover:flex flex-col items-center whitespace-nowrap">
                    <span>{slot.label}</span>
                    <span className="text-[#C68B59]">₹{slot.total} ({slot.count} ord)</span>
                  </div>

                  {/* Amount Badge if > 0 */}
                  {slot.total > 0 && (
                    <span className="text-[9px] font-bold text-[#A2622F] mb-1 truncate hidden sm:block">
                      ₹{slot.total}
                    </span>
                  )}

                  {/* Bar */}
                  <div
                    className={`w-full rounded-t-xl transition-all duration-300 ${
                      slot.total > 0
                        ? 'bg-[#C68B59] group-hover:bg-[#B37947] shadow-xs'
                        : 'bg-[#F0EAE1]/70 h-2'
                    }`}
                    style={{
                      height: slot.total > 0 ? `${Math.max(slot.percent, 8)}%` : '8px',
                    }}
                  />

                  {/* X Axis Label */}
                  <span className="mt-2 text-[10px] font-extrabold text-[#7A6455] whitespace-nowrap">
                    {slot.label.replace(' ', '')}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            /* Multi-Day Daily Bars */
            <div className="flex items-end gap-3 h-48 sm:h-56 pt-6 pb-2 overflow-x-auto">
              {dailyChartData.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs font-semibold text-[#7A6455]">
                  No sales recorded in this multi-day range.
                </div>
              ) : (
                dailyChartData.map((d) => (
                  <div
                    key={d.dateKey}
                    className="flex flex-1 min-w-[50px] flex-col items-center h-full justify-end group relative"
                  >
                    {/* Tooltip */}
                    <div className="pointer-events-none absolute -top-12 z-20 hidden rounded-xl bg-[#2C1810] px-2.5 py-1 text-[10px] font-bold text-white shadow-lg group-hover:flex flex-col items-center whitespace-nowrap">
                      <span>{d.label}</span>
                      <span className="text-[#C68B59]">₹{d.total} ({d.count} orders)</span>
                    </div>

                    <span className="text-[10px] font-bold text-[#A2622F] mb-1 hidden sm:block">
                      ₹{d.total}
                    </span>

                    <div
                      className="w-full rounded-t-xl bg-[#C68B59] group-hover:bg-[#B37947] shadow-xs transition-all duration-300"
                      style={{
                        height: `${Math.max(d.percent, 8)}%`,
                      }}
                    />

                    <span className="mt-2 text-[10px] font-extrabold text-[#7A6455] whitespace-nowrap">
                      {d.label}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Order Details Modal (when an order is inspected) */}
      <AdminOrderDetailsModal
        order={inspectingOrder}
        isOpen={!!inspectingOrder}
        onClose={() => setInspectingOrder(null)}
        onReprintKOT={onSelectOrderToReprint}
      />
    </div>
  );
}
