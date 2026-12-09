import { io } from 'socket.io-client';

export const SOCKET_EVENTS = {
  ORDER_CREATED: 'order:created',
  ORDER_UPDATED: 'order:updated',
  ORDER_CANCELLED: 'order:cancelled',
  ORDER_COMPLETED: 'order:completed',
  KOT_CREATED: 'kot:created',
  KOT_UPDATED: 'kot:updated',
  KOT_CANCELLED: 'kot:cancelled',
  TABLE_CREATED: 'table:created',
  TABLE_UPDATED: 'table:updated',
  TABLE_STATUS_CHANGED: 'table:statusChanged',
  MENU_ITEM_CREATED: 'menu:itemCreated',
  MENU_ITEM_UPDATED: 'menu:itemUpdated',
  MENU_AVAILABILITY_CHANGED: 'menu:availabilityChanged',
};

let socketInstance = null;
let activeToken = null;
let hasEverConnected = false;
let isDisconnectedAfterConnect = false;

const eventSubscribers = new Map(); // eventName -> Set<Function>
const attachedEvents = new Set(); // eventNames currently bound on socketInstance
const reconnectSubscribers = new Set();
const statusSubscribers = new Set();

function resolveSocketServerUrl() {
  let raw = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').trim();
  raw = raw.replace(/\/+$/, '');
  if (raw.endsWith('/api')) {
    raw = raw.slice(0, -4);
  }
  return raw || 'http://localhost:5000';
}

function notifyStatusChange() {
  const connected = isRealtimeConnected();
  for (const cb of statusSubscribers) {
    try {
      cb(connected);
    } catch {
      // ignore subscriber errors
    }
  }
}

function attachEventDispatcher(eventName) {
  if (!socketInstance || attachedEvents.has(eventName)) return;
  attachedEvents.add(eventName);
  socketInstance.on(eventName, (payload) => {
    const subs = eventSubscribers.get(eventName);
    if (!subs || subs.size === 0) return;
    for (const handler of subs) {
      try {
        handler(payload, eventName);
      } catch (err) {
        console.warn(`[SOCKET] Handler error for ${eventName}:`, err?.message || err);
      }
    }
  });
}

export function isRealtimeConnected() {
  return Boolean(socketInstance && socketInstance.connected);
}

/**
 * Connect singleton Socket.IO client for an authenticated user session.
 * Safe to call repeatedly with the same token; reconnects cleanly if token changes.
 */
export function connectRealtime(token) {
  const cleanToken = typeof token === 'string' ? token.trim() : '';
  if (!cleanToken) {
    disconnectRealtime();
    return null;
  }

  if (socketInstance && activeToken === cleanToken) {
    if (!socketInstance.connected && !socketInstance.active) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  // Different token / session switched -> cleanly close previous connection first
  if (socketInstance) {
    disconnectRealtime();
  }

  activeToken = cleanToken;
  hasEverConnected = false;
  isDisconnectedAfterConnect = false;
  attachedEvents.clear();

  const serverUrl = resolveSocketServerUrl();
  socketInstance = io(serverUrl, {
    auth: { token: cleanToken },
    transports: ['websocket', 'polling'],
    withCredentials: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10000,
    timeout: 15000,
    autoConnect: true,
  });

  socketInstance.on('connect', () => {
    const recovering = hasEverConnected && isDisconnectedAfterConnect;
    hasEverConnected = true;
    isDisconnectedAfterConnect = false;
    notifyStatusChange();

    if (recovering) {
      for (const cb of reconnectSubscribers) {
        try {
          cb();
        } catch {
          // ignore
        }
      }
    }
  });

  socketInstance.on('disconnect', () => {
    if (hasEverConnected) {
      isDisconnectedAfterConnect = true;
    }
    notifyStatusChange();
  });

  socketInstance.on('connect_error', (err) => {
    if (hasEverConnected) {
      isDisconnectedAfterConnect = true;
    }
    notifyStatusChange();
    if (import.meta.env.DEV) {
      console.warn('[SOCKET] Connection warning:', err?.message || err);
    }
  });

  // Attach any pre-registered event dispatchers onto the newly created socket
  for (const eventName of eventSubscribers.keys()) {
    attachEventDispatcher(eventName);
  }

  return socketInstance;
}

/**
 * Disconnect and clean up the active Socket.IO session on logout/unmount.
 */
export function disconnectRealtime() {
  activeToken = null;
  hasEverConnected = false;
  isDisconnectedAfterConnect = false;
  attachedEvents.clear();

  if (socketInstance) {
    try {
      socketInstance.removeAllListeners();
      socketInstance.disconnect();
    } catch {
      // ignore teardown errors
    }
    socketInstance = null;
  }
  notifyStatusChange();
}

/**
 * Subscribe to a Socket.IO event without creating extra connections or duplicate bindings.
 * Returns an unsubscribe cleanup callback.
 */
export function subscribeRealtimeEvent(eventName, handler) {
  if (!eventName || typeof handler !== 'function') {
    return () => {};
  }
  let set = eventSubscribers.get(eventName);
  if (!set) {
    set = new Set();
    eventSubscribers.set(eventName, set);
  }
  set.add(handler);
  attachEventDispatcher(eventName);

  return () => {
    const existing = eventSubscribers.get(eventName);
    if (!existing) return;
    existing.delete(handler);
  };
}

/**
 * Convenience helper to subscribe a single handler to multiple Socket.IO events cleanly.
 */
export function subscribeRealtimeEvents(eventNames = [], handler) {
  const unsubs = (Array.isArray(eventNames) ? eventNames : []).map((evt) =>
    subscribeRealtimeEvent(evt, handler)
  );
  return () => {
    unsubs.forEach((fn) => fn());
  };
}

export function onRealtimeReconnect(handler) {
  if (typeof handler !== 'function') return () => {};
  reconnectSubscribers.add(handler);
  return () => {
    reconnectSubscribers.delete(handler);
  };
}

export function onRealtimeStatusChange(handler) {
  if (typeof handler !== 'function') return () => {};
  statusSubscribers.add(handler);
  return () => {
    statusSubscribers.delete(handler);
  };
}
