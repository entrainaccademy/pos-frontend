/**
 * Shared incremental real-time state reconciliation helpers.
 * Avoids redundant HTTP refetches when Socket.IO event payloads carry sufficient state.
 */

export function getOrderKey(order) {
  if (!order) return '';
  return String(order._id || order.id || order.orderId || order.orderNumber || '');
}

export function isIncomingOrderStale(existing, incoming) {
  if (!existing || !incoming) return false;
  const exTime = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
  const inTime = incoming.updatedAt ? new Date(incoming.updatedAt).getTime() : 0;
  if (exTime && inTime && inTime < exTime) {
    return true;
  }
  const exKots = Array.isArray(existing.kotRecords) ? existing.kotRecords.length : 0;
  const inKots = Array.isArray(incoming.kotRecords) ? incoming.kotRecords.length : 0;
  if (exTime === inTime && inKots > 0 && inKots < exKots) {
    return true;
  }
  return false;
}

export function normalizeRealtimeOrder(order) {
  if (!order) return null;
  const id = String(order._id || order.id || order.orderId || '');
  return {
    ...order,
    ...(id ? { _id: id, id } : {}),
  };
}

export function upsertRealtimeOrder(prevOrders = [], rawOrder) {
  if (!rawOrder) return Array.isArray(prevOrders) ? prevOrders : [];
  const incoming = normalizeRealtimeOrder(rawOrder);
  const inId = String(incoming._id || incoming.id || '');
  const inNum = String(incoming.orderNumber || '');
  if (!inId && !inNum) return prevOrders;

  const list = Array.isArray(prevOrders) ? prevOrders : [];
  const idx = list.findIndex(
    (o) =>
      (inId && String(o._id || o.id || o.orderId || '') === inId) ||
      (inNum && String(o.orderNumber || '') === inNum)
  );

  if (idx === -1) {
    return [incoming, ...list];
  }

  const existing = list[idx];
  if (isIncomingOrderStale(existing, incoming)) {
    return list;
  }

  // Structural-sharing guard for duplicate delivery of identical order state
  if (
    existing.updatedAt &&
    incoming.updatedAt &&
    existing.updatedAt === incoming.updatedAt &&
    existing.orderStatus === incoming.orderStatus &&
    existing.paymentStatus === incoming.paymentStatus &&
    existing.total === incoming.total &&
    (existing.items?.length || 0) === (incoming.items?.length || 0) &&
    (existing.kotRecords?.length || 0) === (incoming.kotRecords?.length || 0)
  ) {
    return list;
  }

  const merged = {
    ...existing,
    ...incoming,
    items: Array.isArray(incoming.items) && incoming.items.length > 0 ? incoming.items : existing.items || [],
    kotRecords:
      Array.isArray(incoming.kotRecords) && incoming.kotRecords.length >= (existing.kotRecords?.length || 0)
        ? incoming.kotRecords
        : existing.kotRecords || [],
  };

  const next = [...list];
  next[idx] = merged;
  return next;
}

export function isOrderActiveOnTable(order) {
  if (!order || order.serviceType !== 'Dine in') return false;
  const os = String(order.orderStatus || '').toUpperCase();
  const ps = String(order.paymentStatus || '').toUpperCase();
  if (['COMPLETED', 'CANCELLED', 'REFUNDED'].includes(os)) return false;
  if (['CANCELLED', 'REFUNDED'].includes(ps)) return false;
  return ps === 'PENDING' || ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'BILLED'].includes(os);
}

export function applyOrderEventToTablesList(prevTables = [], rawOrder) {
  if (!Array.isArray(prevTables) || prevTables.length === 0 || !rawOrder) return prevTables;
  if (rawOrder.serviceType && rawOrder.serviceType !== 'Dine in') return prevTables;

  const incoming = normalizeRealtimeOrder(rawOrder);
  const inId = String(incoming._id || incoming.id || '');
  const inNum = String(incoming.orderNumber || '');
  const inTableId = incoming.tableId ? String(incoming.tableId) : '';
  const inTableNorm = String(incoming.tableNumber || '').trim().toLowerCase();
  const active = isOrderActiveOnTable(incoming);

  let changed = false;
  const next = prevTables.map((t) => {
    const tId = String(t._id || t.id || '');
    const tNorm = String(t.name || '').trim().toLowerCase();
    const tCurId = String(t.currentOrderId || t.activeOrder?._id || t.activeOrder?.orderId || '');
    const tCurNum = String(t.currentOrderNumber || t.activeOrder?.orderNumber || '');

    const matchesByTable =
      (inTableId && tId === inTableId) || (inTableNorm && tNorm && tNorm === inTableNorm);
    const matchesByOrder = (inId && tCurId === inId) || (inNum && tCurNum === inNum);

    if (!matchesByTable && !matchesByOrder) return t;

    changed = true;
    if (active) {
      return {
        ...t,
        status: incoming.orderStatus === 'BILLED' ? 'Reserved' : 'Occupied',
        currentOrderId: inId || t.currentOrderId,
        currentOrderNumber: inNum || t.currentOrderNumber,
        activeOrder: t.activeOrder ? { ...t.activeOrder, ...incoming } : incoming,
      };
    }

    // Release only if this table was holding the completed/cancelled order
    if (matchesByOrder || !t.currentOrderId || tCurId === inId) {
      return {
        ...t,
        status: 'Available',
        currentOrderId: null,
        currentOrderNumber: '',
        activeOrder: null,
      };
    }
    return t;
  });

  return changed ? next : prevTables;
}

