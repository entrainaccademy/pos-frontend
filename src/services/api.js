import { resolveActiveToken, portalForToken } from './authSessions.js';

// Every request in this module goes through this wrapper (there are no direct fetches in components).
//
// Identity safety: a protected request stays bound to the exact token it was sent with.
//   - if that token is removed or replaced (sign-out, another user signing in, a revoked session) while the request is
//     pending, the request is aborted and, if it already answered, its result is discarded (an AbortError that carries
//     staleAuthContext): a previous user's or tenant's data can never be delivered to whoever is signed in now;
//   - nothing is ever retried with a different token.
// A 401 on a request that carried a bearer token raises a payload-free "auth rejected" signal naming only the PORTAL;
// the app confirms with /auth/me and clears just that session if the server really refuses it. Auth/session endpoints
// never raise it (no loops); each session signals at most once every 10 seconds, so a NEW session is never suppressed.
const lastAuthSignalAt = {};
const AUTH_ENDPOINTS = /\/auth\/|\/users\/sessions\//;
const inFlightByToken = new Map();

function bearerOf(options) {
  const header = options?.headers?.Authorization || options?.headers?.authorization || '';
  return /^Bearer (.+)$/.exec(String(header))?.[1] || null;
}
function staleAuthError() {
  const err = new Error('The signed-in identity changed; this request was discarded.');
  err.name = 'AbortError';
  err.staleAuthContext = true;
  return err;
}
/** True when an error only means "the identity this request belonged to is gone" (callers just ignore it). */
export function isStaleAuthContext(err) {
  return Boolean(err?.staleAuthContext);
}
/** Aborts every pending protected request that was sent with this token (called when its session is removed). */
export function cancelRequestsForToken(token) {
  const set = token ? inFlightByToken.get(token) : null;
  if (!set) return;
  for (const controller of [...set]) controller.abort(staleAuthError());
  inFlightByToken.delete(token);
}

function signalUnauthorized(url, token) {
  try {
    if (typeof window === 'undefined' || AUTH_ENDPOINTS.test(String(url))) return;
    const portal = portalForToken(token);
    if (!portal) return;
    const key = portal + ':' + String(token).slice(-16);
    const now = Date.now();
    if (now - (lastAuthSignalAt[key] || 0) < 10000) return;
    lastAuthSignalAt[key] = now;
    window.dispatchEvent(new CustomEvent('laban:auth-rejected', { detail: { portal } }));
  } catch {
    /* signalling must never break a request */
  }
}

async function fetch(url, options) {
  const token = bearerOf(options);
  const guarded = Boolean(token) && typeof window !== 'undefined' && !AUTH_ENDPOINTS.test(String(url));
  let response;
  if (!guarded) {
    response = await globalThis.fetch(url, options);
  } else {
    const controller = new AbortController();
    if (options?.signal) {
      if (options.signal.aborted) controller.abort(options.signal.reason);
      else options.signal.addEventListener('abort', () => controller.abort(options.signal.reason), { once: true });
    }
    if (!inFlightByToken.has(token)) inFlightByToken.set(token, new Set());
    inFlightByToken.get(token).add(controller);
    try {
      response = await globalThis.fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
      if (controller.signal.aborted && controller.signal.reason?.staleAuthContext) throw controller.signal.reason;
      throw err;
    } finally {
      inFlightByToken.get(token)?.delete(controller);
      if (inFlightByToken.get(token)?.size === 0) inFlightByToken.delete(token);
    }
    if (!portalForToken(token)) throw staleAuthError(); // the session was removed/replaced while the answer arrived
    for (const method of ['json', 'text']) {
      const original = response[method].bind(response);
      response[method] = async () => {
        const value = await original();
        if (!portalForToken(token)) throw staleAuthError();
        return value;
      };
    }
  }
  if (response.status === 401) signalUnauthorized(url, token);
  return response;
}

// Normalize API Base URL so it always ends with /api and never has trailing slashes
let configuredBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').trim().replace(/\/+$/, '');
if (!configuredBase.endsWith('/api')) {
  configuredBase = `${configuredBase}/api`;
}
const API_BASE_URL = configuredBase;

// An explicit token wins; otherwise the token of the portal this tab is acting as. There is deliberately NO fallback to
// another portal's token: a request must never be authorized by an unrelated session (see services/authSessions.js).
function resolvePosToken(token) {
  if (typeof token === 'string' && token.trim()) return token;
  if (typeof window === 'undefined') return null;
  return resolveActiveToken();
}

/**
 * Health check endpoint
 */
export async function checkBackendHealth() {
  const response = await fetch(`${API_BASE_URL}/health`);
  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }
  return response.json();
}

/**
 * Admin Login
 */
export async function loginAdmin({ email, password }) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Login failed. Please check your credentials.');
  }

  return data;
}

