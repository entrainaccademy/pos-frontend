import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { fetchProducts, fetchSavedOrders, fetchTables, createOrder } from '../services/api';

export default function WaiterDashboard({ user, token, onLogout, onOpenProfile, onSwitchToPOS }) {
  const [tables, setTables] = useState([]);

  const [selectedTable, setSelectedTable] = useState(null);
  const [products, setProducts] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [tableCart, setTableCart] = useState([]);
  const [kitchenNotes, setKitchenNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notification, setNotification] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);

  const loadData = useCallback(async () => {
    try {
      const [prods, ords, liveTables] = await Promise.all([
        fetchProducts(token),
        fetchSavedOrders(token),
        fetchTables({ activeOnly: true }, token).catch(() => []),
      ]);
      if (prods) setProducts(prods);
      if (ords) setRecentOrders(ords.filter((o) => o.serviceType === 'Dine in'));
      if (Array.isArray(liveTables)) {
        setTables(
          liveTables.map((t) => ({
            id: t._id || t.id,
            _id: t._id || t.id,
            number: t.name,
            name: t.name,
            capacity: t.capacity,
            status:
              t.status === 'Occupied'
                ? 'occupied'
                : t.status === 'Reserved'
                ? 'ready_to_bill'
                : 'available',
            activeOrderNumber: t.activeOrder?.orderNumber || null,
          }))
        );
      }
    } catch (err) {
      console.warn('Waiter portal data loading error:', err.message);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const handleSync = () => loadData();
    window.addEventListener('laban_tables_updated', handleSync);
    window.addEventListener('laban_order_created', handleSync);
    window.addEventListener('laban_order_updated', handleSync);
    return () => {
      window.removeEventListener('laban_tables_updated', handleSync);
      window.removeEventListener('laban_order_created', handleSync);
      window.removeEventListener('laban_order_updated', handleSync);
    };
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === 'All') return products;
    return products.filter((p) => p.category === selectedCategory);
  }, [products, selectedCategory]);

  const cartTotal = useMemo(() => {
    return tableCart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }, [tableCart]);

  const handleSelectTable = (tbl) => {
    setSelectedTable(tbl);
    setTableCart([]);
    setKitchenNotes('');
  };

  const handleAddToCart = (product) => {
    setTableCart((prev) => {
      const existing = prev.find((i) => i.id === (product.id || product._id));
      if (existing) {
        return prev.map((i) =>
          i.id === (product.id || product._id) ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { id: product.id || product._id, name: product.name, price: product.price, quantity: 1 }];
    });
  };

  const handleUpdateQty = (id, delta) => {
    setTableCart((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const handleSendToKitchen = async () => {
    if (!selectedTable || tableCart.length === 0) return;
    setIsSubmitting(true);
    try {
      const orderPayload = {
        serviceType: 'Dine in',
        tableId: selectedTable._id || selectedTable.id,
        tableNumber: selectedTable.number,
        items: tableCart,
        subtotal: cartTotal,
        tax: Math.round(cartTotal * 0.05),
        total: Math.round(cartTotal * 1.05),
        paymentMethod: 'Cash',
        kitchenNotes,
      };

      const res = await createOrder(orderPayload, token);
      setNotification(`Ticket sent to kitchen for ${selectedTable.number}! Order: ${res.orderNumber || 'Saved'}`);
      setTables((prev) =>
        prev.map((t) => (t.id === selectedTable.id ? { ...t, status: 'occupied' } : t))
      );
      setSelectedTable(null);
      setTableCart([]);
      setTimeout(() => setNotification(null), 4000);
    } catch (err) {
      alert('Failed to dispatch order to kitchen: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans select-none">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 sticky top-0 z-30 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-md bg-orange-500 text-white flex items-center justify-center shadow-xs">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-slate-900 tracking-tight">NexPOS Floor Waiter Portal</h1>
              <span className="rounded px-1.5 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-semibold uppercase tracking-wider">
                Floor Service
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Staff: <span className="font-medium text-slate-700">{user?.name || 'Floor Waiter'}</span> • {tables.length} Active Tables
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onSwitchToPOS && (
            <button
              type="button"
              onClick={onSwitchToPOS}
              className="rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
            >
              Counter POS
            </button>
          )}
          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
            >
              My Profile
            </button>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="rounded-md border border-rose-200 bg-white hover:bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-600 transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </header>

      {notification && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2 text-xs text-emerald-800 font-medium text-center">
          {notification}
        </div>
      )}

      {/* Main Waiter Body */}
      <div className="flex-1 p-6 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Table Map & Order Taking */}
        <div className="lg:col-span-2 space-y-6">
          {/* Table Map Section */}
          <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Restaurant Floor Tables</h2>
                <p className="text-xs text-slate-500">Tap any table to assign or take an order ticket</p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Available</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-500" /> Occupied</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-blue-500" /> Billed</span>
              </div>
            </div>

            {tables.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-xs text-slate-500">
                No active tables found. Ask an admin or manager to add tables in Table Management.
              </div>
            ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
              {tables.map((tbl) => {
                const isSelected = selectedTable?.id === tbl.id;
                const statusColor =
                  tbl.status === 'occupied'
                    ? 'border-amber-300 bg-amber-50/60 text-amber-900'
                    : tbl.status === 'ready_to_bill'
                    ? 'border-blue-300 bg-blue-50/60 text-blue-900'
                    : 'border-emerald-300 bg-emerald-50/40 text-emerald-900';

                return (
                  <button
                    key={tbl.id}
                    type="button"
                    onClick={() => handleSelectTable(tbl)}
                    className={`p-2.5 rounded-md border text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${statusColor} ${
                      isSelected ? 'ring-2 ring-orange-500 shadow-xs' : 'hover:shadow-2xs'
                    }`}
                  >
                    <span className="text-sm font-bold">{tbl.number}</span>
                    <span className="text-[10px] font-medium uppercase tracking-wider opacity-80">
                      {tbl.status === 'occupied' ? 'Occupied' : tbl.status === 'ready_to_bill' ? 'Billed' : 'Open'}
                    </span>
                  </button>
                );
              })}
            </div>
            )}
          </div>

          {/* Menu Catalog for Selected Table */}
          {selectedTable && (
            <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-sm font-bold text-slate-900">
                  Select Items for <span className="text-orange-600">{selectedTable.number}</span>
                </h3>
                <div className="flex items-center gap-1">
                  {['All', 'Dessert', 'Drink'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                        selectedCategory === cat
                          ? 'bg-orange-500 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1">
                {filteredProducts.map((p) => (
                  <button
                    key={p.id || p._id}
                    type="button"
                    onClick={() => handleAddToCart(p)}
                    className="p-2.5 rounded-md border border-slate-200 hover:border-orange-300 hover:bg-orange-50/20 text-left transition-colors cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-medium text-slate-900">{p.name}</div>
                      <div className="text-xs font-bold text-orange-600">₹{p.price}</div>
                    </div>
                    <span className="h-6 w-6 rounded bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-700">
                      +
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Col: Active Order Ticket for Table */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                {selectedTable ? `Order Ticket: ${selectedTable.number}` : 'Order Ticket'}
              </h3>
              {selectedTable && (
                <button
                  type="button"
                  onClick={() => setSelectedTable(null)}
                  className="text-xs text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {!selectedTable ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                Select a table on the floor map to create or update an order.
              </div>
            ) : tableCart.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No items added yet. Tap items from the menu to build the order ticket.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {tableCart.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-2 rounded-md bg-slate-50 border border-slate-100 text-xs"
                    >
                      <div className="font-medium text-slate-800">{item.name}</div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleUpdateQty(item.id, -1)}
                          className="h-5 w-5 rounded bg-white border border-slate-300 text-slate-700 font-bold flex items-center justify-center cursor-pointer hover:bg-slate-50"
                        >
                          -
                        </button>
                        <span className="font-semibold px-1">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => handleUpdateQty(item.id, 1)}
                          className="h-5 w-5 rounded bg-white border border-slate-300 text-slate-700 font-bold flex items-center justify-center cursor-pointer hover:bg-slate-50"
                        >
                          +
                        </button>
                        <span className="font-bold text-slate-900 w-12 text-right">
                          ₹{item.price * item.quantity}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-600">Kitchen Notes:</label>
                  <input
                    type="text"
                    value={kitchenNotes}
                    onChange={(e) => setKitchenNotes(e.target.value)}
                    placeholder="e.g. Extra chocolate, no nuts, urgent"
                    className="w-full text-xs h-8 px-2.5 rounded-md border border-slate-300 bg-white outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                  />
                </div>

                <div className="border-t border-slate-100 pt-2.5 space-y-1 text-xs">
                  <div className="flex justify-between text-slate-500">
                    <span>Subtotal:</span>
                    <span>₹{cartTotal}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>GST (5%):</span>
                    <span>₹{Math.round(cartTotal * 0.05)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-100">
                    <span>Total:</span>
                    <span className="text-orange-600">₹{Math.round(cartTotal * 1.05)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSendToKitchen}
                  className="w-full rounded-md bg-orange-500 hover:bg-orange-600 h-9 text-xs font-medium text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Dispatching...' : 'Send Ticket to Kitchen'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
