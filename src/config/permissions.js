/**
 * Central Permission Registry for Frontend (NexPOS Platform)
 */

export const PERMISSIONS = {
  // Users & RBAC (Admin only)
  USERS_VIEW: 'users:view',
  USERS_MANAGE: 'users:manage',
  ROLES_ASSIGN: 'roles:assign',
  ACTIVITY_LOGS_VIEW: 'activity_logs:view',

  // Products & Menu Catalog
  PRODUCTS_VIEW: 'products:view',
  PRODUCTS_CREATE: 'products:create',
  PRODUCTS_EDIT: 'products:edit',
  PRODUCTS_DELETE: 'products:delete',
  PRICES_EDIT: 'prices:edit',

  // Inventory, Stock & Suppliers
  STOCK_VIEW: 'stock:view',
  STOCK_MANAGE: 'stock:manage',
  PURCHASES_MANAGE: 'purchases:manage',
  WASTAGE_MANAGE: 'wastage:manage',

  // Orders, Billing & POS
  ORDERS_CREATE: 'orders:create',
  ORDERS_VIEW: 'orders:view',
  ORDERS_CANCEL: 'orders:cancel',
  ORDERS_REFUND_APPROVE: 'orders:refund_approve',
  DISCOUNTS_APPLY: 'discounts:apply',
  DISCOUNTS_APPROVE_LARGE: 'discounts:approve_large',

  // Payments & Invoicing
  PAYMENTS_PROCESS: 'payments:process',
  INVOICES_PRINT: 'invoices:print',

  // Shifts & Cash
  SHIFTS_MANAGE_OWN: 'shifts:manage_own',
  SHIFTS_MONITOR_ALL: 'shifts:monitor_all',

  // Staff Operations
  STAFF_VIEW: 'staff:view',
  STAFF_MANAGE: 'staff:manage',

  // Reports
  REPORTS_OPERATIONAL: 'reports:operational',
  REPORTS_SALES: 'reports:sales',
  REPORTS_PROFIT_CONFIDENTIAL: 'reports:profit_confidential',

  // Business Settings
  SETTINGS_VIEW: 'settings:view',
  SETTINGS_MANAGE: 'settings:manage',
};