/**
 * Validate active token & load live verified user role/permissions from backend DB
 */
export async function fetchCurrentAuthUser(token) {
  if (!token) throw new Error('Authentication token required.');
  const response = await fetch(`${API_BASE_URL}/auth/me`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await response.json();
  if (!response.ok || !data.success || !data.user) {
    const err = new Error(data.error || 'Session invalid or expired.');
    err.status = response.status;
    throw err;
  }
  return data.user;
}

/**
 * Counter Manager Quick 4-Digit PIN Login
 */
export async function verifyManagerPin(pin) {
  // Manager PIN unlock is temporarily disabled server-side (HTTP 503 PIN_LOGIN_DISABLED). There is deliberately
  // no client-side fallback: a failed or rejected PIN request must never produce credentials.
  const response = await fetch(`${API_BASE_URL}/auth/pin-login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ pin: String(pin).trim() }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Manager PIN unlock is temporarily disabled. Please sign in with your email and password.');
  }

  return data;
}

/**
 * Create a new product (Admin only)
 */
export async function createProduct(productPayload, token) {
  const response = await fetch(`${API_BASE_URL}/products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(productPayload),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.error || (data.details && data.details.join(', ')) || 'Failed to create product.');
  }

  const p = data.data;
  return {
    ...p,
    id: p._id || p.id,
  };
}

/**
 * Fetch all products from MongoDB (scoped to active shop tenant via token)
 */
export async function fetchProducts(token = null) {
  const effectiveToken = resolvePosToken(token);
  const headers = {};
  if (effectiveToken) {
    headers.Authorization = `Bearer ${effectiveToken}`;
  }
  const response = await fetch(`${API_BASE_URL}/products`, { headers });
  if (!response.ok) {
    throw new Error(`Failed to fetch products: ${response.statusText}`);
  }
  const result = await response.json();

  return (result.data || []).map((p) => ({
    ...p,
    id: p._id || p.id,
  }));
}

/**
 * Create a new order after payment confirmation
 */
export async function createOrder(orderPayload, token) {
  const effectiveToken = resolvePosToken(token);

  const headers = {
    'Content-Type': 'application/json',
  };
  if (effectiveToken) {
    headers['Authorization'] = `Bearer ${effectiveToken}`;
  }

  const response = await fetch(`${API_BASE_URL}/orders`, {
    method: 'POST',
    headers,
    body: JSON.stringify(orderPayload),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    const errorMsg = data.error || (data.details && data.details.join(', ')) || 'Failed to save order to backend.';
    throw new Error(errorMsg);
  }

  const order = data.data;
  return {
    ...order,
    id: order._id || order.id,
  };
}

/**
 * Fetch all saved orders for reprint and history (scoped to active shop tenant via token)
 */
export async function fetchSavedOrders(token = null) {
  const effectiveToken = resolvePosToken(token);
  const headers = {};
  if (effectiveToken) {
    headers.Authorization = `Bearer ${effectiveToken}`;
  }
  const response = await fetch(`${API_BASE_URL}/orders`, { headers });
  if (!response.ok) {
    throw new Error(`Failed to fetch order history: ${response.statusText}`);
  }
  const result = await response.json();
  return (result.data || []).map((ord) => ({
    ...ord,
    id: ord._id || ord.id,
  }));
}

/**
 * Fetch Admin Dashboard Sales & Order Stats (Admin only)
 */
export async function fetchAdminStats(token) {
  const response = await fetch(`${API_BASE_URL}/admin/stats`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Failed to fetch admin dashboard metrics.');
  }

  return data.data;
}

/**
 * Update an existing product (Admin only)
 */
export async function updateProduct(id, productPayload, token) {
  const response = await fetch(`${API_BASE_URL}/products/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(productPayload),
  });

  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || (data.details && data.details.join(', ')) || 'Failed to update product.');
  }

  const p = data.data;
  return {
    ...p,
    id: p._id || p.id,
  };
}

/**
 * Toggle product availability (Admin only)
 */
export async function toggleProductAvailability(id, token) {
  const response = await fetch(`${API_BASE_URL}/products/${encodeURIComponent(id)}/toggle-availability`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Failed to toggle product availability.');
  }

  const p = data.data;
  return {
    ...p,
    id: p._id || p.id,
  };
}

/**
 * Delete a product (Admin or authorized Manager)
 */
export async function deleteProduct(id, token) {
  const response = await fetch(`${API_BASE_URL}/products/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Failed to delete product.');
  }

  return data.data;
}

/**
 * Fetch all saved orders with optional filtering (date, status, serviceType, search)
 */
export async function fetchFilteredOrders(filters = {}, token = null) {
  const effectiveToken = resolvePosToken(token);

  const headers = {};
  if (effectiveToken) {
    headers['Authorization'] = `Bearer ${effectiveToken}`;
  }

  const params = new URLSearchParams();
  if (filters.date) params.append('date', filters.date);
  if (filters.startDate) params.append('startDate', filters.startDate);
  if (filters.endDate) params.append('endDate', filters.endDate);
  if (filters.status && filters.status !== 'All') params.append('status', filters.status);
  if (filters.serviceType && filters.serviceType !== 'All') params.append('serviceType', filters.serviceType);
  if (filters.search) params.append('search', filters.search);
  if (filters.limit) params.append('limit', String(filters.limit));

  const url = `${API_BASE_URL}/orders${params.toString() ? `?${params.toString()}` : ''}`;
  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`Failed to fetch orders: ${response.statusText}`);
  }
  const result = await response.json();
  return (result.data || []).map((ord) => ({
    ...ord,
    id: ord._id || ord.id,
  }));
}

