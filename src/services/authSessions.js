// Portal-scoped authentication storage (Step 8.4.3A).
//
// Each portal keeps its own independent session in localStorage (`laban_<portal>_token` / `laban_<portal>_user`).
// Which portal a browser TAB acts as is held per tab in sessionStorage, so two tabs can be signed in as different
// users at the same time, and a request is only ever authorized with the token of the portal its tab is acting as:
// there is NO fallback to another portal's token.
//
// Tokens are never placed in events or logs from this module; the helpers below only expose portal names, user ids
// and session ids (decoded from the token payload for bookkeeping only - the server remains the sole authority).

export const PORTALS = ['superadmin', 'admin', 'manager', 'cashier', 'waiter', 'kitchen', 'accountant', 'inventory'];
// Portals whose identity is never restored into a tab that is not already bound to it (sign-in is required)
export const PRIVILEGED_PORTALS = ['superadmin', 'admin', 'manager'];

const ACTIVE_PORTAL_KEY = 'laban_active_portal';
const tokenKey = (portal) => `laban_${portal}_token`;
const userKey = (portal) => `laban_${portal}_user`;

const safe = (fn, fallback = null) => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

/** Portal that a role signs in to. */
export function portalForRole(role = '') {
  const r = String(role || '').toLowerCase();
  if (r === 'shopadmin') return 'admin';
  return PORTALS.includes(r) ? r : 'cashier';
}

export function readPortalToken(portal) {
  if (!PORTALS.includes(portal)) return null;
  return safe(() => localStorage.getItem(tokenKey(portal))) || null;
}

export function readPortalUser(portal) {
  const raw = safe(() => localStorage.getItem(userKey(portal)));
  return safe(() => (raw ? JSON.parse(raw) : null));
}

export function writePortalSession(portal, token, user) {
  if (!PORTALS.includes(portal)) return;
  safe(() => {
    localStorage.setItem(tokenKey(portal), token);
    localStorage.setItem(userKey(portal), JSON.stringify(user ?? null));
  });
}

export function removePortalSession(portal) {
  if (!PORTALS.includes(portal)) return;
  safe(() => {
    localStorage.removeItem(tokenKey(portal));
    localStorage.removeItem(userKey(portal));
  });
}

/** Portals that currently hold a stored session in this browser. */
export function portalsWithSessions() {
  return PORTALS.filter((p) => readPortalToken(p));
}

/** Non-secret bookkeeping claims (user id, session id) decoded from a token payload. Never used to authorize anything. */
export function decodeSessionRefs(token) {
  if (typeof token !== 'string') return null;
  const part = token.split('.')[1];
  if (!part) return null;
  return safe(() => {
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
    const claims = JSON.parse(json);
    return {
      id: claims.id ? String(claims.id) : null,
      sessionId: claims.sessionId ? String(claims.sessionId) : null,
      tenantId: claims.tenantId ? String(claims.tenantId) : null,
    };
  });
}

const ACTIVE_SESSION_KEY = 'laban_active_session';

/**
 * The portal this tab is bound to. The binding names the portal AND the exact session, so if another tab signs a
 * different session into that portal the binding is void (null) and this tab never silently becomes that identity.
 */
export function getActivePortal() {
  const portal = safe(() => sessionStorage.getItem(ACTIVE_PORTAL_KEY));
  if (!portal || !PORTALS.includes(portal)) return null;
  const token = readPortalToken(portal);
  if (!token) return null;
  const bound = safe(() => sessionStorage.getItem(ACTIVE_SESSION_KEY));
  if (bound && decodeSessionRefs(token)?.sessionId !== bound) return null;
  return portal;
}

/** Binds this tab to a portal's CURRENT session (or unbinds it with null). Called only by sign-in and restore. */
export function setActivePortal(portal) {
  safe(() => {
    const token = portal && PORTALS.includes(portal) ? readPortalToken(portal) : null;
    if (token) {
      sessionStorage.setItem(ACTIVE_PORTAL_KEY, portal);
      const sid = decodeSessionRefs(token)?.sessionId;
      if (sid) sessionStorage.setItem(ACTIVE_SESSION_KEY, sid);
      else sessionStorage.removeItem(ACTIVE_SESSION_KEY);
    } else {
      sessionStorage.removeItem(ACTIVE_PORTAL_KEY);
      sessionStorage.removeItem(ACTIVE_SESSION_KEY);
    }
  });
}

/** Token of the portal this tab is acting as. Never falls back to another portal's token. */
export function resolveActiveToken() {
  const portal = getActivePortal();
  return portal ? readPortalToken(portal) : null;
}

/**
 * Portals whose stored session was revoked by a server-side action:
 *   sessionId        -> exactly that session
 *   userId           -> every session of that user ...
 *   exceptSessionId  -> ... except this one
 * Matching is by the ids inside each stored token, so a session shared by two portal keys is found under both and
 * sessions of other users are never matched.
 */
export function portalsReferencing({ sessionId = null, userId = null, exceptSessionId = null } = {}) {
  return portalsWithSessions().filter((portal) => {
    const refs = decodeSessionRefs(readPortalToken(portal));
    if (!refs) return false;
    if (sessionId) return refs.sessionId === sessionId;
    if (!userId || refs.id !== String(userId)) return false;
    return !exceptSessionId || refs.sessionId !== exceptSessionId;
  });
}

/** Removes every stored portal session that references the given token's session. Returns the portals cleared. */
export function removeSessionReferences(token) {
  const refs = decodeSessionRefs(token);
  const cleared = portalsWithSessions().filter((p) => {
    const t = readPortalToken(p);
    if (t === token) return true;
    const r = decodeSessionRefs(t);
    return Boolean(refs?.sessionId && r?.sessionId === refs.sessionId);
  });
  cleared.forEach(removePortalSession);
  return cleared;
}

/** Storage keys that belong to portal authentication (used to filter cross-tab storage events). */
export function portalFromStorageKey(key) {
  const m = /^laban_([a-z]+)_(token|user)$/.exec(String(key || ''));
  return m && PORTALS.includes(m[1]) ? m[1] : null;
}

/** Which stored portal session a token belongs to (by exact match), else null. The token itself is never returned. */
export function portalForToken(token) {
  if (!token) return null;
  return PORTALS.find((p) => readPortalToken(p) === token) || null;
}
