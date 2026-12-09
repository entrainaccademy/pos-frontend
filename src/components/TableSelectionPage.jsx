import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  fetchTables,
  settleTableOrder,
  transferTable,
  mergeTables,
  unmergeTables,
  mergeOrders,
  updateOrderStatus,
} from '../services/api';
import {
  SOCKET_EVENTS,
  subscribeRealtimeEvents,
  onRealtimeReconnect,
  isRealtimeHealthy,
} from '../services/realtime';
import {
  applyOrderEventToTablesList,
  applyTableRealtimeEvent,
  createConnectionAwareSyncController,
} from '../utils/realtimeSync';

const TABLE_STATUS_COLORS = {
  Available: {
    badgeCircle: 'bg-emerald-600 text-white',
    pill: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    card: 'border-slate-200 bg-white hover:border-emerald-400',
  },
  Occupied: {
    badgeCircle: 'bg-orange-500 text-white',
    pill: 'bg-orange-100 text-orange-800 border-orange-200',
    card: 'border-orange-300 bg-orange-50/30 hover:border-orange-500',
  },
  Reserved: {
    badgeCircle: 'bg-blue-600 text-white',
    pill: 'bg-blue-100 text-blue-800 border-blue-200',
    card: 'border-blue-200 bg-blue-50/30 opacity-85',
  },
};

