import React, { useState, useEffect, useMemo } from 'react';
import { fetchSavedOrders } from '../../services/api';

export default function ManagerTables({ token, onSwitchToPOS }) {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedFilter, setSelectedFilter] = useState('all'); // all, available, occupied

  useEffect(() => {
    async function loadTableOrders() {
      setIsLoading(true);
      try {
        const ords = await fetchSavedOrders();
        setOrders(ords || []);
      } catch (err) {
        console.warn('Could not load table orders:', err.message);
      } finally {
        setIsLoading(false);
      }
    }
    loadTableOrders();
  }, []);

  // Compute live state for 12 restaurant tables
  const tables = useMemo(() => {
    const today = new Date().toDateString();
    const activeDineInOrders = orders.filter(
      (o) =>
        o.serviceType === 'Dine in' &&
        o.paymentStatus !== 'CANCELLED' &&
        o.orderStatus !== 'CANCELLED'
    );

    return Array.from({ length: 12 }, (_, i) => {
      const tableNum = `T-${i + 1}`;
      // Find latest order on this table
      const tableOrder = activeDineInOrders.find(
        (o) => (o.tableNumber === tableNum || o.tableNumber === `Table ${i + 1}`)
      );

      const capacity = i < 4 ? 2 : i < 10 ? 4 : 6;
      const isOccupied = !!tableOrder;

      return {
        id: tableNum,
        number: tableNum,
        capacity,
        status: isOccupied ? 'occupied' : 'available',
        activeOrder: tableOrder || null,
        guests: isOccupied ? Math.min(capacity, (tableOrder.items?.length || 2)) : 0,
        runningTotal: tableOrder?.total || 0,
        seatedTime: tableOrder ? new Date(tableOrder.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null,
      };
    });
  }, [orders]);

  const filteredTables = useMemo(() => {
    if (selectedFilter === 'all') return tables;
    return tables.filter((t) => t.status === selectedFilter);
  }, [tables, selectedFilter]);

  const occupiedCount = tables.filter((t) => t.status === 'occupied').length;
  const availableCount = tables.length - occupiedCount;
  const totalOccupancyRate = Math.round((occupiedCount / tables.length) * 100);

  return (
    <div className="space-y-5 text-slate-800">
      {/* Header & Quick Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            Dining Tables &amp; Floor Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time table occupancy, diner capacity, running bills, and counter dispatch.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSwitchToPOS}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-orange-500 px-3.5 py-1.5 text-xs font-medium text-white shadow-2xs hover:bg-orange-600 transition-colors"
          >
            <span>New Dine-In Order</span>
          </button>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Total Tables</span>
          <div className="text-xl font-bold font-mono text-slate-900 mt-1">{tables.length}</div>
          <span className="text-[10px] text-slate-500 font-normal">Main dining floor</span>
        </div>

        <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Occupied</span>
          <div className="text-xl font-bold font-mono text-amber-600 mt-1">{occupiedCount}</div>
          <span className="text-[10px] text-slate-500 font-normal">{totalOccupancyRate}% occupancy rate</span>
        </div>

        <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Available</span>
          <div className="text-xl font-bold font-mono text-emerald-600 mt-1">{availableCount}</div>
          <span className="text-[10px] text-slate-500 font-normal">Ready for walk-in guests</span>
        </div>

        <div className="bg-white rounded-lg p-3.5 border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Active Table Sales</span>
          <div className="text-xl font-bold font-mono text-slate-900 mt-1">
            ₹{tables.reduce((sum, t) => sum + (Number(t.runningTotal) || 0), 0).toFixed(0)}
          </div>
          <span className="text-[10px] text-slate-500 font-normal">Unsettled / running bills</span>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5">
        {[
          { id: 'all', label: `All Tables (${tables.length})` },
          { id: 'occupied', label: `Occupied (${occupiedCount})` },
          { id: 'available', label: `Available (${availableCount})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSelectedFilter(tab.id)}
            className={`cursor-pointer px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              selectedFilter === tab.id
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Table Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
        {filteredTables.map((tbl) => (
          <div
            key={tbl.id}
            className={`rounded-lg p-4 border transition-colors flex flex-col justify-between ${
              tbl.status === 'occupied'
                ? 'bg-amber-50/20 border-amber-300 shadow-2xs'
                : 'bg-white border-slate-200 shadow-2xs hover:border-slate-300'
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-slate-900 tracking-tight">{tbl.number}</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider ${
                    tbl.status === 'occupied'
                      ? 'bg-amber-100 text-amber-800 border border-amber-200'
                      : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  }`}
                >
                  {tbl.status === 'occupied' ? 'Occupied' : 'Available'}
                </span>
              </div>

              <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Capacity:</span>
                  <span className="font-medium text-slate-800">{tbl.capacity} Seats</span>
                </div>

                {tbl.status === 'occupied' ? (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Seated At:</span>
                      <span className="font-medium text-slate-800">{tbl.seatedTime || 'Active'}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Order:</span>
                      <span className="font-mono font-medium text-orange-600">
                        {tbl.activeOrder?.orderNumber || 'Dine-In'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                      <span className="font-medium text-slate-700">Bill Total:</span>
                      <span className="font-bold font-mono text-slate-900 text-xs">
                        ₹{Number(tbl.runningTotal || 0).toFixed(2)}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="py-3 text-center text-xs text-slate-400 font-normal">
                    Table is clean &amp; ready
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-slate-100">
              <button
                type="button"
                onClick={onSwitchToPOS}
                className="w-full cursor-pointer rounded border border-slate-300 bg-white py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
              >
                {tbl.status === 'occupied' ? 'Open POS Order' : 'Assign Diners'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