/**
 * Fetch a specific order by orderNumber
 */
export async function fetchOrderByNumber(orderNumber, token = null) {
  const effectiveToken = resolvePosToken(token);

  const headers = {};
  if (effectiveToken) {
    headers['Authorization'] = `Bearer ${effectiveToken}`;
  }

  const response = await fetch(`${API_BASE_URL}/orders/${encodeURIComponent(orderNumber)}`, { headers });
  if (!response.ok) {
    throw new Error(`Order ${orderNumber} not found.`);
  }
  const result = await response.json();
  const order = result.data;
  return {
    ...order,
    id: order._id || order.id,
  };
}

/**
 * Fetch inventory items with stock health indicators and summary counts
 */
export async function fetchInventory(token = null) {
  // Inventory is internal data: always sent with the signed-in user's token (shared resolver covers every portal)
  const effectiveToken = resolvePosToken(token);

  const headers = {};
  if (effectiveToken) {
    headers['Authorization'] = `Bearer ${effectiveToken}`;
  }

  const response = await fetch(`${API_BASE_URL}/products/inventory`, { headers });
  if (!response.ok) {
    throw new Error(`Failed to fetch inventory: ${response.statusText}`);
  }
  const result = await response.json();
  const products = (result.data || []).map((p) => ({
    ...p,
    id: p._id || p.id,
  }));
  return {
    products,
    summary: result.summary || {
      totalItems: products.length,
      inStock: products.filter((p) => p.stockStatus === 'In Stock').length,
      lowStock: products.filter((p) => p.stockStatus === 'Low Stock').length,
      outOfStock: products.filter((p) => p.stockStatus === 'Out of Stock').length,
      totalStockUnits: products.reduce((acc, p) => acc + (p.stockQuantity || 0), 0),
    },
  };
}

export const fetchInventoryProducts = fetchInventory;

/**
 * Record a stock movement adjustment (added, damaged, wasted, corrected) (Admin only)
 */
export async function adjustProductStock(id, adjustmentPayload, token) {
  const response = await fetch(`${API_BASE_URL}/products/${encodeURIComponent(id)}/adjust-stock`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(adjustmentPayload),
  });

  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Failed to record stock movement.');
  }

  const p = data.data;
  return {
    ...p,
    id: p._id || p.id,
  };
}

/**
 * Fetch business, billing, tax and printing settings
 */
export async function fetchSettings(token = null) {
  // Settings are internal: always sent with the signed-in user's token (shared resolver covers every portal)
  const authToken = resolvePosToken(token);
  const headers = authToken ? { Authorization: `Bearer ${authToken}` } : {};
  const response = await fetch(`${API_BASE_URL}/settings`, { headers });
  if (!response.ok) {
    throw new Error(`Failed to fetch settings: ${response.statusText}`);
  }
  const result = await response.json();
  return result.data;
}

/**
 * Update business, billing, tax and printing settings (Admin only)
 */
export async function updateSettings(settingsPayload, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/settings`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify(settingsPayload),
  });

  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Failed to update store settings.');
  }

  return data.data;
}

/**
 * Manager Dashboard KPIs & Charts
 */
export async function fetchManagerStats(token) {
  const response = await fetch(`${API_BASE_URL}/manager/stats`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Failed to fetch manager dashboard stats.');
  }
  return data.data;
}

/**
 * 15 Sales & Operations Reports
 */
export async function fetchManagerReports(filters = {}, token) {
  const params = new URLSearchParams();
  if (filters.type) params.append('type', filters.type);
  if (filters.startDate) params.append('startDate', filters.startDate);
  if (filters.endDate) params.append('endDate', filters.endDate);
  if (filters.paymentMethod && filters.paymentMethod !== 'All') params.append('paymentMethod', filters.paymentMethod);
  if (filters.cashier) params.append('cashier', filters.cashier);

  const response = await fetch(`${API_BASE_URL}/manager/reports?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Failed to load report data.');
  }
  return data;
}