export function applyTableRealtimeEvent(prevTables = [], payload) {
  const list = Array.isArray(prevTables) ? prevTables : [];
  if (!payload) return { nextTables: list, needsRefetch: true };

  if (['transfer', 'merge', 'unmerge'].includes(payload.action)) {
    return { nextTables: list, needsRefetch: true };
  }

  const targetId = String(payload.tableId || payload._id || payload.id || '');
  if (!targetId) {
    return { nextTables: list, needsRefetch: true };
  }

  if (payload.deleted) {
    return {
      nextTables: list.filter((t) => String(t._id || t.id || '') !== targetId),
      needsRefetch: false,
    };
  }

  const idx = list.findIndex((t) => String(t._id || t.id || '') === targetId);
  if (idx === -1) {
    // New table created (append if active & has name, otherwise refetch)
    if (payload.name && payload.isActive !== false) {
      const created = {
        _id: targetId,
        id: targetId,
        name: payload.name,
        section: payload.section || 'Main Area',
        status: payload.status || 'Available',
        capacity: Number(payload.capacity || 4),
        isActive: payload.isActive !== false,
        currentOrderId: payload.currentOrderId || null,
        currentOrderNumber: payload.currentOrderNumber || '',
        activeOrder: null,
      };
      return { nextTables: [...list, created], needsRefetch: false };
    }
    return { nextTables: list, needsRefetch: payload.isActive !== false };
  }

  const existing = list[idx];
  const nextStatus = payload.status || existing.status;
  const shouldClearOrder = nextStatus === 'Available' || payload.currentOrderId === null;
  const updated = {
    ...existing,
    ...(payload.name !== undefined ? { name: payload.name } : {}),
    ...(payload.section !== undefined ? { section: payload.section } : {}),
    ...(payload.capacity !== undefined ? { capacity: Number(payload.capacity) } : {}),
    ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
    ...(payload.status !== undefined ? { status: payload.status } : {}),
    ...(payload.currentOrderId !== undefined ? { currentOrderId: payload.currentOrderId } : {}),
    ...(payload.currentOrderNumber !== undefined ? { currentOrderNumber: payload.currentOrderNumber } : {}),
    ...(payload.isMergedPrimary !== undefined ? { isMergedPrimary: payload.isMergedPrimary } : {}),
    ...(payload.mergedWithTableId !== undefined ? { mergedWithTableId: payload.mergedWithTableId } : {}),
    ...(payload.mergedTableIds !== undefined ? { mergedTableIds: payload.mergedTableIds } : {}),
    ...(payload.mergedTableNames !== undefined ? { mergedTableNames: payload.mergedTableNames } : {}),
    ...(shouldClearOrder ? { activeOrder: null, currentOrderId: null, currentOrderNumber: '' } : {}),
  };

  const nextTables = [...list];
  nextTables[idx] = updated;
  return { nextTables, needsRefetch: false };
}

export function applyMenuRealtimePatch(prevList = [], payload, expectedType) {
  const list = Array.isArray(prevList) ? prevList : [];
  if (!payload || (expectedType && payload.type && payload.type !== expectedType)) {
    return { nextList: list, needsRefetch: false };
  }

  const targetId = String(payload.itemId || payload._id || payload.id || '');
  if (!targetId) {
    return { nextList: list, needsRefetch: true };
  }

  if (payload.deleted) {
    return {
      nextList: list.filter((item) => String(item._id || item.id || '') !== targetId),
      needsRefetch: false,
    };
  }

  const idx = list.findIndex((item) => String(item._id || item.id || '') === targetId);
  if (idx === -1) {
    // New item created -> fetch that single catalog list cleanly
    return { nextList: list, needsRefetch: true };
  }

  const existing = list[idx];
  const hasPartialFieldsOnly =
    payload.isAvailable !== undefined || payload.stockQuantity !== undefined || payload.status !== undefined;

  if (!hasPartialFieldsOnly) {
    return { nextList: list, needsRefetch: true };
  }

  const updated = {
    ...existing,
    ...(payload.name !== undefined ? { name: payload.name, dishName: expectedType === 'recipe' ? payload.name : existing.dishName } : {}),
    ...(payload.isAvailable !== undefined ? { isAvailable: Boolean(payload.isAvailable) } : {}),
    ...(payload.status !== undefined ? { status: payload.status } : {}),
    ...(payload.stockQuantity !== undefined
      ? { stockQuantity: Number(payload.stockQuantity), stock: Number(payload.stockQuantity) }
      : {}),
  };

  const nextList = [...list];
  nextList[idx] = updated;
  return { nextList, needsRefetch: false };
}

