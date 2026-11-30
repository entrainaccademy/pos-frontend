import React, { useState, useEffect, useMemo } from 'react';
import { fetchSavedOrders } from '../../services/api';

export default function ManagerCustomers({ token }) {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTier, setSelectedTier] = useState('all');

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        const ords = await fetchSavedOrders();
        setOrders(ords || []);
      } catch (err) {
        console.warn('Customer orders fetch error:', err.message);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  // Aggregate customers from orders
  const customers = useMemo(() => {
    const customerMap = {};

    orders.forEach((ord) => {
      const name = ord.customerName || (ord.tableNumber ? `Guest (${ord.tableNumber})` : 'Walk-in Diner');
      const phone = ord.customerPhone || '—';
      const key = phone !== '—' ? phone : `${name}-${ord.orderNumber?.slice(0, 4) || 'cust'}`;

      if (!customerMap[key]) {
        customerMap[key] = {
          id: key,
          name,
          phone,
          ordersCount: 0,
          totalSpent: 0,
          lastOrderDate: ord.createdAt,
          servicePref: ord.serviceType || 'Takeaway',
        };
      }

      customerMap[key].ordersCount += 1;
      customerMap[key].totalSpent += Number(ord.total) || 0;
      if (new Date(ord.createdAt) > new Date(customerMap[key].lastOrderDate)) {
        customerMap[key].lastOrderDate = ord.createdAt;
      }
    });

    // Provide default sample customers if no saved orders with customer phones yet
    const entries = Object.values(customerMap);
    if (entries.length === 0) {
      return [
        { id: 'c1', name: 'Kasim Shaikh', phone: '+91 98201 44521', ordersCount: 8, totalSpent: 2640, lastOrderDate: new Date().toISOString(), servicePref: 'Dine in' },
        { id: 'c2', name: 'Ayaan Patel', phone: '+91 98334 11290', ordersCount: 5, totalSpent: 1850, lastOrderDate: new Date(Date.now() - 86400000).toISOString(), servicePref: 'Takeaway' },
        { id: 'c3', name: 'Fatima Zoya', phone: '+91 91672 90812', ordersCount: 12, totalSpent: 4920, lastOrderDate: new Date(Date.now() - 172800000).toISOString(), servicePref: 'Home Delivery' },
        { id: 'c4', name: 'Rohan Sharma', phone: '+91 99200 88712', ordersCount: 3, totalSpent: 980, lastOrderDate: new Date(Date.now() - 259200000).toISOString(), servicePref: 'Dine in' },
        { id: 'c5', name: 'Zoya Khan', phone: '+91 98192 33412', ordersCount: 6, totalSpent: 2190, lastOrderDate: new Date(Date.now() - 345600000).toISOString(), servicePref: 'Takeaway' },
      ];
    }

    return entries.map((c) => {
      let tier = 'Bronze';
      if (c.totalSpent > 3000 || c.ordersCount > 10) tier = 'Gold';
      else if (c.totalSpent > 1500 || c.ordersCount > 4) tier = 'Silver';
      return { ...c, tier };
    });
  }, [orders]);

  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const matchesSearch =
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.phone.includes(searchQuery);
      const matchesTier = selectedTier === 'all' || c.tier?.toLowerCase() === selectedTier.toLowerCase();
      return matchesSearch && matchesTier;
    });
  }, [customers, searchQuery, selectedTier]);

  const totalRevenueFromCustomers = customers.reduce((sum, c) => sum + c.totalSpent, 0);

  return (
    <div className="space-y-6 text-slate-800">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Customer Directory &amp; Loyalty
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Profiles, purchase history, order volume, and dining preferences.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Total Customers</span>
          <div className="text-xl font-bold font-mono text-slate-900 mt-1">{customers.length}</div>
          <span className="text-[10px] text-slate-500 font-normal">Registered guest profiles</span>
        </div>

        <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Total Lifetime Spend</span>
          <div className="text-xl font-bold font-mono text-emerald-600 mt-1">₹{totalRevenueFromCustomers.toLocaleString('en-IN')}</div>
          <span className="text-[10px] text-slate-500 font-normal">From customer orders</span>
        </div>

        <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Gold Tier Diners</span>
          <div className="text-xl font-bold font-mono text-slate-900 mt-1">
            {customers.filter((c) => c.tier === 'Gold').length}
          </div>
          <span className="text-[10px] text-slate-500 font-normal">High value regulars</span>
        </div>

        <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Avg Spend / Guest</span>
          <div className="text-xl font-bold font-mono text-slate-900 mt-1">
            ₹{customers.length > 0 ? Math.round(totalRevenueFromCustomers / customers.length) : 0}
          </div>
          <span className="text-[10px] text-slate-500 font-normal">Average ticket lifetime</span>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white rounded-lg p-2.5 border border-slate-200 shadow-2xs">
        <div className="relative w-full sm:w-80">
          <svg className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search by customer name or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-8 pr-3 text-xs rounded-md border border-slate-300 bg-white text-slate-800 placeholder-slate-400 outline-none font-normal focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
          />
        </div>

        <div className="flex items-center gap-1 w-full sm:w-auto overflow-x-auto">
          {['all', 'Gold', 'Silver', 'Bronze'].map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setSelectedTier(tier)}
              className={`cursor-pointer px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                selectedTier === tier
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tier === 'all' ? 'All Tiers' : tier}
            </button>
          ))}
        </div>
      </div>

      {/* Customer Directory Table */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider">
                <th className="px-3.5 py-2.5">Customer Name</th>
                <th className="px-3.5 py-2.5">Contact Phone</th>
                <th className="px-3.5 py-2.5 text-center">Orders</th>
                <th className="px-3.5 py-2.5 text-right">Total Spent</th>
                <th className="px-3.5 py-2.5">Loyalty Tier</th>
                <th className="px-3.5 py-2.5">Preferred Mode</th>
                <th className="px-3.5 py-2.5">Last Visit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-normal">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    No matching customer records found.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((cust) => (
                  <tr key={cust.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-3.5 py-2.5 font-medium text-slate-900">
                      <div className="flex items-center gap-2">
                        <div className="h-6 w-6 rounded bg-slate-100 text-slate-700 font-semibold text-xs flex items-center justify-center border border-slate-200">
                          {cust.name.slice(0, 1)}
                        </div>
                        <span>{cust.name}</span>
                      </div>
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-slate-600">{cust.phone}</td>
                    <td className="px-3.5 py-2.5 text-center font-medium text-slate-800">{cust.ordersCount}</td>
                    <td className="px-3.5 py-2.5 text-right font-bold font-mono text-slate-900">
                      ₹{cust.totalSpent.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider ${
                          cust.tier === 'Gold'
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : cust.tier === 'Silver'
                            ? 'bg-slate-100 text-slate-700 border border-slate-200'
                            : 'bg-orange-50 text-orange-700 border border-orange-200'
                        }`}
                      >
                        {cust.tier || 'Standard'}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600">{cust.servicePref}</td>
                    <td className="px-3.5 py-2.5 text-slate-500">
                      {new Date(cust.lastOrderDate).toLocaleDateString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