/**
 * Staff Management APIs
 */
export async function fetchStaffList(token) {
  const response = await fetch(`${API_BASE_URL}/manager/staff`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  return data.data || [];
}

export async function createStaff(staffData, token) {
  const response = await fetch(`${API_BASE_URL}/manager/staff`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(staffData),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to create staff');
  return data.data;
}

export async function updateStaff(id, staffData, token) {
  const response = await fetch(`${API_BASE_URL}/manager/staff/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(staffData),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to update staff');
  return data.data;
}

export async function deleteStaff(id, token) {
  const response = await fetch(`${API_BASE_URL}/manager/staff/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.json();
}

/**
 * Attendance APIs
 */
export async function fetchAttendance(date, token = null) {
  const effectiveToken = resolvePosToken(token);
  const params = date ? `?date=${encodeURIComponent(date)}` : '';
  const response = await fetch(`${API_BASE_URL}/manager/attendance${params}`, {
    headers: effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {},
  });
  const data = await response.json();
  return data.data || [];
}

export async function clockInStaff(payload, token) {
  const response = await fetch(`${API_BASE_URL}/manager/attendance/clock-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to clock in');
  return data.data;
}

export async function clockOutStaff(payload, token) {
  const response = await fetch(`${API_BASE_URL}/manager/attendance/clock-out`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to clock out');
  return data.data;
}

/**
 * Expense Management APIs
 */
export async function fetchExpenses(token) {
  const response = await fetch(`${API_BASE_URL}/manager/expenses`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  return data.data || [];
}

export const fetchManagerExpenses = fetchExpenses;

export async function createExpense(payload, token) {
  const response = await fetch(`${API_BASE_URL}/manager/expenses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to record expense');
  return data.data;
}

export async function deleteExpense(id, token) {
  const response = await fetch(`${API_BASE_URL}/manager/expenses/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.json();
}

/**
 * Shifts & Cash Reconciliation APIs
 */
export async function fetchCurrentShift(token) {
  const response = await fetch(`${API_BASE_URL}/manager/shifts/current`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  return data.data;
}

export async function openShift(payload, token) {
  const response = await fetch(`${API_BASE_URL}/manager/shifts/open`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to open shift');
  return data.data;
}

export async function closeShift(payload, token) {
  const response = await fetch(`${API_BASE_URL}/manager/shifts/close`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to close shift');
  return data.data;
}

/**
 * Inventory Purchases & Wastage
 */
export async function fetchPurchases(token) {
  const response = await fetch(`${API_BASE_URL}/manager/purchases`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  return data.data || [];
}

export async function createPurchase(payload, token) {
  const response = await fetch(`${API_BASE_URL}/manager/purchases`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to log purchase');
  return data.data;
}

export async function updatePurchase(id, payload, token) {
  const response = await fetch(`${API_BASE_URL}/manager/purchases/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to update purchase');
  return data.data;
}

export async function deletePurchase(id, token) {
  const response = await fetch(`${API_BASE_URL}/manager/purchases/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to delete purchase');
  return data;
}

export async function fetchWastages(token) {
  const response = await fetch(`${API_BASE_URL}/manager/wastages`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  return data.data || [];
}

export async function createWastage(payload, token) {
  const response = await fetch(`${API_BASE_URL}/manager/wastages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to record wastage');
  return data.data;
}

/**
 * Order Cancellation & Refund
 */
export async function cancelManagerOrder(id, reason, token) {
  const response = await fetch(`${API_BASE_URL}/manager/orders/${id}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ reason }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to cancel order');
  return data.data;
}

/**
 * Notifications & Alerts
 */
export async function fetchNotifications(token) {
  const response = await fetch(`${API_BASE_URL}/manager/notifications`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  return data.data || [];
}

/**
 * Password Management
 */
export async function changePassword({ currentPassword, newPassword }, token) {
  const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to change password');
  return data;
}

export async function resetPassword(email) {
  const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to reset password');
  return data;
}

/**
 * Admin User Management & Activity Logs APIs
 */
export async function fetchUsers(token, { search, role, status } = {}) {
  const params = new URLSearchParams();
  if (search) params.append('search', search);
  if (role && role !== 'all') params.append('role', role);
  if (status && status !== 'all') params.append('status', status);

  const qs = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/users${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load users');
  return data.data || [];
}

export async function fetchRoles(token) {
  const response = await fetch(`${API_BASE_URL}/users/roles`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load roles');
  return {
    roles: data.data || [],
    canManageRoles: !!data.canManageRoles,
  };
}

export async function createUser(payload, token) {
  const response = await fetch(`${API_BASE_URL}/users`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to create user');
  return {
    ...(data.data || {}),
    user: data.data,
    emailDelivery: data.emailDelivery || null,
    message: data.message || '',
  };
}

export async function updateUser(id, payload, token) {
  const response = await fetch(`${API_BASE_URL}/users/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to update user');
  return data.data;
}

export async function toggleUserStatus(id, status, token) {
  const response = await fetch(`${API_BASE_URL}/users/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to change user status');
  return data.data;
}

export async function adminResetPassword(id, passwordOrPayload, token) {
  const body =
    typeof passwordOrPayload === 'object' && passwordOrPayload !== null
      ? passwordOrPayload
      : { newPassword: passwordOrPayload };

  const response = await fetch(`${API_BASE_URL}/users/${id}/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to reset user password');
  return data;
}

export async function resendUserWelcomeEmail(id, token) {
  const response = await fetch(`${API_BASE_URL}/users/${encodeURIComponent(id)}/resend-welcome-email`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to resend welcome email');
  return data;
}

export async function resendUserActivationEmail(id, token) {
  const response = await fetch(`${API_BASE_URL}/users/${encodeURIComponent(id)}/resend-activation-email`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to resend activation email');
  return data;
}

export async function fetchActivityLogs(token, { action, resource, search, limit = 100 } = {}) {
  const params = new URLSearchParams();
  if (action && action !== 'all') params.append('action', action);
  if (resource && resource !== 'all') params.append('resource', resource);
  if (search) params.append('search', search);
  if (limit) params.append('limit', limit);

  const qs = params.toString() ? `?${params.toString()}` : '';
  const response = await fetch(`${API_BASE_URL}/users/activity-logs${qs}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load activity logs');
  return data.data || [];
}

/**
 * Super Admin Multi-Tenant Platform Services
 */
export async function fetchPlatformStats(token) {
  const response = await fetch(`${API_BASE_URL}/superadmin/stats`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load platform stats');
  return data.data;
}

export async function fetchShops(token) {
  const response = await fetch(`${API_BASE_URL}/superadmin/shops`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load shops');
  return data.data || [];
}

export async function createShop(shopData, token) {
  const response = await fetch(`${API_BASE_URL}/superadmin/shops`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(shopData),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to create shop');
  const shop = data.shop || data.data?.shop || data.data;
  const shopAdmin = data.shopAdmin || data.data?.shopAdmin;
  const emailDelivery = data.emailDelivery || data.data?.emailDelivery || null;
  return {
    ...data,
    shop,
    shopAdmin,
    emailDelivery,
  };
}

export async function resendShopRegistrationEmail(id, token) {
  const response = await fetch(
    `${API_BASE_URL}/superadmin/shops/${encodeURIComponent(id)}/resend-registration-email`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Failed to resend registration email');
  }
  return data;
}

export async function verifyActivationToken(token) {
  const response = await fetch(
    `${API_BASE_URL}/auth/activate-account/verify?token=${encodeURIComponent(token)}`
  );
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Invalid or expired activation link');
  }
  return data.account;
}

export async function completeAccountActivation(token, password) {
  const response = await fetch(`${API_BASE_URL}/auth/activate-account`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Failed to activate account');
  }
  return data;
}

export async function verifyPasswordResetToken(token) {
  const response = await fetch(
    `${API_BASE_URL}/auth/reset-password/verify?token=${encodeURIComponent(token)}`
  );
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Invalid or expired password reset link');
  }
  return data.account;
}

export async function confirmPasswordReset(token, password) {
  const response = await fetch(`${API_BASE_URL}/auth/reset-password/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Failed to reset password');
  }
  return data;
}

export async function updateShop(id, shopData, token) {
  const response = await fetch(`${API_BASE_URL}/superadmin/shops/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(shopData),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to update shop');
  return data.data;
}

export async function toggleShopStatus(id, status, token) {
  const response = await fetch(`${API_BASE_URL}/superadmin/shops/${id}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to change shop status');
  return data.data;
}

export async function resetShopAdminPassword(id, newPassword, token) {
  const response = await fetch(`${API_BASE_URL}/superadmin/shops/${id}/reset-admin-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ newPassword }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to reset shop admin password');
  return data;
}

export async function fetchShopPerformance(id, token) {
  const response = await fetch(`${API_BASE_URL}/superadmin/shops/${id}/performance`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load shop performance');
  return data.data;
}

export async function fetchShopStaff(id, token) {
  const response = await fetch(`${API_BASE_URL}/superadmin/shops/${id}/staff`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load shop staff');
  return data.data;
}

// ==========================================
// USER PROFILE & SESSION MANAGEMENT
// ==========================================

export async function fetchUserProfile(token) {
  const response = await fetch(`${API_BASE_URL}/users/profile`, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to fetch user profile');
  return data;
}

export async function updateUserProfile(payload, token) {
  const response = await fetch(`${API_BASE_URL}/users/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to update profile');
  return data;
}

export async function fetchUserSessions(token) {
  const response = await fetch(`${API_BASE_URL}/users/sessions`, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to fetch active sessions');
  return data.data || [];
}

export async function terminateUserSession(sessionId, token) {
  const response = await fetch(`${API_BASE_URL}/users/sessions/logout/${encodeURIComponent(sessionId)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to terminate session');
  return data;
}

export async function logoutOtherSessions(token) {
  const response = await fetch(`${API_BASE_URL}/users/sessions/logout-other`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to logout other devices');
  return data;
}

export async function logoutAllSessions(token) {
  const response = await fetch(`${API_BASE_URL}/users/sessions/logout-all`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to logout all devices');
  return data;
}

// ==========================================
// BILLING & SUBSCRIPTIONS
// ==========================================

export async function fetchSubscription(token) {
  const response = await fetch(`${API_BASE_URL}/billing/subscription`, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load subscription details');
  return data;
}

export async function upgradeSubscription(plan, token) {
  const response = await fetch(`${API_BASE_URL}/billing/upgrade`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ plan }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to upgrade plan');
  return data;
}

export async function fetchInvoices(token) {
  const response = await fetch(`${API_BASE_URL}/billing/invoices`, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load invoices');
  return data.data || [];
}

// ==========================================
// SUPPORT TICKETS
// ==========================================

export async function fetchSupportTickets(token) {
  const response = await fetch(`${API_BASE_URL}/support/tickets`, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load support tickets');
  return data.data || [];
}

export async function createSupportTicket(ticketPayload, token) {
  const response = await fetch(`${API_BASE_URL}/support/tickets`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(ticketPayload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to submit support ticket');
  return data.data;
}

// ==========================================
// RECIPES & INVENTORY TRANSACTIONS APIs
// ==========================================

export async function fetchRecipes({ status, category, search } = {}, token = null) {
  const params = new URLSearchParams();
  if (status) params.append('status', status);
  if (category && category !== 'ALL') params.append('category', category);
  if (search) params.append('search', search);
  const qs = params.toString() ? `?${params.toString()}` : '';

  const effectiveToken = resolvePosToken(token);
  const headers = { 'Content-Type': 'application/json' };
  if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;

  const response = await fetch(`${API_BASE_URL}/recipes${qs}`, { headers });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load recipes');
  return data.recipes || [];
}

export async function createRecipe(payload, token = null) {
  const effectiveToken = resolvePosToken(token);
  const headers = { 'Content-Type': 'application/json' };
  if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;

  const response = await fetch(`${API_BASE_URL}/recipes`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to save recipe');
  return data.recipe;
}

export async function updateRecipe(id, payload, token = null) {
  const effectiveToken = resolvePosToken(token);
  const headers = { 'Content-Type': 'application/json' };
  if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;

  const response = await fetch(`${API_BASE_URL}/recipes/${id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to update recipe');
  return data.recipe;
}

export async function toggleRecipeStatus(id, status, token = null) {
  const effectiveToken = resolvePosToken(token);
  const headers = { 'Content-Type': 'application/json' };
  if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;

  const response = await fetch(`${API_BASE_URL}/recipes/${id}/status`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ status }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to update recipe status');
  return data.recipe;
}

export async function deleteRecipe(id, token = null) {
  const effectiveToken = resolvePosToken(token);
  const headers = { 'Content-Type': 'application/json' };
  if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;

  const response = await fetch(`${API_BASE_URL}/recipes/${id}`, {
    method: 'DELETE',
    headers,
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to delete recipe');
  return data;
}

export async function fetchInventoryTransactions({ type, productId, orderNumber, search, limit } = {}, token = null) {
  const params = new URLSearchParams();
  if (type && type !== 'ALL') params.append('type', type);
  if (productId) params.append('productId', productId);
  if (orderNumber) params.append('orderNumber', orderNumber);
  if (search) params.append('search', search);
  if (limit) params.append('limit', String(limit));
  const qs = params.toString() ? `?${params.toString()}` : '';

  const effectiveToken = resolvePosToken(token);
  const headers = { 'Content-Type': 'application/json' };
  if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;

  const response = await fetch(`${API_BASE_URL}/products/transactions${qs}`, { headers });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load inventory transactions');
  return data.transactions || [];
}

export async function cancelOrderWithStockRestore(idOrNumber, reason = 'Order cancelled', token = null) {
  const effectiveToken = resolvePosToken(token);
  const headers = { 'Content-Type': 'application/json' };
  if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;

  const response = await fetch(`${API_BASE_URL}/orders/${encodeURIComponent(idOrNumber)}/cancel`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ reason }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to cancel order');
  return data;
}

export async function refundOrderWithStockRestore(idOrNumber, { items = null, reason = 'Bill refund' } = {}, token = null) {
  const effectiveToken = resolvePosToken(token);
  const headers = { 'Content-Type': 'application/json' };
  if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;

  const response = await fetch(`${API_BASE_URL}/orders/${encodeURIComponent(idOrNumber)}/refund`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ items, reason }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to process refund');
  return data;
}

// ==========================================
// CATALOG MASTER DATA APIs (Categories, Units, Brands, Menus, Modifiers, Discounts, Price Book)
// ==========================================

export async function fetchMasterData(token = null) {
  const effectiveToken = resolvePosToken(token);
  const headers = {};
  if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;
  const response = await fetch(`${API_BASE_URL}/master/all`, { headers });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load catalog master data');
  return data.data;
}

async function masterMutate(path, method, payload = null, token = null, fallbackErr = 'Operation failed') {
  const effectiveToken = resolvePosToken(token);
  const headers = { 'Content-Type': 'application/json' };
  if (effectiveToken) headers.Authorization = `Bearer ${effectiveToken}`;
  const response = await fetch(`${API_BASE_URL}/master${path}`, {
    method,
    headers,
    ...(payload ? { body: JSON.stringify(payload) } : {}),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || fallbackErr);
  return data;
}

export async function createCategory(payload, token = null) {
  const res = await masterMutate('/categories', 'POST', payload, token, 'Failed to create category');
  return res.data;
}

export async function toggleCategoryStatus(id, status, token = null) {
  const res = await masterMutate(`/categories/${encodeURIComponent(id)}/status`, 'PATCH', { status }, token, 'Failed to update category');
  return res.data;
}

export async function deleteCategory(id, token = null) {
  return masterMutate(`/categories/${encodeURIComponent(id)}`, 'DELETE', null, token, 'Failed to delete category');
}

export async function createUnit(payload, token = null) {
  const res = await masterMutate('/units', 'POST', payload, token, 'Failed to create unit');
  return res.data;
}

export async function deleteUnit(id, token = null) {
  return masterMutate(`/units/${encodeURIComponent(id)}`, 'DELETE', null, token, 'Failed to delete unit');
}

export async function createBrand(payload, token = null) {
  const res = await masterMutate('/brands', 'POST', payload, token, 'Failed to create brand');
  return res.data;
}

export async function deleteBrand(id, token = null) {
  return masterMutate(`/brands/${encodeURIComponent(id)}`, 'DELETE', null, token, 'Failed to delete brand');
}

export async function createMenuConfig(payload, token = null) {
  const res = await masterMutate('/menus', 'POST', payload, token, 'Failed to create menu');
  return res.data;
}

export async function toggleMenuConfigStatus(id, token = null) {
  const res = await masterMutate(`/menus/${encodeURIComponent(id)}/status`, 'PATCH', {}, token, 'Failed to update menu');
  return res.data;
}

export async function deleteMenuConfig(id, token = null) {
  return masterMutate(`/menus/${encodeURIComponent(id)}`, 'DELETE', null, token, 'Failed to delete menu');
}

export async function createModifierGroup(payload, token = null) {
  const res = await masterMutate('/modifiers', 'POST', payload, token, 'Failed to create modifier group');
  return res.data;
}

export async function toggleModifierGroupStatus(id, token = null) {
  const res = await masterMutate(`/modifiers/${encodeURIComponent(id)}/status`, 'PATCH', {}, token, 'Failed to update modifier group');
  return res.data;
}

export async function deleteModifierGroup(id, token = null) {
  return masterMutate(`/modifiers/${encodeURIComponent(id)}`, 'DELETE', null, token, 'Failed to delete modifier group');
}

export async function createDiscountRule(payload, token = null) {
  const res = await masterMutate('/discounts', 'POST', payload, token, 'Failed to create rule');
  return res.data;
}

export async function toggleDiscountRuleStatus(id, token = null) {
  const res = await masterMutate(`/discounts/${encodeURIComponent(id)}/status`, 'PATCH', {}, token, 'Failed to update rule');
  return res.data;
}

export async function deleteDiscountRule(id, token = null) {
  return masterMutate(`/discounts/${encodeURIComponent(id)}`, 'DELETE', null, token, 'Failed to delete rule');
}

export async function savePriceBookEntry(productId, payload, token = null) {
  return masterMutate(`/price-book/${encodeURIComponent(productId)}`, 'PUT', payload, token, 'Failed to update price book');
}

// ==========================================
// SUPPLIERS, PURCHASE RETURNS & STOCK TRANSFERS APIs
// ==========================================

export async function fetchSuppliers(token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/manager/suppliers`, {
    headers: effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {},
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load suppliers');
  return data.data || [];
}

export async function createSupplier(payload, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/manager/suppliers`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to save supplier');
  return data.data;
}

export async function fetchPurchaseReturns(token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/manager/purchase-returns`, {
    headers: effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {},
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load purchase returns');
  return data.data || [];
}

export async function createPurchaseReturn(payload, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/manager/purchase-returns`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to log purchase return');
  return data.data;
}

export async function fetchStockTransfers(token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/manager/stock-transfers`, {
    headers: effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {},
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load stock transfers');
  return data.data || [];
}

export async function createStockTransfer(payload, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/manager/stock-transfers`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to create stock transfer');
  return data.data;
}

// ==========================================
// AUTH LOGOUT ATTENDANCE API
// ==========================================
/**
 * Ends ONE session on the server (and checks the attendance out for that same authenticated user).
 * Resolves with an honest outcome and never throws:
 *   { revoked: true }                   the server confirmed the session was ended
 *   { revoked: true, alreadyInvalid }   the server no longer accepts the token (401): nothing left to revoke
 *   { revoked: false, reason }          the server could not be reached or refused (network / 5xx / other)
 * Only an explicit token is used - there is no fallback to another portal's token.
 */
export async function logoutWithAttendance(token) {
  const effectiveToken = typeof token === 'string' && token.trim() ? token : null;
  if (!effectiveToken) return { revoked: false, reason: 'no-token' };
  try {
    const response = await fetch(`${API_BASE_URL}/auth/logout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${effectiveToken}`,
      },
    });
    if (response.status === 401) return { revoked: true, alreadyInvalid: true };
    const data = await response.json().catch(() => ({}));
    if (response.ok && data.success) return { revoked: true, attendance: data.attendance || null };
    return { revoked: false, reason: `http-${response.status}` };
  } catch (err) {
    console.warn('Logout request could not be completed:', err.message);
    return { revoked: false, reason: 'network' };
  }
}

/** Ends a session on the server WITHOUT any attendance side effect (used for superseded sessions and other portals). */
export async function revokeOwnSession(token) {
  const refs = (() => {
    try {
      return JSON.parse(atob(String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    } catch {
      return null;
    }
  })();
  if (!token || !refs?.sessionId) return { revoked: false, reason: 'no-session' };
  try {
    const response = await fetch(`${API_BASE_URL}/users/sessions/logout/${encodeURIComponent(refs.sessionId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    });
    if (response.status === 401) return { revoked: true, alreadyInvalid: true };
    return response.ok ? { revoked: true } : { revoked: false, reason: `http-${response.status}` };
  } catch {
    return { revoked: false, reason: 'network' };
  }
}

// ==========================================
// RESTAURANT TABLE MANAGEMENT & SETTLEMENT APIs
// ==========================================
export async function fetchTables({ activeOnly = false } = {}, token = null) {
  const effectiveToken = resolvePosToken(token);
  const params = activeOnly ? '?activeOnly=true' : '';
  const response = await fetch(`${API_BASE_URL}/tables${params}`, {
    headers: effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {},
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to load restaurant tables.');
  return data.data || [];
}

export async function createTable(payload, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/tables`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to create table.');
  return data.data;
}

export async function updateTable(id, payload, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/tables/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to update table.');
  return data.data;
}

export async function toggleTableStatus(id, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/tables/${encodeURIComponent(id)}/toggle`, {
    method: 'PATCH',
    headers: effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {},
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to toggle table status.');
  return data.data;
}

export async function deleteTable(id, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/tables/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {},
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to delete table.');
  return data;
}

export async function settleTableOrder(idOrNumber, payload, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/orders/${encodeURIComponent(idOrNumber)}/settle`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to generate final customer bill.');
  return data.data;
}

export async function transferTable(sourceTableId, destinationTableId, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/tables/transfer`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify({ sourceTableId, destinationTableId }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to transfer table order.');
  return data.data;
}

export async function mergeTables(primaryTableId, secondaryTableIds, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/tables/merge`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify({ primaryTableId, secondaryTableIds }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to merge tables.');
  return data.data;
}

export async function unmergeTables(tableId, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/tables/unmerge`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify({ tableId }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to unmerge tables.');
  return data.data;
}

export async function addItemsToOrder(orderIdOrNumber, payload, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/orders/${encodeURIComponent(orderIdOrNumber)}/add-items`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to add items to order.');
  return { order: data.data, newKot: data.newKot };
}

export async function updateOrderStatus(orderIdOrNumber, orderStatus, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/orders/${encodeURIComponent(orderIdOrNumber)}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify({ orderStatus }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to update order status.');
  return data.data;
}

export async function mergeOrders(targetOrderId, sourceOrderIds, token = null) {
  const effectiveToken = resolvePosToken(token);
  const response = await fetch(`${API_BASE_URL}/orders/merge`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
    },
    body: JSON.stringify({ targetOrderId, sourceOrderIds }),
  });
  const data = await response.json();
  if (!response.ok || !data.success) throw new Error(data.error || 'Failed to merge orders.');
  return data.data;
}