function TableIllustration({ isOccupied }) {
  return (
    <svg
      className={`w-12 h-10 ${isOccupied ? 'text-orange-400' : 'text-slate-400'}`}
      viewBox="0 0 64 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
    >
      {/* Left chair */}
      <path d="M10 18v18M10 26h8v10" strokeLinecap="round" strokeLinejoin="round" />
      {/* Table */}
      <path d="M18 22h28M32 22v14M25 36h14" strokeLinecap="round" strokeLinejoin="round" />
      {/* Right chair */}
      <path d="M54 18v18M54 26h-8v10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function TableSelectionPage({
  token,
  tables: parentTables = null,
  settings = {},
  pendingDraft = null,
  onConfirmTableOrder,
  onAddMoreItemsToTable,
  onPrintTableKOT,
  onTableBillGenerated,
  onTableOrderSettled,
  onBackToPOS,
  isSubmittingOrder = false,
  orderError = null,
}) {
  const [tables, setTables] = useState(() => (Array.isArray(parentTables) ? parentTables : []));
  const [isLoading, setIsLoading] = useState(() => !(Array.isArray(parentTables) && parentTables.length > 0));
  const [loadError, setLoadError] = useState('');
  const [actionBanner, setActionBanner] = useState('');

  // Filters matching reference UI
  const [selectedSection, setSelectedSection] = useState('All');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Selected table states
  const [selectedAvailableTable, setSelectedAvailableTable] = useState(null);
  const [inspectingTable, setInspectingTable] = useState(null);

  // Occupied order action / checkout states
  const [showCheckoutForm, setShowCheckoutForm] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [cashTendered, setCashTendered] = useState('');
  const [isSettling, setIsSettling] = useState(false);
  const [settleError, setSettleError] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  // Modals: 'transfer' | 'table-merge' | 'order-merge' | null
  const [activeModal, setActiveModal] = useState(null);
  const [modalError, setModalError] = useState('');
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  // Transfer Modal state
  const [transferSourceId, setTransferSourceId] = useState('');
  const [transferDestId, setTransferDestId] = useState('');

  // Table Merge Modal state
  const [tableMergeTab, setTableMergeTab] = useState('merge'); // 'merge' | 'unmerge'
  const [mergePrimaryTableId, setMergePrimaryTableId] = useState('');
  const [mergeSecondaryTableIds, setMergeSecondaryTableIds] = useState([]);

  // Order Merge Modal state
  const [mergeTargetOrderId, setMergeTargetOrderId] = useState('');
  const [mergeSourceOrderIds, setMergeSourceOrderIds] = useState([]);

  const showSuccessBanner = (msg) => {
    setActionBanner(msg);
    setTimeout(() => setActionBanner(''), 4000);
  };

  const loadActiveTables = useCallback(async () => {
    setIsLoading(true);
    setLoadError('');
    try {
      const data = await fetchTables({ activeOnly: true }, token);
      const list = Array.isArray(data) ? data : [];
      setTables(list);
      // Keep inspectingTable synced with updated order/table data
      setInspectingTable((prev) => {
        if (!prev) return null;
        const fresh = list.find((t) => String(t._id || t.id) === String(prev._id || prev.id));
        return fresh && fresh.status === 'Occupied' && fresh.activeOrder ? fresh : null;
      });
    } catch (err) {
      setLoadError(err.message || 'Failed to load restaurant tables.');
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (Array.isArray(parentTables) && parentTables.length > 0) {
      setTables(parentTables);
      setIsLoading(false);
      setInspectingTable((prev) => {
        if (!prev) return null;
        const fresh = parentTables.find((t) => String(t._id || t.id) === String(prev._id || prev.id));
        return fresh && fresh.status === 'Occupied' && fresh.activeOrder ? fresh : null;
      });
    }
  }, [parentTables]);

  useEffect(() => {
    if (Array.isArray(parentTables) && parentTables.length > 0) {
      return;
    }
    loadActiveTables();
  }, [loadActiveTables]);

  useEffect(() => {
    let syncTimer = null;
    const scheduleSync = () => {
      if (syncTimer) return;
      syncTimer = setTimeout(() => {
        syncTimer = null;
        loadActiveTables();
      }, 120);
    };

    const handleTableSocket = (payload) => {
      setTables((prev) => {
        const { nextTables, needsRefetch } = applyTableRealtimeEvent(prev, payload);
        if (needsRefetch) scheduleSync();
        return nextTables;
      });
    };

    const handleOrderSocket = (payload) => {
      const ord = payload?.order || (payload?.orderId || payload?._id ? payload : null);
      if (!ord || payload?.action === 'merge') {
        scheduleSync();
        return;
      }
      setTables((prev) => {
        const next = applyOrderEventToTablesList(prev, ord);
        setInspectingTable((curr) => {
          if (!curr) return null;
          const fresh = next.find((t) => String(t._id || t.id) === String(curr._id || curr.id));
          return fresh && fresh.status === 'Occupied' && fresh.activeOrder ? fresh : null;
        });
        return next;
      });
    };

    const unsubTables = subscribeRealtimeEvents(
      [
        SOCKET_EVENTS.TABLE_CREATED,
        SOCKET_EVENTS.TABLE_UPDATED,
        SOCKET_EVENTS.TABLE_STATUS_CHANGED,
      ],
      handleTableSocket
    );
    const unsubOrders = subscribeRealtimeEvents(
      [
        SOCKET_EVENTS.KOT_CREATED,
        SOCKET_EVENTS.KOT_UPDATED,
        SOCKET_EVENTS.KOT_CANCELLED,
        SOCKET_EVENTS.ORDER_CREATED,
        SOCKET_EVENTS.ORDER_UPDATED,
        SOCKET_EVENTS.ORDER_CANCELLED,
        SOCKET_EVENTS.ORDER_COMPLETED,
      ],
      handleOrderSocket
    );
    const syncController = createConnectionAwareSyncController({
      syncFn: loadActiveTables,
      isHealthyFn: isRealtimeHealthy,
      onReconnectSubscribe: onRealtimeReconnect,
      disconnectedPollMs: 15000,
      healthyReconcileMs: 120000,
      sleepThresholdMs: 30000,
    });

    return () => {
      if (syncTimer) clearTimeout(syncTimer);
      unsubTables();
      unsubOrders();
      syncController.destroy();
    };
  }, [loadActiveTables]);

  // Derived floor/section sidebar pills
  const sectionsList = useMemo(() => {
    const names = Array.from(new Set(tables.map((t) => t.section || 'Main Area')));
    return names;
  }, [tables]);

  // Visible tables after section & search filter
  const visibleTables = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tables.filter((tbl) => {
      const sec = tbl.section || 'Main Area';
      if (selectedSection !== 'All' && sec !== selectedSection) return false;
      if (q) {
        const matchName = String(tbl.name || '').toLowerCase().includes(q);
        const matchCode = String(tbl.tableCode || '').toLowerCase().includes(q);
        const matchOrder = String(tbl.activeOrder?.orderNumber || '').toLowerCase().includes(q);
        return matchName || matchCode || matchOrder;
      }
      return true;
    });
  }, [tables, selectedSection, searchQuery]);

  const statusCounts = useMemo(() => {
    return {
      available: tables.filter((t) => t.status === 'Available').length,
      occupied: tables.filter((t) => t.status === 'Occupied').length,
      reserved: tables.filter((t) => t.status === 'Reserved').length,
    };
  }, [tables]);

  // Distinct active unpaid Dine In orders for Order Merge / Transfer
  const occupiedPrimaryTables = useMemo(() => {
    return tables.filter(
      (t) =>
        t.status === 'Occupied' &&
        t.activeOrder &&
        !t.mergedWithTableId &&
        t.activeOrder.paymentStatus !== 'PAID'
    );
  }, [tables]);

  const availableStandaloneTables = useMemo(() => {
    return tables.filter((t) => t.status === 'Available' && !t.mergedWithTableId);
  }, [tables]);

  const mergedGroups = useMemo(() => {
    return tables.filter((t) => t.isMergedPrimary && Array.isArray(t.mergedTableIds) && t.mergedTableIds.length > 0);
  }, [tables]);

  const handleSelectTableCard = (tbl) => {
    setSettleError('');
    setShowCheckoutForm(false);

    // If tapping a secondary merged child table, redirect cleanly to its primary table
    if (tbl.mergedWithTableId) {
      const primary = tables.find((t) => String(t._id || t.id) === String(tbl.mergedWithTableId));
      if (primary) {
        if (primary.status === 'Occupied' && primary.activeOrder) {
          setSelectedAvailableTable(null);
          setInspectingTable(primary);
          setDiscountPercent(Number(primary.activeOrder.discountPercent || 0));
          return;
        }
        setInspectingTable(null);
        setSelectedAvailableTable(primary);
        return;
      }
    }

    if (tbl.status === 'Occupied' && tbl.activeOrder) {
      setSelectedAvailableTable(null);
      setInspectingTable(tbl);
      setDiscountPercent(Number(tbl.activeOrder.discountPercent || 0));
      setPaymentMethod('Cash');
      setCashTendered('');
      return;
    }

    if (tbl.status === 'Reserved') {
      return;
    }

    setInspectingTable(null);
    setSelectedAvailableTable(tbl);
  };

  const handleConfirmNewTableOrder = () => {
    if (!pendingDraft || !selectedAvailableTable || isSubmittingOrder) return;
    onConfirmTableOrder({
      ...pendingDraft,
      serviceType: 'Dine in',
      tableId: selectedAvailableTable._id || selectedAvailableTable.id,
      tableNumber: selectedAvailableTable.name,
      paymentMethod: 'Pending',
      paymentStatus: 'PENDING',
      orderStatus: 'CONFIRMED',
    });
  };

  // Calculations for inspecting occupied table order
  const activeOrder = inspectingTable?.activeOrder || null;
  const orderSubtotal = Number(activeOrder?.subtotal || 0);
  const settleDiscountAmount = Math.min(
    orderSubtotal,
    (orderSubtotal * (Number(discountPercent) || 0)) / 100
  );
  const taxableAfterDiscount = Math.max(0, orderSubtotal - settleDiscountAmount);
  const gstEnabled = (activeOrder?.gstEnabled ?? settings?.gstEnabled) !== false;
  const gstRate = Number(activeOrder?.taxRate ?? settings?.gstRate ?? 5);
  const taxPricingType = activeOrder?.taxPricingType || settings?.taxPricingType || 'exclusive';

  let settleTax = 0;
  let settleGrandTotal = taxableAfterDiscount;
  if (gstEnabled && gstRate > 0) {
    if (taxPricingType === 'inclusive') {
      const base = taxableAfterDiscount / (1 + gstRate / 100);
      settleTax = Math.round((taxableAfterDiscount - base) * 100) / 100;
      settleGrandTotal = Math.round(taxableAfterDiscount);
    } else {
      settleTax = Math.round(taxableAfterDiscount * (gstRate / 100) * 100) / 100;
      settleGrandTotal = Math.round(taxableAfterDiscount + settleTax);
    }
  } else {
    settleGrandTotal = Math.round(taxableAfterDiscount);
  }
  const tenderedNum = Number(cashTendered) || 0;
  const changeDue = tenderedNum >= settleGrandTotal ? tenderedNum - settleGrandTotal : 0;
  const isCashShort = paymentMethod === 'Cash' && tenderedNum > 0 && tenderedNum < settleGrandTotal;

  const handleStatusChange = async (newStatus) => {
    if (!activeOrder || isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    setSettleError('');
    try {
      await updateOrderStatus(activeOrder._id || activeOrder.orderNumber, newStatus, token);
      await loadActiveTables();
      try {
        window.dispatchEvent(new CustomEvent('laban_order_updated'));
      } catch {}
    } catch (err) {
      setSettleError(err.message || 'Could not update order status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleGenerateCustomerBill = async () => {
    if (!activeOrder || isSettling) return;
    setIsSettling(true);
    setSettleError('');
    try {
      const billedOrder = await settleTableOrder(
        activeOrder._id || activeOrder.orderNumber,
        {
          generateBillOnly: true,
          discount: settleDiscountAmount,
          discountPercent: Number(discountPercent) || 0,
        },
        token
      );
      await loadActiveTables();
      showSuccessBanner(`Bill ${billedOrder.billNumber || billedOrder.orderNumber} generated (table remains occupied until payment).`);
      if (onTableBillGenerated) {
        onTableBillGenerated(billedOrder);
      }
    } catch (err) {
      setSettleError(err.message || 'Failed to generate customer bill.');
    } finally {
      setIsSettling(false);
    }
  };

  const handleCompleteCheckout = async () => {
    if (!activeOrder || isSettling || isCashShort) return;
    setIsSettling(true);
    setSettleError('');
    try {
      const settledOrder = await settleTableOrder(
        activeOrder._id || activeOrder.orderNumber,
        {
          paymentMethod,
          discount: settleDiscountAmount,
          discountPercent: Number(discountPercent) || 0,
          cashTendered: paymentMethod === 'Cash' ? tenderedNum : null,
          changeDue: paymentMethod === 'Cash' ? changeDue : null,
        },
        token
      );
      setInspectingTable(null);
      setShowCheckoutForm(false);
      await loadActiveTables();
      if (onTableOrderSettled) {
        onTableOrderSettled(settledOrder);
      }
    } catch (err) {
      setSettleError(err.message || 'Failed to complete payment checkout.');
    } finally {
      setIsSettling(false);
    }
  };

  // --- Open Top-bar Modals ---
  const openTransferModal = (defaultSourceTable = null) => {
    setModalError('');
    const firstSource =
      defaultSourceTable ||
      inspectingTable ||
      occupiedPrimaryTables[0] ||
      null;
    setTransferSourceId(firstSource ? String(firstSource._id || firstSource.id) : '');
    const firstDest = availableStandaloneTables[0];
    setTransferDestId(firstDest ? String(firstDest._id || firstDest.id) : '');
    setActiveModal('transfer');
  };

  const openTableMergeModal = () => {
    setModalError('');
    setTableMergeTab('merge');
    const candidatePrimary = tables.find((t) => !t.mergedWithTableId && t.status !== 'Reserved');
    setMergePrimaryTableId(candidatePrimary ? String(candidatePrimary._id || candidatePrimary.id) : '');
    setMergeSecondaryTableIds([]);
    setActiveModal('table-merge');
  };

  const openOrderMergeModal = (defaultTargetOrder = null) => {
    setModalError('');
    const primaryOrd = defaultTargetOrder || occupiedPrimaryTables[0]?.activeOrder || null;
    setMergeTargetOrderId(primaryOrd ? String(primaryOrd._id || primaryOrd.id) : '');
    setMergeSourceOrderIds([]);
    setActiveModal('order-merge');
  };

  const handleExecuteTransfer = async (e) => {
    e.preventDefault();
    if (!transferSourceId || !transferDestId || isProcessingAction) return;
    setIsProcessingAction(true);
    setModalError('');
    try {
      const movedOrder = await transferTable(transferSourceId, transferDestId, token);
      setActiveModal(null);
      setInspectingTable(null);
      await loadActiveTables();
      try {
        window.dispatchEvent(new CustomEvent('laban_tables_updated'));
        window.dispatchEvent(new CustomEvent('laban_order_updated'));
      } catch {}
      showSuccessBanner(`Order ${movedOrder.orderNumber} transferred to ${movedOrder.tableNumber}.`);
    } catch (err) {
      setModalError(err.message || 'Table transfer failed.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleExecuteTableMerge = async (e) => {
    e.preventDefault();
    if (!mergePrimaryTableId || mergeSecondaryTableIds.length === 0 || isProcessingAction) return;
    setIsProcessingAction(true);
    setModalError('');
    try {
      const merged = await mergeTables(mergePrimaryTableId, mergeSecondaryTableIds, token);
      setActiveModal(null);
      await loadActiveTables();
      try {
        window.dispatchEvent(new CustomEvent('laban_tables_updated'));
      } catch {}
      showSuccessBanner(
        `Combined seating created: ${(merged.mergedTableNames || []).join(' + ')}.`
      );
    } catch (err) {
      setModalError(err.message || 'Table merge failed.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleExecuteUnmerge = async (tblId) => {
    if (!tblId || isProcessingAction) return;
    setIsProcessingAction(true);
    setModalError('');
    try {
      await unmergeTables(tblId, token);
      await loadActiveTables();
      try {
        window.dispatchEvent(new CustomEvent('laban_tables_updated'));
      } catch {}
      showSuccessBanner('Tables unmerged back to individual seating.');
      if (mergedGroups.length <= 1) {
        setActiveModal(null);
      }
    } catch (err) {
      setModalError(err.message || 'Could not unmerge tables.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleExecuteOrderMerge = async (e) => {
    e.preventDefault();
    if (!mergeTargetOrderId || mergeSourceOrderIds.length === 0 || isProcessingAction) return;
    setIsProcessingAction(true);
    setModalError('');
    try {
      const mergedOrder = await mergeOrders(mergeTargetOrderId, mergeSourceOrderIds, token);
      setActiveModal(null);
      setInspectingTable(null);
      await loadActiveTables();
      try {
        window.dispatchEvent(new CustomEvent('laban_tables_updated'));
        window.dispatchEvent(new CustomEvent('laban_order_updated'));
      } catch {}
      showSuccessBanner(
        `Merged orders into ${mergedOrder.orderNumber} (${mergedOrder.tableNumber}) — Combined Total: ₹${Number(mergedOrder.total || 0).toFixed(2)}.`
      );
    } catch (err) {
      setModalError(err.message || 'Order merge failed.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  // Preview combined items for Order Merge Modal
  const orderMergePreview = useMemo(() => {
    const selectedOrds = occupiedPrimaryTables
      .map((t) => t.activeOrder)
      .filter(
        (o) =>
          o &&
          (String(o._id || o.id) === String(mergeTargetOrderId) ||
            mergeSourceOrderIds.includes(String(o._id || o.id)))
      );
    const map = new Map();
    let totalSum = 0;
    for (const ord of selectedOrds) {
      totalSum += Number(ord.total || 0);
      for (const it of ord.items || []) {
        const key = `${it.name}::${it.price}::${it.notes || ''}`;
        if (map.has(key)) {
          const cur = map.get(key);
          cur.quantity += Number(it.quantity || 1);
          cur.total = cur.price * cur.quantity;
        } else {
          map.set(key, { ...it, quantity: Number(it.quantity || 1), total: Number(it.price) * Number(it.quantity || 1) });
        }
      }
    }
    return { items: Array.from(map.values()), totalSum };
  }, [occupiedPrimaryTables, mergeTargetOrderId, mergeSourceOrderIds]);

  const hasDraftItems = Boolean(pendingDraft?.items?.length);
  const draftCount = (pendingDraft?.items || []).reduce((s, i) => s + (Number(i.quantity) || 1), 0);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#F4F5F7]">
      {/* Reference-Aligned Top Header Bar */}
      <header className="bg-white border-b border-slate-200 px-3 sm:px-5 h-16 flex items-center justify-between gap-3 shrink-0 shadow-2xs">
        {/* Left: Back Arrow + Page Title ("Orders") */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onBackToPOS}
            className="cursor-pointer flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100 transition-colors"
            title="Back to POS Menu"
            aria-label="Back to POS"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">Orders</h1>
            <p className="text-[11px] text-slate-500 hidden sm:block">
              {hasDraftItems ? `${draftCount} items ready (₹${pendingDraft.total})` : 'Restaurant Dining Floor'}
            </p>
          </div>
        </div>

        {/* Center: Active "(D) Dine In" Tab */}
        <div className="flex items-stretch h-full">
          <button
            type="button"
            onClick={() => {
              setActiveModal(null);
              setSelectedSection('All');
            }}
            className="cursor-pointer flex items-center gap-2 px-4 sm:px-6 border-b-3 border-orange-500 text-sm font-semibold text-slate-900"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-600 text-[11px] font-black text-white">
              D
            </span>
            <span>Dine In</span>
          </button>
        </div>

        {/* Right: Transfer, Table Merge, Order Merge, Search Icon */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openTransferModal()}
            className="cursor-pointer flex flex-col items-center justify-center px-2.5 py-1.5 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            title="Transfer order from one table to another"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            <span className="text-[10px] sm:text-[11px] font-medium mt-0.5">Transfer</span>
          </button>

          <button
            type="button"
            onClick={openTableMergeModal}
            className="cursor-pointer flex flex-col items-center justify-center px-2.5 py-1.5 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            title="Combine physical tables for group seating"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h7v7H4zM13 11h7v7h-7zM11 9h4M9 13v4" />
            </svg>
            <span className="text-[10px] sm:text-[11px] font-medium mt-0.5">Table Merge</span>
          </button>

          <button
            type="button"
            onClick={() => openOrderMergeModal()}
            className="cursor-pointer flex flex-col items-center justify-center px-2.5 py-1.5 rounded-md text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            title="Consolidate multiple unpaid Dine In orders into one bill"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v12m0-12l-4 4m4-4l4 4M5 20l5-5M19 20l-5-5" />
            </svg>
            <span className="text-[10px] sm:text-[11px] font-medium mt-0.5">Order Merge</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSearchBar((s) => !s)}
            className={`cursor-pointer flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
              showSearchBar ? 'bg-orange-100 text-orange-600' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
            title="Search tables or order numbers"
            aria-label="Search tables"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </button>
        </div>
      </header>

      {/* Expandable Search & Status Legend Strip */}
      <div className="bg-white border-b border-slate-200 px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Available ({statusCounts.available})
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> Occupied ({statusCounts.occupied})
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Reserved ({statusCounts.reserved})
          </span>
          {selectedSection !== 'All' && (
            <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
              Area: {selectedSection}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {showSearchBar && (
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search table or order #..."
              className="h-8 w-44 sm:w-56 rounded-md border border-slate-300 px-2.5 text-xs outline-none focus:border-orange-500"
            />
          )}
          <button
            type="button"
            onClick={loadActiveTables}
            disabled={isLoading}
            className="cursor-pointer h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {isLoading ? 'Syncing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Banners */}
      {hasDraftItems && (
        <div className="mx-3 sm:mx-5 mt-3 rounded-md border border-orange-200 bg-orange-50 px-3.5 py-2 text-xs font-medium text-orange-900 flex items-center justify-between gap-2 shrink-0">
          <span>
            <strong>{draftCount} items</strong> queued for Dine In (<strong>₹{pendingDraft.total}</strong>) — Select a green <strong>Available</strong> table to confirm &amp; print KOT.
          </span>
          <button
            type="button"
            onClick={onBackToPOS}
            className="cursor-pointer underline font-semibold text-orange-700 shrink-0"
          >
            Modify Items
          </button>
        </div>
      )}

      {actionBanner && (
        <div className="mx-3 sm:mx-5 mt-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 shrink-0">
          {actionBanner}
        </div>
      )}

      {(loadError || orderError) && (
        <div className="mx-3 sm:mx-5 mt-2 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800 shrink-0">
          {loadError || orderError}
        </div>
      )}

      {/* Main Content + Right Floor Section Sidebar Strip */}
      <div className="flex-1 flex min-h-0">
        {/* Main Table Grid + Conditional Order Detail Side Drawer */}
        <div className="flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 p-3 sm:p-4 gap-3 overflow-y-auto">
          {/* Table Cards Canvas */}
          <div className="flex-1 min-w-0">
            {isLoading ? (
              <div className="flex h-48 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs text-slate-500">
                Loading restaurant floor tables...
              </div>
            ) : visibleTables.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white py-12 px-4 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-800">
                  {tables.length === 0 ? 'No Active Tables Configured' : 'No Tables Match Search / Area Filter'}
                </p>
                <p className="text-xs text-slate-500">
                  {tables.length === 0
                    ? 'Ask an Admin or Manager to add tables in Admin Portal -> Tables.'
                    : 'Clear the search filter or select All Areas on the right sidebar.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
                {visibleTables.map((tbl) => {
                  const statusStyle = TABLE_STATUS_COLORS[tbl.status] || TABLE_STATUS_COLORS.Available;
                  const isOccupied = tbl.status === 'Occupied';
                  const isReserved = tbl.status === 'Reserved';
                  const tblIdStr = String(tbl._id || tbl.id);
                  const isSelected =
                    String(selectedAvailableTable?._id || selectedAvailableTable?.id || '') === tblIdStr ||
                    String(inspectingTable?._id || inspectingTable?.id || '') === tblIdStr;

                  const displayCap = tbl.combinedCapacity || tbl.capacity || 4;
                  const activeOrd = tbl.activeOrder;
                  const totalItems = activeOrd
                    ? (activeOrd.items || []).reduce((s, it) => s + Number(it.quantity || 1), 0)
                    : 0;

                  return (
                    <button
                      key={tblIdStr}
                      type="button"
                      disabled={isReserved}
                      onClick={() => handleSelectTableCard(tbl)}
                      className={`group rounded-lg p-3 border text-left transition-all min-h-[158px] flex flex-col justify-between shadow-2xs ${
                        isReserved
                          ? `${statusStyle.card} cursor-not-allowed`
                          : isSelected
                            ? 'border-orange-500 bg-white ring-2 ring-orange-500 shadow-sm cursor-pointer'
                            : `${statusStyle.card} cursor-pointer`
                      }`}
                    >
                      {/* Top row: Capacity badge + Status */}
                      <div className="flex items-start justify-between w-full gap-1.5">
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-black shadow-2xs ${statusStyle.badgeCircle}`}
                          title={`Capacity: ${displayCap} seats`}
                        >
                          {displayCap}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase border ${statusStyle.pill}`}
                        >
                          {tbl.status}
                        </span>
                      </div>

                      {/* Center table icon */}
                      <div className="my-2 flex flex-col items-center justify-center">
                        <TableIllustration isOccupied={isOccupied} />
                        {tbl.isMergedPrimary && Array.isArray(tbl.mergedTableNames) && tbl.mergedTableNames.length > 1 && (
                          <span className="mt-1 rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 text-center">
                            {tbl.mergedTableNames.join(' + ')}
                          </span>
                        )}
                        {tbl.mergedWithTableId && tbl.mergedWithTableName && (
                          <span className="mt-1 rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            Merged &rarr; {tbl.mergedWithTableName}
                          </span>
                        )}
                      </div>

                      {/* Bottom row: Table Name + Capacity / Order Bell */}
                      <div className="w-full pt-2 border-t border-slate-100 space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-sm font-bold text-slate-900 truncate">{tbl.name}</span>
                          {isOccupied && activeOrd ? (
                            <span className="font-mono text-xs font-bold text-orange-600 shrink-0">
                              ₹{Number(activeOrd.total || 0).toFixed(0)}
                            </span>
                          ) : (
                            <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 10-12 0v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                            </svg>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-slate-500">
                          <span>Cap: {displayCap} Seats</span>
                          {isOccupied && activeOrd ? (
                            <span className="font-mono font-semibold text-slate-700">
                              {activeOrd.orderNumber} ({totalItems})
                            </span>
                          ) : (
                            <span>{tbl.section || 'Main Area'}</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Action Panel:
              1) Occupied Table Full Order Management
              2) Available Table Assignment Confirmation */}
          {(inspectingTable && activeOrder) || (selectedAvailableTable && hasDraftItems) ? (
            <div className="w-full lg:w-[400px] xl:w-[420px] shrink-0">
              {inspectingTable && activeOrder ? (
                <div className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col gap-3 shadow-xs">
                  {/* Order Header */}
                  <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-2.5">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base font-bold text-slate-900">
                          {inspectingTable.isMergedPrimary && inspectingTable.mergedTableNames?.length > 1
                            ? inspectingTable.mergedTableNames.join(' + ')
                            : inspectingTable.name}
                        </h2>
                        <span className="rounded bg-orange-100 border border-orange-200 px-2 py-0.5 text-[10px] font-bold uppercase text-orange-800">
                          {activeOrder.orderStatus || 'CONFIRMED'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2">
                        <span className="font-mono font-semibold text-slate-900">{activeOrder.orderNumber}</span>
                        <span>&bull;</span>
                        <span>
                          {new Date(activeOrder.createdAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                          })}
                        </span>
                        <span>&bull;</span>
                        <span>{activeOrder.kotRecords?.length || 1} KOT</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setInspectingTable(null);
                        setShowCheckoutForm(false);
                      }}
                      className="cursor-pointer h-8 px-2.5 rounded border border-slate-200 text-xs text-slate-500 hover:bg-slate-50"
                    >
                      Close
                    </button>
                  </div>

                  {/* Kitchen Lifecycle Status Quick Switcher */}
                  <div className="flex flex-wrap gap-1">
                    {['CONFIRMED', 'PREPARING', 'READY', 'SERVED'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={isUpdatingStatus}
                        onClick={() => handleStatusChange(st)}
                        className={`cursor-pointer rounded px-2 py-1 text-[10px] font-bold uppercase border transition-colors ${
                          activeOrder.orderStatus === st
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  {/* Transfer / Merge Provenance */}
                  {(activeOrder.mergedFromOrders?.length > 0 || activeOrder.transferHistory?.length > 0) && (
                    <div className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] text-blue-800 space-y-0.5">
                      {activeOrder.mergedFromOrders?.length > 0 && (
                        <div>
                          <strong>Merged Orders:</strong>{' '}
                          {activeOrder.mergedFromOrders.map((m) => m.orderNumber).join(', ')}
                        </div>
                      )}
                      {activeOrder.transferHistory?.length > 0 && (
                        <div>
                          <strong>Transferred:</strong>{' '}
                          {activeOrder.transferHistory
                            .map((tr) => `${tr.fromTableName} → ${tr.toTableName}`)
                            .join(', ')}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Ordered Items Table */}
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs border-y border-slate-100 py-1">
                    {(activeOrder.items || []).map((it, idx) => (
                      <div key={idx} className="py-1.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800">
                            {it.quantity} &times; {it.name}
                          </div>
                          <div className="text-[10px] text-slate-500">₹{it.price} each</div>
                          {it.notes && (
                            <div className="text-[10px] italic text-amber-700">* {it.notes}</div>
                          )}
                        </div>
                        <span className="font-mono font-bold text-slate-900 shrink-0">
                          ₹{Number(it.total || it.price * it.quantity).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Action Grid: Add More Items, Print KOT, Transfer Table, Order Merge */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onAddMoreItemsToTable && onAddMoreItemsToTable(inspectingTable, activeOrder)}
                      className="cursor-pointer h-10 rounded-md border border-orange-300 bg-orange-50 text-orange-700 hover:bg-orange-100 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      + Add More Items
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrintTableKOT && onPrintTableKOT(activeOrder, null)}
                      className="cursor-pointer h-10 rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      Print KOT
                    </button>
                    <button
                      type="button"
                      onClick={() => openTransferModal(inspectingTable)}
                      className="cursor-pointer h-10 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                    >
                      Transfer Table
                    </button>
                    <button
                      type="button"
                      onClick={() => openOrderMergeModal(activeOrder)}
                      className="cursor-pointer h-10 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                    >
                      Order Merge
                    </button>
                  </div>

                  {/* Discount & Totals */}
                  <div className="rounded-md bg-slate-50 border border-slate-200 p-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 font-medium">Discount:</span>
                      <div className="flex gap-1">
                        {[0, 5, 10].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setDiscountPercent(pct)}
                            className={`cursor-pointer h-7 px-2.5 rounded text-xs font-bold ${
                              Number(discountPercent) === pct
                                ? 'bg-orange-500 text-white'
                                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal</span>
                      <span className="font-semibold text-slate-800">₹{orderSubtotal.toFixed(2)}</span>
                    </div>
                    {settleDiscountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Discount</span>
                        <span>-₹{settleDiscountAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600">
                      <span>Tax ({gstEnabled ? `${gstRate}%` : '0%'})</span>
                      <span className="font-semibold text-slate-800">₹{settleTax.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-slate-200 pt-1.5">
                      <span>Bill Total</span>
                      <span>₹{settleGrandTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Checkout Payment Step */}
                  {showCheckoutForm && (
                    <div className="rounded-md border border-emerald-200 bg-emerald-50/40 p-3 space-y-2.5 text-xs">
                      <div className="font-bold text-emerald-900">Select Payment Method to Close Order</div>
                      <div className="grid grid-cols-3 gap-2">
                        {['Cash', 'UPI', 'Card'].map((pm) => (
                          <button
                            key={pm}
                            type="button"
                            onClick={() => setPaymentMethod(pm)}
                            className={`cursor-pointer h-10 rounded-md border font-bold ${
                              paymentMethod === pm
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {pm}
                          </button>
                        ))}
                      </div>
                      {paymentMethod === 'Cash' && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between font-semibold">
                            <span>Cash Tendered:</span>
                            <input
                              type="number"
                              min="0"
                              placeholder={String(settleGrandTotal)}
                              value={cashTendered}
                              onChange={(e) => setCashTendered(e.target.value)}
                              className="w-24 h-8 rounded border border-slate-300 bg-white px-2 text-right font-bold"
                            />
                          </div>
                          {tenderedNum > 0 && (
                            <div className="flex justify-between font-bold">
                              <span>Change Due:</span>
                              <span className={isCashShort ? 'text-rose-600' : 'text-emerald-700'}>
                                {isCashShort ? `Short ₹${settleGrandTotal - tenderedNum}` : `₹${changeDue}`}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {settleError && (
                    <div className="rounded border border-rose-200 bg-rose-50 p-2 text-xs text-rose-700">
                      {settleError}
                    </div>
                  )}

                  {/* Generate Bill vs Checkout Buttons */}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={isSettling}
                      onClick={handleGenerateCustomerBill}
                      className="flex-1 h-11 cursor-pointer rounded-md border border-slate-800 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold disabled:opacity-50"
                    >
                      Generate Bill
                    </button>

                    {!showCheckoutForm ? (
                      <button
                        type="button"
                        onClick={() => setShowCheckoutForm(true)}
                        className="flex-1 h-11 cursor-pointer rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold"
                      >
                        Checkout (₹{settleGrandTotal.toFixed(0)})
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isSettling || isCashShort}
                        onClick={handleCompleteCheckout}
                        className="flex-1 h-11 cursor-pointer rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold disabled:opacity-50"
                      >
                        {isSettling ? 'Settling...' : 'Complete Payment'}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* Available Table Order Assignment Confirmation */
                <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4 shadow-xs">
                  <div className="flex items-start justify-between border-b border-slate-100 pb-2.5">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        Assign Order to {selectedAvailableTable.name}
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Capacity: {selectedAvailableTable.combinedCapacity || selectedAvailableTable.capacity} Seats &bull; {selectedAvailableTable.section || 'Main Area'}
                      </p>
                      {selectedAvailableTable.isMergedPrimary &&
                        selectedAvailableTable.mergedTableNames?.length > 1 && (
                          <span className="inline-block mt-1 rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                            Combined Seating: {selectedAvailableTable.mergedTableNames.join(' + ')}
                          </span>
                        )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedAvailableTable(null)}
                      className="cursor-pointer text-xs text-slate-400 hover:text-slate-700"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {(pendingDraft?.items || []).map((it, idx) => (
                      <div key={idx} className="py-1.5 flex justify-between gap-2">
                        <span className="font-medium text-slate-800 truncate">
                          {it.quantity} &times; {it.name}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 shrink-0">
                          ₹{Number(it.total || it.price * it.quantity).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-slate-100 pt-2.5 flex justify-between items-center text-sm font-bold text-slate-900">
                    <span>Estimated Total</span>
                    <span>₹{Number(pendingDraft?.total || 0).toFixed(2)}</span>
                  </div>

                  <button
                    type="button"
                    disabled={isSubmittingOrder}
                    onClick={handleConfirmNewTableOrder}
                    className="w-full h-12 cursor-pointer rounded-md bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold disabled:opacity-50"
                  >
                    {isSubmittingOrder
                      ? 'Confirming & Printing KOT...'
                      : `Confirm Order (${selectedAvailableTable.name}) & Print KOT`}
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Right Floor / Section Strip (Matching M Main A... in Screenshot) */}
        <aside className="w-20 sm:w-24 bg-white border-l border-slate-200 py-3 px-1.5 flex flex-col items-center gap-3.5 shrink-0 overflow-y-auto">
          <button
            type="button"
            onClick={() => setSelectedSection('All')}
            className="cursor-pointer flex flex-col items-center gap-1 w-full group"
          >
            <div
              className={`h-12 w-12 rounded-full flex items-center justify-center text-sm font-black transition-all ${
                selectedSection === 'All'
                  ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-300'
                  : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'
              }`}
            >
              A
            </div>
            <span
              className={`text-[10px] sm:text-[11px] font-semibold text-center leading-tight line-clamp-2 ${
                selectedSection === 'All' ? 'text-rose-700' : 'text-slate-600'
              }`}
            >
              All Areas
            </span>
          </button>

          {sectionsList.map((sec) => {
            const isActive = selectedSection === sec;
            const letter = sec.trim().charAt(0).toUpperCase() || 'M';
            return (
              <button
                key={sec}
                type="button"
                onClick={() => setSelectedSection(sec)}
                className="cursor-pointer flex flex-col items-center gap-1 w-full group"
                title={sec}
              >
                <div
                  className={`h-12 w-12 rounded-full flex items-center justify-center text-sm font-black transition-all ${
                    isActive
                      ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-300'
                      : 'bg-rose-500/85 text-white hover:bg-rose-600'
                  }`}
                >
                  {letter}
                </div>
                <span
                  className={`text-[10px] sm:text-[11px] font-semibold text-center leading-tight max-w-full truncate px-1 ${
                    isActive ? 'text-rose-700' : 'text-slate-600'
                  }`}
                >
                  {sec}
                </span>
              </button>
            );
          })}
        </aside>
      </div>

      {/* =================================================
          MODALS: TRANSFER TABLE / TABLE MERGE / ORDER MERGE
         ================================================= */}
      {activeModal === 'transfer' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setActiveModal(null)}>
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xl space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900">Transfer Table Order</h3>
              <button type="button" onClick={() => setActiveModal(null)} className="cursor-pointer text-slate-400 hover:text-slate-700 font-bold">✕</button>
            </div>

            {occupiedPrimaryTables.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No occupied tables with active orders available to transfer.
              </div>
            ) : availableStandaloneTables.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No empty available tables left to transfer an order into.
              </div>
            ) : (
              <form onSubmit={handleExecuteTransfer} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Source Table (Occupied)</label>
                  <select
                    value={transferSourceId}
                    onChange={(e) => setTransferSourceId(e.target.value)}
                    className="w-full h-10 rounded-md border border-slate-300 bg-white px-2.5 font-medium text-slate-900"
                  >
                    {occupiedPrimaryTables.map((t) => (
                      <option key={t._id || t.id} value={t._id || t.id}>
                        {t.name} &bull; {t.activeOrder?.orderNumber} (₹{Number(t.activeOrder?.total || 0).toFixed(0)})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Selected Source Order Preview */}
                {(() => {
                  const srcTbl = occupiedPrimaryTables.find((t) => String(t._id || t.id) === String(transferSourceId));
                  if (!srcTbl?.activeOrder) return null;
                  return (
                    <div className="rounded-md border border-orange-200 bg-orange-50/50 p-2.5 space-y-1">
                      <div className="flex justify-between font-bold text-orange-900">
                        <span>{srcTbl.activeOrder.orderNumber}</span>
                        <span>₹{Number(srcTbl.activeOrder.total || 0).toFixed(2)}</span>
                      </div>
                      <div className="text-[11px] text-slate-700">
                        {(srcTbl.activeOrder.items || []).map((it) => `${it.quantity}x ${it.name}`).join(', ')}
                      </div>
                    </div>
                  );
                })()}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Destination Table (Available)</label>
                  <select
                    value={transferDestId}
                    onChange={(e) => setTransferDestId(e.target.value)}
                    className="w-full h-10 rounded-md border border-slate-300 bg-white px-2.5 font-medium text-slate-900"
                  >
                    {availableStandaloneTables.map((t) => (
                      <option key={t._id || t.id} value={t._id || t.id}>
                        {t.name} ({t.capacity} Seats &bull; {t.section || 'Main Area'})
                      </option>
                    ))}
                  </select>
                </div>

                {modalError && (
                  <div className="rounded border border-rose-200 bg-rose-50 p-2 text-rose-700 font-medium">
                    {modalError}
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                  <button type="button" onClick={() => setActiveModal(null)} className="cursor-pointer h-9 px-4 rounded-md border border-slate-300 bg-white font-medium text-slate-700">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isProcessingAction || !transferSourceId || !transferDestId}
                    className="cursor-pointer h-9 px-4 rounded-md bg-orange-500 hover:bg-orange-600 text-white font-bold disabled:opacity-50"
                  >
                    {isProcessingAction ? 'Transferring...' : 'Confirm Transfer'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {activeModal === 'table-merge' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setActiveModal(null)}>
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xl space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Physical Table Merge</h3>
                <p className="text-[11px] text-slate-500">Combine physical tables into shared seating</p>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="cursor-pointer text-slate-400 hover:text-slate-700 font-bold">✕</button>
            </div>

            {mergedGroups.length > 0 && (
              <div className="flex rounded-md border border-slate-200 bg-slate-100 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setTableMergeTab('merge')}
                  className={`flex-1 py-1.5 rounded font-semibold cursor-pointer ${tableMergeTab === 'merge' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                >
                  Combine Tables
                </button>
                <button
                  type="button"
                  onClick={() => setTableMergeTab('unmerge')}
                  className={`flex-1 py-1.5 rounded font-semibold cursor-pointer ${tableMergeTab === 'unmerge' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                >
                  Unmerge Active ({mergedGroups.length})
                </button>
              </div>
            )}

            {tableMergeTab === 'unmerge' ? (
              <div className="space-y-2.5 text-xs">
                {mergedGroups.map((grp) => (
                  <div key={grp._id || grp.id} className="flex items-center justify-between rounded-md border border-blue-200 bg-blue-50 px-3 py-2.5">
                    <div>
                      <div className="font-bold text-blue-900">{(grp.mergedTableNames || []).join(' + ')}</div>
                      <div className="text-[11px] text-blue-700">Combined Capacity: {grp.combinedCapacity} seats</div>
                    </div>
                    <button
                      type="button"
                      disabled={isProcessingAction}
                      onClick={() => handleExecuteUnmerge(grp._id || grp.id)}
                      className="cursor-pointer rounded bg-white border border-blue-300 px-3 py-1.5 font-bold text-blue-800 hover:bg-blue-100"
                    >
                      Unmerge
                    </button>
                  </div>
                ))}
                {modalError && <div className="rounded border border-rose-200 bg-rose-50 p-2 text-rose-700">{modalError}</div>}
              </div>
            ) : (
              <form onSubmit={handleExecuteTableMerge} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Main Table</label>
                  <select
                    value={mergePrimaryTableId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setMergePrimaryTableId(nextId);
                      setMergeSecondaryTableIds((prev) => prev.filter((id) => id !== nextId));
                    }}
                    className="w-full h-10 rounded-md border border-slate-300 bg-white px-2.5 font-medium text-slate-900"
                  >
                    {tables
                      .filter((t) => !t.mergedWithTableId && t.status !== 'Reserved')
                      .map((t) => (
                        <option key={t._id || t.id} value={t._id || t.id}>
                          {t.name} ({t.capacity} seats &bull; {t.status})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Select Available Tables to Add
                  </label>
                  <div className="max-h-40 overflow-y-auto rounded-md border border-slate-200 divide-y divide-slate-100">
                    {availableStandaloneTables.filter((t) => String(t._id || t.id) !== String(mergePrimaryTableId) && !t.isMergedPrimary).length === 0 ? (
                      <div className="p-3 text-center text-slate-400">No additional available tables to combine.</div>
                    ) : (
                      availableStandaloneTables
                        .filter((t) => String(t._id || t.id) !== String(mergePrimaryTableId) && !t.isMergedPrimary)
                        .map((t) => {
                          const id = String(t._id || t.id);
                          const checked = mergeSecondaryTableIds.includes(id);
                          return (
                            <label key={id} className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-slate-50">
                              <span className="flex items-center gap-2 font-medium text-slate-800">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setMergeSecondaryTableIds((prev) =>
                                      checked ? prev.filter((x) => x !== id) : [...prev, id]
                                    )
                                  }
                                  className="h-4 w-4 rounded text-orange-600"
                                />
                                {t.name}
                              </span>
                              <span className="text-slate-500">{t.capacity} seats</span>
                            </label>
                          );
                        })
                    )}
                  </div>
                </div>

                {mergeSecondaryTableIds.length > 0 && (
                  <div className="rounded-md bg-blue-50 border border-blue-200 p-2.5 text-blue-900 font-semibold">
                    Combined Seating:{' '}
                    {[
                      tables.find((t) => String(t._id || t.id) === String(mergePrimaryTableId))?.name,
                      ...mergeSecondaryTableIds.map(
                        (id) => tables.find((t) => String(t._id || t.id) === id)?.name
                      ),
                    ]
                      .filter(Boolean)
                      .join(' + ')}
                  </div>
                )}

                {modalError && <div className="rounded border border-rose-200 bg-rose-50 p-2 text-rose-700">{modalError}</div>}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                  <button type="button" onClick={() => setActiveModal(null)} className="cursor-pointer h-9 px-4 rounded-md border border-slate-300 bg-white font-medium text-slate-700">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isProcessingAction || !mergePrimaryTableId || mergeSecondaryTableIds.length === 0}
                    className="cursor-pointer h-9 px-4 rounded-md bg-orange-500 hover:bg-orange-600 text-white font-bold disabled:opacity-50"
                  >
                    {isProcessingAction ? 'Merging...' : 'Confirm Table Merge'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {activeModal === 'order-merge' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={() => setActiveModal(null)}>
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-xl space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Merge Open Dining Orders</h3>
                <p className="text-[11px] text-slate-500">Consolidate multiple unpaid table orders into one billing order</p>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="cursor-pointer text-slate-400 hover:text-slate-700 font-bold">✕</button>
            </div>

            {occupiedPrimaryTables.length < 2 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                At least 2 open unpaid Dine In orders are required to merge orders.
              </div>
            ) : (
              <form onSubmit={handleExecuteOrderMerge} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Primary / Consolidated Order</label>
                  <select
                    value={mergeTargetOrderId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setMergeTargetOrderId(nextId);
                      setMergeSourceOrderIds((prev) => prev.filter((id) => id !== nextId));
                    }}
                    className="w-full h-10 rounded-md border border-slate-300 bg-white px-2.5 font-medium text-slate-900"
                  >
                    {occupiedPrimaryTables.map((t) => {
                      const ord = t.activeOrder;
                      const oid = String(ord._id || ord.id);
                      return (
                        <option key={oid} value={oid}>
                          {ord.orderNumber} ({t.name}) &bull; ₹{Number(ord.total || 0).toFixed(2)}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Select Orders to Merge Into Primary</label>
                  <div className="max-h-36 overflow-y-auto rounded-md border border-slate-200 divide-y divide-slate-100">
                    {occupiedPrimaryTables
                      .filter((t) => String(t.activeOrder?._id || t.activeOrder?.id) !== String(mergeTargetOrderId))
                      .map((t) => {
                        const ord = t.activeOrder;
                        const oid = String(ord._id || ord.id);
                        const checked = mergeSourceOrderIds.includes(oid);
                        return (
                          <label key={oid} className="flex items-center justify-between px-3 py-2 cursor-pointer hover:bg-slate-50">
                            <span className="flex items-center gap-2 font-medium text-slate-800">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setMergeSourceOrderIds((prev) =>
                                    checked ? prev.filter((x) => x !== oid) : [...prev, oid]
                                  )
                                }
                                className="h-4 w-4 rounded text-orange-600"
                              />
                              <span>{ord.orderNumber}</span>
                              <span className="text-slate-500">({t.name})</span>
                            </span>
                            <span className="font-mono font-bold text-slate-900">₹{Number(ord.total || 0).toFixed(2)}</span>
                          </label>
                        );
                      })}
                  </div>
                </div>

                {mergeSourceOrderIds.length > 0 && (
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2">
                    <div className="flex justify-between font-bold text-slate-900 border-b border-slate-200 pb-1">
                      <span>Consolidated Items Preview ({orderMergePreview.items.length})</span>
                      <span>Est. ₹{orderMergePreview.totalSum.toFixed(2)}</span>
                    </div>
                    <div className="max-h-28 overflow-y-auto space-y-1 text-[11px]">
                      {orderMergePreview.items.map((it, i) => (
                        <div key={i} className="flex justify-between">
                          <span>{it.quantity} &times; {it.name}</span>
                          <span className="font-mono font-semibold">₹{Number(it.total).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {modalError && <div className="rounded border border-rose-200 bg-rose-50 p-2 text-rose-700">{modalError}</div>}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                  <button type="button" onClick={() => setActiveModal(null)} className="cursor-pointer h-9 px-4 rounded-md border border-slate-300 bg-white font-medium text-slate-700">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isProcessingAction || !mergeTargetOrderId || mergeSourceOrderIds.length === 0}
                    className="cursor-pointer h-9 px-4 rounded-md bg-orange-500 hover:bg-orange-600 text-white font-bold disabled:opacity-50"
                  >
                    {isProcessingAction ? 'Merging Orders...' : 'Confirm Order Merge'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