/**
 * Connection-aware polling & tab/network reconciliation controller.
 * - Skips redundant 15s & 60s polls while Socket.IO is healthy (`realtime:ready` confirmed).
 * - Polls every `disconnectedPollMs` (15s) when disconnected or unsynchronized.
 * - Reconciles once on reconnect, browser `online`, or sleep/background resume (> `sleepThresholdMs`).
 * - On `online` while the socket is unhealthy, defers to the reconnect sync (authoritative: the server joins the
 *   tenant room before the client sees `connect`) and only falls back after `onlineReconnectGraceMs`.
 * - Deduplicates rapid focus/visibility events and prevents overlapping in-flight requests.
 */
export function createConnectionAwareSyncController({
  syncFn,
  isHealthyFn,
  onReconnectSubscribe,
  disconnectedPollMs = 15000,
  healthyReconcileMs = 300000,
  sleepThresholdMs = 30000,
  minCooldownMs = 1500,
  onlineReconnectGraceMs = 3000,
} = {}) {
  let inFlight = false;
  let lastRunAt = Date.now();
  let hiddenAt = 0;
  let disposed = false;
  let onlineFallbackTimer = null;

  const runSync = async ({ force = false } = {}) => {
    if (disposed || typeof syncFn !== 'function') return false;
    if (inFlight) return false;
    const now = Date.now();
    if (!force && now - lastRunAt < minCooldownMs) return false;

    inFlight = true;
    lastRunAt = now;
    try {
      await syncFn();
      return true;
    } catch (err) {
      console.warn('Realtime sync failed:', err?.message || err);
      return false;
    } finally {
      inFlight = false;
    }
  };

  const handleVisibilityChange = () => {
    if (typeof document === 'undefined') return;
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
      return;
    }
    if (document.visibilityState === 'visible') {
      const sleptMs = hiddenAt > 0 ? Date.now() - hiddenAt : 0;
      hiddenAt = 0;
      const healthy = typeof isHealthyFn === 'function' ? isHealthyFn() : false;
      if (!healthy || sleptMs >= sleepThresholdMs) {
        runSync();
      }
    }
  };

  const handleFocus = () => {
    if (typeof document !== 'undefined' && document.visibilityState && document.visibilityState !== 'visible') {
      return;
    }
    const healthy = typeof isHealthyFn === 'function' ? isHealthyFn() : false;
    if (!healthy) {
      runSync();
    }
  };

  const handleOnline = () => {
    const healthy = typeof isHealthyFn === 'function' ? isHealthyFn() : false;
    if (healthy || typeof onReconnectSubscribe !== 'function') {
      // A socket that looks healthy may be silently dead and never "reconnect": sync now.
      runSync({ force: true });
      return;
    }
    // Socket is down: its reconnect sync will follow. Fall back only if reconnection is slow.
    const onlineAt = Date.now();
    clearTimeout(onlineFallbackTimer);
    onlineFallbackTimer = setTimeout(() => {
      // Skip if the reconnect sync or a poll tick already reconciled since the network returned
      if (lastRunAt < onlineAt) runSync({ force: true });
    }, onlineReconnectGraceMs);
  };

  const unsubReconnect =
    typeof onReconnectSubscribe === 'function'
      ? onReconnectSubscribe(() => {
          clearTimeout(onlineFallbackTimer);
          runSync({ force: true });
        })
      : () => {};

  if (typeof window !== 'undefined') {
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleOnline);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  const timer = setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState && document.visibilityState !== 'visible') {
      return;
    }
    const healthy = typeof isHealthyFn === 'function' ? isHealthyFn() : false;
    if (!healthy) {
      runSync({ force: true });
    } else if (healthyReconcileMs > 0 && Date.now() - lastRunAt >= healthyReconcileMs) {
      runSync({ force: true });
    }
  }, disconnectedPollMs);

  return {
    trigger: (opts) => runSync(opts),
    destroy: () => {
      disposed = true;
      clearInterval(timer);
      clearTimeout(onlineFallbackTimer);
      unsubReconnect();
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleFocus);
        window.removeEventListener('online', handleOnline);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
    },
  };
}
