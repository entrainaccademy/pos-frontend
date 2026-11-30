import { PERMISSIONS } from '../config/permissions';

/**
 * Checks if a user has a specific permission
 */
export function hasPermission(user, permissionKey) {
  if (!user) return false;

  // Super Admin automatically has all permissions
  if (user.role === 'admin') {
    return true;
  }

  // Check array of permissions
  if (Array.isArray(user.permissions)) {
    return user.permissions.includes(permissionKey);
  }

  // Fallback check on user.rawPermissions or user.permissions object
  const perms = user.rawPermissions || user.permissions || {};
  if (permissionKey === PERMISSIONS.PRICES_EDIT) return !!perms.canEditPrices;
  if (permissionKey === PERMISSIONS.STOCK_MANAGE) return true; // Managers can manage stock by default
  if (permissionKey === PERMISSIONS.ORDERS_REFUND_APPROVE) return !!perms.canApproveRefunds;
  if (permissionKey === PERMISSIONS.STAFF_MANAGE) return !!perms.canManageStaff;
  if (permissionKey === PERMISSIONS.SETTINGS_MANAGE) return false;

  return false;
}

/**
 * Checks if a user has any of the specified roles
 */
export function hasRole(user, allowedRoles = []) {
  if (!user) return false;
  return allowedRoles.includes(user.role);
}

/**
 * Checks if current user is allowed to manage target user
 */
export function canManageTargetUser(currentUser, targetUser) {
  if (!currentUser) return false;
  if (currentUser.role === 'admin') return true;
  // Non-admins cannot manage admins
  if (targetUser?.role === 'admin') return false;
  // Non-admins cannot change roles
  return false;
}
