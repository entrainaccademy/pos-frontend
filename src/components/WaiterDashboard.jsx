import React, { useState, useEffect, useMemo, useCallback, useRef, Suspense } from 'react';
import ProductCatalog from './ProductCatalog';
import OrderSummary from './OrderSummary';
import { lazyWithRetry } from '../utils/lazyWithRetry';

const UpdateBillItemModal = lazyWithRetry(() => import('./UpdateBillItemModal'), 'update_bill_item_modal');
import {
  fetchProducts,
  fetchRecipes,
  fetchMasterData,
  fetchSavedOrders,
  fetchTables,
  createOrder,
  addItemsToOrder,
} from '../services/api';
import {
  SOCKET_EVENTS,
  subscribeRealtimeEvents,
  onRealtimeReconnect,
  isRealtimeConnected,
} from '../services/realtime';
import {
  upsertRealtimeOrder,
  applyOrderEventToTablesList,
  applyTableRealtimeEvent,
  applyMenuRealtimePatch,
} from '../utils/realtimeSync';

function buildCatalogFromSources(rawProducts = [], rawRecipes = [], rawMasterCategories = []) {
  const categoryNameSet = new Set(
    (rawMasterCategories || [])
      .map((c) => String(c.name || '').trim().toLowerCase())
      .filter(Boolean)
  );

  const recipeById = new Map();
  const recipeImageByName = new Map();
  (rawRecipes || []).forEach((r) => {
    const rid = String(r._id || r.id || '').trim();
    const rImg = String(r.image || '').trim();
    if (rid) recipeById.set(rid, r);
    const rName = String(r.dishName || '').trim().toLowerCase();
    if (rName && rImg) recipeImageByName.set(rName, rImg);
  });

  const saleableProducts = (rawProducts || [])
    .filter((p) => {
      if (!p || !String(p.name || '').trim()) return false;
      if (p.isAvailable === false || p.status === 'Inactive' || p.isDeleted === true) return false;
      if (p.itemType === 'category' || p.isCategory === true) return false;
      const normName = String(p.name || '').trim().toLowerCase();
      const normCat = String(p.category || '').trim().toLowerCase();
      if (categoryNameSet.has(normName) && Number(p.price || 0) <= 0) return false;
      if (normCat && normName === normCat && Number(p.price || 0) <= 0) return false;
      return true;
    })
    .map((p) => {
      const directImg = String(p.image || p.imageUrl || '').trim();
      if (directImg) return { ...p, image: directImg, imageUrl: directImg };

      const linkedRecipeId =
        String(p.recipeId || '').trim() ||
        (Array.isArray(p.variants)
          ? String(p.variants.find((v) => v?.recipeId)?.recipeId || '').trim()
          : '');
      const linkedRecipe = linkedRecipeId ? recipeById.get(linkedRecipeId) : null;
      const resolvedImg =
        String(linkedRecipe?.image || '').trim() ||
        recipeImageByName.get(String(p.name || '').trim().toLowerCase()) ||
        '';
      return resolvedImg ? { ...p, image: resolvedImg, imageUrl: resolvedImg } : p;
    });

  const activeRecipeCards = (rawRecipes || [])
    .filter((r) => r.status === 'Active' && r.isAvailable !== false)
    .map((r) => {
      const rid = String(r._id || r.id);
      const hasKnownServings = r.maxServings !== null && r.maxServings !== undefined;
      const available = r.isAvailable !== false && (!hasKnownServings || Number(r.maxServings) > 0);
      const recipeImg = String(r.image || r.imageUrl || '').trim();
      return {
        _id: `recipe_${rid}`,
        id: `recipe_${rid}`,
        recipeId: rid,
        itemType: 'recipe',
        isRecipe: true,
        name: r.dishName,
        category: r.category || 'Main Course',
        price: Number(r.sellingPrice || 0),
        image: recipeImg,
        imageUrl: recipeImg,
        instructions: r.instructions || '',
        trackStock: true,
        stockTracking: true,
        stockQuantity: hasKnownServings ? Number(r.maxServings) : 999,
        maxServings: r.maxServings,
        isAvailable: available,
        ingredients: r.ingredients || [],
      };
    })
    .filter((rc) => rc.isAvailable !== false);

  return [...saleableProducts, ...activeRecipeCards];
}

function getDisplayTableStatus(rawTable) {
  if (!rawTable) return 'Available';
  if (
    rawTable.status === 'Reserved' ||
    rawTable.activeOrder?.orderStatus === 'BILLED' ||
    rawTable.status === 'Billed'
  ) {
    return 'Billed';
  }
  if (rawTable.status === 'Occupied' || rawTable.activeOrder) {
    return 'Occupied';
  }
  return 'Available';
}

function TableIcon({ status = 'Available', isSelected = false, className = 'w-7 h-5' }) {
  const palette = isSelected
    ? { top: '#f97316', rim: '#c2410c', leg: '#c2410c', chair: '#ea580c' }
    : status === 'Occupied'
    ? { top: '#f59e0b', rim: '#b45309', leg: '#b45309', chair: '#d97706' }
    : status === 'Billed'
    ? { top: '#6366f1', rim: '#4338ca', leg: '#4338ca', chair: '#4f46e5' }
    : { top: '#64748b', rim: '#475569', leg: '#475569', chair: '#64748b' };

  return (
    <svg
      className={className}
      viewBox="0 0 64 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Left angled dining chair */}
      <path
        d="M9 14l1.5 11h7l-.5 9M10.5 25l-.5 9M18 25l1 7"
        stroke={palette.chair}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M9.5 23.5h8.5v3h-8.5z" fill={palette.chair} />

      {/* Right angled dining chair */}
      <path
        d="M55 14l-1.5 11h-7l.5 9M53.5 25l.5 9M46 25l-1 7"
        stroke={palette.chair}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M46 23.5h8.5v3H46z" fill={palette.chair} />

      {/* Three slender table legs */}
      <path
        d="M22 19v13M32 20v14M42 19v13"
        stroke={palette.leg}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Oval bistro tabletop with rim depth */}
      <ellipse cx="32" cy="15.5" rx="16" ry="5.8" fill={palette.rim} />
      <ellipse cx="32" cy="14.5" rx="15.5" ry="5.2" fill={palette.top} />
    </svg>
  );
}

export default function WaiterDashboard({
  user,
  token,
  products: parentCatalogProducts = [],
  tables: parentTables = [],
  orders: parentOrders = null,
  settings = {},
  onLogout,
  onOpenProfile,
  onSendKOT,
  onOrderCompleted,
  onSwitchToPOS,
}) {
  const hasParentHydration =
    Array.isArray(parentCatalogProducts) &&
    parentCatalogProducts.length > 0 &&
    Array.isArray(parentTables) &&
    parentTables.length > 0;

  const [tables, setTables] = useState(() => (Array.isArray(parentTables) ? parentTables : []));
  const [rawProducts, setRawProducts] = useState([]);
  const [rawRecipes, setRawRecipes] = useState([]);
  const [masterCategories, setMasterCategories] = useState([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(() => !hasParentHydration);
  const [catalogError, setCatalogError] = useState(null);

  const [selectedTableId, setSelectedTableId] = useState(null);
  const [tableStatusFilter, setTableStatusFilter] = useState('All');
  const [recentOrders, setRecentOrders] = useState(() =>
    Array.isArray(parentOrders) ? parentOrders.filter((o) => o.serviceType === 'Dine in') : []
  );

  // Cart items strictly keyed by selected tableId (table must be chosen before adding items)
  const [tableCarts, setTableCarts] = useState({});
  const [lastSavedKotByTable, setLastSavedKotByTable] = useState({});
  const [billItemToUpdate, setBillItemToUpdate] = useState(null);
  const [isMobileOrderOpen, setIsMobileOrderOpen] = useState(false);

  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState(null);
  const [notification, setNotification] = useState(null);
  const [resetNotesSignal, setResetNotesSignal] = useState(0);

  // Per-submission idempotency key (prevents duplicate submissions on double-click/retry)
  const draftIdempotencyRef = useRef(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `wtr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );

  const rotateIdempotencyKey = () => {
    draftIdempotencyRef.current =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `wtr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  };

  const parentTablesRef = useRef(parentTables);
  parentTablesRef.current = parentTables;
  const parentCatalogRef = useRef(parentCatalogProducts);
  parentCatalogRef.current = parentCatalogProducts;

  const loadData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setIsLoadingCatalog(true);
      setCatalogError(null);
    }
    try {
      const [prodsRes, recipesRes, masterRes, ordsRes, liveTablesRes] = await Promise.all([
        fetchProducts(token).catch(() => null),
        fetchRecipes({ status: 'Active' }, token).catch(() => null),
        fetchMasterData(token).catch(() => null),
        fetchSavedOrders(token).catch(() => null),
        fetchTables({ activeOnly: true }, token).catch(() => null),
      ]);

      if (Array.isArray(prodsRes)) setRawProducts(prodsRes);
      if (Array.isArray(recipesRes)) setRawRecipes(recipesRes);
      if (masterRes && Array.isArray(masterRes.categories)) {
        setMasterCategories(masterRes.categories);
      }
      if (Array.isArray(ordsRes)) {
        setRecentOrders(ordsRes.filter((o) => o.serviceType === 'Dine in'));
      }
      if (Array.isArray(liveTablesRes)) {
        setTables(liveTablesRes);
      } else if (Array.isArray(parentTablesRef.current) && parentTablesRef.current.length > 0) {
        setTables(parentTablesRef.current);
      }
    } catch (err) {
      if (!silent) {
        setCatalogError(err.message || 'Unable to load menu & tables.');
      }
    } finally {
      if (!silent) {
        setIsLoadingCatalog(false);
      }
    }
  }, [token]);

  // Keep synced with App.jsx state without re-fetching all 5 APIs
  useEffect(() => {
    if (Array.isArray(parentTables) && parentTables.length > 0) {
      setTables(parentTables);
      setIsLoadingCatalog(false);
    }
  }, [parentTables]);

  useEffect(() => {
    if (Array.isArray(parentOrders)) {
      setRecentOrders(parentOrders.filter((o) => o.serviceType === 'Dine in'));
    }
  }, [parentOrders]);

  useEffect(() => {
    // Skip redundant mount API storm if App.jsx already hydrated catalog & tables
    if (
      Array.isArray(parentCatalogRef.current) &&
      parentCatalogRef.current.length > 0 &&
      Array.isArray(parentTablesRef.current) &&
      parentTablesRef.current.length > 0
    ) {
      setIsLoadingCatalog(false);
      return;
    }
    loadData();
  }, [loadData]);

  // Real-time Socket.IO incremental sync + preserved fallback polling when disconnected
  useEffect(() => {
    let syncTimer = null;
    let lastTabSyncAt = 0;

    const scheduleFullSync = () => {
      if (syncTimer) return;
      syncTimer = setTimeout(() => {
        syncTimer = null;
        loadData({ silent: true });
      }, 150);
    };

    const handleOrderKotEvent = (payload) => {
      if (!payload || payload.action === 'merge') {
        scheduleFullSync();
        return;
      }
      const ord = payload.order || (payload.orderId || payload._id ? payload : null);
      if (!ord || (!ord._id && !ord.id && !ord.orderId && !ord.orderNumber)) {
        scheduleFullSync();
        return;
      }
      if (ord.serviceType === 'Dine in') {
        setRecentOrders((prev) => upsertRealtimeOrder(prev, ord));
        setTables((prev) => applyOrderEventToTablesList(prev, ord));
      }
    };

    const handleTableEvent = (payload) => {
      setTables((prev) => {
        const { nextTables, needsRefetch } = applyTableRealtimeEvent(prev, payload);
        if (needsRefetch) {
          fetchTables({ activeOnly: true }, token)
            .then((live) => {
              if (Array.isArray(live)) setTables(live);
            })
            .catch(() => {});
        }
        return nextTables;
      });
    };

    const handleMenuEvent = (payload) => {
      if (payload?.type === 'recipe') {
        setRawRecipes((prev) => {
          const { nextList, needsRefetch } = applyMenuRealtimePatch(prev, payload, 'recipe');
          if (needsRefetch && prev.length > 0) {
            fetchRecipes({ status: 'Active' }, token)
              .then((live) => {
                if (Array.isArray(live)) setRawRecipes(live);
              })
              .catch(() => {});
          }
          return nextList;
        });
        return;
      }
      setRawProducts((prev) => {
        const { nextList, needsRefetch } = applyMenuRealtimePatch(prev, payload, 'product');
        if (needsRefetch && prev.length > 0) {
          fetchProducts(token)
            .then((live) => {
              if (Array.isArray(live)) setRawProducts(live);
            })
            .catch(() => {});
        }
        return nextList;
      });
    };

    const handleFocusOrVisible = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      if (isRealtimeConnected()) return;
      const now = Date.now();
      if (now - lastTabSyncAt < 1500) return;
      lastTabSyncAt = now;
      loadData({ silent: true });
    };

    const unsubOrders = subscribeRealtimeEvents(
      [
        SOCKET_EVENTS.ORDER_CREATED,
        SOCKET_EVENTS.ORDER_UPDATED,
        SOCKET_EVENTS.ORDER_CANCELLED,
        SOCKET_EVENTS.ORDER_COMPLETED,
        SOCKET_EVENTS.KOT_CREATED,
        SOCKET_EVENTS.KOT_UPDATED,
        SOCKET_EVENTS.KOT_CANCELLED,
      ],
      handleOrderKotEvent
    );
    const unsubTables = subscribeRealtimeEvents(
      [
        SOCKET_EVENTS.TABLE_CREATED,
        SOCKET_EVENTS.TABLE_UPDATED,
        SOCKET_EVENTS.TABLE_STATUS_CHANGED,
      ],
      handleTableEvent
    );
    const unsubMenu = subscribeRealtimeEvents(
      [
        SOCKET_EVENTS.MENU_ITEM_CREATED,
        SOCKET_EVENTS.MENU_ITEM_UPDATED,
        SOCKET_EVENTS.MENU_AVAILABILITY_CHANGED,
      ],
      handleMenuEvent
    );
    const unsubReconnect = onRealtimeReconnect(() => loadData({ silent: true }));

    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    const disconnectPollTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && !isRealtimeConnected()) {
        loadData({ silent: true });
      }
    }, 15000);
    const safetyPollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadData({ silent: true });
      }
    }, 60000);

    return () => {
      if (syncTimer) clearTimeout(syncTimer);
      unsubOrders();
      unsubTables();
      unsubMenu();
      unsubReconnect();
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
      clearInterval(disconnectPollTimer);
      clearInterval(safetyPollTimer);
    };
  }, [loadData, token]);

  // Catalog matching Cashier POS identically (active products + active recipes with uploaded food photos)
  const catalogItems = useMemo(() => {
    if (rawProducts.length > 0 || rawRecipes.length > 0) {
      return buildCatalogFromSources(rawProducts, rawRecipes, masterCategories);
    }
    return Array.isArray(parentCatalogProducts) ? parentCatalogProducts : [];
  }, [rawProducts, rawRecipes, masterCategories, parentCatalogProducts]);

  // Normalize tables for floor bar
  const normalizedTables = useMemo(() => {
    const source = tables.length > 0 ? tables : parentTables;
    return (source || []).map((t) => {
      const displayStatus = getDisplayTableStatus(t);
      const matchedRecent =
        t.activeOrder ||
        recentOrders.find(
          (o) =>
            o.paymentStatus !== 'PAID' &&
            !['COMPLETED', 'CANCELLED', 'REFUNDED'].includes(o.orderStatus) &&
            (String(o.tableId || '') === String(t._id || t.id) ||
              String(o.tableNumber || '').toLowerCase() === String(t.name || '').toLowerCase())
        ) ||
        null;

      return {
        ...t,
        id: t._id || t.id,
        _id: t._id || t.id,
        name: t.name || t.number,
        number: t.name || t.number,
        capacity: Number(t.combinedCapacity || t.capacity || t.seats || 0),
        displayStatus: matchedRecent?.orderStatus === 'BILLED' ? 'Billed' : displayStatus,
        rawStatus: t.status,
        activeOrder: matchedRecent,
      };
    });
  }, [tables, parentTables, recentOrders]);

  const selectedTable = useMemo(() => {
    if (!selectedTableId) return null;
    return normalizedTables.find((t) => String(t._id || t.id) === String(selectedTableId)) || null;
  }, [normalizedTables, selectedTableId]);

  const visibleTables = useMemo(() => {
    if (tableStatusFilter === 'All') return normalizedTables;
    return normalizedTables.filter((t) => t.displayStatus === tableStatusFilter);
  }, [normalizedTables, tableStatusFilter]);

  const tableCounts = useMemo(() => {
    return {
      All: normalizedTables.length,
      Available: normalizedTables.filter((t) => t.displayStatus === 'Available').length,
      Occupied: normalizedTables.filter((t) => t.displayStatus === 'Occupied').length,
      Billed: normalizedTables.filter((t) => t.displayStatus === 'Billed').length,
    };
  }, [normalizedTables]);

  const activeCartKey = selectedTable ? String(selectedTable._id || selectedTable.id) : null;
  const activeCartItems = activeCartKey ? tableCarts[activeCartKey] || [] : [];

  // Resolve the latest SAVED KOT for the selected table (never unsaved cart items)
  const resolvedSavedKot = useMemo(() => {
    if (!selectedTable) return null;
    const tKey = String(selectedTable._id || selectedTable.id);
    const cached = lastSavedKotByTable[tKey];
    const liveOrder = selectedTable.activeOrder || null;

    if (liveOrder && liveOrder.orderNumber) {
      const liveKots = Array.isArray(liveOrder.kotRecords) ? liveOrder.kotRecords : [];
      const latestLiveKot = liveKots.length > 0 ? liveKots[liveKots.length - 1] : null;
      if (
        cached?.order &&
        String(cached.order._id || cached.order.orderNumber) ===
          String(liveOrder._id || liveOrder.orderNumber) &&
        (cached.order.kotRecords?.length || 0) >= liveKots.length
      ) {
        return cached;
      }
      return { order: liveOrder, kotOverride: latestLiveKot };
    }

    if (cached?.order?.orderNumber && selectedTable.displayStatus === 'Occupied') {
      return cached;
    }

    return null;
  }, [selectedTable, lastSavedKotByTable]);

  // When selected table is Occupied and has an unpaid order, OrderSummary enters Add-Items mode automatically
  const addingToOrder = useMemo(() => {
    if (!selectedTable || selectedTable.displayStatus !== 'Occupied' || !selectedTable.activeOrder) {
      return null;
    }
    return { table: selectedTable, order: selectedTable.activeOrder };
  }, [selectedTable]);

  const activeItemCount = useMemo(
    () => activeCartItems.reduce((sum, i) => sum + (Number(i.quantity) || 1), 0),
    [activeCartItems]
  );
  const activeCartTotal = useMemo(
    () => activeCartItems.reduce((sum, i) => sum + Number(i.price || 0) * (Number(i.quantity) || 1), 0),
    [activeCartItems]
  );

  const handleSelectTable = (tbl) => {
    setOrderError(null);
    // If tapping a secondary merged child table, resolve cleanly to its primary table
    let target = tbl;
    if (tbl.mergedWithTableId) {
      const primary = normalizedTables.find(
        (t) => String(t._id || t.id) === String(tbl.mergedWithTableId)
      );
      if (primary) target = primary;
    }

    const nextKey = String(target._id || target.id);
    setSelectedTableId(nextKey);
  };

  const updateCurrentCart = (updater) => {
    if (!activeCartKey) return;
    setOrderError(null);
    setTableCarts((prev) => {
      const curr = prev[activeCartKey] || [];
      return {
        ...prev,
        [activeCartKey]: typeof updater === 'function' ? updater(curr) : updater,
      };
    });
  };

  // Require an Available/Occupied table before adding items (Cashier POS line-item rules)
  const handleAddToCart = (product) => {
    if (!selectedTable) {
      setOrderError('Please select a restaurant table above before adding food items.');
      return;
    }
    if (selectedTable?.displayStatus === 'Billed') {
      setOrderError(`Table ${selectedTable.name} is already billed. Switch to an Available or Occupied table.`);
      return;
    }

    updateCurrentCart((prev) => {
      const lineId = product.id || product._id;
      const trackStock = Boolean(product.stockTracking || product.trackStock);
      const maxStock = Number(product.stockQuantity ?? 999);
      const existing = prev.find((item) => item.id === lineId);

      if (existing) {
        if (trackStock && existing.quantity >= maxStock) {
          return prev;
        }
        return prev.map((item) =>
          item.id === lineId
            ? { ...item, quantity: item.quantity + 1, total: (item.quantity + 1) * item.price }
            : item
        );
      }

      if (trackStock && maxStock <= 0) {
        return prev;
      }

      return [
        ...prev,
        {
          id: lineId,
          _id: lineId,
          product: product.product || product._id || product.id,
          recipeId: product.recipeId || undefined,
          isRecipe: Boolean(product.isRecipe || product.recipeId),
          name: product.name,
          category: product.category || 'Main Course',
          variantId: product.variantId || '',
          variantName: product.variantName || '',
          variantSku: product.variantSku || '',
          variant: product.variant || product.variantName || '',
          price: Number(product.price || 0),
          image: product.image || product.imageUrl || '',
          imageUrl: product.imageUrl || product.image || '',
          quantity: 1,
          total: Number(product.price || 0),
          notes: '',
        },
      ];
    });
  };

  const handleUpdateQuantity = (id, newQty) => {
    if (newQty <= 0) {
      handleRemoveItem(id);
      return;
    }
    updateCurrentCart((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, quantity: newQty, total: newQty * item.price } : item
      )
    );
  };

  const handleRemoveItem = (id) => {
    updateCurrentCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearCart = () => {
    if (activeCartItems.length === 0) return;
    if (window.confirm('Clear all items from this table ticket?')) {
      updateCurrentCart([]);
      setOrderError(null);
    }
  };

  const handleSaveModalItem = (updatedItem) => {
    updateCurrentCart((prev) =>
      prev.map((item) =>
        item.id === updatedItem.id
          ? {
              ...item,
              quantity: Number(updatedItem.quantity) || 1,
              price: Number(updatedItem.price) ?? item.price,
              notes: (updatedItem.notes || '').trim(),
              total: (Number(updatedItem.price) ?? item.price) * (Number(updatedItem.quantity) || 1),
            }
          : item
      )
    );
    setBillItemToUpdate(null);
  };

  const showToast = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  // Send NEW Dine In Ticket to Kitchen for an Available table
  const handleSendNewTableOrder = async (draftPayload) => {
    if (!selectedTable || activeCartItems.length === 0 || isSubmittingOrder) return;
    if (selectedTable.displayStatus === 'Billed') {
      setOrderError('Cannot send new orders to a billed table.');
      return;
    }

    setIsSubmittingOrder(true);
    setOrderError(null);
    try {
      const payload = {
        ...draftPayload,
        idempotencyKey: draftIdempotencyRef.current,
        serviceType: 'Dine in',
        tableId: selectedTable._id || selectedTable.id,
        tableNumber: selectedTable.name,
        paymentMethod: 'Pending',
        paymentStatus: 'PENDING',
        orderStatus: 'CONFIRMED',
      };

      const savedOrder = await createOrder(payload, token);
      const tKey = String(selectedTable._id || selectedTable.id);
      const savedKots = Array.isArray(savedOrder.kotRecords) ? savedOrder.kotRecords : [];
      const firstKot = savedKots.length > 0 ? savedKots[savedKots.length - 1] : null;
      setLastSavedKotByTable((prev) => ({
        ...prev,
        [tKey]: { order: savedOrder, kotOverride: firstKot },
      }));

      rotateIdempotencyKey();
      setResetNotesSignal((c) => c + 1);
      setTableCarts((prev) => ({ ...prev, [activeCartKey]: [] }));
      setIsMobileOrderOpen(false);

      // Patch local state immediately from savedOrder without triggering a 5-endpoint HTTP storm
      setRecentOrders((prev) => upsertRealtimeOrder(prev, savedOrder));
      setTables((prev) => applyOrderEventToTablesList(prev, savedOrder));

      if (onOrderCompleted) onOrderCompleted(savedOrder);
      if (onSendKOT) onSendKOT(savedOrder, null, false);

      showToast(
        `Ticket sent to kitchen for ${selectedTable.name} (${savedOrder.orderNumber || 'Saved'})!`
      );
    } catch (err) {
      setOrderError(err.message || 'Failed to send order ticket to kitchen.');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  // Add Additional Items to an Occupied table's existing order & send KOT
  const handleAddItemsToTableOrder = async (draftPayload) => {
    if (!addingToOrder?.order || activeCartItems.length === 0 || isSubmittingOrder) return;

    setIsSubmittingOrder(true);
    setOrderError(null);
    try {
      const targetId = addingToOrder.order._id || addingToOrder.order.orderNumber;
      const { order: updatedOrder, newKot } = await addItemsToOrder(
        targetId,
        {
          items: draftPayload.items,
          kitchenNotes: draftPayload.kitchenNotes || '',
        },
        token
      );
      const tKey = String(selectedTable._id || selectedTable.id);
      setLastSavedKotByTable((prev) => ({
        ...prev,
        [tKey]: { order: updatedOrder, kotOverride: newKot || null },
      }));

      rotateIdempotencyKey();
      setResetNotesSignal((c) => c + 1);
      setTableCarts((prev) => ({ ...prev, [activeCartKey]: [] }));
      setIsMobileOrderOpen(false);

      // Patch local state immediately from updatedOrder without triggering a 5-endpoint HTTP storm
      setRecentOrders((prev) => upsertRealtimeOrder(prev, updatedOrder));
      setTables((prev) => applyOrderEventToTablesList(prev, updatedOrder));

      if (onOrderCompleted) onOrderCompleted(updatedOrder);
      if (onSendKOT) onSendKOT(updatedOrder, newKot, false);

      showToast(
        `Added items & sent ${newKot?.kotNumber || 'KOT'} for ${selectedTable.name}!`
      );
    } catch (err) {
      setOrderError(err.message || 'Could not add items to table order.');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handlePrintSavedKot = () => {
    if (!resolvedSavedKot?.order?.orderNumber || !onSendKOT) {
      setOrderError('Send the ticket to the kitchen first before printing KOT.');
      return;
    }
    onSendKOT(resolvedSavedKot.order, resolvedSavedKot.kotOverride || null, true);
  };

  const activeDineInOrders = useMemo(
    () =>
      recentOrders.filter(
        (o) => o.paymentStatus !== 'PAID' && !['COMPLETED', 'CANCELLED', 'REFUNDED'].includes(o.orderStatus)
      ),
    [recentOrders]
  );

  const mobileExistingOrderTotal = Number(addingToOrder?.order?.total || 0);
  const mobileDisplayItemCount =
    activeItemCount > 0
      ? activeItemCount
      : Array.isArray(addingToOrder?.order?.items)
      ? addingToOrder.order.items.reduce((sum, i) => sum + (Number(i.quantity) || 1), 0)
      : 0;
  const mobileDisplayOrderTotal =
    activeCartTotal > 0 ? activeCartTotal : mobileExistingOrderTotal;

  return (
    <>
      <div className="flex flex-col min-h-screen w-full max-w-full overflow-x-hidden lg:h-screen lg:overflow-hidden lg:grid lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_410px] lg:grid-rows-[minmax(0,1fr)_auto] bg-[#F4F5F7] text-slate-800 font-sans antialiased">
        {/* Left Column Top: NexPOS Branding + Waiter Header + Table Grid/Strip + Catalog */}
        <div className="flex-1 flex flex-col min-w-0 max-w-full lg:min-h-0 p-2 sm:p-3 gap-2 sm:gap-2.5 lg:col-start-1 lg:row-start-1">
          {/* Line 1: Compact Responsive Waiter Header */}
          <div className="flex flex-col gap-2 shrink-0 min-w-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => loadData({ silent: true })}
                  className="inline-flex items-center px-0.5 cursor-pointer focus:outline-none shrink-0"
                  title="NexPOS Floor Waiter Portal"
                >
                  <span className="text-lg sm:text-2xl font-black tracking-tight leading-none select-none">
                    <span className="text-slate-900">Nex</span>
                    <span className="text-orange-500">POS</span>
                  </span>
                </button>
                <span className="hidden sm:inline-block rounded bg-orange-50 px-2 py-0.5 border border-orange-200 text-[10px] font-bold uppercase tracking-wider text-orange-700 shrink-0">
                  Floor Waiter
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-white border border-slate-200 px-2 py-0.5 text-[11px] sm:text-xs text-slate-600 truncate min-w-0">
                  <span className="hidden md:inline text-slate-400">Staff:</span>
                  <strong className="font-semibold text-slate-800 truncate">
                    {user?.name || 'Waiter'}
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                {onSwitchToPOS && (
                  <button
                    type="button"
                    onClick={onSwitchToPOS}
                    className="hidden sm:inline-flex items-center rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-2.5 h-8 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                  >
                    Counter POS
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => loadData({ silent: true })}
                  className="flex h-11 w-11 lg:h-8 lg:w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                  title="Refresh Tables & Kitchen Status"
                  aria-label="Refresh Tables"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </button>
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={onOpenProfile}
                    className="flex h-11 w-11 lg:h-8 lg:w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                    title="My Profile & Password"
                    aria-label="My Profile"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex h-11 w-11 lg:h-8 lg:w-8 items-center justify-center rounded-full border border-rose-200 bg-white text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                </button>
              </div>
            </div>

            {notification && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 flex items-center justify-between">
                <span>{notification}</span>
                <button
                  type="button"
                  onClick={() => setNotification(null)}
                  className="cursor-pointer font-bold text-emerald-700 px-2 py-1"
                >
                  ×
                </button>
              </div>
            )}

            {/* Line 2: Simple Responsive Table Grid (with status & capacity) */}
            <div className="bg-white rounded-md border border-slate-200 p-2 sm:p-2.5 flex flex-col gap-2 min-w-0 max-w-full">
              <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                <div className="flex items-center gap-1 overflow-x-auto scrollbar-none max-w-full">
                  {[
                    { key: 'All', label: `All (${tableCounts.All})` },
                    { key: 'Available', label: `Available (${tableCounts.Available})` },
                    { key: 'Occupied', label: `Occupied (${tableCounts.Occupied})` },
                    { key: 'Billed', label: `Billed (${tableCounts.Billed})` },
                  ].map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setTableStatusFilter(f.key)}
                      className={`inline-flex items-center h-7 px-2 sm:px-2.5 rounded text-[11px] font-semibold cursor-pointer transition-colors shrink-0 ${
                        tableStatusFilter === f.key
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 sm:bg-transparent text-slate-600 hover:bg-slate-200/70 sm:hover:bg-slate-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {selectedTable ? (
                  <span className="text-[11px] font-semibold text-orange-700 shrink-0 max-w-full truncate">
                    {selectedTable.name}
                    {selectedTable.capacity > 0 ? ` (${selectedTable.capacity} seats)` : ''} &bull; {selectedTable.displayStatus}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 shrink-0">
                    Select a table
                  </span>
                )}
              </div>

              {visibleTables.length === 0 ? (
                <div className="py-2 text-center text-xs text-slate-400">
                  {normalizedTables.length === 0
                    ? 'No active tables configured yet. Ask an admin/manager to add tables.'
                    : `No ${tableStatusFilter.toLowerCase()} tables right now.`}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2 max-h-[260px] overflow-y-auto pt-1 pb-1 scrollbar-none lg:flex lg:flex-nowrap lg:overflow-x-auto lg:gap-2 lg:max-h-none lg:overflow-y-visible">
                  {visibleTables.map((tbl) => {
                    const tId = String(tbl._id || tbl.id);
                    const isSelected = String(selectedTableId || '') === tId;
                    const draftCount = (tableCarts[tId] || []).reduce((s, x) => s + (x.quantity || 1), 0);
                    const cap = Number(tbl.capacity || 0);
                    const capLabel = cap > 0 ? `${cap} ${cap === 1 ? 'seat' : 'seats'}` : '';

                    const cardStyle =
                      tbl.displayStatus === 'Occupied'
                        ? 'border-amber-200 bg-amber-50/40 hover:border-amber-300'
                        : tbl.displayStatus === 'Billed'
                        ? 'border-blue-200 bg-blue-50/40 hover:border-blue-300'
                        : 'border-slate-200 bg-white hover:bg-slate-50';

                    const dotClass =
                      tbl.displayStatus === 'Occupied'
                        ? 'bg-amber-500'
                        : tbl.displayStatus === 'Billed'
                        ? 'bg-indigo-600'
                        : 'bg-emerald-500';

                    const statusTextClass =
                      tbl.displayStatus === 'Occupied'
                        ? 'text-amber-700'
                        : tbl.displayStatus === 'Billed'
                        ? 'text-indigo-700'
                        : 'text-slate-600';

                    return (
                      <button
                        key={tId}
                        type="button"
                        onClick={() => handleSelectTable(tbl)}
                        className={`relative w-full aspect-square lg:w-auto lg:aspect-auto lg:h-11 px-1.5 py-1.5 lg:px-3.5 lg:py-0 rounded border flex flex-col lg:flex-row items-center justify-center lg:justify-start gap-0.5 lg:gap-2 text-center lg:text-left transition-colors cursor-pointer lg:shrink-0 min-w-0 ${
                          isSelected
                            ? 'border-orange-500 bg-orange-50 ring-1 ring-orange-500'
                            : cardStyle
                        }`}
                        title={`${tbl.name}${capLabel ? ` (${capLabel})` : ''} - ${tbl.displayStatus}`}
                      >
                        <span className={`lg:hidden absolute top-2 right-2 h-2 w-2 rounded-full ${dotClass}`} />
                        {draftCount > 0 && (
                          <span className="lg:hidden absolute top-1.5 left-1.5 rounded-full bg-orange-500 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
                            {draftCount}
                          </span>
                        )}

                        <span className="lg:hidden flex flex-col items-center justify-center gap-1 w-full min-w-0">
                          <TableIcon
                            status={tbl.displayStatus}
                            isSelected={isSelected}
                            className="w-9 h-6 shrink-0"
                          />
                          <span className="text-xs sm:text-sm font-bold text-slate-900 truncate w-full leading-tight">
                            {tbl.name}
                          </span>
                          <span className="text-[10px] sm:text-[11px] font-medium text-slate-500 truncate w-full leading-none">
                            {capLabel || tbl.displayStatus}
                          </span>
                        </span>

                        <span className="hidden lg:inline-flex items-center justify-start gap-2 min-w-0">
                          <span className={`h-2 w-2 rounded-full shrink-0 ${dotClass}`} />
                          <TableIcon
                            status={tbl.displayStatus}
                            isSelected={isSelected}
                            className="w-7 h-5 shrink-0"
                          />
                          <span className="text-xs sm:text-sm font-bold text-slate-900 truncate leading-none">
                            {tbl.name}
                          </span>
                        </span>

                        <span className={`hidden lg:inline text-[11px] font-medium leading-none ${statusTextClass}`}>
                          {tbl.displayStatus}
                        </span>
                        {capLabel && (
                          <span className="hidden lg:inline text-[10px] font-medium text-slate-500 shrink-0">
                            &bull; {capLabel}
                          </span>
                        )}
                        {tbl.activeOrder?.orderNumber && tbl.displayStatus === 'Occupied' && (
                          <span className="hidden lg:inline rounded bg-white px-1 py-0.2 font-mono text-[10px] text-orange-800 border border-orange-200">
                            {tbl.activeOrder.orderNumber}
                          </span>
                        )}
                        {draftCount > 0 && (
                          <span className="hidden lg:inline-flex rounded-full bg-orange-500 px-1.5 py-0.2 text-[10px] font-bold text-white shrink-0">
                            {draftCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Product Catalog (Identical Cashier POS catalog with 2-col mobile grid + explicit + button) */}
          <div className="flex-1 lg:overflow-y-auto lg:min-h-0 pr-0.5 flex flex-col gap-2 min-w-0 max-w-full">
            {orderError && !isMobileOrderOpen && (
              <div className="lg:hidden rounded-md border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-medium text-orange-800 flex items-center justify-between gap-2 shrink-0">
                <span>{orderError}</span>
                <button
                  type="button"
                  onClick={() => setOrderError(null)}
                  className="cursor-pointer font-bold text-orange-700 px-1.5"
                >
                  ×
                </button>
              </div>
            )}
            <ProductCatalog
              products={catalogItems}
              cartItems={activeCartItems}
              onAddToCart={handleAddToCart}
              isLoading={isLoadingCatalog && catalogItems.length === 0}
              loadError={catalogError}
              onRetryLoad={() => loadData()}
              cashierName={user?.name || 'Waiter'}
            />
          </div>
        </div>

        {/* Right Column (Desktop) / Bottom Sheet Drawer (Mobile & Tablet < lg) */}
        <div
          className={`${
            isMobileOrderOpen
              ? 'fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/50 lg:static lg:inset-auto lg:z-auto lg:bg-transparent lg:block'
              : 'hidden lg:block'
          } w-full lg:w-auto lg:h-full lg:min-h-0 lg:col-start-2 lg:row-start-1 lg:row-span-2`}
          onClick={() => {
            if (isMobileOrderOpen) setIsMobileOrderOpen(false);
          }}
        >
          <div
            className="w-full max-h-[92dvh] lg:max-h-none lg:h-full flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <OrderSummary
              waiterMode={true}
              selectedTable={selectedTable}
              onClearSelectedTable={() => {
                setSelectedTableId(null);
                setOrderError(null);
              }}
              showExistingOrderItems={true}
              resetNotesSignal={resetNotesSignal}
              cartItems={activeCartItems}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveItem}
              onOpenEditItem={(item) => setBillItemToUpdate(item)}
              onClearCart={handleClearCart}
              serviceType="Dine in"
              tableNumber={selectedTable?.name || ''}
              tables={normalizedTables}
              addingToOrder={addingToOrder}
              onCancelAddItems={() => {
                updateCurrentCart([]);
                setOrderError(null);
              }}
              onAddItemsToExistingOrder={handleAddItemsToTableOrder}
              onConfirmOrder={handleSendNewTableOrder}
              isSubmittingOrder={isSubmittingOrder}
              orderError={orderError}
              onClearError={() => setOrderError(null)}
              onBackToMenu={() => setIsMobileOrderOpen(false)}
              settings={settings}
            />
          </div>
        </div>

        {/* Bottom Waiter Status & Active Kitchen Orders Rail (Desktop bottom row; clears fixed View Order button on mobile) */}
        <aside
          className={`w-full shrink-0 bg-white border-t border-slate-200 flex-wrap items-center justify-between gap-2 px-3 py-2 mb-[72px] lg:mb-0 z-20 lg:col-start-1 lg:row-start-2 select-none ${
            activeDineInOrders.length > 0 ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 max-w-full overflow-x-auto scrollbar-none">
            <span className="text-[11px] font-semibold text-slate-500 shrink-0">
              Active Tickets ({activeDineInOrders.length}):
            </span>
            {activeDineInOrders.length === 0 ? (
              <span className="text-[11px] text-slate-400">No pending kitchen orders</span>
            ) : (
              activeDineInOrders.slice(0, 6).map((ord) => (
                <button
                  key={ord._id || ord.orderNumber}
                  type="button"
                  onClick={() => {
                    const matchedTbl = normalizedTables.find(
                      (t) =>
                        String(t._id || t.id) === String(ord.tableId || '') ||
                        String(t.name || '').toLowerCase() === String(ord.tableNumber || '').toLowerCase()
                    );
                    if (matchedTbl) handleSelectTable(matchedTbl);
                  }}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-orange-50 hover:border-orange-200 px-2.5 min-h-[36px] lg:min-h-0 py-1 text-[11px] font-medium text-slate-700 cursor-pointer transition-colors"
                  title="Select table or view existing order"
                >
                  <span className="font-bold text-slate-900">{ord.tableNumber || 'Table'}</span>
                  <span className="font-mono text-[10px] text-slate-500">{ord.orderNumber}</span>
                  <span
                    className={`rounded px-1.5 py-0.2 text-[10px] font-semibold ${
                      ord.orderStatus === 'READY'
                        ? 'bg-emerald-100 text-emerald-800'
                        : ord.orderStatus === 'PREPARING'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {ord.orderStatus || 'CONFIRMED'}
                  </span>
                </button>
              ))
            )}
          </div>

          {resolvedSavedKot?.order && onSendKOT && (
            <button
              type="button"
              onClick={handlePrintSavedKot}
              className="hidden lg:inline-flex items-center shrink-0 rounded-md bg-slate-900 hover:bg-slate-800 px-3 h-8 text-xs font-semibold text-white cursor-pointer transition-colors"
              title="Print saved KOT for selected table"
            >
              Print KOT
            </button>
          )}
        </aside>

        {/* Fixed Floating "View Order" Button Bar on Mobile & Tablet (< lg) */}
        <div className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xs px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] lg:hidden shadow-[0_-4px_12px_rgba(15,23,42,0.08)]">
          <button
            type="button"
            id="btn-mobile-view-order"
            onClick={() => setIsMobileOrderOpen(true)}
            className="flex w-full min-h-[48px] cursor-pointer items-center justify-between gap-2 rounded-md bg-orange-500 px-3 py-2 text-white hover:bg-orange-600 active:bg-orange-700 transition-colors"
          >
            <div className="flex flex-1 items-center gap-2 min-w-0">
              <span className="flex h-7 min-w-[28px] px-1.5 items-center justify-center rounded-full bg-orange-600 text-xs font-black shrink-0">
                {mobileDisplayItemCount}
              </span>
              <div className="flex flex-1 flex-col items-start min-w-0 text-left">
                <span className="w-full text-xs sm:text-sm font-bold leading-tight truncate">
                  {selectedTable
                    ? `${selectedTable.name}${selectedTable.capacity > 0 ? ` (${selectedTable.capacity} seats)` : ''}`
                    : 'Select a table'}
                </span>
                <span className="w-full text-[10px] text-orange-100 leading-tight truncate">
                  {resolvedSavedKot?.order
                    ? `KOT Saved (${resolvedSavedKot.kotOverride?.kotNumber || resolvedSavedKot.order.orderNumber})`
                    : activeItemCount > 0
                    ? `${activeItemCount} draft item${activeItemCount > 1 ? 's' : ''}`
                    : 'Tap to open order drawer'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-sm font-black tabular-nums">
                ₹{mobileDisplayOrderTotal.toFixed(0)}
              </span>
              <span className="rounded bg-white/20 px-2 py-1 text-xs font-bold whitespace-nowrap">
                View Order
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* Item Quantity & Kitchen Note Edit Modal (Reused directly from Cashier POS) */}
      {!!billItemToUpdate && (
        <Suspense fallback={null}>
          <UpdateBillItemModal
            isOpen={!!billItemToUpdate}
            onClose={() => setBillItemToUpdate(null)}
            item={billItemToUpdate}
            onSaveItem={handleSaveModalItem}
            onRemoveItem={handleRemoveItem}
          />
        </Suspense>
      )}
    </>
  );
}
